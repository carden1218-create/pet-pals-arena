/**
 * 萌宠决斗场 · Pet Pals Arena — Authoritative MOBA Simulation (Phase 1 + Phase 2)
 * Pure JS (no browser imports): runs identically in LocalServer and Cloudflare Worker Room DO.
 *
 * Phase 2 additions:
 * - Gen-2 leveling port (Lv.1-15, non-blocking 3-card tray, 8s auto-pick, 12 perks, Lv.5 质变)
 * - 6-skill hero pool -> 3 pre-match loadout picks (incl. mobility per Carden Decision #3) + fixed Energy Ult
 * - Flash summoner spell (5u blink, 0.15s i-frame, 90s CD)
 * - Energy-only Ultimate (0-100 charge on hits/objectives, auto-scales at Lv.6 & Lv.11)
 * - Home-base-only Equipment Shop (18 items, 6 slots, strict fountain-zone validation per Carden Decision #4)
 * - Summon Points Shop + first 3 shared summons (Lightning Strike, Scout Drone, Super Wave)
 */

import { HEROES_LITE, sanitizeName } from './rules.js';
import {
    getModeCfg, TEAM_BASES, LANE_WAYPOINTS,
    getBushAt, getTowersForMode, getJungleCampsForMode,
    clampMobaPos, getHeroRoleLane
} from './moba_layout.js';
import {
    HERO_SKILL_POOLS, getHeroPoolSkill, sanitizeLoadout,
    PERK_POOL, getShopItem, getSummonDef
} from './moba_catalog.js';

const HERO_KEYS = ['chili', 'lemon', 'blueberry', 'coco', 'taro', 'chestnut'];
const BOT_NAMES = ['小栗', '团团', '泡芙', '米米', '豆豆', '布丁', '桃子', '汤圆', '年糕', '奶茶'];

const PVP_TUNING = { CRIT_CHANCE: 0.14, CRIT_MUL: 1.5 };
const MAX_MINIONS = 78;
const MAX_VOLUMES = 90;
const SHOP_RADIUS = 22.0; // Home-base fountain shop zone radius (Carden Decision #4, 300x300 map)

export class MobaSim {
    constructor(modeId = 'moba5v5', opts = {}) {
        this.modeId = modeId;
        this.cfg = getModeCfg(modeId);
        this.botFill = opts.botFill !== undefined ? !!opts.botFill : !!this.cfg.botFill;
        this.winCondition = opts.win || this.cfg.win || 'crystal';
        this.resetMatch();
    }

    resetMatch() {
        const oldHumans = (this.players || []).filter(p => p && !p.isBot);
        this.phase = 'lobby';
        this.time = 0;
        this.countdown = 3;
        this.winner = -1;
        this.teamKills = [0, 0];
        this.teamTowers = [0, 0];
        this.teamSummonCds = [{}, {}];
        this.players = new Array(this.cfg.maxPlayers).fill(null);
        this.events = [];
        this.volumes = [];
        this.minions = [];
        this.camps = [];
        this.monsters = [];
        this.towers = [];
        this.drones = [];
        this.tanks = [];
        this.pings = [];

        this.vidCounter = 0;
        this.midCounter = 0;
        this.jidCounter = 0;
        this.waveNum = 0;
        this.nextWaveT = 10;
        this.passiveGoldT = 0;

        this._initTowers();
        this._initJungle();

        for (const h of oldHumans) {
            this.addPlayer(h.slot, h.heroKey, h.name, false, h.loadout);
        }
    }

    _initTowers() {
        const defs = getTowersForMode(this.modeId);
        this.towers = defs.map(d => ({
            ...d, alive: true, cd: 0, tgtKey: null, ramp: 0
        }));
    }

    _initJungle() {
        const defs = getJungleCampsForMode(this.modeId);
        this.camps = defs.map(d => ({
            ...d, respawnLeft: d.firstSpawn || 2, aliveIds: []
        }));
        this.monsters = [];
    }

    getTeamForSlot(slot) {
        return slot < this.cfg.perTeam ? 0 : 1;
    }

    findOpenSlot(preferredTeam = -1) {
        const pt = this.cfg.perTeam;
        const order = preferredTeam === 0
            ? [...Array(pt).keys(), ...Array(pt).keys().map(i => i + pt)]
            : preferredTeam === 1
                ? [...Array(pt).keys().map(i => i + pt), ...Array(pt).keys()]
                : (() => {
                    const arr = [];
                    for (let i = 0; i < pt; i++) { arr.push(i); arr.push(i + pt); }
                    return arr;
                })();
        for (const s of order) {
            if (!this.players[s] || this.players[s].isBot) return s;
        }
        return -1;
    }

    addPlayer(slot, heroKey, name, isBot = false, loadoutOverride = null) {
        if (slot < 0 || slot >= this.cfg.maxPlayers) return null;
        const hk = HEROES_LITE[heroKey] ? heroKey : 'chili';
        const def = HEROES_LITE[hk];
        const team = this.getTeamForSlot(slot);
        const idxInTeam = team === 0 ? slot : slot - this.cfg.perTeam;
        const sp = TEAM_BASES[team].spawns[idxInTeam % TEAM_BASES[team].spawns.length];
        const enemyBase = TEAM_BASES[1 - team].crystal;
        const ry = Math.atan2(enemyBase.x - sp.x, enemyBase.z - sp.z);
        const loadout = sanitizeLoadout(hk, loadoutOverride);

        const p = {
            slot, team, idxInTeam,
            heroKey: hk,
            name: sanitizeName(name),
            isBot: !!isBot,
            lane: getHeroRoleLane(idxInTeam, this.modeId),
            x: sp.x, z: sp.z, ry,
            baseMaxHp: def.maxHp,
            hp: def.maxHp, maxHp: def.maxHp, shield: 0,
            level: 1, xp: 0, xpNext: 120,
            gold: 350, energy: 0, summonPts: 0,
            kills: 0, deaths: 0, assists: 0, cs: 0,
            loadout, // [qSkillId, rSkillId, fSkillId]
            skillLvs: { [loadout[0]]: 1, [loadout[1]]: 1, [loadout[2]]: 1 },
            perks: {}, // perkId -> stack count
            pendingCards: [], // queued 3-card offers [{ cards, ttl }]
            items: [], // max 6 item IDs
            bonusStats: { hp: 0, dmgPct: 0, crit: 0, spd: 0, cdr: 0 },
            cds: { atk: 0, q: 0, r: 0, f: 0, e: 0, flash: 0 },
            globalLock: 0,
            status: {}, buffs: {},
            immunity: 0, invuln: 0,
            alive: true, respawnT: 0, moving: false,
            lastStateT: 0, lastAtkHeroT: -99, lastRevealT: -99,
            lastDmgBy: -1, lastDmgT: -99,
            companionCd: 0,
            botNextActT: 0.4 + Math.random() * 0.4,
            botWpIdx: 0
        };
        this.players[slot] = p;
        return p;
    }

    movePlayerSlot(fromSlot, targetTeam) {
        if (this.phase !== 'lobby') return fromSlot;
        const p = this.players[fromSlot];
        if (!p) return fromSlot;
        const start = targetTeam === 0 ? 0 : this.cfg.perTeam;
        const end = start + this.cfg.perTeam;
        for (let s = start; s < end; s++) {
            if (!this.players[s]) {
                this.players[fromSlot] = null;
                this.addPlayer(s, p.heroKey, p.name, p.isBot, p.loadout);
                return s;
            }
        }
        return fromSlot;
    }

    fillBots() {
        for (let team = 0; team < 2; team++) {
            const usedHeroes = new Set();
            const start = team * this.cfg.perTeam;
            for (let s = start; s < start + this.cfg.perTeam; s++) {
                if (this.players[s]) usedHeroes.add(this.players[s].heroKey);
            }
            for (let s = start; s < start + this.cfg.perTeam; s++) {
                if (!this.players[s]) {
                    const pool = HERO_KEYS.filter(k => !usedHeroes.has(k));
                    const hk = pool.length ? pool[s % pool.length] : HERO_KEYS[s % HERO_KEYS.length];
                    usedHeroes.add(hk);
                    this.addPlayer(s, hk, BOT_NAMES[s % BOT_NAMES.length], true);
                }
            }
        }
    }

    start() {
        if (this.botFill) this.fillBots();
        this.phase = 'countdown';
        this.countdown = 3;
        this.emit({ e: 'phase', phase: this.phase, timeLeft: 3 });
    }

    isAtHomeShop(p) {
        if (!p) return false;
        const fn = TEAM_BASES[p.team].fountain;
        return Math.hypot(p.x - fn.x, p.z - fn.z) <= SHOP_RADIUS;
    }

    _recalcStats(p) {
        const bs = { hp: 0, dmgPct: 0, crit: 0, spd: 0, cdr: 0 };
        for (const id of p.items) {
            const it = getShopItem(id);
            if (!it?.stats) continue;
            if (it.stats.hp) bs.hp += it.stats.hp;
            if (it.stats.dmgPct) bs.dmgPct += it.stats.dmgPct;
            if (it.stats.crit) bs.crit += it.stats.crit;
            if (it.stats.spd) bs.spd += it.stats.spd;
            if (it.stats.cdr) bs.cdr += it.stats.cdr;
        }
        // Perk passive bonuses
        if (p.perks.vitality) bs.hp += p.perks.vitality * 320;
        if (p.perks.power) bs.dmgPct += p.perks.power * 0.18;
        if (p.perks.crit) bs.crit += p.perks.crit * 0.14;
        if (p.perks.haste) bs.spd += p.perks.haste * 0.65;
        // Base MOBA valley move speed tuning (+1.3u/s so 373u fountain-to-fountain takes ~52-58s like HoK)
        bs.spd += 1.3;
        bs.cdr = Math.min(0.45, bs.cdr);
        p.bonusStats = bs;

        const lvlHpMul = Math.pow(1.04, p.level - 1);
        const newMax = Math.round(p.baseMaxHp * lvlHpMul) + bs.hp;
        const diff = newMax - p.maxHp;
        p.maxHp = newMax;
        if (diff > 0 && p.alive) p.hp = Math.min(p.maxHp, p.hp + diff);
        else p.hp = Math.min(p.maxHp, p.hp);
    }

    // --- Player Input ---

