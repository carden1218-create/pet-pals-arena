/**
 * 萌宠决斗场 · Pet Pals Arena
 * Authoritative Combat Simulation (Pure JS, No Imports)
 */

export const HEROES_LITE = {
    chili: { moveSpd: 4.4, range: 3.35, atkRate: 0.56, dmg: 26, maxHp: 2300, qCd: 5.0, eCd: 9.0, rCd: 7.5 },
    lemon: { moveSpd: 4.9, range: 3.75, atkRate: 0.92, dmg: 38, maxHp: 2100, qCd: 7.0, eCd: 12.0, rCd: 6.0 },
    blueberry: { moveSpd: 4.2, range: 3.45, atkRate: 0.62, dmg: 25, maxHp: 2200, qCd: 5.5, eCd: 10.0, rCd: 8.0 },
    coco: { moveSpd: 4.7, range: 3.35, atkRate: 0.68, dmg: 24, maxHp: 2300, qCd: 5.5, eCd: 10.0, rCd: 7.0 },
    taro: { moveSpd: 4.1, range: 3.40, atkRate: 0.56, dmg: 46, maxHp: 2800, qCd: 5.2, eCd: 10.5, rCd: 7.5 },
    chestnut: { moveSpd: 5.0, range: 2.55, atkRate: 0.50, dmg: 34, maxHp: 2600, qCd: 5.5, eCd: 11.0, rCd: 7.5 }
};

const PVP_TUNING = { Q: 3.6, E: 8.0, R: 4.2, CRIT_CHANCE: 0.15, CRIT_MUL: 1.5, ARENA_R: 8.2 };

const CLASH_CFG = {
    triggerDist: 2.25,
    lockDist: 2.15,
    duration: 2.4,
    cooldown: 6.5,
    pushStep: 0.16,
    mashInterval: 0.08,
    shoveDist: 4.0,
    shoveDmg: 95,
    stunDur: 0.55
};

export function sanitizeName(s) {
    if (typeof s !== 'string') return 'Pet';
    return s.replace(/[^\u4e00-\u9fa5a-zA-Z0-9]/g, '').slice(0, 10) || 'Pet';
}

export class Sim {
    constructor() {
        this.clashEnabled = true;
        this.resetMatch();
        this.idCounter = 0;
        this.vidCounter = 0;
        this.pickupId = 0;
        this.now = 0;
    }

    setClashEnabled(enabled) {
        this.clashEnabled = !!enabled;
        if (!this.clashEnabled && this.clash) {
            this.clash = null;
        }
    }

    resetMatch() {
        const oldPlayers = this.players || [];
        this.phase = 'waiting';
        this.timer = 0;
        this.round = 1;
        this.score = [0, 0];
        this.players = [];
        this.events = [];
        this.volumes = [];
        this.pickups = [];
        this.pickupTimer = 5.5;
        this.clash = null;
        this.clashCd = 1.5;
        this.now = 0;
        oldPlayers.forEach(p => { if (p) this.addPlayer(p.slot, p.heroKey, p.name); });
        if (this.players.filter(Boolean).length >= 2) {
            this.phase = 'countdown';
            this.timer = 3;
            this.emit({ e: 'phase', phase: this.phase, timeLeft: 3 });
        }
    }

    addPlayer(slot, heroKey, name) {
        const def = HEROES_LITE[heroKey] || HEROES_LITE.chili;
        this.players[slot] = {
            slot, heroKey, name: sanitizeName(name),
            x: 0, z: slot === 0 ? 4.6 : -4.6, ry: slot === 0 ? Math.PI : 0,
            hp: def.maxHp, maxHp: def.maxHp, shield: 0,
            cds: { atk: 0, q: 0, e: 0, r: 0 },
            status: {}, immunity: 0, invuln: 0,
            alive: true, moving: false, lastStateT: 0
        };
    }

    start() {
        if (this.players.filter(Boolean).length < 2) return;
        this.phase = 'countdown';
        this.timer = 3;
        this.emit({ e: 'phase', phase: this.phase, timeLeft: 3 });
    }

