import * as THREE from 'three';

/**
 * CHESTNUT (刺栗剑圣) — BLADE / SWORD QI ELEMENT FX
 * atk: 近战剑舞 (Sweeping Multi-Layered Razor Crescent Sword-Qi Arc + Crossed Micro-Slashes)
 * q:   狂旋剑轮 (4 Ornate Forged Saw-Blade Swords w/ Whirling Serrated Energy Rings & Orbit Ribbon)
 * e:   御剑飞仙 (COLOSSAL Spirit Greatsword Dash -> 12-Sword Double-Helix Sky Sword Formation + Celestial Seal)
 * r:   万剑齐发 (Sky Seal -> 12 Forged Flying Swords Plunging in Staggered Ring -> Simultaneous 3D Crossed X-Slash Detonation!)
 */

export const CHESTNUT_FX = {
    atk(fx, ctx) {
        const origin = ctx.casterPos.clone().add(new THREE.Vector3(0, 1.25, 0));
        const ry = ctx.ry;
        const fwd = new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry));

        // 1. Massive bold anime-manga double crescent sword-qi slash (saturated electric sapphire + vivid gold + dark ink!)
        const slashGroup = new THREE.Group();
        slashGroup.position.copy(origin);
        slashGroup.rotation.y = ry;

        const mat1 = fx.assets.makeSlashMaterial({ color: '#007eff', core: '#e8fcff', accent: '#ffba18', opacity: 1.0 });
        mat1.blending = THREE.NormalBlending;
        const arc1 = new THREE.Mesh(fx.geos.crescent, mat1);
        arc1.scale.setScalar(3.75);
        arc1.rotation.z = 0.22;
        slashGroup.add(arc1);

        const mat2 = fx.assets.makeSlashMaterial({ color: '#ffae14', core: '#ffffff', accent: '#0088ff', opacity: 0.96 });
        mat2.blending = THREE.NormalBlending;
        const arc2 = new THREE.Mesh(fx.geos.crescent, mat2);
        arc2.scale.setScalar(3.15);
        arc2.rotation.z = -0.32;
        arc2.position.y = 0.16;
        slashGroup.add(arc2);

        // Bold dark comic ink accent edge backing the primary crescent
        const inkArc = new THREE.Mesh(fx.geos.crescent, new THREE.MeshBasicMaterial({ color: '#0c1c42', transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false }));
        inkArc.scale.setScalar(3.92);
        inkArc.rotation.z = 0.22;
        inkArc.position.y = -0.04;
        slashGroup.add(inkArc);

        fx.add(slashGroup, 0.4, (dt, t) => {
            mat1.uniforms.uProg.value = t * 1.45;
            mat2.uniforms.uProg.value = Math.max(0, (t - 0.1) * 1.55);
            mat1.uniforms.uAlpha.value = 1 - Math.pow(t, 1.6);
            mat2.uniforms.uAlpha.value = 0.96 * (1 - Math.pow(t, 1.4));
            inkArc.material.opacity = 0.72 * (1 - Math.pow(t, 1.5));
            slashGroup.scale.setScalar(0.92 + t * 0.3);
            arc1.rotation.y = -0.45 + t * 0.95;
            inkArc.rotation.y = arc1.rotation.y;
            arc2.rotation.y = 0.45 - t * 0.95;
        });

        // 2. Crisp impact starburst, shockwave, 3D metal sparks & razor slash spray!
        const tipPos = origin.clone().addScaledVector(fwd, 2.35);
        const gTip = new THREE.Vector3(tipPos.x, 0.04, tipPos.z);
        fx.starburst(tipPos, { colors: ['#0c1c42', '#0088ff', '#ffca28'], size: 3.6, life: 0.38 });
        fx.shockwave(gTip, { color: '#0088ff', innerColor: '#ffca28', radius: 2.8, life: 0.42, heightRing: true });
        fx.glow(tipPos, { color: '#48dcff', size: 3.8, life: 0.28 });
        fx.emitAdd(tipPos, { count: 44, frame: 7, color: '#00a8ff', colorEnd: '#ffca28', speed: 11.5, up: 4.5, gravity: 4, size: 0.68, life: 0.44, dir: fwd });
        fx.emitAlpha(tipPos, { count: 24, frame: 6, color: '#0090ff', colorEnd: '#ffca28', speed: 8.5, up: 5.0, gravity: 7, size: 0.52, life: 0.48 });
        fx.particles(tipPos, { shape: 'shard', count: 12, color: '#00a4ff', speed: 9.0, up: 5.5, gravity: 15, size: 0.34, life: 0.48 });
        fx.lightPulse(tipPos, '#28c4ff', 9.0, 14, 0.28);
        fx.shake(0.95, 0.12);
        fx.comicWord('SLASH!!', tipPos.clone().add(new THREE.Vector3(0, 1.45, 0)), '#ffe44a', '#0c1c42', 1.1);
    },

    q(fx, ctx) {
        // 狂旋剑轮 — 4 HUGE High-Contrast Forged Sapphire & Gold Saw-Blade Swords + Bold Swirling Blade Tornado Ring!
        const origin = ctx.casterPos.clone();

        // 1. Anticipation whistling sword-ring activation
        fx.shockwave(origin, { color: '#0084ff', innerColor: '#ffca28', radius: 4.2, life: 0.5, heightRing: true });
        fx.lightPulse(origin, '#28b8ff', 10.5, 16, 0.55);
        fx.shake(1.1, 0.2);
        fx.comicWord('狂旋剑轮!', origin.clone().add(new THREE.Vector3(0, 3.0, 0)), '#ffe44a', '#0c1c42', 1.4);

        // 2. Orbiting Saw-Sword Rig following Chestnut live for 6.0s!
        const orbitGroup = new THREE.Group();
        orbitGroup.position.copy(origin);

        // Bold high-contrast sapphire/gold spinning ground sword-seal ring (alpha-blended so it pops on sunlit grass!)
        const sealMat = new THREE.MeshBasicMaterial({ map: fx.assets.getDecalTexture('swordSeal'), color: '#1478f0', transparent: true, opacity: 0.88, depthWrite: false, side: THREE.DoubleSide });
        const seal = new THREE.Mesh(fx.geos.plane, sealMat);
        seal.rotation.x = -Math.PI / 2;
        seal.position.y = 0.06;
        seal.scale.setScalar(5.6);
        orbitGroup.add(seal);

        // Continuous bold alpha-blended orbital blade-vortex ribbon around Chestnut!
        const trailMat = fx.assets.makeVortexMaterial({ colorA: '#0074ee', colorB: '#ffd438', ink: '#0c1c42', speed: 13, twist: 4, additive: false, opacity: 0.84 });
        const trailRing = new THREE.Mesh(fx.geos.cylOpen, trailMat);
        trailRing.position.y = 1.25;
        trailRing.scale.set(2.75, 0.85, 2.75);
        orbitGroup.add(trailRing);

        const blades = [];
        for (let i = 0; i < 4; i++) {
            const saw = new THREE.Group();
            // Pair of LARGE forged sapphire & gold spirit swords forming a bold spinning saw-wheel!
            const sw1 = this._makeForgedSword(fx, '#0088ff', '#ffba18', 1.32);
            sw1.rotation.x = Math.PI / 2;
            sw1.position.z = -0.85;
            const sw2 = this._makeForgedSword(fx, '#ffca28', '#0088ff', 1.32);
            sw2.rotation.x = -Math.PI / 2;
            sw2.position.z = 0.85;
            saw.add(sw1, sw2);

            // Bold high-contrast sapphire-ink saw-energy halo disc!
            const sawRing = new THREE.Mesh(fx.geos.ring, new THREE.MeshBasicMaterial({ color: '#0090ff', transparent: true, opacity: 0.88, side: THREE.DoubleSide, depthWrite: false }));
            sawRing.rotation.x = Math.PI / 2;
            sawRing.scale.setScalar(1.42);
            saw.add(sawRing);

            const sawCore = new THREE.Mesh(fx.geos.star, new THREE.MeshBasicMaterial({ color: '#ffca28', transparent: true, opacity: 0.95 }));
            sawCore.rotation.x = Math.PI / 2;
            sawCore.scale.setScalar(0.95);
            saw.add(sawCore);

            orbitGroup.add(saw);
            blades.push({ group: saw, angleOff: (i / 4) * Math.PI * 2 });
        }

        let sparkT = 0;
        fx.add(orbitGroup, 6.0, (dt, t, age) => {
            const live = ctx.casterLive();
            orbitGroup.position.copy(live);
            seal.rotation.z -= dt * 3.8;
            trailMat.uniforms.uTime.value += dt;

            const env = t < 0.06 ? t / 0.06 : (t > 0.92 ? (1 - t) / 0.08 : 1.0);
            sealMat.opacity = 0.88 * env;
            trailMat.uniforms.uAlpha.value = 0.84 * env;

            blades.forEach(b => {
                const a = b.angleOff + age * 6.8;
                b.group.position.set(Math.sin(a) * 2.65, 1.25 + Math.sin(age * 10 + b.angleOff) * 0.18, Math.cos(a) * 2.65);
                b.group.rotation.y += dt * 22;
                b.group.scale.setScalar(env);
            });

            sparkT += dt;
            if (sparkT > 0.032 && t < 0.94) {
                sparkT = 0;
                const a = Math.random() * Math.PI * 2;
                const sp = live.clone().add(new THREE.Vector3(Math.sin(a) * 2.65, 1.25, Math.cos(a) * 2.65));
                fx.emitAdd(sp, { count: 7, frame: 7, color: '#00a8ff', colorEnd: '#ffca28', speed: 8.0, up: 3.0, gravity: 3, size: 0.62, life: 0.44 });
                fx.emitAlpha(sp, { count: 4, frame: 6, color: '#0084ff', colorEnd: '#ffca28', speed: 6.5, up: 3.0, gravity: 6, size: 0.46, life: 0.45 });
            }
        });
    },

    e(fx, ctx) {
        // 御剑飞仙 (ULTIMATE) — Phase 1: COLOSSAL Glowing Spirit Greatsword Dash (8u) -> Phase 2: 12-Sword Double-Helix Sky Sword Formation (天穹剑阵)!
        const origin = ctx.casterPos.clone();
        const ry = ctx.ry;
        const fwd = new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry));
        const dashEnd = origin.clone().addScaledVector(fwd, 8.0);

        // --- Phase 1 (0.0s - 0.55s): Colossal Spirit Greatsword Dash + Supersonic Wind Cone! ---
        fx.flash('#78f6ff', 0.34, 2.2);
        fx.shake(1.55, 0.45);
        fx.lightPulse(origin.clone().add(new THREE.Vector3(0, 1.5, 0)), '#5cf2ff', 14, 22, 0.7);
        fx.shockwave(origin, { color: '#4bf2ff', innerColor: '#ffe24a', radius: 4.5, life: 0.5, heightRing: true });
        fx.comicWord('御剑飞仙!!', origin.clone().add(new THREE.Vector3(0, 3.2, 0)), '#ffe866', '#1a2858', 1.65);

        const megaSword = new THREE.Group();
        const bladeObj = this._makeForgedSword(fx, '#98fbff', '#ffe24a', 2.45);
        bladeObj.rotation.x = Math.PI / 2;
        bladeObj.position.set(0, 0.9, -1.6);
        megaSword.add(bladeObj);

        // Roaring supersonic sword-qi cone wrapping the greatsword!
        const coneMat = fx.assets.makeVortexMaterial({ colorA: '#4bf2ff', colorB: '#ffffff', ink: '#1a2858', speed: 15, twist: 8, additive: true, opacity: 0.92 });
        const windCone = new THREE.Mesh(fx.geos.funnel, coneMat);
        windCone.rotation.x = -Math.PI / 2;
        windCone.position.set(0, 0.9, -0.5);
        windCone.scale.set(1.85, 5.2, 1.85);
        megaSword.add(windCone);

        megaSword.position.copy(origin);
        megaSword.rotation.y = ry;

        let dashEmit = 0;
        fx.add(megaSword, 0.56, (dt, t) => {
            coneMat.uniforms.uTime.value += dt;
            const ease = 1 - Math.pow(1 - t, 2);
            megaSword.position.lerpVectors(origin, dashEnd, ease);
            coneMat.uniforms.uAlpha.value = 0.92 * (1 - t * 0.5);

            dashEmit += dt;
            if (dashEmit > 0.035) {
                dashEmit = 0;
                const p = megaSword.position.clone().add(new THREE.Vector3(0, 0.9, 0));
                fx.emitAdd(p, { count: 8, frame: 7, color: '#5cf2ff', colorEnd: '#ffe24a', speed: 9, up: 3, gravity: 2, size: 0.72, life: 0.42 });
                fx.emitAlpha(p, { count: 4, frame: 6, color: '#b8ffff', colorEnd: '#ffe24a', speed: 6, up: 3.5, gravity: 5, size: 0.45, life: 0.5 });
                fx.shockwave(megaSword.position, { color: '#4bf2ff', innerColor: '#ffffff', radius: 2.2, life: 0.35, additive: true });
            }
        });

        // Luminous sliced-ground energy trail connecting origin to dashEnd
        const scarLen = 8.0;
        const scarMat = new THREE.MeshBasicMaterial({ color: '#5cf2ff', transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
        const scar = new THREE.Mesh(fx.geos.plane, scarMat);
        scar.rotation.x = -Math.PI / 2;
        scar.rotation.z = -ry;
        scar.position.copy(origin).addScaledVector(fwd, scarLen * 0.5);
        scar.position.y = 0.06;
        scar.scale.set(1.4, scarLen, 1);
        fx.add(scar, 1.4, (dt, t) => {
            scarMat.opacity = 0.85 * (1 - t);
            scar.scale.x = 1.4 + t * 1.2;
        });

        // --- Phase 2 (0.45s - 2.85s): CELESTIAL SKY SWORD FORMATION (天穹剑阵) with 12 Swirling Spirit Swords & Darting Crescent Slashes! ---
        fx.delay(0.45, () => {
            const center = ctx.casterLive();
            fx.flash('#ffe866', 0.28, 2.4);
            fx.shake(1.55, 0.45);
            fx.shockwave(center, { color: '#ffe24a', innerColor: '#4bf2ff', radius: 6.2, life: 0.65, heightRing: true });
            fx.glow(center.clone().add(new THREE.Vector3(0, 2.0, 0)), { color: '#78f6ff', size: 7.2, life: 0.55 });
            fx.lightPulse(center.clone().add(new THREE.Vector3(0, 2.2, 0)), '#ffe24a', 14, 22, 2.4);
            fx.decal(center, { kind: 'swordSeal', radius: 5.0, life: 2.9, opacity: 0.92, spin: 1.6 });
            fx.decal(center, { kind: 'swordSeal', radius: 3.4, life: 2.7, opacity: 0.88, spin: -2.6, yOffset: 0.05 });

            const vortexGroup = new THREE.Group();
            vortexGroup.position.copy(center);

            // Towering spectral Spirit Greatsword planted heroically at the center of the formation!
            const centerSword = this._makeForgedSword(fx, '#0088ff', '#ffba18', 2.45);
            centerSword.rotation.x = Math.PI;
            centerSword.position.y = 4.6;
            vortexGroup.add(centerSword);

            // Swirling bold sapphire-gold vortex column!
            const vMat = fx.assets.makeVortexMaterial({ colorA: '#0070ee', colorB: '#ffca28', ink: '#0c1c42', speed: 10, twist: 9, additive: false, opacity: 0.68 });
            const vCyl = new THREE.Mesh(fx.geos.funnel, vMat);
            vCyl.position.y = 2.4;
            vCyl.scale.set(3.8, 4.8, 3.8);
            vortexGroup.add(vCyl);

            // 12 Ornate High-Contrast Floating Spirit Swords in double-helix formation!
            const swords = [];
            for (let i = 0; i < 12; i++) {
                const sw = this._makeForgedSword(fx, i % 2 === 0 ? '#0088ff' : '#ffca28', i % 2 === 0 ? '#ffba18' : '#0088ff', 1.48);
                vortexGroup.add(sw);
                swords.push({
                    mesh: sw,
                    tier: i % 2,
                    angOff: (i / 12) * Math.PI * 2,
                    rad: i % 2 === 0 ? 2.85 : 3.95,
                    yBase: i % 2 === 0 ? 1.5 : 3.1
                });
            }

            let slashT = 0;
            fx.add(vortexGroup, 2.4, (dt, t, age) => {
                const live = ctx.casterLive();
                vortexGroup.position.lerp(live, Math.min(1, dt * 6));
                vMat.uniforms.uTime.value += dt;
                centerSword.rotation.y += dt * 3.5;
                const env = t < 0.1 ? t / 0.1 : (t > 0.84 ? (1 - t) / 0.16 : 1.0);
                vMat.uniforms.uAlpha.value = 0.42 * env;
                centerSword.scale.setScalar(2.0 * env);

                swords.forEach((s, idx) => {
                    const dir = s.tier === 0 ? 1 : -1;
                    const a = s.angOff + age * (5.2 * dir);
                    const dart = Math.sin(age * 9 + idx) * 0.55;
                    const r = s.rad + dart;
                    s.mesh.position.set(Math.cos(a) * r, s.yBase + Math.sin(age * 6 + idx) * 0.45, Math.sin(a) * r);
                    s.mesh.rotation.set(Math.PI * 0.42, -a + (dir > 0 ? 0 : Math.PI), 0.35 * dir);
                    s.mesh.scale.setScalar(env);
                });

                // Periodically burst glowing razor crescent slashes around the vortex!
                slashT += dt;
                if (slashT > 0.16 && t < 0.85) {
                    slashT = 0;
                    const smat = fx.assets.makeSlashMaterial({ color: '#4bf2ff', accent: '#ffe24a', opacity: 0.95 });
                    const cres = new THREE.Mesh(fx.geos.crescent, smat);
                    cres.position.copy(vortexGroup.position).add(new THREE.Vector3(0, 0.9 + Math.random() * 2.0, 0));
                    cres.rotation.set((Math.random() - 0.5) * 0.7, Math.random() * Math.PI * 2, (Math.random() - 0.5) * 0.6);
                    cres.scale.setScalar(3.4 + Math.random() * 1.1);
                    fx.add(cres, 0.28, (dt2, t2) => {
                        smat.uniforms.uProg.value = t2 * 1.4;
                        smat.uniforms.uAlpha.value = 1 - t2;
                        cres.rotation.y += dt2 * 6;
                    });
                    fx.emitAdd(vortexGroup.position.clone().add(new THREE.Vector3(0, 1.5, 0)), { count: 12, frame: 7, color: '#5cf2ff', colorEnd: '#ffe24a', speed: 10, up: 4, gravity: 2, size: 0.6, life: 0.42 });
                }
            });
        });
    },

    r(fx, ctx) {
        // 万剑齐发 — Celestial Sky Portal + 12 Forged Flying Swords Plunging into a Ring -> Simultaneous Blinding 3D X-Slash Detonation!
        const target = ctx.targetPos.clone();

        // 1. Anticipation: Radiant Sword-Array Seal on ground AND high in the sky!
        fx.telegraph(target.x, target.z, 3.1, 0.65, '#ffe24a');
        fx.decal(target, { kind: 'swordSeal', radius: 3.4, life: 2.2, opacity: 0.95, spin: 2.2, additive: true });
        fx.lightPulse(target.clone().add(new THREE.Vector3(0, 4.0, 0)), '#5cf2ff', 10, 18, 1.4);
        fx.comicWord('万剑齐发!', ctx.casterPos.clone().add(new THREE.Vector3(-1.4, 2.5, 0.5)), '#72f5ff', '#1a2858', 1.15);

        // Sky portal ring floating at y=7.5
        const skyMat = new THREE.MeshBasicMaterial({ map: fx.assets.getDecalTexture('swordSeal'), transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
        const skyPortal = new THREE.Mesh(fx.geos.plane, skyMat);
        skyPortal.rotation.x = Math.PI / 2;
        skyPortal.position.set(target.x, 7.6, target.z);
        skyPortal.scale.setScalar(7.2);
        fx.add(skyPortal, 0.95, (dt, t) => {
            skyPortal.rotation.z += dt * 4.5;
            const env = t < 0.15 ? t / 0.15 : (t > 0.72 ? (1 - t) / 0.28 : 1.0);
            skyMat.opacity = 0.92 * env;
        });

        // 2. 12 Forged Flying Swords plunging down in staggered rapid-fire sequence and stabbing into the ground!
        const swordCount = 12;
        const detonateTime = 0.72;
        for (let i = 0; i < swordCount; i++) {
            const ang = (i / swordCount) * Math.PI * 2;
            const rad = i % 2 === 0 ? 2.65 : 1.55;
            const sx = target.x + Math.cos(ang) * rad;
            const sz = target.z + Math.sin(ang) * rad;
            const dropDelay = i * 0.028;
            const fallDur = 0.19;

            const sw = this._makeForgedSword(fx, i % 2 === 0 ? '#0084ff' : '#ffca28', '#ffba18', 1.55);
            sw.rotation.x = Math.PI; // Blade pointing straight down!
            sw.rotation.z = (Math.random() - 0.5) * 0.16;
            sw.position.set(sx, 8.2, sz);
            let stabbed = false;

            fx.add(sw, detonateTime + 0.18, (dt, t, age) => {
                if (age < dropDelay) {
                    sw.visible = false;
                    return;
                }
                sw.visible = true;
                const fallT = Math.min(1, (age - dropDelay) / fallDur);
                if (fallT < 1) {
                    sw.position.y = THREE.MathUtils.lerp(8.2, 2.0, fallT * fallT);
                    fx.emitAdd(sw.position, { count: 1, frame: 7, color: '#5cf2ff', colorEnd: '#ffe24a', speed: 1.5, up: 3, gravity: 0, size: 0.42, life: 0.22 });
                } else {
                    sw.position.y = 2.0;
                    if (!stabbed) {
                        stabbed = true;
                        const gp = new THREE.Vector3(sx, 0.05, sz);
                        fx.shockwave(gp, { color: '#5cf2ff', innerColor: '#ffffff', radius: 1.0, life: 0.32, additive: true });
                        fx.emitAdd(gp, { count: 6, frame: 2, color: '#ffe24a', colorEnd: '#5cf2ff', speed: 5, up: 4, gravity: 6, size: 0.35, life: 0.35 });
                    }
                    // Vibrate & glow white-hot right before detonation!
                    const charge = Math.max(0, (age - (detonateTime - 0.2)) / 0.2);
                    if (charge > 0) {
                        sw.position.x = sx + (Math.random() - 0.5) * 0.08 * charge;
                        sw.position.z = sz + (Math.random() - 0.5) * 0.08 * charge;
                    }
                }
            });
        }

        // 3. Climax (0.72s): ALL 12 SWORDS DETONATE simultaneously in blinding crossed 3D razor X-slashes!
        fx.delay(detonateTime, () => {
            const center = target.clone().add(new THREE.Vector3(0, 1.35, 0));
            fx.flash('#ffffff', 0.34, 2.8);
            fx.shake(1.6, 0.32);
            fx.lightPulse(center, '#78f6ff', 16, 24, 0.55);
            fx.glow(center, { color: '#ffe866', size: 8.2, life: 0.45 });
            fx.starburst(center, { colors: ['#0c1c42', '#0084ff', '#ffca28'], size: 6.2, life: 0.52 });
            fx.shockwave(target, { color: '#0084ff', innerColor: '#ffca28', radius: 6.0, life: 0.62, heightRing: true });
            fx.shockwave(target, { color: '#ffca28', innerColor: '#ffffff', radius: 4.4, life: 0.48 });

            // 8 Intersecting Giant High-Contrast 3D X-Shaped Razor Slash Blades!
            for (let k = 0; k < 8; k++) {
                const isGold = k % 2 === 1;
                const smat = new THREE.MeshBasicMaterial({
                    color: isGold ? '#ffbe18' : '#008cff',
                    transparent: true,
                    opacity: 0.94,
                    depthWrite: false,
                    side: THREE.DoubleSide
                });
                const slash = new THREE.Mesh(fx.geos.plane, smat);
                slash.position.copy(center);
                slash.rotation.set((Math.random() - 0.5) * 0.8, (k / 8) * Math.PI, (k % 2 === 0 ? 1 : -1) * Math.PI * 0.25);
                slash.scale.set(0.35, 6.2, 1);

                // Inner pure-white razor core
                const cMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
                const core = new THREE.Mesh(fx.geos.plane, cMat);
                core.scale.set(0.35, 1.02, 1);
                slash.add(core);

                fx.add(slash, 0.36, (dt, t) => {
                    slash.scale.set(0.35 + t * 1.4, 6.2 + t * 3.0, 1);
                    smat.opacity = 1 - Math.pow(t, 1.4);
                    cMat.opacity = 1 - Math.pow(t, 1.2);
                });
            }

            // Swirling razor crescent ring bursts
            for (let c = 0; c < 3; c++) {
                const cMat = fx.assets.makeSlashMaterial({ color: c === 1 ? '#ffe24a' : '#4bf2ff', accent: '#ffffff' });
                const arc = new THREE.Mesh(fx.geos.crescent, cMat);
                arc.position.copy(center);
                arc.rotation.set((c - 1) * 0.6, c * 2.1, (c - 1) * 0.5);
                arc.scale.setScalar(3.8);
                fx.add(arc, 0.42, (dt, t) => {
                    cMat.uniforms.uProg.value = t * 1.35;
                    cMat.uniforms.uAlpha.value = 1 - t;
                    arc.rotation.y += dt * 5;
                });
            }

            fx.emitAdd(center, { count: 65, frame: 7, color: '#ffffff', colorEnd: '#4bf2ff', speed: 14, up: 7, gravity: 4, size: 0.72, life: 0.6 });
            fx.emitAdd(center, { count: 35, frame: 2, color: '#ffe24a', colorEnd: '#4bf2ff', speed: 12, up: 6, gravity: 6, size: 0.52, life: 0.65 });
            fx.emitAlpha(center, { count: 24, frame: 6, color: '#b8ffff', colorEnd: '#ffe24a', speed: 9.5, up: 6, gravity: 7, size: 0.48, life: 0.75 });
            fx.comicWord('斩!!', center.clone().add(new THREE.Vector3(0, 2.0, 0)), '#ffe866', '#1a2858', 1.55);
        });
    },

    _makeForgedSword(fx, bladeCol = '#5cf2ff', guardCol = '#ffe24a', scale = 1.0) {
        // Properly sculpted fantasy spirit broadsword (pointing +Y from hilt at y=0 to tip at y=2.25)
        const sword = new THREE.Group();

        // Tapered double-edged glowing metallic blade
        const blade = new THREE.Mesh(fx.geos.swordBlade, fx.toon(bladeCol, { emissive: bladeCol, emissiveIntensity: 0.55 }));
        blade.position.y = 0.42;
        fx.outline(blade, 0.032, '#1a2858');
        sword.add(blade);

        // Bright white energy fuller ridge down the center of the blade
        const fuller = new THREE.Mesh(fx.geos.box, new THREE.MeshBasicMaterial({ color: '#ffffff' }));
        fuller.scale.set(0.06, 1.35, 0.1);
        fuller.position.y = 1.18;
        sword.add(fuller);

        // Ornate winged golden crossguard
        const guard = new THREE.Mesh(fx.geos.box, fx.toon(guardCol, { emissive: '#ffaa00', emissiveIntensity: 0.35 }));
        guard.scale.set(0.72, 0.14, 0.16);
        guard.position.y = 0.42;
        fx.outline(guard, 0.028, '#1a2858');
        sword.add(guard);

        for (const s of [-1, 1]) {
            const wing = new THREE.Mesh(fx.geos.cone, fx.toon(guardCol));
            wing.scale.set(0.11, 0.32, 0.11);
            wing.position.set(s * 0.4, 0.5, 0);
            wing.rotation.z = s * -0.55;
            sword.add(wing);
        }

        // Wrapped hilt + glowing pommel gem
        const hilt = new THREE.Mesh(fx.geos.box, fx.toon('#2a3668'));
        hilt.scale.set(0.12, 0.38, 0.12);
        hilt.position.y = 0.18;
        fx.outline(hilt, 0.025, '#1a2858');
        sword.add(hilt);

        const pommel = new THREE.Mesh(fx.geos.crystal, fx.toon(bladeCol, { emissive: bladeCol, emissiveIntensity: 0.8 }));
        pommel.scale.setScalar(0.13);
        pommel.position.y = -0.04;
        sword.add(pommel);

        sword.scale.setScalar(scale);
        return sword;
    }
};
