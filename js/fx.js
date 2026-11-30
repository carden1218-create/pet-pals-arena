import * as THREE from 'three';
import { FXAssets } from './fx_assets.js';
import { CHILI_FX } from './fx_chili.js';
import { LEMON_FX } from './fx_lemon.js';
import { BLUEBERRY_FX } from './fx_blueberry.js';
import { COCO_FX } from './fx_coco.js';
import { TARO_FX } from './fx_taro.js';
import { CHESTNUT_FX } from './fx_chestnut.js';

const HERO_FX = {
    chili: CHILI_FX,
    lemon: LEMON_FX,
    blueberry: BLUEBERRY_FX,
    coco: COCO_FX,
    taro: TARO_FX,
    chestnut: CHESTNUT_FX
};

const ELEMENT_BY_HERO = {
    chili: 'fire',
    lemon: 'lightning',
    blueberry: 'frost',
    coco: 'water',
    taro: 'rock',
    chestnut: 'slash'
};

const MAX_SHAKE_PX = 1.6;
const ADD_PARTICLE_CAP = 750;
const ALPHA_PARTICLE_CAP = 550;
const INST_PARTICLE_CAP = 220;

const _tmpVec = new THREE.Vector3();
const _tmpCol = new THREE.Color();
const _dummy = new THREE.Object3D();

/**
 * GPU-cheap billboarded sprite particle cloud using a 4x2 procedural crayon atlas.
 * Single draw call, zero per-frame allocations, supports rotation, scale curve, drag, gravity.
 */
class SpriteCloud {
    constructor(scene, atlasTex, maxCount, additive) {
        this.max = maxCount;
        this.active = 0;
        this.positions = new Float32Array(maxCount * 3);
        this.colors = new Float32Array(maxCount * 3);
        this.sizes = new Float32Array(maxCount);
        this.alphas = new Float32Array(maxCount);
        this.rots = new Float32Array(maxCount);
        this.frames = new Float32Array(maxCount);

        // Per-particle simulation state in parallel flat arrays (zero GC)
        this.vx = new Float32Array(maxCount);
        this.vy = new Float32Array(maxCount);
        this.vz = new Float32Array(maxCount);
        this.age = new Float32Array(maxCount);
        this.life = new Float32Array(maxCount);
        this.s0 = new Float32Array(maxCount);
        this.s1 = new Float32Array(maxCount);
        this.a0 = new Float32Array(maxCount);
        this.grav = new Float32Array(maxCount);
        this.drag = new Float32Array(maxCount);
        this.spin = new Float32Array(maxCount);
        this.r0 = new Float32Array(maxCount);
        this.g0 = new Float32Array(maxCount);
        this.b0 = new Float32Array(maxCount);
        this.r1 = new Float32Array(maxCount);
        this.g1 = new Float32Array(maxCount);
        this.b1 = new Float32Array(maxCount);
        this.floorBounce = new Uint8Array(maxCount);

        const geo = new THREE.BufferGeometry();
        this.posAttr = new THREE.BufferAttribute(this.positions, 3);
        this.colAttr = new THREE.BufferAttribute(this.colors, 3);
        this.sizeAttr = new THREE.BufferAttribute(this.sizes, 1);
        this.alphaAttr = new THREE.BufferAttribute(this.alphas, 1);
        this.rotAttr = new THREE.BufferAttribute(this.rots, 1);
        this.frameAttr = new THREE.BufferAttribute(this.frames, 1);

        [this.posAttr, this.colAttr, this.sizeAttr, this.alphaAttr, this.rotAttr, this.frameAttr]
            .forEach(a => a.setUsage(THREE.DynamicDrawUsage));

        geo.setAttribute('position', this.posAttr);
        geo.setAttribute('aColor', this.colAttr);
        geo.setAttribute('aSize', this.sizeAttr);
        geo.setAttribute('aAlpha', this.alphaAttr);
        geo.setAttribute('aRot', this.rotAttr);
        geo.setAttribute('aFrame', this.frameAttr);
        geo.setDrawRange(0, 0);

        this.mat = new THREE.ShaderMaterial({
            uniforms: {
                uMap: { value: atlasTex },
                uPixelScale: { value: 420.0 }
            },
            vertexShader: `
                attribute vec3 aColor;
                attribute float aSize;
                attribute float aAlpha;
                attribute float aRot;
                attribute float aFrame;
                varying vec3 vColor;
                varying float vAlpha;
                varying float vRot;
                varying float vFrame;
                uniform float uPixelScale;
                void main() {
                    vColor = aColor;
                    vAlpha = aAlpha;
                    vRot = aRot;
                    vFrame = aFrame;
                    vec4 mv = modelViewMatrix * vec4(position, 1.0);
                    gl_PointSize = clamp((aSize * uPixelScale) / max(0.8, -mv.z), 2.0, 220.0);
                    gl_Position = projectionMatrix * mv;
                }
            `,
            fragmentShader: `
                uniform sampler2D uMap;
                varying vec3 vColor;
                varying float vAlpha;
                varying float vRot;
                varying float vFrame;
                void main() {
                    vec2 uv = gl_PointCoord - 0.5;
                    float c = cos(vRot), s = sin(vRot);
                    uv = mat2(c, -s, s, c) * uv + 0.5;
                    if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) discard;
                    float idx = floor(vFrame + 0.5);
                    float col = mod(idx, 4.0);
                    float row = floor(idx / 4.0);
                    vec2 atlasUv = vec2((col + uv.x) * 0.25, 1.0 - ((row + uv.y) * 0.5));
                    vec4 tex = texture2D(uMap, atlasUv);
                    float a = tex.a * vAlpha;
                    if (a < 0.02) discard;
                    gl_FragColor = vec4(tex.rgb * vColor, a);
                }
            `,
            transparent: true,
            depthWrite: false,
            blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending
        });

        this.points = new THREE.Points(geo, this.mat);
        this.points.frustumCulled = false;
        this.points.renderOrder = additive ? 14 : 10;
        scene.add(this.points);
    }

    spawn(p) {
        let i = this.active;
        if (i >= this.max) {
            // Overwrite oldest-like slot 0 by swapping last into 0
            i = Math.floor(Math.random() * this.max);
        } else {
            this.active++;
        }
        const i3 = i * 3;
        this.positions[i3] = p.x;
        this.positions[i3 + 1] = p.y;
        this.positions[i3 + 2] = p.z;
        this.vx[i] = p.vx;
        this.vy[i] = p.vy;
        this.vz[i] = p.vz;
        this.age[i] = 0;
        this.life[i] = Math.max(0.05, p.life);
        this.s0[i] = p.size0;
        this.s1[i] = p.size1;
        this.a0[i] = p.alpha;
        this.grav[i] = p.grav;
        this.drag[i] = p.drag;
        this.rots[i] = p.rot;
        this.spin[i] = p.spin;
        this.frames[i] = p.frame;
        this.r0[i] = p.r0; this.g0[i] = p.g0; this.b0[i] = p.b0;
        this.r1[i] = p.r1; this.g1[i] = p.g1; this.b1[i] = p.b1;
        this.floorBounce[i] = p.bounce ? 1 : 0;

        this.colors[i3] = p.r0;
        this.colors[i3 + 1] = p.g0;
        this.colors[i3 + 2] = p.b0;
        this.sizes[i] = p.size0;
        this.alphas[i] = p.alpha;
    }

    _swapRemove(i) {
        const last = this.active - 1;
        if (i !== last) {
            const i3 = i * 3, l3 = last * 3;
            this.positions[i3] = this.positions[l3];
            this.positions[i3 + 1] = this.positions[l3 + 1];
            this.positions[i3 + 2] = this.positions[l3 + 2];
            this.colors[i3] = this.colors[l3];
            this.colors[i3 + 1] = this.colors[l3 + 1];
            this.colors[i3 + 2] = this.colors[l3 + 2];
            this.sizes[i] = this.sizes[last];
            this.alphas[i] = this.alphas[last];
            this.rots[i] = this.rots[last];
            this.frames[i] = this.frames[last];
            this.vx[i] = this.vx[last]; this.vy[i] = this.vy[last]; this.vz[i] = this.vz[last];
            this.age[i] = this.age[last]; this.life[i] = this.life[last];
            this.s0[i] = this.s0[last]; this.s1[i] = this.s1[last];
            this.a0[i] = this.a0[last]; this.grav[i] = this.grav[last];
            this.drag[i] = this.drag[last]; this.spin[i] = this.spin[last];
            this.r0[i] = this.r0[last]; this.g0[i] = this.g0[last]; this.b0[i] = this.b0[last];
            this.r1[i] = this.r1[last]; this.g1[i] = this.g1[last]; this.b1[i] = this.b1[last];
            this.floorBounce[i] = this.floorBounce[last];
        }
        this.active--;
    }

