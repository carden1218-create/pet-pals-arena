import { Sim } from './rules.js';
import { SERVER_URL, HTTP_URL } from './config.js';

export class Net {
    constructor() {
        this.ws = null;
        this.handlers = new Map();
        this.mode = 'idle'; // 'online' | 'practice' | 'idle'
        this.connected = false;
        this.you = 0;
        this.code = null;
        this.rtt = 0;
        this.pingInterval = null;
        this.localServer = null;
    }

    on(type, fn) {
        if (!this.handlers.has(type)) this.handlers.set(type, []);
        this.handlers.get(type).push(fn);
    }

    off(type, fn) {
        const list = this.handlers.get(type);
        if (list) this.handlers.set(type, list.filter(f => f !== fn));
    }

    emit(type, data) {
        (this.handlers.get(type) || []).forEach(fn => fn(data));
    }

    async createRoom(profile) {
        try {
            const res = await fetch(`${HTTP_URL}/room/new`);
            const { code } = await res.json();
            return this.connectRoom(code, profile);
        } catch (e) {
            console.error('Failed to create room:', e);
            throw e;
        }
    }

    async quickMatch(profile) {
        return new Promise((resolve, reject) => {
            this.mode = 'online';
            const ws = new WebSocket(`${SERVER_URL}/ws/quick`);
            ws.onmessage = (e) => {
                const msg = JSON.parse(e.data);
                if (msg.t === 'matched') {
                    ws.close();
                    this.connectRoom(msg.code, profile).then(resolve).catch(reject);
                }
            };
            ws.onerror = reject;
            const timeout = setTimeout(() => { ws.close(); reject('Quickmatch timeout'); }, 15000);
            this.on('welcome', () => clearTimeout(timeout));
        });
    }

    async connectRoom(code, profile) {
        return new Promise((resolve, reject) => {
            this.close();
            this.mode = 'online';
            this.code = code;
            this.ws = new WebSocket(`${SERVER_URL}/ws/room/${code}`);
            
            const timeout = setTimeout(() => {
                if (!this.connected) { this.ws.close(); reject('Connection timeout'); }
            }, 8000);

            this.ws.onopen = () => {
                this.send({ t: 'hello', ...profile });
            };

            this.ws.onmessage = (e) => {
                try {
                    const msg = JSON.parse(e.data);
                    if (msg.t === 'welcome') {
                        this.connected = true;
                        this.you = msg.you;
                        resolve(msg);
                    } else if (msg.t === 'pong') {
                        this.rtt = Date.now() - msg.c;
                    }
                    this.emit(msg.t, msg);
                } catch (err) {}
            };

            this.ws.onclose = () => {
                this.connected = false;
                this.emit('close');
                clearInterval(this.pingInterval);
            };

            this.pingInterval = setInterval(() => {
                if (this.connected) this.send({ t: 'ping', c: Date.now() });
            }, 2000);
        });
    }

    startPractice(profile, botHero) {
        this.close();
        this.mode = 'practice';
        this.connected = true;
        this.you = 0;
        this.localServer = new LocalServer(this, profile, botHero);
    }

    send(msg) {
        if (this.mode === 'online' && this.ws?.readyState === WebSocket.OPEN) {
            this.ws.send(JSON.stringify(msg));
        } else if (this.mode === 'practice' && this.localServer) {
            this.localServer.handleMsg(0, msg);
        }
    }

    botSend(msg) {
        if (this.mode === 'practice' && this.localServer) {
            this.localServer.handleMsg(1, msg);
        }
    }

    close() {
        if (this.ws) { this.ws.close(); this.ws = null; }
        if (this.localServer) { this.localServer.stop(); this.localServer = null; }
        clearInterval(this.pingInterval);
        this.connected = false;
        this.mode = 'idle';
    }
}

class LocalServer {
    constructor(net, profile, botHero) {
        this.net = net;
        this.sim = new Sim();
        this.sim.addPlayer(0, profile.hero, profile.name);
        this.sim.addPlayer(1, botHero, 'Bot');
        
        this.net.emit('welcome', { t: 'welcome', you: 0, code: 'LOCAL' });
        this.net.emit('lobby', { t: 'lobby', players: this.sim.players.map(p => ({ slot: p.slot, name: p.name, hero: p.heroKey })) });

        this.lastSnap = 0;
        this.interval = setInterval(() => {
            const now = performance.now();
            this.sim.tick(0.05);
            
            const evs = this.sim.drainEvents();
            if (evs.length) this.net.emit('ev', { t: 'ev', list: evs });

            if (now - this.lastSnap > 100) {
                this.net.emit('snap', { t: 'snap', s: this.sim.snapshot() });
                this.lastSnap = now;
            }
        }, 50);

        this.sim.start();
    }

    handleMsg(slot, msg) {
        if (msg.t === 'state' && slot === 1 - this.net.you) {
            this.net.emit('opp', { t: 'opp', slot, ...msg });
        }
        this.sim.input(slot, msg);
        if (msg.t === 'rematch') {
            this.sim.resetMatch();
            this.net.emit('lobby', { t: 'lobby', players: this.sim.players.map(p => ({ slot: p.slot, name: p.name, hero: p.heroKey })) });
        }
    }

    stop() {
        clearInterval(this.interval);
    }
}
