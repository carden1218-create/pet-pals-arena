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

        // 1. K1: HUGE Sculpted High-Contrast Crescent Sword-Wave Slash launching forward (bold sapphire + gold + crisp dark ink!)
        const slashGroup = new THREE.Group();
        slashGroup.position.copy(origin);
        slashGroup.rotation.y = ry;

        const mat1 = fx.assets.makeSlashMaterial({ color: '#0078ff', core: '#e8fcff', accent: '#ffba18', opacity: 1.0 });
        mat1.blending = THREE.NormalBlending;
        const arc1 = new THREE.Mesh(fx.geos.crescent, mat1);
        arc1.scale.setScalar(4.4);
        arc1.rotation.z = 0.18;
        slashGroup.add(arc1);

        const mat2 = fx.assets.makeSlashMaterial({ color: '#ffae14', core: '#fff8c8', accent: '#0078ff', opacity: 0.98 });
        mat2.blending = THREE.NormalBlending;
        const arc2 = new THREE.Mesh(fx.geos.crescent, mat2);
        arc2.scale.setScalar(3.65);
        arc2.rotation.z = -0.26;
        arc2.position.y = 0.22;
        slashGroup.add(arc2);

        // Bold sculpted 3D crescent blade-wave backing so the crescent silhouette reads unmistakably from 39°!
        const inkArc = new THREE.Mesh(fx.geos.crescent, new THREE.MeshBasicMaterial({ color: '#0a1838', transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }));
        inkArc.scale.setScalar(4.65);
        inkArc.rotation.z = 0.18;
        inkArc.position.y = -0.06;
        slashGroup.add(inkArc);

        fx.add(slashGroup, 0.44, (dt, t) => {
            mat1.uniforms.uProg.value = t * 1.4;
            mat2.uniforms.uProg.value = Math.max(0, (t - 0.08) * 1.48);
            mat1.uniforms.uAlpha.value = 1 - Math.pow(t, 1.7);
            mat2.uniforms.uAlpha.value = 0.98 * (1 - Math.pow(t, 1.5));
            inkArc.material.opacity = 0.85 * (1 - Math.pow(t, 1.6));
            slashGroup.position.copy(origin).addScaledVector(fwd, t * 2.2);
            slashGroup.scale.setScalar(0.95 + t * 0.28);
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

        // Bold high-contrast sapphire/gold spinning ground sword-seal ring sweeping a big 6.4u danger area!
        const sealMat = new THREE.MeshBasicMaterial({ map: fx.assets.getDecalTexture('swordSeal'), color: '#0e6ee8', transparent: true, opacity: 0.92, depthWrite: false, side: THREE.DoubleSide });
        const seal = new THREE.Mesh(fx.geos.plane, sealMat);
        seal.rotation.x = -Math.PI / 2;
        seal.position.y = 0.06;
        seal.scale.setScalar(6.6);
        orbitGroup.add(seal);

        // Continuous bold alpha-blended orbital blade-vortex ribbon sweeping wide around Chestnut!
        const trailMat = fx.assets.makeVortexMaterial({ colorA: '#006ce8', colorB: '#ffd028', ink: '#0a1838', speed: 14, twist: 4.5, additive: false, opacity: 0.88 });
        const trailRing = new THREE.Mesh(fx.geos.cylOpen, trailMat);
        trailRing.position.y = 1.3;
        trailRing.scale.set(3.25, 1.05, 3.25);
        orbitGroup.add(trailRing);

        // 6 HUGE whirling glowing blades sweeping a big area!
        const blades = [];
        for (let i = 0; i < 6; i++) {
            const saw = new THREE.Group();
            const sw1 = this._makeForgedSword(fx, i % 2 === 0 ? '#0084ff' : '#ffbe18', '#ffba18', 1.45);
            sw1.rotation.x = Math.PI / 2;
            sw1.position.z = -0.9;
            const sw2 = this._makeForgedSword(fx, i % 2 === 0 ? '#ffca28' : '#0084ff', '#0084ff', 1.45);
            sw2.rotation.x = -Math.PI / 2;
            sw2.position.z = 0.9;
            saw.add(sw1, sw2);

            const sawRing = new THREE.Mesh(fx.geos.ring, new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? '#0088ff' : '#ffbe18', transparent: true, opacity: 0.92, side: THREE.DoubleSide, depthWrite: false }));
            sawRing.rotation.x = Math.PI / 2;
            sawRing.scale.setScalar(1.52);
            saw.add(sawRing);

            const sawCore = new THREE.Mesh(fx.geos.star, new THREE.MeshBasicMaterial({ color: '#ffca28', transparent: true, opacity: 0.96 }));
            sawCore.rotation.x = Math.PI / 2;
            sawCore.scale.setScalar(0.98);
            saw.add(sawCore);

            orbitGroup.add(saw);
            blades.push({ group: saw, angleOff: (i / 6) * Math.PI * 2 });
        }

        let sparkT = 0;
        fx.add(orbitGroup, 6.0, (dt, t, age) => {
            const live = ctx.casterLive();
            orbitGroup.position.copy(live);
            seal.rotation.z -= dt * 4.2;
            trailMat.uniforms.uTime.value += dt;

            const env = t < 0.06 ? t / 0.06 : (t > 0.92 ? (1 - t) / 0.08 : 1.0);
            sealMat.opacity = 0.92 * env;
            trailMat.uniforms.uAlpha.value = 0.88 * env;

            blades.forEach(b => {
                const a = b.angleOff + age * 7.0;
                b.group.position.set(Math.sin(a) * 3.15, 1.3 + Math.sin(age * 10 + b.angleOff) * 0.2, Math.cos(a) * 3.15);
                b.group.rotation.y += dt * 24;
                b.group.scale.setScalar(env);
            });

            sparkT += dt;
            if (sparkT > 0.03 && t < 0.94) {
                sparkT = 0;
                const a = Math.random() * Math.PI * 2;
                const sp = live.clone().add(new THREE.Vector3(Math.sin(a) * 3.15, 1.3, Math.cos(a) * 3.15));
                fx.emitAdd(sp, { count: 8, frame: 7, color: '#00a4ff', colorEnd: '#ffca28', speed: 8.5, up: 3.5, gravity: 3, size: 0.66, life: 0.45 });
                fx.emitAlpha(sp, { count: 5, frame: 6, color: '#0080ff', colorEnd: '#ffbe18', speed: 7.0, up: 3.5, gravity: 6, size: 0.5, life: 0.48 });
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
        // K3: 万剑齐发 — Crisp High-Contrast Rain of 14 LARGE Outlined Swords Slamming Down w/ Impact Cracks & Golden Shockwaves (ZERO washed-out white!)
        const target = ctx.targetPos.clone();

        // 1. Anticipation: Crisp non-additive royal-blue/gold sword-array seal + ground crack crater!
        fx.telegraph(target.x, target.z, 3.6, 0.62, '#ffbe18');
        fx.decal(target, { kind: 'swordSeal', radius: 4.1, life: 2.8, opacity: 0.92, spin: 2.0 });
        fx.lightPulse(target.clone().add(new THREE.Vector3(0, 4.0, 0)), '#ffca28', 10, 18, 1.4);
        fx.comicWord('万剑齐发!!', ctx.casterPos.clone().add(new THREE.Vector3(-1.2, 2.8, 0.4)), '#ffde38', '#0c1c42', 1.35);

        // 2. 14 LARGE Forged Sapphire & Gold Swords with thick dark outlines slamming down & staying planted visibly!
        const swordCount = 14;
        const detonateTime = 0.72;
        for (let i = 0; i < swordCount; i++) {
            const ang = (i / swordCount) * Math.PI * 2;
            const rad = i % 2 === 0 ? 3.15 : 1.75;
            const sx = target.x + Math.cos(ang) * rad;
            const sz = target.z + Math.sin(ang) * rad;
            const dropDelay = i * 0.025;
            const fallDur = 0.18;

            const sw = this._makeForgedSword(fx, i % 2 === 0 ? '#007eff' : '#ffbe18', i % 2 === 0 ? '#ffbe18' : '#007eff', 1.78);
            sw.rotation.x = Math.PI; // Blade pointing straight down into the earth!
            sw.rotation.z = (Math.random() - 0.5) * 0.22;
            sw.position.set(sx, 9.2, sz);
            let stabbed = false;

            fx.add(sw, detonateTime + 0.68, (dt, t, age) => {
                if (age < dropDelay) {
                    sw.visible = false;
                    return;
                }
                sw.visible = true;
                const fallT = Math.min(1, (age - dropDelay) / fallDur);
                if (fallT < 1) {
                    sw.position.y = THREE.MathUtils.lerp(9.2, 2.8, fallT * fallT);
                    fx.emitAlpha(sw.position, { count: 2, frame: 6, color: '#0084ff', colorEnd: '#ffbe18', speed: 2.0, up: 3.5, gravity: 2, size: 0.48, life: 0.25 });
                } else {
                    sw.position.y = 2.8;
                    if (!stabbed) {
                        stabbed = true;
                        const gp = new THREE.Vector3(sx, 0.04, sz);
                        fx.shockwave(gp, { color: '#ffbe18', innerColor: '#007eff', radius: 1.45, life: 0.36 });
                        if (i % 2 === 0) fx.decal(gp, { kind: 'crater', radius: 1.15, life: 3.0, opacity: 0.85 });
                        fx.particles(gp, { shape: 'chip', count: 4, color: '#8a6d59', speed: 5.5, up: 5.0, size: 0.36, life: 0.45 });
                    }
                    const fade = age > detonateTime + 0.28 ? Math.max(0.01, 1 - (age - (detonateTime + 0.28)) / 0.4) : 1.0;
                    sw.scale.setScalar(1.78 * fade);
                }
            });
        }

        // 3. Climax (0.72s): Crisp High-Contrast Cracked Earth + Golden Shockwaves + Outlined Sapphire & Gold X-Slash Detonation (NO white wash!)
        fx.delay(detonateTime, () => {
            const center = target.clone().add(new THREE.Vector3(0, 1.5, 0));
            fx.flash('#ffcf30', 0.16, 3.0);
            fx.shake(1.6, 0.32);
            fx.lightPulse(center, '#ffca28', 14, 22, 0.55);
            fx.decal(target, { kind: 'crater', radius: 4.2, life: 3.8, opacity: 0.92 });
            fx.starburst(center, { colors: ['#0a1838', '#0078ff', '#ffbe18'], size: 5.8, life: 0.52 });
            fx.shockwave(target, { color: '#ffbe18', innerColor: '#0078ff', radius: 6.4, life: 0.62, heightRing: true });
            fx.shockwave(target, { color: '#0078ff', innerColor: '#ffbe18', radius: 4.6, life: 0.48, heightRing: true });

            // 8 Crisp High-Contrast 3D X-Shaped Slash Blades backed with dark navy ink borders (zero additive wash!)
            for (let k = 0; k < 8; k++) {
                const isGold = k % 2 === 1;
                const smat = new THREE.MeshBasicMaterial({
                    color: isGold ? '#ffbe18' : '#007eff',
                    transparent: true,
                    opacity: 0.96,
                    depthWrite: false,
                    side: THREE.DoubleSide
                });
                const slash = new THREE.Mesh(fx.geos.plane, smat);
                slash.position.copy(center);
                slash.rotation.set((Math.random() - 0.5) * 0.7, (k / 8) * Math.PI, (k % 2 === 0 ? 1 : -1) * Math.PI * 0.25);
                slash.scale.set(0.42, 6.8, 1);

                const inkMat = new THREE.MeshBasicMaterial({ color: '#0a1838', transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide });
                const inkBack = new THREE.Mesh(fx.geos.plane, inkMat);
                inkBack.scale.set(1.38, 1.04, 1);
                inkBack.position.z = -0.02;
                slash.add(inkBack);

                fx.add(slash, 0.42, (dt, t) => {
                    slash.scale.set(0.42 + t * 1.1, 6.8 + t * 2.5, 1);
                    smat.opacity = 0.96 * (1 - Math.pow(t, 1.5));
                    inkMat.opacity = 0.85 * (1 - Math.pow(t, 1.5));
                });
            }

            // Swirling non-additive sapphire & gold razor crescent rings
            for (let c = 0; c < 3; c++) {
                const cMat = fx.assets.makeSlashMaterial({ color: c === 1 ? '#ffbe18' : '#007eff', core: '#fff6c8', accent: '#0a1838' });
                cMat.blending = THREE.NormalBlending;
                const arc = new THREE.Mesh(fx.geos.crescent, cMat);
                arc.position.copy(center);
                arc.rotation.set((c - 1) * 0.55, c * 2.1, (c - 1) * 0.45);
                arc.scale.setScalar(4.4);
                fx.add(arc, 0.46, (dt, t) => {
                    cMat.uniforms.uProg.value = t * 1.35;
                    cMat.uniforms.uAlpha.value = 1 - t;
                    arc.rotation.y += dt * 5;
                });
            }

            fx.particles(center, { shape: 'shard', count: 24, color: '#0088ff', speed: 12.5, up: 8.5, gravity: 17, size: 0.48, life: 0.72 });
            fx.particles(center, { shape: 'chip', count: 16, color: '#ffbe18', speed: 11.5, up: 8.0, gravity: 18, size: 0.44, life: 0.7 });
            fx.emitAdd(center, { count: 55, frame: 7, color: '#ffca28', colorEnd: '#007eff', speed: 14, up: 7, gravity: 4, size: 0.76, life: 0.6 });
            fx.emitAlpha(center, { count: 38, frame: 6, color: '#0084ff', colorEnd: '#ffbe18', speed: 10.5, up: 6.5, gravity: 7, size: 0.56, life: 0.75 });
            fx.comicWord('万剑斩!!', center.clone().add(new THREE.Vector3(0, 2.2, 0)), '#ffe438', '#0a1838', 1.6);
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
