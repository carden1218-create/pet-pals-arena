import { Sim } from './rules.js';
import { MobaSim } from './moba_sim.js';
import { getModeCfg } from './moba_layout.js';
import { SERVER_URL, HTTP_URL } from './config.js';

export class Net {
    constructor() {
        this.ws = null;
        this.handlers = new Map();
        this.mode = 'idle'; // 'online' | 'practice' | 'idle'
        this.gameMode = 'duel';
        this.connected = false;
        this.you = 0;
        this.hostSlot = 0;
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

    async createRoom(profile, gameMode = 'duel') {
        try {
            const res = await fetch(`${HTTP_URL}/room/new`);
            const { code } = await res.json();
            return this.connectRoom(code, profile, gameMode);
        } catch (e) {
            console.error('Failed to create room:', e);
            throw e;
        }
    }

    async quickMatch(profile, gameMode = 'duel') {
        return new Promise((resolve, reject) => {
            this.mode = 'online';
            this.gameMode = gameMode;
            const ws = new WebSocket(`${SERVER_URL}/ws/quick?mode=${encodeURIComponent(gameMode)}`);
            ws.onmessage = (e) => {
                const msg = JSON.parse(e.data);
                if (msg.t === 'matched') {
                    ws.close();
                    this.connectRoom(msg.code, profile, msg.mode || gameMode).then(resolve).catch(reject);
                }
            };
            ws.onerror = reject;
            const timeout = setTimeout(() => { ws.close(); reject('Quickmatch timeout'); }, 20000);
            this.on('welcome', () => clearTimeout(timeout));
        });
    }

    async connectRoom(code, profile, gameMode = 'duel') {
        return new Promise((resolve, reject) => {
            this.close();
            this.mode = 'online';
            this.gameMode = gameMode;
            this.code = code;
            const q = `?mode=${encodeURIComponent(gameMode)}`;
            this.ws = new WebSocket(`${SERVER_URL}/ws/room/${code}${q}`);

            const timeout = setTimeout(() => {
                if (!this.connected) { this.ws.close(); reject('Connection timeout'); }
            }, 20000);

            this.ws.onopen = () => {
                this.send({ t: 'hello', mode: gameMode, ...profile });
            };

            this.ws.onmessage = (e) => {
                try {
                    const msg = JSON.parse(e.data);
                    if (msg.t === 'welcome') {
                        this.connected = true;
                        this.you = msg.you;
                        this.hostSlot = msg.hostSlot ?? 0;
                        if (msg.mode) this.gameMode = msg.mode;
                        clearTimeout(timeout);
                        resolve(msg);
                    } else if (msg.t === 'pong') {
                        this.rtt = Date.now() - msg.c;
                    }
                    this.emit(msg.t, msg);
                } catch {}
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

    startPractice(profile, botHero, gameMode = 'duel') {
        this.close();
        this.mode = 'practice';
        this.gameMode = gameMode;
        this.connected = true;
        this.you = 0;
        this.hostSlot = 0;
        this.localServer = new LocalServer(this, profile, botHero, gameMode);
    }

    send(msg) {
        if (this.mode === 'online' && this.ws?.readyState === WebSocket.OPEN) {
            this.ws.send(JSON.stringify(msg));
        } else if (this.mode === 'practice' && this.localServer) {
            this.localServer.handleMsg(this.you, msg);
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
    constructor(net, profile, botHero, gameMode = 'duel') {
        this.net = net;
        this.gameMode = gameMode;
        this.cfg = getModeCfg(gameMode);

        if (this.cfg.type === 'moba') {
            this.sim = new MobaSim(gameMode, { botFill: true });
            this.sim.addPlayer(0, profile.hero, profile.name, false, profile.loadout);
            this.sim.fillBots();
            this.net.emit('welcome', { t: 'welcome', you: 0, hostSlot: 0, code: 'LOCAL', mode: gameMode });
            this.net.emit('lobby', {
                t: 'lobby', mode: gameMode, type: 'moba',
                perTeam: this.cfg.perTeam, maxPlayers: this.cfg.maxPlayers,
                hostSlot: 0, botFill: true,
                players: this.sim.players.filter(Boolean).map(p => ({
                    slot: p.slot, team: p.team, name: p.name, hero: p.heroKey, isBot: p.isBot
                }))
            });
        } else {
            this.sim = new Sim();
            this.sim.addPlayer(0, profile.hero, profile.name);
            this.sim.addPlayer(1, botHero, '小栗');
            this.net.emit('welcome', { t: 'welcome', you: 0, hostSlot: 0, code: 'LOCAL', mode: 'duel' });
            this.net.emit('lobby', {
                t: 'lobby', mode: 'duel', type: 'duel', perTeam: 1, maxPlayers: 2, hostSlot: 0, botFill: false,
                players: this.sim.players.map(p => ({ slot: p.slot, team: p.slot, name: p.name, hero: p.heroKey }))
            });
        }

        this.lastSnap = 0;
        this.interval = setInterval(() => {
            const now = performance.now();
            this.sim.tick(0.05);

            const evs = this.sim.drainEvents();
            if (evs.length) this.net.emit('ev', { t: 'ev', list: evs });

            if (now - this.lastSnap > 100) {
                const snap = this.cfg.type === 'moba' ? this.sim.snapshotForTeam(0) : this.sim.snapshot();
                this.net.emit('snap', { t: 'snap', s: snap });
                this.lastSnap = now;
            }
        }, 50);

        this.sim.start();
    }

    handleMsg(slot, msg) {
        if (this.cfg.type === 'duel' && msg.t === 'state' && slot === 1 - this.net.you) {
            this.net.emit('opp', { t: 'opp', slot, ...msg });
        }
        this.sim.input(slot, msg);
        if (msg.t === 'rematch') {
            this.sim.resetMatch();
            if (this.cfg.type === 'moba') {
                this.sim.fillBots();
                this.sim.start();
            }
            this.net.emit('lobby', {
                t: 'lobby', mode: this.gameMode, type: this.cfg.type,
                perTeam: this.cfg.perTeam, maxPlayers: this.cfg.maxPlayers,
                hostSlot: 0, botFill: this.cfg.type === 'moba',
                players: this.sim.players.filter(Boolean).map(p => ({
                    slot: p.slot, team: p.team !== undefined ? p.team : p.slot, name: p.name, hero: p.heroKey, isBot: !!p.isBot
                }))
            });
        }
    }

    stop() {
        clearInterval(this.interval);
    }
}
