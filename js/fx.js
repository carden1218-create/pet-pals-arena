import * as THREE from 'three';
import { CHILI_FX } from './fx_chili.js';
import { LEMON_FX } from './fx_lemon.js';
import { BLUEBERRY_FX } from './fx_blueberry.js';
import { COCO_FX } from './fx_coco.js';
import { TARO_FX } from './fx_taro.js';
import { CHESTNUT_FX } from './fx_chestnut.js';

const HERO_FX = {
    chili: CHILI_FX, lemon: LEMON_FX, blueberry: BLUEBERRY_FX,
    coco: COCO_FX, taro: TARO_FX, chestnut: CHESTNUT_FX
};

/**
 * Pet Pals Arena — FX Core
 * Public Helper API for hero modules:
 * fx.add(obj, life, update) | fx.toon(col, opts) | fx.outline(mesh, thick)
 * fx.starburst(pos, opts) | fx.shockwave(pos, opts) | fx.particles(pos, opts)
 * fx.bolt(from, to, opts) | fx.comicWord(text, pos, col, ol, scale)
 */
export class FX {
    constructor(scene, camera, opts) {
        this.scene = scene;
        this.camera = camera;
        this.getHeroPos = opts.getHeroPos;
        this.getHeroGroup = opts.getHeroGroup;
        this.getHeroKey = opts.getHeroKey;
        this.heroColors = opts.heroColors;
        this.heroWords = opts.heroWords;
        this.localSlot = 0;

        this.objects = [];
        this.texCache = new Map();
        this.shakeVal = 0;
        this.shakeDur = 0;
        this.flashCol = new THREE.Color();
        this.flashVal = 0;

        this.geos = {
            plane: new THREE.PlaneGeometry(1, 1),
            box: new THREE.BoxGeometry(1, 1, 1),
            sphere: new THREE.SphereGeometry(1, 16, 12),
            circle: new THREE.CircleGeometry(1, 32),
            ring: new THREE.RingGeometry(0.8, 1, 32),
            cone: new THREE.ConeGeometry(1, 1, 16),
            star: this._makeStar(5, 0.4, 1.0),
            chip: new THREE.BoxGeometry(0.2, 0.2, 0.05)
        };

        this._initParticles();
        this._initToonGradient();
    }