    input(slot, msg) {
        const p = this.players[slot];
        if (!p || !p.alive || !msg || typeof msg !== 'object') return;

        if (msg.t === 'state' && this.phase === 'fight') {
            if (this.clash) return; // locked in body clash
            if (!Number.isFinite(msg.x) || !Number.isFinite(msg.z)) return;
            const canMove = !(p.status.stun || p.status.freeze || p.status.petrify || p.status.float || p.status.root);
            if (canMove) {
                const def = HEROES_LITE[p.heroKey];
                const elapsed = Math.min(0.3, Math.max(0, this.now - p.lastStateT));
                const spdMul = (p.status.slow ? 0.55 : 1.0) * (p.status.haste ? 1.35 : 1.0);
                const maxD = (def.moveSpd * spdMul * elapsed * 1.6) + 0.5;
                const dx = msg.x - p.x, dz = msg.z - p.z;
                const dist = Math.sqrt(dx*dx + dz*dz);
                if (dist > maxD && dist > 0) {
                    p.x += (dx / dist) * maxD;
                    p.z += (dz / dist) * maxD;
                    this.emit({ e: 'pos', slot, x: p.x, z: p.z });
                } else {
                    p.x = msg.x; p.z = msg.z;
                }
                this.clamp(p);
            }
            p.ry = msg.ry || 0;
            p.moving = !!msg.moving;
            p.lastStateT = this.now;
        } else if (msg.t === 'clashMash' && this.phase === 'fight') {
            this.handleClashMash(slot);
        } else if (msg.t === 'cast' && this.phase === 'fight') {
            if (this.clash) {
                if (msg.slot === 'atk') this.handleClashMash(slot);
                return;
            }
            this.handleCast(slot, msg.slot, msg.ry, msg.tx, msg.tz);
        }
    }

    handleCast(slot, skillKey, ry, tx, tz) {
        const p = this.players[slot];
        if (!p || p.cds[skillKey] > 0 || p.status.stun || p.status.freeze || p.status.petrify || p.status.float) return;

        const opp = this.players[1 - slot];
        const def = HEROES_LITE[p.heroKey];
        let cd = 0;
        if (skillKey === 'atk') cd = def.atkRate;
        else cd = def[skillKey + 'Cd'];

        let castRy = ry || 0, targetX = tx, targetZ = tz;
        const distOpp = Math.sqrt((opp.x - p.x)**2 + (opp.z - p.z)**2);
        
        if (skillKey === 'atk') {
            if (distOpp <= def.range * 1.15) {
                castRy = Math.atan2(opp.x - p.x, opp.z - p.z);
                targetX = opp.x; targetZ = opp.z;
            } else {
                targetX = p.x + Math.sin(castRy) * def.range;
                targetZ = p.z + Math.cos(castRy) * def.range;
            }
        } else {
            if (distOpp <= 9 && tx === undefined && tz === undefined) {
                targetX = opp.x; targetZ = opp.z;
            } else if (tx !== undefined && tz !== undefined) {
                const dx = tx - p.x, dz = tz - p.z;
                const d = Math.sqrt(dx*dx + dz*dz) || 1;
                const clampD = Math.min(d, 9);
                targetX = p.x + (dx / d) * clampD;
                targetZ = p.z + (dz / d) * clampD;
                if (!Number.isFinite(targetX)) { targetX = p.x + Math.sin(castRy)*4; targetZ = p.z + Math.cos(castRy)*4; }
            } else {
                targetX = p.x + Math.sin(castRy) * 4;
                targetZ = p.z + Math.cos(castRy) * 4;
            }
            const rdx = targetX - p.x, rdz = targetZ - p.z;
            if (rdx * rdx + rdz * rdz > 0.0025) {
                castRy = Math.atan2(rdx, rdz);
            }
        }

        p.cds[skillKey] = cd;
        const seed = Math.floor(Math.random() * 10000);
        this.emit({ e: 'cast', slot, skill: skillKey, id: p.heroKey + '_' + skillKey, x: p.x, z: p.z, ry: castRy, tx: targetX, tz: targetZ, seed });
        this.createVolumes(slot, p.heroKey, skillKey, p.x, p.z, castRy, targetX, targetZ, seed);
    }

