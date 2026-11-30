import * as THREE from 'three';

/**
 * LEMON (闪电鸡) — LIGHTNING ELEMENT FX
 * atk: 天雷劈击 (Sky-to-Ground Branching Thunder Strike + Static Arcs)
 * q:   闪电之力 (Helmeted Zeus-Bird Phantom on Holy Cloud shooting 5 White-Gold Bolts)
 * e:   雷暴旋击 (Sky-Darkening Storm Canopy + 3 Angry-Face Thunderclouds + 6 Mega Strikes & Chain Arcs)
 * r:   雷云轰炸 (3 Head-Charged Storm Clouds Rocketing Out & Sequential Lightning Barrage)
 */

export const LEMON_FX = {
    atk(fx, ctx) {
        const casterHead = ctx.casterPos.clone().add(new THREE.Vector3(0, 1.85, 0));
        const target = ctx.targetPos.clone();
        const sky = new THREE.Vector3(target.x + (Math.random() - 0.5) * 1.1, 12.0, target.z + (Math.random() - 0.5) * 1.1);

        // Anticipation crest charge + bold electric arc from Lemon to target
        fx.glow(casterHead, { color: '#ffdf20', size: 2.8, life: 0.28 });
        fx.telegraph(target.x, target.z, 1.55, 0.1, '#0080ff');
        fx.bolt(casterHead, target.clone().add(new THREE.Vector3(0, 1.0, 0)), { color: '#0078ff', glowColor: '#ffe93b', width: 0.24, segments: 6, jitter: 0.5, branches: 2, life: 0.28 });

        fx.delay(0.06, () => {
            // K1: Massive vivid sky-to-target crackling lightning bolt + 6 branching arcs + ground arc spokes (zero pale wash!)
            fx.bolt(sky, target, { color: '#ffe410', glowColor: '#0068ff', width: 0.72, segments: 9, jitter: 0.95, branches: 6, life: 0.46 });
            fx.bolt(sky.clone().add(new THREE.Vector3(0.5, 0, -0.4)), target, { color: '#0078ff', glowColor: '#ffe920', width: 0.42, segments: 7, jitter: 0.75, branches: 3, life: 0.42 });
            // 4 ground-crawling electric arc spokes radiating from the strike crater!
            for (let a = 0; a < 4; a++) {
                const ang = (a / 4) * Math.PI * 2 + 0.4;
                const endPt = target.clone().add(new THREE.Vector3(Math.cos(ang) * 2.6, 0.15, Math.sin(ang) * 2.6));
                fx.bolt(target.clone().add(new THREE.Vector3(0, 0.35, 0)), endPt, { color: '#ffe410', glowColor: '#0070ff', width: 0.22, segments: 5, jitter: 0.45, branches: 1, life: 0.38 });
            }
            fx.starburst(target.clone().add(new THREE.Vector3(0, 1.15, 0)), { colors: ['#0a1842', '#0074ff', '#ffe418'], size: 3.9, life: 0.44 });
            fx.shockwave(target, { color: '#0074ff', innerColor: '#ffe418', radius: 3.5, life: 0.5, heightRing: true });
            fx.shockwave(target, { color: '#ffe418', innerColor: '#0074ff', radius: 2.5, life: 0.4 });
            fx.decal(target, { kind: 'ozone', radius: 2.3, life: 2.8, opacity: 0.9 });
            fx.emitAdd(target.clone().add(new THREE.Vector3(0, 0.8, 0)), { count: 48, frame: 2, color: '#ffe418', colorEnd: '#0074ff', speed: 12.5, up: 7.0, gravity: 6, size: 0.65, life: 0.54 });
            fx.emitAdd(target.clone().add(new THREE.Vector3(0, 1.4, 0)), { count: 22, frame: 6, color: '#ffe418', colorEnd: '#0074ff', speed: 9.0, up: 5.5, gravity: 2, size: 0.88, life: 0.44 });
            fx.particles(target.clone().add(new THREE.Vector3(0, 0.9, 0)), { shape: 'star', count: 16, color: '#ffe418', speed: 10.0, up: 7.0, gravity: 15, size: 0.36, life: 0.56 });
            fx.lightPulse(target, '#ffe840', 12.0, 18, 0.36);
            fx.shake(1.15, 0.16);
            fx.comicWord('ZAP!!', target.clone().add(new THREE.Vector3(0, 2.5, 0)), '#ffe824', '#0c2460', 1.15);
        });
    },

    q(fx, ctx) {
        // K2: MASSIVE Brooding Storm-Indigo Zeus Thundercloud + Multiple Heavy Branching Lightning Strikes, Ground Scorch & Connecting Arcs!
        const origin = ctx.casterPos.clone();

        // 1. Anticipation heavenly thunder summoning pillar
        fx.bolt(new THREE.Vector3(origin.x, 14, origin.z), origin.clone().add(new THREE.Vector3(0, 2.8, 0)), { color: '#ffe418', glowColor: '#006eff', width: 0.64, segments: 8, jitter: 0.7, branches: 5, life: 0.45 });
        fx.shockwave(origin, { color: '#0074ff', innerColor: '#ffe418', radius: 4.6, life: 0.55, heightRing: true });
        fx.decal(origin, { kind: 'ozone', radius: 2.8, life: 3.4, opacity: 0.88, spin: 1.8 });
        fx.lightPulse(origin.clone().add(new THREE.Vector3(0, 2.8, 0)), '#ffe840', 14, 20, 0.75);
        fx.comicWord('宙斯降临!!', origin.clone().add(new THREE.Vector3(0, 4.1, 0)), '#ffe824', '#0c2460', 1.48);

        // 2. LARGE Sculpted Zeus-Bird Phantom riding a HUGE brooding storm-indigo thundercloud!
        const zeus = this._makeZeusPhantom(fx);
        zeus.group.position.copy(origin).add(new THREE.Vector3(0, 3.1, 0));

        // Second menacing thundercloud hovering directly over the enemy target!
        const tgtCloud = this._makeAngryCloud(fx, 1.55);
        const initOpp = ctx.oppLive();
        tgtCloud.group.position.set(initOpp.x, 3.85, initOpp.z);
        fx.add(tgtCloud.group, 3.4, (dt, t, age) => {
            const opp = ctx.oppLive();
            tgtCloud.group.position.x = THREE.MathUtils.lerp(tgtCloud.group.position.x, opp.x, dt * 3.5);
            tgtCloud.group.position.z = THREE.MathUtils.lerp(tgtCloud.group.position.z, opp.z, dt * 3.5);
            tgtCloud.group.position.y = 3.85 + Math.sin(age * 4.5) * 0.2;
            if (fx.camera) tgtCloud.face.lookAt(fx.camera.position.x, tgtCloud.group.position.y - 1.0, fx.camera.position.z);
            const env = t < 0.08 ? t / 0.08 : (t > 0.88 ? (1 - t) / 0.12 : 1.0);
            tgtCloud.group.scale.setScalar(1.55 * env);
        });

        let nextShot = 0.28;
        let shotsFired = 0;
        let sparkT = 0;
        fx.add(zeus.group, 3.45, (dt, t, age) => {
            const live = ctx.casterLive();
            const bob = Math.sin(age * 4.5) * 0.22;
            zeus.group.position.set(live.x, 3.1 + bob, live.z);
            const opp = ctx.oppLive();
            zeus.bird.lookAt(opp.x, zeus.group.position.y, opp.z);
            zeus.halo.rotation.z += dt * 4.2;
            zeus.wings.forEach((w, i) => { w.rotation.z = (i === 0 ? 1 : -1) * (0.35 + Math.sin(age * 11) * 0.28); });

            const env = t < 0.08 ? t / 0.08 : (t > 0.88 ? (1 - t) / 0.12 : 1.0);
            zeus.group.scale.setScalar(1.62 * env);

            sparkT += dt;
            if (sparkT > 0.045) {
                sparkT = 0;
                fx.emitAdd(zeus.group.position, { count: 7, frame: 2, color: '#ffe418', colorEnd: '#0074ff', speed: 5.0, up: 2.0, gravity: -1, size: 0.62, life: 0.5 });
                fx.emitAdd(tgtCloud.group.position, { count: 5, frame: 6, color: '#0084ff', colorEnd: '#ffe418', speed: 4.5, up: -1.5, gravity: 3, size: 0.72, life: 0.42 });
            }

            // Fire 5 MULTI-BOLT heavy thunder volleys (from BOTH Zeus + Overhead Storm Cloud + Ground Arcs!)
            if (shotsFired < 5 && age >= nextShot) {
                shotsFired++;
                nextShot += 0.55;
                const tgt = ctx.oppLive();
                const strikePos = tgt.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.4, 0, (Math.random() - 0.5) * 0.4));
                const sideA = strikePos.clone().add(new THREE.Vector3(-1.7, 0, 1.1));
                const sideB = strikePos.clone().add(new THREE.Vector3(1.7, 0, -0.9));
                const cloudTop = tgtCloud.group.position.clone().add(new THREE.Vector3(0, -0.4, 0));

                // 3 Heavy Simultaneous Lightning Strikes (Cloud -> Target, Zeus -> Cloud -> Target, Flanking Sky Bolts!)
                fx.bolt(cloudTop, strikePos, { color: '#ffe418', glowColor: '#0070ff', width: 0.68, segments: 9, jitter: 0.9, branches: 5, life: 0.42 });
                fx.bolt(zeus.group.position, cloudTop, { color: '#0084ff', glowColor: '#ffe418', width: 0.42, segments: 7, jitter: 0.65, branches: 3, life: 0.36 });
                fx.bolt(cloudTop, sideA, { color: '#0084ff', glowColor: '#ffe418', width: 0.36, segments: 7, jitter: 0.7, branches: 2, life: 0.36 });
                fx.bolt(cloudTop, sideB, { color: '#ffe418', glowColor: '#0074ff', width: 0.36, segments: 7, jitter: 0.7, branches: 2, life: 0.36 });
                // Ground-crawling arcs linking the impact scorch craters!
                fx.bolt(strikePos.clone().add(new THREE.Vector3(0, 0.3, 0)), sideA.clone().add(new THREE.Vector3(0, 0.25, 0)), { color: '#ffe418', glowColor: '#0074ff', width: 0.24, segments: 5, jitter: 0.45, branches: 1, life: 0.38 });
                fx.bolt(strikePos.clone().add(new THREE.Vector3(0, 0.3, 0)), sideB.clone().add(new THREE.Vector3(0, 0.25, 0)), { color: '#0084ff', glowColor: '#ffe418', width: 0.24, segments: 5, jitter: 0.45, branches: 1, life: 0.38 });

                fx.starburst(strikePos.clone().add(new THREE.Vector3(0, 1.2, 0)), { colors: ['#0a1842', '#0074ff', '#ffe418'], size: 4.2, life: 0.44 });
                fx.shockwave(strikePos, { color: '#0074ff', innerColor: '#ffe418', radius: 3.9, life: 0.5, heightRing: true });
                fx.shockwave(strikePos, { color: '#ffe418', innerColor: '#0074ff', radius: 2.7, life: 0.4 });
                fx.decal(strikePos, { kind: 'ozone', radius: 2.7, life: 3.0, opacity: 0.9 });
                fx.decal(sideA, { kind: 'scorch', radius: 1.4, life: 2.6, opacity: 0.8 });
                fx.decal(sideB, { kind: 'scorch', radius: 1.4, life: 2.6, opacity: 0.8 });
                fx.emitAdd(strikePos.clone().add(new THREE.Vector3(0, 0.8, 0)), { count: 44, frame: 2, color: '#ffe418', colorEnd: '#0074ff', speed: 12.5, up: 7.0, gravity: 5, size: 0.68, life: 0.54 });
                fx.emitAdd(strikePos.clone().add(new THREE.Vector3(0, 1.4, 0)), { count: 18, frame: 6, color: '#0084ff', colorEnd: '#ffe418', speed: 9.0, up: 5.5, gravity: 2, size: 0.88, life: 0.44 });
                fx.particles(strikePos.clone().add(new THREE.Vector3(0, 0.9, 0)), { shape: 'star', count: 14, color: '#ffe418', speed: 10.0, up: 6.5, gravity: 15, size: 0.36, life: 0.54 });
                fx.lightPulse(strikePos, '#ffe840', 13.0, 18, 0.36);
                fx.shake(1.2, 0.16);
            }
        });
    },

    e(fx, ctx) {
        // 雷暴旋击 (ULTIMATE) — Massive Arena-Darkening Storm Canopy + 3 Angry-Face Thunderclouds + 6 Mega Sky Bolts & Ground Chain Arcs!
        const origin = ctx.casterPos.clone();
        const initTarget = ctx.targetPos.clone();

        // 1. Anticipation: brooding indigo sky-flash + crackling arena storm canopy dome
        fx.flash('#1a2858', 0.34, 1.4);
        fx.shake(1.5, 0.4);
        fx.shockwave(origin, { color: '#29b6ff', innerColor: '#ffe93b', radius: 6.5, life: 0.62, heightRing: true });
        fx.comicWord('雷暴旋击!', origin.clone().add(new THREE.Vector3(0, 3.2, 0)), '#ffe93b', '#13428c', 1.6);

        // Overhead atmospheric darkening storm canopy (semi-transparent dark storm ring high above arena)
        const canopyMat = new THREE.MeshBasicMaterial({ color: '#18213e', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
        const canopy = new THREE.Mesh(fx.geos.circle, canopyMat);
        canopy.rotation.x = Math.PI / 2;
        canopy.position.set(initTarget.x, 8.6, initTarget.z);
        canopy.scale.setScalar(16);
        fx.add(canopy, 4.4, (dt, t) => {
            const env = t < 0.1 ? t / 0.1 : (t > 0.85 ? (1 - t) / 0.15 : 1.0);
            canopyMat.opacity = 0.58 * env;
        });

        // 2. THREE Colossal Angry-Face Crayon Thunderclouds hovering cleanly inside the 39° battle frame!
        const cloudOffsets = [
            new THREE.Vector3(0, 3.55, 0),
            new THREE.Vector3(-2.6, 3.75, -0.5),
            new THREE.Vector3(2.6, 3.65, 0.5)
        ];
        // Giant electrified storm-zone decal under the thunderstorm!
        fx.decal(initTarget, { kind: 'ozone', radius: 5.4, life: 4.5, opacity: 0.75, spin: 0.55 });
        const clouds = cloudOffsets.map((off, idx) => {
            const c = this._makeAngryCloud(fx, idx === 0 ? 1.48 : 1.15);
            c.group.position.copy(initTarget).add(off);
            let sparkAccum = 0;
            fx.add(c.group, 4.3, (dt, t, age) => {
                const opp = ctx.oppLive();
                const orbitA = age * (idx === 0 ? 0.5 : 1.1) + idx * 2.1;
                const rad = idx === 0 ? 0.4 : 3.2;
                const destX = opp.x + Math.cos(orbitA) * rad;
                const destZ = opp.z + Math.sin(orbitA) * rad;
                c.group.position.x = THREE.MathUtils.lerp(c.group.position.x, destX, dt * 2.8);
                c.group.position.z = THREE.MathUtils.lerp(c.group.position.z, destZ, dt * 2.8);
                c.group.position.y = off.y + Math.sin(age * 4 + idx) * 0.25;
                if (fx.camera) c.face.lookAt(fx.camera.position.x, c.group.position.y - 1.2, fx.camera.position.z);
                const env = t < 0.1 ? t / 0.1 : (t > 0.88 ? (1 - t) / 0.12 : 1.0);
                c.group.scale.setScalar(c.baseSc * env);
                sparkAccum += dt;
                if (sparkAccum > 0.055 && t < 0.9) {
                    sparkAccum = 0;
                    fx.emitAdd(c.group.position.clone().add(new THREE.Vector3(0, -0.5, 0)), { count: 4, frame: 2, color: '#fff478', colorEnd: '#29b6ff', speed: 4.5, up: -2, gravity: 4, size: 0.48, life: 0.42 });
                }
                // Ambient crackling sheet-lightning between clouds
                if (Math.random() < 0.14) {
                    const p1 = c.group.position.clone().add(new THREE.Vector3((Math.random() - 0.5) * 2.2, -0.4, (Math.random() - 0.5) * 2.2));
                    const p2 = p1.clone().add(new THREE.Vector3((Math.random() - 0.5) * 4.2, -0.6, (Math.random() - 0.5) * 4.2));
                    fx.bolt(p1, p2, { color: '#ffe93b', glowColor: '#29b6ff', width: 0.15, segments: 5, jitter: 0.5, branches: 1, life: 0.14 });
                }
            });
            return c;
        });

        // 3. SIX Sequential Mega Lightning Strikes + Peripheral Arena Mini-Bolts + Ground Chain Arcs!
        const strikePoints = [];
        for (let i = 0; i < 6; i++) {
            const teleStart = i * 0.55;
            const strikeTime = teleStart + 0.48;
            fx.delay(teleStart, () => {
                const opp = ctx.oppLive();
                const jitter = i === 0 ? 0.2 : 1.4;
                const sx = opp.x + (Math.random() - 0.5) * jitter;
                const sz = opp.z + (Math.random() - 0.5) * jitter;
                const sp = new THREE.Vector3(sx, 0, sz);
                strikePoints.push(sp);
                fx.telegraph(sx, sz, i === 5 ? 2.4 : 1.75, 0.48, i === 5 ? '#ffe93b' : '#29b6ff');

                fx.delay(0.48, () => {
                    const cloudRef = clouds[i % clouds.length];
                    const fromTop = cloudRef ? cloudRef.group.position.clone().add(new THREE.Vector3(0, -0.6, 0)) : new THREE.Vector3(sx, 8.5, sz);
                    const isFinal = i === 5;
                    const boltW = isFinal ? 0.68 : 0.46;

                    // Main colossal sky-splitting bolt + twin parallel arcs
                    fx.bolt(fromTop, sp, { color: '#ffe93b', glowColor: '#29b6ff', width: boltW, segments: 10, jitter: 1.05, branches: isFinal ? 6 : 4, life: 0.34 });
                    fx.bolt(new THREE.Vector3(sx, 11.5, sz), sp, { color: '#ffffff', glowColor: '#ffe93b', width: boltW * 0.55, segments: 8, jitter: 0.75, branches: 2, life: 0.28 });

                    // Electric shockwaves, blinding light flash, ozone crater decal!
                    fx.glow(sp.clone().add(new THREE.Vector3(0, 1.4, 0)), { color: '#fff8b0', size: isFinal ? 7.5 : 5.2, life: 0.36 });
                    fx.starburst(sp.clone().add(new THREE.Vector3(0, 1.2, 0)), { colors: ['#121e42', '#29b6ff', '#ffe93b'], size: isFinal ? 4.4 : 3.2, life: 0.4 });
                    fx.shockwave(sp, { color: '#ffe93b', innerColor: '#ffffff', radius: isFinal ? 5.2 : 3.4, life: 0.5, heightRing: true });
                    fx.shockwave(sp, { color: '#29b6ff', innerColor: '#fff454', radius: isFinal ? 3.8 : 2.4, life: 0.42, additive: true });
                    fx.decal(sp, { kind: 'ozone', radius: isFinal ? 3.0 : 2.1, life: 3.6, opacity: 0.85 });

                    // Hundreds of electric sparks & jumping lightning icons
                    fx.emitAdd(sp.clone().add(new THREE.Vector3(0, 0.8, 0)), { count: isFinal ? 55 : 34, frame: 2, color: '#ffffff', colorEnd: '#29b6ff', speed: 12, up: 7, gravity: 6, size: 0.58, life: 0.55 });
                    fx.emitAdd(sp.clone().add(new THREE.Vector3(0, 1.5, 0)), { count: isFinal ? 22 : 12, frame: 6, color: '#ffe93b', colorEnd: '#29b6ff', speed: 8.5, up: 6, gravity: 2, size: 0.85, life: 0.42 });
                    fx.lightPulse(sp, '#fff699', isFinal ? 15 : 11, 20, 0.34);
                    fx.flash('#fff8c4', isFinal ? 0.36 : 0.16, 4.0);
                    fx.shake(isFinal ? 1.6 : 1.25, isFinal ? 0.3 : 0.15);

                    // Chain-lightning arc jumping between previous strike crater and current!
                    if (strikePoints.length >= 2) {
                        const prev = strikePoints[strikePoints.length - 2];
                        fx.bolt(prev.clone().add(new THREE.Vector3(0, 0.5, 0)), sp.clone().add(new THREE.Vector3(0, 0.5, 0)), { color: '#29b6ff', glowColor: '#ffe93b', width: 0.22, segments: 7, jitter: 0.65, branches: 2, life: 0.32 });
                    }

                    // Peripheral mini sky-bolts across the arena for full-arena thunderstorm spectacle!
                    for (let mb = 0; mb < 2; mb++) {
                        const ma = Math.random() * Math.PI * 2;
                        const mr = 3.2 + Math.random() * 4.0;
                        const mp = new THREE.Vector3(sp.x + Math.cos(ma) * mr, 0, sp.z + Math.sin(ma) * mr);
                        fx.bolt(new THREE.Vector3(mp.x, 8.2, mp.z), mp, { color: '#29b6ff', glowColor: '#ffe93b', width: 0.18, segments: 6, jitter: 0.55, branches: 1, life: 0.22 });
                        fx.shockwave(mp, { color: '#29b6ff', innerColor: '#ffffff', radius: 1.5, life: 0.3, additive: true });
                    }

                    if (i === 1 || isFinal) {
                        fx.comicWord(isFinal ? '轰雷!!' : 'CRACK!', sp.clone().add(new THREE.Vector3(0, 2.7, 0)), '#fff454', '#13428c', isFinal ? 1.55 : 1.05);
                    }
                });
            });
        }
    },

    r(fx, ctx) {
        // 雷云轰炸 — Lemon's head charges 3 storm clouds that rocket out in arc formation & unleash sequential thunder strikes!
        const origin = ctx.casterPos.clone();
        const target = ctx.targetPos.clone();
        const right = new THREE.Vector3(Math.cos(ctx.ry), 0, -Math.sin(ctx.ry));

        fx.shockwave(origin, { color: '#ffe93b', innerColor: '#29b6ff', radius: 2.8, life: 0.42 });
        fx.comicWord('雷云轰炸!', origin.clone().add(new THREE.Vector3(0, 2.5, 0)), '#ffe93b', '#13428c', 1.2);

        for (let i = 0; i < 3; i++) {
            const side = i - 1; // -1, 0, 1
            const dest = target.clone().addScaledVector(right, side * 2.55).add(new THREE.Vector3(0, 0, Math.abs(side) * 0.7));
            const cloud = this._makeStormCloud(fx, '#4b6294', 0.96);
            const startP = origin.clone().add(new THREE.Vector3(side * 1.15, 2.2, 0));
            cloud.group.position.copy(startP);

            const chargeDur = 0.24 + i * 0.12;
            const flyDur = 0.34;
            const strikeAt = chargeDur + flyDur;
            let struck = false;
            let arcT = 0;

            fx.telegraph(dest.x, dest.z, 1.7, strikeAt, '#ffe93b');

            fx.add(cloud.group, strikeAt + 0.55, (dt, t, age) => {
                if (age < chargeDur) {
                    // Phase 1: Head-lightning charges cloud from deep storm-indigo to electric violet-blue!
                    const p = age / chargeDur;
                    cloud.puffs.forEach(m => m.material.color.lerpColors(new THREE.Color('#2c3a68'), new THREE.Color('#4a66a8'), p));
                    cloud.group.scale.setScalar(0.65 + p * 0.5);
                    arcT += dt;
                    if (arcT > 0.08) {
                        arcT = 0;
                        const head = ctx.casterLive().add(new THREE.Vector3(0, 1.5, 0));
                        fx.bolt(head, cloud.group.position, { color: '#ffe93b', glowColor: '#29b6ff', width: 0.14, segments: 4, jitter: 0.35, branches: 0, life: 0.12 });
                    }
                } else if (age < strikeAt) {
                    // Phase 2: Rocket out to target in high parabolic arc with electric trail!
                    const p = (age - chargeDur) / flyDur;
                    const ease = 1 - Math.pow(1 - p, 2);
                    cloud.group.position.x = THREE.MathUtils.lerp(startP.x, dest.x, ease);
                    cloud.group.position.z = THREE.MathUtils.lerp(startP.z, dest.z, ease);
                    cloud.group.position.y = THREE.MathUtils.lerp(2.2, 4.6, ease) + Math.sin(p * Math.PI) * 1.4;
                    if (Math.random() < 0.65) {
                        fx.emitAdd(cloud.group.position, { count: 2, frame: 2, color: '#fff478', colorEnd: '#29b6ff', speed: 2.5, up: 0.5, gravity: 1, size: 0.42, life: 0.3 });
                    }
                } else {
                    // Phase 3: Sequential Mega Strike!
                    if (!struck) {
                        struck = true;
                        const from = cloud.group.position.clone().add(new THREE.Vector3(0, -0.4, 0));
                        fx.bolt(from, dest, { color: '#ffe93b', glowColor: '#29b6ff', width: 0.48, segments: 8, jitter: 0.8, branches: 4, life: 0.32 });
                        fx.glow(dest.clone().add(new THREE.Vector3(0, 1.0, 0)), { color: '#fff899', size: 5.0, life: 0.32 });
                        fx.starburst(dest.clone().add(new THREE.Vector3(0, 1.0, 0)), { colors: ['#121e42', '#29b6ff', '#fff454'], size: 3.1, life: 0.38 });
                        fx.shockwave(dest, { color: '#ffe93b', innerColor: '#29b6ff', radius: 2.8, life: 0.46, heightRing: true });
                        fx.decal(dest, { kind: 'ozone', radius: 1.9, life: 3.0, opacity: 0.82 });
                        fx.emitAdd(dest.clone().add(new THREE.Vector3(0, 0.7, 0)), { count: 32, frame: 2, color: '#ffffff', colorEnd: '#29b6ff', speed: 11, up: 6, gravity: 6, size: 0.52, life: 0.48 });
                        fx.lightPulse(dest, '#fff478', 11, 16, 0.32);
                        fx.shake(1.2, 0.16);
                    }
                    const fade = Math.max(0, 1 - (age - strikeAt) / 0.55);
                    cloud.group.scale.setScalar(1.15 * fade);
                }
            });
        }
    },

    onStrike(fx, ev) {
        // Optional subtle bonus spark if server ever forwards strike directly
        const pos = new THREE.Vector3(ev.x, 0.5, ev.z);
        fx.emitAdd(pos, { count: 10, frame: 2, color: '#fff454', colorEnd: '#29b6ff', speed: 8, up: 4, gravity: 5, size: 0.4, life: 0.32 });
    },

    _makeStormCloud(fx, col, scale = 1.0) {
        const group = new THREE.Group();
        const puffs = [];
        const layout = [
            [0, 0.15, 0, 0.92], [-0.72, 0, 0.15, 0.68], [0.72, 0.02, -0.1, 0.7],
            [-0.35, 0.38, -0.25, 0.62], [0.38, 0.35, 0.25, 0.62], [0, -0.1, 0.42, 0.56]
        ];
        layout.forEach(([x, y, z, r]) => {
            const m = new THREE.Mesh(fx.geos.sphere, fx.toon(col, { emissive: '#1e2c54', emissiveIntensity: 0.25 }));
            m.position.set(x, y, z);
            m.scale.set(r, r * 0.72, r * 0.88);
            fx.outline(m, 0.045, '#1b1d36');
            group.add(m);
            puffs.push(m);
        });
        group.scale.setScalar(scale);
        return { group, puffs };
    },

    _makeAngryCloud(fx, baseSc = 1.35) {
        const { group, puffs } = this._makeStormCloud(fx, '#2e3858', baseSc);
        const face = new THREE.Group();
        face.position.set(0, 0.05, 0.78);

        for (const s of [-1, 1]) {
            // Glowing angry yellow eyes
            const eye = new THREE.Mesh(fx.geos.sphere, new THREE.MeshBasicMaterial({ color: '#ffe93b' }));
            eye.scale.set(0.18, 0.18, 0.1);
            eye.position.set(s * 0.34, 0.12, 0.15);
            fx.outline(eye, 0.03, '#1a1526');
            face.add(eye);

            // Furrowed thick comic eyebrows
            const brow = new THREE.Mesh(fx.geos.box, new THREE.MeshBasicMaterial({ color: '#1a1526' }));
            brow.scale.set(0.42, 0.1, 0.1);
            brow.position.set(s * 0.34, 0.34, 0.2);
            brow.rotation.z = s * 0.38;
            face.add(brow);
        }
        // Zig-zag angry lightning scowl mouth
        for (let m = -1; m <= 1; m++) {
            const seg = new THREE.Mesh(fx.geos.box, new THREE.MeshBasicMaterial({ color: '#ffe93b' }));
            seg.scale.set(0.24, 0.08, 0.08);
            seg.position.set(m * 0.2, -0.18 + (m % 2 === 0 ? 0.05 : -0.04), 0.18);
            seg.rotation.z = m % 2 === 0 ? 0.32 : -0.32;
            face.add(seg);
        }

        group.add(face);
        return { group, puffs, face, baseSc };
    },

    _makeZeusPhantom(fx) {
        const group = new THREE.Group();
        // Bold storm-indigo cloud mount so Zeus pops dramatically against the sunlit meadow!
        const { group: cloud, puffs } = this._makeStormCloud(fx, '#3c4e86', 1.08);
        puffs.forEach(p => { p.material.emissive.set('#203a80'); p.material.emissiveIntensity = 0.45; });
        cloud.position.y = -0.55;
        group.add(cloud);

        // Vivid golden halo ring behind head
        const halo = new THREE.Mesh(fx.geos.ring, new THREE.MeshBasicMaterial({ color: '#ffd820', transparent: true, opacity: 0.95, side: THREE.DoubleSide }));
        halo.position.set(0, 0.95, -0.35);
        halo.scale.setScalar(0.95);
        group.add(halo);

        const bird = new THREE.Group();
        // Bold golden-yellow Zeus-chick body with crisp navy outline
        const body = new THREE.Mesh(fx.geos.sphere, fx.toon('#ffcb18', { emissive: '#ffaa00', emissiveIntensity: 0.45 }));
        body.scale.set(0.72, 0.82, 0.72);
        body.position.y = 0.25;
        fx.outline(body, 0.048, '#0e2258');
        bird.add(body);

        // Royal cobalt-blue Greek/Zeus helmet crest + electric gold plume
        const helm = new THREE.Mesh(fx.geos.sphere, fx.toon('#1864e8', { emissive: '#0078ff', emissiveIntensity: 0.45 }));
        helm.scale.set(0.76, 0.48, 0.76);
        helm.position.y = 0.74;
        fx.outline(helm, 0.042, '#0e2258');
        bird.add(helm);

        const plume = new THREE.Mesh(fx.geos.cone, fx.toon('#ffe420', { emissive: '#ffbb00', emissiveIntensity: 0.65 }));
        plume.scale.set(0.18, 0.75, 0.25);
        plume.position.set(0, 1.25, 0);
        fx.outline(plume, 0.03, '#13428c');
        bird.add(plume);

        // Glowing eyes + beak
        for (const s of [-1, 1]) {
            const eye = new THREE.Mesh(fx.geos.sphere, new THREE.MeshBasicMaterial({ color: '#29b6ff' }));
            eye.scale.setScalar(0.13);
            eye.position.set(s * 0.24, 0.42, 0.56);
            bird.add(eye);
        }
        const beak = new THREE.Mesh(fx.geos.cone, fx.toon('#ff9824'));
        beak.scale.set(0.14, 0.3, 0.14);
        beak.rotation.x = Math.PI / 2;
        beak.position.set(0, 0.25, 0.72);
        bird.add(beak);

        // Spread glowing wings holding lightning spears
        const wings = [];
        for (const s of [-1, 1]) {
            const w = new THREE.Group();
            w.position.set(s * 0.62, 0.35, 0);
            const feather = new THREE.Mesh(fx.geos.box, fx.toon('#fff6a8', { emissive: '#ffe44a', emissiveIntensity: 0.6 }));
            feather.scale.set(0.78, 0.18, 0.42);
            feather.position.x = s * 0.32;
            fx.outline(feather, 0.03, '#13428c');
            w.add(feather);
            const spear = new THREE.Mesh(fx.geos.cone, new THREE.MeshBasicMaterial({ color: '#ffffff' }));
            spear.scale.set(0.1, 1.05, 0.1);
            spear.rotation.x = Math.PI / 2;
            spear.position.set(s * 0.58, 0.08, 0.35);
            w.add(spear);
            bird.add(w);
            wings.push(w);
        }

        group.add(bird);
        return { group, bird, halo, wings };
    }
};
