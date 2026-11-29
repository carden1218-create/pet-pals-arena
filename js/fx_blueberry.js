import * as THREE from 'three';

export const BLUEBERRY_FX = {
    atk(fx, ctx) {
        if (!ctx || !ctx.casterPos || !ctx.colors) return;
        const mesh = new THREE.Mesh(fx.geos.star, fx.toon(ctx.colors.main));
        mesh.scale.setScalar(0.7);
        fx.outline(mesh, 0.02);
        
        const core = new THREE.Mesh(fx.geos.sphere, new THREE.MeshBasicMaterial({ color: 0xffffff }));
        core.scale.setScalar(0.3);
        mesh.add(core);

        const fromPos = ctx.casterPos.clone().add(new THREE.Vector3(0, 1, 0));
        mesh.position.copy(fromPos);

        const maxDist = 4.0;
        const speed = 12.0;
        const life = maxDist / speed;

        fx.add(mesh, life, (dt, t) => {
            const move = speed * dt;
            mesh.translateX(Math.sin(ctx.ry) * move);
            mesh.translateZ(Math.cos(ctx.ry) * move);
            mesh.rotation.z += dt * 15;
            mesh.rotation.y += dt * 10;
            if (Math.random() < 0.4) {
                fx.particles(mesh.position, { color: ctx.colors.core, count: 2, size: 0.2, shape: 'sphere', speed: 2 });
            }
        });

        if (ctx.words && ctx.words.length > 0) {
            const word = ctx.words[ctx.seed % ctx.words.length] || "FREEZE!";
            fx.comicWord(word, fromPos, ctx.colors.core, ctx.colors.wordOl, 0.6);
        }
    },

    q(fx, ctx) {
        if (!ctx || !ctx.casterPos || !ctx.colors) return;
        const group = new THREE.Group();
        group.position.copy(ctx.casterPos);
        group.rotation.y = ctx.ry;

        for (let i = 0; i < 16; i++) {
            const mist = new THREE.Mesh(fx.geos.sphere, fx.toon(ctx.colors.main, { opacity: 0.5 }));
            const ang = (Math.random() - 0.5) * 1.0;
            const dist = 0.8 + Math.random() * 3.4;
            mist.position.set(Math.sin(ang) * dist, 0.5 + Math.random() * 0.5, Math.cos(ang) * dist);
            const scale = 0.4 + Math.random() * 0.6;
            mist.scale.setScalar(scale);
            group.add(mist);
        }

        fx.add(group, 1.1, (dt, t) => {
            group.children.forEach((m, idx) => {
                m.scale.x += dt * 1.5;
                m.scale.z += dt * 1.5;
                m.material.opacity = Math.max(0, 0.5 * (1 - t));
            });
            if (Math.random() < 0.6) {
                fx.particles(group.position, { color: ctx.colors.core, count: 4, size: 0.25, shape: 'star', speed: 4 });
            }
        });
    },

    e(fx, ctx) {
        if (!ctx || !ctx.casterPos) return;
        fx.flash('#1a3b5c', 0.3);
        const center = ctx.casterPos.clone();

        const ring = new THREE.Mesh(fx.geos.ring, fx.toon('#80d8ff', { opacity: 0.6 }));
        ring.position.copy(center);
        ring.position.y += 0.05;
        ring.rotation.x = -Math.PI / 2;
        fx.add(ring, 3.0, (dt, t) => {
            ring.scale.setScalar(6.0 * Math.min(1, t * 4));
            ring.material.opacity = Math.max(0, 0.6 * (1 - t));
        });

        for (let i = 0; i < 12; i++) {
            const angle = (i / 12) * Math.PI * 2;
            const spike = new THREE.Mesh(fx.geos.cone, fx.toon('#ffffff'));
            spike.scale.set(0.4, 1.5 + Math.random() * 1.0, 0.4);
            spike.position.set(center.x + Math.sin(angle) * 4.5, 0, center.z + Math.cos(angle) * 4.5);
            fx.outline(spike, 0.02);
            fx.add(spike, 1.5, (dt, t) => {
                spike.position.y = Math.min(1.0, t * 5) - 0.5;
                spike.scale.y = (1.5) * (1 - t * 0.3);
            });
        }
    },

    r(fx, ctx) {
        if (!ctx || !ctx.casterPos || !ctx.colors) return;
        const mammoth = this._makeMammoth(fx, ctx.colors);
        mammoth.position.copy(ctx.casterPos);
        mammoth.rotation.y = ctx.ry;

        const maxDist = 10.0;
        const speed = 12.5;
        const life = maxDist / speed;

        fx.add(mammoth, life, (dt, t) => {
            const move = speed * dt;
            mammoth.translateZ(move);
            mammoth.position.y = Math.abs(Math.sin(t * Math.PI * 10)) * 0.3;
            if (Math.random() < 0.5) {
                fx.particles(mammoth.position, { color: '#ffffff', count: 3, size: 0.3, shape: 'sphere', speed: 5 });
            }
        });

        fx.shake(1.4, 0.4);
        fx.comicWord("CRASH!", ctx.casterPos.clone().add(new THREE.Vector3(0, 2, 0)), ctx.colors.core, ctx.colors.wordOl, 1.2);
    },

    onTele(fx, ev) {
        if (!fx || !ev) return;
        if (ev.id && ev.id.includes('blueberry_e')) {
            const pos = new THREE.Vector3(ev.x, 0, ev.z);
            fx.shockwave(pos, { color: '#80d8ff', radius: ev.r || 1.2 });
        }
    },

    onStrike(fx, ev) {
        if (!fx || !ev) return;
        const pos = new THREE.Vector3(ev.x, 0, ev.z);
        fx.starburst(pos, { size: 2.2, colors: ['#2a1f36', '#80d8ff', '#ffffff'] });
        fx.particles(pos, { color: '#80d8ff', count: 12, size: 0.4, shape: 'star', speed: 6 });
        fx.shake(1.0, 0.15);
    },

    _makeMammoth(fx, colors) {
        const group = new THREE.Group();

        // Body
        const body = new THREE.Mesh(fx.geos.sphere, fx.toon(colors.main));
        body.scale.set(1.4, 1.2, 2.0);
        body.position.y = 1.2;
        fx.outline(body, 0.03);
        group.add(body);

        // Head
        const head = new THREE.Mesh(fx.geos.sphere, fx.toon(colors.mid));
        head.scale.set(1.0, 1.0, 1.2);
        head.position.set(0, 1.6, 1.5);
        fx.outline(head, 0.03);
        group.add(head);

        // Trunk via simple stacked spheres
        const trunkGroup = new THREE.Group();
        trunkGroup.position.set(0, 1.4, 2.3);
        for (let i = 0; i < 5; i++) {
            const seg = new THREE.Mesh(fx.geos.sphere, fx.toon(colors.main));
            seg.scale.setScalar(0.35 - i * 0.04);
            seg.position.set(0, -i * 0.3, i * 0.2);
            trunkGroup.add(seg);
        }
        group.add(trunkGroup);

        // Tusks
        for (let i = 0; i < 2; i++) {
            const tusk = new THREE.Mesh(fx.geos.cone, fx.toon('#ffffff'));
            tusk.scale.set(0.2, 0.8, 0.2);
            tusk.rotation.x = Math.PI / 4;
            tusk.position.set(i === 0 ? 0.5 : -0.5, 1.3, 2.2);
            group.add(tusk);
        }

        // Legs
        const legOffsets = [
            [0.9, 0.8], [-0.9, 0.8],
            [0.9, -0.8], [-0.9, -0.8]
        ];
        legOffsets.forEach(off => {
            const leg = new THREE.Mesh(fx.geos.cone, fx.toon(colors.main));
            leg.scale.set(0.5, 1.2, 0.5);
            leg.position.set(off[0], 0.6, off[1]);
            group.add(leg);
        });

        return group;
    }
};
