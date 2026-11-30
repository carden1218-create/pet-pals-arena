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

    const isQuad = Boolean(rig.isQuadruped || (rig.feet && rig.feet.length === 4));
    const feetRest = rig.feet.map(f => ({
        x: f.position.x,
        y: f.position.y,
        z: f.position.z,
        rx: f.rotation.x,
        ry: f.rotation.y,
        rz: f.rotation.z,
    }));
    const tailRest = rig.tail ? {
        rx: rig.tail.rotation.x,
        ry: rig.tail.rotation.y,
        rz: rig.tail.rotation.z,
    } : null;

    const mouthSocket = new THREE.Object3D(); mouthSocket.position.set(0, 0.5, isQuad ? 0.72 : 0.6); rig.body.add(mouthSocket);
    const headSocket = new THREE.Object3D(); headSocket.position.set(0, 1.25, 0); rig.body.add(headSocket);
    const handSocket = rig.handSocket || new THREE.Object3D();
    if (!rig.handSocket) { handSocket.position.set(0.6, 0.5, 0.3); rig.body.add(handSocket); }

    let time = 0, blinkT = 0, hitFlash = 0;

    return {
        group, key,
        update(dt, state) {
            time += dt;
            let hitPitch = 0;
            if (hitFlash > 0) {
                hitFlash = Math.max(0, hitFlash - dt);
                const recoil = Math.sin(hitFlash * 25);
                rig.root.position.z = -recoil * (isQuad ? 0.16 : 0.15);
                hitPitch = -Math.abs(Math.sin(hitFlash * 20)) * (isQuad ? 0.22 : 0.14);
                rig.body.traverse(m => { if (m.material && m.material.emissive) m.material.emissive.setHex(0x666666); });
            } else {
                rig.root.position.z = 0;
                rig.body.traverse(m => { if (m.material && m.material.emissive) m.material.emissive.setHex(0); });
            }

            // L2: Death animation is the ONLY state where a pet may tip onto its side!
            if (state && state.alive === false) {
                rig.root.rotation.set(0, 0, Math.PI / 2);
                rig.root.position.set(0, -0.4, 0);
                rig.body.rotation.set(0, 0, 0);
                rig.eyes.forEach(e => e.scale.y = 0.1);
                return;
            }

            // L2: Unconditionally enforce upright orientation on every alive frame (fixes side-tip bug across rounds, hit-reacts, and knockbacks!)
            rig.root.rotation.z = 0;
            rig.root.rotation.y = 0;
            rig.body.rotation.x = 0;
            rig.body.rotation.y = 0;
            group.rotation.x = 0;
            group.rotation.z = 0;
            if (rig.root.position.y < 0) rig.root.position.y = 0;

            blinkT -= dt;
            if (blinkT < 0) {
                if (blinkT < -0.12) blinkT = 2 + Math.random() * 4;
                rig.eyes.forEach(e => e.scale.y = 0.1);
            } else {
                rig.eyes.forEach(e => e.scale.y = 1.0);
            }

            if (isQuad && rig.feet.length === 4) {
                // Four-legged quadruped animation: FL(0), FR(1), BL(2), BR(3)
                if (state.moving) {
                    const ph = time * 14;
                    const diagA = Math.sin(ph);   // FL + BR
                    const diagB = -diagA;         // FR + BL
                    const strides = [diagA, diagB, diagB, diagA];

                    rig.root.position.y = Math.abs(Math.sin(ph)) * 0.13;
                    rig.root.rotation.x = 0.06 + Math.sin(ph * 2) * 0.035 + hitPitch;
                    rig.body.rotation.z = Math.cos(ph) * 0.05;
                    rig.body.scale.set(1, 1, 1);

                    for (let i = 0; i < 4; i++) {
                        const s = strides[i];
                        const rest = feetRest[i];
                        const f = rig.feet[i];
                        f.position.y = rest.y + Math.max(0, s) * 0.13;
                        f.position.z = rest.z + s * 0.13;
                        f.rotation.x = rest.rx - s * 0.42;
                    }
                    if (rig.tail && tailRest) {
                        rig.tail.rotation.y = tailRest.ry + Math.sin(ph) * 0.32;
                        rig.tail.rotation.x = tailRest.rx + Math.cos(ph * 2) * 0.10;
                    }
                } else {
                    rig.root.position.y = 0;
                    rig.root.rotation.x = hitPitch;
                    rig.body.rotation.z = 0;
                    const br = 1 + Math.sin(time * 3.2) * 0.025;
                    rig.body.scale.set(1 / br, br, 1 + (br - 1) * 0.45);
                    for (let i = 0; i < 4; i++) {
                        const rest = feetRest[i];
                        const f = rig.feet[i];
                        const frontLift = (hitFlash > 0 && i < 2) ? Math.abs(Math.sin(hitFlash * 20)) * 0.08 : 0;
                        f.position.y = rest.y + frontLift;
                        f.position.z = rest.z;
                        f.rotation.x = rest.rx;
                    }
                    if (rig.tail && tailRest) {
                        rig.tail.rotation.y = tailRest.ry + Math.sin(time * 4.0) * 0.16;
                        rig.tail.rotation.x = tailRest.rx;
                    }
                }
            } else {
                // Two-legged biped animation
                if (state.moving) {
                    const hop = Math.abs(Math.sin(time * 15));
                    const stride = Math.sin(time * 15);
                    rig.root.position.y = hop * 0.22;
                    rig.root.rotation.x = 0.14 + hitPitch;
                    rig.body.rotation.z = Math.cos(time * 15) * 0.04;
                    rig.body.scale.set(1, 1, 1);
                    if (rig.feet[0]) {
                        rig.feet[0].position.y = feetRest[0].y + Math.max(0, stride) * 0.15;
                        rig.feet[0].position.z = feetRest[0].z + stride * 0.11;
                    }
                    if (rig.feet[1]) {
                        rig.feet[1].position.y = feetRest[1].y + Math.max(0, -stride) * 0.15;
                        rig.feet[1].position.z = feetRest[1].z - stride * 0.11;
                    }
                    if (rig.tail && tailRest) {
                        rig.tail.rotation.y = tailRest.ry + Math.sin(time * 15) * 0.25;
                    }
                } else {
                    rig.root.position.y = 0;
                    rig.root.rotation.x = hitPitch;
                    rig.body.rotation.z = 0;
                    const br = 1 + Math.sin(time * 3.5) * 0.025;
                    rig.body.scale.set(1 / br, br, 1 / br);
                    rig.feet.forEach((f, i) => {
                        f.position.y = feetRest[i].y;
                        f.position.z = feetRest[i].z;
                    });
                    if (rig.tail && tailRest) {
                        rig.tail.rotation.y = tailRest.ry + Math.sin(time * 3.6) * 0.12;
                    }
                }
            }

            if (state.casting) {
                rig.body.scale.multiplyScalar(1.1);
                rig.body.traverse(m => { if (m.material && m.material.emissive) m.material.emissive.setHex(0x222222); });
            }
        },
        playAnim(name) {
            if (name === 'hit') {
                hitFlash = 0.15;
            } else if (name === 'victory' || name === 'reset' || name === 'idle') {
                hitFlash = 0;
                rig.root.rotation.set(0, 0, 0);
                rig.root.position.set(0, 0, 0);
                rig.body.rotation.set(0, 0, 0);
                group.rotation.x = 0;
                group.rotation.z = 0;
            }
        },
        setStatusTint(kind) {
            let col = null;
            if (kind === 'freeze') col = 0x99ffff;
            else if (kind === 'petrify') col = 0x777777;
            else if (kind === 'burn') col = 0xff6600;
            rig.body.traverse(m => {
                if (m.material && !m.material.isEye && m.material.color) {
                    m.material.color.setHex(col || m.material.userData.origCol || 0xffffff);
                }
            });
        },
        getMouthWorld(v) { mouthSocket.getWorldPosition(v); return v; },
        getHeadTopWorld(v) { headSocket.getWorldPosition(v); return v; },
        getHandWorld(v) { handSocket.getWorldPosition(v); return v; },
        dispose() { group.traverse(m => { if (m.geometry) m.geometry.dispose(); if (m.material) m.material.dispose(); }); }
    };
}