    createVolumes(slot, hero, skill, x, z, ry, tx, tz, seed) {
        const def = HEROES_LITE[hero];
        const b = def.dmg;
        const vid = () => ++this.vidCounter;
        const sid = hero + '_' + skill;

        if (skill === 'atk') {
            if (hero === 'chestnut') this.addVol({ owner: slot, type: 'cone', x, z, ry, r: 2.55, angle: 60, dur: 0.12, dmg: b * 1.15, vid: vid(), sid });
            else if (hero === 'chili') this.addVol({ owner: slot, type: 'projectile', x, z, ry, r: 0.5, speed: 14, maxDist: def.range * 1.15, dmg: b, status: { kind: 'burn', dur: 3.2 }, vid: vid(), sid });
            else if (hero === 'lemon') this.addVol({ owner: slot, type: 'circle', x: tx, z: tz, r: 1.0, delay: 0.08, dur: 0.1, dmg: b, vid: vid(), sid });
            else if (hero === 'blueberry') this.addVol({ owner: slot, type: 'projectile', x, z, ry, r: 0.8, speed: 12, maxDist: def.range * 1.15, dmg: b, status: { kind: 'slow', dur: 2.4 }, splash: 1.25, vid: vid(), sid });
            else if (hero === 'coco') this.addVol({ owner: slot, type: 'projectile', x, z, ry, r: 0.8, speed: 12, maxDist: def.range * 1.15, dmg: b, status: { kind: 'slow', dur: 2.6 }, splash: 1.15, k: 0.25, vid: vid(), sid });
            else if (hero === 'taro') this.addVol({ owner: slot, type: 'circle', x: tx, z: tz, r: 1.05, delay: 0.35, dur: 0.1, dmg: b, k: 0.28, vid: vid(), sid });
        } else if (skill === 'q') {
            const dmg = b * PVP_TUNING.Q;
            if (hero === 'chili') this.addVol({ owner: slot, type: 'cone', x, z, ry, r: 4.5, angle: 35, dur: 2.0, tick: 0.5, dmg: dmg / 4, status: { kind: 'burn', dur: 2 }, vid: vid(), sid });
            else if (hero === 'lemon') {
                for (let i = 0; i < 5; i++) this.addVol({ owner: slot, type: 'circle', x: tx, z: tz, r: 1.2, delay: 0.5 + i * 0.6, dur: 0.1, dmg: dmg / 5, onlyIn: 9, vid: vid(), sid });
            } else if (hero === 'blueberry') {
                this.addVol({ owner: slot, type: 'cone', x, z, ry, r: 4.2, angle: 30, dur: 1.1, tick: 0.5, dmg: dmg / 2, status: { kind: 'slow', dur: 2 }, vid: vid(), sid });
                this.addVol({ owner: slot, type: 'cone', x, z, ry, r: 4.2, angle: 30, delay: 1.0, dur: 0.1, dmg: 0, status: { kind: 'freeze', dur: 1.0 }, vid: vid(), sid });
            } else if (hero === 'coco') this.addVol({ owner: slot, type: 'projectile', x, z, ry, r: 1.2, speed: 7, maxDist: 8, dmg: dmg, k: 0.5, lingering: true, vid: vid(), sid });
            else if (hero === 'taro') this.addVol({ owner: slot, type: 'circle', x: tx, z: tz, r: 1.4, delay: 0.55, dur: 0.2, dmg: dmg, vid: vid(), sid, tele: true });
            else if (hero === 'chestnut') this.addVol({ owner: slot, type: 'ring', r: 1.8, dur: 6.0, tick: 0.5, dmg: dmg / 12, followOwner: true, vid: vid(), sid });
        } else if (skill === 'e') {
            const dmg = b * PVP_TUNING.E;
            if (hero === 'chili') {
                this.addVol({ owner: slot, type: 'line', x, z, ry, len: 7, w: 1.4, dur: 3.2, tick: 0.5, dmg: dmg * 0.6 / 6, vid: vid(), sid });
                for (let i = 0; i < 2; i++) this.addVol({ owner: slot, type: 'chase', x: x + (i ? 1 : -1), z, r: 0.8, dur: 4.5, tick: 0.5, dmg: dmg * 0.4 / 9, speed: 4, vid: vid(), sid });
            } else if (hero === 'lemon') {
                for (let i = 0; i < 6; i++) this.addVol({ owner: slot, type: 'circle', x: 0, z: 0, r: 1.5, delay: 0.6 + i * 0.6, dur: 0.1, dmg: dmg / 6, lockTime: 0.6, followOpp: true, tele: true, status: i === 5 ? { kind: 'stun', dur: 0.6 } : null, vid: vid(), sid });
            } else if (hero === 'blueberry') {
                const p = this.players[slot]; p.invuln = 1.0;
                this.addVol({ owner: slot, type: 'circle', x, z, r: 6, dur: 3, tick: 0.5, dmg: dmg * 0.4 / 6, status: { kind: 'slow', dur: 3 }, vid: vid(), sid });
                this.addVol({ owner: slot, type: 'circle', x, z, r: 6, delay: 1.2, dur: 0.1, dmg: 0, status: { kind: 'freeze', dur: 1.4 }, vid: vid(), sid });
                for (let i = 0; i < 6; i++) this.addVol({ owner: slot, type: 'circle', x: x + (Math.random() - 0.5) * 10, z: z + (Math.random() - 0.5) * 10, r: 1.2, delay: 0.5 + i * 0.4, dur: 0.1, dmg: dmg * 0.6 / 6, tele: true, vid: vid(), sid });
            } else if (hero === 'coco') {
                this.addVol({ owner: slot, type: 'line', x, z, ry, len: 14, w: 7, delay: 0.8, dur: 0.5, dmg: dmg * 0.7, k: 3.0, vid: vid(), sid });
                this.addVol({ owner: slot, type: 'circle', x: x + Math.sin(ry) * 7, z: z + Math.cos(ry) * 7, r: 2.5, delay: 1.3, dur: 2.0, tick: 0.5, dmg: dmg * 0.3 / 4, pull: 1.0, vid: vid(), sid });
            } else if (hero === 'taro') {
                this.addVol({ owner: slot, type: 'circle', x: tx, z: tz, r: 2.5, delay: 0.6, dur: 0.1, dmg: 0, vid: vid(), sid, tele: true });
                for (let i = 0; i < 10; i++) this.addVol({ owner: slot, type: 'circle', x: tx + (Math.random() - 0.5) * 6, z: tz + (Math.random() - 0.5) * 6, r: 1.2, delay: 0.8 + i * 0.3, dur: 0.1, dmg: dmg / 10, tele: true, status: { kind: 'burn', dur: 2 }, vid: vid(), sid });
            } else if (hero === 'chestnut') {
                this.addVol({ owner: slot, type: 'line', x, z, ry, len: 8, w: 2.0, dur: 0.5, dmg: dmg * 0.5, dash: 8, vid: vid(), sid });
                this.addVol({ owner: slot, type: 'circle', x: 0, z: 0, r: 2.6, delay: 0.5, dur: 2.0, tick: 0.4, dmg: dmg * 0.5 / 5, followOwner: true, vid: vid(), sid });
            }
        } else if (skill === 'r') {
            const dmg = b * PVP_TUNING.R;
            if (hero === 'chili') {
                for (let i = 0; i < 4; i++) this.addVol({ owner: slot, type: 'projectile', x, z, ry: ry + (i - 1.5) * 0.3, r: 1, speed: 8, maxDist: 10, dmg: dmg / 4, status: { kind: 'burn', dur: 3 }, curve: (i - 1.5) * 0.5, vid: vid(), sid });
            } else if (hero === 'lemon') {
                for (let i = 0; i < 3; i++) this.addVol({ owner: slot, type: 'circle', x: tx, z: tz, r: 1.6, delay: i * 0.35, dur: 0.1, dmg: dmg / 3, tele: true, vid: vid(), sid });
            } else if (hero === 'blueberry') {
                this.addVol({ owner: slot, type: 'line', x: x - Math.sin(ry)*2, z: z - Math.cos(ry)*2, ry, len: 12, w: 2, delay: 0.3, dur: 0.6, dmg: dmg, k: 2.5, vid: vid(), sid });
            } else if (hero === 'coco') {
                this.addVol({ owner: slot, type: 'projectile', x, z, ry, r: 1.0, speed: 9, maxDist: 12, dmg: dmg * 0.5, status: { kind: 'float', dur: 1.3 }, popDmg: dmg * 0.5, vid: vid(), sid });
            } else if (hero === 'taro') {
                this.addVol({ owner: slot, type: 'circle', x, z, r: 3.2, dur: 0.2, dmg: dmg, status: { kind: 'petrify', dur: 1.2 }, vid: vid(), sid });
            } else if (hero === 'chestnut') {
                this.addVol({ owner: slot, type: 'circle', x: tx, z: tz, r: 2.8, delay: 0.6, dur: 0.2, dmg: dmg, vid: vid(), sid, tele: true });
            }
        }
    }