    update(dt, pixelScale) {
        this.mat.uniforms.uPixelScale.value = pixelScale;
        for (let i = this.active - 1; i >= 0; i--) {
            this.age[i] += dt;
            const t = this.age[i] / this.life[i];
            if (t >= 1.0) {
                this._swapRemove(i);
                continue;
            }
            const d = Math.max(0, 1.0 - this.drag[i] * dt);
            this.vx[i] *= d;
            this.vy[i] = (this.vy[i] - this.grav[i] * dt) * d;
            this.vz[i] *= d;

            const i3 = i * 3;
            this.positions[i3] += this.vx[i] * dt;
            this.positions[i3 + 1] += this.vy[i] * dt;
            this.positions[i3 + 2] += this.vz[i] * dt;

            if (this.floorBounce[i] && this.positions[i3 + 1] < 0.08) {
                this.positions[i3 + 1] = 0.08;
                this.vy[i] = Math.abs(this.vy[i]) * 0.42;
                this.vx[i] *= 0.72;
                this.vz[i] *= 0.72;
            }

            this.rots[i] += this.spin[i] * dt;
            this.sizes[i] = this.s0[i] + (this.s1[i] - this.s0[i]) * t;
            const fadeIn = t < 0.12 ? (t / 0.12) : 1.0;
            const fadeOut = 1.0 - Math.pow(t, 1.65);
            this.alphas[i] = this.a0[i] * fadeIn * fadeOut;
            this.colors[i3] = this.r0[i] + (this.r1[i] - this.r0[i]) * t;
            this.colors[i3 + 1] = this.g0[i] + (this.g1[i] - this.g0[i]) * t;
            this.colors[i3 + 2] = this.b0[i] + (this.b1[i] - this.b0[i]) * t;
        }
        this.points.geometry.setDrawRange(0, this.active);
        if (this.active > 0) {
            this.posAttr.needsUpdate = true;
            this.colAttr.needsUpdate = true;
            this.sizeAttr.needsUpdate = true;
            this.alphaAttr.needsUpdate = true;
            this.rotAttr.needsUpdate = true;
            this.frameAttr.needsUpdate = true;
        }
    }

    clear() {
        this.active = 0;
        this.points.geometry.setDrawRange(0, 0);
    }
}

export class FX {
    constructor(scene, camera, opts = {}) {
        this.scene = scene;
        this.camera = camera;
        this.getHeroPos = opts.getHeroPos || (() => new THREE.Vector3());
        this.getHeroGroup = opts.getHeroGroup || (() => null);
        this.getHeroKey = opts.getHeroKey || (() => 'chili');
        this.heroColors = opts.heroColors || {};
        this.heroWords = opts.heroWords || {};
        this.localSlot = 0;

        this.assets = new FXAssets();
        this.geos = this.assets.geos;
        this.toonGrad = this.assets.toonGrad;

        this.objects = [];
        this.timers = [];
        this.texCache = new Map();
        this.activeDmgNums = [];
        this.dmgLaneCounter = 0;
        this.time = 0;

        this.shakeVal = 0;
        this.shakeDur = 0;
        this.shakeMaxDur = 0.01;
        this.flashCol = new THREE.Color('#ffffff');
        this.flashVal = 0;
        this.flashDecay = 2.4;

        this._initClouds();
        this._initInstancedParticles();
        this._initLightPool();
        this._initTargetFlashes();
    }

    _initClouds() {
        this.addCloud = new SpriteCloud(this.scene, this.assets.tex.addAtlas, ADD_PARTICLE_CAP, true);
        this.alphaCloud = new SpriteCloud(this.scene, this.assets.tex.alphaAtlas, ALPHA_PARTICLE_CAP, false);
    }

    _initInstancedParticles() {
        this.particlePools = {};
        const shapes = ['chip', 'sphere', 'star', 'shard'];
        shapes.forEach(s => {
            const mat = new THREE.MeshToonMaterial({
                color: '#ffffff',
                gradientMap: this.toonGrad,
                side: THREE.DoubleSide
            });
            const mesh = new THREE.InstancedMesh(this.geos[s], mat, INST_PARTICLE_CAP);
            mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
            mesh.frustumCulled = false;
            mesh.count = 0;
            this.scene.add(mesh);
            this.particlePools[s] = { mesh, data: [] };
        });
    }

    _initLightPool() {
        this.lights = [];
        for (let i = 0; i < 4; i++) {
            const light = new THREE.PointLight(0xffffff, 0, 14, 1.5);
            light.position.set(0, -50, 0);
            this.scene.add(light);
            this.lights.push({ light, age: 0, life: 0, peak: 0 });
        }
    }

    _initTargetFlashes() {
        this.targetFlashes = new Map(); // slot -> { left, color }
    }

    // --- Core Update Loop ---

    update(dt) {
        const clampedDt = Math.min(Math.max(dt, 0), 0.1);
        this.time += clampedDt;

        // Run simulation-time delayed callbacks
        for (let i = this.timers.length - 1; i >= 0; i--) {
            const tm = this.timers[i];
            tm.left -= clampedDt;
            if (tm.left <= 0) {
                this.timers.splice(i, 1);
                try { tm.fn(); } catch (err) { console.error('FX timer error:', err); }
            }
        }

        // Update active FX objects and properly dispose expired ones
        for (let i = this.objects.length - 1; i >= 0; i--) {
            const o = this.objects[i];
            o.age += clampedDt;
            const t = Math.min(1, o.age / o.life);
            if (o.update) {
                try { o.update(clampedDt, t, o.age); }
                catch (err) { console.error('FX update error:', err); }
            }
            if (o.age >= o.life) {
                if (o.obj.parent) o.obj.parent.remove(o.obj);
                if (o.onEnd) {
                    try { o.onEnd(); } catch (_) {}
                }
                this._disposeObject(o.obj);
                this.objects.splice(i, 1);
            }
        }

        // Shake & screen flash decay
        if (this.shakeDur > 0) {
            this.shakeDur = Math.max(0, this.shakeDur - clampedDt);
            if (this.shakeDur <= 0) this.shakeVal = 0;
        }
        if (this.flashVal > 0) {
            this.flashVal = Math.max(0, this.flashVal - clampedDt * this.flashDecay);
        }

        // Update pooled point lights
        for (let i = 0; i < this.lights.length; i++) {
            const L = this.lights[i];
            if (L.life > 0) {
                L.age += clampedDt;
                const t = L.age / L.life;
                if (t >= 1) {
                    L.life = 0;
                    L.light.intensity = 0;
                    L.light.position.set(0, -50, 0);
                } else {
                    const env = t < 0.15 ? (t / 0.15) : Math.pow(1 - (t - 0.15) / 0.85, 1.4);
                    L.light.intensity = L.peak * env;
                }
            }
        }

        // Update GPU sprite clouds
        const vpH = (typeof window !== 'undefined' ? window.innerHeight : 720) || 720;
        const pixelScale = vpH * 0.62;
        this.addCloud.update(clampedDt, pixelScale);
        this.alphaCloud.update(clampedDt, pixelScale);

        // Update 3D instanced debris
        this._updateInstancedParticles(clampedDt);

        // Update target hit emissive flashes
        if (this.targetFlashes.size > 0) {
            for (const [slot, fl] of this.targetFlashes.entries()) {
                fl.left -= clampedDt;
                const grp = this.getHeroGroup(slot);
                if (grp) {
                    const active = fl.left > 0;
                    grp.traverse(m => {
                        if (m.isMesh && m.material && m.material.emissive && !m.material.isEye) {
                            if (active) {
                                m.material.emissive.copy(fl.color);
                                m.material.emissiveIntensity = Math.min(1, fl.left / (fl.max || 0.14)) * 1.15;
                            } else {
                                m.material.emissive.setHex(0x000000);
                                m.material.emissiveIntensity = 1;
                            }
                        }
                    });
                }
                if (fl.left <= 0) this.targetFlashes.delete(slot);
            }
        }
    }

    _disposeObject(root) {
        if (!root) return;
        root.traverse(node => {
            if (node.geometry && !node.geometry.userData?.shared) {
                node.geometry.dispose();
            }
            if (node.material) {
                const mats = Array.isArray(node.material) ? node.material : [node.material];
                for (const m of mats) {
                    if (m && !m.userData?.shared) {
                        m.dispose();
                    }
                }
            }
        });
    }

    _updateInstancedParticles(dt) {
        for (const key in this.particlePools) {
            const pool = this.particlePools[key];
            const { mesh, data } = pool;
            let count = data.length;
            for (let i = count - 1; i >= 0; i--) {
                const p = data[i];
                p.age += dt;
                const t = p.age / p.life;
                if (t >= 1) {
                    data[i] = data[count - 1];
                    data.pop();
                    count--;
                    continue;
                }
                p.vy -= p.grav * dt;
                p.x += p.vx * dt;
                p.y += p.vy * dt;
                p.z += p.vz * dt;
                if (p.bounce && p.y < 0.08) {
                    p.y = 0.08;
                    p.vy = Math.abs(p.vy) * 0.45;
                    p.vx *= 0.72;
                    p.vz *= 0.72;
                }
                p.rx += p.sx * dt;
                p.ry += p.sy * dt;
                p.rz += p.sz * dt;
                const sc = p.size * (t < 0.12 ? t / 0.12 : (1 - Math.pow((t - 0.12) / 0.88, 1.5)));
                _dummy.position.set(p.x, p.y, p.z);
                _dummy.rotation.set(p.rx, p.ry, p.rz);
                _dummy.scale.set(sc * p.stretchX, sc * p.stretchY, sc * p.stretchZ);
                _dummy.updateMatrix();
                mesh.setMatrixAt(i, _dummy.matrix);
                mesh.setColorAt(i, p.col);
            }
            mesh.count = count;
            if (count > 0) {
                mesh.instanceMatrix.needsUpdate = true;
                if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
            }
        }
    }

    // --- Public Core API ---

    add(obj, life, update, onEnd) {
        this.scene.add(obj);
        const entry = { obj, life: Math.max(0.02, life), age: 0, update, onEnd };
        this.objects.push(entry);
        return entry;
    }

    delay(sec, fn) {
        if (sec <= 0) {
            try { fn(); } catch (err) { console.error('FX delay error:', err); }
            return;
        }
        this.timers.push({ left: sec, fn });
    }

    toon(color, opts = {}) {
        return this.assets.makeToon(color, opts);
    }

