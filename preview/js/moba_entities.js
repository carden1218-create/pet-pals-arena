import * as THREE from 'three';
import { buildJungleMonster, buildMinionModel, buildTowerModel, buildRadishTank, buildScoutDrone, addContactShadow } from './moba_models.js';

/**
 * 萌宠决斗场 · Pet Pals Arena — 3D Comic-Book MOBA Entities Manager
 * Renders crafted multi-part comic models with walk/idle/attack/hit/death animations.
 */

const INK = 0x0b0a0d;
const TEAM_COL = { 0: 0x2884e6, 1: 0xd93c34 };
const TEAM_HEX = { 0: '#2884e6', 1: '#d93c34' };
const _tmpWp = new THREE.Vector3();
const _tmpNdc = new THREE.Vector3();
const _CULL_DIST_SQ = 56 * 56;

const MONSTER_META = {
    epic:   { sc: 1.52, hpY: 4.55, label: '暴君巨龟 River Boss', col: '#3ea8d8', w: 3.15, h: 0.72 },
    red:    { sc: 1.20, hpY: 3.35, label: '烈焰蛮牛 Red Buff',   col: '#d24e44', w: 2.25, h: 0.56 },
    blue:   { sc: 1.18, hpY: 3.60, label: '苍蓝晶鹿 Blue Buff',  col: '#3b8ed6', w: 2.25, h: 0.56 },
    golem:  { sc: 1.12, hpY: 3.25, label: '苔岩巨像 Golem',      col: '#58a84c', w: 2.00, h: 0.50 },
    wolf:   { sc: 0.98, hpY: 2.25, label: '',                    col: '#8860cc', w: 1.35, h: 0.22 },
    raptor: { sc: 0.98, hpY: 2.45, label: '',                    col: '#d87a34', w: 1.35, h: 0.22 },
    crab:   { sc: 1.02, hpY: 2.30, label: '河道金蟹 Crab',       col: '#d8aa32', w: 1.85, h: 0.46 }
};

function makeHpSprite(w, h, fillHex, label = '') {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = label ? h + 22 : h;
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0.92, depthTest: false }));
    sp.renderOrder = 950;

    const redraw = (pct) => {
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        const y0 = label ? 20 : 0;
        if (label) {
            ctx.save();
            ctx.font = 'italic 800 13.5px "Fredoka", "Noto Sans SC", sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.lineJoin = 'round';
            ctx.lineWidth = 3.4;
            ctx.strokeStyle = 'rgba(11, 10, 14, 0.92)';
            ctx.strokeText(label, w / 2, 10);
            ctx.fillStyle = '#f8f3e4';
            ctx.fillText(label, w / 2, 10);
            ctx.restore();
        }
        // Refined compact segmented comic HP bar (subtle, sleek, never glaring!)
        ctx.fillStyle = 'rgba(11, 10, 14, 0.85)';
        ctx.fillRect(2, y0 + 2, w - 2, h - 2);
        ctx.fillStyle = '#121018';
        ctx.fillRect(0, y0, w - 2, h - 2);
        ctx.fillStyle = '#36323e';
        ctx.fillRect(2.5, y0 + 2.5, w - 7, h - 7);
        const innerW = w - 7;
        const fw = Math.max(0, innerW * Math.max(0, Math.min(1, pct)));
        if (fw > 1) {
            ctx.fillStyle = fillHex;
            ctx.fillRect(2.5, y0 + 2.5, fw, h - 7);
            ctx.fillStyle = 'rgba(255,252,240,0.24)';
            ctx.fillRect(2.5, y0 + 2.5, fw, Math.max(1.5, (h - 7) * 0.25));
        }
        if (w >= 140) {
            ctx.fillStyle = 'rgba(11,10,13,0.48)';
            const segs = 5;
            for (let s = 1; s < segs; s++) {
                const sx = 2.5 + (innerW * s) / segs;
                ctx.fillRect(Math.round(sx), y0 + 2.5, 1.5, h - 7);
            }
        }
        tex.needsUpdate = true;
    };
    redraw(1);
    sp.userData = { redraw, lastPct: 1 };
    return sp;
}