    addVol(v) {
        v.t = 0; v.hitSet = new Set(); v.nextTick = 0; v.startX = v.x; v.startZ = v.z;
        if (v.tele) this.emit({ e: 'tele', slot: v.owner, id: v.sid, vid: v.vid, x: v.x, z: v.z, r: v.r, dur: v.delay || 0 });
        this.volumes.push(v);
    }

    tick(dt) {
        this.now += dt;
        if (this.phase === 'countdown' || this.phase === 'roundEnd') {
            this.timer -= dt;
            if (this.timer <= 0) {
                if (this.phase === 'countdown') { this.phase = 'fight'; this.timer = 90; }
                else { this.nextRound(); return; }
                this.emit({ e: 'phase', phase: this.phase, timeLeft: Math.ceil(this.timer) });
            }
        } else if (this.phase === 'fight') {
            this.timer -= dt;
            if (this.timer <= 0) { this.endRound(); }
            this.updateCombat(dt);
            this.updatePickups(dt);
            this.updateClash(dt);
        }

        for (const p of this.players) {
            if (!p) continue;
            for (const k in p.cds) p.cds[k] = Math.max(0, p.cds[k] - dt);
            for (const k in p.status) {
                p.status[k] = Math.max(0, p.status[k] - dt);
                if (p.status[k] <= 0) {
                    delete p.status[k];
                    if (k === 'shield') p.shield = 0;
                }
            }
            if (p.immunity > 0) p.immunity -= dt;
            if (p.invuln > 0) p.invuln -= dt;
        }
    }

