import * as THREE from 'three';

export const CHESTNUT_FX = {
    atk(fx, ctx) {
        if (!ctx || !ctx.casterPos) return;
        const group = new THREE.Group();
        group.position.copy(ctx.casterPos);
        group.rotation.y = ctx.ry || 0;

        // Crescent sword-slash arc
        for (let i = 0; i < 5; i++) {
            const angleOffset = (i - 2) * 0.25;
            const mesh = new THREE.Mesh(fx.geos.cone, fx.toon(ctx.colors.main));
            mesh.scale.set(0.3, 0.8, 0.3);
            mesh.position.set(Math.sin(angleOffset) * 1.8, 1.0, Math.cos(angleOffset) * 1.8);
            mesh.rotation.z = angleOffset;
            fx.outline(mesh, 0.02);
            group.add(mesh);
        }

        fx.add(group, 0.35, (dt, t) => {
            group.scale.setScalar(1 + t * 0.5);
            group.children.forEach((c, idx) => {
                c.material.opacity = 1 - t;
            });
        });

        fx.particles(ctx.casterPos.clone().add(new THREE.Vector3(0, 1, 0)), {
            color: ctx.colors.core,
            count: 10,
            speed: 6,
            shape: 'chip',
            life: 0.4
        });

        const word = (ctx.words && ctx.words[ctx.seed % ctx.words.length]) || 'SLASH!';
        fx.comicWord(word, ctx.casterPos.clone().add(new THREE.Vector3(0, 2, 0)), ctx.colors.core, ctx.colors.wordOl, 0.8);
    },

    q(fx, ctx) {
        if (!ctx || !ctx.casterPos) return;
        const group = new THREE.Group();
        
        // 4 spinning saw-blade swords orbiting at r1.8 for 6s
        for (let i = 0; i < 4; i++) {
            const bladeGroup = new THREE.Group();
            const blade = new THREE.Mesh(fx.geos.cone, fx.toon(ctx.colors.main));
            blade.scale.set(0.2, 1.2, 0.4);
            blade.rotation.x = Math.PI / 2;
            fx.outline(blade, 0.02);

            const guard = new THREE.Mesh(fx.geos.box, fx.toon(ctx.colors.core));
            guard.scale.set(0.6, 0.2, 0.2);
            guard.position.set(0, -0.4, 0);

            bladeGroup.add(blade, guard);
            bladeGroup.userData = { angleOffset: (i * Math.PI) / 2 };
            group.add(bladeGroup);
        }

        fx.add(group, 6.0, (dt, t, age) => {
            const casterPos = ctx.casterLive ? ctx.casterLive() : ctx.casterPos;
            if (casterPos) group.position.copy(casterPos);
            group.rotation.y += dt * 5;

            group.children.forEach(bg => {
                const ang = bg.userData.angleOffset + age * 6;
                bg.position.set(Math.sin(ang) * 1.8, 1.0, Math.cos(ang) * 1.8);
                bg.rotation.z = age * 10;
            });
        });

        fx.comicWord("SPIN!", ctx.casterPos.clone().add(new THREE.Vector3(0, 2.2, 0)), ctx.colors.main, ctx.colors.wordOl, 0.6);
    },

    e(fx, ctx) {
        if (!ctx || !ctx.casterPos) return;
        
        // Dash visual: Giant glowing sword with speed lines
        const giantSword = new THREE.Group();
        const blade = new THREE.Mesh(fx.geos.cone, fx.toon(ctx.colors.core));
        blade.scale.set(0.6, 3.0, 0.6);
        blade.position.y = 1.5;
        fx.outline(blade, 0.03);

        const guard = new THREE.Mesh(fx.geos.box, fx.toon(ctx.colors.main));
        guard.scale.set(1.4, 0.3, 0.5);
        guard.position.y = 0.5;

        giantSword.add(blade, guard);
        giantSword.position.copy(ctx.casterPos);
        giantSword.rotation.y = ctx.ry || 0;

        fx.add(giantSword, 0.5, (dt, t) => {
            const move = (8 / 0.5) * dt;
            giantSword.translateZ(move);
            giantSword.scale.setScalar(1 - t * 0.3);
            if (Math.random() < 0.5) {
                fx.particles(giantSword.position.clone().add(new THREE.Vector3(0, 1, 0)), {
                    color: ctx.colors.main,
                    count: 3,
                    speed: 4,
                    shape: 'chip',
                    life: 0.3
                });
            }
        });

        fx.comicWord("剑气!", ctx.casterPos.clone().add(new THREE.Vector3(0, 2.5, 0)), ctx.colors.core, ctx.colors.wordOl, 1.0);

        // Subsequent vortex of 8 swords orbiting r2.6 for 2s
        const vortexGroup = new THREE.Group();
        vortexGroup.position.copy(ctx.casterPos);
        
        for (let i = 0; i < 8; i++) {
            const s = new THREE.Mesh(fx.geos.cone, fx.toon(ctx.colors.main));
            s.scale.set(0.25, 1.5, 0.25);
            s.rotation.x = Math.PI / 3;
            const ang = (i / 8) * Math.PI * 2;
            s.position.set(Math.sin(ang) * 2.6, 1.2, Math.cos(ang) * 2.6);
            vortexGroup.add(s);
        }

        fx.add(vortexGroup, 2.0, (dt, t, age) => {
            vortexGroup.rotation.y -= dt * 6;
            vortexGroup.scale.setScalar(1 - t * 0.2);
        });
    },

    r(fx, ctx) {
        if (!ctx || !ctx.targetPos) return;
        
        // Ring of 9 swords fall from the sky around target r2.5
        const targetPos = ctx.targetPos.clone();
        for (let i = 0; i < 9; i++) {
            const sword = new THREE.Mesh(fx.geos.cone, fx.toon(ctx.colors.core));
            sword.scale.set(0.3, 2.0, 0.3);
            const ang = (i / 9) * Math.PI * 2;
            const spawnPos = targetPos.clone().add(new THREE.Vector3(Math.sin(ang) * 2.5, 10, Math.cos(ang) * 2.5));
            sword.position.copy(spawnPos);
            sword.rotation.x = Math.PI;

            fx.add(sword, 0.8, (dt, t) => {
                if (sword.position.y > 0.5) {
                    sword.position.y -= dt * 25;
                    if (sword.position.y <= 0.5) {
                        sword.position.y = 0.5;
                        if (i === 0) {
                            fx.shockwave(targetPos, { color: ctx.colors.core, radius: 2.8 });
                            fx.shake(1.2, 0.15);
                        }
                    }
                }
            });
        }
    },

    onTele(fx, ev) {
        if (!ev) return;
        const pos = new THREE.Vector3(ev.x, 0.05, ev.z);
        fx.telegraph(ev.x, ev.z, ev.r || 2.8, ev.dur || 0.6, '#ffe44a');
    },

    onStrike(fx, ev) {
        if (!ev) return;
        const pos = new THREE.Vector3(ev.x, 1.0, ev.z);
        fx.starburst(pos, { size: 2.5, colors: ['#ffffff', '#ffe44a', '#ff6d28'] });
        fx.shockwave(pos, { color: '#ffe44a', radius: 3.0 });
        fx.shake(1.5, 0.2);

        // Crossed X-shaped light slashes
        for (let i = 0; i < 2; i++) {
            const slash = new THREE.Mesh(fx.geos.box, fx.toon('#ffffff'));
            slash.scale.set(0.2, 4.0, 0.2);
            slash.rotation.z = (i === 0 ? 1 : -1) * (Math.PI / 4);
            slash.position.copy(pos);
            fx.add(slash, 0.3, (dt, t) => {
                slash.scale.x = 0.2 + t * 2;
                slash.material.opacity = 1 - t;
            });
        }

        fx.comicWord("斩!", pos.clone().add(new THREE.Vector3(0, 1.5, 0)), '#ffe44a', '#2a1f36', 1.2);
    }
};
