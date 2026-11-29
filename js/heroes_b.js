import * as THREE from 'three';
import { KIT, shapeBody, makeToonMaterial, addOutline } from './hero_kit.js';

export const BUILDERS_B = {
    coco: () => {
        const root = new THREE.Group();
        const { mesh: body, surface } = shapeBody({ w: 1.15, h: 1.1, d: 1.1, color: '#a67c52', pear: 0.1 });
        root.add(body);

        const face = KIT.surfacePatch({ surface }, 0, 0.43, 0.25, 0.2, '#d4a373');
        const muz = KIT.surfacePatch({ surface }, 0, 0.35, 0.12, 0.08, '#f6e7c8');
        body.add(face, muz);

        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.62, 24, 12, 0, Math.PI*2, 0, Math.PI/2.2), makeToonMaterial('#6b4423'));
        cap.position.y = 0.62; addOutline(cap); body.add(cap);
        const leaf = KIT.leaf('#3f9b3a', 0.4); leaf.position.set(0, 1.25, 0); body.add(leaf);

        const eyes = [KIT.eye({ iris: '#3bb273', size: 0.16 }), KIT.eye({ iris: '#3bb273', size: 0.16 })];
        KIT.place(eyes[0], { surface }, 0.91, 0.52, 0.04); KIT.place(eyes[1], { surface }, 0.09, 0.52, 0.04);
        const nose = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), new THREE.MeshBasicMaterial({ color: '#2a1f36' }));
        KIT.place(nose, { surface }, 0, 0.4, 0.04); body.add(...eyes, nose);

        const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.5, 4, 8), makeToonMaterial('#a67c52'));
        tail.position.set(0, 0.3, -0.5); tail.rotation.x = -Math.PI/3; addOutline(tail); body.add(tail);

        const feet = [KIT.foot('#a67c52'), KIT.foot('#a67c52')];
        feet[0].position.set(-0.35, 0.06, 0.2); feet[1].position.set(0.35, 0.06, 0.2);
        root.add(...feet);
        return { root, body, eyes, feet };
    },
    taro: () => {
        const root = new THREE.Group();
        const { mesh: body, surface } = shapeBody({ w: 1.2, h: 1.15, d: 1.15, color: '#9067c6' });
        root.add(body);

        const patch = KIT.surfacePatch({ surface }, 0, 0.4, 0.22, 0.18, '#d1bbef');
        body.add(patch);
        const spotL = KIT.surfacePatch({ surface }, 0.75, 0.4, 0.08, 0.08, '#704da1');
        const spotR = KIT.surfacePatch({ surface }, 0.25, 0.4, 0.08, 0.08, '#704da1');
        body.add(spotL, spotR);

        const ears = [new THREE.Group(), new THREE.Group()];
        const eGeo = new THREE.SphereGeometry(0.2, 12, 12);
        const earL = new THREE.Mesh(eGeo, makeToonMaterial('#9067c6')); addOutline(earL);
        const earLin = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), makeToonMaterial('#d1bbef')); earLin.position.z = 0.08;
        ears[0].add(earL, earLin); ears[0].position.set(-0.45, 0.9, 0.1); body.add(ears[0]);
        const earR = new THREE.Mesh(eGeo, makeToonMaterial('#9067c6')); addOutline(earR);
        const earRin = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), makeToonMaterial('#d1bbef')); earRin.position.z = 0.08;
        ears[1].add(earR, earRin); ears[1].position.set(0.45, 0.9, 0.1); body.add(ears[1]);

        const sprout = new THREE.Group();
        const l1 = KIT.leaf('#3f9b3a', 0.5); l1.rotation.z = 0.5;
        const l2 = KIT.leaf('#3f9b3a', 0.5); l2.rotation.z = -0.5;
        sprout.add(l1, l2); sprout.position.y = 1.18; body.add(sprout);

        const eyes = [KIT.eye({ iris: '#9067c6', size: 0.18 }), KIT.eye({ iris: '#9067c6', size: 0.18 })];
        KIT.place(eyes[0], { surface }, 0.92, 0.55, 0.04); KIT.place(eyes[1], { surface }, 0.08, 0.55, 0.04);
        body.add(...eyes);

        const feet = [KIT.foot('#9067c6'), KIT.foot('#9067c6')];
        feet[0].position.set(-0.35, 0.06, 0.25); feet[1].position.set(0.35, 0.06, 0.25);
        root.add(...feet);
        return { root, body, eyes, feet };
    },
    chestnut: () => {
        const root = new THREE.Group();
        const { mesh: body, surface } = shapeBody({ w: 1.0, h: 1.3, d: 1.0, color: '#f6e7c8' });
        root.add(body);

        const face = KIT.surfacePatch({ surface }, 0, 0.55, 0.15, 0.2, '#f6e7c8');
        body.add(face);

        const cap = new THREE.Group();
        const capBase = new THREE.Mesh(new THREE.SphereGeometry(0.55, 24, 12, 0, Math.PI*2, 0, Math.PI/2.2), makeToonMaterial('#6b4423'));
        capBase.scale.y = 0.7; addOutline(capBase);
        const tip = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.15, 8), makeToonMaterial('#6b4423'));
        tip.position.y = 0.4; addOutline(tip);
        cap.add(capBase, tip); cap.position.y = 0.9; body.add(cap);

        const spikes = new THREE.Group();
        for (let i = 0; i < 60; i++) {
            const spike = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.3, 4), makeToonMaterial('#3c5a22'));
            const u = 0.15 + Math.random() * 0.7;
            const v = 0.2 + Math.random() * 0.7;
            KIT.place(spike, { surface }, u, v, 0, Math.random() * Math.PI);
            const tipCol = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.1, 4), makeToonMaterial('#6b4423'));
            tipCol.position.y = 0.1; spike.add(tipCol);
            spikes.add(spike);
        }
        body.add(spikes);

        const eyes = [KIT.eye({ iris: '#4a3b22', size: 0.16 }), KIT.eye({ iris: '#4a3b22', size: 0.16 })];
        KIT.place(eyes[0], { surface }, 0.92, 0.6, 0.04); KIT.place(eyes[1], { surface }, 0.08, 0.6, 0.04);
        const m = KIT.mouth(0.08); KIT.place(m, { surface }, 0, 0.45, 0.03);
        const f1 = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.05, 4), new THREE.MeshBasicMaterial({ color: '#fff' }));
        const f2 = f1.clone(); f1.position.set(-0.03, -0.015, 0.01); f2.position.set(0.03, -0.015, 0.01); f1.rotation.x = f2.rotation.x = Math.PI;
        m.add(f1, f2); body.add(...eyes, m);

        const armR = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.2, 4, 8), makeToonMaterial('#f6e7c8'));
        armR.position.set(0.5, 0.5, 0.2); armR.rotation.z = -0.5; addOutline(armR); body.add(armR);
        const sword = new THREE.Group();
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.5, 0.02), makeToonMaterial('#cbd5e0')); addOutline(blade);
        const guard = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.04, 0.04), makeToonMaterial('#4a3b22')); guard.position.y = -0.25; addOutline(guard);
        const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.15), makeToonMaterial('#4a3b22')); hilt.position.y = -0.32;
        sword.add(blade, guard, hilt); sword.position.set(0.1, 0.3, 0.1); sword.rotation.x = Math.PI/4; armR.add(sword);

        const feet = [KIT.foot('#d4a373'), KIT.foot('#d4a373')];
        feet[0].position.set(-0.3, 0.06, 0.2); feet[1].position.set(0.3, 0.06, 0.2);
        root.add(...feet);
        return { root, body, eyes, feet, handSocket: armR };
    }
};
