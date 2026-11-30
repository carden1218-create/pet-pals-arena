import { Sim } from './rules.js';

const CORS = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
};

export default {
    async fetch(request, env) {
        const url = new URL(request.url);
        if (request.method === 'OPTIONS') return new Response(null, { headers: CORS });
        if (url.pathname === '/health') return new Response(JSON.stringify({ ok: true }), { headers: { ...CORS, 'Content-Type': 'application/json' } });
        if (url.pathname === '/room/new') return new Response(JSON.stringify({ code: generateCode() }), { headers: { ...CORS, 'Content-Type': 'application/json' } });

        if (url.pathname.startsWith('/ws/room/')) {
            const code = url.pathname.split('/').pop().toUpperCase();
            if (!/^[A-Z2-9]{4,8}$/.test(code)) return new Response('Invalid Code', { status: 400 });
            return env.ROOMS.get(env.ROOMS.idFromName(code)).fetch(request);
        }
        if (url.pathname === '/ws/quick') return env.LOBBY.get(env.LOBBY.idFromName('global')).fetch(request);
        return new Response('Not Found', { status: 404 });
    }
};

function generateCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let res = ''; for (let i = 0; i < 6; i++) res += chars.charAt(Math.floor(Math.random() * chars.length));
    return res;
}

export class Lobby {
    constructor() { this.waiting = null; }
    async fetch(request) {
        if (request.headers.get('Upgrade') !== 'websocket') return new Response('Expected WS', { status: 400 });
        const [client, server] = new WebSocketPair();
        server.accept();
        if (this.waiting) {
            try {
                const code = generateCode();
                const msg = JSON.stringify({ t: 'matched', code });
                this.waiting.send(msg); server.send(msg);
                setTimeout(() => { this.waiting.close(); server.close(); }, 100);
                this.waiting = null;
            } catch (e) { this.waiting = server; }
        } else {
            this.waiting = server;
            server.addEventListener('close', () => { if (this.waiting === server) this.waiting = null; });
            server.addEventListener('error', () => { if (this.waiting === server) this.waiting = null; });
        }
        return new Response(null, { status: 101, webSocket: client });
    }
}

export class Room {
    constructor() {
        this.sockets = new Map(); this.sim = new Sim(); this.rematchReady = new Set();
        this.lastTick = Date.now(); this.tickInterval = null; this.code = "";
    }
    async fetch(request) {
        if (request.headers.get('Upgrade') !== 'websocket') return new Response('Expected WS', { status: 400 });
        this.code = new URL(request.url).pathname.split('/').pop().toUpperCase();
        const activeCount = Array.from(this.sockets.values()).filter(s => s.ready).length;
        if (activeCount >= 2) {
            const [c, s] = new WebSocketPair(); s.accept();
            s.send(JSON.stringify({ t: 'error', msg: 'full' })); s.close();
            return new Response(null, { status: 101, webSocket: c });
        }
        const [client, server] = new WebSocketPair(); server.accept();
        this.handleConn(server);
        return new Response(null, { status: 101, webSocket: client });
    }
    handleConn(ws) {
        let slot = -1;
        ws.addEventListener('message', (msg) => {
            let data; try { data = JSON.parse(msg.data); } catch (e) { return; }
            if (data.t === 'hello') {
                if (slot !== -1) return;
                slot = this.sockets.has(0) ? 1 : 0;
                this.sockets.set(slot, ws); ws.ready = true;
                this.sim.addPlayer(slot, data.hero, data.name);
                ws.send(JSON.stringify({ t: 'welcome', you: slot, code: this.code }));
                ws.send(JSON.stringify({ t: 'snap', s: this.sim.snapshot() }));
                this.broadcast({ t: 'lobby', players: this.sim.players.filter(Boolean).map(p => ({ slot: p.slot, name: p.name, hero: p.heroKey })) });
                if (this.sockets.size === 2) { this.sim.start(); this.startTicking(); }
            } else if (data.t === 'state' || data.t === 'cast' || data.t === 'clashMash') {
                this.sim.input(slot, data);
                if (data.t === 'state') {
                    const opp = this.sockets.get(1 - slot);
                    if (opp) opp.send(JSON.stringify({ t: 'opp', slot, x: data.x, z: data.z, ry: data.ry, moving: data.moving }));
                }
            } else if (data.t === 'rematch') {
                if (this.sim.phase === 'matchEnd') {
                    this.rematchReady.add(slot);
                    if (this.rematchReady.size >= 2) { this.rematchReady.clear(); this.sim.resetMatch(); this.sim.start(); }
                }
            } else if (data.t === 'ping') ws.send(JSON.stringify({ t: 'pong', c: data.c }));
        });
        ws.addEventListener('close', () => {
            if (slot !== -1) {
                this.sockets.delete(slot); this.broadcast({ t: 'left', slot });
                if (this.sim.phase === 'fight' || this.sim.phase === 'countdown') {
                    this.sim.endRound(1 - slot); this.sim.phase = 'matchEnd';
                    this.broadcast({ t: 'ev', list: [{ e: 'matchEnd', winner: 1 - slot, score: this.sim.score, reason: 'left' }] });
                }
            }
            if (this.sockets.size === 0) { clearInterval(this.tickInterval); this.tickInterval = null; this.sim = new Sim(); this.rematchReady.clear(); }
        });
    }
    startTicking() {
        if (this.tickInterval) return;
        this.lastTick = Date.now();
        this.tickInterval = setInterval(() => {
            const now = Date.now(); const dt = (now - this.lastTick) / 1000; this.lastTick = now;
            this.sim.tick(dt);
            const evs = this.sim.drainEvents(); if (evs.length > 0) this.broadcast({ t: 'ev', list: evs });
            this.snapCounter = (this.snapCounter || 0) + 1;
            if (this.snapCounter >= 2) { this.snapCounter = 0; this.broadcast({ t: 'snap', s: this.sim.snapshot() }); }
        }, 50);
    }
    broadcast(msg) {
        const s = JSON.stringify(msg);
        for (const ws of this.sockets.values()) try { ws.send(s); } catch (e) {}
    }
}