    // --- M3: Server-Authoritative Arena Pickups ---

    spawnPickup(kind, x, z) {
        const k = kind || 'heal';
        let px = x, pz = z;
        if (!Number.isFinite(px) || !Number.isFinite(pz)) {
            for (let attempt = 0; attempt < 10; attempt++) {
                const ang = Math.random() * Math.PI * 2;
                const rad = 1.8 + Math.random() * 4.2;
                px = Math.cos(ang) * rad;
                pz = Math.sin(ang) * rad;
                const tooClose = this.players.some(p => p && Math.hypot(p.x - px, p.z - pz) < 2.2)
                    || this.pickups.some(it => Math.hypot(it.x - px, it.z - pz) < 2.0);
                if (!tooClose) break;
            }
        }
        const item = { id: ++this.pickupId, kind: k, x: px, z: pz };
        this.pickups.push(item);
        return item;
    }

    updatePickups(dt) {
        this.pickupTimer -= dt;
        if (this.pickupTimer <= 0) {
            this.pickupTimer = 7.5;
            if (this.pickups.length < 2) {
                const r = Math.random();
                const kind = r < 0.65 ? 'heal' : (r < 0.85 ? 'speed' : 'shield');
                this.spawnPickup(kind);
            }
        }
        for (let i = this.pickups.length - 1; i >= 0; i--) {
            const it = this.pickups[i];
            let collector = null;
            let bestD = 1.55;
            for (const p of this.players) {
                if (!p || !p.alive) continue;
                const d = Math.hypot(p.x - it.x, p.z - it.z);
                if (d < bestD) { bestD = d; collector = p; }
            }
            if (collector) {
                let amount = 0;
                if (it.kind === 'heal') {
                    amount = Math.round(collector.maxHp * 0.18);
                    collector.hp = Math.min(collector.maxHp, collector.hp + amount);
                } else if (it.kind === 'speed') {
                    collector.status.haste = 4.5;
                    amount = 35;
                } else if (it.kind === 'shield') {
                    amount = Math.round(collector.maxHp * 0.16);
                    collector.shield = amount;
                    collector.status.shield = 6.5;
                }
                this.emit({ e: 'pickup', id: it.id, kind: it.kind, slot: collector.slot, x: it.x, z: it.z, amount });
                this.pickups.splice(i, 1);
            }
        }
    }

    // --- M4: Toggleable Body Clash (对撞) ---

    startClash() {
        const p0 = this.players[0], p1 = this.players[1];
        if (!this.clashEnabled || !p0 || !p1 || !p0.alive || !p1.alive || this.clash) return false;
        const dx = p1.x - p0.x, dz = p1.z - p0.z;
        const d = Math.hypot(dx, dz) || 1;
        const ax = dx / d, az = dz / d;
        const mx = (p0.x + p1.x) * 0.5, mz = (p0.z + p1.z) * 0.5;
        this.clash = { progress: 0, timer: CLASH_CFG.duration, mx, mz, ax, az, lastMash: [-1, -1] };
        this._syncClashPositions();
        this.emit({ e: 'clashStart', x: mx, z: mz });
        return true;
    }

