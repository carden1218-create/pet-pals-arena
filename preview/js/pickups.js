import * as THREE from 'three';

/**
 * M3: Arena Pickup Visuals (Synced from authoritative server snapshot.pickups)
 * Crayon/toon 3D items with bold #2a1f36 ink outlines & glowing pulsing pickup rings.
 */

const OUTLINE_COLOR = 0x2a1f36;

function makeOutline(geo, scale = 1.12) {
    const mat = new THREE.MeshBasicMaterial({ color: OUTLINE_COLOR, side: THREE.BackSide });
    const m = new THREE.Mesh(geo, mat);
    m.scale.setScalar(scale);
    return m;
}

function makeToon(color, emissive = 0x000000, emissiveIntensity = 0.2) {
    return new THREE.MeshToonMaterial({ color, emissive, emissiveIntensity });
}

function makeRingCanvas(mainHex, accentHex) {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(128, 128, 22, 128, 128, 118);
    g.addColorStop(0, mainHex + '66');
    g.addColorStop(0.65, mainHex + '38');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(128, 128, 118, 0, Math.PI * 2); ctx.fill();

    ctx.strokeStyle = '#2a1f36';
    ctx.lineWidth = 14;
    ctx.beginPath(); ctx.arc(128, 128, 96, 0, Math.PI * 2); ctx.stroke();

    ctx.strokeStyle = mainHex;
    ctx.lineWidth = 8;
    ctx.beginPath(); ctx.arc(128, 128, 96, 0, Math.PI * 2); ctx.stroke();

    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 5;
    ctx.setLineDash([20, 14]);
    ctx.beginPath(); ctx.arc(128, 128, 72, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

function makeHeartGeometry() {
    const shape = new THREE.Shape();
    shape.moveTo(0, -0.42);
    shape.bezierCurveTo(0.48, -0.06, 0.56, 0.44, 0.24, 0.52);
    shape.bezierCurveTo(0.06, 0.56, 0, 0.36, 0, 0.28);
    shape.bezierCurveTo(0, 0.36, -0.06, 0.56, -0.24, 0.52);
    shape.bezierCurveTo(-0.56, 0.44, -0.48, -0.06, 0, -0.42);
    const geo = new THREE.ExtrudeGeometry(shape, {
        depth: 0.26,
        bevelEnabled: true,
        bevelThickness: 0.11,
        bevelSize: 0.08,
        bevelSegments: 3
    });
    geo.center();
    return geo;
}

function makeStarGeometry() {
    const shape = new THREE.Shape();
    const pts = 5;
    for (let i = 0; i < pts * 2; i++) {
        const a = (i / (pts * 2)) * Math.PI * 2 - Math.PI / 2;
        const r = i % 2 === 0 ? 0.56 : 0.26;
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        if (i === 0) shape.moveTo(x, y);
        else shape.lineTo(x, y);
    }
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, {
        depth: 0.2,
        bevelEnabled: true,
        bevelThickness: 0.08,
        bevelSize: 0.06,
        bevelSegments: 2
    });
    geo.center();
    return geo;
}

export class PickupManager {
    constructor(scene) {
        this.scene = scene;
        this.items = new Map(); // id -> { group, body, ring, beam, kind, phase }
        this.ringTex = {
            heal: makeRingCanvas('#4ef072', '#ff6484'),
            speed: makeRingCanvas('#ffd836', '#fff8b8'),
            shield: makeRingCanvas('#38c8ff', '#d6f8ff')
        };
        this.sharedGeos = {
            heart: makeHeartGeometry(),
            star: makeStarGeometry(),
            leaf: new THREE.ConeGeometry(0.16, 0.34, 6),
            orb: new THREE.OctahedronGeometry(0.48, 1),
            ringPlane: new THREE.PlaneGeometry(2.35, 2.35),
            beam: new THREE.CylinderGeometry(0.55, 0.85, 2.2, 16, 1, true)
        };
    }

    _buildMesh(kind) {
        const group = new THREE.Group();
        const body = new THREE.Group();
        body.position.y = 0.88;
        group.add(body);

        if (kind === 'heal') {
            // Plump crayon crimson heart-berry with fresh green sprout leaf + glossy highlight
            const hMat = makeToon(0xff3e64, 0xff2850, 0.32);
            const heart = new THREE.Mesh(this.sharedGeos.heart, hMat);
            heart.scale.setScalar(1.18);
            heart.castShadow = true;
            body.add(heart);
            body.add(makeOutline(this.sharedGeos.heart, 1.32));

            // Green crayon fruit leaves perched cleanly on top of the heart-berry
            const leafMat = makeToon(0x4ee052, 0x208826, 0.28);
            for (const dir of [-1, 1]) {
                const lf = new THREE.Mesh(this.sharedGeos.leaf, leafMat);
                lf.scale.setScalar(1.35);
                lf.position.set(dir * 0.28, 0.72, 0);
                lf.rotation.z = -dir * 0.72;
                body.add(lf);
                const lfOl = makeOutline(this.sharedGeos.leaf, 1.55);
                lfOl.position.copy(lf.position);
                lfOl.rotation.copy(lf.rotation);
                body.add(lfOl);
            }

            // Crisp white '+' cross sticker clearly proud of the extruded heart faces
            const plusMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
            const barH = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.66), plusMat);
            const barV = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42, 0.66), plusMat);
            body.add(barH, barV);
        } else if (kind === 'speed') {
            // Golden lightning star-fruit
            const sMat = makeToon(0xffd82a, 0xff9d18, 0.35);
            const star = new THREE.Mesh(this.sharedGeos.star, sMat);
            star.scale.setScalar(1.22);
            star.castShadow = true;
            body.add(star);
            body.add(makeOutline(this.sharedGeos.star, 1.36));
        } else {
            // Aqua bubble-shield gem
            const shMat = makeToon(0x3cc8ff, 0x2288ff, 0.38);
            const orb = new THREE.Mesh(this.sharedGeos.orb, shMat);
            orb.scale.set(1.05, 1.22, 1.05);
            orb.castShadow = true;
            body.add(orb);
            const ol = makeOutline(this.sharedGeos.orb, 1.18);
            ol.scale.set(1.18, 1.35, 1.18);
            body.add(ol);
        }

        // Pulsing crayon ground pickup ring
        const ringMat = new THREE.MeshBasicMaterial({
            map: this.ringTex[kind] || this.ringTex.heal,
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide
        });
        const ring = new THREE.Mesh(this.sharedGeos.ringPlane, ringMat);
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.04;
        ring.renderOrder = 4;
        group.add(ring);

        // Soft vertical glowing pickup halo beam
        const beamCol = kind === 'heal' ? 0x5eff82 : (kind === 'speed' ? 0xffe44a : 0x52d6ff);
        const beamMat = new THREE.MeshBasicMaterial({
            color: beamCol,
            transparent: true,
            opacity: 0.18,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide
        });
        const beam = new THREE.Mesh(this.sharedGeos.beam, beamMat);
        beam.position.y = 1.1;
        group.add(beam);

        return { group, body, ring, beam, kind, phase: Math.random() * Math.PI * 2 };
    }

    sync(pickups = []) {
        const seen = new Set();
        for (const p of pickups) {
            seen.add(p.id);
            let item = this.items.get(p.id);
            if (!item) {
                item = this._buildMesh(p.kind);
                item.group.position.set(p.x, 0, p.z);
                this.scene.add(item.group);
                this.items.set(p.id, item);
            } else {
                item.group.position.set(p.x, 0, p.z);
            }
        }
        for (const [id, item] of this.items.entries()) {
            if (!seen.has(id)) {
                this.scene.remove(item.group);
                this.items.delete(id);
            }
        }
    }

    update(dt, elapsed) {
        for (const item of this.items.values()) {
            const t = elapsed * 3.0 + item.phase;
            item.body.position.y = 0.92 + Math.sin(t) * 0.22;
            item.body.rotation.y += dt * 2.1;
            const pulse = 1.0 + Math.sin(t * 1.4) * 0.12;
            item.ring.scale.setScalar(pulse);
            item.ring.rotation.z -= dt * 0.85;
            item.beam.material.opacity = 0.14 + Math.sin(t * 1.4) * 0.06;
        }
    }

    clear() {
        for (const item of this.items.values()) {
            this.scene.remove(item.group);
        }
        this.items.clear();
    }
}