    input(slot, msg) {
        const p = this.players[slot];
        if (!p || !msg || typeof msg !== 'object') return;

        if (msg.t === 'ping' && this.phase === 'fight') {
            if (!Number.isFinite(msg.x) || !Number.isFinite(msg.z)) return;
            const kind = ['attack', 'retreat', 'omw'].includes(msg.kind) ? msg.kind : 'attack';
            const ping = { id: ++this.vidCounter, team: p.team, slot, kind, x: msg.x, z: msg.z, left: 3.5 };
            this.pings.push(ping);
            this.emit({ e: 'ping', ...ping });
            return;
        }
        if (msg.t === 'pickCard' && this.phase === 'fight') {
            this.handlePickCard(slot, msg.idx);
            return;
        }
        if (msg.t === 'buy' && this.phase === 'fight') {
            this.handleBuy(slot, msg.itemId);
            return;
        }
        if (msg.t === 'summon' && this.phase === 'fight') {
            this.handleSummon(slot, msg.id, msg.tx, msg.tz);
            return;
        }

        if (!p.alive || this.phase !== 'fight') return;

        if (msg.t === 'state') {
            if (!Number.isFinite(msg.x) || !Number.isFinite(msg.z)) return;
            const canMove = !(p.status.stun || p.status.freeze || p.status.petrify || p.status.float || p.status.root);
            if (canMove) {
                const def = HEROES_LITE[p.heroKey];
                const elapsed = Math.min(0.3, Math.max(0.02, this.time - p.lastStateT));
                const spdMul = (p.status.slow ? 0.55 : 1.0) * (p.status.haste ? 1.35 : 1.0) * (p.buffs.epic ? 1.12 : 1.0);
                const effSpd = (def.moveSpd + p.bonusStats.spd) * spdMul;
                const maxD = (effSpd * elapsed * 1.65) + 0.65;
                const dx = msg.x - p.x, dz = msg.z - p.z;
                const dist = Math.hypot(dx, dz);
                if (dist > maxD && dist > 0) {
                    p.x += (dx / dist) * maxD;
                    p.z += (dz / dist) * maxD;
                    this.emit({ e: 'pos', slot, x: p.x, z: p.z });
                } else {
                    p.x = msg.x; p.z = msg.z;
                }
                clampMobaPos(this.modeId, p);
            }
            if (Number.isFinite(msg.ry)) p.ry = msg.ry;
            p.moving = !!msg.moving;
            p.lastStateT = this.time;
        } else if (msg.t === 'flash') {
            this.handleFlash(slot, msg.ry, msg.tx, msg.tz);
        } else if (msg.t === 'cast') {
            this.handleCast(slot, msg.slot, msg.ry, msg.tx, msg.tz);
        }
    }

    // --- Phase 2: Flash Summoner Spell (5u instant blink, 0.15s i-frames, 90s CD) ---

    handleFlash(slot, ry, tx, tz) {
        const p = this.players[slot];
        if (!p || !p.alive || p.cds.flash > 0) return;
        if (p.status.stun || p.status.freeze || p.status.petrify || p.status.root) return;

        let ang = Number.isFinite(ry) ? ry : p.ry;
        if (Number.isFinite(tx) && Number.isFinite(tz)) {
            const dx = tx - p.x, dz = tz - p.z;
            if (dx * dx + dz * dz > 0.04) ang = Math.atan2(dx, dz);
        }
        const fx = p.x, fz = p.z;
        const blinkDist = 5.0;
        p.x += Math.sin(ang) * blinkDist;
        p.z += Math.cos(ang) * blinkDist;
        p.ry = ang;
        clampMobaPos(this.modeId, p);
        p.cds.flash = 90.0;
        p.invuln = Math.max(p.invuln, 0.15); // §9.5: 0.15s timed dodge i-frames!
        this.emit({ e: 'pos', slot, x: p.x, z: p.z, ry: p.ry });
        this.emit({ e: 'flash', slot, fx, fz, tx: p.x, tz: p.z });
    }

    // --- Phase 2: Home-Base-Only Equipment Shop (Carden Decision #4) ---

    handleBuy(slot, itemId) {
        const p = this.players[slot];
        const item = getShopItem(itemId);
        if (!p || !item) return false;
        if (!this.isAtHomeShop(p)) {
            this.emit({ e: 'shopError', slot, reason: 'not_at_base' });
            return false;
        }
        if (p.items.length >= 6) {
            this.emit({ e: 'shopError', slot, reason: 'full' });
            return false;
        }
        if (p.gold < item.cost) {
            this.emit({ e: 'shopError', slot, reason: 'no_gold' });
            return false;
        }
        p.gold -= item.cost;
        p.items.push(item.id);
        this._recalcStats(p);
        this.emit({ e: 'equip', slot, itemId: item.id, nameZh: item.nameZh, nameEn: item.nameEn, tier: item.tier, x: p.x, z: p.z });
        return true;
    }

    // --- Phase 2: Summon Points Shop (ALL 7 Shared + 6 Hero-Exclusive Summons, §10) ---

    handleSummon(slot, summonId, tx, tz) {
        const p = this.players[slot];
        const def = getSummonDef(summonId);
        if (!p || !def) return false;
        if (def.exclusive && def.heroKey && def.heroKey !== p.heroKey) return false;
        const teamCds = this.teamSummonCds[p.team];
        if ((teamCds[def.id] || 0) > 0 || p.summonPts < def.cost) return false;

        p.summonPts = Math.max(0, Math.round((p.summonPts - def.cost) * 10) / 10);
        teamCds[def.id] = def.cd;

        const targetX = Number.isFinite(tx) ? tx : p.x + Math.sin(p.ry) * 9;
        const targetZ = Number.isFinite(tz) ? tz : p.z + Math.cos(p.ry) * 9;
        const dirA = Math.atan2(targetX - p.x, targetZ - p.z);

        if (def.id === 'lightning_strike') {
            this.emit({ e: 'summonWarn', id: def.id, team: p.team, slot, x: targetX, z: targetZ, r: def.aim.radius, dur: def.warnDur });
            this._addVol({
                owner: slot, team: p.team, type: 'circle',
                x: targetX, z: targetZ, r: def.aim.radius,
                delay: def.warnDur, dur: 0.15, dmg: def.dmg,
                status: { kind: 'stun', dur: def.stunDur },
                tele: true, vid: ++this.vidCounter, sid: 'summon_strike'
            });
        } else if (def.id === 'scout_drone') {
            const drone = {
                id: ++this.vidCounter, team: p.team, owner: slot,
                x: targetX, z: targetZ, left: def.dur, visionR: def.visionR, peckCd: 0.6
            };
            this.drones.push(drone);
            this.emit({ e: 'summonDrone', ...drone });
        } else if (def.id === 'minion_wave') {
            this._spawnSuperSummonWave(p.team, 'mid');
            this.emit({ e: 'summonWave', team: p.team, slot, lane: 'mid' });
        } else if (def.id === 'missile_barrage') {
            const cnt = def.count || 3;
            for (let i = 0; i < cnt; i++) {
                const ang = (i / cnt) * Math.PI * 2;
                const mx = targetX + Math.cos(ang) * 2.4;
                const mz = targetZ + Math.sin(ang) * 2.4;
                const del = def.warnDur + i * 0.36;
                this._addVol({
                    owner: slot, team: p.team, type: 'circle',
                    x: mx, z: mz, r: 3.4, delay: del, dur: 0.16, dmg: def.dmg,
                    tele: true, vid: ++this.vidCounter, sid: 'summon_missile'
                });
            }
            this.emit({ e: 'summonFx', id: def.id, team: p.team, slot, x: targetX, z: targetZ, ry: dirA, r: def.aim.radius, dur: def.warnDur });
        } else if (def.id === 'radish_tank') {
            const tank = {
                id: ++this.vidCounter, team: p.team, owner: slot,
                x: p.x + Math.sin(p.ry) * 2.6, z: p.z + Math.cos(p.ry) * 2.6, ry: p.ry,
                hp: def.hp, maxHp: def.hp, dmg: def.dmg, left: def.dur, cd: 0.5, atkT: 0, moving: true
            };
            clampMobaPos(this.modeId, tank);
            this.tanks.push(tank);
            this.emit({ e: 'summonFx', id: def.id, team: p.team, slot, x: tank.x, z: tank.z, ry: tank.ry, r: 3.0, dur: 0.5 });
        } else if (def.id === 'carpet_bomber') {
            const cnt = def.count || 5;
            for (let i = 0; i < cnt; i++) {
                const dist = -7.0 + i * 3.5;
                const bx = targetX + Math.sin(dirA) * dist;
                const bz = targetZ + Math.cos(dirA) * dist;
                this._addVol({
                    owner: slot, team: p.team, type: 'circle',
                    x: bx, z: bz, r: 3.5, delay: def.warnDur + i * 0.24, dur: 0.16, dmg: def.dmg,
                    tele: true, vid: ++this.vidCounter, sid: 'summon_bomber'
                });
            }
            this.emit({ e: 'summonFx', id: def.id, team: p.team, slot, x: targetX, z: targetZ, ry: dirA, r: 4.0, dur: def.warnDur });
        } else if (def.id === 'orbital_cannon') {
            this._addVol({
                owner: slot, team: p.team, type: 'circle',
                x: targetX, z: targetZ, r: def.aim.radius,
                delay: def.warnDur, dur: def.dur || 3.0, tick: 0.45, dmg: def.dmg,
                tele: true, vid: ++this.vidCounter, sid: 'summon_orbital'
            });
            this.emit({ e: 'summonFx', id: def.id, team: p.team, slot, x: targetX, z: targetZ, ry: dirA, r: def.aim.radius, dur: def.warnDur });
        } else {
            // All 6 Hero-Exclusive Summons (Mega Chili Nuke, Thunder God Storm, Glacial Mammoth, Pirate Shipwreck, Meteor Shower, Sky Sword Array)
            const st = def.id === 'blue_ice_titan' ? { kind: 'freeze', dur: 1.3 }
                : def.id === 'taro_meteor' ? { kind: 'petrify', dur: 1.1 }
                : def.id === 'lemon_thundergod' ? { kind: 'stun', dur: 0.65 }
                : def.id === 'chili_nuke' ? { kind: 'burn', dur: 3.2 }
                : null;
            if (def.id === 'lemon_thundergod') {
                for (let i = 0; i < 8; i++) {
                    const ang = i * 1.1;
                    const rad = (i % 3) * 2.0;
                    this._addVol({
                        owner: slot, team: p.team, type: 'circle',
                        x: targetX + Math.cos(ang) * rad, z: targetZ + Math.sin(ang) * rad,
                        r: 3.0, delay: def.warnDur + i * 0.28, dur: 0.15, dmg: def.dmg,
                        status: st, tele: true, vid: ++this.vidCounter, sid: def.id
                    });
                }
            } else if (def.id === 'taro_meteor') {
                this._addVol({
                    owner: slot, team: p.team, type: 'circle',
                    x: targetX, z: targetZ, r: def.aim.radius,
                    delay: def.warnDur, dur: 0.2, dmg: def.dmg * 1.4,
                    status: st, tele: true, vid: ++this.vidCounter, sid: def.id
                });
                for (let i = 0; i < 6; i++) {
                    const a = (i / 6) * Math.PI * 2;
                    this._addVol({
                        owner: slot, team: p.team, type: 'circle',
                        x: targetX + Math.cos(a) * 4.5, z: targetZ + Math.sin(a) * 4.5,
                        r: 2.8, delay: def.warnDur + 0.25 + i * 0.12, dur: 0.15, dmg: def.dmg * 0.7,
                        tele: true, vid: ++this.vidCounter, sid: def.id
                    });
                }
            } else {
                this._addVol({
                    owner: slot, team: p.team, type: 'circle',
                    x: targetX, z: targetZ, r: def.aim.radius,
                    delay: def.warnDur, dur: 0.25, dmg: def.dmg,
                    status: st, tele: true, vid: ++this.vidCounter, sid: def.id
                });
            }
            this.emit({ e: 'summonFx', id: def.id, team: p.team, slot, x: targetX, z: targetZ, ry: dirA, r: def.aim.radius, dur: def.warnDur });
        }
        return true;
    }