    _syncClashPositions() {
        if (!this.clash) return;
        const p0 = this.players[0], p1 = this.players[1];
        const half = CLASH_CFG.lockDist * 0.5;
        const shift = -this.clash.progress * 0.55; // p0 pushes toward +a when progress < 0
        const cx = this.clash.mx + this.clash.ax * shift;
        const cz = this.clash.mz + this.clash.az * shift;
        p0.x = cx - this.clash.ax * half; p0.z = cz - this.clash.az * half;
        p1.x = cx + this.clash.ax * half; p1.z = cz + this.clash.az * half;
        this.clamp(p0); this.clamp(p1);
        p0.ry = Math.atan2(this.clash.ax, this.clash.az);
        p1.ry = Math.atan2(-this.clash.ax, -this.clash.az);
        p0.moving = false; p1.moving = false;
        this.emit({ e: 'pos', slot: 0, x: p0.x, z: p0.z, ry: p0.ry });
        this.emit({ e: 'pos', slot: 1, x: p1.x, z: p1.z, ry: p1.ry });
    }

    handleClashMash(slot) {
        if (!this.clash) return;
        if (this.now - this.clash.lastMash[slot] < CLASH_CFG.mashInterval) return;
        this.clash.lastMash[slot] = this.now;
        this.clash.progress = Math.max(-1, Math.min(1, this.clash.progress + (slot === 0 ? -CLASH_CFG.pushStep : CLASH_CFG.pushStep)));
        this._syncClashPositions();
        this.emit({ e: 'clashPulse', slot, progress: this.clash.progress, x: this.clash.mx, z: this.clash.mz });
        if (Math.abs(this.clash.progress) >= 1) {
            this._finishClash();
        }
    }

    _finishClash() {
        if (!this.clash) return;
        const c = this.clash;
        this.clash = null;
        this.clashCd = CLASH_CFG.cooldown;
        const winner = c.progress <= 0 ? 0 : 1;
        const loser = 1 - winner;
        const pW = this.players[winner], pL = this.players[loser];
        if (pW && pL && pL.alive) {
            const dir = winner === 0 ? 1 : -1;
            pL.x += c.ax * dir * CLASH_CFG.shoveDist;
            pL.z += c.az * dir * CLASH_CFG.shoveDist;
            this.clamp(pL);
            this.emit({ e: 'pos', slot: loser, x: pL.x, z: pL.z });
            this.emit({ e: 'clashEnd', winner, loser, x: c.mx, z: c.mz });
            this.applyDmg(winner, loser, CLASH_CFG.shoveDmg, { kind: 'stun', dur: CLASH_CFG.stunDur }, 0, 0, 'clash_shove');
        }
    }

    updateClash(dt) {
        if (!this.clashEnabled) return;
        if (this.clashCd > 0) this.clashCd = Math.max(0, this.clashCd - dt);
        const p0 = this.players[0], p1 = this.players[1];
        if (!p0 || !p1 || !p0.alive || !p1.alive) {
            this.clash = null;
            return;
        }
        if (this.clash) {
            this.clash.timer -= dt;
            if (this.clash.timer <= 0) this._finishClash();
            return;
        }
        if (this.clashCd > 0) return;
        const blocked = (p) => !!(p.status.stun || p.status.freeze || p.status.petrify || p.status.float);
        if (blocked(p0) || blocked(p1)) return;
        const dist = Math.hypot(p1.x - p0.x, p1.z - p0.z);
        if (dist < CLASH_CFG.triggerDist) {
            this.startClash();
        }
    }

