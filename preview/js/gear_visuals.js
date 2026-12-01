import * as THREE from 'three';
import { getShopItem } from './moba_catalog.js';
import { makeToonMaterial, addInkEdges } from './hero_kit.js';

/**
 * 萌宠决斗场 · Pet Pals Arena — Comic-Book 3D Equipment Attachments (§8)
 * Snugly fitted to calibrated pet anchors with hard 2-tone comic cel + shadow halftone,
 * bold pure-black #0b0a0d outlines, and internal ink crease lines!
 */

const INK = 0x0b0a0d;

// Snug per-pet calibrated anchors (local coordinates before hero group scale)
const PET_ANCHORS = {
    chili:     { head: [0, 1.18, 0.04], back: [0, 0.66, -0.58], chest: [0, 0.44, 0.54], paws: [0.58, 0.34, 0.28], feet: [0.27, 0.09, 0.14], aura: [0, 0.78, 0] },
    lemon:     { head: [0, 1.24, 0.03], back: [0, 0.68, -0.55], chest: [0, 0.46, 0.52], paws: [0.54, 0.36, 0.26], feet: [0.24, 0.09, 0.13], aura: [0, 0.80, 0] },
    blueberry: { head: [0, 1.20, 0.03], back: [0, 0.66, -0.56], chest: [0, 0.44, 0.54], paws: [0.56, 0.35, 0.26], feet: [0.26, 0.09, 0.13], aura: [0, 0.78, 0] },
    coco:      { head: [0, 1.16, 0.04], back: [0, 0.64, -0.58], chest: [0, 0.42, 0.52], paws: [0.56, 0.34, 0.28], feet: [0.27, 0.09, 0.14], aura: [0, 0.76, 0] },
    taro:      { head: [0, 1.22, 0.04], back: [0, 0.70, -0.62], chest: [0, 0.48, 0.58], paws: [0.64, 0.36, 0.30], feet: [0.30, 0.09, 0.14], aura: [0, 0.82, 0] },
    chestnut:  { head: [0, 1.20, 0.05], back: [0, 0.68, -0.62], chest: [0, 0.46, 0.55], paws: [0.58, 0.35, 0.28], feet: [0.27, 0.09, 0.14], aura: [0, 0.80, 0] }
};

const _inkMat = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });

function toon(hex, emissiveHex = null, emissiveInt = 0.14) {
    const opts = { grain: true };
    if (emissiveHex) { opts.emissive = new THREE.Color(emissiveHex); opts.emissiveIntensity = emissiveInt; }
    return makeToonMaterial(hex, opts);
}

function addPart(parent, geo, mat, pos = [0, 0, 0], scale = [1, 1, 1], rot = [0, 0, 0], ol = 1.13) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(...pos);
    m.scale.set(...scale);
    m.rotation.set(...rot);
    m.castShadow = true;
    parent.add(m);
    if (ol > 1.0) {
        const o = new THREE.Mesh(geo, _inkMat);
        o.position.copy(m.position);
        o.rotation.copy(m.rotation);
        o.scale.set(scale[0] * ol, scale[1] * ol, scale[2] * ol);
        parent.add(o);
    }
    if (geo.type === 'BoxGeometry' || geo.type === 'OctahedronGeometry' || geo.type === 'ExtrudeGeometry') {
        addInkEdges(m, 26);
    }
    return m;
}

