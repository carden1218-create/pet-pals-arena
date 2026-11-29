import * as THREE from 'three';

export const CHILI_FX = {
    atk(fx, ctx) {
        const mesh = new THREE.Mesh(fx.geos.sphere, fx.toon(ctx.colors.main));
        mesh.scale.set(0.6, 0.4, 0.4);
        fx.outline(mesh);
        fx.projectile({
            from: ctx.casterPos, dir: ctx.ry, speed: 14, maxDist: 4, mesh,
            update: (dt, p) => {
                mesh.rotation.z += dt * 20;
                if (Math.random() < 0.3) fx.particles(mesh.position, { color: ctx.colors.mid, count: 1, size: 0.2, shape: 'sphere' });
            }
        });
        fx.comicWord("WHOOSH!", ctx.casterPos, ctx.colors.core, ctx.colors.wordOl, 0.6);
    },

    q(fx, ctx) {
        const group = new THREE.Group();
        group.position.copy(ctx.casterPos);
        group.rotation.y = ctx.ry;
        for (let i = 0; i < 12; i++) {
            const flame = this._makeFlame(fx, ctx.colors.main);
            const ang = (Math.random() - 0.5) * 1.2;
            const dist = 1 + Math.random() * 3.5;
            flame.position.set(Math.sin(ang) * dist, 0, Math.cos(ang) * dist);
            flame.scale.setScalar(0.5 + Math.random());
            group.add(flame);
        }
        fx.add(group, 2.0, (dt, t) => {
            group.children.forEach(f => {
                f.scale.y = (0.5 + Math.random()) * (1 - t);
                if (Math.random() < 0.1) fx.particles(f.getWorldPosition(new THREE.Vector3()), { color: ctx.colors.mid, count: 1, size: 0.1 });
            });
        });
    },

    e(fx, ctx) {
        const wall = new THREE.Group();
        wall.position.copy(ctx.casterPos); wall.rotation.y = ctx.ry;
        for (let i = 0; i < 14; i++) {
            const f = this._makeFlame(fx, ctx.colors.main);
            f.position.z = i * 0.5; f.scale.setScalar(1.2);
            wall.add(f);
        }
        fx.add(wall, 3.2, (dt, t) => {
            wall.children.forEach((f, i) => {
                const wave = Math.sin(t * 10 + i * 0.5) * 0.5 + 1;
                f.scale.y = wave * (1 - t);
                f.material.color.set(t > 0.5 ? '#ffffff' : (t > 0.3 ? '#ff9800' : ctx.colors.main));
            });
        });
        // 2 Fire Dragons
        for (let i = 0; i < 2; i++) {
            const dragon = this._makeSerpent(fx, ctx.colors.mid);
            dragon.position.copy(ctx.casterPos).add(new THREE.Vector3(i ? 1 : -1, 0, 0));
            fx.add(dragon, 4.5, (dt, t) => {
                const target = ctx.oppLive();
                dragon.lookAt(target);
                dragon.translateZ(dt * 4);
                dragon.children.forEach((seg, si) => {
                    seg.position.y = Math.sin(t * 15 + si * 0.5) * 0.3;
                });
            });
        }
    },

    r(fx, ctx) {
        for (let i = 0; i < 4; i++) {
            const tornado = new THREE.Group();
            for (let j = 0; j < 5; j++) {
                const ring = new THREE.Mesh(fx.geos.ring, fx.toon(ctx.colors.main));
                ring.position.y = j * 0.4; ring.rotation.x = Math.PI / 2;
                ring.scale.setScalar(0.5 + j * 0.3);
                tornado.add(ring);
            }
            tornado.position.copy(ctx.casterPos);
            const angle = ctx.ry + (i - 1.5) * 0.3;
            fx.add(tornado, 1.5, (dt, t) => {
                tornado.position.x += Math.sin(angle) * dt * 8;
                tornado.position.z += Math.cos(angle) * dt * 8;
                tornado.rotation.y += dt * 10;
                tornado.scale.setScalar(1 - t);
            });
        }
    },

    _makeFlame(fx, col) {
        const mesh = new THREE.Mesh(fx.geos.cone, fx.toon(col));
        mesh.position.y = 0.5; fx.outline(mesh, 0.02); return mesh;
    },

    _makeSerpent(fx, col) {
        const group = new THREE.Group();
        for (let i = 0; i < 10; i++) {
            const seg = new THREE.Mesh(fx.geos.sphere, fx.toon(col));
            seg.scale.setScalar(0.5 - i * 0.04);
            seg.position.z = -i * 0.4;
            if (i === 0) { // Head
                const eye1 = new THREE.Mesh(fx.geos.sphere, new THREE.MeshBasicMaterial({ color: 0 }));
                eye1.scale.setScalar(0.2); eye1.position.set(0.2, 0.2, 0.3);
                const eye2 = eye1.clone();
                eye2.position.x = -0.2;
                seg.add(eye1, eye2);
            }
            group.add(seg);
        }
        return group;
    }
};

CHILI_FX._projectile = function(fx, opts) {
    fx.projectile({
        from: opts.from, dir: opts.dir, speed: opts.speed || 14, maxDist: opts.maxDist || 4, mesh: opts.mesh,
        onArrive: opts.onArrive
    });
};