    updateCombat(dt) {
        for (let i = this.volumes.length - 1; i >= 0; i--) {
            const v = this.volumes[i];
            const prevT = v.t;
            v.t += dt;
            if (v.delay && v.t < v.delay) {
                if (v.lockTime && v.t >= v.delay - v.lockTime && prevT < v.delay - v.lockTime) {
                    const opp = this.players[1 - v.owner];
                    v.x = opp.x; v.z = opp.z;
                    this.emit({ e: 'tele', slot: v.owner, id: v.sid, vid: v.vid, x: v.x, z: v.z, r: v.r, dur: v.lockTime });
                }
                continue;
            }
            if (v.delay && prevT < v.delay) this.emit({ e: 'strike', slot: v.owner, id: v.sid, vid: v.vid, x: v.x, z: v.z, r: v.r });

            if (v.type === 'projectile') {
                if (v.curve) v.ry += v.curve * dt;
                v.x += Math.sin(v.ry) * v.speed * dt;
                v.z += Math.cos(v.ry) * v.speed * dt;
                if (Math.sqrt((v.x - v.startX)**2 + (v.z - v.startZ)**2) > v.maxDist) v.t = 999;
            } else if (v.type === 'chase') {
                const opp = this.players[1 - v.owner];
                const dx = opp.x - v.x, dz = opp.z - v.z, d = Math.sqrt(dx*dx + dz*dz) || 1;
                v.x += (dx / d) * v.speed * dt; v.z += (dz / d) * v.speed * dt;
            } else if (v.followOwner) {
                const p = this.players[v.owner]; v.x = p.x; v.z = p.z;
            } else if (v.followOpp && v.t < (v.delay || 0)) {
                const opp = this.players[1 - v.owner]; v.x = opp.x; v.z = opp.z;
            }

            if (v.dash) {
                const p = this.players[v.owner]; const s = (v.dash / v.dur) * dt;
                p.x += Math.sin(v.ry) * s; p.z += Math.cos(v.ry) * s;
                this.clamp(p); this.emit({ e: 'pos', slot: p.slot, x: p.x, z: p.z });
            }

            const opp = this.players[1 - v.owner];
            if (opp && opp.alive && !opp.invuln) {
                let hit = false; const dx = opp.x - v.x, dz = opp.z - v.z, d = Math.sqrt(dx*dx + dz*dz);
                if (v.onlyIn) { if (Math.sqrt((opp.x - this.players[v.owner].x)**2 + (opp.z - this.players[v.owner].z)**2) > v.onlyIn) hit = false; else hit = (d < v.r + 0.7); }
                else if (v.type === 'circle' || v.type === 'projectile' || v.type === 'chase') hit = (d < v.r + 0.7);
                else if (v.type === 'cone') {
                    let diff = Math.abs(Math.atan2(dx, dz) - v.ry);
                    if (diff > Math.PI) diff = Math.PI * 2 - diff;
                    hit = (d < v.r + 0.7 && diff < (v.angle * Math.PI / 360));
                } else if (v.type === 'line') {
                    const lx = dx * Math.cos(-v.ry) - dz * Math.sin(-v.ry), lz = dx * Math.sin(-v.ry) + dz * Math.cos(-v.ry);
                    hit = (lx > -v.w/2 - 0.7 && lx < v.w/2 + 0.7 && lz > 0 && lz < v.len);
                } else if (v.type === 'ring') hit = (Math.abs(d - v.r) < 0.8);

                if (hit) {
                    if (v.tick) {
                        if (v.t >= v.nextTick) { this.applyDmg(v.owner, opp.slot, v.dmg, v.status, v.k, v.pull, v.sid); v.nextTick = v.t + v.tick; }
                    } else if (!v.hitSet.has(opp.slot)) {
                        this.applyDmg(v.owner, opp.slot, v.dmg, v.status, v.k, 0, v.sid); v.hitSet.add(opp.slot);
                        if (v.popDmg) {
                            const popDur = v.status && v.status.dur ? v.status.dur : 1.3;
                            this.addVol({ owner: v.owner, type: 'circle', x: opp.x, z: opp.z, r: 1.2, delay: popDur, dur: 0.1, dmg: v.popDmg, followOpp: true, vid: ++this.vidCounter, sid: v.sid });
                        }
                        if (v.type === 'projectile' && !v.lingering) v.t = 999;
                    }
                }
            }
            if (v.t >= (v.delay || 0) + v.dur) this.volumes.splice(i, 1);
        }
    }