function buildGearPiece(item, anchorPos, allAnchors = PET_ANCHORS.chili) {
    const g = new THREE.Group();
    const c = item.color || '#ffd82a';
    const isT2 = item.tier >= 2;
    const isT3 = item.tier >= 3;
    const goldMat = toon('#ffd848', isT3 ? '#ffae1a' : null, isT3 ? 0.22 : 0);
    const mainMat = toon(c, isT3 ? c : null, isT3 ? 0.22 : 0);
    const leatherMat = toon('#784c2e');
    const velvetMat = toon('#c82a48');
    const animParts = {};

    const v = item.vis;

    if (v === 'crown') {
        // Refined Petite Royal Circlet (max ~24% of pet width!) with crimson velvet cushion & pearl tips
        const bandGeo = new THREE.CylinderGeometry(0.24, 0.21, 0.13, 12);
        addPart(g, bandGeo, goldMat, [0, 0.06, 0], [1, 1, 1], [0, 0, 0], 1.10);
        // Inner velvet dome cushion
        addPart(g, new THREE.SphereGeometry(0.19, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), velvetMat, [0, 0.08, 0], [1, 0.72, 1], [0, 0, 0], 1.0);
        // Sculpted lower gold rim ring
        addPart(g, new THREE.TorusGeometry(0.22, 0.032, 6, 16), goldMat, [0, 0.0, 0], [1, 1, 1], [Math.PI / 2, 0, 0], 1.08);
        // 5 petite rounded spikes with tiny white pearl beads on top
        const tipGeo = new THREE.ConeGeometry(0.055, 0.14, 6);
        const pearlGeo = new THREE.SphereGeometry(0.038, 7, 6);
        const pearlMat = toon('#fff9eb');
        for (let i = 0; i < 5; i++) {
            const a = (i / 5) * Math.PI * 2 + Math.PI / 10;
            const px = Math.cos(a) * 0.21, pz = Math.sin(a) * 0.21;
            addPart(g, tipGeo, goldMat, [px, 0.17, pz], [1, 1, 1], [0, 0, 0], 1.12);
            addPart(g, pearlGeo, pearlMat, [px, 0.25, pz], [1, 1, 1], [0, 0, 0], 1.14);
        }
        // Subtle front ruby gem in bezel
        animParts.spinGem = addPart(g, new THREE.OctahedronGeometry(0.068, 0), toon('#ff2e63', '#ff1850', 0.45), [0, 0.09, 0.24], [1, 1.15, 0.6], [0, 0, 0], 1.16);
        g.position.set(anchorPos[0], anchorPos[1] + 0.03, anchorPos[2]);
    } else if (v === 'helmet') {
        // Snug Sculpted Knight Kettle Cap with brass rim & petite red crest
        const domeGeo = new THREE.SphereGeometry(0.32, 12, 9, 0, Math.PI * 2, 0, Math.PI * 0.52);
        addPart(g, domeGeo, mainMat, [0, -0.02, 0], [1.02, 0.88, 1.04], [0, 0, 0], 1.09);
        addPart(g, new THREE.TorusGeometry(0.32, 0.038, 6, 16), toon('#d4b46a'), [0, -0.01, 0], [1.02, 1.04, 1], [Math.PI / 2, 0, 0], 1.08);
        // Sculpted small arched plume crest
        addPart(g, new THREE.BoxGeometry(0.075, 0.15, 0.34), toon('#e63946'), [0, 0.26, -0.02], [1, 1, 1], [-0.1, 0, 0], 1.12);
        g.position.set(anchorPos[0], anchorPos[1] + 0.02, anchorPos[2]);
    } else if (v === 'goggles') {
        // Neat Aviator Goggles perched cleanly on forehead (brass frames + cyan lenses + shine!)
        addPart(g, new THREE.TorusGeometry(0.34, 0.042, 6, 16), leatherMat, [0, 0.02, -0.02], [1, 1, 1], [Math.PI / 2, 0, 0], 1.09);
        const rimGeo = new THREE.TorusGeometry(0.11, 0.026, 6, 12);
        const lensGeo = new THREE.CylinderGeometry(0.095, 0.095, 0.05, 10);
        const lensMat = toon('#58e8ff', '#28c8ff', 0.35);
        for (const sx of [-0.135, 0.135]) {
            addPart(g, rimGeo, goldMat, [sx, 0.04, 0.34], [1, 1, 1], [0, sx * 0.6, 0], 1.10);
            addPart(g, lensGeo, lensMat, [sx, 0.04, 0.33], [1, 1, 1], [Math.PI / 2, 0, -sx * 0.6], 1.0);
        }
        g.position.set(anchorPos[0], anchorPos[1] - 0.12, anchorPos[2]);
    } else if (v === 'wreath') {
        // Delicate Braided Leaf Crown with overlapping sculpted leaves & 3 dainty flowers
        addPart(g, new THREE.TorusGeometry(0.28, 0.042, 6, 16), toon('#4c9c3a'), [0, 0.04, 0], [1, 1, 1], [Math.PI / 2, 0, 0], 1.10);
        const leafGeo = new THREE.SphereGeometry(0.085, 7, 6);
        for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2;
            addPart(g, leafGeo, toon(i % 2 ? '#6ee648' : '#4ec23c'), [Math.cos(a) * 0.29, 0.08, Math.sin(a) * 0.29], [1.2, 0.45, 0.72], [0, -a, 0.35], 1.12);
        }
        // 3 tiny spring blossoms
        const flCols = ['#ffe44a', '#ff85b3', '#ffffff'];
        for (let i = 0; i < 3; i++) {
            const a = -0.5 + i * 0.5 + Math.PI / 2;
            addPart(g, new THREE.SphereGeometry(0.055, 6, 6), toon(flCols[i]), [Math.cos(a) * 0.31, 0.12, Math.sin(a) * 0.31], [1, 0.8, 1], [0, 0, 0], 1.12);
        }
        g.position.set(anchorPos[0], anchorPos[1] + 0.02, anchorPos[2]);
    } else if (v === 'horn') {
        // Warrior Leather Headband + Petite Curved Ivory-Gold Viking Horns
        addPart(g, new THREE.TorusGeometry(0.32, 0.045, 6, 16), leatherMat, [0, 0.02, 0], [1, 1, 1], [Math.PI / 2, 0, 0], 1.09);
        addPart(g, new THREE.OctahedronGeometry(0.065, 0), goldMat, [0, 0.04, 0.33], [1, 1, 0.5]);
        const baseHorn = new THREE.CylinderGeometry(0.052, 0.075, 0.18, 7);
        const tipHorn = new THREE.ConeGeometry(0.052, 0.18, 7);
        const ivoryMat = toon('#fff4d2');
        for (const s of [-1, 1]) {
            const hg = new THREE.Group();
            hg.position.set(s * 0.29, 0.06, 0.05);
            hg.rotation.z = -s * 0.72;
            addPart(hg, baseHorn, ivoryMat, [0, 0.08, 0]);
            addPart(hg, tipHorn, goldMat, [s * -0.04, 0.23, 0.03], [1, 1, 1], [0.22, 0, s * 0.38]);
            g.add(hg);
        }
        g.position.set(anchorPos[0], anchorPos[1] + 0.01, anchorPos[2]);
    } else if (v === 'wings') {
        // Sculpted Layered Multi-Feather / Multi-Facet Cherub Wings (compact, tucked neatly on back!)
        const wingL = new THREE.Group();
        const wingR = new THREE.Group();
        wingL.position.set(-0.14, 0.08, 0);
        wingR.position.set(0.14, 0.08, 0);
        const featherGeo = new THREE.CapsuleGeometry(0.072, 0.24, 5, 7);
        const bladeSpecs = [
            { ox: 0.20, oy: 0.14, rz: 0.92, sc: 1.05 },
            { ox: 0.22, oy: 0.02, rz: 1.18, sc: 0.92 },
            { ox: 0.17, oy: -0.09, rz: 1.42, sc: 0.74 }
        ];
        for (const [wg, s] of [[wingL, -1], [wingR, 1]]) {
            bladeSpecs.forEach((b, idx) => {
                const mat = (isT3 && idx === 0) ? goldMat : mainMat;
                addPart(wg, featherGeo, mat, [s * b.ox, b.oy, -0.06 - idx * 0.02], [b.sc, b.sc, 0.45], [0, s * -0.32, s * -b.rz], 1.11);
            });
            // Small shoulder clasp
            addPart(wg, new THREE.SphereGeometry(0.08, 7, 6), goldMat, [s * 0.04, 0.04, -0.02]);
        }
        g.add(wingL, wingR);
        animParts.wingL = wingL;
        animParts.wingR = wingR;
        g.position.set(...anchorPos);
    } else if (v === 'cape') {
        // Sculpted Draped Adventurer Cape with golden collar clasp
        const pivot = new THREE.Group();
        addPart(pivot, new THREE.CylinderGeometry(0.24, 0.42, 0.56, 8, 1, false, -Math.PI * 0.38, Math.PI * 0.76), mainMat, [0, -0.26, 0.08], [1, 1, 0.85], [0.22, Math.PI, 0], 1.08);
        addPart(pivot, new THREE.SphereGeometry(0.075, 7, 6), goldMat, [0, 0.02, 0.02]);
        g.add(pivot);
        animParts.cape = pivot;
        g.position.set(anchorPos[0], anchorPos[1] + 0.14, anchorPos[2] - 0.04);
    } else if (v === 'rocket') {
        // Snug Strapped Twin-Barrel Smooth Sculpted Crayon Jetpack (physically strapped onto the back with curved leather harness!)
        const tankGeo = new THREE.CapsuleGeometry(0.11, 0.24, 6, 12);
        const noseGeo = new THREE.SphereGeometry(0.115, 12, 10);
        const nozGeo = new THREE.CylinderGeometry(0.068, 0.095, 0.08, 10);
        const flGeo = new THREE.ConeGeometry(0.072, 0.20, 8);
        const flames = [];
        // Curved torso belt strap hugging cleanly around pet body + twin shoulder straps!
        addPart(g, new THREE.TorusGeometry(0.54, 0.044, 8, 22), leatherMat, [0, 0.02, 0.50], [1, 1, 1], [Math.PI / 2, 0, 0], 1.09);
        addPart(g, new THREE.CylinderGeometry(0.18, 0.18, 0.14, 12), leatherMat, [0, 0.04, 0.04], [1.2, 1, 0.65], [0, 0, 0], 1.09);
        for (const sx of [-0.14, 0.14]) {
            addPart(g, tankGeo, mainMat, [sx, 0.02, -0.05]);
            addPart(g, noseGeo, goldMat, [sx, 0.20, -0.05], [1, 1.15, 1]);
            addPart(g, nozGeo, toon('#4a4258'), [sx, -0.18, -0.05]);
            const fl = addPart(g, flGeo, toon('#ffe44a', '#ff7418', 0.55), [sx, -0.30, -0.05], [1, 1, 1], [Math.PI, 0, 0], 1.0);
            flames.push(fl);
        }
        animParts.flames = flames;
        g.position.set(anchorPos[0], anchorPos[1] + 0.04, anchorPos[2] + 0.02);
    } else if (v === 'armor') {
        // Refined Compact Sculpted Pauldrons + Petite Lower Crest Emblem (never blocks cute face!)
        const paulGeo = new THREE.SphereGeometry(0.18, 9, 7, 0, Math.PI * 2, 0, Math.PI * 0.65);
        const rimGeo = new THREE.TorusGeometry(0.17, 0.032, 6, 12);
        for (const s of [-1, 1]) {
            const pGrp = new THREE.Group();
            pGrp.position.set(s * 0.58, 0.04, -0.30);
            pGrp.rotation.z = -s * 0.35;
            addPart(pGrp, paulGeo, isT3 ? goldMat : mainMat, [0, 0, 0]);
            addPart(pGrp, rimGeo, isT3 ? mainMat : goldMat, [0, -0.02, 0], [1, 1, 1], [Math.PI / 2, 0, 0], 1.06);
            g.add(pGrp);
        }
        // Petite lower collar crest badge
        addPart(g, new THREE.OctahedronGeometry(0.10, 0), isT3 ? toon('#52e8ff', '#28c8ff', 0.45) : goldMat, [0, -0.20, 0.02], [1.1, 0.9, 0.5]);
        g.position.set(...anchorPos);
    } else if (v === 'scarf') {
        // Cozy Knit Scarf Collar + Flowing Back Tail
        addPart(g, new THREE.TorusGeometry(0.46, 0.075, 7, 18), mainMat, [0, 0.08, -0.48], [1, 1, 1], [Math.PI / 2, 0, 0], 1.09);
        const tail = new THREE.Group();
        tail.position.set(0.18, 0.04, -0.92);
        addPart(tail, new THREE.BoxGeometry(0.14, 0.36, 0.06), mainMat, [0, -0.14, -0.10], [1, 1, 1], [0.55, 0, 0.18], 1.10);
        addPart(tail, new THREE.BoxGeometry(0.15, 0.06, 0.065), goldMat, [0.02, -0.26, -0.18], [1, 1, 1], [0.55, 0, 0.18], 1.0);
        g.add(tail);
        animParts.cape = tail;
        g.position.set(anchorPos[0], anchorPos[1] + 0.06, anchorPos[2]);
    } else if (v === 'belt') {
        // Snug Leather Belt + Polished Gold Rune Buckle
        addPart(g, new THREE.TorusGeometry(0.56, 0.055, 6, 18), leatherMat, [0, -0.14, -0.48], [1, 1, 1], [Math.PI / 2, 0, 0], 1.09);
        addPart(g, new THREE.BoxGeometry(0.16, 0.13, 0.08), goldMat, [0, -0.14, 0.09], [1, 1, 1], [0, 0, 0], 1.12);
        g.position.set(...anchorPos);
    } else if (v === 'gauntlets') {
        // Compact Sculpted Knuckle-Guard Mittens hugging both paws
        const glvGeo = new THREE.SphereGeometry(0.15, 8, 7);
        const cuffGeo = new THREE.TorusGeometry(0.12, 0.032, 6, 10);
        for (const s of [-1, 1]) {
            addPart(g, glvGeo, mainMat, [s * anchorPos[0], anchorPos[1], anchorPos[2]], [1.05, 0.92, 1.18]);
            addPart(g, cuffGeo, isT2 ? goldMat : leatherMat, [s * (anchorPos[0] - 0.04), anchorPos[1], anchorPos[2] - 0.08], [1, 1, 1], [0, s * 0.4, 0], 1.08);
        }
    } else if (v === 'boots') {
        // Cute Miniature Cuffed Adventurer Boots with tiny white ankle wings
        const bootGeo = new THREE.CapsuleGeometry(0.10, 0.12, 5, 8);
        const wingGeo = new THREE.ConeGeometry(0.055, 0.15, 4);
        const whiteMat = toon('#ffffff');
        for (const s of [-1, 1]) {
            addPart(g, bootGeo, mainMat, [s * anchorPos[0], anchorPos[1], anchorPos[2] + 0.04], [1, 0.85, 1.1], [Math.PI / 2, 0, 0], 1.11);
            addPart(g, wingGeo, whiteMat, [s * (anchorPos[0] + 0.11), anchorPos[1] + 0.05, anchorPos[2] - 0.02], [1, 1, 0.5], [-0.35, 0, -s * 0.95], 1.12);
        }
    } else if (v === 'crystals') {
        // Physically Attached Royal Amethyst Pendant Necklace + Clipped Drop Ear-Charms (ZERO floating parts!)
        const chest = allAnchors.chest || [0, 0.44, 0.54];
        const head = allAnchors.head || [0, 1.18, 0.04];

        // 1. Snug braided gold collar chain hugging the pet's upper chest/neck cleanly outside fur
        const neckY = chest[1] + 0.14;
        addPart(g, new THREE.TorusGeometry(0.58, 0.048, 8, 22), goldMat, [0, neckY, 0.04], [1, 1, 1], [Math.PI / 2, 0, 0], 1.10);

        // 2. Front gold bezel clasp & glowing faceted amethyst heart-crystal pendant resting flush on chest!
        const pendGrp = new THREE.Group();
        pendGrp.position.set(0, neckY - 0.04, chest[2] + 0.14);
        addPart(pendGrp, new THREE.TorusGeometry(0.115, 0.028, 7, 14), goldMat, [0, 0, 0], [1, 1.18, 0.7], [0, 0, 0], 1.10);
        animParts.pendantGem = addPart(pendGrp, new THREE.OctahedronGeometry(0.105, 0), mainMat, [0, -0.02, 0.03], [0.95, 1.28, 0.62], [0, 0, 0], 1.14);
        addPart(pendGrp, new THREE.SphereGeometry(0.044, 7, 6), goldMat, [0, 0.11, 0.01]);
        g.add(pendGrp);

        // 3. Twin clipped golden stud + hanging amethyst drop earrings snugly mounted right on the sides of head!
        const studGeo = new THREE.SphereGeometry(0.062, 8, 6);
        const dropGeo = new THREE.OctahedronGeometry(0.095, 0);
        const earDrops = [];
        for (const s of [-1, 1]) {
            const ear = new THREE.Group();
            ear.position.set(s * 0.62, head[1] - 0.28, 0.14);
            addPart(ear, studGeo, goldMat, [0, 0, 0], [1, 1, 1], [0, 0, 0], 1.12);
            const drop = new THREE.Group();
            drop.position.set(s * 0.04, -0.11, 0.02);
            addPart(drop, dropGeo, mainMat, [0, -0.04, 0], [0.85, 1.38, 0.85], [0, 0, s * 0.14], 1.14);
            ear.add(drop);
            earDrops.push(drop);
            g.add(ear);
        }
        animParts.earDrops = earDrops;
    } else if (v === 'halo') {
        // Physically Attached Sculpted Golden Sun-Crest Shoulder Mantle / Royal Back-Collar (ZERO floating ring!)
        const back = allAnchors.back || [0, 0.66, -0.58];
        const chest = allAnchors.chest || [0, 0.44, 0.54];
        const mantleY = chest[1] + 0.34;

        // Snug crimson-and-gold curved royal mantle collar mounted directly around the pet's shoulders/back
        addPart(g, new THREE.TorusGeometry(0.58, 0.064, 8, 22, Math.PI * 1.24), velvetMat, [0, mantleY, -0.04], [1, 1, 1], [Math.PI / 2, 0, Math.PI * 0.88], 1.09);
        addPart(g, new THREE.TorusGeometry(0.62, 0.042, 8, 22, Math.PI * 1.24), goldMat, [0, mantleY + 0.04, -0.06], [1, 1, 1], [Math.PI / 2, 0, Math.PI * 0.88], 1.10);

        // 5 sculpted golden sun-crest rays fanning cleanly up from the physical royal back collar!
        const rayGeo = new THREE.ConeGeometry(0.072, 0.32, 6);
        const emberMat = toon('#ff9828', '#ff6214', 0.48);
        const emberGeo = new THREE.OctahedronGeometry(0.068, 0);
        for (let i = 0; i < 5; i++) {
            const frac = (i / 4) - 0.5;
            const ang = frac * 1.55;
            const px = Math.sin(ang) * 0.54;
            const pz = back[2] - 0.02 - Math.cos(ang) * 0.10;
            const rayH = 1.08 - Math.abs(frac) * 0.32;
            addPart(g, rayGeo, goldMat, [px, mantleY + 0.22 * rayH, pz], [1, rayH, 0.68], [-0.30, 0, -ang * 0.82], 1.12);
            addPart(g, emberGeo, emberMat, [px * 0.96, mantleY + 0.06, pz + 0.03], [1, 1.1, 0.72], [0, ang, 0], 1.12);
        }
    }

    return { group: g, animParts, popT: 0, tier: item.tier };
}

