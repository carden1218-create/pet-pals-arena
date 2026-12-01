import * as THREE from 'three';

/**
 * Pet Pals Arena — Hand-Drawn Crayon MOBA / Genshin Skill Aiming Indicators
 * Supports 4 shapes: 'arrow' (line/projectile), 'cone' (fan), 'circle' (ground target + range ring), 'self' (centered AoE).
 */

export const SKILL_AIM_SPEC = {
    chili: {
        q: { type: 'cone', range: 4.8, angle: 70 },
        e: { type: 'arrow', len: 7.5, width: 1.8, range: 7.5 },
        r: { type: 'arrow', len: 9.5, width: 3.0, range: 9.5 }
    },
    lemon: {
        q: { type: 'circle', radius: 1.6, maxRange: 9.0 },
        e: { type: 'circle', radius: 2.3, maxRange: 9.0 },
        r: { type: 'circle', radius: 2.5, maxRange: 9.0 }
    },
    blueberry: {
        q: { type: 'cone', range: 4.5, angle: 64 },
        e: { type: 'self', radius: 6.0 },
        r: { type: 'arrow', len: 10.5, width: 2.3, range: 10.5 }
    },
    coco: {
        q: { type: 'arrow', len: 8.2, width: 2.2, range: 8.2 },
        e: { type: 'arrow', len: 13.5, width: 6.4, range: 13.5 },
        r: { type: 'arrow', len: 10.8, width: 2.0, range: 10.8 }
    },
    taro: {
        q: { type: 'circle', radius: 1.85, maxRange: 9.0 },
        e: { type: 'circle', radius: 3.5, maxRange: 9.0 },
        r: { type: 'self', radius: 3.4 }
    },
    chestnut: {
        q: { type: 'self', radius: 2.15 },
        e: { type: 'arrow', len: 8.2, width: 2.2, range: 8.2 },
        r: { type: 'circle', radius: 2.9, maxRange: 9.0 }
    }
};

function makeArrowTexture(colorHex) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 512;
    const ctx = c.getContext('2d');
    const col = new THREE.Color(colorHex);
    const rgb = `${Math.round(col.r * 255)},${Math.round(col.g * 255)},${Math.round(col.b * 255)}`;

    // Arrow shaft & head shape pointing toward top (v=1 -> +Z in our plane orientation)
    ctx.beginPath();
    ctx.moveTo(128, 18);     // Tip
    ctx.lineTo(234, 152);    // Right wing
    ctx.lineTo(182, 152);
    ctx.lineTo(182, 488);
    ctx.lineTo(74, 488);
    ctx.lineTo(74, 152);
    ctx.lineTo(22, 152);     // Left wing
    ctx.closePath();

    const grad = ctx.createLinearGradient(0, 490, 0, 20);
    grad.addColorStop(0, `rgba(${rgb}, 0.25)`);
    grad.addColorStop(0.55, `rgba(${rgb}, 0.56)`);
    grad.addColorStop(1, `rgba(${rgb}, 0.85)`);
    ctx.fillStyle = grad;
    ctx.fill();

    // Hand-drawn crayon hatch stripes inside arrow
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = 'rgba(255,255,255,0.48)';
    ctx.lineWidth = 8;
    for (let y = 480; y > 60; y -= 58) {
        ctx.beginPath();
        ctx.moveTo(76, y + 24);
        ctx.lineTo(128, y - 14);
        ctx.lineTo(180, y + 24);
        ctx.stroke();
    }
    ctx.restore();

    // Bold double comic crayon outline
    ctx.strokeStyle = '#2a1f36';
    ctx.lineWidth = 12;
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.strokeStyle = '#fffdf5';
    ctx.lineWidth = 5;
    ctx.stroke();

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

