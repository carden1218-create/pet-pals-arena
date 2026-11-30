import * as THREE from 'three';

/**
 * BLUEBERRY (蓝莓枭) — FROST / ICE ELEMENT FX
 * atk: 冰霜溅射 (Spinning 6-Pt Crystalline Snowflake Spear -> Ice Shatter Splash)
 * q:   极寒吐息 (Sub-Zero Frost Breath Cone + Erupting Ice Spikes + Sliding Glazed Ice Block)
 * e:   暴风雪域 (Arena-Scale Blizzard Dome + 16 Rising Glacier Pillars + 8 Falling Icicles + Frozen Rink)
 * r:   猛犸冲锋 (Sculpted Woolly Frost Mammoth Warrior Charge + Shattered Ice Wake)
 */

export const BLUEBERRY_FX = {
    atk(fx, ctx) {
        // K1: 3-Shard Spinning Ice Crystal Volley -> Erupting 6-Spike Glacier Crystal Burst & Flying Ice Shards!
        const start = ctx.casterPos.clone().add(new THREE.Vector3(0, 1.3, 0));
        const right = new THREE.Vector3(Math.cos(ctx.ry), 0, -Math.sin(ctx.ry));
        const tgtDist = ctx.targetPos ? THREE.MathUtils.clamp(ctx.casterPos.distanceTo(ctx.targetPos), 2.8, 6.2) : 4.5;

        fx.shockwave(ctx.casterPos, { color: '#1888ff', innerColor: '#b8f6ff', radius: 2.2, life: 0.36 });

        const shards = [
            { delay: 0.00, offX: 0.0, sc: 1.45, angOff: 0.00, spd: 11.2 },
            { delay: 0.06, offX: -0.65, sc: 1.05, angOff: -0.10, spd: 12.0 },
            { delay: 0.11, offX: 0.65, sc: 1.05, angOff: 0.10, spd: 12.0 },
        ];

        shards.forEach((s, idx) => {
            fx.delay(s.delay, () => {
                const proj = new THREE.Group();
                const crystal = new THREE.Mesh(fx.geos.icicle, fx.toon('#1888ff', { emissive: '#0e66e8', emissiveIntensity: 0.5 }));
                crystal.rotation.x = Math.PI / 2;
                crystal.scale.set(0.42 * s.sc, 1.15 * s.sc, 0.42 * s.sc);
                fx.outline(crystal, 0.048, '#0a1c4c');
                proj.add(crystal);

                for (let i = 0; i < 3; i++) {
                    const arm = new THREE.Mesh(fx.geos.box, fx.toon('#8cecff', { emissive: '#38b8ff', emissiveIntensity: 0.55 }));
                    arm.scale.set(1.25 * s.sc, 0.16 * s.sc, 0.16 * s.sc);
                    arm.rotation.z = (i / 3) * Math.PI;
                    fx.outline(arm, 0.03, '#0a1c4c');
                    proj.add(arm);
                }

                fx.projectile({
                    from: start.clone().addScaledVector(right, s.offX),
                    dir: ctx.ry + s.angOff,
                    speed: s.spd,
                    maxDist: tgtDist,
                    mesh: proj,
                    update: (dt) => {
                        proj.rotation.z += dt * 13;
                        fx.emitAdd(proj.position, { count: 2, frame: 3, color: '#ffffff', colorEnd: '#1888ff', speed: 2.5, up: 1.0, gravity: 1.5, size: 0.58 * s.sc, life: 0.45 });
                        fx.emitAlpha(proj.position, { count: 2, frame: 2, color: '#38b8ff', colorEnd: '#d0f8ff', speed: 2.2, up: 1.0, gravity: 4, size: 0.48, life: 0.42 });
                    },
                    onArrive: (hitPos) => {
                        const gPos = new THREE.Vector3(hitPos.x, 0.04, hitPos.z);
                        // Erupting 3D Glacier Crystal Spike Cluster (unmistakably icy, zero generic starburst!)
                        const cluster = new THREE.Group();
                        cluster.position.copy(gPos);
                        const spikeN = idx === 0 ? 7 : 3;
                        for (let k = 0; k < spikeN; k++) {
                            const a = (k / spikeN) * Math.PI * 2 + idx * 0.5;
                            const isCenter = k === 0 && idx === 0;
                            const ic = new THREE.Mesh(fx.geos.icicle, fx.toon(k % 2 ? '#1888ff' : '#7ae8ff', { opacity: 0.96, emissive: '#0e64e0', emissiveIntensity: 0.4 }));
                            ic.position.set(isCenter ? 0 : Math.cos(a) * 1.15, 0.0, isCenter ? 0 : Math.sin(a) * 1.15);
                            const sc = isCenter ? 1.45 : (0.78 + (k % 3) * 0.16);
                            ic.scale.set(sc * 0.72, sc * 1.65, sc * 0.72);
                            ic.rotation.set(isCenter ? 0 : Math.sin(a) * 0.42, -a, isCenter ? 0 : -Math.cos(a) * 0.42);
                            fx.outline(ic, 0.045, '#0a1c4c');
                            cluster.add(ic);
                        }
                        fx.add(cluster, 0.56, (dt, t) => {
                            const pop = t < 0.18 ? t / 0.18 : (t > 0.72 ? (1 - t) / 0.28 : 1.0);
                            cluster.scale.set(1, Math.max(0.05, pop), 1);
                        });

                        fx.shockwave(gPos, { color: '#1888ff', innerColor: '#b8f6ff', radius: idx === 0 ? 3.2 : 2.0, life: 0.48, heightRing: idx === 0 });
                        fx.decal(gPos, { kind: 'frost', radius: idx === 0 ? 2.4 : 1.4, life: 2.8, opacity: 0.88 });
                        fx.particles(hitPos, { count: idx === 0 ? 24 : 10, color: '#48c8ff', speed: 9.5, up: 6.5, shape: 'shard', size: 0.62, life: 0.62 });
                        fx.emitAdd(hitPos, { count: idx === 0 ? 32 : 12, frame: 3, color: '#ffffff', colorEnd: '#1888ff', speed: 8.5, up: 5.5, gravity: 2.5, size: 0.76, life: 0.65 });
                        if (idx === 0) {
                            fx.lightPulse(hitPos, '#48d4ff', 9.0, 14, 0.34);
                            fx.shake(0.9, 0.12);
                        }
                    }
                });
            });
        });
        fx.comicWord('ICE!!', start.clone().add(new THREE.Vector3(0, 1.3, 0)), '#9ef2ff', '#0a2468', 0.95);
    },

    q(fx, ctx) {
        // 极寒吐息 — Swirling Sub-Zero Breath Cone + Erupting Crystalline Spikes + Sliding Faceted Ice Block!
        const origin = ctx.casterPos.clone();
        const ry = ctx.ry;
        const fwd = new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry));

        // 1. Anticipation frost ring + breath mist
        fx.shockwave(origin, { color: '#7ee8ff', innerColor: '#ffffff', radius: 2.5, life: 0.4 });
        fx.glow(origin.clone().add(new THREE.Vector3(0, 1.0, 0)), { color: '#9eeeff', size: 3.5, life: 0.35 });
        fx.lightPulse(origin.clone().addScaledVector(fwd, 2.4), '#7ee8ff', 9.0, 14, 1.4);
        fx.shake(0.85, 0.2);

        // 2. Ground frost decals along the cone
        for (let i = 0; i < 4; i++) {
            const p = origin.clone().addScaledVector(fwd, 1.2 + i * 1.15);
            fx.decal(p, { kind: 'frost', radius: 1.15 + i * 0.3, life: 3.4, opacity: 0.82 });
        }

        // 3. Swirling sub-zero breath jet + 18 erupting crystal ice spikes in cone
        const coneGroup = new THREE.Group();
        coneGroup.position.copy(origin);
        coneGroup.rotation.y = ry;

        const breathMat = fx.assets.makeVortexMaterial({ colorA: '#0e66e8', colorB: '#9ef2ff', ink: '#0a2058', speed: 8.5, twist: 6.0, additive: false, opacity: 0.88 });
        const breathJet = new THREE.Mesh(fx.geos.funnel, breathMat);
        breathJet.rotation.x = Math.PI / 2;
        breathJet.position.set(0, 1.0, 2.65);
        breathJet.scale.set(2.15, 4.8, 1.5);
        coneGroup.add(breathJet);

        const spikes = [];
        for (let i = 0; i < 18; i++) {
            const row = Math.floor(i / 6);
            const col = (i % 6) / 5 - 0.5;
            const dist = 1.15 + row * 1.15 + Math.random() * 0.3;
            const ang = col * 1.05 + (Math.random() - 0.5) * 0.12;
            const ic = new THREE.Mesh(fx.geos.icicle, fx.toon(i % 2 ? '#1e88ff' : '#7ae8ff', { opacity: 0.95, emissive: '#1464d8', emissiveIntensity: 0.35 }));
            ic.position.set(Math.sin(ang) * dist, -0.2, Math.cos(ang) * dist);
            const sc = 0.68 + row * 0.22 + Math.random() * 0.32;
            ic.scale.set(sc, 0.05, sc);
            ic.rotation.set((Math.random() - 0.5) * 0.35, Math.random() * Math.PI, (Math.random() - 0.5) * 0.35);
            fx.outline(ic, 0.042, '#0a1c4c');
            coneGroup.add(ic);
            spikes.push({ mesh: ic, sc, delay: row * 0.08 + Math.random() * 0.05 });
        }

        let mistT = 0;
        fx.add(coneGroup, 1.55, (dt, t, age) => {
            breathMat.uniforms.uTime.value += dt;
            const env = t < 0.12 ? t / 0.12 : (t > 0.72 ? (1 - t) / 0.28 : 1.0);
            breathMat.uniforms.uAlpha.value = 0.85 * env;
            spikes.forEach(s => {
                const pop = Math.max(0, Math.min(1, (age - s.delay) / 0.14));
                const out = t > 0.76 ? (1 - (t - 0.76) / 0.24) : 1.0;
                s.mesh.scale.set(s.sc * out, Math.max(0.02, s.sc * 1.1 * pop * out), s.sc * out);
            });
            mistT += dt;
            if (mistT > 0.045 && t < 0.82) {
                mistT = 0;
                const d = 1.0 + Math.random() * 3.4;
                const a = ry + (Math.random() - 0.5) * 1.0;
                const wp = new THREE.Vector3(origin.x + Math.sin(a) * d, 0.55 + Math.random() * 0.8, origin.z + Math.cos(a) * d);
                fx.emitAdd(wp, { count: 4, frame: 3, color: '#ffffff', colorEnd: '#68d4ff', speed: 3.5, up: 2.2, gravity: 1.5, size: 0.62, life: 0.6 });
                fx.emitAlpha(wp, { count: 2, frame: 0, color: '#e6fbff', colorEnd: '#8ce8ff', speed: 2.5, up: 1.2, gravity: 0.5, size: 0.8, sizeEnd: 1.6, life: 0.75, alpha: 0.52 });
            }
        });

        // 4. Sliding Giant Faceted Ice Block (iconic gen-2 feature!) gliding forward & leaving glazed ice path!
        const block = new THREE.Group();
        const cube = new THREE.Mesh(fx.geos.box, fx.toon('#9ceeff', { opacity: 0.85, emissive: '#3c7cf5', emissiveIntensity: 0.3 }));
        cube.scale.set(1.25, 1.15, 1.35);
        cube.position.y = 0.58;
        fx.outline(cube, 0.04, '#102458');
        block.add(cube);
        const innerC = new THREE.Mesh(fx.geos.crystal, fx.toon('#ffffff', { opacity: 0.7 }));
        innerC.scale.setScalar(0.55);
        innerC.position.y = 0.6;
        block.add(innerC);
        block.position.copy(origin).addScaledVector(fwd, 0.6);
        block.rotation.y = ry;

        let iceTrailT = 0;
        fx.add(block, 1.35, (dt, t) => {
            block.position.addScaledVector(fwd, 4.4 * dt);
            innerC.rotation.y += dt * 4;
            const env = t > 0.82 ? (1 - t) / 0.18 : 1.0;
            block.scale.setScalar(env);
            iceTrailT += dt;
            if (iceTrailT > 0.14) {
                iceTrailT = 0;
                fx.decal(block.position, { kind: 'frost', radius: 0.9, life: 2.4, opacity: 0.7 });
                fx.emitAlpha(block.position.clone().add(new THREE.Vector3(0, 0.3, 0)), { count: 3, frame: 2, color: '#b8f4ff', colorEnd: '#3c7cf5', speed: 3.5, up: 3, gravity: 10, size: 0.36, life: 0.45 });
            }
        }, () => {
            const p = block.position.clone();
            fx.particles(p.clone().add(new THREE.Vector3(0, 0.6, 0)), { count: 16, color: '#a8f0ff', speed: 7, up: 5, shape: 'shard', size: 0.55, life: 0.6 });
            fx.shockwave(p, { color: '#9eeeff', innerColor: '#ffffff', radius: 2.2, life: 0.4 });
        });

        fx.comicWord('FREEZE!', origin.clone().addScaledVector(fwd, 2.2).add(new THREE.Vector3(0, 2.4, 0)), '#b8f4ff', '#153d88', 1.2);
    },

    e(fx, ctx) {
        // 暴风雪域 (ULTIMATE) — Arena-Scale Winter Apocalypse! Blizzard Vortex + 16 Glacier Pillars + 8 Falling Icicle Spears + Frozen Rink!
        const center = ctx.casterPos.clone();

        // Phase 1: Dramatic Glacial Ascent & Freezing Flash
        fx.flash('#9eeeff', 0.34, 1.8);
        fx.shake(1.5, 0.42);
        fx.lightPulse(center.clone().add(new THREE.Vector3(0, 3.0, 0)), '#7ee8ff', 14, 24, 3.2);
        fx.shockwave(center, { color: '#7ee8ff', innerColor: '#ffffff', radius: 7.2, life: 0.72, heightRing: true });
        fx.shockwave(center, { color: '#3c7cf5', innerColor: '#b8f7ff', radius: 5.2, life: 0.58, additive: true });
        fx.glow(center.clone().add(new THREE.Vector3(0, 2.0, 0)), { color: '#c6f6ff', size: 7.5, life: 0.6 });
        fx.comicWord('暴风雪域!', center.clone().add(new THREE.Vector3(0, 3.6, 0)), '#dffaff', '#153d88', 1.6);

        // Frozen crystalline rink decal spanning r=6.8 across the arena!
        fx.decal(center, { kind: 'frost', radius: 6.8, life: 5.2, opacity: 0.85, spin: 0.12 });
        fx.decal(center, { kind: 'frost', radius: 4.0, life: 4.8, opacity: 0.7, spin: -0.25, yOffset: 0.045 });

        // Phase 2: Swirling Blizzard Wind-Vortex Dome (saturated frost-blue & cyan ribbons — zero white blowout!)
        const stormGroup = new THREE.Group();
        stormGroup.position.copy(center);

        const outerVortMat = fx.assets.makeVortexMaterial({ colorA: '#2466eb', colorB: '#8ae8ff', ink: '#102458', speed: 6.5, twist: 8.5, additive: false, opacity: 0.44 });
        const outerVort = new THREE.Mesh(fx.geos.funnel, outerVortMat);
        outerVort.position.y = 2.8;
        outerVort.scale.set(5.8, 5.6, 5.8);
        stormGroup.add(outerVort);

        const innerVortMat = fx.assets.makeVortexMaterial({ colorA: '#48b8ff', colorB: '#dffaff', ink: '#153d88', speed: -9.5, twist: 6.5, additive: false, opacity: 0.52 });
        const innerVort = new THREE.Mesh(fx.geos.funnel, innerVortMat);
        innerVort.position.y = 2.2;
        innerVort.scale.set(2.5, 4.4, 2.5);
        stormGroup.add(innerVort);

        // 16 Chunky Faceted Glacier Pillars erupting around perimeter (r=5.6)
        const pillars = [];
        for (let i = 0; i < 16; i++) {
            const ang = (i / 16) * Math.PI * 2;
            const rad = 5.2 + (i % 2) * 0.85;
            const ice = new THREE.Mesh(fx.geos.icicle, fx.toon(i % 2 ? '#68d4ff' : '#c4f4ff', { opacity: 0.92, emissive: '#2864d8', emissiveIntensity: 0.3 }));
            ice.position.set(Math.sin(ang) * rad, -0.3, Math.cos(ang) * rad);
            ice.rotation.set(Math.cos(ang) * 0.24, ang, -Math.sin(ang) * 0.24);
            const hSc = 0.95 + (i % 3) * 0.38;
            ice.scale.set(1.25, 0.05, 1.25);
            fx.outline(ice, 0.045, '#102458');
            stormGroup.add(ice);
            pillars.push({ mesh: ice, hSc, delay: (i / 16) * 0.35 });
        }

        let snowT = 0;
        fx.add(stormGroup, 3.4, (dt, t, age) => {
            outerVortMat.uniforms.uTime.value += dt;
            innerVortMat.uniforms.uTime.value += dt;
            const env = t < 0.1 ? t / 0.1 : (t > 0.82 ? (1 - t) / 0.18 : 1.0);
            outerVortMat.uniforms.uAlpha.value = 0.44 * env;
            innerVortMat.uniforms.uAlpha.value = 0.52 * env;

            pillars.forEach(p => {
                const grow = Math.max(0, Math.min(1, (age - p.delay) / 0.18));
                const sink = t > 0.82 ? (1 - (t - 0.82) / 0.18) : 1.0;
                p.mesh.scale.set(1.25 * sink, Math.max(0.02, p.hSc * grow * sink), 1.25 * sink);
            });

            // Hundreds of swirling blizzard snowflakes & cold mist puffs!
            snowT += dt;
            if (snowT > 0.038 && t < 0.88) {
                snowT = 0;
                for (let k = 0; k < 3; k++) {
                    const a = Math.random() * Math.PI * 2;
                    const rr = 0.6 + Math.random() * 6.0;
                    const sp = new THREE.Vector3(center.x + Math.cos(a) * rr, 0.6 + Math.random() * 5.0, center.z + Math.sin(a) * rr);
                    const tang = new THREE.Vector3(-Math.sin(a), -0.35, Math.cos(a));
                    fx.emitAdd(sp, { count: 4, frame: 3, color: '#ffffff', colorEnd: '#7ee8ff', speed: 6.5, up: -1.0, gravity: 1.5, size: 0.65, life: 0.85, dir: tang });
                }
                fx.emitAlpha(center.clone().add(new THREE.Vector3((Math.random() - 0.5) * 9, 0.5, (Math.random() - 0.5) * 9)), { count: 2, frame: 0, color: '#e6fbff', colorEnd: '#9eeeff', speed: 3.5, up: 1.5, gravity: 0.2, size: 1.1, sizeEnd: 2.0, life: 0.95, alpha: 0.42 });
            }
        });

        // Phase 3: 8 Colossal Sky-Falling Icicle Spears raining down & shattering across the zone!
        for (let i = 0; i < 8; i++) {
            const ang = (i / 8) * Math.PI * 2 + 0.3;
            const rad = 1.6 + (i % 3) * 1.75;
            const dropPos = new THREE.Vector3(center.x + Math.cos(ang) * rad, 0, center.z + Math.sin(ang) * rad);
            const startDelay = 0.25 + i * 0.28;

            fx.delay(startDelay, () => {
                fx.telegraph(dropPos.x, dropPos.z, 1.5, 0.36, '#7ee8ff');
                const spear = new THREE.Mesh(fx.geos.icicle, fx.toon('#c8f6ff', { emissive: '#58b4ff', emissiveIntensity: 0.5 }));
                spear.rotation.x = Math.PI;
                spear.scale.set(1.15, 1.55, 1.15);
                spear.position.set(dropPos.x, 12.5, dropPos.z);
                fx.outline(spear, 0.045, '#102458');
                let impacted = false;

                fx.add(spear, 0.72, (dt, t) => {
                    if (t < 0.5) {
                        const f = t / 0.5;
                        spear.position.y = THREE.MathUtils.lerp(12.5, 2.2, f * f);
                        spear.rotation.y += dt * 8;
                    } else {
                        if (!impacted) {
                            impacted = true;
                            spear.position.y = 1.8;
                            fx.starburst(dropPos.clone().add(new THREE.Vector3(0, 1.0, 0)), { colors: ['#102458', '#3c7cf5', '#e6fbff'], size: 3.0, life: 0.38 });
                            fx.shockwave(dropPos, { color: '#7ee8ff', innerColor: '#ffffff', radius: 2.8, life: 0.46 });
                            fx.particles(dropPos.clone().add(new THREE.Vector3(0, 0.6, 0)), { count: 16, color: '#b8f4ff', speed: 8.5, up: 6, shape: 'shard', size: 0.65, life: 0.6 });
                            fx.emitAdd(dropPos.clone().add(new THREE.Vector3(0, 0.8, 0)), { count: 18, frame: 3, color: '#ffffff', colorEnd: '#3c7cf5', speed: 7, up: 4, gravity: 2, size: 0.6, life: 0.55 });
                            fx.lightPulse(dropPos, '#9eeeff', 7.5, 12, 0.25);
                            fx.shake(1.1, 0.14);
                        }
                        const sink = 1 - (t - 0.5) / 0.5;
                        spear.scale.set(1.15 * sink, 1.55 * sink, 1.15 * sink);
                    }
                });
            });
        }
    },

    r(fx, ctx) {
        // 猛犸冲锋 — Heroic Sculpted Woolly Frost Mammoth Warrior charging 12u forward with frost stomps & shattered ice wake!
        const ry = ctx.ry;
        const fwd = new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry));
        const spawnPos = ctx.casterPos.clone().addScaledVector(fwd, -1.6);

        // Anticipation icy summon portal burst behind Blueberry
        fx.shockwave(spawnPos, { color: '#7ee8ff', innerColor: '#ffffff', radius: 3.4, life: 0.5, heightRing: true });
        fx.glow(spawnPos.clone().add(new THREE.Vector3(0, 1.8, 0)), { color: '#9eeeff', size: 5.5, life: 0.45 });
        fx.lightPulse(spawnPos, '#7ee8ff', 10, 16, 0.55);
        fx.comicWord('猛犸冲锋!', ctx.casterPos.clone().add(new THREE.Vector3(0, 3.0, 0)), '#c8f6ff', '#153d88', 1.45);
        fx.shake(1.45, 0.45);

        const mam = this._makeHeroicMammoth(fx);
        mam.group.position.copy(spawnPos);
        mam.group.rotation.y = ry;

        const speed = 13.5;
        const life = 0.95;
        let stepT = 0;

        fx.add(mam.group, life, (dt, t, age) => {
            mam.group.position.addScaledVector(fwd, speed * dt);
            const gallop = Math.sin(age * 24);
            mam.group.position.y = Math.abs(gallop) * 0.35;
            mam.body.rotation.x = gallop * 0.12;
            mam.trunk.rotation.x = -0.35 + Math.sin(age * 16) * 0.28;
            mam.legs.forEach((leg, li) => {
                const phase = (li < 2 ? 0 : Math.PI) + (li % 2 === 0 ? 0 : 0.4);
                leg.rotation.x = Math.sin(age * 24 + phase) * 0.65;
            });

            const env = t < 0.08 ? t / 0.08 : (t > 0.85 ? (1 - t) / 0.15 : 1.0);
            mam.group.scale.setScalar(1.22 * env);

            // Frost steam from trunk & thundering shattered ice stomps!
            stepT += dt;
            if (stepT > 0.07) {
                stepT = 0;
                const footP = mam.group.position.clone();
                footP.y = 0.04;
                fx.decal(footP, { kind: 'frost', radius: 1.55, life: 2.8, opacity: 0.72 });
                fx.particles(footP.clone().add(new THREE.Vector3(0, 0.4, 0)), { count: 7, color: '#9eeeff', speed: 6.5, up: 4.5, shape: 'shard', size: 0.52, life: 0.55 });
                fx.emitAdd(mam.group.position.clone().add(new THREE.Vector3(0, 1.5, 0)), { count: 8, frame: 3, color: '#ffffff', colorEnd: '#68d4ff', speed: 5, up: 3.5, gravity: 1.5, size: 0.65, life: 0.55 });
                fx.emitAlpha(footP.clone().add(new THREE.Vector3(0, 0.5, 0)), { count: 4, frame: 0, color: '#e6fbff', colorEnd: '#8ce8ff', speed: 4, up: 2.5, gravity: 0.5, size: 0.95, sizeEnd: 1.8, life: 0.65, alpha: 0.55 });
            }
        }, () => {
            // Massive freezing slam at end of charge!
            const endP = mam.group.position.clone();
            endP.y = 0.05;
            fx.shockwave(endP, { color: '#7ee8ff', innerColor: '#ffffff', radius: 4.5, life: 0.55, heightRing: true });
            fx.starburst(endP.clone().add(new THREE.Vector3(0, 1.6, 0)), { colors: ['#102458', '#3c7cf5', '#e6fbff'], size: 3.6, life: 0.45 });
            fx.particles(endP.clone().add(new THREE.Vector3(0, 1.0, 0)), { count: 24, color: '#b8f4ff', speed: 9.5, up: 7, shape: 'shard', size: 0.65, life: 0.7 });
            fx.lightPulse(endP, '#9eeeff', 10, 16, 0.4);
            fx.shake(1.5, 0.25);
        });
    },

    _makeHeroicMammoth(fx) {
        const group = new THREE.Group();
        const body = new THREE.Group();
        group.add(body);

        // Chunky woolly indigo-blue torso + frost hump
        const torso = new THREE.Mesh(fx.geos.sphere, fx.toon('#3468d8', { emissive: '#1e4ca8', emissiveIntensity: 0.28 }));
        torso.scale.set(1.25, 1.15, 1.75);
        torso.position.set(0, 1.35, 0);
        fx.outline(torso, 0.045, '#102458');
        body.add(torso);

        // Armored ice-crystal plates along spine!
        for (let i = 0; i < 4; i++) {
            const plate = new THREE.Mesh(fx.geos.icicle, fx.toon('#9eeeff', { emissive: '#48b8ff', emissiveIntensity: 0.55 }));
            plate.scale.set(0.45, 0.55 - i * 0.07, 0.55);
            plate.position.set(0, 2.25 - i * 0.14, 0.65 - i * 0.58);
            plate.rotation.x = -0.45;
            fx.outline(plate, 0.03, '#102458');
            body.add(plate);
        }

        // Woolly crowned head
        const head = new THREE.Mesh(fx.geos.sphere, fx.toon('#4c88ff', { emissive: '#2255b8', emissiveIntensity: 0.25 }));
        head.scale.set(0.95, 1.0, 1.05);
        head.position.set(0, 1.72, 1.48);
        fx.outline(head, 0.04, '#102458');
        body.add(head);

        // Big expressive woolly ears + glowing ice-cyan eyes
        for (const s of [-1, 1]) {
            const ear = new THREE.Mesh(fx.geos.sphere, fx.toon('#2d58be'));
            ear.scale.set(0.24, 0.72, 0.55);
            ear.position.set(s * 0.96, 1.78, 1.2);
            ear.rotation.z = s * -0.25;
            fx.outline(ear, 0.035, '#102458');
            body.add(ear);

            const eye = new THREE.Mesh(fx.geos.sphere, new THREE.MeshBasicMaterial({ color: '#e6fbff' }));
            eye.scale.setScalar(0.16);
            eye.position.set(s * 0.45, 1.9, 2.25);
            body.add(eye);

            // Sweeping curved ivory tusks!
            const tuskCurve = new THREE.CatmullRomCurve3([
                new THREE.Vector3(s * 0.48, 1.32, 2.05),
                new THREE.Vector3(s * 0.78, 1.15, 2.85),
                new THREE.Vector3(s * 0.62, 1.82, 3.25)
            ]);
            const tusk = new THREE.Mesh(new THREE.TubeGeometry(tuskCurve, 10, 0.15, 7, false), fx.toon('#fff8e6'));
            fx.outline(tusk, 0.03, '#102458');
            body.add(tusk);
        }

        // Articulated curling trunk
        const trunk = new THREE.Group();
        trunk.position.set(0, 1.5, 2.35);
        for (let i = 0; i < 6; i++) {
            const seg = new THREE.Mesh(fx.geos.sphere, fx.toon('#3c7cf5'));
            seg.scale.setScalar(0.32 - i * 0.032);
            seg.position.set(0, -i * 0.22 + (i > 3 ? (i - 3) * 0.25 : 0), i * 0.18);
            fx.outline(seg, 0.025, '#102458');
            trunk.add(seg);
        }
        body.add(trunk);

        // 4 Stomping legs with frost hooves
        const legs = [];
        [[-0.78, 0.95], [0.78, 0.95], [-0.78, -0.95], [0.78, -0.95]].forEach(([lx, lz]) => {
            const leg = new THREE.Group();
            leg.position.set(lx, 1.0, lz);
            const limb = new THREE.Mesh(fx.geos.box, fx.toon('#2d58be'));
            limb.scale.set(0.45, 1.05, 0.45);
            limb.position.y = -0.45;
            fx.outline(limb, 0.035, '#102458');
            leg.add(limb);
            const hoof = new THREE.Mesh(fx.geos.box, fx.toon('#9eeeff'));
            hoof.scale.set(0.52, 0.22, 0.52);
            hoof.position.y = -0.95;
            leg.add(hoof);
            body.add(leg);
            legs.push(leg);
        });

        return { group, body, trunk, legs };
    }
};