export class MobaEntityRenderer {
    constructor(scene) {
        this.scene = scene;
        this.root = new THREE.Group();
        this.root.name = 'moba_entities';
        this.scene.add(this.root);

        this.towers = new Map();
        this.minions = new Map();
        this.monsters = new Map();
        this.drones = new Map();
        this.tanks = new Map();
        this.dying = []; // Entities playing their 0.72s death animation before removal!
        this.beams = [];

        this.ringGeo = new THREE.RingGeometry(0.95, 1.0, 48);
    }

    // --- Towers & Crystals ---

    _buildTower(tw) {
        const g = new THREE.Group();
        const col = TEAM_COL[tw.team];
        const hex = TEAM_HEX[tw.team];
        const built = buildTowerModel(tw);
        const alivePart = built.group;
        g.add(alivePart);

        // Ground attack-range ring: ONLY shown when enemy is within range + 2.5u
        const rangeRing = new THREE.Mesh(
            this.ringGeo,
            new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false })
        );
        rangeRing.rotation.x = -Math.PI / 2;
        rangeRing.position.y = 0.08;
        rangeRing.scale.setScalar(tw.range);
        rangeRing.visible = false;
        alivePart.add(rangeRing);

        const isCrystal = tw.tier === 'crystal';
        const lbl = isCrystal
            ? (tw.team === 0 ? '蓝水晶 Blue' : '红水晶 Red')
            : (tw.tier === 'guard' ? '守卫塔 Guard' : '防御塔 Tower');
        const hpSp = makeHpSprite(isCrystal ? 176 : 154, isCrystal ? 20 : 17, hex, lbl);
        const baseHpY = isCrystal ? 8.2 : 8.6;
        hpSp.position.y = baseHpY;
        hpSp.scale.set(isCrystal ? 3.4 : 2.7, isCrystal ? 0.82 : 0.68, 1);
        alivePart.add(hpSp);

        // Destroyed stone rubble mound (shown once destroyed)
        const rubble = new THREE.Group();
        const rMat = new THREE.MeshToonMaterial({ color: 0x8e867c });
        const rBase = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.7, 0.7, 8), rMat);
        rBase.position.y = 0.35;
        rubble.add(rBase);
        for (let i = 0; i < 4; i++) {
            const a = (i / 4) * Math.PI * 2 + 0.3;
            const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.62, 0), rMat);
            rock.position.set(Math.cos(a) * 1.2, 0.55, Math.sin(a) * 1.2);
            rock.rotation.set(i, i * 0.7, 0);
            rubble.add(rock);
        }
        rubble.visible = false;
        g.add(rubble);

        return {
            group: g, alivePart, rubble, anim: built.anim,
            hpSp, baseHpY, rangeRing, isCrystal, lastHp: tw.hp, shakeT: 0
        };
    }

    syncTowers(towerSnaps = [], myTeam = 0, myPos = null) {
        for (const tw of towerSnaps) {
            let entry = this.towers.get(tw.id);
            if (!entry) {
                entry = this._buildTower(tw);
                entry.group.position.set(tw.x, 0, tw.z);
                this.root.add(entry.group);
                this.towers.set(tw.id, entry);
            }
            if (tw.alive) {
                entry.alivePart.visible = true;
                entry.rubble.visible = false;
                if (tw.hp < entry.lastHp) entry.shakeT = 0.22;
                entry.lastHp = tw.hp;
                const pct = tw.hp / Math.max(1, tw.maxHp);
                if (Math.abs(entry.hpSp.userData.lastPct - pct) > 0.004) {
                    entry.hpSp.userData.lastPct = pct;
                    entry.hpSp.userData.redraw(pct);
                }
                const isEnemy = tw.team !== myTeam;
                const dist = myPos ? Math.hypot(myPos.x - tw.x, myPos.z - tw.z) : 999;
                const showRange = isEnemy && dist <= tw.range + 2.5;
                entry.rangeRing.visible = showRange;
                if (showRange) entry.rangeRing.material.opacity = dist <= tw.range ? 0.68 : 0.34;
            } else {
                entry.alivePart.visible = false;
                entry.rubble.visible = true;
            }
        }
    }

    playTowerShot(ev) {
        const col = TEAM_COL[ev.team] || 0xffe44a;
        const from = new THREE.Vector3(ev.fx, 6.2, ev.fz);
        const to = new THREE.Vector3(ev.tx, 1.0, ev.tz);
        const dist = from.distanceTo(to);
        const geo = new THREE.CylinderGeometry(0.18, 0.26, dist, 6);
        geo.translate(0, dist / 2, 0);
        geo.rotateX(Math.PI / 2);
        const mat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.95 });
        const beam = new THREE.Mesh(geo, mat);
        beam.position.copy(from);
        beam.lookAt(to);
        this.root.add(beam);

        const core = new THREE.Mesh(
            new THREE.CylinderGeometry(0.08, 0.12, dist, 6).translate(0, dist / 2, 0).rotateX(Math.PI / 2),
            new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95 })
        );
        beam.add(core);
        this.beams.push({ mesh: beam, age: 0, life: 0.26 });
    }

    // --- Minions (4 Crafted Soldier Classes) ---

    _buildMinion(m) {
        const sc = m.kind === 'super' ? 1.15 : (m.kind === 'cannon' ? 1.06 : 0.92);
        const rig = buildMinionModel(m.team, m.kind);
        rig.group.scale.setScalar(sc);

        const hpY = m.kind === 'super' ? 2.45 : (m.kind === 'cannon' ? 1.85 : 1.95);
        const hpSp = makeHpSprite(88, 12, TEAM_HEX[m.team]);
        hpSp.position.y = hpY;
        hpSp.scale.set(1.12 / sc, 0.19 / sc, 1);
        rig.group.add(hpSp);

        return {
            group: rig.group, rig, hpSp, baseHpY: hpY,
            lastHp: m.hp, moving: true, lastX: m.x, lastZ: m.z
        };
    }

    syncMinions(minionSnaps = []) {
        const seen = new Set();
        for (const m of minionSnaps) {
            seen.add(m.id);
            let entry = this.minions.get(m.id);
            if (!entry) {
                entry = this._buildMinion(m);
                entry.group.position.set(m.x, 0, m.z);
                entry.group.rotation.y = m.ry;
                this.root.add(entry.group);
                this.minions.set(m.id, entry);
            } else {
                const moved = Math.hypot(m.x - entry.lastX, m.z - entry.lastZ) > 0.04;
                entry.moving = m.mv !== undefined ? !!m.mv : moved;
                entry.lastX = m.x; entry.lastZ = m.z;
                entry.group.position.x += (m.x - entry.group.position.x) * 0.48;
                entry.group.position.z += (m.z - entry.group.position.z) * 0.48;
                entry.group.rotation.y = m.ry;
            }
            if (m.hp < entry.lastHp) entry.rig.triggerHit();
            if (m.atk) entry.rig.triggerAtk();
            entry.lastHp = m.hp;
            const pct = m.hp / Math.max(1, m.maxHp);
            if (Math.abs(entry.hpSp.userData.lastPct - pct) > 0.01) {
                entry.hpSp.userData.lastPct = pct;
                entry.hpSp.userData.redraw(pct);
            }
        }
        for (const [id, entry] of this.minions.entries()) {
            if (!seen.has(id)) {
                entry.hpSp.visible = false;
                entry.rig.triggerDeath();
                this.dying.push(entry);
                this.minions.delete(id);
            }
        }
    }

    // --- Jungle Monsters (6 Distinct Species + River Boss Turtle!) ---

    _buildMonster(j) {
        const meta = MONSTER_META[j.kind] || MONSTER_META.wolf;
        const rig = buildJungleMonster(j.kind);
        rig.group.scale.setScalar(meta.sc);

        const baseHpY = meta.hpY / meta.sc;
        const hpSp = makeHpSprite(meta.label ? 172 : 96, meta.label ? 16 : 12, meta.col, meta.label);
        hpSp.position.y = baseHpY;
        hpSp.scale.set(meta.w / meta.sc, meta.h / meta.sc, 1);
        rig.group.add(hpSp);

        return {
            group: rig.group, rig, hpSp, baseHpY, kind: j.kind,
            lastHp: j.hp, moving: false, lastX: j.x, lastZ: j.z
        };
    }

    syncMonsters(monsterSnaps = []) {
        const seen = new Set();
        for (const j of monsterSnaps) {
            seen.add(j.id);
            let entry = this.monsters.get(j.id);
            if (!entry) {
                entry = this._buildMonster(j);
                entry.group.position.set(j.x, 0, j.z);
                entry.group.rotation.y = j.ry;
                this.root.add(entry.group);
                this.monsters.set(j.id, entry);
            } else {
                const moved = Math.hypot(j.x - entry.lastX, j.z - entry.lastZ) > 0.04;
                entry.moving = j.mv !== undefined ? !!j.mv : moved;
                entry.lastX = j.x; entry.lastZ = j.z;
                entry.group.position.x += (j.x - entry.group.position.x) * 0.45;
                entry.group.position.z += (j.z - entry.group.position.z) * 0.45;
                entry.group.rotation.y = j.ry;
            }
            if (j.hp < entry.lastHp) entry.rig.triggerHit();
            if (j.atk) entry.rig.triggerAtk();
            entry.lastHp = j.hp;
            const pct = j.hp / Math.max(1, j.maxHp);
            if (Math.abs(entry.hpSp.userData.lastPct - pct) > 0.01) {
                entry.hpSp.userData.lastPct = pct;
                entry.hpSp.userData.redraw(pct);
            }
        }
        for (const [id, entry] of this.monsters.entries()) {
            if (!seen.has(id)) {
                entry.hpSp.visible = false;
                entry.rig.triggerDeath();
                this.dying.push(entry);
                this.monsters.delete(id);
            }
        }
    }

    // --- Phase 2: Scout Drone (侦察无人机) ---

    syncDrones(droneSnaps = []) {
        const seen = new Set();
        for (const d of droneSnaps) {
            seen.add(d.id);
            let entry = this.drones.get(d.id);
            if (!entry) {
                const built = buildScoutDrone(d.team);
                const g = built.group;
                const scanRing = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ color: 0x38c8ff, transparent: true, opacity: 0.48, side: THREE.DoubleSide, depthWrite: false }));
                scanRing.rotation.x = -Math.PI / 2;
                scanRing.position.y = 0.09;
                scanRing.scale.setScalar(6.5);
                g.add(scanRing);

                g.position.set(d.x, 0, d.z);
                this.root.add(g);
                entry = { group: g, body: built.body, rotors: built.rotors, scanRing };
                this.drones.set(d.id, entry);
            } else {
                entry.group.position.set(d.x, 0, d.z);
            }
        }
        for (const [id, entry] of this.drones.entries()) {
            if (!seen.has(id)) {
                this.root.remove(entry.group);
                this.drones.delete(id);
            }
        }
    }

    // --- Phase 2: Summoned Radish Tank (萝卜坦克 — Smooth Sculpted Companion Tank!) ---

    syncTanks(tankSnaps = []) {
        const seen = new Set();
        for (const tk of tankSnaps) {
            seen.add(tk.id);
            let entry = this.tanks.get(tk.id);
            if (!entry) {
                const built = buildRadishTank(tk.team);
                const g = built.group;
                const baseHpY = 3.15;
                const hpSp = makeHpSprite(156, 16, TEAM_HEX[tk.team], '萝卜坦克 Tank');
                hpSp.position.y = baseHpY;
                hpSp.scale.set(2.25, 0.56, 1);
                g.add(hpSp);

                g.position.set(tk.x, 0, tk.z);
                g.rotation.y = tk.ry || 0;
                this.root.add(g);
                entry = { group: g, barrel: built.barrel, wheels: built.wheels, hpSp, baseHpY, lastHp: tk.hp, moving: !!tk.moving };
                this.tanks.set(tk.id, entry);
            } else {
                const moved = Math.hypot(tk.x - entry.group.position.x, tk.z - entry.group.position.z) > 0.03;
                entry.moving = tk.moving !== undefined ? !!tk.moving : moved;
                entry.group.position.x += (tk.x - entry.group.position.x) * 0.45;
                entry.group.position.z += (tk.z - entry.group.position.z) * 0.45;
                entry.group.rotation.y = tk.ry || 0;
                entry.barrel.position.z = tk.atk ? 0.68 : 0.96;
                const pct = tk.hp / Math.max(1, tk.maxHp);
                if (Math.abs(entry.hpSp.userData.lastPct - pct) > 0.01) {
                    entry.hpSp.userData.lastPct = pct;
                    entry.hpSp.userData.redraw(pct);
                }
            }
        }
        for (const [id, entry] of this.tanks.entries()) {
            if (!seen.has(id)) {
                this.root.remove(entry.group);
                this.tanks.delete(id);
            }
        }
    }

    /** Clamp world-space name+HP sprites strictly below the top timer HUD bar (zero per-frame Vector3 allocations!) */
    clampLabelBelowTopHud(hpSp, parentObj, baseY, camera, maxNdcY = 0.60) {
        if (!hpSp || !hpSp.visible || !camera) return;
        hpSp.position.set(0, baseY, 0);
        parentObj.updateMatrixWorld(true);
        hpSp.getWorldPosition(_tmpWp);
        _tmpNdc.copy(_tmpWp).project(camera);
        // Only clamp labels that are actually near/inside the viewport top (never pull distant off-screen monsters into view!)
        const safeY = camera.aspect < 1 ? Math.min(maxNdcY, 0.48) : maxNdcY;
        if (_tmpNdc.z > -1 && _tmpNdc.z < 1 && Math.abs(_tmpNdc.x) < 1.05 && _tmpNdc.y > safeY && _tmpNdc.y < 1.18) {
            _tmpNdc.y = safeY;
            _tmpNdc.unproject(camera);
            parentObj.worldToLocal(_tmpNdc);
            hpSp.position.copy(_tmpNdc);
        }
    }

    /** Clear dying animations / transient beams cleanly (e.g. mode switches or clean staging) */
    clearDying() {
        for (const d of this.dying) this.root.remove(d.group);
        this.dying.length = 0;
    }

    update(dt, elapsed, camera = null, focusX = null, focusZ = null) {
        const useCull = Number.isFinite(focusX) && Number.isFinite(focusZ);
        const nearCam = (gx, gz) => {
            if (!useCull) return true;
            const dx = gx - focusX, dz = gz - focusZ;
            return (dx * dx + dz * dz) <= _CULL_DIST_SQ;
        };

        // Animate Tower crystals, rings, fluttering cloth banners & hit-shake (frustum/distance culled!)
        for (const entry of this.towers.values()) {
            const vis = nearCam(entry.group.position.x, entry.group.position.z);
            entry.group.visible = vis;
            if (!vis || !entry.alivePart.visible) continue;
            if (entry.shakeT > 0) {
                entry.shakeT = Math.max(0, entry.shakeT - dt);
                entry.alivePart.position.x = (Math.random() - 0.5) * 0.22;
            } else {
                entry.alivePart.position.x = 0;
            }
            const a = entry.anim;
            if (a) {
                a.crystals.forEach(c => {
                    c.rotation.y = elapsed * 1.65;
                    if (entry.isCrystal) c.position.y = 4.4 + Math.sin(elapsed * 2.5) * 0.26;
                });
                a.rings.forEach((r, i) => {
                    r.rotation.z = elapsed * (i % 2 === 0 ? 1.2 : -1.5);
                    r.rotation.y = elapsed * (i % 2 === 0 ? 0.6 : -0.8);
                });
                a.banners.forEach((b, i) => {
                    b.rotation.z = Math.sin(elapsed * 4.2 + i * 1.7) * 0.09;
                    b.rotation.y = Math.sin(elapsed * 3.1 + i) * 0.14;
                });
            }
        }

        // Animate visible Minion rigs + anti-overlap vertical HP bar staggering (offscreen minions culled!)
        const visMinions = [];
        for (const m of this.minions.values()) {
            const vis = nearCam(m.group.position.x, m.group.position.z);
            m.group.visible = vis;
            if (vis) visMinions.push(m);
        }
        for (let i = 0; i < visMinions.length; i++) {
            const a = visMinions[i];
            a.rig.animate(dt, elapsed, a.moving);
            let bump = 0;
            for (let j = 0; j < i; j++) {
                const b = visMinions[j];
                const dx = a.group.position.x - b.group.position.x;
                const dz = a.group.position.z - b.group.position.z;
                if (dx * dx + dz * dz < 4.84) bump++;
            }
            a.hpSp.position.y = a.baseHpY + (bump % 3) * 0.45;
        }

        // Animate visible Jungle Monster & River Boss Turtle rigs + clamp labels cleanly below top HUD!
        for (const entry of this.monsters.values()) {
            const vis = nearCam(entry.group.position.x, entry.group.position.z);
            entry.group.visible = vis;
            if (!vis) continue;
            entry.rig.animate(dt, elapsed, entry.moving);
            if (camera) this.clampLabelBelowTopHud(entry.hpSp, entry.group, entry.baseHpY, camera, 0.60);
        }

        // Animate visible Radish Tank road wheels & clamp tank label below top HUD!
        for (const entry of this.tanks.values()) {
            const vis = nearCam(entry.group.position.x, entry.group.position.z);
            entry.group.visible = vis;
            if (!vis) continue;
            if (entry.wheels && entry.moving) {
                entry.wheels.forEach(w => { w.rotation.x += dt * 7.5; });
            }
            if (camera) this.clampLabelBelowTopHud(entry.hpSp, entry.group, entry.baseHpY, camera, 0.62);
        }

        // Advance death animations & clean up finished corpses
        for (let i = this.dying.length - 1; i >= 0; i--) {
            const d = this.dying[i];
            d.rig.animate(dt, elapsed, false);
            if (d.rig.isDeadDone()) {
                this.root.remove(d.group);
                this.dying.splice(i, 1);
            }
        }

        // Animate Scout Drones (4 shrouded spinning rotors + subtle hover bob!)
        for (const entry of this.drones.values()) {
            if (entry.rotors) {
                entry.rotors.forEach((r, i) => { r.rotation.y = elapsed * (i % 2 ? -24 : 24); });
            }
            if (entry.body) entry.body.position.y = 3.85 + Math.sin(elapsed * 4.2) * 0.14;
            entry.scanRing.rotation.z = elapsed * 1.4;
        }

        // Fade tower laser beams
        for (let i = this.beams.length - 1; i >= 0; i--) {
            const b = this.beams[i];
            b.age += dt;
            const t = b.age / b.life;
            if (t >= 1) {
                this.root.remove(b.mesh);
                b.mesh.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
                this.beams.splice(i, 1);
            } else {
                b.mesh.material.opacity = 1 - t;
                b.mesh.scale.set(1 - t * 0.5, 1 - t * 0.5, 1);
            }
        }
    }

    dispose() {
        this.scene.remove(this.root);
        this.towers.clear();
        this.minions.clear();
        this.monsters.clear();
        this.drones.clear();
        this.tanks.clear();
        this.dying.length = 0;
        this.beams.length = 0;
    }
}
export { MobaEntityRenderer as MobaEntities };
