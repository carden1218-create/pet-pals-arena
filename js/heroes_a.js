import * as THREE from 'three';
import { KIT, shapeBody, makeToonMaterial, addOutline } from './hero_kit.js';

export const BUILDERS_A = {
    chili: () => {
        const root = new THREE.Group();
        const { mesh: body, surface } = shapeBody({ w: 1.15, h: 1.1, d: 1.1, color: '#e8392c', lobes: 4, lobeAmp: 0.06 });
        root.add(body);
        
        const patch = KIT.surfacePatch({ surface }, 0, 0.3, 0.16, 0.2, '#f6e7c8');
        body.add(patch);

        const stemGrp = new THREE.Group();
        for (let i = 0; i < 5; i++) {
            const l = KIT.leaf('#3f9b3a', 0.6);
            l.rotation.set(-Math.PI/2, 0, (i/5) * Math.PI * 2);
            stemGrp.add(l);
        }
        const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.4, 8), makeToonMaterial('#3f9b3a'));
        stalk.position.y = 0.2; stalk.rotation.z = 0.2; addOutline(stalk);
        stemGrp.add(stalk); stemGrp.position.y = 1.14; body.add(stemGrp);

        const eyes = [KIT.eye({ iris: '#3bb273' }), KIT.eye({ iris: '#3bb273' })];
        KIT.place(eyes[0], { surface }, 0.92, 0.55, 0.04); KIT.place(eyes[1], { surface }, 0.08, 0.55, 0.04);
        const blush = [KIT.blush(), KIT.blush()];
        KIT.place(blush[0], { surface }, 0.88, 0.45, 0.03); KIT.place(blush[1], { surface }, 0.12, 0.45, 0.03);
        const m = KIT.mouth(0.1); KIT.place(m, { surface }, 0, 0.4, 0.03);
        body.add(...eyes, ...blush, m);

        const feet = [KIT.foot('#f6e7c8'), KIT.foot('#f6e7c8')];
        feet[0].position.set(-0.3, 0.06, 0.2); feet[1].position.set(0.3, 0.06, 0.2);
        root.add(...feet);
        return { root, body, eyes, feet };
    },
    lemon: () => {
        const root = new THREE.Group();
        const { mesh: body, surface } = shapeBody({ w: 1.1, h: 1.2, d: 1.1, color: '#ffd83a', pear: 0.2 });
        root.add(body);
        
        const belly = KIT.surfacePatch({ surface }, 0, 0.28, 0.18, 0.18, '#ffffff');
        body.add(belly);

        const bolt = KIT.bolt('#2f8ff0'); bolt.scale.set(0.55, 0.55, 1);
        bolt.position.set(0, 1.05, -0.05); bolt.rotation.set(-0.35, Math.PI/2, 0); body.add(bolt);

        const eyes = [KIT.eye({ iris: '#2f8ff0', size: 0.18 }), KIT.eye({ iris: '#2f8ff0', size: 0.18 })];
        KIT.place(eyes[0], { surface }, 0.92, 0.65, 0.04); KIT.place(eyes[1], { surface }, 0.08, 0.65, 0.04);
        const beak = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.22, 4), makeToonMaterial('#ff9800'));
        addOutline(beak); KIT.place(beak, { surface }, 0, 0.55, 0.05, Math.PI);
        const blush = [KIT.blush(), KIT.blush()];
        KIT.place(blush[0], { surface }, 0.88, 0.48, 0.03); KIT.place(blush[1], { surface }, 0.12, 0.48, 0.03);
        body.add(...eyes, beak, ...blush);

        const feet = [KIT.foot('#ff9800'), KIT.foot('#ff9800')];
        feet[0].position.set(-0.35, 0.06, 0.1); feet[1].position.set(0.35, 0.06, 0.1);
        root.add(...feet);
        return { root, body, eyes, feet };
    },
    blueberry: () => {
        const root = new THREE.Group();
        const { mesh: body, surface } = shapeBody({ w: 1.2, h: 1.1, d: 1.2, color: '#1d3f8f' });
        root.add(body);

        const patchL = KIT.surfacePatch({ surface }, 0.93, 0.6, 0.12, 0.12, '#9fd0ff');
        const patchR = KIT.surfacePatch({ surface }, 0.07, 0.6, 0.12, 0.12, '#9fd0ff');
        body.add(patchL, patchR);

        const tufts = [new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.4, 4), makeToonMaterial('#1d3f8f')),
                       new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.4, 4), makeToonMaterial('#1d3f8f'))];
        addOutline(tufts[0]); addOutline(tufts[1]);
        tufts[0].position.set(-0.35, 1.1, 0); tufts[0].rotation.z = 0.5;
        tufts[1].position.set(0.35, 1.1, 0); tufts[1].rotation.z = -0.5;
        body.add(...tufts);

        const eyes = [KIT.eye({ iris: '#1d3f8f', size: 0.18 }), KIT.eye({ iris: '#1d3f8f', size: 0.18 })];
        KIT.place(eyes[0], { surface }, 0.92, 0.65, 0.04); KIT.place(eyes[1], { surface }, 0.08, 0.65, 0.04);
        const beak = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.12, 4), makeToonMaterial('#ffffff'));
        addOutline(beak); KIT.place(beak, { surface }, 0, 0.52, 0.02, Math.PI);
        body.add(...eyes, beak);

        for (let i = 0; i < 6; i++) {
            const dot = KIT.surfacePatch({ surface }, (i - 2.5) * 0.08, 0.3, 0.03, 0.03, '#9fd0ff');
            body.add(dot);
        }

        const feet = [KIT.foot('#9fd0ff'), KIT.foot('#9fd0ff')];
        feet[0].position.set(-0.3, 0.06, 0.15); feet[1].position.set(0.3, 0.06, 0.15);
        root.add(...feet);
        return { root, body, eyes, feet };
    }
};