    _spawnSuperSummonWave(team, lane = 'mid') {
        const wps = LANE_WAYPOINTS[lane];
        const startPt = team === 0 ? wps[0] : wps[wps.length - 1];
        const nextPt = team === 0 ? wps[1] : wps[wps.length - 2];
        const dirA = Math.atan2(nextPt[0] - startPt[0], nextPt[1] - startPt[1]);
        const kinds = ['super', 'super', 'ranged', 'ranged'];
        for (let i = 0; i < kinds.length; i++) {
            if (this.minions.length >= MAX_MINIONS) break;
            const k = kinds[i];
            const col = (i % 2 === 0 ? -1.4 : 1.4);
            const row = Math.floor(i / 2) * 1.9;
            const px = startPt[0] + Math.cos(dirA) * col - Math.sin(dirA) * row;
            const pz = startPt[1] - Math.sin(dirA) * col - Math.cos(dirA) * row;
            const stats = k === 'super'
                ? { hp: 1750, dmg: 74, range: 2.6, gold: 60, xp: 55, spd: 3.8 }
                : { hp: 480, dmg: 34, range: 4.8, gold: 24, xp: 24, spd: 3.8 };
            this.minions.push({
                id: ++this.midCounter, team, lane, kind: k,
                x: px, z: pz, ry: dirA, hp: stats.hp, maxHp: stats.hp,
                dmg: stats.dmg, range: stats.range, spd: stats.spd,
                gold: stats.gold, xp: stats.xp, wpIdx: 1, cd: 0, alive: true
            });
        }
    }

    // --- Phase 2: Non-Blocking 3-Card Level-Up Offer (§5) ---

    _rollLevelUpOffer(p) {
        if (p.pendingCards.length >= 2) return;
        const cards = [];
        const upgradable = p.loadout.filter(id => (p.skillLvs[id] || 1) < 5);

        // At least 1 skill card (guaranteed whenever any loadout skill < Lv.5)
        if (upgradable.length) {
            const pickId = upgradable[Math.floor(Math.random() * upgradable.length)];
            const sk = getHeroPoolSkill(p.heroKey, pickId);
            const nextLv = (p.skillLvs[pickId] || 1) + 1;
            cards.push({
                kind: 'skill', id: pickId, nextLv, evolve: nextLv === 5,
                nameZh: sk.nameZh, nameEn: sk.nameEn,
                descZh: nextLv === 5 ? '【Lv.5 质变】威力大增、范围扩大、冷却缩减!' : `升级至 Lv.${nextLv} (+14%伤害, -5%冷却)`,
                descEn: nextLv === 5 ? '[Lv.5 EVOLVE] Bigger blast, +28% range, -18% CD!' : `Upgrade to Lv.${nextLv} (+14% dmg, -5% CD)`
            });
        }

        // Fill remaining slots with distinct behaviour perks from gen-2 PERK_POOL
        const shuffled = [...PERK_POOL].sort(() => Math.random() - 0.5);
        for (const pk of shuffled) {
            if (cards.length >= 3) break;
            cards.push({
                kind: 'perk', id: pk.id, ico: pk.ico,
                nameZh: pk.nameZh, nameEn: pk.nameEn,
                descZh: pk.descZh, descEn: pk.descEn
            });
        }

        p.pendingCards.push({ cards, ttl: 8.0 });
        this.emit({ e: 'cardOffer', slot: p.slot, offer: p.pendingCards[0] });
    }

    handlePickCard(slot, idx) {
        const p = this.players[slot];
        if (!p || !p.pendingCards.length) return false;
        const offer = p.pendingCards.shift();
        const card = offer.cards[Math.max(0, Math.min(offer.cards.length - 1, idx | 0))];
        if (!card) return false;

        if (card.kind === 'skill') {
            p.skillLvs[card.id] = Math.min(5, (p.skillLvs[card.id] || 1) + 1);
        } else {
            p.perks[card.id] = (p.perks[card.id] || 0) + 1;
            if (card.id === 'vitality' && p.alive) {
                this._recalcStats(p);
                p.hp = Math.min(p.maxHp, p.hp + Math.round(p.maxHp * 0.30));
            } else {
                this._recalcStats(p);
            }
        }
        this.emit({ e: 'cardPicked', slot, card });
        return true;
    }

    // --- Casting (Loadout Q/R/F + Energy Ult E + Basic Attack ATK) ---

    _findNearestEnemyTarget(p, maxRange) {
        let best = null, bestScore = Infinity;
        for (const o of this.players) {
            if (!o || !o.alive || o.team === p.team) continue;
            const d = Math.hypot(o.x - p.x, o.z - p.z);
            if (d <= maxRange && d < bestScore) { bestScore = d; best = o; }
        }
        if (best) return best;
        // Priority: low-HP minion for easier last-hitting (§6.5)
        let bestMinion = null, bestMinHp = Infinity;
        for (const m of this.minions) {
            if (!m.alive || m.team === p.team) continue;
            const d = Math.hypot(m.x - p.x, m.z - p.z);
            if (d <= maxRange && m.hp < bestMinHp) { bestMinHp = m.hp; bestMinion = m; }
        }
        if (bestMinion) return bestMinion;
        for (const j of this.monsters) {
            if (!j.alive) continue;
            const d = Math.hypot(j.x - p.x, j.z - p.z);
            if (d <= maxRange && d < bestScore) { bestScore = d; best = j; }
        }
        if (best) return best;
        for (const tw of this.towers) {
            if (!tw.alive || tw.team === p.team || !this.isTowerVulnerable(tw)) continue;
            const d = Math.hypot(tw.x - p.x, tw.z - p.z) - tw.r * 0.6;
            if (d <= maxRange && d < bestScore) { bestScore = d; best = tw; }
        }
        return best;
    }

    handleCast(slot, skillKey, ry, tx, tz) {
        const p = this.players[slot];
        if (!p || !p.alive) return;
        if (p.status.stun || p.status.freeze || p.status.petrify || p.status.float) return;
        if (skillKey !== 'atk' && p.globalLock > 0) return;

        // Normalize aliases
        const k = skillKey === 's1' ? 'q' : (skillKey === 's2' ? 'r' : (skillKey === 's3' ? 'f' : (skillKey === 'ult' ? 'e' : skillKey)));
        if (!['atk', 'q', 'r', 'f', 'e'].includes(k)) return;

        // §6.4 Energy Ultimate: NO cooldown, requires 100 energy!
        if (k === 'e') {
            if (p.energy < 100) return;
        } else if (p.cds[k] > 0) {
            return;
        }

        const def = HEROES_LITE[p.heroKey];
        const reachMul = 1 + (p.perks.pierce || 0) * 0.15;
        const cdrMul = (1 - p.bonusStats.cdr) * (p.buffs.blue ? 0.78 : 1.0);
        const atkSpdMul = 1 / (1 + (p.perks.haste || 0) * 0.18);

        let castRy = Number.isFinite(ry) ? ry : p.ry;
        let targetX = tx, targetZ = tz;
        let skillId = `${p.heroKey}_atk`;
        let poolDef = null;
        let skillLv = 1;

        if (k === 'atk') {
            const effRange = def.range * reachMul;
            if (Number.isFinite(tx) && Number.isFinite(tz)) {
                const dx = tx - p.x, dz = tz - p.z;
                if (dx * dx + dz * dz > 0.04) castRy = Math.atan2(dx, dz);
                targetX = p.x + Math.sin(castRy) * effRange;
                targetZ = p.z + Math.cos(castRy) * effRange;
            } else {
                const tgt = this._findNearestEnemyTarget(p, effRange * 1.25);
                if (tgt) {
                    castRy = Math.atan2(tgt.x - p.x, tgt.z - p.z);
                    targetX = tgt.x; targetZ = tgt.z;
                } else {
                    targetX = p.x + Math.sin(castRy) * effRange;
                    targetZ = p.z + Math.cos(castRy) * effRange;
                }
            }
            p.cds.atk = def.atkRate * atkSpdMul;
        } else if (k === 'e') {
            const ultDef = HERO_SKILL_POOLS[p.heroKey].ult;
            skillId = ultDef.id;
            p.energy = 0; // Consumes 100 energy!
            p.globalLock = 0.25;
        } else {
            const idx = k === 'q' ? 0 : (k === 'r' ? 1 : 2);
            skillId = p.loadout[idx];
            poolDef = getHeroPoolSkill(p.heroKey, skillId);
            skillLv = p.skillLvs[skillId] || 1;
            const lvCdMul = (1 - (skillLv - 1) * 0.05) * (skillLv >= 5 ? 0.82 : 1.0);
            p.cds[k] = Math.max(1.5, (poolDef?.cd || 6.0) * lvCdMul * cdrMul);
            p.globalLock = 0.25;
        }

        if (k !== 'atk') {
            const maxR = (poolDef?.aim?.maxRange || poolDef?.aim?.range || 9.5) * reachMul;
            if (!Number.isFinite(tx) || !Number.isFinite(tz)) {
                const tgt = this._findNearestEnemyTarget(p, maxR);
                if (tgt) { targetX = tgt.x; targetZ = tgt.z; }
                else { targetX = p.x + Math.sin(castRy) * Math.min(6, maxR); targetZ = p.z + Math.cos(castRy) * Math.min(6, maxR); }
            } else {
                const dx = tx - p.x, dz = tz - p.z;
                const d = Math.hypot(dx, dz) || 1;
                const clampD = Math.min(d, maxR);
                targetX = p.x + (dx / d) * clampD;
                targetZ = p.z + (dz / d) * clampD;
            }
            const rdx = targetX - p.x, rdz = targetZ - p.z;
            if (rdx * rdx + rdz * rdz > 0.0025) castRy = Math.atan2(rdx, rdz);
        }

        p.ry = castRy;
        p.lastRevealT = this.time;
        const seed = Math.floor(Math.random() * 10000);
        // Map legacy FX key for existing hero FX modules + pass exact skillId for new skills!
        const fxSkill = k === 'atk' ? 'atk' : (k === 'e' ? 'e' : (skillId.includes('fan') || skillId.includes('zeus') || skillId.includes('breath') || skillId.includes('torn') || skillId.includes('spire') || skillId.includes('spin') ? 'q' : (skillId.includes('storm') || skillId.includes('arc') || skillId.includes('mammoth') || skillId.includes('bubble') || skillId.includes('quake') || skillId.includes('rain') ? 'r' : 'custom')));

        this.emit({
            e: 'cast', slot, team: p.team, skill: fxSkill, keySlot: k,
            id: skillId, skillLv, evolved: skillLv >= 5,
            x: p.x, z: p.z, ry: castRy, tx: targetX, tz: targetZ, seed
        });
        this._createVolumes(p, k, skillId, poolDef, skillLv, castRy, targetX, targetZ);
    }

