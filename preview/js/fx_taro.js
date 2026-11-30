import * as THREE from 'three';

/**
 * TARO (芋岩熊) — ROCK / EARTH / VOLCANO ELEMENT FX
 * atk: 巨岩震击 (Flaming Atmospheric Sky Boulder Drop -> Rubble Smash + Dust Cloud + Fractured Crater)
 * q:   天降石锥 (Glowing Tectonic Fissures -> 5 Erupting Craggy Stone Pillars w/ Molten/Violet Cracks + Flying Rubble)
 * e:   火山爆发 (COLOSSAL Multi-Tiered Crayon Volcano Mountain + Lava Rivers + Magma Plume + 10 Flaming Boulders + Mole!)
 * r:   石化震荡 (Seismic Stomp -> 14 Concentric Erupting Tectonic Spikes + Canyon Crack Decal + Violet Petrify Wave)
 */

export const TARO_FX = {
    atk(fx, ctx) {
        // K1: 3 Hurled Chunky Crayon Boulders arcing from Taro -> Erupting Jagged Stone-Shrapnel Crater & Swirling Dust Cloud!
        const origin = ctx.casterPos.clone();
        const target = ctx.targetPos.clone();
        const right = new THREE.Vector3(Math.cos(ctx.ry), 0, -Math.sin(ctx.ry));

        fx.shockwave(origin, { color: '#b48254', innerColor: '#c480ff', radius: 2.2, life: 0.35 });
        fx.emitAlpha(origin.clone().add(new THREE.Vector3(0, 0.5, 0)), { count: 12, frame: 0, color: '#e0c098', colorEnd: '#8c6d56', speed: 4.5, up: 3.0, gravity: 2, size: 0.75, sizeEnd: 1.4, life: 0.45, alpha: 0.72 });

        const rocks = [
            { delay: 0.00, sc: 1.38, side: 0.0, arcH: 3.4, dur: 0.36 },
            { delay: 0.06, sc: 0.95, side: -0.95, arcH: 2.8, dur: 0.38 },
            { delay: 0.11, sc: 0.95, side: 0.95, arcH: 2.9, dur: 0.38 },
        ];

        rocks.forEach((rk, idx) => {
            fx.delay(rk.delay, () => {
                const startP = origin.clone().add(new THREE.Vector3(0, 1.5, 0)).addScaledVector(right, rk.side * 0.45);
                const destP = target.clone().addScaledVector(right, rk.side * 0.75);

                const boulder = new THREE.Group();
                const rockMesh = new THREE.Mesh(fx.geos.rock, fx.toon(idx === 0 ? '#8c6a52' : '#7a5c48'));
                rockMesh.scale.set(0.95 * rk.sc, 0.85 * rk.sc, 0.92 * rk.sc);
                fx.outline(rockMesh, 0.055, '#2a1f36');
                boulder.add(rockMesh);

                if (idx === 0) {
                    const gem = new THREE.Mesh(fx.geos.crystal, fx.toon('#b468ff', { emissive: '#a456ff', emissiveIntensity: 0.72 }));
                    gem.scale.set(0.45, 0.78, 0.45);
                    gem.position.set(0.42, 0.44, 0.3);
                    gem.rotation.set(0.4, 0.2, -0.5);
                    fx.outline(gem, 0.032, '#2a1f36');
                    boulder.add(gem);
                }

                boulder.position.copy(startP);
                let smashed = false;

                fx.add(boulder, rk.dur + 0.36, (dt, t, age) => {
                    if (age < rk.dur) {
                        const f = age / rk.dur;
                        boulder.position.x = THREE.MathUtils.lerp(startP.x, destP.x, f);
                        boulder.position.z = THREE.MathUtils.lerp(startP.z, destP.z, f);
                        boulder.position.y = THREE.MathUtils.lerp(startP.y, 0.72, f) + Math.sin(f * Math.PI) * rk.arcH;
                        boulder.rotation.x += dt * 9;
                        boulder.rotation.z += dt * 6;
                        if (Math.random() < 0.75) {
                            fx.emitAlpha(boulder.position, { count: 2, frame: 0, color: '#dfc29c', colorEnd: '#8c6d56', speed: 2.0, up: 1.5, gravity: 1, size: 0.72, sizeEnd: 1.35, life: 0.45, alpha: 0.65 });
                        }
                    } else {
                        if (!smashed) {
                            smashed = true;
                            const gPos = new THREE.Vector3(destP.x, 0.04, destP.z);
                            // Erupting 3D Stone Shrapnel Ring (unmistakably rocky, zero generic white starburst!)
                            const shrap = new THREE.Group();
                            shrap.position.copy(gPos);
                            const nWedges = idx === 0 ? 6 : 3;
                            for (let k = 0; k < nWedges; k++) {
                                const a = (k / nWedges) * Math.PI * 2 + idx * 0.6;
                                const wedge = new THREE.Mesh(fx.geos.rock, fx.toon(k % 2 ? '#8c6a52' : '#a88464'));
                                wedge.position.set(Math.cos(a) * 1.15, 0.55, Math.sin(a) * 1.15);
                                wedge.scale.set(0.58 * rk.sc, 0.95 * rk.sc, 0.52 * rk.sc);
                                wedge.rotation.set(Math.sin(a) * 0.45, -a, -Math.cos(a) * 0.45);
                                fx.outline(wedge, 0.045, '#2a1f36');
                                shrap.add(wedge);
                            }
                            fx.add(shrap, 0.52, (dt2, t2) => {
                                const pop = t2 < 0.16 ? t2 / 0.16 : 1 - (t2 - 0.16) / 0.84;
                                shrap.scale.set(1 + t2 * 0.25, Math.max(0.05, pop), 1 + t2 * 0.25);
                            });

                            fx.shockwave(gPos, { color: '#c48b52', innerColor: '#c480ff', radius: idx === 0 ? 3.5 : 2.1, life: 0.48, heightRing: idx === 0 });
                            fx.decal(gPos, { kind: 'crater', radius: idx === 0 ? 2.6 : 1.5, life: 3.4, opacity: 0.92 });
                            fx.particles(destP.clone().add(new THREE.Vector3(0, 0.7, 0)), { count: idx === 0 ? 28 : 12, color: '#8a6d59', speed: 10.5, up: 8.0, shape: 'chip', size: 0.78, life: 0.82 });
                            fx.emitAlpha(destP.clone().add(new THREE.Vector3(0, 0.55, 0)), { count: idx === 0 ? 26 : 10, frame: 0, color: '#e5c8a0', colorEnd: '#8c725e', speed: 6.5, up: 4.0, gravity: 1.5, size: 1.15, sizeEnd: 2.1, life: 0.85, alpha: 0.82 });
                            fx.emitAdd(destP.clone().add(new THREE.Vector3(0, 0.9, 0)), { count: idx === 0 ? 18 : 8, frame: 4, color: '#d090ff', colorEnd: '#ffaa44', speed: 8.5, up: 6.0, gravity: 6, size: 0.62, life: 0.55 });
                            if (idx === 0) {
                                fx.lightPulse(destP, '#ffaa55', 10.0, 14, 0.36);
                                fx.shake(1.35, 0.18);
                                fx.comicWord('SMASH!!', destP.clone().add(new THREE.Vector3(0, 2.6, 0)), '#ffe4b0', '#3e2614', 1.15);
                            }
                        }
                        const shrink = Math.max(0.01, 1 - (age - rk.dur) / 0.36);
                        boulder.scale.setScalar(shrink);
                    }
                });
            });
        });
    },

    q(fx, ctx) {
        // 天降石锥 — Glowing Tectonic Fissures + Levitating Pebbles -> 5 Dramatic Erupting Stone Pillars w/ Cracks + Dust & Rubble!
        const pos = ctx.targetPos.clone();

        // 1. Anticipation: glowing earth fissures & pebbles levitating up
        fx.telegraph(pos.x, pos.z, 2.0, 0.35, '#a456ff');
        fx.decal(pos, { kind: 'crater', radius: 2.6, life: 4.2, opacity: 0.9 });
        fx.particles(pos, { count: 14, color: '#8a6d59', speed: 2.5, up: 5.5, gravity: 4, shape: 'chip', size: 0.42, life: 0.55 });
        fx.lightPulse(pos, '#c478ff', 8.5, 14, 0.5);

        // 2. Main burst: Cluster of 5 huge craggy Stone Pillars erupting violently from below!
        fx.delay(0.28, () => {
            fx.shake(1.5, 0.28);
            fx.shockwave(pos, { color: '#c9925a', innerColor: '#c480ff', radius: 4.0, life: 0.55, heightRing: true });
            fx.shockwave(pos, { color: '#ff8833', innerColor: '#fff0a0', radius: 2.8, life: 0.42, additive: true });
            fx.starburst(pos.clone().add(new THREE.Vector3(0, 1.6, 0)), { colors: ['#2a1f36', '#c9925a', '#ffe4b0'], size: 3.4, life: 0.45 });
            fx.lightPulse(pos.clone().add(new THREE.Vector3(0, 2.0, 0)), '#ff9e42', 11, 16, 0.48);
            fx.particles(pos.clone().add(new THREE.Vector3(0, 0.8, 0)), { count: 28, color: '#7d614e', speed: 10.5, up: 8.5, shape: 'chip', size: 0.72, life: 0.9 });
            fx.emitAlpha(pos.clone().add(new THREE.Vector3(0, 0.6, 0)), { count: 28, frame: 0, color: '#e2c49c', colorEnd: '#8c6d56', speed: 6.5, up: 4.2, gravity: 1.5, size: 1.15, sizeEnd: 2.3, life: 0.95, alpha: 0.8 });
            fx.emitAdd(pos.clone().add(new THREE.Vector3(0, 1.5, 0)), { count: 20, frame: 2, color: '#d090ff', colorEnd: '#ffaa44', speed: 8.5, up: 7, gravity: 5, size: 0.52, life: 0.6 });
            fx.comicWord('天降石锥!', pos.clone().add(new THREE.Vector3(0, 3.8, 0)), '#ffe4a8', '#3e2614', 1.3);

            const cluster = new THREE.Group();
            cluster.position.copy(pos);
            const specs = [
                { x: 0, z: 0, sx: 1.45, sy: 1.65, rx: 0, rz: 0, delay: 0.0 },
                { x: 1.15, z: 0.65, sx: 0.9, sy: 1.15, rx: 0.25, rz: -0.32, delay: 0.04 },
                { x: -1.1, z: 0.7, sx: 0.85, sy: 1.05, rx: 0.28, rz: 0.34, delay: 0.07 },
                { x: 0.9, z: -1.0, sx: 0.82, sy: 1.0, rx: -0.32, rz: -0.24, delay: 0.1 },
                { x: -0.95, z: -0.9, sx: 0.88, sy: 1.1, rx: -0.28, rz: 0.28, delay: 0.12 }
            ];

            const pillars = specs.map((sp, idx) => {
                const pGroup = new THREE.Group();
                pGroup.position.set(sp.x, -4.5, sp.z);
                pGroup.rotation.set(sp.rx, idx * 1.1, sp.rz);

                const stone = new THREE.Mesh(fx.geos.spire, fx.toon(idx === 0 ? '#7e6250' : '#967965'));
                stone.scale.set(sp.sx, sp.sy, sp.sx);
                fx.outline(stone, 0.048, '#2a1f36');
                pGroup.add(stone);

                // Glowing purple/amber tectonic fissure veins running up the pillar!
                for (let c = 0; c < 3; c++) {
                    const ca = (c / 3) * Math.PI * 2 + 0.3;
                    const vein = new THREE.Mesh(fx.geos.box, new THREE.MeshBasicMaterial({ color: c === 0 ? '#c87cff' : '#ff9838' }));
                    vein.scale.set(0.12 * sp.sx, 2.3 * sp.sy, 0.12 * sp.sx);
                    vein.position.set(Math.cos(ca) * 0.56 * sp.sx, 1.3 * sp.sy, Math.sin(ca) * 0.56 * sp.sx);
                    vein.rotation.z = (c - 1) * 0.12;
                    pGroup.add(vein);
                }

                // Base rubble rocks wedged around pillar foot
                const rub = new THREE.Mesh(fx.geos.rock, fx.toon('#6c5344'));
                rub.scale.set(0.55 * sp.sx, 0.35 * sp.sx, 0.55 * sp.sx);
                rub.position.set(0.35, 0.2, 0.35);
                fx.outline(rub, 0.04, '#2a1f36');
                pGroup.add(rub);

                cluster.add(pGroup);
                return { group: pGroup, delay: sp.delay };
            });

            fx.add(cluster, 1.85, (dt, t, age) => {
                fx.fadeNearCamera(cluster, 2.4);
                pillars.forEach(p => {
                    const riseT = Math.max(0, Math.min(1, (age - p.delay) / 0.16));
                    const easeOut = 1 - Math.pow(1 - riseT, 3);
                    if (t < 0.78) {
                        p.group.position.y = THREE.MathUtils.lerp(-4.5, -0.1, easeOut);
                    } else {
                        const sinkT = (t - 0.78) / 0.22;
                        p.group.position.y = THREE.MathUtils.lerp(-0.1, -5.0, sinkT * sinkT);
                    }
                });
            });
        });
    },

    e(fx, ctx) {
        // 火山爆发 (ULTIMATE) — COLOSSAL Multi-Tiered Crayon Volcano Mountain + Lava Rivers + Magma Geyser Plume + 10 Flaming Boulders + Mole!
        const pos = ctx.targetPos.clone();

        // Phase 1 (0 - 0.55s): Massive tectonic upheaval & glowing magma fissures
        fx.telegraph(pos.x, pos.z, 3.6, 0.55, '#ff5a14');
        fx.decal(pos, { kind: 'lava', radius: 4.8, life: 5.5, opacity: 0.94 });
        fx.decal(pos, { kind: 'crater', radius: 5.8, life: 5.8, opacity: 0.78, yOffset: 0.02 });
        fx.shockwave(pos, { color: '#ff6a14', innerColor: '#ffe44a', radius: 6.0, life: 0.62, heightRing: true });
        fx.shake(1.6, 0.55);
        fx.flash('#ff7b24', 0.32, 1.8);
        fx.lightPulse(pos.clone().add(new THREE.Vector3(0, 3.5, 0)), '#ff5a14', 16, 26, 4.2);
        fx.comicWord('火山爆发!!', pos.clone().add(new THREE.Vector3(0, 5.0, 0)), '#ffaa33', '#3e1808', 1.7);

        // Sculpted COLOSSAL Multi-Tiered Crayon Volcano Mountain (5.4u wide, 4.4u tall!)
        const vol = this._makeColossalVolcano(fx);
        vol.group.position.set(pos.x, -4.6, pos.z);

        let erupted = false;
        let plumeT = 0;

        fx.add(vol.group, 4.3, (dt, t, age) => {
            fx.fadeNearCamera(vol.group, 2.5);
            vol.plumeMat.uniforms.uTime.value += dt;
            vol.caldera.rotation.y += dt * 2.5;

            if (age < 0.52) {
                // Violent mountain emergence!
                const p = age / 0.52;
                const ease = 1 - Math.pow(1 - p, 3);
                vol.group.position.y = THREE.MathUtils.lerp(-4.6, 0, ease);
                vol.group.position.x = pos.x + (Math.random() - 0.5) * 0.16;
                vol.group.position.z = pos.z + (Math.random() - 0.5) * 0.16;
                vol.plume.scale.set(0.2, 0.05, 0.2);
            } else if (t < 0.85) {
                vol.group.position.set(pos.x, 0, pos.z);
                if (!erupted) {
                    erupted = true;
                    // CATACLYSMIC VOLCANIC ERUPTION CLIMAX!
                    const topPos = pos.clone().add(new THREE.Vector3(0, 4.1, 0));
                    fx.flash('#ff9624', 0.38, 2.2);
                    fx.shake(1.6, 0.55);
                    fx.starburst(topPos, { colors: ['#3e1808', '#ff3b14', '#ffe94a'], size: 5.2, life: 0.65 });
                    fx.glow(topPos, { color: '#ff8a1f', size: 8.5, life: 0.65 });
                    fx.shockwave(pos, { color: '#ff4b14', innerColor: '#ffe94a', radius: 7.5, life: 0.72, heightRing: true });
                    fx.shockwave(topPos, { color: '#ffe44a', innerColor: '#ffffff', radius: 4.5, life: 0.55, additive: true });
                    fx.particles(topPos, { count: 40, color: '#5c4234', speed: 12, up: 12, shape: 'chip', size: 0.78, life: 1.25 });
                    fx.emitAdd(topPos, { count: 65, frame: 1, color: '#ffe94a', colorEnd: '#ff2e00', speed: 9.5, up: 12, gravity: 5, size: 1.15, life: 0.95 });
                    fx.emitAlpha(topPos, { count: 40, frame: 0, color: '#4d3a34', colorEnd: '#1e1614', speed: 7.5, up: 9, gravity: -1.5, size: 1.5, sizeEnd: 3.4, life: 1.5, alpha: 0.78 });
                    fx.lightPulse(topPos, '#ff6a14', 18, 28, 1.2);
                    // Spawn cheeky Crayon Mole popping out beside the volcano (gen-2 detail!)
                    this._spawnVolcanoMole(fx, pos);
                }

                // Pulsing roaring magma plume shooting from the caldera
                const pulse = 1.0 + Math.sin(age * 16) * 0.2;
                vol.plume.scale.set(1.55 * pulse, 3.6 * pulse, 1.55 * pulse);
                vol.lavaMats.forEach(m => { m.emissiveIntensity = 0.85 + Math.sin(age * 14) * 0.35; });

                plumeT += dt;
                if (plumeT > 0.045) {
                    plumeT = 0;
                    const topPos = pos.clone().add(new THREE.Vector3(0, 4.1, 0));
                    fx.emitAdd(topPos, { count: 6, frame: 1, color: '#fff088', colorEnd: '#ff320a', speed: 4.5, up: 10.5, gravity: 4, size: 1.0, life: 0.75 });
                    fx.emitAdd(topPos, { count: 5, frame: 2, color: '#ffe44a', colorEnd: '#ff4b14', speed: 8.5, up: 9.5, gravity: 9, size: 0.45, life: 0.95 });
                    fx.emitAlpha(topPos.clone().add(new THREE.Vector3(0, 1.2, 0)), { count: 3, frame: 0, color: '#544038', colorEnd: '#1e1614', speed: 4.2, up: 5.5, gravity: -2.0, size: 1.35, sizeEnd: 3.0, life: 1.3, alpha: 0.62 });
                }
            } else {
                // Crumble & sink back into steaming magma crater
                const sink = (t - 0.85) / 0.15;
                vol.group.position.y = THREE.MathUtils.lerp(0, -4.8, sink * sink);
                vol.plumeMat.uniforms.uAlpha.value = 0.9 * (1 - sink);
            }
        });

        // Phase 2: 10 Flaming Magma Boulders arcing violently out of the caldera & raining across r=5.2!
        for (let i = 0; i < 10; i++) {
            const launchAt = 0.56 + i * 0.26;
            const ang = (i / 10) * Math.PI * 2 + (i % 2) * 0.4;
            const rad = 2.6 + (i % 3) * 1.15;
            const landPos = new THREE.Vector3(pos.x + Math.cos(ang) * rad, 0, pos.z + Math.sin(ang) * rad);

            fx.delay(launchAt, () => {
                const airDur = 0.48;
                fx.telegraph(landPos.x, landPos.z, 1.35, airDur, '#ff5a14');

                const magma = new THREE.Mesh(fx.geos.rock, fx.toon('#4a2d24', { emissive: '#ff4b14', emissiveIntensity: 0.85 }));
                magma.scale.setScalar(0.68);
                fx.outline(magma, 0.04, '#2a1f36');
                const startP = pos.clone().add(new THREE.Vector3(0, 4.2, 0));
                magma.position.copy(startP);

                fx.add(magma, airDur, (dt, t) => {
                    magma.position.x = THREE.MathUtils.lerp(startP.x, landPos.x, t);
                    magma.position.z = THREE.MathUtils.lerp(startP.z, landPos.z, t);
                    magma.position.y = THREE.MathUtils.lerp(startP.y, 0.4, t) + Math.sin(t * Math.PI) * 3.8;
                    magma.rotation.x += dt * 10;
                    magma.rotation.y += dt * 8;
                    fx.emitAdd(magma.position, { count: 2, frame: 1, color: '#ffe44a', colorEnd: '#ff320a', speed: 2, up: 2, gravity: -1, size: 0.55, life: 0.32 });
                }, () => {
                    fx.starburst(landPos.clone().add(new THREE.Vector3(0, 0.8, 0)), { colors: ['#2a1f36', '#ff4b14', '#ffe44a'], size: 2.3, life: 0.35 });
                    fx.shockwave(landPos, { color: '#ff5a14', innerColor: '#ffe94a', radius: 2.2, life: 0.4 });
                    fx.decal(landPos, { kind: 'lava', radius: 1.4, life: 3.0, opacity: 0.82 });
                    fx.particles(landPos.clone().add(new THREE.Vector3(0, 0.4, 0)), { count: 12, color: '#6b4c3b', speed: 7.5, up: 5.5, shape: 'chip', size: 0.52, life: 0.68 });
                    fx.emitAdd(landPos.clone().add(new THREE.Vector3(0, 0.6, 0)), { count: 18, frame: 1, color: '#ffe44a', colorEnd: '#ff2e00', speed: 7, up: 5, gravity: 2, size: 0.62, life: 0.48 });
                    fx.emitAlpha(landPos.clone().add(new THREE.Vector3(0, 0.4, 0)), { count: 10, frame: 0, color: '#b89678', colorEnd: '#4d3a30', speed: 4.5, up: 2.5, gravity: 1, size: 0.9, sizeEnd: 1.7, life: 0.72, alpha: 0.65 });
                    fx.shake(1.1, 0.12);
                });
            });
        }
    },

    r(fx, ctx) {
        // 石化震荡 — Cataclysmic Ground Stomp -> Double Seismic Shockwave + 14 Concentric Tectonic Spikes + Violet Petrify Wave!
        const pos = ctx.casterPos.clone();

        // 1. Anticipation kinetic slam flash
        fx.flash('#b468ff', 0.22, 2.8);
        fx.shake(1.6, 0.35);
        fx.lightPulse(pos, '#b468ff', 12, 18, 0.65);
        fx.shockwave(pos, { color: '#c9925a', innerColor: '#d088ff', radius: 4.4, life: 0.55, heightRing: true });
        fx.shockwave(pos, { color: '#a456ff', innerColor: '#ffffff', radius: 3.6, life: 0.42, additive: true });
        fx.decal(pos, { kind: 'crater', radius: 4.2, life: 4.5, opacity: 0.92 });
        fx.starburst(pos.clone().add(new THREE.Vector3(0, 1.1, 0)), { colors: ['#2a1f36', '#a456ff', '#ffe4b0'], size: 3.6, life: 0.45 });
        fx.comicWord('石化震荡!', pos.clone().add(new THREE.Vector3(0, 2.9, 0)), '#e2b8ff', '#3e2614', 1.4);

        // Huge billowing radial dust ring & angular flying rubble
        fx.particles(pos.clone().add(new THREE.Vector3(0, 0.6, 0)), { count: 36, color: '#8a6d59', speed: 10.5, up: 7.5, shape: 'chip', size: 0.68, life: 0.85 });
        fx.emitAlpha(pos.clone().add(new THREE.Vector3(0, 0.4, 0)), { count: 38, frame: 0, color: '#e2c49c', colorEnd: '#8c6d56', speed: 8.5, up: 3.5, gravity: 1.5, size: 1.15, sizeEnd: 2.3, life: 0.9, alpha: 0.78 });
        fx.emitAdd(pos.clone().add(new THREE.Vector3(0, 0.8, 0)), { count: 30, frame: 4, color: '#d088ff', colorEnd: '#ffe088', speed: 9.5, up: 5, gravity: 4, size: 0.55, life: 0.65 });

        // 2. 14 Concentric Jagged Tectonic Rock Spikes bursting outward in a rolling wave!
        const ring = new THREE.Group();
        ring.position.copy(pos);
        const spikes = [];
        for (let i = 0; i < 14; i++) {
            const ang = (i / 14) * Math.PI * 2;
            const isOuter = i % 2 === 0;
            const rad = isOuter ? 3.25 : 2.15;
            const sp = new THREE.Mesh(fx.geos.spire, fx.toon(isOuter ? '#7e6250' : '#9c7e6a', { emissive: '#6e34b8', emissiveIntensity: isOuter ? 0.25 : 0.45 }));
            sp.position.set(Math.sin(ang) * rad, -3.2, Math.cos(ang) * rad);
            sp.rotation.set(Math.cos(ang) * 0.32, ang, -Math.sin(ang) * 0.32);
            const sc = isOuter ? 0.82 : 0.62;
            sp.scale.set(sc, sc * 0.95, sc);
            fx.outline(sp, 0.042, '#2a1f36');
            ring.add(sp);
            spikes.push({ mesh: sp, delay: isOuter ? 0.1 : 0.0 });
        }

        fx.add(ring, 1.65, (dt, t, age) => {
            fx.fadeNearCamera(ring, 2.5);
            spikes.forEach(s => {
                const upT = Math.max(0, Math.min(1, (age - s.delay) / 0.16));
                if (t < 0.75) {
                    s.mesh.position.y = THREE.MathUtils.lerp(-3.2, -0.15, 1 - Math.pow(1 - upT, 3));
                } else {
                    const downT = (t - 0.75) / 0.25;
                    s.mesh.position.y = THREE.MathUtils.lerp(-0.15, -3.5, downT * downT);
                }
            });
        });
    },

    _makeColossalVolcano(fx) {
        const group = new THREE.Group();
        const lavaMats = [];

        // Wide craggy terraced basalt mountain base (open crater top!)
        const baseGeo = new THREE.CylinderGeometry(1.15, 2.95, 3.85, 10, 4);
        const posAttr = baseGeo.attributes.position;
        for (let i = 0; i < posAttr.count; i++) {
            const y = posAttr.getY(i);
            const x = posAttr.getX(i);
            const z = posAttr.getZ(i);
            const ang = Math.atan2(z, x);
            const ridge = 1.0 + Math.sin(ang * 5) * 0.14 + Math.cos(ang * 3 + y) * 0.08;
            posAttr.setXYZ(i, x * ridge, y, z * ridge);
        }
        baseGeo.computeVertexNormals();
        const mountain = new THREE.Mesh(baseGeo, fx.toon('#6c4b3b'));
        mountain.position.y = 1.92;
        fx.outline(mountain, 0.06, '#2a1f36');
        group.add(mountain);

        // 5 Jagged Craggy Rim Peaks ringing the caldera
        for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2;
            const peak = new THREE.Mesh(fx.geos.spire, fx.toon('#563a2e'));
            peak.scale.set(0.75, 0.65 + (i % 2) * 0.22, 0.75);
            peak.position.set(Math.cos(a) * 1.15, 2.7, Math.sin(a) * 1.15);
            peak.rotation.set(Math.sin(a) * 0.3, a, -Math.cos(a) * 0.3);
            fx.outline(peak, 0.045, '#2a1f36');
            group.add(peak);
        }

        // Foothill boulders ringing the base
        for (let i = 0; i < 7; i++) {
            const a = (i / 7) * Math.PI * 2 + 0.3;
            const b = new THREE.Mesh(fx.geos.rock, fx.toon('#7d5d4b'));
            const s = 0.65 + (i % 3) * 0.25;
            b.scale.set(s * 1.2, s * 0.85, s);
            b.position.set(Math.cos(a) * 2.55, s * 0.45, Math.sin(a) * 2.55);
            fx.outline(b, 0.04, '#2a1f36');
            group.add(b);
        }

        // Glowing molten caldera pool at summit
        const calderaMat = fx.toon('#ffe042', { emissive: '#ff6a14', emissiveIntensity: 1.2 });
        lavaMats.push(calderaMat);
        const caldera = new THREE.Mesh(fx.geos.circle, calderaMat);
        caldera.rotation.x = -Math.PI / 2;
        caldera.position.y = 3.88;
        caldera.scale.setScalar(1.18);
        group.add(caldera);

        // 5 Glowing molten lava rivers snaking down the volcano slopes!
        for (let i = 0; i < 5; i++) {
            const a = (i / 5) * Math.PI * 2 + 0.2;
            const curve = new THREE.CatmullRomCurve3([
                new THREE.Vector3(Math.cos(a) * 0.95, 3.85, Math.sin(a) * 0.95),
                new THREE.Vector3(Math.cos(a + 0.14) * 1.65, 2.6, Math.sin(a + 0.14) * 1.65),
                new THREE.Vector3(Math.cos(a - 0.1) * 2.25, 1.35, Math.sin(a - 0.1) * 2.25),
                new THREE.Vector3(Math.cos(a + 0.08) * 2.95, 0.18, Math.sin(a + 0.08) * 2.95)
            ]);
            const lMat = fx.toon('#ff7218', { emissive: '#ff4800', emissiveIntensity: 0.95 });
            lavaMats.push(lMat);
            const river = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.18, 6, false), lMat);
            group.add(river);
        }

        // Roaring erupting magma geyser plume shader funnel rising from summit!
        const plumeMat = fx.assets.makeVortexMaterial({ colorA: '#ff320a', colorB: '#fff080', ink: '#3e1808', speed: 9.0, twist: 5.0, additive: true, opacity: 0.95 });
        const plume = new THREE.Mesh(fx.geos.funnel, plumeMat);
        plume.position.y = 5.4;
        plume.scale.set(1.5, 3.6, 1.5);
        group.add(plume);

        return { group, caldera, plume, plumeMat, lavaMats };
    },

    _spawnVolcanoMole(fx, volPos) {
        // Cute chunky Crayon Gopher/Mole bursting from dirt mound beside the volcano (authentic gen-2 detail!)
        const molePos = volPos.clone().add(new THREE.Vector3(3.1, 0, 1.6));
        const mGroup = new THREE.Group();
        mGroup.position.copy(molePos);

        const mound = new THREE.Mesh(fx.geos.sphere, fx.toon('#6c4b3b'));
        mound.scale.set(0.85, 0.35, 0.85);
        fx.outline(mound, 0.035, '#2a1f36');
        mGroup.add(mound);

        const body = new THREE.Group();
        const torso = new THREE.Mesh(fx.geos.sphere, fx.toon('#9e6b48'));
        torso.scale.set(0.55, 0.72, 0.55);
        torso.position.y = 0.55;
        fx.outline(torso, 0.035, '#2a1f36');
        body.add(torso);

        // Pink mole nose + fierce little eyes + mining helmet!
        const nose = new THREE.Mesh(fx.geos.sphere, fx.toon('#ff80a8'));
        nose.scale.set(0.16, 0.12, 0.14);
        nose.position.set(0, 0.62, 0.5);
        body.add(nose);
        for (const s of [-1, 1]) {
            const eye = new THREE.Mesh(fx.geos.sphere, new THREE.MeshBasicMaterial({ color: '#2a1f36' }));
            eye.scale.setScalar(0.09);
            eye.position.set(s * 0.2, 0.72, 0.46);
            body.add(eye);
        }
        const helm = new THREE.Mesh(fx.geos.sphere, fx.toon('#ffe44a'));
        helm.scale.set(0.52, 0.3, 0.52);
        helm.position.y = 1.08;
        fx.outline(helm, 0.03, '#2a1f36');
        body.add(helm);
        mGroup.add(body);

        fx.add(mGroup, 3.0, (dt, t, age) => {
            body.position.y = Math.abs(Math.sin(age * 9)) * 0.32 - (t > 0.82 ? (t - 0.82) * 5 : 0);
            body.rotation.y = Math.sin(age * 6) * 0.6;
        });
    }
};
