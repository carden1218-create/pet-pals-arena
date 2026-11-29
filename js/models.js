import * as THREE from 'three';
import { makeToonMaterial, addOutline, getCrayonTexture } from './hero_kit.js';
import { BUILDERS_A } from './heroes_a.js';
import { BUILDERS_B } from './heroes_b.js';

export { makeToonMaterial, addOutline, getCrayonTexture };

export function createHero(key, opts = {}) {
    const builder = BUILDERS_A[key] || BUILDERS_B[key] || BUILDERS_A.chili;
    const rig = builder();
    const group = new THREE.Group();
    group.add(rig.root);

    const mouthSocket = new THREE.Object3D(); mouthSocket.position.set(0, 0.5, 0.6); rig.body.add(mouthSocket);
    const headSocket = new THREE.Object3D(); headSocket.position.set(0, 1.2, 0); rig.body.add(headSocket);
    const handSocket = rig.handSocket || new THREE.Object3D(); 
    if (!rig.handSocket) { handSocket.position.set(0.6, 0.5, 0.3); rig.body.add(handSocket); }

    let time = 0, blinkT = 0, hitFlash = 0;

    return {
        group, key,
        update(dt, state) {
            time += dt;
            if (hitFlash > 0) {
                hitFlash -= dt;
                rig.root.position.z = -Math.sin(hitFlash * 25) * 0.15;
                rig.body.traverse(m => { if(m.material && m.material.emissive) m.material.emissive.setHex(0x666666); });
            } else {
                rig.root.position.z = 0;
                rig.body.traverse(m => { if(m.material && m.material.emissive) m.material.emissive.setHex(0); });
            }

            if (!state.alive) {
                rig.root.rotation.z = Math.PI / 2; rig.root.position.y = -0.4;
                rig.eyes.forEach(e => e.scale.y = 0.1); return;
            }

            blinkT -= dt;
            if (blinkT < 0) {
                if (blinkT < -0.12) blinkT = 2 + Math.random() * 4;
                rig.eyes.forEach(e => e.scale.y = 0.1);
            } else { rig.eyes.forEach(e => e.scale.y = 1.0); }

            if (state.moving) {
                const hop = Math.abs(Math.sin(time * 15));
                rig.root.position.y = hop * 0.25;
                rig.root.rotation.x = 0.15;
                rig.feet[0].position.y = 0.08 + Math.sin(time * 15) * 0.15;
                rig.feet[1].position.y = 0.08 - Math.sin(time * 15) * 0.15;
            } else {
                rig.root.position.y = 0; rig.root.rotation.x = 0;
                const br = 1 + Math.sin(time * 3.5) * 0.025;
                rig.body.scale.set(1/br, br, 1/br);
                rig.feet.forEach(f => f.position.y = 0.08);
            }

            if (state.casting) {
                rig.body.scale.multiplyScalar(1.1);
                rig.body.traverse(m => { if(m.material && m.material.emissive) m.material.emissive.setHex(0x222222); });
            }
        },
        playAnim(name) { if (name === 'hit') hitFlash = 0.15; },
        setStatusTint(kind) {
            let col = null;
            if (kind === 'freeze') col = 0x99ffff;
            else if (kind === 'petrify') col = 0x777777;
            else if (kind === 'burn') col = 0xff6600;
            rig.body.traverse(m => { 
                if(m.material && !m.material.isEye && m.material.color) {
                    m.material.color.setHex(col || m.material.userData.origCol || 0xffffff);
                }
            });
        },
        getMouthWorld(v) { mouthSocket.getWorldPosition(v); return v; },
        getHeadTopWorld(v) { headSocket.getWorldPosition(v); return v; },
        getHandWorld(v) { handSocket.getWorldPosition(v); return v; },
        dispose() { group.traverse(m => { if(m.geometry) m.geometry.dispose(); if(m.material) m.material.dispose(); }); }
    };
}