    applyDmg(srcS, tgtS, dmg, st, k, pull, sid) {
        const tgt = this.players[tgtS], src = this.players[srcS];
        if (!tgt || !tgt.alive || dmg <= 0) return;
        let d = dmg, crit = Math.random() < PVP_TUNING.CRIT_CHANCE;
        if (crit) d *= PVP_TUNING.CRIT_MUL;
        const totalDmg = Math.floor(d);
        let rem = totalDmg;
        if (tgt.shield > 0) {
            const absorbed = Math.min(tgt.shield, rem);
            tgt.shield -= absorbed;
            rem -= absorbed;
            if (tgt.shield <= 0) delete tgt.status.shield;
        }
        tgt.hp -= rem;
        // M1: Always apply subtle tactile knockback on hit unless overridden by pull/k
        const kb = k || (!pull && sid !== 'clash_shove' ? (crit ? 0.55 : 0.28) : 0);
        if (kb) { const a = Math.atan2(tgt.x - src.x, tgt.z - src.z); tgt.x += Math.sin(a)*kb; tgt.z += Math.cos(a)*kb; this.clamp(tgt); this.emit({e:'pos',slot:tgtS,x:tgt.x,z:tgt.z}); }
        if (pull) { const a = Math.atan2(src.x - tgt.x, src.z - tgt.z); tgt.x += Math.sin(a)*pull; tgt.z += Math.cos(a)*pull; this.clamp(tgt); this.emit({e:'pos',slot:tgtS,x:tgt.x,z:tgt.z}); }
        const ev = { e: 'hit', target: tgtS, src: srcS, dmg: totalDmg, hp: tgt.hp, crit, x: tgt.x, z: tgt.z, id: sid };
        if (st && tgt.immunity <= 0) {
            const dur = Math.min(st.dur, 1.6); tgt.status[st.kind] = dur; ev.status = { kind: st.kind, dur };
            if (['stun', 'freeze', 'petrify', 'float'].includes(st.kind)) tgt.immunity = dur + 2.5;
        }
        this.emit(ev);
        if (tgt.hp <= 0) { tgt.hp = 0; tgt.alive = false; this.clash = null; this.emit({ e: 'ko', slot: tgtS }); this.endRound(srcS); }
    }

    clamp(p) {
        const d = Math.sqrt(p.x*p.x + p.z*p.z);
        if (d > PVP_TUNING.ARENA_R) { const a = Math.atan2(p.x, p.z); p.x = Math.sin(a)*PVP_TUNING.ARENA_R; p.z = Math.cos(a)*PVP_TUNING.ARENA_R; }
    }

    endRound(winS) {
        if (this.phase !== 'fight') return;
        if (winS === undefined) {
            const p0 = this.players[0], p1 = this.players[1];
            const r0 = p0.hp/p0.maxHp, r1 = p1.hp/p1.maxHp;
            winS = r0 > r1 ? 0 : (r1 > r0 ? 1 : -1);
        }
        if (winS !== -1) this.score[winS]++;
        this.phase = 'roundEnd'; this.timer = 3;
        this.emit({ e: 'roundEnd', winner: winS, score: [...this.score] });
        if (this.score[0] >= 2 || this.score[1] >= 2) { this.phase = 'matchEnd'; this.emit({ e: 'matchEnd', winner: this.score[0] >= 2 ? 0 : 1, score: [...this.score] }); }
    }

    nextRound() {
        this.round++; this.phase = 'countdown'; this.timer = 3; this.volumes = [];
        this.pickups = []; this.pickupTimer = 5.5; this.clash = null; this.clashCd = 1.5;
        this.players.forEach(p => {
            p.hp = p.maxHp; p.shield = 0; p.alive = true; p.x = 0; p.z = p.slot === 0 ? 4.6 : -4.6;
            p.ry = p.slot === 0 ? Math.PI : 0; p.cds = { atk: 0, q: 0, e: 0, r: 0 };
            p.status = {}; p.immunity = 0; p.invuln = 0; p.lastStateT = this.now;
        });
        this.emit({ e: 'roundStart', round: this.round });
        this.emit({ e: 'phase', phase: this.phase, timeLeft: 3 });
    }

    emit(ev) { this.events.push(ev); }
    drainEvents() { const out = this.events; this.events = []; return out; }
    snapshot() {
        return {
            phase: this.phase, round: this.round, timeLeft: Math.ceil(this.timer), score: [...this.score],
            pickups: this.pickups.map(it => ({ id: it.id, kind: it.kind, x: it.x, z: it.z })),
            clash: this.clash ? { progress: this.clash.progress, timer: Number(this.clash.timer.toFixed(2)), x: this.clash.mx, z: this.clash.mz } : null,
            players: this.players.map(p => p ? {
                slot: p.slot, hero: p.heroKey, name: p.name, x: p.x, z: p.z, ry: p.ry,
                moving: p.moving, hp: p.hp, maxHp: p.maxHp, shield: p.shield || 0, cds: { ...p.cds }, status: { ...p.status }, alive: p.alive
            } : null)
        };
    }
}
