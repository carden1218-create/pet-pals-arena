import * as THREE from 'three';

export const LEMON_FX = {
    atk(fx, ctx) {
        const from = ctx.casterPos.clone().add(new THREE.Vector3(0, 2, 0));
        fx.bolt(from, ctx.targetPos, { color: ctx.colors.main, width: 0.2 });
        fx.bolt(new THREE.Vector3(ctx.targetPos.x, 10, ctx.targetPos.z), ctx.targetPos, { color: ctx.colors.core, width: 0.4 });
        fx.comicWord("ZAP!", ctx.targetPos, ctx.colors.core, ctx.colors.wordOl, 0.6);
    },

    q(fx, ctx) {
        const cloud = this._makeCloud(fx, '#ffffff');
        cloud.position.copy(ctx.casterPos).y += 2.5;
        const phantom = new THREE.Group(); // Zeus-chick silhouette
        const body = new THREE.Mesh(fx.geos.sphere, fx.toon(ctx.colors.mid, { opacity: 0.6 }));
        body.scale.set(0.8, 1, 0.8); phantom.add(body);
        cloud.add(phantom);
        fx.add(cloud, 3.0, (dt, t, age) => {
            cloud.position.copy(ctx.casterPos).y += 2.5 + Math.sin(age * 3) * 0.2;
            if (Math.floor(age / 0.6) > Math.floor((age - dt) / 0.6)) {
                fx.bolt(cloud.position, ctx.oppLive(), { color: '#ffffff', width: 0.2 });
            }
        });
    },

    e(fx, ctx) {
        fx.flash('#1a2858', 0.2);
    },

    onTele(fx, ev) {
        if (ev.id.includes('lemon_storm')) {
            const cloud = this._makeCloud(fx, '#555555');
            const eyes = new THREE.Group();
            for(let i=0; i<2; i++) {
                const e = new THREE.Mesh(fx.geos.box, new THREE.MeshBasicMaterial({color:0xff0000}));
                e.scale.set(0.3, 0.1, 0.1); e.position.set(i?0.3:-0.3, 0.2, 0.5); eyes.add(e);
            }
            cloud.add(eyes);
            cloud.position.set(ev.x, 5, ev.z);
            fx.add(cloud, ev.dur, (dt, t) => {
                cloud.position.y = 5 - t * 1.5;
                eyes.children.forEach(e => e.rotation.z = Math.sin(t * 50) * 0.5);
            });
        }
    },

    onStrike(fx, ev) {
        const pos = new THREE.Vector3(ev.x, 0, ev.z);
        fx.bolt(new THREE.Vector3(ev.x, 15, ev.z), pos, { color: '#ffffff', width: 0.8, segments: 10 });
        fx.shockwave(pos, { color: '#ffe944', radius: ev.r });
        fx.starburst(pos, { size: 3 });
        fx.shake(1.6, 0.2);
        if (ev.id.includes('lemon_storm')) fx.comicWord("轰雷!", pos.add(new THREE.Vector3(0,2,0)), '#fff', '#13428c', 1.2);
    },

    r(fx, ctx) {
        for (let i = 0; i < 3; i++) {
            const cloud = this._makeCloud(fx, ctx.colors.main);
            cloud.scale.setScalar(0.5);
            cloud.position.copy(ctx.casterPos).y += 1.5;
            fx.add(cloud, 0.6, (dt, t) => {
                cloud.position.lerp(ctx.targetPos, 0.1);
                cloud.position.y = 1.5 + Math.sin(t * Math.PI) * 2;
                if (t >= 0.9) {
                    fx.bolt(cloud.position, new THREE.Vector3(cloud.position.x, 0, cloud.position.z), { color: ctx.colors.core });
                }
            });
        }
    },

    _makeCloud(fx, col) {
        const group = new THREE.Group();
        for (let i = 0; i < 5; i++) {
            const p = new THREE.Mesh(fx.geos.sphere, fx.toon(col));
            p.scale.setScalar(0.6 + Math.random() * 0.4);
            p.position.set(Math.random() - 0.5, Math.random() * 0.3, Math.random() - 0.5);
            group.add(p);
        }
        return group;
    }
};