    _createVolumes(p, keySlot, skillId, poolDef, skillLv, ry, tx, tz) {
        if (this.volumes.length >= MAX_VOLUMES) this.volumes.shift();
        const def = HEROES_LITE[p.heroKey];
        const lvlScale = (1 + (p.level - 1) * 0.06) * (1 + p.bonusStats.dmgPct) * (p.buffs.epic ? 1.15 : 1.0);
        const evoMul = skillLv >= 5 ? 1.28 : 1.0;
        const skScale = (1 + (skillLv - 1) * 0.14) * evoMul;
        const b = def.dmg * lvlScale;
        const vid = () => ++this.vidCounter;
        const slot = p.slot, team = p.team, x = p.x, z = p.z;
        const reachMul = (1 + (p.perks.pierce || 0) * 0.15) * (skillLv >= 5 ? 1.22 : 1.0);

        if (keySlot === 'atk') {
            const mult = 1 + (p.perks.multishot || 0) * 0.28;
            const atkDmg = b * mult;
            const burnSt = p.perks.burn ? { kind: 'burn', dur: 2.5 } : null;
            if (p.heroKey === 'chestnut') this._addVol({ owner: slot, team, type: 'cone', x, z, ry, r: 2.8 * reachMul, angle: 72, dur: 0.12, dmg: atkDmg * 1.15, status: burnSt, vid: vid(), sid: skillId });
            else if (p.heroKey === 'chili') this._addVol({ owner: slot, team, type: 'projectile', x, z, ry, r: 0.7, speed: 14, maxDist: def.range * 1.2 * reachMul, dmg: atkDmg, status: { kind: 'burn', dur: 2.5 }, vid: vid(), sid: skillId });
            else if (p.heroKey === 'lemon') this._addVol({ owner: slot, team, type: 'circle', x: tx, z: tz, r: 1.2, delay: 0.08, dur: 0.1, dmg: atkDmg, status: burnSt, vid: vid(), sid: skillId });
            else if (p.heroKey === 'blueberry') this._addVol({ owner: slot, team, type: 'projectile', x, z, ry, r: 0.85, speed: 12, maxDist: def.range * 1.2 * reachMul, dmg: atkDmg, status: { kind: 'slow', dur: 2.0 }, vid: vid(), sid: skillId });
            else if (p.heroKey === 'coco') this._addVol({ owner: slot, team, type: 'projectile', x, z, ry, r: 0.85, speed: 12, maxDist: def.range * 1.2 * reachMul, dmg: atkDmg, status: { kind: 'slow', dur: 2.0 }, k: 0.25, vid: vid(), sid: skillId });
            else this._addVol({ owner: slot, team, type: 'circle', x: tx, z: tz, r: 1.25, delay: 0.28, dur: 0.1, dmg: atkDmg, k: 0.25, status: burnSt, vid: vid(), sid: skillId });
            return;
        }

        if (keySlot === 'e') {
            // Energy Ultimate auto-scales at Lv.6 (+22%) & Lv.11 (+45%)
            const ultTier = p.level >= 11 ? 1.45 : (p.level >= 6 ? 1.22 : 1.0);
            const dmg = b * 7.8 * ultTier;
            if (p.heroKey === 'chili') this._addVol({ owner: slot, team, type: 'line', x, z, ry, len: 8.5, w: 2.2, dur: 2.8, tick: 0.45, dmg: dmg / 6, status: { kind: 'burn', dur: 2.2 }, vid: vid(), sid: skillId });
            else if (p.heroKey === 'lemon') {
                for (let i = 0; i < 6; i++) this._addVol({ owner: slot, team, type: 'circle', x: tx + (Math.random() - 0.5) * 3.5, z: tz + (Math.random() - 0.5) * 3.5, r: 1.9, delay: 0.45 + i * 0.4, dur: 0.1, dmg: dmg / 6, tele: true, status: i === 5 ? { kind: 'stun', dur: 0.7 } : null, vid: vid(), sid: skillId });
            } else if (p.heroKey === 'blueberry') {
                p.invuln = 0.8;
                this._addVol({ owner: slot, team, type: 'circle', x: tx, z: tz, r: 5.2, dur: 2.5, tick: 0.5, dmg: dmg / 5, status: { kind: 'freeze', dur: 0.9 }, tele: true, vid: vid(), sid: skillId });
            } else if (p.heroKey === 'coco') this._addVol({ owner: slot, team, type: 'line', x, z, ry, len: 13, w: 5.8, delay: 0.6, dur: 0.45, dmg, k: 2.4, vid: vid(), sid: skillId });
            else if (p.heroKey === 'taro') {
                for (let i = 0; i < 6; i++) this._addVol({ owner: slot, team, type: 'circle', x: tx + (Math.random() - 0.5) * 5.2, z: tz + (Math.random() - 0.5) * 5.2, r: 1.8, delay: 0.55 + i * 0.28, dur: 0.1, dmg: dmg / 6, tele: true, status: { kind: 'burn', dur: 2 }, vid: vid(), sid: skillId });
            } else {
                this._addVol({ owner: slot, team, type: 'line', x, z, ry, len: 8.5, w: 2.4, dur: 0.45, dmg: dmg * 0.5, dash: 8.5, vid: vid(), sid: skillId });
                this._addVol({ owner: slot, team, type: 'circle', x, z, r: 3.2, delay: 0.45, dur: 1.8, tick: 0.45, dmg: dmg * 0.5 / 4, followOwner: true, vid: vid(), sid: skillId });
            }
            return;
        }

        // Loadout Pool Skill (covers all 36 hero pool skills including mobility!)
        const kind = poolDef?.kind || 'proj';
        const dmg = b * (poolDef?.dmgMul || 3.5) * skScale;
        const st = poolDef?.status || null;
        const kb = poolDef?.kb || 0;

        if (kind === 'dash' || kind === 'blink') {
            p.invuln = Math.max(p.invuln, 0.15); // §6.6 / §9.5: timed 0.15s i-frames at mobility start!
            const dist = (poolDef.dashDist || 6.0) * reachMul;
            if (kind === 'blink') {
                p.x += Math.sin(ry) * dist; p.z += Math.cos(ry) * dist;
                clampMobaPos(this.modeId, p);
                this.emit({ e: 'pos', slot, x: p.x, z: p.z, ry });
                this._addVol({ owner: slot, team, type: 'circle', x: p.x, z: p.z, r: 2.8 * (skillLv >= 5 ? 1.25 : 1), dur: 0.18, dmg, status: st, k: kb, vid: vid(), sid: skillId });
            } else {
                this._addVol({ owner: slot, team, type: 'line', x, z, ry, len: dist, w: 2.4, dur: 0.32, dmg, dash: dist, status: st, k: kb, vid: vid(), sid: skillId });
            }
        } else if (kind === 'shield') {
            const shAmt = Math.round(p.maxHp * (0.18 + skillLv * 0.025));
            p.shield = Math.max(p.shield, shAmt);
            p.status.shield = 4.5;
            this._addVol({ owner: slot, team, type: 'circle', x, z, r: 2.9 * (skillLv >= 5 ? 1.25 : 1), dur: 0.25, dmg, followOwner: true, vid: vid(), sid: skillId });
        } else if (kind === 'heal') {
            const healAmt = Math.round(p.maxHp * (0.16 + skillLv * 0.025));
            for (const ally of this.players) {
                if (ally && ally.alive && ally.team === team && Math.hypot(ally.x - tx, ally.z - tz) <= 4.5) {
                    ally.hp = Math.min(ally.maxHp, ally.hp + healAmt);
                    this.emit({ e: 'pickup', kind: 'heal', slot: ally.slot, x: ally.x, z: ally.z, amount: healAmt });
                }
            }
        } else if (kind === 'cone') {
            this._addVol({ owner: slot, team, type: 'cone', x, z, ry, r: 5.0 * reachMul, angle: 56, dur: 1.4, tick: 0.35, dmg: dmg / 4, status: st || { kind: 'burn', dur: 2 }, vid: vid(), sid: skillId });
        } else if (kind === 'fanproj') {
            const cnt = skillLv >= 5 ? 5 : 4;
            for (let i = 0; i < cnt; i++) {
                this._addVol({ owner: slot, team, type: 'projectile', x, z, ry: ry + (i - (cnt - 1) / 2) * 0.24, r: 1.1, speed: 9.2, maxDist: 10 * reachMul, dmg: dmg / cnt, status: st, vid: vid(), sid: skillId });
            }
        } else if (kind === 'lob') {
            const rad = (poolDef?.aim?.radius || 2.5) * (skillLv >= 5 ? 1.25 : 1);
            this._addVol({ owner: slot, team, type: 'circle', x: tx, z: tz, r: rad, delay: 0.55, dur: 0.2, dmg, status: st, tele: true, vid: vid(), sid: skillId });
        } else if (kind === 'zone') {
            const rad = (poolDef?.aim?.radius || 3.0) * (skillLv >= 5 ? 1.25 : 1);
            this._addVol({ owner: slot, team, type: 'circle', x: tx, z: tz, r: rad, dur: 2.6, tick: 0.52, dmg: dmg / 5, status: st || { kind: 'slow', dur: 2 }, tele: true, vid: vid(), sid: skillId });
        } else if (kind === 'multi_strike') {
            const cnt = skillLv >= 5 ? 5 : 4;
            for (let i = 0; i < cnt; i++) {
                this._addVol({ owner: slot, team, type: 'circle', x: tx, z: tz, r: 1.75, delay: 0.32 + i * 0.38, dur: 0.1, dmg: dmg / cnt, tele: true, vid: vid(), sid: skillId });
            }
        } else if (kind === 'nova') {
            this._addVol({ owner: slot, team, type: 'circle', x, z, r: 3.8 * (skillLv >= 5 ? 1.25 : 1), dur: 0.2, dmg, status: st, vid: vid(), sid: skillId });
        } else if (kind === 'orbit') {
            this._addVol({ owner: slot, team, type: 'ring', x, z, r: 2.4 * (skillLv >= 5 ? 1.25 : 1), dur: 4.5, tick: 0.45, dmg: dmg / 10, followOwner: true, vid: vid(), sid: skillId });
        } else if (kind === 'line') {
            this._addVol({ owner: slot, team, type: 'line', x, z, ry, len: 10.5 * reachMul, w: 2.4, delay: 0.2, dur: 0.45, dmg, status: st, k: kb, vid: vid(), sid: skillId });
        } else {
            // proj / pierce / chain
            this._addVol({
                owner: slot, team, type: 'projectile', x, z, ry,
                r: 1.25, speed: kind === 'pierce' ? 13 : 10, maxDist: 10.5 * reachMul,
                dmg, status: st, k: kb, lingering: kind === 'pierce', chain: kind === 'chain',
                vid: vid(), sid: skillId
            });
        }
    }

    _addVol(v) {
        v.t = 0; v.hitSet = new Set(); v.nextTick = 0; v.startX = v.x; v.startZ = v.z;
        if (v.tele) this.emit({ e: 'tele', slot: v.owner, id: v.sid, vid: v.vid, x: v.x, z: v.z, r: v.r, dur: v.delay || 0 });
        this.volumes.push(v);
    }

    // --- Main Tick (20 Hz) ---

