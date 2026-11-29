import * as THREE from 'three';

export const TARO_FX = {
    atk(fx, ctx) {
        if (!ctx || !ctx.targetPos || !ctx.colors) return;
        const targetPos = ctx.targetPos.clone();
        
        // Rock chunk starts in the air and drops down after 0.35s delay handled visually
        const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1.2), fx.toon(ctx.colors.main));
        fx.outline(rock, 0.04);
        rock.position.copy(targetPos).add(new THREE.Vector3(0, 12, 0));
        rock.scale.setScalar(0.8);

        fx.add(rock, 0.5, (dt, t) => {
            rock.rotation.x += dt * 5;
            rock.rotation.y += dt * 8;
            // Drop phase mapped to t (total life 0.5s, delay simulation or immediate fast drop)
            rock.position.y = THREE.MathUtils.lerp(targetPos.y + 12, targetPos.y + 0.5, t * 2);
            if (t >= 0.5 && t - dt < 0.5) {
                fx.shockwave(targetPos, { color: ctx.colors.core, radius: 2.2, life: 0.4 });
                fx.particles(targetPos, { color: ctx.colors.main, count: 12, speed: 6, shape: 'chip' });
                fx.starburst(targetPos, { colors: [ctx.colors.main, ctx.colors.core, '#ffffff'], size: 1.5, life: 0.3 });
                fx.shake(1.2, 0.1);
                fx.comicWord(ctx.words?.[ctx.seed % (ctx.words.length || 1)] || "SMASH!", targetPos.clone().add(new THREE.Vector3(0, 1.5, 0)), ctx.colors.core, ctx.colors.wordOl, 0.9);
            }
            if (t >= 0.5) {
                rock.scale.setScalar(0.8 * (1 - (t - 0.5) * 2));
            }
        });
    },

    q(fx, ctx) {
        if (!ctx || !ctx.targetPos || !ctx.colors) return;
        const pos = ctx.targetPos.clone();
        
        const spireGroup = new THREE.Group();
        spireGroup.position.copy(pos).add(new THREE.Vector3(0, -5, 0));
        
        const spireMesh = new THREE.Mesh(new THREE.ConeGeometry(1.2, 5, 6), fx.toon(ctx.colors.main));
        spireMesh.position.y = 2.5;
        fx.outline(spireMesh, 0.04);
        spireGroup.add(spireMesh);

        // Add crack lines
        for (let i = 0; i < 3; i++) {
            const crack = new THREE.Mesh(fx.geos.box, new THREE.MeshBasicMaterial({ color: ctx.colors.core }));
            crack.scale.set(0.1, 3, 0.1);
            crack.position.set(Math.sin(i * 2) * 0.6, 2, Math.cos(i * 2) * 0.6);
            spireGroup.add(crack);
        }

        fx.add(spireGroup, 1.2, (dt, t) => {
            if (t < 0.3) {
                spireGroup.position.y = THREE.MathUtils.lerp(-5, 0, t / 0.3);
            } else {
                spireGroup.position.y = 0;
            }
            if (t >= 0.3 && t - dt < 0.3) {
                fx.shockwave(pos, { color: ctx.colors.core, radius: 3.0, life: 0.5 });
                fx.particles(pos, { color: ctx.colors.main, count: 16, speed: 8, shape: 'chip' });
                fx.shake(1.5, 0.15);
            }
            if (t > 0.8) {
                spireGroup.position.y -= dt * 10;
            }
        });
    },

    e(fx, ctx) {
        if (!ctx || !ctx.targetPos || !ctx.colors) return;
        const pos = ctx.targetPos.clone();

        // Volcano mountain
        const volcano = new THREE.Group();
        volcano.position.copy(pos);
        volcano.scale.setScalar(0.01);

        const mountain = new THREE.Mesh(new THREE.ConeGeometry(2.5, 2.0, 8), fx.toon('#5d4037'));
        mountain.position.y = 1.0;
        fx.outline(mountain, 0.05);
        volcano.add(mountain);

        // Crater lava stripes
        for (let i = 0; i < 4; i++) {
            const lava = new THREE.Mesh(fx.geos.box, new THREE.MeshBasicMaterial({ color: ctx.colors.core }));
            lava.scale.set(0.2, 1.8, 0.2);
            const ang = i * Math.PI / 2;
            lava.position.set(Math.sin(ang) * 1.0, 1.0, Math.cos(ang) * 1.0);
            volcano.add(lava);
        }

        // Gopher
        const gopher = new THREE.Group();
        gopher.position.set(0, -1, 0);
        const gHead = new THREE.Mesh(fx.geos.sphere, fx.toon('#a1887f'));
        gHead.scale.set(0.6, 0.7, 0.6);
        fx.outline(gHead, 0.03);
        
        const gEar1 = new THREE.Mesh(fx.geos.cone, fx.toon('#8d6e63'));
        gEar1.scale.set(0.2, 0.3, 0.2);
        gEar1.position.set(0.3, 0.5, 0);
        const gEar2 = gEar1.clone();
        gEar2.position.x = -0.3;
        
        const gEye1 = new THREE.Mesh(fx.geos.sphere, new THREE.MeshBasicMaterial({ color: 0x000000 }));
        gEye1.scale.setScalar(0.08);
        gEye1.position.set(0.2, 0.1, 0.5);
        const gEye2 = gEye1.clone();
        gEye2.position.x = -0.2;

        gopher.add(gHead, gEar1, gEar2, gEye1, gEye2);
        volcano.add(gopher);

        fx.add(volcano, 4.0, (dt, t) => {
            if (t < 0.15) {
                volcano.scale.setScalar(THREE.MathUtils.lerp(0.01, 1.2, t / 0.15));
            } else {
                volcano.scale.setScalar(1.2);
            }

            // Gopher pop out animation
            if (t > 0.2 && t < 0.6) {
                gopher.position.y = THREE.MathUtils.lerp(-1, 1.2, (t - 0.2) / 0.4);
            } else if (t >= 0.6) {
                gopher.position.y = THREE.MathUtils.lerp(1.2, -1, Math.min(1, (t - 0.6) / 0.2));
            }

            if (t > 0.3 && Math.random() < 0.25) {
                fx.particles(pos.clone().add(new THREE.Vector3(0, 2, 0)), { color: ctx.colors.main, count: 2, speed: 4, size: 0.3, shape: 'sphere' });
            }
        });
    },

    r(fx, ctx) {
        if (!ctx || !ctx.casterPos || !ctx.colors) return;
        const pos = ctx.casterPos.clone();

        // Stomp shockwave & rock spikes ring
        fx.shockwave(pos, { color: ctx.colors.core, radius: 3.2, life: 0.5, thickness: 0.4 });
        fx.shake(1.6, 0.25);
        fx.flash('#5d4037', 0.15);

        const ringGroup = new THREE.Group();
        ringGroup.position.copy(pos);

        for (let i = 0; i < 8; i++) {
            const angle = (i / 8) * Math.PI * 2;
            const spike = new THREE.Mesh(new THREE.ConeGeometry(0.4, 1.5, 4), fx.toon(ctx.colors.main));
            spike.position.set(Math.sin(angle) * 2.5, -0.5, Math.cos(angle) * 2.5);
            spike.rotation.y = angle;
            fx.outline(spike, 0.03);
            ringGroup.add(spike);
        }

        fx.add(ringGroup, 1.0, (dt, t) => {
            ringGroup.children.forEach((spike, idx) => {
                if (t < 0.2) {
                    spike.position.y = THREE.MathUtils.lerp(-0.5, 0.8, t / 0.2);
                } else if (t > 0.7) {
                    spike.position.y = THREE.MathUtils.lerp(0.8, -1.0, (t - 0.7) / 0.3);
                }
            });
            if (t >= 0.1 && t - dt < 0.1) {
                fx.comicWord("石化!", pos.clone().add(new THREE.Vector3(0, 2, 0)), ctx.colors.core, ctx.colors.wordOl, 1.1);
            }
        });
    },

    onTele(fx, ev) {
        if (!fx || !ev) return;
        const pos = new THREE.Vector3(ev.x, 0.02, ev.z);
        fx.telegraph(ev.x, ev.z, ev.r || 1.2, ev.dur || 0.5, '#8d6e63');
    },

    onStrike(fx, ev) {
        if (!fx || !ev) return;
        const pos = new THREE.Vector3(ev.x, 0, ev.z);
        fx.shockwave(pos, { color: '#a1887f', radius: ev.r || 1.5, life: 0.4 });
        fx.particles(pos, { color: '#5d4037', count: 10, speed: 5, shape: 'chip' });
        fx.shake(1.0, 0.1);
    }
};