function makeReticleTexture(colorHex, isRangeRing = false) {
    const c = document.createElement('canvas');
    c.width = c.height = 512;
    const ctx = c.getContext('2d');
    const col = new THREE.Color(colorHex);
    const rgb = `${Math.round(col.r * 255)},${Math.round(col.g * 255)},${Math.round(col.b * 255)}`;

    if (isRangeRing) {
        ctx.strokeStyle = '#2a1f36';
        ctx.lineWidth = 11;
        ctx.setLineDash([28, 20]);
        ctx.beginPath(); ctx.arc(256, 256, 236, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = `rgba(${rgb}, 0.88)`;
        ctx.lineWidth = 6;
        ctx.beginPath(); ctx.arc(256, 256, 236, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
    } else {
        const g = ctx.createRadialGradient(256, 256, 16, 256, 256, 236);
        g.addColorStop(0, `rgba(${rgb}, 0.56)`);
        g.addColorStop(0.7, `rgba(${rgb}, 0.32)`);
        g.addColorStop(1, `rgba(${rgb}, 0.14)`);
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(256, 256, 236, 0, Math.PI * 2); ctx.fill();

        // Outer thick crayon ring + white sticker rim
        ctx.strokeStyle = '#2a1f36';
        ctx.lineWidth = 16;
        ctx.beginPath(); ctx.arc(256, 256, 236, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = colorHex;
        ctx.lineWidth = 9;
        ctx.beginPath(); ctx.arc(256, 256, 236, 0, Math.PI * 2); ctx.stroke();

        // Inner dashed focus ring + crosshair ticks
        ctx.strokeStyle = '#fffdf5';
        ctx.lineWidth = 6;
        ctx.setLineDash([20, 14]);
        ctx.beginPath(); ctx.arc(256, 256, 148, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);

        ctx.strokeStyle = '#2a1f36';
        ctx.lineWidth = 10;
        ctx.lineCap = 'round';
        for (let i = 0; i < 4; i++) {
            const a = (i / 4) * Math.PI * 2;
            ctx.beginPath();
            ctx.moveTo(256 + Math.cos(a) * 185, 256 + Math.sin(a) * 185);
            ctx.lineTo(256 + Math.cos(a) * 246, 256 + Math.sin(a) * 246);
            ctx.stroke();
        }
        // Center dot
        ctx.fillStyle = '#fffdf5';
        ctx.strokeStyle = '#2a1f36';
        ctx.lineWidth = 6;
        ctx.beginPath(); ctx.arc(256, 256, 18, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

function makeConeTexture(colorHex, angleDeg) {
    const c = document.createElement('canvas');
    c.width = c.height = 512;
    const ctx = c.getContext('2d');
    const col = new THREE.Color(colorHex);
    const rgb = `${Math.round(col.r * 255)},${Math.round(col.g * 255)},${Math.round(col.b * 255)}`;
    const half = THREE.MathUtils.degToRad(angleDeg * 0.5);
    const startA = -Math.PI / 2 - half;
    const endA = -Math.PI / 2 + half;

    ctx.beginPath();
    ctx.moveTo(256, 488);
    ctx.arc(256, 488, 456, startA, endA);
    ctx.closePath();

    const g = ctx.createRadialGradient(256, 488, 24, 256, 488, 456);
    g.addColorStop(0, `rgba(${rgb}, 0.72)`);
    g.addColorStop(0.75, `rgba(${rgb}, 0.44)`);
    g.addColorStop(1, `rgba(${rgb}, 0.75)`);
    ctx.fillStyle = g;
    ctx.fill();

    // Inner arc dashed rings
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 6;
    ctx.setLineDash([18, 12]);
    for (const r of [160, 300]) {
        ctx.beginPath(); ctx.arc(256, 488, r, startA, endA); ctx.stroke();
    }
    ctx.restore();

    ctx.strokeStyle = '#2a1f36';
    ctx.lineWidth = 14;
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.strokeStyle = '#fffdf5';
    ctx.lineWidth = 5;
    ctx.stroke();

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

export class AimIndicator {
    constructor(scene) {
        this.scene = scene;
        this.root = new THREE.Group();
        this.root.visible = false;
        this.root.position.y = 0.09;
        scene.add(this.root);

        this.active = false;
        this.skill = null;
        this.heroKey = null;
        this.spec = null;
        this.ry = 0;
        this.tx = 0;
        this.tz = 0;
        this.time = 0;
        this.texCache = new Map();

        this.planeGeo = new THREE.PlaneGeometry(1, 1);

        this.arrowMesh = new THREE.Mesh(this.planeGeo, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }));
        this.arrowMesh.rotation.x = -Math.PI / 2;
        this.root.add(this.arrowMesh);

        this.coneMesh = new THREE.Mesh(this.planeGeo, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }));
        this.coneMesh.rotation.x = -Math.PI / 2;
        this.root.add(this.coneMesh);

        this.reticleMesh = new THREE.Mesh(this.planeGeo, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }));
        this.reticleMesh.rotation.x = -Math.PI / 2;
        this.root.add(this.reticleMesh);

        this.rangeMesh = new THREE.Mesh(this.planeGeo, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }));
        this.rangeMesh.rotation.x = -Math.PI / 2;
        this.rangeMesh.position.y = -0.02;
        this.root.add(this.rangeMesh);
    }

    _getTex(key, builder) {
        if (!this.texCache.has(key)) this.texCache.set(key, builder());
        return this.texCache.get(key);
    }

    start(heroKey, skill, colorHex, casterPos, defaultTarget) {
        const spec = SKILL_AIM_SPEC[heroKey]?.[skill];
        if (!spec) return false;
        this.heroKey = heroKey;
        this.skill = skill;
        return this.startSpec(spec, colorHex, casterPos, defaultTarget);
    }

    startSpec(spec, colorHex, casterPos, defaultTarget) {
        if (!spec) return false;
        this.active = true;
        this.spec = spec;
        this.root.visible = true;

        this.arrowMesh.visible = spec.type === 'arrow';
        this.coneMesh.visible = spec.type === 'cone';
        this.reticleMesh.visible = spec.type === 'circle' || spec.type === 'self';
        this.rangeMesh.visible = spec.type === 'circle';

        if (spec.type === 'arrow') {
            this.arrowMesh.material.map = this._getTex(`arr_${colorHex}`, () => makeArrowTexture(colorHex));
            this.arrowMesh.material.needsUpdate = true;
            this.arrowMesh.scale.set(spec.width, spec.len, 1);
        } else if (spec.type === 'cone') {
            this.coneMesh.material.map = this._getTex(`cone_${colorHex}_${spec.angle}`, () => makeConeTexture(colorHex, spec.angle));
            this.coneMesh.material.needsUpdate = true;
            const s = spec.range * 1.16;
            this.coneMesh.scale.set(s, s, 1);
        } else if (spec.type === 'circle' || spec.type === 'self') {
            this.reticleMesh.material.map = this._getTex(`ret_${colorHex}`, () => makeReticleTexture(colorHex, false));
            this.reticleMesh.material.needsUpdate = true;
            this.reticleMesh.scale.set(spec.radius * 2, spec.radius * 2, 1);
            if (spec.type === 'circle') {
                this.rangeMesh.material.map = this._getTex(`rng_${colorHex}`, () => makeReticleTexture(colorHex, true));
                this.rangeMesh.material.needsUpdate = true;
                this.rangeMesh.scale.set(spec.maxRange * 2, spec.maxRange * 2, 1);
            }
        }

        const tx = defaultTarget ? defaultTarget.x : casterPos.x;
        const tz = defaultTarget ? defaultTarget.z : casterPos.z - 4;
        this.updateAim(casterPos, tx, tz);
        return true;
    }

    updateAim(casterPos, worldX, worldZ, arenaR = 14) {
        if (!this.active || !this.spec) return;
        const dx = worldX - casterPos.x;
        const dz = worldZ - casterPos.z;
        const dist = Math.hypot(dx, dz);
        const ry = dist > 0.05 ? Math.atan2(dx, dz) : this.ry;
        this.ry = ry;

        if (this.spec.type === 'arrow') {
            const len = this.spec.len;
            this.tx = casterPos.x + Math.sin(ry) * Math.min(len, 9);
            this.tz = casterPos.z + Math.cos(ry) * Math.min(len, 9);
            this.arrowMesh.position.set(casterPos.x + Math.sin(ry) * (len * 0.5), 0, casterPos.z + Math.cos(ry) * (len * 0.5));
            this.arrowMesh.rotation.set(-Math.PI / 2, 0, ry - Math.PI);
        } else if (this.spec.type === 'cone') {
            const r = this.spec.range;
            this.tx = casterPos.x + Math.sin(ry) * r;
            this.tz = casterPos.z + Math.cos(ry) * r;
            this.coneMesh.position.set(casterPos.x + Math.sin(ry) * (r * 0.46), 0, casterPos.z + Math.cos(ry) * (r * 0.46));
            this.coneMesh.rotation.set(-Math.PI / 2, 0, ry - Math.PI);
        } else if (this.spec.type === 'circle') {
            const maxR = this.spec.maxRange || 9;
            const clampD = Math.min(dist, maxR);
            let tx = dist > 0.01 ? casterPos.x + (dx / dist) * clampD : casterPos.x;
            let tz = dist > 0.01 ? casterPos.z + (dz / dist) * clampD : casterPos.z;
            const aD = Math.hypot(tx, tz);
            if (aD > arenaR) { tx *= arenaR / aD; tz *= arenaR / aD; }
            this.tx = tx;
            this.tz = tz;
            this.reticleMesh.position.set(tx, 0.02, tz);
            this.rangeMesh.position.set(casterPos.x, 0, casterPos.z);
        } else {
            this.tx = casterPos.x;
            this.tz = casterPos.z;
            this.reticleMesh.position.set(casterPos.x, 0, casterPos.z);
        }
    }

    tick(dt, casterPos) {
        if (!this.active) return;
        this.time += dt;
        const pulse = 1.0 + Math.sin(this.time * 8) * 0.03;
        if (this.spec.type === 'circle' || this.spec.type === 'self') {
            this.reticleMesh.rotation.z = this.time * 0.9;
            this.reticleMesh.scale.setScalar(this.spec.radius * 2 * pulse);
            if (this.spec.type === 'circle') {
                this.rangeMesh.position.set(casterPos.x, 0, casterPos.z);
                this.rangeMesh.rotation.z = -this.time * 0.35;
            } else {
                this.reticleMesh.position.set(casterPos.x, 0, casterPos.z);
            }
        }
    }

    stop() {
        const res = { active: this.active, skill: this.skill, ry: this.ry, tx: this.tx, tz: this.tz };
        this.active = false;
        this.skill = null;
        this.root.visible = false;
        return res;
    }
}