    _makeStar(pts, inner, outer) {
        const s = new THREE.Shape();
        for (let i = 0; i < pts * 2; i++) {
            const r = i % 2 === 0 ? outer : inner;
            const a = (i / (pts * 2)) * Math.PI * 2;
            if (i === 0) s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
            else s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        return new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: false });
    }

    _initToonGradient() {
        const data = new Uint8Array([110, 185, 255]);
        this.toonGrad = new THREE.DataTexture(data, 3, 1, THREE.RedFormat);
        this.toonGrad.minFilter = THREE.NearestFilter;
        this.toonGrad.magFilter = THREE.NearestFilter;
        this.toonGrad.needsUpdate = true;
    }

    _initParticles() {
        this.particlePools = {};
        const shapes = ['chip', 'sphere', 'star'];
        shapes.forEach(s => {
            const mesh = new THREE.InstancedMesh(this.geos[s], new THREE.MeshBasicMaterial({ transparent: true, side: THREE.DoubleSide }), 300);
            mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
            mesh.count = 0;
            this.scene.add(mesh);
            this.particlePools[s] = { mesh, data: [] };
        });
    }

    update(dt) {
        for (let i = this.objects.length - 1; i >= 0; i--) {
            const o = this.objects[i];
            o.age += dt;
            const t = Math.min(1, o.age / o.life);
            if (o.update) o.update(dt, t, o.age);
            if (o.age >= o.life) {
                if (o.obj.parent) o.obj.parent.remove(o.obj);
                this.objects.splice(i, 1);
            }
        }

        if (this.shakeDur > 0) {
            this.shakeDur -= dt;
        } else this.shakeVal = 0;
        if (this.flashVal > 0) this.flashVal -= dt * 2;

        this._updateParticles(dt);
    }

    _updateParticles(dt) {
        const dummy = new THREE.Object3D();
        for (const key in this.particlePools) {
            const pool = this.particlePools[key];
            const { mesh, data } = pool;
            mesh.count = data.length;
            for (let i = data.length - 1; i >= 0; i--) {
                const p = data[i];
                p.age += dt;
                const t = p.age / p.life;
                if (t >= 1) { data.splice(i, 1); continue; }
                p.vel.y -= p.grav * dt;
                p.pos.addScaledVector(p.vel, dt);
                dummy.position.copy(p.pos);
                dummy.rotation.copy(p.rot);
                dummy.rotation.x += p.age * 5;
                dummy.scale.setScalar(p.size * (1 - t));
                dummy.updateMatrix();
                mesh.setMatrixAt(i, dummy.matrix);
                mesh.setColorAt(i, p.col);
            }
            mesh.instanceMatrix.needsUpdate = true;
            if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
        }
    }

    // --- Public API ---

    add(obj, life, update) {
        this.scene.add(obj);
        const entry = { obj, life, age: 0, update };
        this.objects.push(entry);
        return entry;
    }

    toon(color, opts = {}) {
        return new THREE.MeshToonMaterial({
            color, gradientMap: this.toonGrad,
            transparent: !!opts.opacity, opacity: opts.opacity ?? 1,
            side: opts.double ? THREE.DoubleSide : THREE.FrontSide
        });
    }

    outline(mesh, thick = 0.04) {
        const mat = new THREE.MeshBasicMaterial({ color: '#2a1f36', side: THREE.BackSide });
        mat.onBeforeCompile = (shader) => {
            shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>',
                `vec3 transformed = position + normal * ${thick.toFixed(3)};`);
        };
        const out = new THREE.Mesh(mesh.geometry, mat);
        out.renderOrder = -1;
        out.raycast = () => {};
        mesh.add(out);
        return out;
    }

    fadeNearCamera(obj, radius = 3.2) {
        const camPos = this.camera.position;
        const objPos = new THREE.Vector3();
        obj.getWorldPosition(objPos);
        const localHeroPos = this.getHeroPos ? this.getHeroPos(this.localSlot) : null;
        
        const dCam = Math.sqrt((camPos.x - objPos.x)**2 + (camPos.z - objPos.z)**2);
        const dHero = localHeroPos ? Math.sqrt((localHeroPos.x - objPos.x)**2 + (localHeroPos.z - objPos.z)**2) : 999;
        
        let between = false;
        if (localHeroPos) {
            const vCam = new THREE.Vector3(camPos.x, 0, camPos.z);
            const vHero = new THREE.Vector3(localHeroPos.x, 0, localHeroPos.z);
            const vObj = new THREE.Vector3(objPos.x, 0, objPos.z);
            const line = new THREE.Line3(vCam, vHero);
            const closest = new THREE.Vector3();
            line.closestPointToPoint(vObj, true, closest);
            const dLine = closest.distanceTo(vObj);
            const totalDist = vCam.distanceTo(vHero);
            const objDist = vCam.distanceTo(vObj);
            if (dLine < radius * 0.8 && objDist < totalDist) {
                between = true;
            }
        }

        const shouldFade = dCam < radius || dHero < radius || between;
        const alpha = shouldFade ? 0.3 : 1.0;
        obj.traverse(c => {
            if (c.isMesh && c.material) {
                c.material.transparent = alpha < 1.0;
                c.material.depthWrite = alpha >= 1.0;
                c.material.opacity = Math.min(c.material.opacity || 1, alpha);
            }
        });
    }

    starburst(pos, opts = {}) {
        const { colors = ['#2a1f36', '#ff6d28', '#ffffff'], size = 1.5, life = 0.4 } = opts;
        const group = new THREE.Group();
        group.position.copy(pos);
        colors.forEach((c, i) => {
            const s = new THREE.Mesh(this.geos.star, new THREE.MeshBasicMaterial({ color: c, transparent: true }));
            s.scale.setScalar(size * (1 - i * 0.25));
            s.position.z = i * 0.01;
            group.add(s);
        });
        this.add(group, life, (dt, t) => {
            group.lookAt(this.camera.position);
            group.scale.setScalar(t < 0.2 ? 1.4 * (t / 0.2) : 1.4 * (1 - (t - 0.2) / 0.8));
            group.rotation.z += dt * 5;
        });
    }

    shockwave(pos, opts = {}) {
        const { color = '#ffffff', radius = 3, life = 0.5, thickness = 0.2 } = opts;
        const mesh = new THREE.Mesh(this.geos.ring, new THREE.MeshBasicMaterial({ color, transparent: true, side: THREE.DoubleSide }));
        mesh.position.copy(pos).y += 0.05;
        mesh.rotation.x = -Math.PI / 2;
        this.add(mesh, life, (dt, t) => {
            mesh.scale.setScalar(radius * t);
            mesh.material.opacity = 1 - t;
        });
    }

    particles(pos, opts = {}) {
        const { count = 10, color = '#ffffff', speed = 5, gravity = 15, shape = 'chip', life = 0.6, size = 0.5 } = opts;
        const pool = this.particlePools[shape] || this.particlePools.chip;
        const colObj = new THREE.Color(color);
        for (let i = 0; i < count; i++) {
            const angle = Math.random() * Math.PI * 2;
            const up = Math.random() * 0.5 + 0.5;
            pool.data.push({
                pos: pos.clone(),
                vel: new THREE.Vector3(Math.cos(angle) * speed * Math.random(), up * speed, Math.sin(angle) * speed * Math.random()),
                rot: new THREE.Euler(Math.random(), Math.random(), Math.random()),
                col: colObj.clone(),
                life: life * (0.5 + Math.random()),
                age: 0,
                grav: gravity,
                size: size * (0.5 + Math.random())
            });
        }
    }

    bolt(from, to, opts = {}) {
        const { color = '#ffffff', width = 0.3, segments = 5, life = 0.2 } = opts;
        const pts = [];
        for (let i = 0; i <= segments; i++) {
            const p = new THREE.Vector3().lerpVectors(from, to, i / segments);
            if (i > 0 && i < segments) {
                p.x += (Math.random() - 0.5) * 0.8;
                p.z += (Math.random() - 0.5) * 0.8;
                p.y += (Math.random() - 0.5) * 0.8;
            }
            pts.push(p);
        }
        const curve = new THREE.CatmullRomCurve3(pts);
        const geo = new THREE.TubeGeometry(curve, segments * 2, width / 2, 6, false);
        const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true }));
        this.add(mesh, life, (dt, t) => { mesh.material.opacity = 1 - t; });
    }

    comicWord(text, pos, color, outline, scale = 1) {
        const key = `${text}_${color}_${outline}`;
        if (!this.texCache.has(key)) {
            const canvas = document.createElement('canvas');
            canvas.width = 512; canvas.height = 256;
            const ctx = canvas.getContext('2d');
            ctx.font = '900 100px "Fredoka", "Microsoft YaHei", sans-serif';
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.strokeStyle = outline; ctx.lineWidth = 16;
            ctx.strokeText(text, 256, 128);
            ctx.strokeStyle = '#fff'; ctx.lineWidth = 6;
            ctx.strokeText(text, 256, 128);
            ctx.fillStyle = color;
            ctx.fillText(text, 256, 128);
            const tex = new THREE.CanvasTexture(canvas);
            tex.colorSpace = THREE.SRGBColorSpace;
            this.texCache.set(key, tex);
        }
        const mat = new THREE.SpriteMaterial({ map: this.texCache.get(key), transparent: true });
        const sprite = new THREE.Sprite(mat);
        sprite.position.copy(pos);
        sprite.scale.set(4 * scale, 2 * scale, 1);
        sprite.material.rotation = (Math.random() - 0.5) * 0.4;
        this.add(sprite, 0.8, (dt, t) => {
            const s = t < 0.2 ? 1.3 * (t / 0.2) : 1.3 - (t - 0.2) * 0.3;
            sprite.scale.set(4 * scale * s, 2 * scale * s, 1);
            sprite.position.y += dt * 1.5;
            sprite.material.opacity = 1 - t;
        });
    }

    damageNumber(n, pos, crit, color) {
        this.comicWord(n.toString(), pos, crit ? '#ffe44a' : '#ffffff', '#2a1f36', crit ? 0.8 : 0.5);
    }

    telegraph(x, z, r, dur, color) {
        const group = new THREE.Group();
        group.position.set(x, 0.02, z);
        const ring = new THREE.Mesh(new THREE.RingGeometry(r - 0.1, r, 48), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.6 }));
        const disc = new THREE.Mesh(new THREE.CircleGeometry(r, 48), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.2 }));
        ring.rotation.x = disc.rotation.x = -Math.PI / 2;
        group.add(ring, disc);
        const prog = new THREE.Mesh(new THREE.CircleGeometry(r, 48), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.3 }));
        prog.rotation.x = -Math.PI / 2; prog.position.y = 0.01;
        group.add(prog);
        this.add(group, dur, (dt, t) => { prog.scale.setScalar(t); });
    }

    projectile(opts = {}) {
        const { from, to, dir = 0, speed = 12, maxDist = 10, mesh, spin = 0, onArrive } = opts;
        if (!mesh) return;
        mesh.position.copy(from);
        this.scene.add(mesh);
        let distTraveled = 0;
        const angle = to ? Math.atan2(to.x - from.x, to.z - from.z) : dir;
        this.add(mesh, maxDist / speed, (dt, t) => {
            const step = speed * dt;
            distTraveled += step;
            mesh.position.x += Math.sin(angle) * step;
            mesh.position.z += Math.cos(angle) * step;
            if (spin) mesh.rotation.y += spin * dt;
            if (Math.random() < 0.4) {
                this.particles(mesh.position, { color: '#ff9800', count: 1, size: 0.15, shape: 'sphere', speed: 1, life: 0.3 });
            }
            if (distTraveled >= maxDist || (to && mesh.position.distanceTo(to) < 0.5)) {
                if (onArrive) onArrive(mesh.position.clone());
            }
        });
    }

    followHero(slot) {
        const pos = this.getHeroPos(slot);
        return pos ? pos.clone() : new THREE.Vector3();
    }

    shake(px, dur) { this.shakeVal = Math.min(px, 1.6); this.shakeDur = dur; }
    getShakeOffset() {
        if (this.shakeDur <= 0) return { x: 0, y: 0 };
        const val = Math.min(this.shakeVal, 1.6);
        return { x: Math.max(-1.6, Math.min(1.6, (Math.random() - 0.5) * val)), y: Math.max(-1.6, Math.min(1.6, (Math.random() - 0.5) * val)) };
    }
    flash(color, alpha) { this.flashCol.set(color); this.flashVal = alpha; }
    getFlash() { return { color: this.flashCol, alpha: this.flashVal }; }

    playCast(ev, casterPos, targetPos, heroKey) {
        const colors = this.heroColors[heroKey];
        const words = this.heroWords[heroKey];
        const ctx = { ev, slot: ev.slot, ry: ev.ry, casterPos, targetPos, colors, seed: ev.seed, words, 
                      casterLive: () => this.getHeroPos(ev.slot), oppLive: () => this.getHeroPos(1 - ev.slot) };
        try {
            const h = HERO_FX[heroKey];
            if (h && h[ev.skill]) h[ev.skill](this, ctx);
            else this.starburst(casterPos, { colors: [colors.main, colors.mid, '#fff'] });

            const skill = ev.skill;
            if (skill === 'q' || skill === 'r') {
                this.shockwave(casterPos, { color: colors.main, radius: 2.2, life: 0.4, thickness: 0.25 });
                this.particles(casterPos, { count: 14, color: colors.mid, speed: 6, gravity: 5, shape: 'star', life: 0.5, size: 0.4 });
                this.shake(0.6, 0.15);
            } else if (skill === 'e') {
                this.flash(colors.core || colors.main, 0.35);
                this.shake(1.4, 0.3);

                const pillarGeo = new THREE.CylinderGeometry(0.5, 0.9, 6, 16, 1, true);
                const pillarMat = new THREE.MeshBasicMaterial({ color: colors.core || '#ffffff', transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
                const pillar = new THREE.Mesh(pillarGeo, pillarMat);
                pillar.position.copy(casterPos).y += 3;
                this.add(pillar, 0.6, (dt, t) => {
                    const s = 0.3 + 1.1 * (t < 0.2 ? t / 0.2 : 1 - (t - 0.2) / 0.8);
                    pillar.scale.set(s, 1, s);
                    pillar.material.opacity = 0.9 * (1 - t);
                });

                this.shockwave(casterPos, { color: colors.main, radius: 4.5, life: 0.6, thickness: 0.3 });
                this.shockwave(casterPos, { color: colors.mid, radius: 3.8, life: 0.5, thickness: 0.25 });
                this.particles(casterPos, { count: 30, color: colors.main, speed: 8, gravity: 10, shape: 'star', life: 0.7, size: 0.6 });

                const chosenWord = words[Math.abs((ev.seed|0)) % words.length];
                this.comicWord(chosenWord, casterPos.clone().add(new THREE.Vector3(0, 2.6, 0)), colors.core || '#fff', colors.wordOl || '#2a1f36', 1.6);

                const triggerPos = targetPos ? targetPos.clone() : casterPos.clone();
                // Immediate or delayed target impact for ultimate
                this.starburst(triggerPos, { colors: [colors.outline, colors.main, colors.core || '#fff'], size: 3, life: 0.6 });
                this.shockwave(triggerPos, { color: colors.core || '#fff', radius: 3.5, life: 0.6, thickness: 0.3 });
            } else if (skill === 'atk') {
                this.starburst(casterPos, { colors: [colors.main, '#ffffff'], size: 0.8, life: 0.3 });
            }
        } catch (e) { console.error(e); }
    }

    onTele(ev) {
        const heroKey = this.getHeroKey(ev.slot);
        const col = this.heroColors[heroKey].main;
        this.telegraph(ev.x, ev.z, ev.r, ev.dur, col);
        HERO_FX[heroKey]?.onTele?.(this, ev);
    }

    onStrike(ev) {
        const heroKey = ev.id.split('_')[0];
        HERO_FX[heroKey]?.onStrike?.(this, ev);
    }

    playHit(ev, heroKey) {
        const colors = this.heroColors[heroKey];
        const pos = new THREE.Vector3(ev.x, 1, ev.z);
        this.starburst(pos, { colors: [colors.outline, colors.main, colors.core], size: ev.crit ? 2 : 1.4 });
        this.particles(pos, { color: colors.main, count: ev.crit ? 15 : 8, shape: 'chip' });
        if (ev.crit) {
            this.shockwave(pos, { color: colors.core });
            this.shake(1.6, 0.1);
        } else this.shake(0.8, 0.05);
        const word = this.heroWords[heroKey][ev.seed % this.heroWords[heroKey].length];
        this.comicWord(word, pos.clone().add(new THREE.Vector3(0, 1, 0)), colors.core, colors.wordOl, ev.crit ? 1.2 : 0.8);
        this.damageNumber(ev.dmg, pos.clone().add(new THREE.Vector3(0, 1.8, 0)), ev.crit, colors.core);
    }

    setStatusFx(slot, status, group) {
        let root = group.getObjectByName('status_fx');
        if (!root) { root = new THREE.Group(); root.name = 'status_fx'; group.add(root); }
        
        const toggle = (name, active, create) => {
            let mesh = root.getObjectByName(name);
            if (active && !mesh) { mesh = create(); mesh.name = name; root.add(mesh); }
            if (!active && mesh) { root.remove(mesh); }
        };

        toggle('freeze', status.freeze, () => {
            const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1.2, 0), this.toon('#80d8ff', { opacity: 0.7 }));
            this.outline(m); m.position.y = 0.8; return m;
        });
        toggle('petrify', status.petrify, () => {
            const m = new THREE.Mesh(this.geos.box, this.toon('#888888'));
            m.scale.set(1.4, 1.8, 1.4); m.position.y = 0.9; this.outline(m); return m;
        });
        toggle('stun', status.stun, () => {
            const g = new THREE.Group();
            for(let i=0; i<3; i++) {
                const s = new THREE.Mesh(this.geos.star, new THREE.MeshBasicMaterial({color:'#ffe44a'}));
                s.scale.setScalar(0.2); s.position.set(Math.cos(i*2)*0.6, 2, Math.sin(i*2)*0.6); g.add(s);
            }
            this.objects.push({ obj: g, life: 999, age: 0, update: (dt)=> g.rotation.y += dt*4 });
            return g;
        });
    }
}
