import * as THREE from 'three';

/**
 * COCO (椰椰獭) — WATER / OCEAN ELEMENT FX
 * atk: 水浪击退 (Surging Foaming Water Orb -> Crown Splash + Wet Puddle)
 * q:   水龙卷   (Towering Helical Waterspout + Sculpted Translucent Aqua Water-Dragon)
 * e:   狂澜海啸 (Sky Whirlpool Charge -> Colossal Curling Tsunami Wave w/ Wooden Ship & Pink Octopus -> Abyssal Whirlpool)
 * r:   气泡监牢 (Giant Iridescent Fresnel Soap Bubble -> Floating Cage -> Explosive Pop)
 */

export const COCO_FX = {
    atk(fx, ctx) {
        // K1: Pressurized Ocean Jet + Giant Foaming Water Orb -> Sculpted 3D 6-Prong Splash Crown & Bouncing Water Spheres!
        const start = ctx.casterPos.clone().add(new THREE.Vector3(0, 1.25, 0));
        const tgtDist = ctx.targetPos ? THREE.MathUtils.clamp(ctx.casterPos.distanceTo(ctx.targetPos), 2.8, 6.2) : 4.5;

        // Anticipation foaming launch splash
        fx.shockwave(ctx.casterPos, { color: '#0088ff', innerColor: '#e6fcff', radius: 2.4, life: 0.38 });
        fx.emitAlpha(start, { count: 18, frame: 1, color: '#0096ff', colorEnd: '#e6fbff', speed: 6.0, up: 4.5, gravity: 13, size: 0.52, life: 0.42 });

        // Giant glossy surging ocean orb + swirling pressurized water jet wake + 6 orbiting droplets
        const proj = new THREE.Group();
        const orb = new THREE.Mesh(fx.geos.sphere, fx.toon('#0084ff', { opacity: 0.94, emissive: '#009eff', emissiveIntensity: 0.4 }));
        orb.scale.set(0.92, 0.86, 1.25);
        fx.outline(orb, 0.052, '#082c5c');
        proj.add(orb);

        const jetMat = fx.assets.makeVortexMaterial({ colorA: '#0074ee', colorB: '#d8fcff', ink: '#062248', speed: 12, twist: 7, additive: false, opacity: 0.92 });
        const jet = new THREE.Mesh(fx.geos.funnel, jetMat);
        jet.rotation.x = -Math.PI / 2;
        jet.position.z = -1.35;
        jet.scale.set(0.85, 2.6, 0.85);
        proj.add(jet);

        const foam = new THREE.Mesh(fx.geos.ring, fx.toon('#e8fcff', { double: true }));
        foam.scale.setScalar(1.18);
        foam.position.z = -0.15;
        proj.add(foam);

        const drops = [];
        for (let i = 0; i < 6; i++) {
            const d = new THREE.Mesh(fx.geos.sphere, fx.toon('#5cd8ff'));
            d.scale.setScalar(0.26);
            const a = (i / 6) * Math.PI * 2;
            d.position.set(Math.cos(a) * 1.05, Math.sin(a) * 0.9, -0.4 - i * 0.16);
            fx.outline(d, 0.03, '#082c5c');
            proj.add(d);
            drops.push(d);
        }

        fx.projectile({
            from: start,
            dir: ctx.ry,
            speed: 11.2,
            maxDist: tgtDist,
            mesh: proj,
            update: (dt, t, age) => {
                jetMat.uniforms.uTime.value += dt;
                foam.rotation.z += dt * 13;
                drops.forEach((d, i) => {
                    const a = age * 11 + (i / 6) * Math.PI * 2;
                    d.position.x = Math.cos(a) * 1.05;
                    d.position.y = Math.sin(a) * 0.88;
                });
                fx.emitAlpha(proj.position, { count: 4, frame: 1, color: '#0096ff', colorEnd: '#e6fbff', speed: 3.5, up: 3.2, gravity: 12, size: 0.52, life: 0.44 });
                if (Math.random() < 0.65) {
                    fx.emitAlpha(proj.position, { count: 2, frame: 4, color: '#b8f6ff', colorEnd: '#ffffff', speed: 2.2, up: 3.0, gravity: -1.6, size: 0.56, life: 0.58 });
                }
            },
            onArrive: (hitPos) => {
                const gPos = new THREE.Vector3(hitPos.x, 0.04, hitPos.z);
                // Sculpted 3D 6-Prong Ocean Splash Crown (unmistakably watery, zero generic white starburst!)
                const crown = new THREE.Group();
                crown.position.copy(gPos);
                const cMat = fx.assets.makeVortexMaterial({ colorA: '#0074ee', colorB: '#e6fcff', ink: '#062248', speed: 10, twist: 6, additive: false, opacity: 0.92 });
                const baseCol = new THREE.Mesh(fx.geos.funnel, cMat);
                baseCol.position.y = 1.15;
                baseCol.scale.set(1.55, 2.3, 1.55);
                crown.add(baseCol);
                for (let k = 0; k < 6; k++) {
                    const a = (k / 6) * Math.PI * 2;
                    const petal = new THREE.Mesh(fx.geos.cone, fx.toon(k % 2 ? '#1898ff' : '#8ceeff', { opacity: 0.94 }));
                    petal.position.set(Math.cos(a) * 1.35, 1.45, Math.sin(a) * 1.35);
                    petal.scale.set(0.55, 1.65, 0.55);
                    petal.rotation.set(Math.sin(a) * 0.55, -a, -Math.cos(a) * 0.55);
                    fx.outline(petal, 0.04, '#082c5c');
                    crown.add(petal);
                    const puff = new THREE.Mesh(fx.geos.sphere, fx.toon('#eefdff'));
                    puff.position.set(Math.cos(a) * 1.65, 2.05, Math.sin(a) * 1.65);
                    puff.scale.setScalar(0.38);
                    fx.outline(puff, 0.032, '#082c5c');
                    crown.add(puff);
                }
                fx.add(crown, 0.52, (dt, t) => {
                    cMat.uniforms.uTime.value += dt;
                    const pop = t < 0.2 ? t / 0.2 : 1 - (t - 0.2) / 0.8;
                    crown.scale.set(1 + t * 0.35, Math.max(0.05, pop), 1 + t * 0.35);
                    crown.rotation.y += dt * 3.5;
                });

                fx.shockwave(gPos, { color: '#0088ff', innerColor: '#ffffff', radius: 3.4, life: 0.5, heightRing: true });
                fx.decal(gPos, { kind: 'puddle', radius: 2.7, life: 3.0, opacity: 0.88 });
                fx.emitAlpha(hitPos, { count: 48, frame: 1, color: '#0090ff', colorEnd: '#ffffff', speed: 10.5, up: 8.5, gravity: 16, size: 0.72, life: 0.68, bounce: true });
                fx.emitAlpha(hitPos, { count: 24, frame: 4, color: '#9eeeff', colorEnd: '#ffffff', speed: 6.5, up: 6.5, gravity: -1.6, size: 0.72, life: 0.85 });
                fx.particles(hitPos, { shape: 'sphere', count: 16, color: '#28c4ff', speed: 9.5, up: 8.5, gravity: 17, size: 0.36, life: 0.66, bounce: true });
                fx.lightPulse(hitPos, '#48d0ff', 9.0, 14, 0.36);
                fx.shake(0.95, 0.14);
            }
        });
        fx.comicWord('SPLASH!!', start.clone().add(new THREE.Vector3(0, 1.3, 0)), '#8ceeff', '#083268', 0.95);
    },

    q(fx, ctx) {
        // 水龙卷 — Towering Spiraling Waterspout + Translucent Sculpted Aqua Water-Dragon orbiting around it!
        const origin = ctx.casterPos.clone();
        const ry = ctx.ry;
        const fwd = new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry));

        // 1. Anticipation bubbling geyser burst
        fx.shockwave(origin, { color: '#29b6ff', innerColor: '#ffffff', radius: 2.8, life: 0.45, heightRing: true });
        fx.decal(origin, { kind: 'whirlpool', radius: 1.8, life: 2.5, opacity: 0.75, spin: 4.5 });
        fx.lightPulse(origin, '#38c8ff', 8.0, 14, 1.5);
        fx.shake(1.0, 0.22);
        fx.comicWord('水龙卷!', origin.clone().add(new THREE.Vector3(0, 2.7, 0)), '#8ce8ff', '#0e437a', 1.28);

        // 2. Towering Helical Waterspout Group
        const spout = new THREE.Group();
        spout.position.copy(origin);

        const outerMat = fx.assets.makeVortexMaterial({ colorA: '#0068e4', colorB: '#a8f6ff', ink: '#062248', speed: 8.5, twist: 9.5, additive: false, opacity: 0.95 });
        const outerFunnel = new THREE.Mesh(fx.geos.funnel, outerMat);
        outerFunnel.position.y = 2.65;
        outerFunnel.scale.set(2.15, 5.3, 2.15);
        spout.add(outerFunnel);

        const foamMat = fx.assets.makeVortexMaterial({ colorA: '#28c4ff', colorB: '#ffffff', ink: '#0a3a78', speed: 12.5, twist: 6.5, additive: false, opacity: 0.88 });
        const innerFunnel = new THREE.Mesh(fx.geos.funnel, foamMat);
        innerFunnel.position.y = 2.4;
        innerFunnel.scale.set(1.3, 4.8, 1.3);
        spout.add(innerFunnel);

        // Foaming base collar & orbiting splash rings
        const rings = [];
        for (let i = 0; i < 4; i++) {
            const rm = new THREE.Mesh(fx.geos.ring, fx.toon(i % 2 ? '#e6fbff' : '#35b8ff', { opacity: 0.85, double: true }));
            rm.rotation.x = Math.PI / 2 + (i % 2 ? 0.16 : -0.16);
            rm.position.y = 0.4 + i * 1.15;
            rm.scale.setScalar(1.0 + i * 0.36);
            spout.add(rm);
            rings.push(rm);
        }

        // Translucent Sculpted Water Dragon spiraling up the waterspout (gen-2 Lv3+ signature!)
        const dragon = this._makeWaterDragon(fx);
        spout.add(dragon.group);

        const speed = 7.2;
        const life = 1.55;
        let wakeT = 0;

        fx.add(spout, life, (dt, t, age) => {
            spout.position.addScaledVector(fwd, speed * dt);
            outerMat.uniforms.uTime.value += dt;
            foamMat.uniforms.uTime.value += dt;
            rings.forEach((r, idx) => { r.rotation.z += dt * (9 + idx * 3) * (idx % 2 ? 1 : -1); });

            // Spiral water dragon around the waterspout
            const dAng = age * 7.2;
            dragon.segments.forEach((seg, si) => {
                const a = dAng - si * 0.42;
                const rad = 1.25 + (1 - si / dragon.segments.length) * 0.55;
                const y = 3.2 - si * 0.26 + Math.sin(age * 8 + si) * 0.16;
                seg.position.set(Math.cos(a) * rad, Math.max(0.4, y), Math.sin(a) * rad);
                seg.rotation.y = -a + Math.PI;
            });

            const env = t < 0.1 ? t / 0.1 : (t > 0.84 ? (1 - t) / 0.16 : 1.0);
            spout.scale.setScalar(env);

            wakeT += dt;
            if (wakeT > 0.06) {
                wakeT = 0;
                const p = spout.position.clone();
                fx.emitAlpha(p.clone().add(new THREE.Vector3(0, 1.8, 0)), { count: 6, frame: 1, color: '#38c0ff', colorEnd: '#ffffff', speed: 6.5, up: 5.5, gravity: 14, size: 0.48, life: 0.58, bounce: true });
                fx.emitAlpha(p.clone().add(new THREE.Vector3(0, 2.8, 0)), { count: 4, frame: 4, color: '#b8f4ff', colorEnd: '#ffffff', speed: 4.5, up: 4, gravity: -1.5, size: 0.52, life: 0.7 });
                if (Math.random() < 0.55) {
                    fx.decal(p, { kind: 'puddle', radius: 1.45, life: 2.5, opacity: 0.72 });
                }
            }
        });
    },

    e(fx, ctx) {
        // 狂澜海啸 (ULTIMATE) — Phase 1: Overhead Sky Whirlpool Charge -> Phase 2: COLOSSAL Curling Tsunami Wave w/ Wooden Ship & Pink Octopus -> Phase 3: Abyssal Whirlpool!
        const origin = ctx.casterPos.clone();
        const ry = ctx.ry;
        const fwd = new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry));
        const right = new THREE.Vector3(Math.cos(ry), 0, -Math.sin(ry));

        // --- Phase 1 (0.0s - 0.75s): Swirling Sky Whirlpool gathering oceans above Coco! ---
        fx.flash('#38c8ff', 0.28, 2.0);
        fx.shake(1.2, 0.35);
        fx.lightPulse(origin.clone().add(new THREE.Vector3(0, 3.0, 0)), '#38c8ff', 12, 20, 1.2);
        fx.comicWord('狂澜海啸!', origin.clone().add(new THREE.Vector3(0, 3.6, 0)), '#8ce8ff', '#0e437a', 1.6);

        const skyWhirl = new THREE.Group();
        skyWhirl.position.copy(origin).add(new THREE.Vector3(0, 3.1, 0));
        const skyMat = fx.assets.makeVortexMaterial({ colorA: '#0e74e4', colorB: '#dffbff', ink: '#0a2b58', speed: 10, twist: 8, additive: false, opacity: 0.9 });
        const skyCone = new THREE.Mesh(fx.geos.funnel, skyMat);
        skyCone.scale.set(2.4, 2.6, 2.4);
        skyWhirl.add(skyCone);
        const skyDisc = new THREE.Mesh(fx.geos.plane, new THREE.MeshBasicMaterial({ map: fx.assets.getDecalTexture('whirlpool'), transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }));
        skyDisc.rotation.x = -Math.PI / 2;
        skyDisc.position.y = 1.2;
        skyDisc.scale.setScalar(5.5);
        skyWhirl.add(skyDisc);

        let chargeEmit = 0;
        fx.add(skyWhirl, 0.75, (dt, t) => {
            skyMat.uniforms.uTime.value += dt;
            skyDisc.rotation.z -= dt * 9;
            const sc = t < 0.75 ? THREE.MathUtils.lerp(0.3, 1.35, t / 0.75) : THREE.MathUtils.lerp(1.35, 0.1, (t - 0.75) / 0.25);
            skyWhirl.scale.setScalar(sc);
            chargeEmit += dt;
            if (chargeEmit > 0.05) {
                chargeEmit = 0;
                fx.emitAlpha(skyWhirl.position, { count: 6, frame: 1, color: '#38c0ff', colorEnd: '#ffffff', speed: 6, up: 2, gravity: 15, size: 0.46, life: 0.5 });
            }
        });

        // Ground telegraph for lingering whirlpool destination
        const whirlCenter = origin.clone().addScaledVector(fwd, 7.0);
        fx.telegraph(whirlCenter.x, whirlCenter.z, 2.8, 1.35, '#1e90ff');

        // --- Phase 2 (0.55s - 1.75s): COLOSSAL 9.5u-wide, 4.8u-tall Curling Tsunami Wave w/ Wooden Ship & Octopus! ---
        fx.delay(0.55, () => {
            fx.shake(1.6, 0.65);
            fx.flash('#8ce8ff', 0.26, 2.2);
            fx.shockwave(origin, { color: '#1e90ff', innerColor: '#ffffff', radius: 6.5, life: 0.6, heightRing: true });

            const waveGroup = new THREE.Group();
            waveGroup.position.copy(origin);
            waveGroup.rotation.y = ry;

            // Main sculpted curling Hokusai/crayon wave wall (10u wide, 4.7u tall!) with animated surf shader!
            const waveShaderMat = fx.assets.makeWaveMaterial();
            const waveMain = new THREE.Mesh(fx.geos.waveWall, waveShaderMat);
            waveMain.scale.set(5.0, 4.6, 3.3);
            fx.outline(waveMain, 0.035, '#0a2b58');
            waveGroup.add(waveMain);

            // Second layered turquoise surf wave underneath
            const waveSub = new THREE.Mesh(fx.geos.waveWall, fx.toon('#48d4ff', { opacity: 0.82, double: true }));
            waveSub.scale.set(4.5, 3.0, 2.6);
            waveSub.position.set(0, 0, 1.15);
            waveGroup.add(waveSub);

            // Frothy white curling crest puffs along the entire lip of the wave!
            const foamPuffs = [];
            for (let i = 0; i < 15; i++) {
                const u = (i / 14) - 0.5;
                const puff = new THREE.Mesh(fx.geos.sphere, fx.toon('#f2fdff', { emissive: '#c8f6ff', emissiveIntensity: 0.45 }));
                const arch = 1.0 - Math.pow(u * 1.6, 2) * 0.24;
                puff.position.set(u * 9.2, 4.15 * arch + Math.sin(i * 1.7) * 0.22, 1.85 + Math.cos(u * Math.PI) * 0.75);
                const ps = 0.72 + (i % 3) * 0.22;
                puff.scale.set(ps * 1.25, ps * 0.85, ps);
                fx.outline(puff, 0.038, '#0e3564');
                waveGroup.add(puff);
                foamPuffs.push(puff);
            }

            // Detailed Crayon Wooden Sailing Ship riding PROUDLY HIGH ON THE CREST (visible from front AND back!)
            const ship = this._makeCrayonShip(fx);
            ship.scale.setScalar(1.32);
            ship.position.set(2.35, 3.95, 0.65);
            ship.rotation.set(-0.24, -0.55, -0.22);
            waveGroup.add(ship);

            // Giant Coral-Pink Octopus + Curling Tentacles bursting UP OVER THE WAVE CREST (visible from every angle!)
            const octo = this._makeOctopus(fx);
            octo.group.scale.setScalar(1.32);
            octo.group.position.set(-2.55, 3.75, 0.85);
            octo.group.rotation.y = Math.PI * 0.75;
            waveGroup.add(octo.group);

            const sweepDist = 14.0;
            const sweepDur = 1.1;
            let sprayT = 0;

            fx.add(waveGroup, sweepDur, (dt, t, age) => {
                waveShaderMat.uniforms.uTime.value += dt;
                waveGroup.position.addScaledVector(fwd, (sweepDist / sweepDur) * dt);
                const rise = t < 0.14 ? t / 0.14 : (t > 0.82 ? (1 - t) / 0.18 : 1.0);
                waveGroup.scale.set(1.0, Math.max(0.05, rise), 1.0);
                ship.rotation.z = -0.18 + Math.sin(age * 10) * 0.18;
                ship.rotation.x = -0.22 + Math.cos(age * 8) * 0.12;
                octo.tentacles.forEach((tn, idx) => { tn.rotation.z = Math.sin(age * 14 + idx) * 0.42; });
                foamPuffs.forEach((pf, idx) => { pf.rotation.x += dt * 7; pf.position.y += Math.sin(age * 14 + idx) * dt * 0.6; });

                sprayT += dt;
                if (sprayT > 0.035) {
                    sprayT = 0;
                    for (let s = -1; s <= 1; s++) {
                        const wp = waveGroup.position.clone().addScaledVector(right, s * 3.1).addScaledVector(fwd, 1.8);
                        wp.y = 1.2 + Math.random() * 2.5;
                        fx.emitAlpha(wp, { count: 4, frame: 1, color: '#48d4ff', colorEnd: '#ffffff', speed: 7.5, up: 6.5, gravity: 15, size: 0.58, life: 0.62, bounce: true });
                        fx.emitAlpha(wp, { count: 2, frame: 4, color: '#d6faff', colorEnd: '#ffffff', speed: 4.5, up: 4.5, gravity: -1.5, size: 0.56, life: 0.8 });
                    }
                    fx.decal(waveGroup.position.clone().addScaledVector(right, (Math.random() - 0.5) * 5.0), { kind: 'puddle', radius: 2.0, life: 3.0, opacity: 0.65 });
                }
            });
        });

        // --- Phase 3 (1.3s - 3.6s): Lingering Giant Swirling Abyssal Whirlpool! ---
        fx.delay(1.3, () => {
            fx.decal(whirlCenter, { kind: 'whirlpool', radius: 3.4, life: 2.5, opacity: 0.92, spin: -4.2 });
            fx.shockwave(whirlCenter, { color: '#1e90ff', innerColor: '#ffffff', radius: 3.6, life: 0.55 });
            fx.lightPulse(whirlCenter, '#29b6ff', 9.0, 14, 2.2);

            const poolGroup = new THREE.Group();
            poolGroup.position.copy(whirlCenter);
            const vMat = fx.assets.makeVortexMaterial({ colorA: '#0d6ad8', colorB: '#e6fbff', ink: '#0a2b58', speed: -9, twist: 8, additive: false, opacity: 0.82 });
            const funnel = new THREE.Mesh(fx.geos.funnel, vMat);
            funnel.position.y = 0.7;
            funnel.scale.set(2.8, 1.4, 2.8);
            poolGroup.add(funnel);

            let pEmit = 0;
            fx.add(poolGroup, 2.3, (dt, t) => {
                vMat.uniforms.uTime.value += dt;
                const env = t < 0.1 ? t / 0.1 : (t > 0.8 ? (1 - t) / 0.2 : 1.0);
                vMat.uniforms.uAlpha.value = 0.82 * env;
                poolGroup.scale.setScalar(env);
                pEmit += dt;
                if (pEmit > 0.06 && t < 0.85) {
                    pEmit = 0;
                    const a = Math.random() * Math.PI * 2;
                    const rr = 1.8 + Math.random() * 1.4;
                    const sp = new THREE.Vector3(whirlCenter.x + Math.cos(a) * rr, 0.35, whirlCenter.z + Math.sin(a) * rr);
                    const inward = new THREE.Vector3(-Math.cos(a) - Math.sin(a) * 0.8, 0.5, -Math.sin(a) + Math.cos(a) * 0.8).normalize();
                    fx.emitAlpha(sp, { count: 4, frame: 1, color: '#48d4ff', colorEnd: '#ffffff', speed: 5.5, up: 1.5, gravity: 6, size: 0.42, life: 0.5, dir: inward });
                }
            });
        });
    },

    r(fx, ctx) {
        // 气泡监牢 (J3 5x-gen-2 Colossal) — Giant 3x+ Pet-Sized Iridescent Bubble Dome, 6 Towering Splash Pillars, 4 Bursting Water Rings, Droplet Storm & Screen-Filling Pop!
        const origin = ctx.casterPos.clone();
        const start = origin.clone().add(new THREE.Vector3(0, 1.75, 0));
        const ry = ctx.ry;
        const fwd = new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry));
        const tgtDist = ctx.targetPos ? THREE.MathUtils.clamp(origin.distanceTo(ctx.targetPos), 3.2, 8.0) : 6.2;

        // 1. Explosive Ocean Launch Anticipation
        fx.flash('#58dcff', 0.18, 2.6);
        fx.shockwave(origin, { color: '#0096ff', innerColor: '#ffffff', radius: 4.6, life: 0.52, heightRing: true });
        fx.decal(origin, { kind: 'whirlpool', radius: 3.2, life: 2.6, opacity: 0.85, spin: 5.5 });
        fx.lightPulse(start, '#48dcff', 14.0, 24, 1.0);
        fx.shake(1.25, 0.25);
        fx.emitAlpha(start, { count: 36, frame: 1, color: '#0096ff', colorEnd: '#e6fbff', speed: 8.5, up: 7.5, gravity: 15, size: 0.68, life: 0.68, bounce: true });
        fx.emitAlpha(start, { count: 30, frame: 4, color: '#9ef2ff', colorEnd: '#ffffff', speed: 6.8, up: 6.2, gravity: -1.8, size: 0.78, life: 1.0 });
        fx.emitAdd(start, { count: 20, frame: 2, color: '#80f0ff', colorEnd: '#ffffff', speed: 7.5, up: 5.5, gravity: 2, size: 0.75, life: 0.58 });
        fx.comicWord('气泡监牢!!', start.clone().add(new THREE.Vector3(0, 2.8, 0)), '#c4f8ff', '#0a3670', 1.72);

        // 2. Colossal 3x+ Pet-Sized Iridescent Fresnel Bubble Dome (6.3u -> 8.4u diameter!) + 4 Bursting Water Rings + 14 Rainbow Mini-Bubbles
        const bubGroup = new THREE.Group();
        bubGroup.position.copy(start);

        const baseRadius = 3.05; // swells to ~4.2u radius (8.4u diameter — 3.4x+ the pet size!)
        const bubMat = fx.assets.makeBubbleMaterial({ tint: '#0090ff', rim: '#c4f8ff', opacity: 0.94 });
        const mainBub = new THREE.Mesh(fx.geos.sphere, bubMat);
        mainBub.scale.setScalar(baseRadius);
        bubGroup.add(mainBub);

        // Inner refractive ocean-prism dome for vivid multi-layer depth
        const innerBubMat = fx.assets.makeBubbleMaterial({ tint: '#1c78ff', rim: '#ff96e4', opacity: 0.7 });
        const innerBub = new THREE.Mesh(fx.geos.sphereLow, innerBubMat);
        innerBub.scale.setScalar(baseRadius * 0.8);
        bubGroup.add(innerBub);

        // Bold crayon comic ink silhouette ring around the massive dome
        const rimRing = new THREE.Mesh(fx.geos.ring, new THREE.MeshBasicMaterial({ color: '#082c5c', transparent: true, opacity: 0.85, side: THREE.DoubleSide }));
        rimRing.scale.setScalar(baseRadius * 1.05);
        bubGroup.add(rimRing);

        // 4 Huge Counter-Rotating Bursting Shader Water Rings wrapping the Bubble Dome!
        const waterRings = [];
        const ringConfigs = [
            { a: '#0064e0', b: '#9ef4ff', ink: '#062248', sc: 3.95, tiltX: 0.34, tiltZ: 0.22, spd: 9.5 },
            { a: '#009eff', b: '#ffffff', ink: '#0a3872', sc: 4.55, tiltX: -0.52, tiltZ: 0.44, spd: -11.5 },
            { a: '#24ccff', b: '#d6fcff', ink: '#082c5c', sc: 3.55, tiltX: 0.78, tiltZ: -0.56, spd: 13.0 },
            { a: '#007ef0', b: '#ffe0fa', ink: '#062248', sc: 4.95, tiltX: -0.82, tiltZ: -0.35, spd: -10.0 }
        ];
        ringConfigs.forEach((rc) => {
            const wMat = fx.assets.makeVortexMaterial({ colorA: rc.a, colorB: rc.b, ink: rc.ink, speed: rc.spd, twist: 8.0, additive: false, opacity: 0.94 });
            const wr = new THREE.Mesh(fx.geos.ring, wMat);
            wr.scale.setScalar(rc.sc);
            wr.rotation.set(Math.PI / 2 + rc.tiltX, 0, rc.tiltZ);
            bubGroup.add(wr);
            waterRings.push({ mesh: wr, mat: wMat, cfg: rc });
        });

        // Spiraling Water-Vortex Prison Cage Veil (erupts around the dome during trap phase!)
        const cageVortexMat = fx.assets.makeVortexMaterial({ colorA: '#0070ee', colorB: '#d0fcff', ink: '#062248', speed: 10.5, twist: 9.0, additive: false, opacity: 0.0 });
        const cageVortex = new THREE.Mesh(fx.geos.funnel, cageVortexMat);
        cageVortex.scale.set(3.5, 6.0, 3.5);
        cageVortex.position.y = -0.35;
        bubGroup.add(cageVortex);

        // 14 Giant Orbiting Pastel-Rainbow Soap Bubbles
        const miniTints = ['#28c8ff', '#ff8cd4', '#70ffd0', '#c09eff', '#58e4ff', '#ffe478'];
        const minis = [];
        for (let i = 0; i < 14; i++) {
            const mMat = fx.assets.makeBubbleMaterial({ tint: miniTints[i % miniTints.length], rim: '#ffffff', opacity: 0.9 });
            const mb = new THREE.Mesh(fx.geos.sphereLow, mMat);
            mb.scale.setScalar(0.52 + (i % 4) * 0.16);
            bubGroup.add(mb);
            minis.push({
                mesh: mb,
                mat: mMat,
                a: (i / 14) * Math.PI * 2,
                r: 3.55 + (i % 3) * 0.58,
                y: ((i % 7) - 3) * 0.55
            });
        }

        const flyTime = 0.54;
        const trapTime = 0.92;
        const speed = tgtDist / flyTime;
        let trailT = 0;
        let ringPulseT = 0;
        let trapped = false;

        // Helper: spawn a crown of towering 3D water splash pillars around a center!
        const spawnSplashPillars = (centerPos, count, radius, height, dur) => {
            const pGroup = new THREE.Group();
            pGroup.position.set(centerPos.x, 0, centerPos.z);
            const pMats = [];
            const pillars = [];
            for (let i = 0; i < count; i++) {
                const a = (i / count) * Math.PI * 2 + 0.25;
                const holder = new THREE.Group();
                holder.position.set(Math.cos(a) * radius, 0, Math.sin(a) * radius);
                holder.rotation.y = -a;
                const pm = fx.assets.makeVortexMaterial({ colorA: '#0078f0', colorB: '#e4fcff', ink: '#062248', speed: 12.0 * (i % 2 ? 1 : -1), twist: 7.0, additive: false, opacity: 0.92 });
                pMats.push(pm);
                const col = new THREE.Mesh(fx.geos.funnel, pm);
                col.position.y = height * 0.5;
                col.scale.set(0.76, height, 0.76);
                holder.add(col);
                // Sculpted cluster of 4 bubbly seafoam splash puffs atop each geyser!
                const puffOffsets = [
                    [0, height * 0.98, 0, 0.44],
                    [0.34, height * 0.88, 0.16, 0.34],
                    [-0.32, height * 0.86, 0.22, 0.32],
                    [0.05, height * 0.84, -0.34, 0.34]
                ];
                puffOffsets.forEach(([px, py, pz, pr]) => {
                    const puff = new THREE.Mesh(fx.geos.sphere, fx.toon('#eefdff', { emissive: '#80ecff', emissiveIntensity: 0.42 }));
                    puff.position.set(px, py, pz);
                    puff.scale.set(pr * 1.15, pr * 0.92, pr * 1.15);
                    fx.outline(puff, 0.036, '#0a3468');
                    holder.add(puff);
                });
                // Swirling foam collar ring near base of pillar
                const collar = new THREE.Mesh(fx.geos.ring, fx.toon('#c8f8ff', { opacity: 0.85, double: true }));
                collar.rotation.x = Math.PI / 2;
                collar.position.y = 0.22;
                collar.scale.setScalar(0.95);
                holder.add(collar);
                // Tilt outward dramatically like erupting geysers!
                holder.rotation.z = -0.22;
                pGroup.add(holder);
                pillars.push(holder);
            }
            fx.add(pGroup, dur, (dt, t) => {
                pMats.forEach(m => { m.uniforms.uTime.value += dt; });
                const rise = t < 0.16 ? (t / 0.16) : (t > 0.74 ? (1 - t) / 0.26 : 1.0);
                const eased = Math.sin(Math.min(1, rise) * Math.PI * 0.5);
                pGroup.scale.set(1.0 + t * 0.22, Math.max(0.05, eased), 1.0 + t * 0.22);
                pGroup.rotation.y += dt * 1.1;
            });
        };

        fx.add(bubGroup, flyTime + trapTime, (dt, t, age) => {
            bubMat.uniforms.uTime.value += dt;
            innerBubMat.uniforms.uTime.value += dt * 1.5;
            cageVortexMat.uniforms.uTime.value += dt;
            if (fx.camera) rimRing.lookAt(fx.camera.position);

            let swell = 1.0;
            if (age < flyTime) {
                bubGroup.position.addScaledVector(fwd, speed * dt);
                bubGroup.position.y = 2.0 + Math.sin(age * 11) * 0.35;
                swell = 0.82 + (age / flyTime) * 0.32;
                cageVortexMat.uniforms.uAlpha.value = 0.0;
            } else {
                // Phase 3: Colossal 3x+ Pet-Sized Bubble Prison Dome + 6 Towering Splash Pillars + Pulsing Burst Rings!
                const tp = (age - flyTime) / trapTime;
                if (!trapped) {
                    trapped = true;
                    const gTrap = new THREE.Vector3(bubGroup.position.x, 0.04, bubGroup.position.z);
                    fx.shockwave(gTrap, { color: '#0090ff', innerColor: '#ffffff', radius: 6.4, life: 0.6, heightRing: true });
                    fx.shockwave(gTrap, { color: '#80f4ff', innerColor: '#ffffff', radius: 4.5, life: 0.45 });
                    fx.decal(gTrap, { kind: 'whirlpool', radius: 5.4, life: 3.0, opacity: 0.92, spin: -5.5 });
                    fx.decal(gTrap, { kind: 'puddle', radius: 5.8, life: 4.0, opacity: 0.82 });
                    fx.lightPulse(bubGroup.position, '#5ce4ff', 16, 26, trapTime);
                    fx.shake(1.35, 0.25);

                    // 6 Towering Water Splash Pillars erupting around the giant Bubble Dome!
                    spawnSplashPillars(gTrap, 6, 3.35, 5.4, trapTime + 0.12);

                    // Immediate droplet storm eruption
                    fx.emitAlpha(gTrap.clone().add(new THREE.Vector3(0, 0.8, 0)), { count: 48, frame: 1, color: '#0090ff', colorEnd: '#ffffff', speed: 11.0, up: 10.5, gravity: 16, size: 0.78, life: 0.78, bounce: true });
                    fx.emitAlpha(bubGroup.position, { count: 36, frame: 4, color: '#aef4ff', colorEnd: '#ffffff', speed: 8.5, up: 7.5, gravity: -2.0, size: 0.88, life: 1.05 });
                    fx.particles(gTrap.clone().add(new THREE.Vector3(0, 1.0, 0)), { shape: 'sphere', count: 14, color: '#28c4ff', speed: 9.5, up: 9.5, gravity: 18, size: 0.34, life: 0.78, bounce: true });
                }
                bubGroup.position.y = 2.35 + Math.sin(tp * Math.PI * 0.85) * 1.65;
                swell = 1.18 + tp * 0.24 + Math.sin(age * 30) * 0.06;
                cageVortexMat.uniforms.uAlpha.value = 0.86 * Math.sin(tp * Math.PI);

                // Periodic pulsing shockwave rings bursting outward from the trapped dome!
                ringPulseT += dt;
                if (ringPulseT > 0.26 && tp < 0.85) {
                    ringPulseT = 0;
                    const gNow = new THREE.Vector3(bubGroup.position.x, 0.05, bubGroup.position.z);
                    fx.shockwave(gNow, { color: '#24c4ff', innerColor: '#ffffff', radius: 5.6, life: 0.42, heightRing: true });
                }
            }

            mainBub.scale.setScalar(baseRadius * swell);
            innerBub.scale.setScalar(baseRadius * 0.8 * swell);
            rimRing.scale.setScalar(baseRadius * 1.05 * swell);
            cageVortex.scale.set(3.4 * swell, 5.8, 3.4 * swell);

            waterRings.forEach((wr, idx) => {
                wr.mat.uniforms.uTime.value += dt;
                wr.mesh.rotation.z += dt * (5.6 + idx * 2.3) * (idx % 2 ? -1 : 1);
                wr.mesh.rotation.y += dt * (2.8 + idx * 1.0);
                wr.mesh.scale.setScalar(wr.cfg.sc * swell);
            });

            minis.forEach((m, i) => {
                m.mat.uniforms.uTime.value += dt;
                const a = m.a + age * (4.6 + i * 0.35);
                const rr = m.r * swell;
                m.mesh.position.set(Math.cos(a) * rr, m.y * swell + Math.sin(age * 7.5 + i) * 0.35, Math.sin(a) * rr);
            });

            // Continuous swirling droplet storm + shimmering soap bubbles!
            trailT += dt;
            if (trailT > 0.025) {
                trailT = 0;
                const emitRad = baseRadius * swell * 0.92;
                const ang = Math.random() * Math.PI * 2;
                const ringPt = bubGroup.position.clone().add(new THREE.Vector3(Math.cos(ang) * emitRad, (Math.random() - 0.35) * 2.6, Math.sin(ang) * emitRad));
                fx.emitAlpha(ringPt, { count: 7, frame: 1, color: '#0096ff', colorEnd: '#e6fbff', speed: 7.2, up: 6.2, gravity: 14, size: 0.68, life: 0.68, bounce: true });
                fx.emitAlpha(ringPt, { count: 6, frame: 4, color: '#a8f4ff', colorEnd: '#ffffff', speed: 5.2, up: 5.2, gravity: -1.8, size: 0.78, life: 0.92 });
                fx.emitAdd(ringPt, { count: 4, frame: 2, color: '#80f0ff', colorEnd: '#ffffff', speed: 5.5, up: 4.5, gravity: 0, size: 0.72, life: 0.55 });
            }
        }, () => {
            // 4. SCREEN-FILLING COLOSSAL EXPLOSIVE POP!
            const popPos = bubGroup.position.clone();
            const gPos = new THREE.Vector3(popPos.x, 0.05, popPos.z);
            fx.flash('#78ecff', 0.42, 2.2);
            fx.starburst(popPos, { colors: ['#062248', '#0090ff', '#ffffff'], size: 9.5, life: 0.54 });
            fx.starburst(popPos.clone().add(new THREE.Vector3(0, 0.4, 0)), { colors: ['#0c4ca0', '#48e4ff', '#ffffff'], size: 7.2, life: 0.42 });
            fx.glow(popPos, { color: '#80f4ff', size: 13.0, life: 0.48 });

            // Triple expanding ocean shockwaves + 8 exploding outer geyser pillars!
            fx.shockwave(gPos, { color: '#0088ff', innerColor: '#ffffff', radius: 8.8, life: 0.65, heightRing: true });
            fx.shockwave(gPos, { color: '#58e4ff', innerColor: '#ffffff', radius: 6.4, life: 0.52, heightRing: true });
            fx.shockwave(gPos, { color: '#d0fcff', innerColor: '#ffffff', radius: 4.4, life: 0.4 });
            spawnSplashPillars(gPos, 8, 4.4, 6.4, 0.72);

            // Massive ocean puddle + swirling abyssal whirlpool decals
            fx.decal(gPos, { kind: 'puddle', radius: 6.2, life: 4.2, opacity: 0.9 });
            fx.decal(gPos, { kind: 'whirlpool', radius: 4.8, life: 3.2, opacity: 0.84, spin: 5.0 });

            // Screen-filling Droplet Storm & Soap Bubble Explosion (288 instant burst particles!)
            fx.emitAlpha(popPos, { count: 120, frame: 1, color: '#0090ff', colorEnd: '#ffffff', speed: 17.0, up: 12.0, gravity: 18, size: 0.92, life: 0.88, bounce: true });
            fx.emitAlpha(popPos, { count: 85, frame: 4, color: '#a8f6ff', colorEnd: '#ffffff', speed: 13.5, up: 10.0, gravity: -1.8, size: 1.05, life: 1.15 });
            fx.emitAdd(popPos, { count: 55, frame: 2, color: '#70ecff', colorEnd: '#ffffff', speed: 15.0, up: 9.0, gravity: 2, size: 1.0, life: 0.62 });
            fx.particles(popPos, { shape: 'sphere', count: 28, color: '#28c8ff', speed: 14.0, up: 11.5, gravity: 19, size: 0.42, life: 0.88, bounce: true });

            fx.lightPulse(popPos, '#68e8ff', 20, 30, 0.58);
            fx.shake(1.6, 0.35);
            fx.comicWord('POP!! 爆裂!!', popPos.clone().add(new THREE.Vector3(0, 2.2, 0)), '#e8fdff', '#082c5c', 1.9);
        });
    },

    _makeWaterDragon(fx) {
        const group = new THREE.Group();
        const segments = [];
        for (let i = 0; i < 9; i++) {
            const seg = new THREE.Group();
            const sc = i === 0 ? 0.65 : (0.58 - i * 0.05);
            const m = new THREE.Mesh(fx.geos.sphere, fx.toon(i % 2 === 0 ? '#38c8ff' : '#9eeeff', { opacity: 0.85, emissive: '#1e90ff', emissiveIntensity: 0.4 }));
            m.scale.set(sc, sc * 0.85, sc * 1.3);
            fx.outline(m, 0.03, '#0e3564');
            seg.add(m);
            if (i === 0) {
                for (const s of [-1, 1]) {
                    const eye = new THREE.Mesh(fx.geos.sphere, new THREE.MeshBasicMaterial({ color: '#ffffff' }));
                    eye.scale.setScalar(0.14);
                    eye.position.set(s * 0.26, 0.14, 0.45);
                    seg.add(eye);
                    const fin = new THREE.Mesh(fx.geos.cone, fx.toon('#dffbff'));
                    fin.scale.set(0.12, 0.55, 0.22);
                    fin.position.set(s * 0.42, 0.12, -0.1);
                    fin.rotation.z = s * -0.9;
                    seg.add(fin);
                }
            }
            group.add(seg);
            segments.push(seg);
        }
        return { group, segments };
    },

    _makeCrayonShip(fx) {
        const ship = new THREE.Group();
        // Wooden hull
        const hull = new THREE.Mesh(fx.geos.box, fx.toon('#8c5024'));
        hull.scale.set(1.55, 0.85, 2.85);
        fx.outline(hull, 0.045, '#2a1f36');
        ship.add(hull);
        // Raised stern cabin
        const cabin = new THREE.Mesh(fx.geos.box, fx.toon('#b26c34'));
        cabin.scale.set(1.35, 0.72, 1.05);
        cabin.position.set(0, 0.72, -0.82);
        fx.outline(cabin, 0.04, '#2a1f36');
        ship.add(cabin);
        // Bow prow
        const prow = new THREE.Mesh(fx.geos.cone, fx.toon('#8c5024'));
        prow.scale.set(0.75, 1.15, 0.85);
        prow.rotation.x = Math.PI / 2;
        prow.position.set(0, 0.05, 1.85);
        fx.outline(prow, 0.04, '#2a1f36');
        ship.add(prow);
        // Golden portholes
        for (const s of [-1, 1]) {
            for (const pz of [-0.6, 0.2, 0.9]) {
                const ph = new THREE.Mesh(fx.geos.sphere, fx.toon('#ffe680', { emissive: '#ffbb24', emissiveIntensity: 0.4 }));
                ph.scale.set(0.1, 0.18, 0.18);
                ph.position.set(s * 0.78, 0.05, pz);
                ship.add(ph);
            }
        }
        // Tall mast + billowing cream mainsail + red pennant!
        const mast = new THREE.Mesh(fx.geos.box, fx.toon('#542d14'));
        mast.scale.set(0.16, 2.8, 0.16);
        mast.position.set(0, 1.65, 0.15);
        fx.outline(mast, 0.03, '#2a1f36');
        ship.add(mast);

        const sail = new THREE.Mesh(fx.geos.box, fx.toon('#fff6de'));
        sail.scale.set(1.85, 1.45, 0.12);
        sail.position.set(0, 1.85, 0.38);
        sail.rotation.x = -0.15;
        fx.outline(sail, 0.035, '#2a1f36');
        ship.add(sail);

        const flag = new THREE.Mesh(fx.geos.cone, fx.toon('#ff4242'));
        flag.scale.set(0.28, 0.88, 0.08);
        flag.rotation.z = -Math.PI / 2;
        flag.position.set(0.45, 2.95, 0.15);
        fx.outline(flag, 0.025, '#2a1f36');
        ship.add(flag);

        return ship;
    },

    _makeOctopus(fx) {
        const group = new THREE.Group();
        const head = new THREE.Mesh(fx.geos.sphere, fx.toon('#ff68a8'));
        head.scale.set(0.85, 1.0, 0.85);
        head.position.y = 0.65;
        fx.outline(head, 0.045, '#2a1f36');
        group.add(head);

        for (const s of [-1, 1]) {
            const eye = new THREE.Mesh(fx.geos.sphere, new THREE.MeshBasicMaterial({ color: '#ffffff' }));
            eye.scale.setScalar(0.22);
            eye.position.set(s * 0.34, 0.58, 0.68);
            group.add(eye);
            const pupil = new THREE.Mesh(fx.geos.sphere, new THREE.MeshBasicMaterial({ color: '#2a1f36' }));
            pupil.scale.setScalar(0.11);
            pupil.position.set(s * 0.36, 0.58, 0.84);
            group.add(pupil);
        }

        const tentacles = [];
        for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2;
            const curve = new THREE.CatmullRomCurve3([
                new THREE.Vector3(0, 0, 0),
                new THREE.Vector3(Math.cos(a) * 0.85, -0.45, Math.sin(a) * 0.85),
                new THREE.Vector3(Math.cos(a) * 1.45, 0.35, Math.sin(a) * 1.45)
            ]);
            const tn = new THREE.Mesh(new THREE.TubeGeometry(curve, 8, 0.18, 6, false), fx.toon('#ff4f94'));
            fx.outline(tn, 0.035, '#2a1f36');
            group.add(tn);
            tentacles.push(tn);
        }
        return { group, tentacles };
    }
};