    outline(mesh, thick = 0.04, color = '#2a1f36') {
        const mat = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide });
        mat.onBeforeCompile = (shader) => {
            shader.vertexShader = shader.vertexShader.replace(
                '#include <begin_vertex>',
                `vec3 transformed = position + normal * ${thick.toFixed(4)};`
            );
        };
        const out = new THREE.Mesh(mesh.geometry, mat);
        out.renderOrder = -1;
        out.raycast = () => {};
        mesh.add(out);
        return out;
    }

    fadeNearCamera(obj, radius = 2.4) {
        if (!this.camera || !obj) return;
        const camPos = this.camera.position;
        obj.getWorldPosition(_tmpVec);
        const dCam = Math.hypot(camPos.x - _tmpVec.x, camPos.z - _tmpVec.z);
        const fade = dCam < radius ? 0.35 : 1.0;
        obj.traverse(c => {
            if (c.isMesh && c.material && !c.material.isShaderMaterial) {
                if (c.material.userData.baseOpacity === undefined) {
                    c.material.userData.baseOpacity = c.material.opacity ?? 1.0;
                }
                const target = c.material.userData.baseOpacity * fade;
                c.material.opacity = target;
                c.material.transparent = target < 0.99;
            }
        });
    }

    lightPulse(pos, color = '#ffffff', intensity = 6.0, distance = 12.0, life = 0.45) {
        // Pick an inactive light or the one closest to finishing
        let best = this.lights[0];
        for (const L of this.lights) {
            if (L.life <= 0) { best = L; break; }
            if (L.age / L.life > best.age / (best.life || 1)) best = L;
        }
        best.light.color.set(color);
        best.light.distance = distance;
        best.light.position.set(pos.x, Math.max(0.8, (pos.y || 0) + 1.4), pos.z);
        best.peak = intensity;
        best.age = 0;
        best.life = Math.max(0.08, life);
        best.light.intensity = intensity;
    }

    glow(pos, opts = {}) {
        const { color = '#ffffff', size = 2.8, life = 0.35, opacity = 0.95, rise = 0 } = opts;
        const mat = new THREE.SpriteMaterial({
            map: this.assets.tex.glow,
            color,
            transparent: true,
            opacity,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });
        const sp = new THREE.Sprite(mat);
        sp.position.copy(pos);
        sp.scale.setScalar(size * 0.4);
        sp.renderOrder = 16;
        this.add(sp, life, (dt, t) => {
            const sc = t < 0.18 ? THREE.MathUtils.lerp(0.35, 1.15, t / 0.18) : THREE.MathUtils.lerp(1.15, 0.25, (t - 0.18) / 0.82);
            sp.scale.setScalar(size * sc);
            sp.position.y += rise * dt;
            mat.opacity = opacity * (1 - Math.pow(t, 1.5));
        });
        return sp;
    }

    decal(pos, opts = {}) {
        const {
            kind = 'scorch',
            radius = 2.4,
            life = 3.5,
            opacity = 0.88,
            spin = 0,
            color = '#ffffff',
            additive = false,
            yOffset = 0.03
        } = opts;
        const tex = this.assets.getDecalTexture(kind);
        const mat = new THREE.MeshBasicMaterial({
            map: tex,
            color,
            transparent: true,
            opacity: 0,
            depthWrite: false,
            side: THREE.DoubleSide,
            blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending
        });
        const mesh = new THREE.Mesh(this.geos.plane, mat);
        mesh.rotation.x = -Math.PI / 2;
        mesh.rotation.z = opts.rot ?? (Math.random() * Math.PI * 2);
        mesh.position.set(pos.x, (pos.y || 0) + yOffset, pos.z);
        mesh.scale.setScalar(radius * 2);
        mesh.renderOrder = additive ? 6 : 2;
        this.add(mesh, life, (dt, t) => {
            if (spin) mesh.rotation.z += spin * dt;
            const env = t < 0.08 ? t / 0.08 : (t > 0.72 ? (1 - t) / 0.28 : 1.0);
            mat.opacity = opacity * env;
        });
        return mesh;
    }

    /** Emit GPU-cheap additive particles (frame: 0=glow, 1=flame, 2=spark, 3=snow, 4=star, 5=ring, 6=bolt, 7=flare) */
    emitAdd(pos, opts = {}) {
        this._emitCloud(this.addCloud, pos, opts);
    }

    /** Emit GPU-cheap alpha crayon particles (frame: 0=smoke, 1=droplet, 2=ice, 3=rock, 4=bubble, 5=flamePuff, 6=petal, 7=splat) */
    emitAlpha(pos, opts = {}) {
        this._emitCloud(this.alphaCloud, pos, opts);
    }

    _emitCloud(cloud, pos, opts) {
        const {
            count = 16,
            frame = 0,
            color = '#ffffff',
            colorEnd = color,
            speed = 5,
            speedMin = speed * 0.35,
            up = 2.5,
            upSpread = 2.5,
            spread = 0.3,
            gravity = 6,
            drag = 1.2,
            life = 0.65,
            size = 0.6,
            sizeEnd = size * 0.15,
            alpha = 0.95,
            spin = 4,
            bounce = false,
            dir = null // optional normalized direction bias {x,y,z}
        } = opts;

        const c0 = _tmpCol.set(color);
        const r0 = c0.r, g0 = c0.g, b0 = c0.b;
        c0.set(colorEnd);
        const r1 = c0.r, g1 = c0.g, b1 = c0.b;

        for (let i = 0; i < count; i++) {
            const ang = Math.random() * Math.PI * 2;
            const spd = speedMin + Math.random() * Math.max(0.01, speed - speedMin);
            let vx = Math.cos(ang) * spd;
            let vz = Math.sin(ang) * spd;
            let vy = up + (Math.random() - 0.35) * upSpread;
            if (dir) {
                vx = dir.x * spd + (Math.random() - 0.5) * spd * 0.55;
                vy = (dir.y ?? 0.2) * spd + up + (Math.random() - 0.5) * upSpread;
                vz = dir.z * spd + (Math.random() - 0.5) * spd * 0.55;
            }
            const scMul = 0.65 + Math.random() * 0.75;
            cloud.spawn({
                x: pos.x + (Math.random() - 0.5) * spread * 2,
                y: Math.max(0.05, (pos.y || 0) + (Math.random() - 0.5) * spread),
                z: pos.z + (Math.random() - 0.5) * spread * 2,
                vx, vy, vz,
                life: life * (0.65 + Math.random() * 0.65),
                size0: size * scMul,
                size1: sizeEnd * scMul,
                alpha,
                grav: gravity,
                drag,
                rot: Math.random() * Math.PI * 2,
                spin: (Math.random() - 0.5) * spin * 2,
                frame,
                r0, g0, b0, r1, g1, b1,
                bounce
            });
        }
    }

    /** 3D Instanced Mesh debris burst (chip, sphere, star, shard) */
    particles(pos, opts = {}) {
        const {
            count = 12,
            color = '#ffffff',
            speed = 6,
            up = 4,
            gravity = 15,
            shape = 'chip',
            life = 0.65,
            size = 0.45,
            bounce = true,
            stretch = [1, 1, 1]
        } = opts;
        const pool = this.particlePools[shape] || this.particlePools.chip;
        const colObj = new THREE.Color(color);
        for (let i = 0; i < count; i++) {
            if (pool.data.length >= INST_PARTICLE_CAP) pool.data.shift();
            const angle = Math.random() * Math.PI * 2;
            const spd = speed * (0.35 + Math.random() * 0.85);
            pool.data.push({
                x: pos.x + (Math.random() - 0.5) * 0.3,
                y: Math.max(0.12, (pos.y || 0) + Math.random() * 0.35),
                z: pos.z + (Math.random() - 0.5) * 0.3,
                vx: Math.cos(angle) * spd,
                vy: up * (0.55 + Math.random() * 0.8),
                vz: Math.sin(angle) * spd,
                rx: Math.random() * Math.PI,
                ry: Math.random() * Math.PI,
                rz: Math.random() * Math.PI,
                sx: (Math.random() - 0.5) * 14,
                sy: (Math.random() - 0.5) * 14,
                sz: (Math.random() - 0.5) * 14,
                col: colObj,
                life: life * (0.65 + Math.random() * 0.6),
                age: 0,
                grav: gravity,
                size: size * (0.55 + Math.random() * 0.85),
                bounce,
                stretchX: stretch[0],
                stretchY: stretch[1],
                stretchZ: stretch[2]
            });
        }
    }

    /** Multi-layered crayon comic starburst sprite */
    starburst(pos, opts = {}) {
        const { colors = ['#2a1f36', '#ff6d28', '#ffffff'], size = 2.0, life = 0.38 } = opts;
        const outer = colors[1] || colors[0] || '#ff6d28';
        const mid = colors[2] || colors[1] || '#ffe44a';
        const core = '#ffffff';
        const tex = this.assets.getStarburstTexture(outer, mid, core);
        const mat = new THREE.SpriteMaterial({
            map: tex,
            transparent: true,
            depthWrite: false
        });
        const sp = new THREE.Sprite(mat);
        sp.position.copy(pos);
        sp.renderOrder = 18;
        const startRot = (Math.random() - 0.5) * 0.8;
        mat.rotation = startRot;
        this.add(sp, life, (dt, t) => {
            const pop = t < 0.16 ? THREE.MathUtils.lerp(0.2, 1.32, t / 0.16) : THREE.MathUtils.lerp(1.32, 0.72, (t - 0.16) / 0.84);
            sp.scale.setScalar(size * pop);
            mat.rotation += dt * 2.2;
            mat.opacity = t < 0.65 ? 1.0 : (1 - (t - 0.65) / 0.35);
        });
        return sp;
    }

    /** Double-ring expanding shockwave with dark comic outer rim + glowing inner band */
    shockwave(pos, opts = {}) {
        const {
            color = '#ffffff',
            innerColor = '#ffffff',
            inkColor = '#2a1f36',
            radius = 3.5,
            life = 0.48,
            additive = false,
            heightRing = false
        } = opts;
        const group = new THREE.Group();
        group.position.set(pos.x, (pos.y || 0) + 0.06, pos.z);

        const inkMat = new THREE.MeshBasicMaterial({ color: inkColor, transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false });
        const inkRing = new THREE.Mesh(this.geos.ring, inkMat);
        inkRing.rotation.x = -Math.PI / 2;
        inkRing.scale.setScalar(1.07);
        group.add(inkRing);

        const mainMat = new THREE.MeshBasicMaterial({
            color,
            transparent: true,
            opacity: 0.95,
            side: THREE.DoubleSide,
            depthWrite: false,
            blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending
        });
        const mainRing = new THREE.Mesh(this.geos.ring, mainMat);
        mainRing.rotation.x = -Math.PI / 2;
        mainRing.position.y = 0.015;
        group.add(mainRing);

        const innerMat = new THREE.MeshBasicMaterial({
            color: innerColor,
            transparent: true,
            opacity: 0.95,
            side: THREE.DoubleSide,
            depthWrite: false,
            blending: THREE.AdditiveBlending
        });
        const innerRing = new THREE.Mesh(this.geos.ringThin, innerMat);
        innerRing.rotation.x = -Math.PI / 2;
        innerRing.position.y = 0.03;
        innerRing.scale.setScalar(0.84);
        group.add(innerRing);

        let wallMat = null;
        if (heightRing) {
            wallMat = new THREE.MeshBasicMaterial({
                color,
                transparent: true,
                opacity: 0.55,
                side: THREE.DoubleSide,
                depthWrite: false,
                blending: THREE.AdditiveBlending
            });
            const wall = new THREE.Mesh(this.geos.cylOpen, wallMat);
            wall.position.y = 0.45;
            wall.scale.set(0.95, 0.9, 0.95);
            group.add(wall);
        }

        this.add(group, life, (dt, t) => {
            const ease = 1 - Math.pow(1 - t, 2.4);
            const r = Math.max(0.15, radius * ease);
            group.scale.set(r, 1, r);
            const fade = 1 - Math.pow(t, 1.4);
            inkMat.opacity = 0.7 * fade;
            mainMat.opacity = 0.95 * fade;
            innerMat.opacity = 0.95 * fade;
            if (wallMat) wallMat.opacity = 0.55 * fade;
        });
        return group;
    }

    /** Multi-branch jagged lightning bolt with bright white core + colored glow sheath + fork branches */
    bolt(from, to, opts = {}) {
        const {
            color = '#ffe93b',
            glowColor = '#29b6ff',
            width = 0.28,
            segments = 8,
            jitter = 0.7,
            branches = 2,
            life = 0.24
        } = opts;
        const group = new THREE.Group();
        const makePts = (a, b, segs, jit) => {
            const pts = [];
            for (let i = 0; i <= segs; i++) {
                const f = i / segs;
                const p = new THREE.Vector3().lerpVectors(a, b, f);
                if (i > 0 && i < segs) {
                    const taper = Math.sin(f * Math.PI);
                    p.x += (Math.random() - 0.5) * jit * 2 * taper;
                    p.y += (Math.random() - 0.5) * jit * 1.1 * taper;
                    p.z += (Math.random() - 0.5) * jit * 2 * taper;
                }
                pts.push(p);
            }
            return pts;
        };

        const mainPts = makePts(from, to, segments, jitter);
        const mainCurve = new THREE.CatmullRomCurve3(mainPts);
        const coreMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 1.0, depthWrite: false });
        const glowMat = new THREE.MeshBasicMaterial({
            color,
            transparent: true,
            opacity: 0.78,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });
        const outerMat = new THREE.MeshBasicMaterial({
            color: glowColor,
            transparent: true,
            opacity: 0.45,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });

        group.add(new THREE.Mesh(new THREE.TubeGeometry(mainCurve, segments * 2, width * 0.38, 5, false), coreMat));
        group.add(new THREE.Mesh(new THREE.TubeGeometry(mainCurve, segments * 2, width * 0.85, 6, false), glowMat));
        group.add(new THREE.Mesh(new THREE.TubeGeometry(mainCurve, segments * 2, width * 1.45, 6, false), outerMat));

        // Recursive fork branches sprouting off midpoints
        for (let b = 0; b < branches; b++) {
            const idx = 1 + Math.floor(Math.random() * Math.max(1, mainPts.length - 2));
            const start = mainPts[idx];
            const dir = new THREE.Vector3().subVectors(to, from);
            const len = dir.length() * (0.28 + Math.random() * 0.25);
            const end = start.clone().add(new THREE.Vector3(
                (Math.random() - 0.5) * len * 1.4,
                -Math.abs(Math.random() * len * 0.7),
                (Math.random() - 0.5) * len * 1.4
            ));
            if (end.y < 0.05) end.y = 0.05;
            const bPts = makePts(start, end, 4, jitter * 0.65);
            const bCurve = new THREE.CatmullRomCurve3(bPts);
            group.add(new THREE.Mesh(new THREE.TubeGeometry(bCurve, 6, width * 0.24, 4, false), coreMat));
            group.add(new THREE.Mesh(new THREE.TubeGeometry(bCurve, 6, width * 0.56, 5, false), glowMat));
        }

        this.add(group, life, (dt, t) => {
            const flicker = t < 0.35 ? (0.75 + Math.random() * 0.25) : (1 - (t - 0.35) / 0.65);
            coreMat.opacity = flicker;
            glowMat.opacity = 0.8 * flicker;
            outerMat.opacity = 0.45 * flicker;
        });
        return group;
    }

    /** Bold crayon comic action word sprite with crisp double outline */
    comicWord(text, pos, color = '#ffe44a', outline = '#2a1f36', scale = 1.0) {
        if (!text) return;
        const key = `W|${text}|${color}|${outline}`;
        if (!this.texCache.has(key)) {
            const canvas = document.createElement('canvas');
            canvas.width = 512;
            canvas.height = 256;
            const ctx = canvas.getContext('2d');
            ctx.font = '900 96px "Fredoka", "Noto Sans SC", "Microsoft YaHei", sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.lineJoin = 'round';
            // Drop shadow
            ctx.fillStyle = 'rgba(26,18,38,0.55)';
            ctx.fillText(text, 264, 138);
            // Outer thick comic ink outline
            ctx.strokeStyle = outline;
            ctx.lineWidth = 22;
            ctx.strokeText(text, 256, 128);
            // Crisp white sticker rim
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 10;
            ctx.strokeText(text, 256, 128);
            // Vibrant gradient fill
            const grad = ctx.createLinearGradient(0, 74, 0, 178);
            grad.addColorStop(0, '#ffffff');
            grad.addColorStop(0.28, color);
            grad.addColorStop(1, color);
            ctx.fillStyle = grad;
            ctx.fillText(text, 256, 128);
            const tex = new THREE.CanvasTexture(canvas);
            tex.colorSpace = THREE.SRGBColorSpace;
            this.texCache.set(key, tex);
        }
        const mat = new THREE.SpriteMaterial({ map: this.texCache.get(key), transparent: true, depthWrite: false });
        const sprite = new THREE.Sprite(mat);
        sprite.position.copy(pos);
        sprite.renderOrder = 22;
        mat.rotation = (Math.random() - 0.5) * 0.28;
        this.add(sprite, 0.85, (dt, t) => {
            const pop = t < 0.16 ? THREE.MathUtils.lerp(0.25, 1.38, t / 0.16)
                : (t < 0.35 ? THREE.MathUtils.lerp(1.38, 1.05, (t - 0.16) / 0.19) : 1.05);
            sprite.scale.set(3.8 * scale * pop, 1.9 * scale * pop, 1);
            sprite.position.y += dt * (t < 0.35 ? 1.9 : 0.75);
            mat.opacity = t < 0.68 ? 1.0 : Math.max(0, 1 - (t - 0.68) / 0.32);
        });
        return sprite;
    }

    damageNumber(n, pos, opts = false, legacyColor = '#fffdf5') {
        const cfg = typeof opts === 'object' && opts !== null
            ? opts
            : { crit: !!opts, isSkill: false, isHeal: false, color: legacyColor };
        const crit = !!cfg.crit;
        const isSkill = !!cfg.isSkill;
        const isHeal = !!cfg.isHeal;
        const val = Math.max(1, Math.round(Number(n) || 0));

        // N1: Distinct readable styles — normal white/yellow, skill orange, crit big red "暴击!", heal green "+N"
        const label = isHeal ? `+${val}` : (crit ? `暴击! ${val}` : `${val}`);
        const fillTop = isHeal ? '#e8ffec' : (crit ? '#ff9b80' : (isSkill ? '#ffe47a' : '#ffffff'));
        const fillBot = isHeal ? '#22d958' : (crit ? '#ff1f24' : (isSkill ? '#ff7214' : (cfg.color || '#ffe852')));
        const rimCol  = isHeal ? '#ffffff' : (crit ? '#ffe44a' : '#ffffff');
        const outline = isHeal ? '#0e331c' : (crit ? '#26060b' : (isSkill ? '#2d1106' : '#1f142b'));
        const scale   = isHeal ? 1.18 : (crit ? 1.48 : (isSkill ? 1.24 : 1.06));

        const key = `DMGN|${label}|${fillBot}|${outline}`;
        if (this.texCache.size > 260) {
            for (const k of this.texCache.keys()) {
                if (k.startsWith('DMGN|') || k.startsWith('DMG|')) {
                    this.texCache.get(k)?.dispose();
                    this.texCache.delete(k);
                    if (this.texCache.size <= 180) break;
                }
            }
        }
        if (!this.texCache.has(key)) {
            const canvas = document.createElement('canvas');
            canvas.width = 640;
            canvas.height = 220;
            const ctx = canvas.getContext('2d');
            const fontSize = crit ? 104 : (isSkill || isHeal ? 112 : 114);
            ctx.font = `900 ${fontSize}px "Fredoka", "Noto Sans SC", "Microsoft YaHei", "Comic Sans MS", sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.lineJoin = 'round';
            const cx = 320, cy = 112;
            // Deep comic drop shadow
            ctx.fillStyle = 'rgba(20, 12, 30, 0.80)';
            ctx.fillText(label, cx + 8, cy + 12);
            // Thick dark crayon outer outline
            ctx.strokeStyle = outline;
            ctx.lineWidth = 30;
            ctx.strokeText(label, cx, cy);
            // Crisp sticker inner rim (gold on crit, white on others)
            ctx.strokeStyle = rimCol;
            ctx.lineWidth = crit ? 13 : 10;
            ctx.strokeText(label, cx, cy);
            // Bold crayon gradient fill
            const grad = ctx.createLinearGradient(0, cy - 58, 0, cy + 58);
            grad.addColorStop(0, fillTop);
            grad.addColorStop(0.42, fillBot);
            grad.addColorStop(1, fillBot);
            ctx.fillStyle = grad;
            ctx.fillText(label, cx, cy);

            const tex = new THREE.CanvasTexture(canvas);
            tex.colorSpace = THREE.SRGBColorSpace;
            this.texCache.set(key, tex);
        }

        const mat = new THREE.SpriteMaterial({
            map: this.texCache.get(key),
            transparent: true,
            depthWrite: false,
            depthTest: false
        });
        const sprite = new THREE.Sprite(mat);

        // N1: Float cleanly ABOVE the pet's HP bar / name tag (world y >= 3.22)
        // and stagger each new number horizontally + stack older nearby numbers cleanly so ZERO overlap occurs!
        const spawnPos = pos.clone();
        spawnPos.y = Math.max(spawnPos.y, 3.22);

        // Prune expired entries
        this.activeDmgNums = this.activeDmgNums.filter(e => e.alive);

        // Wide alternating horizontal stagger lanes so rapid multi-hits form a crisp readable staircase
        const lanes = [-1.75, 1.75, -0.55, 0.72, -2.15, 2.15];
        const laneIdx = this.dmgLaneCounter++;
        const laneX = lanes[laneIdx % lanes.length];
        const jitterX = (Math.random() - 0.5) * 0.22;
        spawnPos.x += laneX + jitterX;

        const baseW = 3.55 * scale;
        const baseH = 1.22 * scale;
        const halfW = (crit ? 1.85 : 1.15);
        const halfH = (crit ? 0.68 : 0.52);

        sprite.position.copy(spawnPos);
        sprite.renderOrder = 1050 + (this.dmgLaneCounter % 40);
        mat.rotation = (Math.random() - 0.5) * (crit ? 0.06 : 0.05);

        const entry = {
            sprite, baseX: pos.x, baseZ: pos.z, crit,
            halfW, halfH, laneSign: laneX >= 0 ? 1 : -1, alive: true
        };

        // Screen-space / world-space non-overlap resolver: push older overlapping numbers cleanly UP (or outward near top edge)
        const separateFromOlder = () => {
            const nearby = this.activeDmgNums.filter(e =>
                e.alive && Math.abs(e.baseX - pos.x) < 3.0 && Math.abs(e.baseZ - pos.z) < 3.0
            );
            // Sort bottom-to-top so pushing propagates cleanly up the stack
            nearby.sort((a, b) => a.sprite.position.y - b.sprite.position.y);
            const all = [entry, ...nearby];
            for (let pass = 0; pass < 3; pass++) {
                for (let i = 0; i < all.length; i++) {
                    for (let j = i + 1; j < all.length; j++) {
                        const a = all[i], b = all[j]; // b is older -> move b!
                        const dx = b.sprite.position.x - a.sprite.position.x;
                        const dy = b.sprite.position.y - a.sprite.position.y;
                        const minX = (a.halfW + b.halfW) * 0.88;
                        const minY = (a.halfH + b.halfH) * 0.96;
                        if (Math.abs(dx) < minX && Math.abs(dy) < minY) {
                            // Check if b still has vertical room on screen
                            const projB = this.camera ? b.sprite.position.clone().project(this.camera) : { y: 0 };
                            if (projB.y < 0.78) {
                                b.sprite.position.y = Math.max(b.sprite.position.y, a.sprite.position.y + minY + 0.06);
                            } else {
                                const pushDir = dx === 0 ? b.laneSign : Math.sign(dx);
                                b.sprite.position.x = a.sprite.position.x + pushDir * (minX + 0.12);
                            }
                        }
                    }
                }
            }
        };
        separateFromOlder();
        this.activeDmgNums.push(entry);

        const driftX = (laneX >= 0 ? 1 : -1) * (0.22 + Math.random() * 0.14);
        const dur = crit ? 0.96 : 0.90;
        this.add(sprite, dur, (dt, t) => {
            const pop = t < 0.12 ? THREE.MathUtils.lerp(0.35, 1.24, t / 0.12)
                : (t < 0.26 ? THREE.MathUtils.lerp(1.24, 1.0, (t - 0.12) / 0.14) : 1.0);
            sprite.scale.set(baseW * pop, baseH * pop, 1);
            sprite.position.x += driftX * dt;
            // Gentle upward float, slowing cleanly near top of frame so numbers never clip or collide at ceiling
            const proj = this.camera ? sprite.position.clone().project(this.camera) : { y: 0 };
            const topBrake = proj.y > 0.78 ? Math.max(0.05, 1 - (proj.y - 0.78) / 0.14) : 1.0;
            sprite.position.y += dt * (t < 0.35 ? 1.10 : (t < 0.72 ? 0.52 : 0.20)) * topBrake;
            mat.opacity = t < 0.64 ? 1.0 : Math.max(0, 1 - (t - 0.64) / 0.36);
        }, () => {
            entry.alive = false;
        });
        return sprite;
    }

    /** M3: Pickup burst + readable floating badge */
    playPickup(ev) {
        if (!ev) return;
        const pos = new THREE.Vector3(ev.x ?? 0, 1.15, ev.z ?? 0);
        const ground = new THREE.Vector3(ev.x ?? 0, 0.05, ev.z ?? 0);
        if (ev.kind === 'heal') {
            this.shockwave(ground, { color: '#4ef072', innerColor: '#ffffff', radius: 2.3, life: 0.48 });
            this.glow(pos, { color: '#68ff8a', size: 3.4, life: 0.38 });
            this.emitAdd(pos, { count: 22, frame: 3, color: '#68ff8a', colorEnd: '#ffe868', speed: 5.5, up: 5.5, gravity: 4, size: 0.48, life: 0.65 });
            this.damageNumber(ev.amount || 400, new THREE.Vector3(ev.x ?? 0, 3.35, ev.z ?? 0), { isHeal: true });
        } else if (ev.kind === 'speed') {
            this.shockwave(ground, { color: '#ffd93d', innerColor: '#ffffff', radius: 2.3, life: 0.44 });
            this.glow(pos, { color: '#ffe852', size: 3.4, life: 0.34 });
            this.emitAdd(pos, { count: 22, frame: 2, color: '#fff368', colorEnd: '#ff8a1f', speed: 8.0, up: 4.5, gravity: 5, size: 0.44, life: 0.55 });
            this.comicWord('疾速 SPEED!', pos.clone().add(new THREE.Vector3(0, 0.9, 0)), '#ffe44a', '#4a2606', 0.95);
        } else if (ev.kind === 'shield') {
            this.shockwave(ground, { color: '#38c8ff', innerColor: '#ffffff', radius: 2.4, life: 0.46 });
            this.glow(pos, { color: '#78e6ff', size: 3.5, life: 0.36 });
            this.emitAdd(pos, { count: 22, frame: 4, color: '#88ecff', colorEnd: '#389cff', speed: 6.0, up: 4.5, gravity: 3, size: 0.48, life: 0.62 });
            this.comicWord(`护盾 +${ev.amount || 350}`, pos.clone().add(new THREE.Vector3(0, 0.9, 0)), '#72e4ff', '#103454', 0.92);
        }
    }

    /** M4: Body Clash continuous sparks + winner shove burst */
    playClashSpark(pos, intensity = 1.0) {
        const p = pos.clone().setY(1.05);
        this.emitAdd(p, { count: Math.round(10 * intensity), frame: 2, color: '#fff899', colorEnd: '#ff6d28', speed: 9.0, up: 5.0, gravity: 9, size: 0.42, life: 0.32 });
        this.glow(p, { color: '#ffe44a', size: 2.2 * intensity, life: 0.16 });
    }

    playClashShove(pos, isMeWin = true) {
        const p = pos.clone().setY(1.05);
        const ground = pos.clone().setY(0.05);
        this.starburst(p, { colors: ['#2a1f36', isMeWin ? '#ffe44a' : '#ff546e', '#ffffff'], size: 3.0, life: 0.44 });
        this.shockwave(ground, { color: isMeWin ? '#ffe44a' : '#ff546e', innerColor: '#ffffff', radius: 3.4, life: 0.48, additive: true });
        this.emitAdd(p, { count: 28, frame: 2, color: '#ffffff', colorEnd: isMeWin ? '#ff9d1f' : '#ff4468', speed: 12, up: 5.5, gravity: 8, size: 0.52, life: 0.52 });
        this.comicWord('推飞! SHOVE!!', p.clone().add(new THREE.Vector3(0, 1.15, 0)), '#ffe44a', '#5a1208', 1.18);
        this.shake(1.45, 0.16);
    }

    telegraph(x, z, r, dur, color = '#ff5a1f') {
        const group = new THREE.Group();
        group.position.set(x, 0.03, z);

        const outerMat = new THREE.MeshBasicMaterial({ color: '#2a1f36', transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false });
        const outer = new THREE.Mesh(this.geos.ringThin, outerMat);
        outer.rotation.x = -Math.PI / 2;
        outer.scale.setScalar(r * 1.03);
        group.add(outer);

        const ringMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false });
        const ring = new THREE.Mesh(this.geos.ringThin, ringMat);
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.01;
        ring.scale.setScalar(r);
        group.add(ring);

        const discMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false });
        const disc = new THREE.Mesh(this.geos.circle, discMat);
        disc.rotation.x = -Math.PI / 2;
        disc.scale.setScalar(r);
        group.add(disc);

        const progMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
        const prog = new THREE.Mesh(this.geos.circle, progMat);
        prog.rotation.x = -Math.PI / 2;
        prog.position.y = 0.015;
        prog.scale.setScalar(0.05);
        group.add(prog);

        this.add(group, Math.max(0.1, dur), (dt, t) => {
            prog.scale.setScalar(Math.max(0.05, r * t));
            ringMat.opacity = 0.75 + Math.sin(t * 24) * 0.2;
        });
        return group;
    }

    projectile(opts = {}) {
        const { from, to, dir = 0, speed = 12, maxDist = 10, mesh, spin = 0, update, onArrive } = opts;
        if (!mesh) return;
        mesh.position.copy(from);
        let distTraveled = 0;
        let arrived = false;
        const angle = to ? Math.atan2(to.x - from.x, to.z - from.z) : dir;
        mesh.rotation.y = angle;
        const life = Math.max(0.08, maxDist / Math.max(0.1, speed));
        this.add(mesh, life, (dt, t, age) => {
            const step = speed * dt;
            distTraveled += step;
            mesh.position.x += Math.sin(angle) * step;
            mesh.position.z += Math.cos(angle) * step;
            if (spin) mesh.rotation.z += spin * dt;
            if (update) update(dt, t, age, mesh);
            if (!arrived && (distTraveled >= maxDist || t >= 0.96 || (to && mesh.position.distanceTo(to) < 0.6))) {
                arrived = true;
                if (onArrive) onArrive(mesh.position.clone());
            }
        }, () => {
            if (!arrived && onArrive) {
                arrived = true;
                onArrive(mesh.position.clone());
            }
        });
    }

    followHero(slot) {
        const pos = this.getHeroPos(slot);
        return pos ? pos.clone() : new THREE.Vector3();
    }

    shake(px, dur) {
        const capped = Math.min(Math.max(0, px), MAX_SHAKE_PX);
        if (capped >= this.shakeVal || this.shakeDur <= 0) {
            this.shakeVal = capped;
            this.shakeDur = Math.max(this.shakeDur, dur);
            this.shakeMaxDur = Math.max(0.05, this.shakeDur);
        }
    }

    getShakeOffset() {
        if (this.shakeDur <= 0 || this.shakeVal <= 0) return { x: 0, y: 0 };
        const decay = Math.min(1, this.shakeDur / this.shakeMaxDur);
        const mag = Math.min(this.shakeVal * decay, MAX_SHAKE_PX);
        return {
            x: Math.max(-MAX_SHAKE_PX, Math.min(MAX_SHAKE_PX, (Math.random() * 2 - 1) * mag)),
            y: Math.max(-MAX_SHAKE_PX, Math.min(MAX_SHAKE_PX, (Math.random() * 2 - 1) * mag))
        };
    }

    flash(color, alpha, decay = 2.6) {
        this.flashCol.set(color);
        this.flashVal = Math.min(0.45, Math.max(this.flashVal, alpha));
        this.flashDecay = decay;
    }

    getFlash() {
        return { color: this.flashCol, alpha: Math.max(0, this.flashVal) };
    }

    // --- Skill Dispatch ---

    playCast(ev, casterPos, targetPos, heroKey) {
        const colors = this.heroColors[heroKey] || { main: '#ff6d28', mid: '#ffe44a', core: '#ffffff', outline: '#2a1f36', wordOl: '#2a1f36' };
        const words = this.heroWords[heroKey] || ['POW!'];
        const cPos = casterPos ? casterPos.clone() : new THREE.Vector3(ev.x || 0, 0, ev.z || 0);
        const tPos = targetPos ? targetPos.clone() : new THREE.Vector3(ev.tx ?? cPos.x, 0, ev.tz ?? (cPos.z + 4));
        const ry = Number.isFinite(ev.ry) ? ev.ry : Math.atan2(tPos.x - cPos.x, tPos.z - cPos.z);
        const ctx = {
            ev,
            slot: ev.slot ?? 0,
            ry,
            casterPos: cPos,
            targetPos: tPos,
            colors,
            seed: Number.isFinite(ev.seed) ? ev.seed : Math.floor(Math.random() * 10000),
            words,
            casterLive: () => {
                const p = this.getHeroPos(ev.slot ?? 0);
                return p ? p.clone() : cPos.clone();
            },
            oppLive: () => {
                const p = this.getHeroPos(1 - (ev.slot ?? 0));
                return p ? p.clone() : tPos.clone();
            },
            casterGroup: () => this.getHeroGroup(ev.slot ?? 0)
        };

        try {
            const mod = HERO_FX[heroKey];
            if (mod && typeof mod[ev.skill] === 'function') {
                mod[ev.skill](this, ctx);
            } else {
                this.starburst(cPos.clone().add(new THREE.Vector3(0, 1, 0)), { colors: [colors.outline, colors.main, '#ffffff'], size: 2.0 });
            }
        } catch (err) {
            console.error(`FX playCast error (${heroKey}.${ev.skill}):`, err);
        }
    }

    onTele(ev) {
        if (!ev) return;
        const heroKey = this.getHeroKey(ev.slot);
        const col = this.heroColors[heroKey]?.main || '#ff6d28';
        this.telegraph(ev.x, ev.z, ev.r || 1.4, ev.dur || 0.5, col);
        HERO_FX[heroKey]?.onTele?.(this, ev);
    }

    onStrike(ev) {
        if (!ev) return;
        const heroKey = (ev.id || '').split('_')[0];
        HERO_FX[heroKey]?.onStrike?.(this, ev);
    }

    // --- Element-Unique Hit Feedback & Automatic Death/KO FX ---

    playHit(ev, heroKey) {
        const hKey = heroKey || (ev.id ? ev.id.split('_')[0] : 'chili');
        const elem = ELEMENT_BY_HERO[hKey] || 'fire';
        const colors = this.heroColors[hKey] || { main: '#ff6d28', mid: '#ffe44a', core: '#ffffff', outline: '#2a1f36', wordOl: '#2a1f36' };
        const words = this.heroWords[hKey] || ['HIT!'];
        const pos = new THREE.Vector3(ev.x ?? 0, 1.05, ev.z ?? 0);
        const ground = new THREE.Vector3(ev.x ?? 0, 0.04, ev.z ?? 0);
        const crit = !!ev.crit;
        const mul = crit ? 1.45 : 1.0;

        // M1: Crisp pure-white hit flash on the struck pet
        if (ev.target !== undefined) {
            const flashDur = crit ? 0.17 : 0.12;
            this.targetFlashes.set(ev.target, {
                left: flashDur,
                max: flashDur,
                color: new THREE.Color('#ffffff')
            });
        }

        // M1: Universal crisp white-gold impact sparks for tactile punch on every hit
        this.emitAdd(pos, {
            count: crit ? 18 : 11,
            frame: 2,
            color: '#ffffff',
            colorEnd: crit ? '#ffcf24' : (colors.main || '#ffe44a'),
            speed: crit ? 11.5 : 8.5,
            up: 4.2,
            gravity: 10,
            size: crit ? 0.46 : 0.34,
            life: 0.34
        });

        // Element-unique hit bursts
        if (elem === 'fire') {
            this.starburst(pos, { colors: ['#2a1f36', '#ff3b14', '#ffe44a'], size: 2.0 * mul, life: 0.34 });
            this.glow(pos, { color: '#ff8a24', size: 3.2 * mul, life: 0.28 });
            this.emitAdd(pos, { count: Math.round(18 * mul), frame: 1, color: '#ff5214', colorEnd: '#ffe94a', speed: 6.5, up: 3.5, gravity: -2, size: 0.55 * mul, life: 0.45 });
            this.emitAdd(pos, { count: Math.round(14 * mul), frame: 2, color: '#ffe44a', colorEnd: '#ff3b14', speed: 9, up: 4, gravity: 8, size: 0.38, life: 0.48 });
            this.decal(ground, { kind: 'scorch', radius: 1.1 * mul, life: 1.6, opacity: 0.55 });
            this.lightPulse(pos, '#ff6a1a', 5 * mul, 9, 0.25);
        } else if (elem === 'lightning') {
            this.starburst(pos, { colors: ['#121e42', '#29b6ff', '#fff454'], size: 2.1 * mul, life: 0.30 });
            this.glow(pos, { color: '#fff899', size: 3.6 * mul, life: 0.22 });
            for (let i = 0; i < (crit ? 3 : 2); i++) {
                const a = Math.random() * Math.PI * 2;
                const to = pos.clone().add(new THREE.Vector3(Math.cos(a) * 1.6, (Math.random() - 0.3) * 1.4, Math.sin(a) * 1.6));
                this.bolt(pos, to, { color: '#ffe93b', glowColor: '#29b6ff', width: 0.14, segments: 4, jitter: 0.35, branches: 1, life: 0.18 });
            }
            this.emitAdd(pos, { count: Math.round(22 * mul), frame: 2, color: '#ffffff', colorEnd: '#29b6ff', speed: 10, up: 3, gravity: 4, size: 0.46, life: 0.36 });
            this.lightPulse(pos, '#fff066', 7 * mul, 11, 0.2);
        } else if (elem === 'frost') {
            this.starburst(pos, { colors: ['#102458', '#3c7cf5', '#b8f4ff'], size: 2.0 * mul, life: 0.36 });
            this.glow(pos, { color: '#7ee8ff', size: 3.0 * mul, life: 0.3 });
            this.emitAdd(pos, { count: Math.round(16 * mul), frame: 3, color: '#ffffff', colorEnd: '#68d4ff', speed: 6, up: 3, gravity: 3, size: 0.52 * mul, life: 0.55 });
            this.emitAlpha(pos, { count: Math.round(12 * mul), frame: 2, color: '#9eeeff', colorEnd: '#3c7cf5', speed: 7, up: 4, gravity: 11, size: 0.42, life: 0.5, bounce: true });
            this.particles(pos, { count: Math.round(10 * mul), color: '#9ceeff', speed: 6.5, shape: 'shard', size: 0.45, life: 0.5 });
            this.lightPulse(pos, '#7ee8ff', 4.5 * mul, 9, 0.25);
        } else if (elem === 'water') {
            this.starburst(pos, { colors: ['#0e3564', '#1e90ff', '#dffbff'], size: 2.0 * mul, life: 0.36 });
            this.shockwave(ground, { color: '#38c0ff', innerColor: '#ffffff', radius: 1.8 * mul, life: 0.38 });
            this.emitAlpha(pos, { count: Math.round(20 * mul), frame: 1, color: '#38bfff', colorEnd: '#e6fbff', speed: 7, up: 5.5, gravity: 14, size: 0.45 * mul, life: 0.52, bounce: true });
            this.emitAlpha(pos, { count: Math.round(8 * mul), frame: 4, color: '#a8ecff', colorEnd: '#ffffff', speed: 3.5, up: 3.8, gravity: -1.5, size: 0.48, life: 0.7 });
            this.decal(ground, { kind: 'puddle', radius: 1.3 * mul, life: 2.0, opacity: 0.55 });
        } else if (elem === 'rock') {
            this.starburst(pos, { colors: ['#2a1f36', '#c9925a', '#f5e0c0'], size: 2.1 * mul, life: 0.36 });
            this.particles(pos, { count: Math.round(14 * mul), color: '#8c6d56', speed: 7.5, up: 5, shape: 'chip', size: 0.55 * mul, life: 0.65 });
            this.emitAlpha(pos, { count: Math.round(14 * mul), frame: 0, color: '#d9bc96', colorEnd: '#8c725e', speed: 4.5, up: 2.4, gravity: 1.5, size: 0.85 * mul, sizeEnd: 1.5 * mul, life: 0.65, alpha: 0.72 });
            this.emitAdd(pos, { count: Math.round(10 * mul), frame: 4, color: '#c480ff', colorEnd: '#ff9640', speed: 6, up: 3.5, gravity: 6, size: 0.4, life: 0.45 });
            this.shockwave(ground, { color: '#c9925a', innerColor: '#c480ff', radius: 2.0 * mul, life: 0.4 });
        } else {
            // Slash / Sword Qi
            this.starburst(pos, { colors: ['#1a2248', '#4bf2ff', '#ffe24a'], size: 2.1 * mul, life: 0.30 });
            this.glow(pos, { color: '#78f6ff', size: 3.2 * mul, life: 0.24 });
            // Crisp crossed X-slash planes
            for (let i = 0; i < 2; i++) {
                const smat = new THREE.MeshBasicMaterial({ color: i === 0 ? '#ffffff' : '#5cf2ff', transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
                const sl = new THREE.Mesh(this.geos.plane, smat);
                sl.position.copy(pos);
                sl.rotation.set((Math.random() - 0.5) * 0.4, Math.random() * Math.PI, (i === 0 ? 1 : -1) * Math.PI * 0.26);
                sl.scale.set(0.18 * mul, 2.5 * mul, 1);
                this.add(sl, 0.24, (dt, t) => {
                    sl.scale.set((0.28 + t * 0.6) * mul, (2.5 + t * 1.4) * mul, 1);
                    smat.opacity = 1 - t;
                });
            }
            this.emitAdd(pos, { count: Math.round(20 * mul), frame: 7, color: '#5cf2ff', colorEnd: '#ffe24a', speed: 10, up: 3, gravity: 5, size: 0.55 * mul, life: 0.36 });
            this.lightPulse(pos, '#5cf2ff', 5.5 * mul, 9, 0.22);
        }

        if (crit) {
            this.shockwave(ground, { color: '#ffe44a', innerColor: '#ffffff', radius: 2.8, life: 0.42, additive: true });
            this.shake(1.3, 0.12);
        } else {
            this.shake(0.65, 0.07);
        }

        const isKO = ev.hp !== undefined && ev.hp <= 0;
        const isSkill = !!(ev.id && !ev.id.endsWith('_atk')) || (ev.dmg !== undefined && ev.dmg >= 65);
        if (!isKO) {
            // Keep sky above HP bar 100% uncluttered for damage numbers; place comic words cleanly to the side on heavy crits only
            if (crit) {
                const idx = Math.abs((ev.seed ?? Math.floor(Math.random() * 999)) | 0) % words.length;
                const side = (Math.random() < 0.5 ? -1 : 1) * 1.75;
                this.comicWord(words[idx], new THREE.Vector3((ev.x ?? 0) + side, 1.35, ev.z ?? 0), '#ffe44a', colors.wordOl || '#2a1f36', 0.72);
            }
            if (ev.dmg !== undefined) {
                this.damageNumber(ev.dmg, new THREE.Vector3(ev.x ?? 0, 3.30, ev.z ?? 0), { crit, isSkill });
            }
        } else {
            if (ev.dmg !== undefined) {
                this.damageNumber(ev.dmg, new THREE.Vector3(ev.x ?? 0, 3.40, ev.z ?? 0), { crit: true, isSkill: true });
            }
            // Automatic dramatic Death / KO FX when killing blow lands (cleanly replaces hit word!)
            this.playDeath(ground, hKey);
        }
    }

    /** Spectacular element-themed KO / Death finisher explosion */
    playDeath(pos, heroKey = 'chili') {
        const elem = ELEMENT_BY_HERO[heroKey] || 'fire';
        const p = pos.clone();
        const mid = p.clone().add(new THREE.Vector3(0, 1.1, 0));
        this.shake(MAX_SHAKE_PX, 0.45);

        const palettes = {
            fire:      { main: '#ff3b14', hi: '#ffe44a', flash: '#ff8a24', decal: 'lava', word: 'BURN OUT!' },
            lightning: { main: '#29b6ff', hi: '#fff454', flash: '#e8f7ff', decal: 'ozone', word: 'OVERLOAD!' },
            frost:     { main: '#3c7cf5', hi: '#b8f7ff', flash: '#9eeeff', decal: 'frost', word: 'SHATTER!' },
            water:     { main: '#1e90ff', hi: '#d6faff', flash: '#7ae3ff', decal: 'whirlpool', word: 'WIPEOUT!' },
            rock:      { main: '#9c785c', hi: '#c87cff', flash: '#ffaa52', decal: 'crater', word: 'CRUSHED!' },
            slash:     { main: '#4bf2ff', hi: '#ffe24a', flash: '#ffffff', decal: 'swordSeal', word: 'SEVERED!' }
        };
        const pal = palettes[elem] || palettes.fire;

        this.flash(pal.flash, 0.38, 1.8);
        this.lightPulse(mid, pal.hi, 12, 18, 0.75);
        this.glow(mid, { color: pal.hi, size: 7.5, life: 0.55 });
        this.starburst(mid, { colors: ['#2a1f36', pal.main, pal.hi], size: 4.5, life: 0.62 });
        this.shockwave(p, { color: pal.main, innerColor: pal.hi, radius: 6.5, life: 0.72, heightRing: true });
        this.shockwave(p, { color: pal.hi, innerColor: '#ffffff', radius: 4.8, life: 0.55, additive: true });
        this.decal(p, { kind: pal.decal, radius: 3.4, life: 4.5, opacity: 0.9 });

        // Ascending KO beam column
        const beamMat = this.assets.makeVortexMaterial({ colorA: pal.main, colorB: pal.hi, speed: 6, twist: 8, additive: true, opacity: 0.9 });
        const beam = new THREE.Mesh(this.geos.cylOpen, beamMat);
        beam.position.set(p.x, 3.6, p.z);
        beam.scale.set(1.4, 7.2, 1.4);
        this.add(beam, 0.8, (dt, t) => {
            beamMat.uniforms.uTime.value += dt;
            const sc = t < 0.2 ? THREE.MathUtils.lerp(0.3, 1.8, t / 0.2) : THREE.MathUtils.lerp(1.8, 0.15, (t - 0.2) / 0.8);
            beam.scale.set(sc, 7.2, sc);
            beamMat.uniforms.uAlpha.value = 0.9 * (1 - t);
        });

        // Element-specific massive particle supernova
        this.emitAdd(mid, { count: 70, frame: elem === 'frost' ? 3 : (elem === 'slash' ? 7 : (elem === 'fire' ? 1 : 2)), color: pal.hi, colorEnd: pal.main, speed: 12, up: 7, gravity: elem === 'fire' ? -3 : 6, size: 0.85, life: 1.1 });
        this.emitAlpha(mid, { count: 45, frame: elem === 'water' ? 1 : (elem === 'rock' ? 3 : (elem === 'frost' ? 2 : 0)), color: pal.main, colorEnd: pal.hi, speed: 9.5, up: 6.5, gravity: 11, size: 0.75, life: 1.2, bounce: true });
        this.particles(mid, { count: 32, color: pal.main, speed: 11, up: 8, shape: elem === 'frost' ? 'shard' : (elem === 'rock' ? 'chip' : 'star'), size: 0.7, life: 1.1 });

        if (elem === 'lightning') {
            for (let i = 0; i < 6; i++) {
                const a = (i / 6) * Math.PI * 2;
                this.bolt(new THREE.Vector3(p.x + Math.cos(a) * 1.5, 10, p.z + Math.sin(a) * 1.5), p.clone().add(new THREE.Vector3(Math.cos(a) * 2.5, 0.1, Math.sin(a) * 2.5)), { color: '#ffe93b', glowColor: '#29b6ff', width: 0.26, branches: 2, life: 0.35 });
            }
        } else if (elem === 'slash') {
            for (let i = 0; i < 4; i++) {
                const smat = this.assets.makeSlashMaterial({ color: '#4bf2ff', accent: '#ffe24a' });
                const sl = new THREE.Mesh(this.geos.crescent, smat);
                sl.position.copy(mid);
                sl.rotation.set((i - 1.5) * 0.55, i * 0.9, (i % 2 ? 0.6 : -0.6));
                sl.scale.setScalar(3.4);
                this.add(sl, 0.55, (dt, t) => {
                    smat.uniforms.uProg.value = t * 1.3;
                    smat.uniforms.uAlpha.value = 1 - t;
                    sl.rotation.y += dt * 4;
                });
            }
        }

        this.comicWord('K.O.!', mid.clone().add(new THREE.Vector3(0, 2.2, 0)), '#ffe44a', '#2a1f36', 1.75);
        this.delay(0.18, () => {
            this.comicWord(pal.word, mid.clone().add(new THREE.Vector3(0, 1.0, 0)), pal.hi, '#2a1f36', 1.1);
        });
    }

    // --- Upgraded Status Visuals ---

    setStatusFx(slot, status, group) {
        if (!group) return;
        let root = group.getObjectByName('status_fx');
        if (!root) {
            root = new THREE.Group();
            root.name = 'status_fx';
            group.add(root);
        }

        const toggle = (name, active, create) => {
            let mesh = root.getObjectByName(name);
            if (active && !mesh) {
                mesh = create();
                mesh.name = name;
                root.add(mesh);
            }
            if (!active && mesh) {
                root.remove(mesh);
                this._disposeObject(mesh);
            }
        };

        toggle('freeze', status.freeze, () => {
            const g = new THREE.Group();
            const block = new THREE.Mesh(this.geos.crystal, this.toon('#8ce8ff', { opacity: 0.72, emissive: '#3c7cf5', emissiveIntensity: 0.35 }));
            block.scale.set(1.15, 1.55, 1.15);
            block.position.y = 0.95;
            this.outline(block, 0.04, '#102458');
            g.add(block);
            for (let i = 0; i < 4; i++) {
                const a = (i / 4) * Math.PI * 2 + 0.4;
                const sp = new THREE.Mesh(this.geos.icicle, this.toon('#dcf8ff', { opacity: 0.88 }));
                sp.scale.set(0.32, 0.42, 0.32);
                sp.position.set(Math.cos(a) * 0.7, 0.0, Math.sin(a) * 0.7);
                sp.rotation.z = -Math.cos(a) * 0.35;
                sp.rotation.x = Math.sin(a) * 0.35;
                this.outline(sp, 0.025, '#102458');
                g.add(sp);
            }
            return g;
        });

        toggle('petrify', status.petrify, () => {
            const g = new THREE.Group();
            const shell = new THREE.Mesh(this.geos.rock, this.toon('#7d6c60'));
            shell.scale.set(1.15, 1.35, 1.15);
            shell.position.y = 0.95;
            this.outline(shell, 0.045, '#2a1f36');
            g.add(shell);
            for (let i = 0; i < 3; i++) {
                const a = (i / 3) * Math.PI * 2;
                const rune = new THREE.Mesh(this.geos.crystal, this.toon('#b468ff', { emissive: '#a456ff', emissiveIntensity: 0.6 }));
                rune.scale.set(0.22, 0.42, 0.22);
                rune.position.set(Math.cos(a) * 0.85, 0.9, Math.sin(a) * 0.85);
                g.add(rune);
            }
            return g;
        });

        toggle('float', status.float || status.bubble, () => {
            const bMat = this.assets.makeBubbleMaterial({ tint: '#35b8ff', rim: '#ffffff', opacity: 0.82 });
            const b = new THREE.Mesh(this.geos.sphere, bMat);
            b.scale.setScalar(1.38);
            b.position.y = 1.05;
            this.add(new THREE.Object3D(), 0.05); // keep alive pattern handled via onBeforeRender
            b.onBeforeRender = () => { bMat.uniforms.uTime.value = this.time; };
            return b;
        });

        toggle('burn', status.burn, () => {
            const g = new THREE.Group();
            for (let i = 0; i < 4; i++) {
                const a = (i / 4) * Math.PI * 2;
                const fl = new THREE.Mesh(this.geos.flame, this.toon(i % 2 ? '#ff4b1f' : '#ffb82e', { emissive: '#ff4b1f', emissiveIntensity: 0.7 }));
                fl.scale.set(0.32, 0.45, 0.32);
                fl.position.set(Math.cos(a) * 0.72, 0.2, Math.sin(a) * 0.72);
                g.add(fl);
            }
            g.onBeforeRender = () => { g.rotation.y = this.time * 5; };
            return g;
        });

        toggle('stun', status.stun, () => {
            const g = new THREE.Group();
            for (let i = 0; i < 4; i++) {
                const a = (i / 4) * Math.PI * 2;
                const s = new THREE.Mesh(this.geos.star, new THREE.MeshBasicMaterial({ color: '#ffe44a' }));
                s.scale.setScalar(0.22);
                s.position.set(Math.cos(a) * 0.7, 2.05, Math.sin(a) * 0.7);
                this.outline(s, 0.03);
                g.add(s);
            }
            g.onBeforeRender = () => { g.rotation.y = this.time * 6; };
            return g;
        });

        toggle('slow', status.slow, () => {
            const ring = new THREE.Mesh(this.geos.ring, new THREE.MeshBasicMaterial({ color: '#4fc3ff', transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false }));
            ring.rotation.x = -Math.PI / 2;
            ring.position.y = 0.04;
            ring.scale.setScalar(1.05);
            return ring;
        });

        toggle('haste', status.haste, () => {
            const g = new THREE.Group();
            const ring = new THREE.Mesh(this.geos.ringThin, new THREE.MeshBasicMaterial({ color: '#ffe44a', transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }));
            ring.rotation.x = -Math.PI / 2;
            ring.position.y = 0.08;
            ring.scale.setScalar(1.18);
            g.add(ring);
            for (let i = 0; i < 3; i++) {
                const a = (i / 3) * Math.PI * 2;
                const s = new THREE.Mesh(this.geos.star, new THREE.MeshBasicMaterial({ color: '#fff066' }));
                s.scale.setScalar(0.18);
                s.position.set(Math.cos(a) * 0.88, 0.55, Math.sin(a) * 0.88);
                g.add(s);
            }
            g.onBeforeRender = () => { g.rotation.y = this.time * 7; };
            return g;
        });

        toggle('shield', status.shield, () => {
            const mat = new THREE.MeshBasicMaterial({
                color: '#6ce8ff', transparent: true, opacity: 0.28,
                side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending
            });
            const dome = new THREE.Mesh(this.geos.sphere, mat);
            dome.scale.setScalar(1.18);
            dome.position.y = 0.78;
            return dome;
        });
    }

    clearAll() {
        for (const o of this.objects) {
            if (o.obj.parent) o.obj.parent.remove(o.obj);
            this._disposeObject(o.obj);
        }
        this.objects.length = 0;
        this.timers.length = 0;
        this.activeDmgNums.length = 0;
        this.dmgLaneCounter = 0;
        this.addCloud.clear();
        this.alphaCloud.clear();
        for (const key in this.particlePools) {
            this.particlePools[key].data.length = 0;
            this.particlePools[key].mesh.count = 0;
        }
        for (const L of this.lights) {
            L.life = 0;
            L.light.intensity = 0;
        }
        this.shakeVal = 0;
        this.shakeDur = 0;
        this.flashVal = 0;
    }

    getStats() {
        let instCount = 0;
        for (const k in this.particlePools) instCount += this.particlePools[k].data.length;
        return {
            objects: this.objects.length,
            timers: this.timers.length,
            addParticles: this.addCloud.active,
            alphaParticles: this.alphaCloud.active,
            instParticles: instCount,
            totalParticles: this.addCloud.active + this.alphaCloud.active + instCount
        };
    }
}