export class GearVisualManager {
    constructor() {
        this.bySlot = new Map();
    }

    syncHero(slot, heroKey, heroGroup, itemIds = []) {
        if (!heroGroup) return;
        const sig = itemIds.join(',');
        let rec = this.bySlot.get(slot);
        if (rec && rec.sig === sig && rec.root.parent === heroGroup) return;

        if (rec) {
            if (rec.root.parent) rec.root.parent.remove(rec.root);
            this._disposeGroup(rec.root);
        }

        const root = new THREE.Group();
        root.name = 'equipped_gear_root';
        heroGroup.add(root);

        // Keep highest tier per anchor cleanly
        const bestByAnchor = new Map();
        for (const id of itemIds) {
            const item = getShopItem(id);
            if (!item) continue;
            const cur = bestByAnchor.get(item.anchor);
            if (!cur || item.tier >= cur.tier) bestByAnchor.set(item.anchor, item);
        }

        const anchors = PET_ANCHORS[heroKey] || PET_ANCHORS.chili;
        const pieces = [];
        for (const item of bestByAnchor.values()) {
            const aPos = anchors[item.anchor] || [0, 0.9, 0];
            const piece = buildGearPiece(item, aPos, anchors);
            root.add(piece.group);
            pieces.push(piece);
        }

        this.bySlot.set(slot, { root, sig, pieces });
    }

