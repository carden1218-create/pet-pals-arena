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
        const group = new THREE.Group();
        group.position.copy(pos).add(new THREE.Vector3(0, -5, 0));
        const mesh = new THREE.Mesh(new THREE.ConeGeometry(1.2, 5, 6), fx.toon(ctx.colors.main));
        mesh.position.y = 2.5; fx.outline(mesh, 0.04); group.add(mesh);
        for (let i = 0; i < 3; i++) {
            const crack = new THREE.Mesh(fx.geos.box, new THREE.MeshBasicMaterial({ color: ctx.colors.core }));
            crack.scale.set(0.08, 3, 0.08); crack.position.set(Math.sin(i*2)*0.6, 2, Math.cos(i*2)*0.6); group.add(crack);
        }
        fx.add(group, 1.2, (dt, t) => {
            fx.fadeNearCamera(group, 3.2);
            if (t < 0.3) group.position.y = THREE.MathUtils.lerp(-5, 0, t / 0.3);
            else if (t > 0.8) group.position.y -= dt * 10;
            if (t >= 0.3 && t - dt < 0.3) {
                fx.shockwave(pos, { color: ctx.colors.core, radius: 3.0, life: 0.5 });
                fx.particles(pos, { color: ctx.colors.main, count: 16, speed: 8 });
                fx.shake(1.5, 0.15);
            }
        });
    },

    e(fx, ctx) {
        if (!ctx || !ctx.targetPos || !ctx.colors) return;
        const pos = ctx.targetPos.clone();
        const volcano = new THREE.Group();
        volcano.position.copy(pos);
        const mountain = new THREE.Mesh(new THREE.ConeGeometry(1.2, 1.3, 10), fx.toon('#8d5a3b'));
        mountain.position.y = 0.65; fx.outline(mountain, 0.03); volcano.add(mountain);
        for (let i = 0; i < 4; i++) {
            const lava = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.1, 0.08), new THREE.MeshBasicMaterial({ color: '#ff7a1f' }));
            const ang = i * Math.PI / 2; lava.position.set(Math.sin(ang)*0.5, 0.65, Math.cos(ang)*0.5); volcano.add(lava);
        }
        fx.add(volcano, 3.0, (dt, t) => {
            fx.fadeNearCamera(volcano, 2.8);
            if (t < 0.08) volcano.scale.set(1.0, t / 0.08, 1.0);
            else if (t > 0.8) volcano.scale.y = 1 - (t - 0.8) / 0.2;
            else volcano.scale.setScalar(1.0);
            if (t >= 0.1 && t - dt < 0.1) {
                fx.shockwave(pos, { color: '#ff7a1f', radius: 2.5 });
                fx.particles(pos.clone().add(new THREE.Vector3(0, 1.2, 0)), { color: ctx.colors.core, count: 8, speed: 4 });
            }
        });
    },

    r(fx, ctx) {
        if (!ctx || !ctx.casterPos || !ctx.colors) return;
        const pos = ctx.casterPos.clone();
        fx.shockwave(pos, { color: ctx.colors.core, radius: 3.2, life: 0.5 });
        fx.shake(1.6, 0.25); fx.flash('#5d4037', 0.15);
        const ring = new THREE.Group(); ring.position.copy(pos);
        for (let i = 0; i < 8; i++) {
            const angle = (i / 8) * Math.PI * 2;
            const spike = new THREE.Mesh(new THREE.ConeGeometry(0.4, 1.5, 4), fx.toon(ctx.colors.main));
            spike.position.set(Math.sin(angle)*2.5, -0.5, Math.cos(angle)*2.5); spike.rotation.y = angle;
            fx.outline(spike, 0.03); ring.add(spike);
        }
        fx.add(ring, 1.2, (dt, t) => {
            fx.fadeNearCamera(ring, 4.0);
            ring.children.forEach(s => {
                if (t < 0.2) s.position.y = THREE.MathUtils.lerp(-0.5, 0.8, t/0.2);
                else if (t > 0.8) s.position.y = THREE.MathUtils.lerp(0.8, -1.0, (t-0.8)/0.2);
            });
            if (t >= 0.1 && t - dt < 0.1) fx.comicWord("石化!", pos.clone().add(new THREE.Vector3(0, 2, 0)), ctx.colors.core, ctx.colors.wordOl, 1.1);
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
