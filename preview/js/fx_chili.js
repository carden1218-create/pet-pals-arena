import * as THREE from 'three';

/**
 * CHILI (椒椒鼠) — FIRE ELEMENT FX
 * atk: 火焰连珠 (Blazing Fireball Comet)
 * q:   扇形喷火 (Roaring Fan Flamethrower + Scorch Cone)
 * e:   辣椒火墙 (Arena-Spanning Towering Fire Wall + Twin Horned Fire Dragons)
 * r:   龙卷风暴 (4 Spiraling Shader Fire Tornadoes with White-Hot Cores)
 */

export const CHILI_FX = {
    atk(fx, ctx) {
        // K1: Triple-volley of FAT flaming fireballs with roaring ember tails & blazing 3D fire-tongue splash (zero generic white starburst!)
        const start = ctx.casterPos.clone().add(new THREE.Vector3(0, 1.25, 0));
        const forward = new THREE.Vector3(Math.sin(ctx.ry), 0, Math.cos(ctx.ry));
        const right = new THREE.Vector3(Math.cos(ctx.ry), 0, -Math.sin(ctx.ry));
        const tgtDist = ctx.targetPos ? THREE.MathUtils.clamp(ctx.casterPos.distanceTo(ctx.targetPos), 2.8, 6.2) : 4.5;

        // Anticipation fiery muzzle ring
        fx.shockwave(ctx.casterPos, { color: '#ff3b10', innerColor: '#ffe438', radius: 2.2, life: 0.35 });
        fx.emitAdd(start, { count: 16, frame: 1, color: '#ffe438', colorEnd: '#ff2800', speed: 6.5, up: 2.5, gravity: -2, size: 0.65, life: 0.36, dir: forward });

        const volley = [
            { delay: 0.00, offX: 0.0, sc: 1.45, angOff: 0.00, spd: 11.5 },
            { delay: 0.07, offX: -0.55, sc: 1.05, angOff: -0.08, spd: 12.2 },
            { delay: 0.13, offX: 0.55, sc: 1.05, angOff: 0.08, spd: 12.2 },
        ];

        volley.forEach((v, idx) => {
            fx.delay(v.delay, () => {
                const proj = new THREE.Group();
                const outer = new THREE.Mesh(fx.geos.sphere, fx.toon('#ff2e00', { emissive: '#ff5214', emissiveIntensity: 0.72 }));
                outer.scale.set(0.68 * v.sc, 0.64 * v.sc, 0.92 * v.sc);
                fx.outline(outer, 0.052, '#3a0e06');
                proj.add(outer);

                const mid = new THREE.Mesh(fx.geos.flame, fx.toon('#ff8814', { emissive: '#ffaa18', emissiveIntensity: 0.7 }));
                mid.rotation.x = -Math.PI / 2;
                mid.position.z = -0.35 * v.sc;
                mid.scale.set(0.75 * v.sc, 1.35 * v.sc, 0.75 * v.sc);
                fx.outline(mid, 0.035, '#4a1208');
                proj.add(mid);

                const core = new THREE.Mesh(fx.geos.sphere, new THREE.MeshBasicMaterial({ color: '#fff080' }));
                core.scale.set(0.38 * v.sc, 0.38 * v.sc, 0.52 * v.sc);
                core.position.z = 0.22 * v.sc;
                proj.add(core);

                const tailMat = fx.assets.makeVortexMaterial({ colorA: '#ff2800', colorB: '#ffe638', ink: '#4a1006', speed: 12, twist: 6, additive: false, opacity: 0.92 });
                const tail = new THREE.Mesh(fx.geos.funnel, tailMat);
                tail.rotation.x = -Math.PI / 2;
                tail.position.z = -1.15 * v.sc;
                tail.scale.set(0.68 * v.sc, 2.0 * v.sc, 0.68 * v.sc);
                proj.add(tail);

                const spawnPos = start.clone().addScaledVector(right, v.offX);
                fx.projectile({
                    from: spawnPos,
                    dir: ctx.ry + v.angOff,
                    speed: v.spd,
                    maxDist: tgtDist,
                    mesh: proj,
                    update: (dt) => {
                        tailMat.uniforms.uTime.value += dt;
                        outer.rotation.z += dt * 14;
                        mid.rotation.y += dt * 16;
                        fx.emitAdd(proj.position, { count: 3, frame: 1, color: '#ffae18', colorEnd: '#ff2200', speed: 2.5, up: 2.2, gravity: -3.5, size: 0.75 * v.sc, sizeEnd: 0.15, life: 0.38 });
                        if (Math.random() < 0.75) {
                            fx.emitAlpha(proj.position, { count: 2, frame: 0, color: '#422218', colorEnd: '#1e100c', speed: 1.5, up: 2.0, gravity: -1.5, size: 0.55, sizeEnd: 1.05, life: 0.48, alpha: 0.52 });
                        }
                    },
                    onArrive: (hitPos) => {
                        const gPos = new THREE.Vector3(hitPos.x, 0.04, hitPos.z);
                        // Blazing 3D Fire-Tongue Splash Crown (unmistakably fiery, zero white starburst!)
                        const crown = new THREE.Group();
                        crown.position.copy(gPos);
                        const tongueCount = idx === 0 ? 7 : 4;
                        for (let k = 0; k < tongueCount; k++) {
                            const a = (k / tongueCount) * Math.PI * 2 + idx * 0.4;
                            const fl = new THREE.Mesh(fx.geos.flame, fx.toon(k % 2 ? '#ff3800' : '#ff9810', { emissive: '#ff5210', emissiveIntensity: 0.75 }));
                            fl.position.set(Math.cos(a) * (idx === 0 ? 0.95 : 0.6), 0.75, Math.sin(a) * (idx === 0 ? 0.95 : 0.6));
                            fl.scale.set(0.65 * v.sc, 1.35 * v.sc, 0.65 * v.sc);
                            fl.rotation.set(Math.sin(a) * 0.42, -a, -Math.cos(a) * 0.42);
                            fx.outline(fl, 0.04, '#3a0e06');
                            crown.add(fl);
                        }
                        fx.add(crown, 0.45, (dt, t) => {
                            const pop = t < 0.2 ? t / 0.2 : 1 - (t - 0.2) / 0.8;
                            crown.scale.set(1 + t * 0.45, Math.max(0.05, pop * 1.25), 1 + t * 0.45);
                            crown.rotation.y += dt * 4;
                        });

                        fx.shockwave(gPos, { color: '#ff3400', innerColor: '#ffe838', radius: idx === 0 ? 3.2 : 2.1, life: 0.44, heightRing: idx === 0 });
                        fx.decal(gPos, { kind: idx === 0 ? 'lava' : 'scorch', radius: idx === 0 ? 2.1 : 1.3, life: 2.6, opacity: 0.85 });
                        fx.emitAdd(hitPos, { count: idx === 0 ? 34 : 16, frame: 1, color: '#ffe438', colorEnd: '#ff2200', speed: 9.5, up: 6.5, gravity: -2.5, size: 0.82, life: 0.56 });
                        fx.emitAdd(hitPos, { count: idx === 0 ? 22 : 10, frame: 2, color: '#ffae20', colorEnd: '#ff2800', speed: 12, up: 7, gravity: 10, size: 0.55, life: 0.6 });
                        if (idx === 0) {
                            fx.particles(hitPos, { shape: 'chip', count: 12, color: '#ff5210', speed: 9.0, up: 7.0, gravity: 16, size: 0.34, life: 0.55 });
                            fx.lightPulse(hitPos, '#ff5810', 10.0, 14, 0.36);
                            fx.shake(0.95, 0.14);
                        }
                    }
                });
            });
        });
        fx.comicWord('BURN!!', start.clone().add(new THREE.Vector3(0, 1.3, 0)), '#ffe438', '#4a1208', 0.95);
    },

    q(fx, ctx) {
        // 扇形喷火 — Layered anticipation inhale -> roaring sculpted flame cone -> embers & scorched ground fan
        // Offset forward +1.85u in front of caster so flames stay 100% BIG & explosive while Chili stays fully visible!
        const origin = ctx.casterPos.clone();
        const ry = ctx.ry;
        const fwd = new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry));
        const mouthOrigin = origin.clone().addScaledVector(fwd, 1.85);

        // 1. Anticipation chili-heat burst right in front of Chili (never obscures pet face!)
        fx.glow(mouthOrigin.clone().add(new THREE.Vector3(0, 1.0, 0)), { color: '#ff5214', size: 3.8, life: 0.35 });
        fx.shockwave(origin, { color: '#ff4b1f', innerColor: '#ffe44a', radius: 2.4, life: 0.38 });
        fx.lightPulse(mouthOrigin.clone().addScaledVector(fwd, 2.2), '#ff6a18', 10, 14, 2.0);
        fx.shake(0.95, 0.25);

        // 2. Ground scorched fan decals staggered forward in front of caster
        for (let i = 0; i < 4; i++) {
            const d = 1.0 + i * 1.1;
            for (const side of (i === 0 ? [0] : [-1, 0, 1])) {
                const ang = ry + side * 0.34;
                const p = new THREE.Vector3(mouthOrigin.x + Math.sin(ang) * d, 0.03, mouthOrigin.z + Math.cos(ang) * d);
                fx.decal(p, { kind: i % 2 === 0 ? 'lava' : 'scorch', radius: 1.0 + i * 0.22, life: 3.6, opacity: 0.72 });
            }
        }

        // 3. Main burst: roaring 3D sculpted layered flame fan (24 BIG flame tongues + glowing heat-wave ribbon!)
        const fanGroup = new THREE.Group();
        fanGroup.position.copy(mouthOrigin);
        fanGroup.rotation.y = ry;

        // Heat shimmer fan sheet on ground (correctly pointing +Z forward under the flames!)
        const coneGeo = new THREE.CircleGeometry(4.8, 22, -Math.PI / 2 - 0.62, 1.24);
        const coneMat = new THREE.MeshBasicMaterial({
            color: '#ff5214',
            transparent: true,
            opacity: 0.48,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide
        });
        const coneSheet = new THREE.Mesh(coneGeo, coneMat);
        coneSheet.rotation.x = -Math.PI / 2;
        coneSheet.position.y = 0.08;
        fanGroup.add(coneSheet);

        const flames = [];
        for (let i = 0; i < 24; i++) {
            const row = Math.floor(i / 6); // 0..3 depth rings
            const col = (i % 6) / 5 - 0.5; // -0.5..0.5 across fan
            const dist = 0.8 + row * 1.12 + (Math.random() - 0.5) * 0.35;
            const ang = col * 1.18 + (Math.random() - 0.5) * 0.14;
            const isCore = Math.abs(col) < 0.22;
            const hex = isCore ? '#ffe033' : (row < 2 ? '#ff6a1a' : '#ff2e00');
            const mat = fx.toon(hex, { emissive: isCore ? '#ffaa00' : '#ff2e00', emissiveIntensity: 0.72 });
            const f = new THREE.Mesh(fx.geos.flame, mat);
            f.position.set(Math.sin(ang) * dist, 0.0, Math.cos(ang) * dist);
            const baseScale = 0.78 + row * 0.2 + Math.random() * 0.32;
            f.scale.set(baseScale, 0.05, baseScale);
            f.rotation.y = Math.random() * Math.PI * 2;
            fx.outline(f, 0.032, '#3a1108');
            fanGroup.add(f);
            flames.push({ mesh: f, mat, dist, ang, baseScale, phase: Math.random() * 10, delay: row * 0.055 });
        }

        // Swirling heat-jet funnel shooting forward in front of Chili
        const jetMat = fx.assets.makeVortexMaterial({ colorA: '#ff3b14', colorB: '#fff280', ink: '#4a1208', speed: 8.5, twist: 5.0, additive: true, opacity: 0.85 });
        const jet = new THREE.Mesh(fx.geos.funnel, jetMat);
        jet.rotation.x = Math.PI / 2;
        jet.position.set(0, 0.9, 2.3);
        jet.scale.set(1.65, 4.4, 1.35);
        fanGroup.add(jet);

        let emitAccum = 0;
        fx.add(fanGroup, 2.1, (dt, t, age) => {
            jetMat.uniforms.uTime.value += dt;
            const env = t < 0.12 ? t / 0.12 : (t > 0.75 ? (1 - t) / 0.25 : 1.0);
            jetMat.uniforms.uAlpha.value = 0.85 * env;
            coneMat.opacity = (0.42 + Math.sin(age * 20) * 0.12) * env;

            flames.forEach(fl => {
                const localT = Math.max(0, Math.min(1, (age - fl.delay) / 0.16));
                const flicker = 0.85 + Math.sin(age * 22 + fl.phase) * 0.24;
                const h = fl.baseScale * 1.05 * localT * flicker * env;
                fl.mesh.scale.set(fl.baseScale * (0.95 + Math.sin(age * 16 + fl.phase) * 0.14) * env, Math.max(0.02, h), fl.baseScale * env);
                fl.mesh.rotation.y += dt * 3.5;
            });

            emitAccum += dt;
            if (emitAccum > 0.045 && t < 0.85) {
                emitAccum = 0;
                const d = 1.0 + Math.random() * 3.4;
                const a = ry + (Math.random() - 0.5) * 1.15;
                const wp = new THREE.Vector3(mouthOrigin.x + Math.sin(a) * d, 0.5 + Math.random() * 0.9, mouthOrigin.z + Math.cos(a) * d);
                fx.emitAdd(wp, { count: 4, frame: 1, color: '#ffe44a', colorEnd: '#ff2e00', speed: 3.5, up: 4.5, gravity: -3.0, size: 0.72, sizeEnd: 0.15, life: 0.55 });
                fx.emitAdd(wp, { count: 3, frame: 2, color: '#fff5b0', colorEnd: '#ff6a1a', speed: 6.5, up: 5.5, gravity: 5.5, size: 0.34, life: 0.65 });
                fx.emitAlpha(wp, { count: 1, frame: 0, color: '#3d2219', colorEnd: '#1a100c', speed: 1.5, up: 3.0, gravity: -1.6, size: 0.65, sizeEnd: 1.4, life: 0.85, alpha: 0.42 });
            }
        });

        fx.comicWord('BURN!', mouthOrigin.clone().addScaledVector(fwd, 2.2).add(new THREE.Vector3(0, 2.5, 0)), '#ffe44a', '#6b1808', 1.15);
    },

    e(fx, ctx) {
        // 辣椒火墙 (ULTIMATE) — Massive Arena-Spanning Towering Wall of Fire + Twin Horned Fire Dragons!
        // Spawns +2.15u cleanly IN FRONT of Chili so the player pet/name/HP stay 100% visible while keeping FX HUGE!
        const origin = ctx.casterPos.clone();
        const ry = ctx.ry;
        const fwd = new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry));
        const right = new THREE.Vector3(Math.cos(ry), 0, -Math.sin(ry));
        const wallOrigin = origin.clone().addScaledVector(fwd, 2.15);

        // Phase 1: Explosive Anticipation & Fiery Shockwave (ground ring under caster, massive flare in front!)
        fx.flash('#ff7b1c', 0.32, 2.0);
        fx.shake(1.55, 0.42);
        fx.shockwave(origin, { color: '#ff3b14', innerColor: '#ffe94a', radius: 6.2, life: 0.65, heightRing: false });
        fx.glow(wallOrigin.clone().addScaledVector(fwd, 1.4).add(new THREE.Vector3(0, 1.5, 0)), { color: '#ffe44a', size: 6.5, life: 0.5 });
        fx.starburst(wallOrigin.clone().addScaledVector(fwd, 1.2).add(new THREE.Vector3(0, 1.6, 0)), { colors: ['#3a1108', '#ff3b14', '#ffe94a'], size: 4.0, life: 0.55 });
        fx.lightPulse(wallOrigin.clone().addScaledVector(fwd, 3.5), '#ff6a14', 14, 22, 3.4);
        fx.comicWord('辣椒火墙!', wallOrigin.clone().addScaledVector(fwd, 2.4).add(new THREE.Vector3(0, 3.4, 0)), '#ffe94a', '#6b1808', 1.55);

        // Phase 2: 8.5-unit Long Roaring Magma Fire Wall erupting cleanly in front of caster!
        const wallGroup = new THREE.Group();
        wallGroup.position.copy(wallOrigin);
        wallGroup.rotation.y = ry;

        // Glowing magma fissure trench running along the floor
        for (let i = 0; i < 6; i++) {
            const p = wallOrigin.clone().addScaledVector(fwd, 0.5 + i * 1.45);
            fx.decal(p, { kind: 'lava', radius: 1.55, life: 5.2, opacity: 0.88 });
        }

        // Core translucent roaring flame sheet
        const wallVortexMat = fx.assets.makeVortexMaterial({ colorA: '#ff2e00', colorB: '#fff280', ink: '#4a1208', speed: 7.5, twist: 4.2, additive: true, opacity: 0.92 });
        const wallRibbon = new THREE.Mesh(new THREE.PlaneGeometry(8.2, 3.4, 14, 4), wallVortexMat);
        wallRibbon.rotation.y = Math.PI / 2;
        wallRibbon.position.set(0, 1.7, 4.1);
        wallGroup.add(wallRibbon);

        // 22 towering sculpted flame pillars lining both sides of the trench
        const pillars = [];
        for (let i = 0; i < 22; i++) {
            const z = 0.35 + (i / 21) * 7.8;
            const x = ((i % 3) - 1) * 0.52 + (Math.random() - 0.5) * 0.25;
            const mat = fx.toon('#ff3b14', { emissive: '#ff5214', emissiveIntensity: 0.78 });
            const f = new THREE.Mesh(fx.geos.flame, mat);
            f.position.set(x, 0, z);
            const sc = 0.95 + Math.random() * 0.72;
            f.scale.set(sc * 0.95, 0.05, sc * 0.95);
            f.rotation.y = Math.random() * Math.PI * 2;
            fx.outline(f, 0.038, '#3a1108');
            wallGroup.add(f);
            pillars.push({ mesh: f, mat, sc, z, phase: Math.random() * 12, delay: (i / 21) * 0.26 });
        }

        const cHot1 = new THREE.Color('#ff320a');
        const cHot2 = new THREE.Color('#ff921f');
        const cHot3 = new THREE.Color('#fff499');
        let wallEmit = 0;
        fx.add(wallGroup, 3.4, (dt, t, age) => {
            wallVortexMat.uniforms.uTime.value += dt;
            const env = t < 0.1 ? t / 0.1 : (t > 0.78 ? (1 - t) / 0.22 : 1.0);
            wallVortexMat.uniforms.uAlpha.value = 0.92 * env;

            pillars.forEach(p => {
                const grow = Math.max(0, Math.min(1, (age - p.delay) / 0.16));
                const pulse = 0.84 + Math.sin(age * 18 + p.phase) * 0.24;
                const h = p.sc * 1.35 * grow * pulse * env;
                p.mesh.scale.set(p.sc * 1.08 * env, Math.max(0.02, h), p.sc * 1.08 * env);
                p.mesh.rotation.y += dt * 3.0;
                // Heat up red -> orange -> white-hot like gen-2!
                if (t < 0.45) p.mat.color.lerpColors(cHot1, cHot2, t / 0.45);
                else if (t < 0.75) p.mat.color.lerpColors(cHot2, cHot3, (t - 0.45) / 0.3);
                else p.mat.color.lerpColors(cHot3, cHot1, (t - 0.75) / 0.25);
            });

            wallEmit += dt;
            if (wallEmit > 0.04 && t < 0.88) {
                wallEmit = 0;
                const d = 0.35 + Math.random() * 7.8;
                const wp = wallOrigin.clone().addScaledVector(fwd, d).addScaledVector(right, (Math.random() - 0.5) * 1.4);
                wp.y = 0.6 + Math.random() * 2.2;
                fx.emitAdd(wp, { count: 6, frame: 1, color: '#fff280', colorEnd: '#ff2e00', speed: 3.5, up: 6.2, gravity: -3.2, size: 0.85, sizeEnd: 0.2, life: 0.65 });
                fx.emitAdd(wp, { count: 4, frame: 2, color: '#ffffff', colorEnd: '#ff7b1c', speed: 7, up: 7, gravity: 5, size: 0.4, life: 0.75 });
                fx.emitAlpha(wp, { count: 2, frame: 0, color: '#3b2016', colorEnd: '#1a0e0a', speed: 2, up: 4.2, gravity: -1.8, size: 0.8, sizeEnd: 1.8, life: 1.0, alpha: 0.46 });
            }
        });

        // Phase 3: TWO Dramatic Articulated Horned Fire Dragons soaring & arching HIGH above the fire wall!
        for (let di = 0; di < 2; di++) {
            const side = di === 0 ? -1 : 1;
            const dragon = this._makeFireDragon(fx);
            const startPos = wallOrigin.clone().addScaledVector(right, side * 2.6).addScaledVector(fwd, 0.8).add(new THREE.Vector3(0, 2.75, 0));
            dragon.group.position.copy(startPos);
            const trailPts = [];
            for (let k = 0; k < dragon.segments.length; k++) {
                trailPts.push(startPos.clone().addScaledVector(fwd, -k * 0.56));
            }
            const pos = startPos.clone();
            const heading = ry + side * 0.55;
            let curAngle = heading;
            let dEmit = 0;

            fx.add(dragon.group, 4.2, (dt, t, age) => {
                const target = ctx.oppLive().add(new THREE.Vector3(side * 1.6, 2.5 + Math.sin(age * 4 + di * 3.14) * 0.7, 0));
                const desired = Math.atan2(target.x - pos.x, target.z - pos.z) + Math.sin(age * 4.2 + di * Math.PI) * 0.65;
                let diff = ((desired - curAngle + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
                curAngle += diff * Math.min(1, dt * 4.2);

                const spd = 6.6;
                pos.x += Math.sin(curAngle) * spd * dt;
                pos.z += Math.cos(curAngle) * spd * dt;
                pos.y = 2.65 + Math.sin(age * 6.0 + di * Math.PI) * 0.85;

                // Update snake-like world-space segment chain
                trailPts[0].copy(pos);
                for (let k = 1; k < trailPts.length; k++) {
                    const prev = trailPts[k - 1];
                    const cur = trailPts[k];
                    const dx = cur.x - prev.x, dy = cur.y - prev.y, dz = cur.z - prev.z;
                    const len = Math.hypot(dx, dy, dz) || 0.001;
                    const spacing = 0.56;
                    cur.set(prev.x + (dx / len) * spacing, prev.y + (dy / len) * spacing, prev.z + (dz / len) * spacing);
                }

                const env = t < 0.08 ? t / 0.08 : (t > 0.85 ? (1 - t) / 0.15 : 1.0);
                dragon.group.position.set(0, 0, 0);
                for (let k = 0; k < dragon.segments.length; k++) {
                    const seg = dragon.segments[k];
                    seg.position.copy(trailPts[k]);
                    if (k === 0) {
                        seg.rotation.y = curAngle;
                        seg.rotation.x = Math.cos(age * 6.0 + di * Math.PI) * -0.22;
                    } else {
                        seg.lookAt(trailPts[k - 1]);
                    }
                    seg.scale.setScalar(seg.userData.baseSc * 1.48 * env);
                }

                dEmit += dt;
                if (dEmit > 0.05) {
                    dEmit = 0;
                    fx.emitAdd(pos, { count: 3, frame: 1, color: '#ffe94a', colorEnd: '#ff320a', speed: 2.5, up: 2.2, gravity: -2, size: 0.7, life: 0.42 });
                    fx.emitAdd(trailPts[trailPts.length - 1], { count: 2, frame: 2, color: '#ff8a1f', colorEnd: '#ff2e00', speed: 3, up: 2, gravity: 2, size: 0.35, life: 0.45 });
                }
            });
        }
    },

    r(fx, ctx) {
        // 龙卷风暴 — 4 Giant Spiraling Shader Fire Tornadoes fanning out with white-hot inner flames & scorch wakes!
        const origin = ctx.casterPos.clone();
        fx.shockwave(origin, { color: '#ff4b1f', innerColor: '#ffe44a', radius: 3.8, life: 0.48, heightRing: true });
        fx.glow(origin.clone().add(new THREE.Vector3(0, 1.2, 0)), { color: '#ff8824', size: 4.5, life: 0.4 });
        fx.lightPulse(origin, '#ff6a14', 10, 16, 1.5);
        fx.shake(1.25, 0.3);
        fx.comicWord('龙卷风暴!', origin.clone().add(new THREE.Vector3(0, 2.6, 0)), '#ffe44a', '#6b1808', 1.35);

        for (let i = 0; i < 4; i++) {
            const curveRate = (i - 1.5) * 0.5;
            let angle = ctx.ry + (i - 1.5) * 0.32;
            const torn = new THREE.Group();
            torn.position.copy(origin);

            // Outer fiery shader vortex funnel
            const outerMat = fx.assets.makeVortexMaterial({ colorA: '#ff2e00', colorB: '#ff9e24', ink: '#4a1208', speed: 8.5, twist: 9.0, additive: false, opacity: 0.94 });
            const outerFunnel = new THREE.Mesh(fx.geos.funnel, outerMat);
            outerFunnel.position.y = 1.9;
            outerFunnel.scale.set(1.25, 3.8, 1.25);
            torn.add(outerFunnel);

            // Inner white-gold additive blaze core
            const innerMat = fx.assets.makeVortexMaterial({ colorA: '#ff8a1f', colorB: '#fff9b0', ink: '#ff4b1f', speed: 12.0, twist: 7.0, additive: true, opacity: 0.95 });
            const innerFunnel = new THREE.Mesh(fx.geos.funnel, innerMat);
            innerFunnel.position.y = 1.75;
            innerFunnel.scale.set(0.68, 3.3, 0.68);
            torn.add(innerFunnel);

            // Spinning bright flame core inside (iconic gen-2 detail!)
            const coreFlame = new THREE.Mesh(fx.geos.flame, fx.toon('#fff599', { emissive: '#ffaa00', emissiveIntensity: 0.9 }));
            coreFlame.position.y = 0.55;
            coreFlame.scale.set(0.58, 1.25, 0.58);
            fx.outline(coreFlame, 0.03, '#6b1808');
            torn.add(coreFlame);

            // 4 orbiting ink-outlined fiery wind bands
            const rings = [];
            for (let r = 0; r < 4; r++) {
                const rm = new THREE.Mesh(fx.geos.ring, fx.toon(r % 2 ? '#ffe44a' : '#ff4b1f', { double: true, emissive: '#ff4b1f', emissiveIntensity: 0.5 }));
                rm.rotation.x = Math.PI / 2 + (r % 2 ? 0.14 : -0.14);
                rm.position.y = 0.55 + r * 0.88;
                rm.scale.setScalar(0.75 + r * 0.32);
                torn.add(rm);
                rings.push(rm);
            }

            let wakeT = 0;
            fx.add(torn, 1.45, (dt, t, age) => {
                angle += curveRate * dt;
                const spd = 8.2;
                torn.position.x += Math.sin(angle) * spd * dt;
                torn.position.z += Math.cos(angle) * spd * dt;

                outerMat.uniforms.uTime.value += dt;
                innerMat.uniforms.uTime.value += dt;
                coreFlame.rotation.y += dt * 14;
                rings.forEach((rm, ri) => { rm.rotation.z += dt * (11 + ri * 3) * (ri % 2 ? 1 : -1); });

                const grow = t < 0.16 ? THREE.MathUtils.lerp(0.35, 1.15, t / 0.16)
                    : (t < 0.8 ? THREE.MathUtils.lerp(1.15, 1.38, (t - 0.16) / 0.64) : THREE.MathUtils.lerp(1.38, 0.05, (t - 0.8) / 0.2));
                torn.scale.set(grow, grow, grow);

                wakeT += dt;
                if (wakeT > 0.07) {
                    wakeT = 0;
                    fx.emitAdd(torn.position.clone().add(new THREE.Vector3(0, 1.4, 0)), { count: 4, frame: 1, color: '#ffe94a', colorEnd: '#ff2e00', speed: 4.5, up: 5.0, gravity: -2.5, size: 0.72, life: 0.48 });
                    fx.emitAdd(torn.position.clone().add(new THREE.Vector3(0, 2.4, 0)), { count: 3, frame: 2, color: '#ffffff', colorEnd: '#ff6a1a', speed: 6.5, up: 4.5, gravity: 4, size: 0.35, life: 0.5 });
                    if (Math.random() < 0.45) {
                        fx.decal(torn.position, { kind: 'scorch', radius: 0.95, life: 1.8, opacity: 0.55 });
                    }
                }
            }, () => {
                // Fiery detonation at end of tornado path
                const endP = torn.position.clone();
                fx.starburst(endP.clone().add(new THREE.Vector3(0, 1.2, 0)), { colors: ['#3a1108', '#ff3b14', '#ffe94a'], size: 2.5, life: 0.38 });
                fx.shockwave(endP, { color: '#ff5214', innerColor: '#ffe94a', radius: 2.4, life: 0.42 });
                fx.emitAdd(endP.clone().add(new THREE.Vector3(0, 1.0, 0)), { count: 22, frame: 1, color: '#ffe44a', colorEnd: '#ff2e00', speed: 8, up: 6, gravity: -1, size: 0.75, life: 0.55 });
            });
        }
    },

    _makeFireDragon(fx) {
        const group = new THREE.Group();
        const segments = [];
        const count = 11;

        for (let i = 0; i < count; i++) {
            const seg = new THREE.Group();
            const frac = i / (count - 1);
            const baseSc = i === 0 ? 1.15 : (1.05 - frac * 0.72);
            seg.userData.baseSc = baseSc;

            const col = i === 0 ? '#ff3b14' : (i % 2 === 0 ? '#ff5a14' : '#ff981f');
            const body = new THREE.Mesh(fx.geos.sphere, fx.toon(col, { emissive: '#ff4b1f', emissiveIntensity: 0.58 }));
            body.scale.set(0.46, 0.42, i === 0 ? 0.65 : 0.52);
            fx.outline(body, 0.04, '#3a1108');
            seg.add(body);

            // Dorsal fiery spine ridge
            const spine = new THREE.Mesh(fx.geos.flame, fx.toon('#ffe44a', { emissive: '#ffaa00', emissiveIntensity: 0.75 }));
            spine.scale.set(0.24, 0.48, 0.32);
            spine.position.set(0, 0.32, -0.05);
            spine.rotation.x = -0.35;
            seg.add(spine);

            if (i === 0) {
                // Dragon snout, glowing golden eyes, sweeping horns & whiskers!
                const snout = new THREE.Mesh(fx.geos.box, fx.toon('#ff3b14', { emissive: '#ff4b1f', emissiveIntensity: 0.5 }));
                snout.scale.set(0.42, 0.28, 0.48);
                snout.position.set(0, -0.04, 0.55);
                fx.outline(snout, 0.035, '#3a1108');
                seg.add(snout);

                for (const s of [-1, 1]) {
                    const eye = new THREE.Mesh(fx.geos.sphere, new THREE.MeshBasicMaterial({ color: '#fff799' }));
                    eye.scale.set(0.14, 0.13, 0.14);
                    eye.position.set(s * 0.26, 0.14, 0.42);
                    seg.add(eye);

                    const horn = new THREE.Mesh(fx.geos.cone, fx.toon('#ffe44a', { emissive: '#ffaa00', emissiveIntensity: 0.5 }));
                    horn.scale.set(0.11, 0.62, 0.11);
                    horn.position.set(s * 0.24, 0.42, -0.05);
                    horn.rotation.set(-0.55, 0, s * -0.38);
                    fx.outline(horn, 0.025, '#3a1108');
                    seg.add(horn);
                }
            }

            group.add(seg);
            segments.push(seg);
        }
        return { group, segments };
    }
};