    update(dt, elapsed) {
        for (const rec of this.bySlot.values()) {
            for (const p of rec.pieces) {
                if (p.popT < 0.6) {
                    p.popT = Math.min(0.6, p.popT + dt);
                    const t = p.popT / 0.6;
                    const s = t < 0.5 ? THREE.MathUtils.lerp(0.25, 1.18, t / 0.5) : THREE.MathUtils.lerp(1.18, 1.0, (t - 0.5) / 0.5);
                    p.group.scale.setScalar(s);
                }
                const a = p.animParts;
                if (a.wingL && a.wingR) {
                    const flap = Math.sin(elapsed * (p.tier >= 3 ? 7.5 : 4.8)) * (p.tier >= 3 ? 0.34 : 0.18);
                    a.wingL.rotation.y = flap;
                    a.wingR.rotation.y = -flap;
                }
                if (a.cape) {
                    a.cape.rotation.x = Math.sin(elapsed * 4.8) * 0.12;
                }
                if (a.flames) {
                    const sc = 0.78 + Math.sin(elapsed * 24) * 0.24;
                    a.flames.forEach(f => f.scale.set(1, sc, 1));
                }
                if (a.earDrops) {
                    const sw = Math.sin(elapsed * 4.2) * 0.14;
                    a.earDrops.forEach((d, i) => { d.rotation.z = (i === 0 ? -0.1 : 0.1) + sw; });
                }
                if (a.pendantGem) {
                    a.pendantGem.rotation.y = Math.sin(elapsed * 2.4) * 0.22;
                }
                if (a.spinGem) {
                    a.spinGem.rotation.y = elapsed * 2.6;
                }
            }
        }
    }

    clear() {
        for (const rec of this.bySlot.values()) {
            if (rec.root.parent) rec.root.parent.remove(rec.root);
            this._disposeGroup(rec.root);
        }
        this.bySlot.clear();
    }

    _disposeGroup(g) {
        g.traverse(o => {
            if (o.geometry) o.geometry.dispose();
            if (o.material && o.material !== _inkMat) {
                const mats = Array.isArray(o.material) ? o.material : [o.material];
                mats.forEach(m => m.dispose());
            }
        });
    }
}