    tick(dt) {
        if (this.phase === 'countdown') {
            this.countdown -= dt;
            if (this.countdown <= 0) {
                this.phase = 'fight';
                this.emit({ e: 'phase', phase: 'fight', timeLeft: 0 });
            }
            return;
        }
        if (this.phase !== 'fight') return;

        this.time += dt;
        this.passiveGoldT += dt;
        if (this.passiveGoldT >= 1.0) {
            this.passiveGoldT -= 1.0;
            for (const p of this.players) { if (p) p.gold += 3; }
        }

        // Team summon cooldowns
        for (const tCds of this.teamSummonCds) {
            for (const k in tCds) tCds[k] = Math.max(0, tCds[k] - dt);
        }

        // Player timers, fountain regen, level-up auto-pick, blue buff energy, companion perk
        for (const p of this.players) {
            if (!p) continue;
            for (const k in p.cds) p.cds[k] = Math.max(0, p.cds[k] - dt);
            if (p.globalLock > 0) p.globalLock = Math.max(0, p.globalLock - dt);
            for (const k in p.status) {
                p.status[k] = Math.max(0, p.status[k] - dt);
                if (p.status[k] <= 0) {
                    delete p.status[k];
                    if (k === 'shield') p.shield = 0;
                }
            }
            for (const k in p.buffs) {
                p.buffs[k] = Math.max(0, p.buffs[k] - dt);
                if (p.buffs[k] <= 0) delete p.buffs[k];
            }
            if (p.immunity > 0) p.immunity -= dt;
            if (p.invuln > 0) p.invuln -= dt;

            // Blue buff gives passive energy regen (§6.4)
            if (p.alive && p.buffs.blue && p.energy < 100) {
                this._addEnergy(p, 3.0 * dt);
            }

            // Non-blocking 3-card tray 8s auto-pick timer (§5.2)
            if (p.pendingCards.length) {
                if (p.isBot) {
                    this.handlePickCard(p.slot, 0);
                } else {
                    p.pendingCards[0].ttl -= dt;
                    if (p.pendingCards[0].ttl <= 0) this.handlePickCard(p.slot, 0);
                }
            }

            // Gen-2 Companion Mini-Pet Perk (only targets minions/monsters in PvP per §5.2)
            if (p.alive && p.perks.companion) {
                p.companionCd -= dt;
                if (p.companionCd <= 0) {
                    p.companionCd = 1.1;
                    const m = this.minions.find(mn => mn.alive && mn.team !== p.team && Math.hypot(mn.x - p.x, mn.z - p.z) < 7.5);
                    if (m) this._damageMinion(m, 34 * p.perks.companion, p.slot, p.team);
                    else {
                        const j = this.monsters.find(jn => jn.alive && Math.hypot(jn.x - p.x, jn.z - p.z) < 7.5);
                        if (j) this._damageMonster(j, 34 * p.perks.companion, p.slot);
                    }
                }
            }

            if (!p.alive) {
                p.respawnT -= dt;
                if (p.respawnT <= 0) {
                    const sp = TEAM_BASES[p.team].spawns[p.idxInTeam % TEAM_BASES[p.team].spawns.length];
                    p.alive = true;
                    p.hp = p.maxHp;
                    p.x = sp.x; p.z = sp.z;
                    p.status = {}; p.invuln = 1.0;
                    this.emit({ e: 'respawn', slot: p.slot, x: p.x, z: p.z });
                }
            } else {
                const fn = TEAM_BASES[p.team].fountain;
                if (Math.hypot(p.x - fn.x, p.z - fn.z) <= fn.r && p.hp < p.maxHp) {
                    p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.10 * dt);
                }
            }
        }

        // Update Scout Drones (§10: reveal fog + peck nearby enemy minions)
        for (let i = this.drones.length - 1; i >= 0; i--) {
            const dr = this.drones[i];
            dr.left -= dt;
            dr.peckCd -= dt;
            if (dr.peckCd <= 0) {
                dr.peckCd = 1.15;
                const mn = this.minions.find(m => m.alive && m.team !== dr.team && Math.hypot(m.x - dr.x, m.z - dr.z) <= 6.5);
                if (mn) this._damageMinion(mn, 48, dr.owner, dr.team);
            }
            if (dr.left <= 0) this.drones.splice(i, 1);
        }

        // Update Radish Tanks (30s summoned companion tank marching & shelling enemies/towers!)
        for (let i = this.tanks.length - 1; i >= 0; i--) {
            const tk = this.tanks[i];
            tk.left -= dt;
            if (tk.cd > 0) tk.cd -= dt;
            if (tk.atkT > 0) tk.atkT = Math.max(0, tk.atkT - dt);
            tk.moving = false;
            const owner = this.players[tk.owner];
            let tgt = this.players.find(o => o && o.alive && o.team !== tk.team && Math.hypot(o.x - tk.x, o.z - tk.z) <= 10.5)
                || this.minions.find(m => m.alive && m.team !== tk.team && Math.hypot(m.x - tk.x, m.z - tk.z) <= 10.0)
                || this.towers.find(tw => tw.alive && tw.team !== tk.team && this.isTowerVulnerable(tw) && Math.hypot(tw.x - tk.x, tw.z - tk.z) <= 11.5);
            if (tgt) {
                const dx = tgt.x - tk.x, dz = tgt.z - tk.z, d = Math.hypot(dx, dz) || 1;
                tk.ry = Math.atan2(dx, dz);
                if (d > 7.2) { tk.x += (dx / d) * 4.5 * dt; tk.z += (dz / d) * 4.5 * dt; tk.moving = true; }
                else if (tk.cd <= 0) {
                    tk.cd = 1.25; tk.atkT = 0.38;
                    if (tgt.slot !== undefined) this._damageHero(tgt, tk.dmg, tk.owner, tk.team, null, 0.5, 'summon_tank');
                    else if (tgt.lane && tgt.tier) this._damageTower(tgt, tk.dmg * 1.4, tk.owner, tk.team);
                    else this._damageMinion(tgt, tk.dmg * 1.3, tk.owner, tk.team);
                }
            } else if (owner && owner.alive) {
                const dx = owner.x - tk.x, dz = owner.z - tk.z, d = Math.hypot(dx, dz);
                if (d > 4.2) {
                    tk.ry = Math.atan2(dx, dz);
                    tk.x += (dx / d) * 5.2 * dt; tk.z += (dz / d) * 5.2 * dt; tk.moving = true;
                }
            }
            if (tk.left <= 0 || tk.hp <= 0) this.tanks.splice(i, 1);
        }

        // Update pings
        for (let i = this.pings.length - 1; i >= 0; i--) {
            this.pings[i].left -= dt;
            if (this.pings[i].left <= 0) this.pings.splice(i, 1);
        }

        if (this.time >= this.nextWaveT) {
            this.spawnWaveNow();
            this.nextWaveT += 30;
        }

