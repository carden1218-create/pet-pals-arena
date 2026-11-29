import * as THREE from 'three';

export const COCO_FX = {
    atk(fx, ctx) {
        const mesh = new THREE.Group();
        const core = new THREE.Mesh(fx.geos.sphere, fx.toon(ctx.colors.main, { opacity: 0.8 }));
        core.scale.set(0.8, 0.8, 1.2);
        fx.outline(core, 0.03);
        mesh.add(core);

        for (let i = 0; i < 4; i++) {
            const drop = new THREE.Mesh(fx.geos.sphere, fx.toon(ctx.colors.core, { opacity: 0.9 }));
            drop.scale.setScalar(0.25);
            drop.position.set((Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.6, -0.4 - i * 0.3);
            mesh.add(drop);
        }

        mesh.position.copy(ctx.casterPos);
        mesh.position.y += 1.0;
        mesh.rotation.y = ctx.ry;

        const maxDist = 4;
        const speed = 12;
        const life = maxDist / speed;

        fx.add(mesh, life, (dt, t) => {
            const move = speed * dt;
            mesh.translateZ(move);
            core.rotation.x += dt * 10;
            if (Math.random() < 0.4) {
                fx.particles(mesh.position, { color: ctx.colors.mid, count: 1, speed: 2, size: 0.3, shape: 'sphere' });
            }
            if (t >= 0.95) {
                fx.shockwave(mesh.position, { color: ctx.colors.core, radius: 1.15 });
                fx.starburst(mesh.position, { colors: [ctx.colors.main, ctx.colors.core, '#ffffff'], size: 1.2 });
            }
        });

        fx.comicWord("CRASH!", ctx.casterPos.clone().add(new THREE.Vector3(0, 1.5, 0)), ctx.colors.core, ctx.colors.wordOl, 0.6);
    },

    q(fx, ctx) {
        const group = new THREE.Group();
        group.position.copy(ctx.casterPos);
        group.position.y += 0.5;
        group.rotation.y = ctx.ry;

        const rings = [];
        for (let j = 0; j < 6; j++) {
            const ring = new THREE.Mesh(fx.geos.ring, fx.toon(ctx.colors.main, { opacity: 0.7, double: true }));
            ring.rotation.x = Math.PI / 2;
            ring.position.y = j * 0.4;
            ring.scale.setScalar(0.6 + j * 0.15);
            group.add(ring);
            rings.push(ring);
        }

        const head = new THREE.Mesh(fx.geos.sphere, fx.toon(ctx.colors.core));
        head.scale.set(0.6, 0.5, 0.9);
        head.position.set(0, 2.2, 0.5);
        fx.outline(head, 0.02);
        group.add(head);

        const maxDist = 8;
        const speed = 7;
        const life = maxDist / speed;

        fx.add(group, life, (dt, t) => {
            const move = speed * dt;
            group.translateZ(move);
            group.rotation.y += dt * 15;
            rings.forEach((r, idx) => {
                r.rotation.z += dt * (idx % 2 === 0 ? 5 : -5);
            });
            if (Math.random() < 0.5) {
                fx.particles(group.position, { color: ctx.colors.mid, count: 2, speed: 4, size: 0.3, shape: 'sphere' });
            }
        });

        fx.comicWord("漩涡!", ctx.casterPos.clone().add(new THREE.Vector3(0, 2, 0)), ctx.colors.main, ctx.colors.wordOl, 0.7);
    },

    e(fx, ctx) {
        // Phase 1: Swirling whirlpool charge above caster
        const cloud = new THREE.Group();
        cloud.position.copy(ctx.casterPos).y += 2.5;
        for (let i = 0; i < 5; i++) {
            const ring = new THREE.Mesh(fx.geos.ring, fx.toon(ctx.colors.main, { opacity: 0.6, double: true }));
            ring.rotation.x = Math.PI / 2;
            ring.position.y = i * 0.2;
            ring.scale.setScalar(1.2 - i * 0.15);
            cloud.add(ring);
        }
        fx.add(cloud, 0.8, (dt, t) => {
            cloud.rotation.y += dt * 12;
            if (Math.random() < 0.3) {
                fx.particles(cloud.position, { color: ctx.colors.core, count: 1, speed: 3, size: 0.2, shape: 'sphere' });
            }
        });

        // Phase 2: Huge curling wave wall + Octopus & Ship sweeping 14 units
        const waveWall = new THREE.Group();
        waveWall.position.copy(ctx.casterPos);
        waveWall.rotation.y = ctx.ry;

        const wallMesh = new THREE.Mesh(fx.geos.cone, fx.toon(ctx.colors.main, { opacity: 0.8 }));
        wallMesh.scale.set(7, 3, 1.5);
        wallMesh.position.set(0, 1.5, 2);
        fx.outline(wallMesh, 0.04);
        waveWall.add(wallMesh);

        // Octopus
        const octo = new THREE.Group();
        const oHead = new THREE.Mesh(fx.geos.sphere, fx.toon('#ff6b81'));
        oHead.scale.set(0.8, 1.0, 0.8);
        oHead.position.set(0, 2.0, 1.5);
        octo.add(oHead);
        for (let i = 0; i < 8; i++) {
            const tentacle = new THREE.Mesh(fx.geos.cone, fx.toon('#ff4757'));
            tentacle.scale.set(0.2, 1.0, 0.2);
            const ang = (i / 8) * Math.PI * 2;
            tentacle.position.set(Math.cos(ang) * 0.5, 1.5, 1.5 + Math.sin(ang) * 0.5);
            tentacle.rotation.z = Math.cos(ang) * 0.5;
            octo.add(tentacle);
        }
        waveWall.add(octo);

        // Broken ship
        const ship = new THREE.Group();
        const hull = new THREE.Mesh(fx.geos.box, fx.toon('#8d6e63'));
        hull.scale.set(1.5, 0.6, 2.5);
        hull.position.set(1.5, 0.3, 3);
        ship.add(hull);
        const mast = new THREE.Mesh(fx.geos.cone, fx.toon('#d7ccc8'));
        mast.scale.set(0.15, 2.0, 0.15);
        mast.position.set(1.5, 1.5, 3);
        ship.add(mast);
        waveWall.add(ship);

        const distE = 14;
        const speedE = distE / 0.5;
        fx.add(waveWall, 0.5, (dt, t) => {
            waveWall.translateZ(speedE * dt);
            octo.rotation.y += dt * 10;
        });

        // Phase 3: Ground whirlpool r2.5 for 2.0s spawned at offset
        const targetOffsetPos = ctx.casterPos.clone().add(new THREE.Vector3(Math.sin(ctx.ry) * 7, 0, Math.cos(ctx.ry) * 7));
        fx.telegraph(targetOffsetPos.x, targetOffsetPos.z, 2.5, 1.3, ctx.colors.main);
        
        setTimeout(() => {
            const groundPool = new THREE.Group();
            groundPool.position.copy(targetOffsetPos);
            groundPool.position.y += 0.03;
            for (let i = 0; i < 3; i++) {
                const ring = new THREE.Mesh(fx.geos.ring, fx.toon(ctx.colors.core, { opacity: 0.7, double: true }));
                ring.rotation.x = -Math.PI / 2;
                ring.scale.setScalar(2.5 - i * 0.7);
                groundPool.add(ring);
            }
            fx.add(groundPool, 2.0, (dt, t) => {
                groundPool.rotation.z -= dt * 5;
            });
        }, 1300);

        fx.comicWord("巨浪冲击!", ctx.casterPos.clone().add(new THREE.Vector3(0, 3, 0)), ctx.colors.core, ctx.colors.wordOl, 0.9);
    },

    r(fx, ctx) {
        const bubble = new THREE.Group();
        const sphere = new THREE.Mesh(fx.geos.sphere, fx.toon(ctx.colors.main, { opacity: 0.4 }));
        sphere.scale.setScalar(1.2);
        fx.outline(sphere, 0.03);
        bubble.add(sphere);

        const highlight = new THREE.Mesh(fx.geos.sphere, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.8 }));
        highlight.scale.setScalar(0.3);
        highlight.position.set(0.4, 0.4, 0.8);
        bubble.add(highlight);

        bubble.position.copy(ctx.casterPos).y += 1.0;
        const speed = 9;
        const maxDist = 12;
        const life = maxDist / speed;

        fx.add(bubble, life, (dt, t) => {
            const move = speed * dt;
            bubble.translateZ(move);
            bubble.position.y += Math.sin(t * 20) * 0.05;
            if (Math.random() < 0.2) {
                fx.particles(bubble.position, { color: ctx.colors.core, count: 1, speed: 2, size: 0.2, shape: 'sphere' });
            }
            if (t >= 0.95) {
                fx.shockwave(bubble.position, { color: ctx.colors.core, radius: 2.0 });
                fx.starburst(bubble.position, { colors: [ctx.colors.main, ctx.colors.core, '#ffffff'], size: 2.0 });
                fx.shake(1.2, 0.15);
                fx.comicWord("浪涌!", bubble.position.clone().add(new THREE.Vector3(0, 1.5, 0)), ctx.colors.core, ctx.colors.wordOl, 1.0);
            }
        });
    },

    onTele(fx, ev) {
        if (!ev) return;
        if (ev.id && ev.id.includes('coco')) {
            fx.telegraph(ev.x, ev.z, ev.r || 2.5, ev.dur || 0.5, '#00bcd4');
        }
    },

    onStrike(fx, ev) {
        if (!ev) return;
        const pos = new THREE.Vector3(ev.x, 0, ev.z);
        fx.shockwave(pos, { color: '#00e5ff', radius: ev.r || 2.0 });
        fx.starburst(pos, { colors: ['#00bcd4', '#00e5ff', '#ffffff'], size: 1.8 });
        fx.particles(pos, { color: '#00bcd4', count: 12, speed: 6, shape: 'sphere', size: 0.4 });
        fx.shake(1.4, 0.15);
        fx.comicWord("水泡破裂!", pos.clone().add(new THREE.Vector3(0, 2, 0)), '#00e5ff', '#004c8c', 0.9);
    }
};