        this._updateVolumes(dt);
        this._updateMinions(dt);
        this._updateJungle(dt);
        this._updateTowers(dt);
        this._updateBots(dt);
    }

    _addEnergy(p, amount) {
        if (!p || amount <= 0) return;
        const wasFull = p.energy >= 100;
        p.energy = Math.min(100, p.energy + amount);
        if (!wasFull && p.energy >= 100) {
            this.emit({ e: 'ultReady', slot: p.slot });
        }
    }

    // --- Minion Waves ---

    spawnWaveNow() {
        this.waveNum++;
        const isCannonWave = this.waveNum % 3 === 0;
        for (const lane of this.cfg.lanes) {
            const wps = LANE_WAYPOINTS[lane];
            for (const team of [0, 1]) {
                const enemyHigh = this.towers.find(t => t.id === `t_${1 - team}_${lane}_high`);
                const hasSuper = enemyHigh && !enemyHigh.alive;

                const kinds = ['melee', 'melee', 'melee', 'ranged', 'ranged'];
                if (hasSuper) kinds.push('super');
                else if (isCannonWave) kinds.push('cannon');

                const startPt = team === 0 ? wps[0] : wps[wps.length - 1];
                const nextPt = team === 0 ? wps[1] : wps[wps.length - 2];
                const dirA = Math.atan2(nextPt[0] - startPt[0], nextPt[1] - startPt[1]);

                for (let i = 0; i < kinds.length; i++) {
                    if (this.minions.length >= MAX_MINIONS) break;
                    const k = kinds[i];
                    const row = Math.floor(i / 2);
                    const col = (i % 2 === 0 ? -1 : 1) * 1.1;
                    const perpX = Math.cos(dirA) * col - Math.sin(dirA) * (row * 1.7);
                    const perpZ = -Math.sin(dirA) * col - Math.cos(dirA) * (row * 1.7);
                    const stats = k === 'super'
                        ? { hp: 1650, dmg: 68, range: 2.6, gold: 75, xp: 60, spd: 4.8 }
                        : k === 'cannon'
                            ? { hp: 1050, dmg: 52, range: 5.0, gold: 55, xp: 45, spd: 4.6 }
                            : k === 'ranged'
                                ? { hp: 420, dmg: 30, range: 4.8, gold: 26, xp: 28, spd: 4.9 }
                                : { hp: 620, dmg: 22, range: 2.1, gold: 32, xp: 32, spd: 5.0 };
                    this.minions.push({
                        id: ++this.midCounter, team, lane, kind: k,
                        x: startPt[0] + perpX, z: startPt[1] + perpZ, ry: dirA,
                        hp: stats.hp, maxHp: stats.hp,
                        dmg: stats.dmg, range: stats.range, spd: stats.spd,
                        gold: stats.gold, xp: stats.xp, wpIdx: 1, cd: 0, atkT: 0, moving: true, alive: true
                    });
                }
            }
        }
    }

    _updateMinions(dt) {
        for (let i = this.minions.length - 1; i >= 0; i--) {
            const m = this.minions[i];
            if (!m.alive) { this.minions.splice(i, 1); continue; }
            if (m.cd > 0) m.cd -= dt;
            if (m.atkT > 0) m.atkT = Math.max(0, m.atkT - dt);
            m.moving = false;

            let tgt = null, tgtType = null, bestD = 7.8;
            for (const o of this.minions) {
                if (!o.alive || o.team === m.team) continue;
                const d = Math.hypot(o.x - m.x, o.z - m.z);
                if (d < bestD) { bestD = d; tgt = o; tgtType = 'minion'; }
            }
            if (!tgt) {
                for (const tw of this.towers) {
                    if (!tw.alive || tw.team === m.team || !this.isTowerVulnerable(tw)) continue;
                    const d = Math.hypot(tw.x - m.x, tw.z - m.z) - tw.r * 0.5;
                    if (d < bestD) { bestD = d; tgt = tw; tgtType = 'tower'; }
                }
            }
            if (!tgt) {
                for (const p of this.players) {
                    if (!p || !p.alive || p.team === m.team) continue;
                    const d = Math.hypot(p.x - m.x, p.z - m.z);
                    if (d < 6.5 && (this.time - p.lastAtkHeroT < 3.0 || d < 4.5)) {
                        bestD = d; tgt = p; tgtType = 'hero';
                    }
                }
            }

            if (tgt) {
                const dx = tgt.x - m.x, dz = tgt.z - m.z;
                const d = Math.hypot(dx, dz) || 1;
                m.ry = Math.atan2(dx, dz);
                const effRange = m.range + (tgtType === 'tower' ? tgt.r * 0.7 : 0.4);
                if (d > effRange) {
                    m.x += (dx / d) * m.spd * dt;
                    m.z += (dz / d) * m.spd * dt;
                    m.moving = true;
                } else if (m.cd <= 0) {
                    m.cd = 1.05;
                    m.atkT = 0.35;
                    if (tgtType === 'minion') this._damageMinion(tgt, m.dmg, -1, m.team);
                    else if (tgtType === 'tower') this._damageTower(tgt, m.dmg, -1, m.team);
                    else if (tgtType === 'hero') this._damageHero(tgt, m.dmg, -1, m.team, null, 0, 'minion_atk');
                }
            } else {
                const wps = LANE_WAYPOINTS[m.lane];
                const idx = m.team === 0 ? Math.min(m.wpIdx, wps.length - 1) : Math.max(0, wps.length - 1 - m.wpIdx);
                const wp = wps[idx];
                const dx = wp[0] - m.x, dz = wp[1] - m.z;
                const d = Math.hypot(dx, dz);
                if (d < 4.0 && m.wpIdx < wps.length - 1) m.wpIdx++;
                else if (d > 0.1) {
                    m.ry = Math.atan2(dx, dz);
                    m.x += (dx / d) * m.spd * dt;
                    m.z += (dz / d) * m.spd * dt;
                    m.moving = true;
                }
            }
        }
    }

    // --- Jungle Camps & Epic Monster ---

    spawnEpicNow() {
        const c = this.camps.find(cp => cp.kind === 'epic');
        if (c && c.aliveIds.length === 0) {
            c.respawnLeft = 0;
            this._spawnCamp(c);
        }
    }

    _spawnCamp(c) {
        c.aliveIds = [];
        for (let i = 0; i < c.count; i++) {
            const ang = (i / Math.max(1, c.count)) * Math.PI * 2;
            const spread = c.count > 1 ? 1.8 : 0;
            const id = ++this.jidCounter;
            this.monsters.push({
                id, campId: c.id, kind: c.kind,
                homeX: c.x + Math.cos(ang) * spread,
                homeZ: c.z + Math.sin(ang) * spread,
                x: c.x + Math.cos(ang) * spread,
                z: c.z + Math.sin(ang) * spread,
                ry: Math.atan2(-c.x, -c.z),
                hp: c.hp, maxHp: c.hp, dmg: c.dmg,
                gold: c.gold, xp: c.xp,
                r: c.kind === 'epic' ? 3.0 : ((c.kind === 'red' || c.kind === 'blue' || c.kind === 'golem') ? 1.65 : 1.15),
                aggroSlot: -1, cd: 0, atkT: 0, moving: false, leashing: false, alive: true
            });
            c.aliveIds.push(id);
        }
        if (c.kind === 'epic') this.emit({ e: 'epicSpawn', x: c.x, z: c.z });
    }

    _updateJungle(dt) {
        for (const c of this.camps) {
            if (c.aliveIds.length === 0) {
                c.respawnLeft -= dt;
                if (c.respawnLeft <= 0) this._spawnCamp(c);
            }
        }
        for (let i = this.monsters.length - 1; i >= 0; i--) {
            const j = this.monsters[i];
            if (!j.alive) { this.monsters.splice(i, 1); continue; }
            if (j.cd > 0) j.cd -= dt;
            if (j.atkT > 0) j.atkT = Math.max(0, j.atkT - dt);
            j.moving = false;

            const distHome = Math.hypot(j.x - j.homeX, j.z - j.homeZ);
            if (distHome > 9.0) { j.leashing = true; j.aggroSlot = -1; }
            if (j.leashing) {
                if (distHome < 0.6) { j.leashing = false; j.hp = j.maxHp; }
                else {
                    const dx = j.homeX - j.x, dz = j.homeZ - j.z;
                    j.ry = Math.atan2(dx, dz);
                    j.x += (dx / distHome) * 5.2 * dt;
                    j.z += (dz / distHome) * 5.2 * dt;
                    j.moving = true;
                    j.hp = Math.min(j.maxHp, j.hp + j.maxHp * 0.18 * dt);
                }
                continue;
            }

            const tgt = j.aggroSlot >= 0 ? this.players[j.aggroSlot] : null;
            if (tgt && tgt.alive) {
                const d = Math.hypot(tgt.x - j.x, tgt.z - j.z);
                if (d > 10.5) { j.aggroSlot = -1; j.leashing = true; continue; }
                j.ry = Math.atan2(tgt.x - j.x, tgt.z - j.z);
                if (d > j.r + 1.6) {
                    j.x += ((tgt.x - j.x) / d) * 3.6 * dt;
                    j.z += ((tgt.z - j.z) / d) * 3.6 * dt;
                    j.moving = true;
                } else if (j.cd <= 0) {
                    j.cd = j.kind === 'epic' ? 1.35 : 1.15;
                    j.atkT = 0.42;
                    this._damageHero(tgt, j.dmg, -1, -1, null, 0, `jungle_${j.kind}`);
                }
            }
        }
    }

    // --- Towers & Vulnerability ---

    isTowerVulnerable(tw) {
        if (!tw.alive) return false;
        if (tw.req) {
            const pre = this.towers.find(t => t.id === tw.req);
            if (pre && pre.alive) return false;
        }
        if (tw.reqAny && tw.reqAny.length) {
            const anyDown = tw.reqAny.some(id => {
                const pre = this.towers.find(t => t.id === id);
                return !pre || !pre.alive;
            });
            if (!anyDown) return false;
        }
        return true;
    }

    _updateTowers(dt) {
        for (const tw of this.towers) {
            if (!tw.alive) continue;
            if (tw.cd > 0) tw.cd -= dt;
            if (tw.cd > 0) continue;

            let tgt = null, tgtKind = null, tgtKey = null, bestD = tw.range;
            for (const p of this.players) {
                if (!p || !p.alive || p.team === tw.team) continue;
                const d = Math.hypot(p.x - tw.x, p.z - tw.z);
                if (d <= tw.range && (this.time - p.lastAtkHeroT) < 2.5) {
                    tgt = p; tgtKind = 'hero'; tgtKey = `h_${p.slot}`; break;
                }
            }
            if (!tgt) {
                for (const m of this.minions) {
                    if (!m.alive || m.team === tw.team) continue;
                    const d = Math.hypot(m.x - tw.x, m.z - tw.z);
                    if (d < bestD) { bestD = d; tgt = m; tgtKind = 'minion'; tgtKey = `m_${m.id}`; }
                }
            }
            if (!tgt) {
                bestD = tw.range;
                for (const p of this.players) {
                    if (!p || !p.alive || p.team === tw.team) continue;
                    const d = Math.hypot(p.x - tw.x, p.z - tw.z);
                    if (d < bestD) { bestD = d; tgt = p; tgtKind = 'hero'; tgtKey = `h_${p.slot}`; }
                }
            }

            if (!tgt) { tw.tgtKey = null; tw.ramp = 0; continue; }

            tw.cd = 1.05;
            if (tgtKind === 'hero') {
                if (tw.tgtKey === tgtKey) tw.ramp = Math.min(4, tw.ramp + 1);
                else { tw.tgtKey = tgtKey; tw.ramp = 0; }
                const shotDmg = Math.round(tw.dmg * (1 + 0.4 * tw.ramp));
                this._damageHero(tgt, shotDmg, -1, tw.team, null, 0, 'tower_shot');
            } else {
                tw.tgtKey = tgtKey; tw.ramp = 0;
                this._damageMinion(tgt, tw.dmg * 1.15, -1, tw.team);
            }
            this.emit({ e: 'towerShot', tid: tw.id, team: tw.team, fx: tw.x, fz: tw.z, tx: tgt.x, tz: tgt.z, tgtKind });
        }
    }

    // --- Combat Volumes ---

    _updateVolumes(dt) {
        for (let i = this.volumes.length - 1; i >= 0; i--) {
            const v = this.volumes[i];
            const prevT = v.t;
            v.t += dt;
            if (v.delay && v.t < v.delay) continue;
            if (v.delay && prevT < v.delay) {
                this.emit({ e: 'strike', slot: v.owner, id: v.sid, vid: v.vid, x: v.x, z: v.z, r: v.r });
            }

            if (v.type === 'projectile') {
                v.x += Math.sin(v.ry) * v.speed * dt;
                v.z += Math.cos(v.ry) * v.speed * dt;
                if (Math.hypot(v.x - v.startX, v.z - v.startZ) > v.maxDist) v.t = 999;
            } else if (v.followOwner) {
                const own = this.players[v.owner];
                if (own) { v.x = own.x; v.z = own.z; }
            }
            if (v.dash) {
                const own = this.players[v.owner];
                if (own && own.alive) {
                    const step = (v.dash / v.dur) * dt;
                    own.x += Math.sin(v.ry) * step;
                    own.z += Math.cos(v.ry) * step;
                    clampMobaPos(this.modeId, own);
                    this.emit({ e: 'pos', slot: own.slot, x: own.x, z: own.z });
                }
            }

            const hitTest = (tx, tz, extraR = 0.7) => {
                const dx = tx - v.x, dz = tz - v.z, d = Math.hypot(dx, dz);
                if (v.type === 'circle' || v.type === 'projectile') return d < v.r + extraR;
                if (v.type === 'cone') {
                    let diff = Math.abs(Math.atan2(dx, dz) - v.ry);
                    if (diff > Math.PI) diff = Math.PI * 2 - diff;
                    return d < v.r + extraR && diff < (v.angle * Math.PI / 360);
                }
                if (v.type === 'line') {
                    const lx = dx * Math.cos(-v.ry) - dz * Math.sin(-v.ry);
                    const lz = dx * Math.sin(-v.ry) + dz * Math.cos(-v.ry);
                    return lx > -v.w / 2 - extraR && lx < v.w / 2 + extraR && lz > -0.5 && lz < v.len;
                }
                if (v.type === 'ring') return Math.abs(d - v.r) < 1.1 + extraR * 0.4;
                return false;
            };

            const canHitNow = v.tick ? (v.t >= v.nextTick) : true;
            if (canHitNow) {
                let consumed = false;
                const tryApply = (key, fn) => {
                    if (v.tick || !v.hitSet.has(key)) {
                        fn();
                        if (!v.tick) v.hitSet.add(key);
                        if (v.type === 'projectile' && !v.lingering) consumed = true;
                    }
                };

                for (const opp of this.players) {
                    if (!opp || !opp.alive || opp.team === v.team || opp.invuln) continue;
                    if (hitTest(opp.x, opp.z, 0.85)) {
                        tryApply(`h_${opp.slot}`, () => {
                            const src = this.players[v.owner];
                            if (src) src.lastAtkHeroT = this.time;
                            const st = (src && src.buffs.red && !v.status) ? { kind: 'burn', dur: 2.2 } : v.status;
                            this._damageHero(opp, v.dmg, v.owner, v.team, st, v.k || 0, v.sid);
                            // Chain / Split perk secondary bounce (0.4x PvP)
                            if (src && (v.chain || src.perks.chain || src.perks.split)) {
                                const bonus = v.dmg * 0.4;
                                const near = this.players.find(o2 => o2 && o2.alive && o2.team !== v.team && o2.slot !== opp.slot && Math.hypot(o2.x - opp.x, o2.z - opp.z) < 6.0);
                                if (near) this._damageHero(near, bonus, v.owner, v.team, null, 0, `${v.sid}_chain`);
                            }
                        });
                        if (consumed) break;
                    }
                }
                if (!consumed) {
                    for (const m of this.minions) {
                        if (!m.alive || m.team === v.team) continue;
                        if (hitTest(m.x, m.z, 0.65)) {
                            tryApply(`m_${m.id}`, () => this._damageMinion(m, v.dmg, v.owner, v.team));
                            if (consumed) break;
                        }
                    }
                }
                if (!consumed) {
                    for (const j of this.monsters) {
                        if (!j.alive) continue;
                        if (hitTest(j.x, j.z, j.r)) {
                            tryApply(`j_${j.id}`, () => this._damageMonster(j, v.dmg, v.owner));
                            if (consumed) break;
                        }
                    }
                }
                if (!consumed) {
                    for (const tw of this.towers) {
                        if (!tw.alive || tw.team === v.team || !this.isTowerVulnerable(tw)) continue;
                        if (hitTest(tw.x, tw.z, tw.r)) {
                            tryApply(`t_${tw.id}`, () => this._damageTower(tw, v.dmg, v.owner, v.team));
                            if (consumed) break;
                        }
                    }
                }
                if (v.tick) v.nextTick = v.t + v.tick;
                if (consumed) v.t = 999;
            }

            if (v.t >= (v.delay || 0) + v.dur) this.volumes.splice(i, 1);
        }
    }

    // --- Damage, Rewards & Leveling ---

    _grantXp(p, amount) {
        if (!p || p.level >= 15) return;
        const xpMul = 1 + (p.perks.economy || 0) * 0.25;
        p.xp += Math.round(amount * xpMul);
        while (p.level < 15 && p.xp >= p.xpNext) {
            p.xp -= p.xpNext;
            p.level++;
            p.xpNext = Math.round(p.xpNext * 1.24 + 40);
            this._recalcStats(p);
            p.hp = Math.min(p.maxHp, p.hp + Math.round(p.maxHp * 0.08));
            this.emit({ e: 'levelUp', slot: p.slot, level: p.level, x: p.x, z: p.z });
            this._rollLevelUpOffer(p);
        }
    }

    _shareXpNear(team, x, z, xpAmount, killerSlot = -1) {
        const allies = this.players.filter(p => p && p.alive && p.team === team && Math.hypot(p.x - x, p.z - z) <= 9.5);
        if (!allies.length && killerSlot >= 0 && this.players[killerSlot]) allies.push(this.players[killerSlot]);
        const share = allies.length ? Math.round(xpAmount / Math.max(1, allies.length * 0.75)) : 0;
        for (const a of allies) this._grantXp(a, share);
    }

    _damageHero(tgt, dmg, srcSlot, srcTeam, st, kb, sid) {
        if (!tgt.alive || dmg <= 0) return;
        const src = srcSlot >= 0 ? this.players[srcSlot] : null;
        const critChance = PVP_TUNING.CRIT_CHANCE + (src ? src.bonusStats.crit : 0);
        const crit = srcSlot >= 0 && Math.random() < critChance;
        const total = Math.floor(dmg * (crit ? PVP_TUNING.CRIT_MUL : 1));
        let rem = total;
        if (tgt.shield > 0) {
            const abs = Math.min(tgt.shield, rem);
            tgt.shield -= abs;
            rem -= abs;
            if (tgt.shield <= 0) delete tgt.status.shield;
        }
        tgt.hp -= rem;
        // Taking damage grants +1 energy per 3% max HP lost (§6.4)
        if (rem > 0) this._addEnergy(tgt, (rem / Math.max(1, tgt.maxHp)) * 33.3);

        if (src) {
            tgt.lastDmgBy = srcSlot;
            tgt.lastDmgT = this.time;
            this._addEnergy(src, sid.endsWith('_atk') ? 3 : 8);
            if (kb) {
                const a = Math.atan2(tgt.x - src.x, tgt.z - src.z);
                tgt.x += Math.sin(a) * kb; tgt.z += Math.cos(a) * kb;
                clampMobaPos(this.modeId, tgt);
                this.emit({ e: 'pos', slot: tgt.slot, x: tgt.x, z: tgt.z });
            }
        }
        const ev = { e: 'hit', target: tgt.slot, src: srcSlot, dmg: total, hp: Math.max(0, tgt.hp), crit, x: tgt.x, z: tgt.z, id: sid };
        if (st && tgt.immunity <= 0) {
            const dur = Math.min(st.dur, 1.5);
            tgt.status[st.kind] = dur;
            ev.status = { kind: st.kind, dur };
            if (['stun', 'freeze', 'petrify', 'float'].includes(st.kind)) tgt.immunity = dur + 2.5;
        }
        this.emit(ev);

        if (tgt.hp <= 0) {
            tgt.hp = 0; tgt.alive = false; tgt.deaths++;
            tgt.respawnT = Math.min(20, 4 + tgt.level);
            const killSlot = srcSlot >= 0 ? srcSlot : ((this.time - tgt.lastDmgT < 6.0) ? tgt.lastDmgBy : -1);
            const winTeam = srcTeam >= 0 ? srcTeam : (1 - tgt.team);
            this.teamKills[winTeam]++;
            if (killSlot >= 0 && this.players[killSlot]) {
                const kp = this.players[killSlot];
                const gMul = 1 + (kp.perks.economy || 0) * 0.30;
                kp.kills++;
                kp.gold += Math.round(240 * gMul);
                this._addEnergy(kp, 25);
                kp.summonPts = Math.min(30, +(kp.summonPts + 4).toFixed(1));
                this._grantXp(kp, 180);
            }
            this.emit({ e: 'ko', slot: tgt.slot, killer: killSlot, respawnT: tgt.respawnT });
        }
    }

    _damageMinion(m, dmg, srcSlot, srcTeam) {
        if (!m.alive || dmg <= 0) return;
        m.hp -= Math.floor(dmg);
        if (srcSlot >= 0) this.emit({ e: 'unitHit', kind: 'minion', id: m.id, src: srcSlot, dmg: Math.floor(dmg), x: m.x, z: m.z });
        if (m.hp <= 0) {
            m.alive = false;
            const winTeam = srcTeam >= 0 ? srcTeam : (1 - m.team);
            if (srcSlot >= 0 && this.players[srcSlot]) {
                const kp = this.players[srcSlot];
                const gMul = 1 + (kp.perks.economy || 0) * 0.30;
                const g = Math.round(m.gold * gMul);
                kp.gold += g;
                kp.cs++;
                this._addEnergy(kp, 2);
                kp.summonPts = Math.min(30, +(kp.summonPts + 0.2).toFixed(1));
                this.emit({ e: 'goldPop', slot: kp.slot, amount: g, x: m.x, z: m.z });
            }
            this._shareXpNear(winTeam, m.x, m.z, m.xp, srcSlot);
        }
    }

    _damageMonster(j, dmg, srcSlot) {
        if (!j.alive || dmg <= 0) return;
        j.hp -= Math.floor(dmg);
        if (srcSlot >= 0 && !j.leashing) j.aggroSlot = srcSlot;
        if (srcSlot >= 0) this.emit({ e: 'unitHit', kind: 'monster', id: j.id, src: srcSlot, dmg: Math.floor(dmg), x: j.x, z: j.z });
        if (j.hp <= 0) {
            j.alive = false;
            const camp = this.camps.find(c => c.id === j.campId);
            if (camp) {
                camp.aliveIds = camp.aliveIds.filter(id => id !== j.id);
                if (camp.aliveIds.length === 0) camp.respawnLeft = camp.respawn;
            }
            const kp = srcSlot >= 0 ? this.players[srcSlot] : null;
            if (kp) {
                kp.cs++;
                const gMul = 1 + (kp.perks.economy || 0) * 0.30;
                if (j.kind === 'epic') {
                    for (const ally of this.players) {
                        if (!ally || ally.team !== kp.team) continue;
                        ally.gold += Math.round(j.gold * gMul);
                        ally.buffs.epic = 90;
                        this._addEnergy(ally, 20);
                        ally.summonPts = Math.min(30, +(ally.summonPts + 8).toFixed(1));
                        this._grantXp(ally, j.xp);
                    }
                    this.emit({ e: 'epicKill', team: kp.team, slot: kp.slot, x: j.x, z: j.z });
                } else {
                    const g = Math.round(j.gold * gMul);
                    kp.gold += g;
                    this._addEnergy(kp, j.kind === 'small' ? 8 : 20);
                    kp.summonPts = Math.min(30, +(kp.summonPts + (j.kind === 'small' ? 1 : 3)).toFixed(1));
                    if (j.kind === 'red') kp.buffs.red = 60;
                    if (j.kind === 'blue') kp.buffs.blue = 60;
                    this._grantXp(kp, j.xp);
                    this.emit({ e: 'goldPop', slot: kp.slot, amount: g, x: j.x, z: j.z, buff: j.kind });
                }
            }
        }
    }

    _damageTower(tw, dmg, srcSlot, srcTeam) {
        if (!tw.alive || dmg <= 0) return;
        tw.hp -= Math.floor(dmg);
        if (srcSlot >= 0) this.emit({ e: 'unitHit', kind: 'tower', id: tw.id, src: srcSlot, dmg: Math.floor(dmg), x: tw.x, z: tw.z });
        if (tw.hp <= 0) {
            tw.hp = 0; tw.alive = false;
            const winTeam = srcTeam >= 0 ? srcTeam : (1 - tw.team);
            this.teamTowers[winTeam]++;
            for (const ally of this.players) {
                if (ally && ally.team === winTeam) {
                    ally.gold += tw.gold;
                    ally.summonPts = Math.min(30, +(ally.summonPts + 5).toFixed(1));
                }
            }
            this.emit({ e: 'towerDown', id: tw.id, team: tw.team, tier: tw.tier, x: tw.x, z: tw.z, winTeam });
            if (tw.tier === 'crystal' && this.winCondition === 'crystal') {
                this.phase = 'matchEnd'; this.winner = winTeam;
                this.emit({ e: 'matchEnd', winner: winTeam, score: [...this.teamKills], reason: 'crystal' });
            }
        }
    }

    // --- Server-Side Bot AI ---

    _updateBots(dt) {
        for (const p of this.players) {
            if (!p || !p.isBot || !p.alive) continue;
            const def = HEROES_LITE[p.heroKey];
            const fn = TEAM_BASES[p.team].fountain;

            // Buy affordable gear when at home base!
            if (this.isAtHomeShop(p) && p.items.length < 6 && p.gold >= 300) {
                const pool = p.gold >= 900 ? ['sky_goggles', 'steel_plate', 'feather_wng'] : ['wooden_glv', 'iron_helm', 'breeze_boot'];
                const pick = pool.find(id => !p.items.includes(id));
                if (pick) this.handleBuy(p.slot, pick);
            }

            if (p.hp < p.maxHp * 0.30) {
                this._moveBotToward(p, fn.x, fn.z, def.moveSpd + p.bonusStats.spd, dt);
                continue;
            }

            const enemyHero = this._findBestBotHero(p, 9.5);
            if (enemyHero) {
                const d = Math.hypot(enemyHero.x - p.x, enemyHero.z - p.z);
                const ry = Math.atan2(enemyHero.x - p.x, enemyHero.z - p.z);
                if (d > def.range * 0.85) this._moveBotToward(p, enemyHero.x, enemyHero.z, def.moveSpd + p.bonusStats.spd, dt);
                else if (d < def.range * 0.45) this._moveBotToward(p, p.x - (enemyHero.x - p.x), p.z - (enemyHero.z - p.z), def.moveSpd + p.bonusStats.spd, dt);
                else { p.ry = ry; p.moving = false; }
                this._botTryAttack(p, enemyHero, d, ry);
                continue;
            }

            if (p.lane === 'jungle') {
                const myMonsters = this.monsters.filter(j => j.alive && j.kind !== 'epic' && (p.team === 0 ? j.homeX < 10 : j.homeX > -10));
                if (myMonsters.length) {
                    const j = myMonsters[0];
                    const d = Math.hypot(j.x - p.x, j.z - p.z);
                    const ry = Math.atan2(j.x - p.x, j.z - p.z);
                    if (d > def.range * 0.85) this._moveBotToward(p, j.x, j.z, def.moveSpd + p.bonusStats.spd, dt);
                    else { p.ry = ry; p.moving = false; }
                    this._botTryAttack(p, j, d, ry);
                    continue;
                }
            }

            const nearMinion = this.minions.find(m => m.alive && m.team !== p.team && Math.hypot(m.x - p.x, m.z - p.z) < 8.5);
            if (nearMinion) {
                const d = Math.hypot(nearMinion.x - p.x, nearMinion.z - p.z);
                const ry = Math.atan2(nearMinion.x - p.x, nearMinion.z - p.z);
                if (d > def.range * 0.88) this._moveBotToward(p, nearMinion.x, nearMinion.z, def.moveSpd + p.bonusStats.spd, dt);
                else { p.ry = ry; p.moving = false; }
                this._botTryAttack(p, nearMinion, d, ry);
                continue;
            }

            const nearTower = this.towers.find(tw => tw.alive && tw.team !== p.team && this.isTowerVulnerable(tw) && Math.hypot(tw.x - p.x, tw.z - p.z) < 12);
            if (nearTower) {
                const hasMinionTank = this.minions.some(m => m.alive && m.team === p.team && Math.hypot(m.x - nearTower.x, m.z - nearTower.z) < nearTower.range);
                if (hasMinionTank) {
                    const d = Math.hypot(nearTower.x - p.x, nearTower.z - p.z) - nearTower.r * 0.5;
                    const ry = Math.atan2(nearTower.x - p.x, nearTower.z - p.z);
                    if (d > def.range * 0.9) this._moveBotToward(p, nearTower.x, nearTower.z, def.moveSpd + p.bonusStats.spd, dt);
                    else { p.ry = ry; p.moving = false; }
                    this._botTryAttack(p, nearTower, d, ry);
                    continue;
                } else {
                    const dx = p.x - nearTower.x, dz = p.z - nearTower.z;
                    const d = Math.hypot(dx, dz) || 1;
                    if (d < nearTower.range + 2.2) {
                        this._moveBotToward(p, nearTower.x + (dx / d) * (nearTower.range + 3), nearTower.z + (dz / d) * (nearTower.range + 3), def.moveSpd + p.bonusStats.spd, dt);
                        continue;
                    }
                }
            }

            const laneName = this.cfg.lanes.includes(p.lane) ? p.lane : 'mid';
            const wps = LANE_WAYPOINTS[laneName];
            const idx = p.team === 0 ? Math.min(p.botWpIdx, wps.length - 1) : Math.max(0, wps.length - 1 - p.botWpIdx);
            const wp = wps[idx];
            if (Math.hypot(wp[0] - p.x, wp[1] - p.z) < 4.5 && p.botWpIdx < wps.length - 1) p.botWpIdx++;
            this._moveBotToward(p, wp[0], wp[1], def.moveSpd + p.bonusStats.spd, dt);
        }
    }

    _findBestBotHero(p, radius) {
        let best = null, bestHp = Infinity;
        for (const o of this.players) {
            if (!o || !o.alive || o.team === p.team) continue;
            if (Math.hypot(o.x - p.x, o.z - p.z) <= radius && o.hp < bestHp) {
                bestHp = o.hp; best = o;
            }
        }
        return best;
    }

    _moveBotToward(p, tx, tz, spd, dt) {
        const dx = tx - p.x, dz = tz - p.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.25) { p.moving = false; return; }
        const ry = Math.atan2(dx, dz);
        const step = spd * (p.status.slow ? 0.55 : 1.0) * dt;
        this.input(p.slot, { t: 'state', x: p.x + (dx / d) * step, z: p.z + (dz / d) * step, ry, moving: true });
    }

    _botTryAttack(p, tgt, d, ry) {
        const def = HEROES_LITE[p.heroKey];
        if (this.time < p.botNextActT) return;
        const jitter = () => (Math.random() - 0.5) * 1.1;
        if (p.energy >= 100 && d <= 8.5) {
            this.handleCast(p.slot, 'e', ry, tgt.x + jitter(), tgt.z + jitter());
            p.botNextActT = this.time + 0.5;
        } else if (d <= def.range * 1.1 && p.cds.atk <= 0) {
            this.handleCast(p.slot, 'atk', ry, tgt.x, tgt.z);
            p.botNextActT = this.time + 0.22;
        } else if (d <= 8.2) {
            const ready = ['q', 'r', 'f'].filter(k => p.cds[k] <= 0);
            if (ready.length) {
                const sk = ready[Math.floor(Math.random() * ready.length)];
                this.handleCast(p.slot, sk, ry, tgt.x + jitter(), tgt.z + jitter());
                p.botNextActT = this.time + 0.65 + Math.random() * 0.55;
            }
        }
    }

    // --- Fog of War (includes Scout Drone vision!) & Per-Team Snapshot ---

    isVisibleToTeam(team, x, z, isHero = false, lastRevealT = -99) {
        if (team < 0) return true;
        if (this.time - lastRevealT < 1.2) return true;
        const bushId = isHero ? getBushAt(x, z) : -1;

        for (const dr of this.drones) {
            if (dr.team === team && Math.hypot(dr.x - x, dr.z - z) <= dr.visionR) return true;
        }
        for (const p of this.players) {
            if (!p || !p.alive || p.team !== team) continue;
            const d = Math.hypot(p.x - x, p.z - z);
            if (d <= 14.5 && (bushId < 0 || getBushAt(p.x, p.z) === bushId || d <= 2.6)) return true;
        }
        for (const tw of this.towers) {
            if (!tw.alive || tw.team !== team) continue;
            const d = Math.hypot(tw.x - x, tw.z - z);
            if (d <= 13.5 && (bushId < 0 || d <= 2.6)) return true;
        }
        for (const m of this.minions) {
            if (!m.alive || m.team !== team) continue;
            const d = Math.hypot(m.x - x, m.z - z);
            if (d <= 8.5 && (bushId < 0 || getBushAt(m.x, m.z) === bushId || d <= 2.6)) return true;
        }
        return false;
    }

    snapshotForTeam(team = -1) {
        const players = this.players.map(p => {
            if (!p) return null;
            const visible = team < 0 || p.team === team || !p.alive || this.isVisibleToTeam(team, p.x, p.z, true, p.lastRevealT);
            return {
                slot: p.slot, team: p.team, hero: p.heroKey, name: p.name, isBot: p.isBot,
                x: visible ? Number(p.x.toFixed(2)) : 9999,
                z: visible ? Number(p.z.toFixed(2)) : 9999,
                ry: Number(p.ry.toFixed(2)),
                visible,
                inBush: getBushAt(p.x, p.z) >= 0,
                inShop: this.isAtHomeShop(p),
                moving: p.moving, alive: p.alive, respawnT: Math.ceil(p.respawnT),
                hp: Math.ceil(p.hp), maxHp: p.maxHp, shield: p.shield || 0,
                level: p.level, xp: p.xp, xpNext: p.xpNext,
                gold: p.gold, energy: Math.round(p.energy), summonPts: p.summonPts,
                kills: p.kills, deaths: p.deaths, cs: p.cs,
                loadout: [...p.loadout],
                skillLvs: { ...p.skillLvs },
                perks: { ...p.perks },
                items: [...p.items],
                pendingOffer: p.pendingCards.length ? {
                    cards: p.pendingCards[0].cards,
                    ttl: Number(p.pendingCards[0].ttl.toFixed(1)),
                    queued: p.pendingCards.length
                } : null,
                cds: { ...p.cds }, status: { ...p.status }, buffs: { ...p.buffs }
            };
        });

        const minions = [];
        for (const m of this.minions) {
            if (!m.alive) continue;
            if (team >= 0 && m.team !== team && !this.isVisibleToTeam(team, m.x, m.z, false)) continue;
            minions.push({
                id: m.id, team: m.team, kind: m.kind,
                x: Number(m.x.toFixed(1)), z: Number(m.z.toFixed(1)), ry: Number(m.ry.toFixed(2)),
                hp: Math.ceil(m.hp), maxHp: m.maxHp, mv: m.moving ? 1 : 0, atk: m.atkT > 0 ? 1 : 0
            });
        }

        const monsters = this.monsters.filter(j => j.alive).map(j => ({
            id: j.id, campId: j.campId, kind: j.kind,
            x: Number(j.x.toFixed(1)), z: Number(j.z.toFixed(1)), ry: Number(j.ry.toFixed(2)),
            hp: Math.ceil(j.hp), maxHp: j.maxHp, r: j.r, mv: j.moving ? 1 : 0, atk: j.atkT > 0 ? 1 : 0
        }));

        const towers = this.towers.map(tw => ({
            id: tw.id, team: tw.team, lane: tw.lane, tier: tw.tier,
            x: tw.x, z: tw.z, r: tw.r, range: tw.range,
            hp: Math.ceil(tw.hp), maxHp: tw.maxHp, alive: tw.alive,
            vuln: this.isTowerVulnerable(tw)
        }));

        const camps = this.camps.map(c => ({
            id: c.id, kind: c.kind, x: c.x, z: c.z,
            alive: c.aliveIds.length > 0,
            respawnLeft: Math.ceil(Math.max(0, c.respawnLeft))
        }));

        const drones = this.drones.map(d => ({
            id: d.id, team: d.team, x: d.x, z: d.z, left: Number(d.left.toFixed(1)), visionR: d.visionR
        }));

        const tanks = this.tanks.map(tk => ({
            id: tk.id, team: tk.team, x: Number(tk.x.toFixed(1)), z: Number(tk.z.toFixed(1)),
            ry: Number(tk.ry.toFixed(2)), hp: Math.ceil(tk.hp), maxHp: tk.maxHp,
            left: Math.ceil(tk.left), mv: tk.moving ? 1 : 0, atk: tk.atkT > 0 ? 1 : 0
        }));

        return {
            mode: this.modeId,
            type: 'moba',
            phase: this.phase,
            time: Math.floor(this.time),
            timeLeft: this.phase === 'countdown' ? Math.ceil(this.countdown) : Math.floor(this.time),
            score: [...this.teamKills],
            teamTowers: [...this.teamTowers],
            summonCds: team >= 0 ? { ...(this.teamSummonCds[team] || {}) } : {},
            players, minions, monsters, towers, camps, drones, tanks,
            pings: this.pings.filter(pg => team < 0 || pg.team === team).map(pg => ({
                id: pg.id, kind: pg.kind, x: pg.x, z: pg.z, left: Number(pg.left.toFixed(1))
            }))
        };
    }

    snapshot() { return this.snapshotForTeam(-1); }
    emit(ev) { this.events.push(ev); }
    drainEvents() { const out = this.events; this.events = []; return out; }
}
