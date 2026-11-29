import * as THREE from 'three';
import {
    makeToonMaterial,
    makePaintedToonMaterial,
    addOutline,
    createSculptedBody,
    createCurvedEye,
    makeStubbyFootMesh,
    makeQuadLegMesh,
    makeExtrudedShape,
    makePlumpLeaf,
    makeTaperedStem,
    drawOval,
    drawCrayonHighlight,
    drawWavyFacePatch,
    drawBackCrayonHatch,
} from './hero_kit.js';

// Helper for chunky rounded-tip owl ear tufts / crown feather tufts
function makeRoundedTuft(r, h, color, outline = 0.04) {
    const geo = new THREE.SphereGeometry(1, 14, 12);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
        const ux = pos.getX(i);
        const uy = pos.getY(i);
        const uz = pos.getZ(i);
        const t = (uy + 1) * 0.5;
        const taper = Math.pow(1 - t * 0.78, 0.72);
        pos.setXYZ(i, ux * r * taper, t * h, uz * r * 0.74 * taper);
    }
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, makeToonMaterial(color));
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    if (outline > 0) addOutline(mesh, outline);
    return mesh;
}

// Helper for a flat-ish feather-shaped lightning tail plume with yellow base & sky-blue tip
function makeLemonTailFeather({ length = 0.38, width = 0.14, depth = 0.036, zigDir = 1, outline = 0.026 } = {}) {
    const shape = new THREE.Shape();
    const hw = width * 0.5;
    shape.moveTo(-hw * 0.65, 0);
    shape.lineTo(hw * 0.65, 0);
    // Slight lightning zigzag notch up the feather edges to a crisp pointed tip
    shape.lineTo(hw * 0.95 + zigDir * 0.03, length * 0.36);
    shape.lineTo(hw * 0.45 + zigDir * 0.01, length * 0.44);
    shape.lineTo(hw * 0.78 + zigDir * 0.04, length * 0.72);
    shape.lineTo(zigDir * 0.03, length);
    shape.lineTo(-hw * 0.80 + zigDir * 0.01, length * 0.66);
    shape.lineTo(-hw * 0.42, length * 0.56);
    shape.lineTo(-hw * 0.92 - zigDir * 0.02, length * 0.30);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
        depth,
        bevelEnabled: true,
        bevelThickness: 0.010,
        bevelSize: 0.008,
        bevelSegments: 2,
        curveSegments: 10,
    });
    geo.translate(0, 0, -depth * 0.5);

    // Map UVs cleanly by local Y so base (0..0.55) is warm yellow and tip (0.55..1.0) is sky-blue!
    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
        const lx = pos.getX(i);
        const ly = pos.getY(i);
        uv.setXY(i, 0.5 + lx / (width * 2.2), Math.max(0, Math.min(1, ly / length)));
    }
    uv.needsUpdate = true;
    geo.computeVertexNormals();

    const mat = makePaintedToonMaterial(256, 256, (ctx, W, H) => {
        // Note: CanvasTexture flipY=true -> v=0 (base) is canvas bottom (y=H), v=1 (tip) is canvas top (y=0)
        ctx.fillStyle = '#f8d826';
        ctx.fillRect(0, 0, W, H);
        // Bright sky-blue lightning tip on top 44% with a crisp zigzag border
        ctx.fillStyle = '#40a4f5';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(W, 0);
        ctx.lineTo(W, H * 0.46);
        ctx.lineTo(W * 0.72, H * 0.38);
        ctx.lineTo(W * 0.50, H * 0.50);
        ctx.lineTo(W * 0.28, H * 0.38);
        ctx.lineTo(0, H * 0.46);
        ctx.closePath();
        ctx.fill();
        // Subtle warm golden shading at very base
        const bg = ctx.createLinearGradient(0, H * 0.75, 0, H);
        bg.addColorStop(0, 'rgba(218, 148, 16, 0)');
        bg.addColorStop(1, 'rgba(218, 148, 16, 0.40)');
        ctx.fillStyle = bg;
        ctx.fillRect(0, H * 0.75, W, H * 0.25);
    }, {
        grainOpts: { seed: 255, strokeAlpha: 0.05, lightAlpha: 0.05, strokeCount: 160, speckleCount: 400 },
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    if (outline > 0) addOutline(mesh, outline, '#2a1f36', { smooth: true });
    return mesh;
}

export const BUILDERS_A = {
    // QUADRUPED: Clearly elongated horizontal bell-pepper critter with 4 visible legs, lobed back & chili-curl tail
    chili: () => {
        const root = new THREE.Group();
        const body = new THREE.Group();
        root.add(body);

        // Clearly horizontal elongated quadruped body (rz = 0.90 vs rx = 0.63) with lifted belly for 4-leg clearance!
        const profilePts = [
            [0.00, 0.19, 0.00, 0.00, -0.02],
            [0.08, 0.21, 0.38, 0.58, -0.02],
            [0.20, 0.31, 0.58, 0.84, -0.02],
            [0.36, 0.49, 0.63, 0.91, -0.01],
            [0.56, 0.71, 0.58, 0.82,  0.00],
            [0.76, 0.93, 0.48, 0.65,  0.04],
            [0.90, 1.09, 0.30, 0.38,  0.08],
            [0.97, 1.15, 0.14, 0.17,  0.09],
            [1.00, 1.17, 0.00, 0.00,  0.09],
        ];

        const bodyMat = makePaintedToonMaterial(1024, 512, (ctx, W, H) => {
            // Base warm crayon red
            ctx.fillStyle = '#da281c';
            ctx.fillRect(0, 0, W, H);

            // Subtle darker bell-pepper rib shading grooves on the back and flanks
            const ribUs = [0.00, 0.14, 0.86, 1.00];
            for (const ru of ribUs) {
                const gx = ru * W;
                const rg = ctx.createLinearGradient(gx - 38, 0, gx + 38, 0);
                rg.addColorStop(0, 'rgba(135, 16, 12, 0)');
                rg.addColorStop(0.5, 'rgba(135, 16, 12, 0.34)');
                rg.addColorStop(1, 'rgba(135, 16, 12, 0)');
                ctx.fillStyle = rg;
                ctx.fillRect(gx - 38, H * 0.10, 76, H * 0.78);
            }

            // Deeper warm red shading along bottom belly
            const grad = ctx.createLinearGradient(0, H * 0.72, 0, H);
            grad.addColorStop(0, 'rgba(148, 16, 10, 0)');
            grad.addColorStop(1, 'rgba(148, 16, 10, 0.42)');
            ctx.fillStyle = grad;
            ctx.fillRect(0, H * 0.72, W, H * 0.28);

            // Bold hand-colored crayon hatching across the back & flanks
            drawBackCrayonHatch(ctx, W, H, {
                seed: 109,
                darkColor: 'rgba(128, 14, 10, 0.20)',
                lightColor: 'rgba(255, 196, 170, 0.18)',
                count: 420,
            });

            // Single upper-left glossy crayon highlight on front & single on upper-left back (no symmetric pair!)
            drawCrayonHighlight(ctx, W * 0.40, H * 0.19, W * 0.036, H * 0.044, -0.55, 0.48);
            drawCrayonHighlight(ctx, W * 0.91, H * 0.21, W * 0.038, H * 0.046, -0.55, 0.42);

            // Small brown calyx socket ring right around top stem
            ctx.fillStyle = '#7b3828';
            ctx.fillRect(0, 0, W, H * 0.055);

            // Signature cream face & belly patch with wavy 'w' top edge
            drawWavyFacePatch(ctx, W, H, {
                fill: '#f5e7ca',
                shadowFill: '#e1d0ae',
                topY: 0.43,
                eyeArcY: 0.33,
                bottomY: 0.91,
                halfW: 0.182,
                eyeUOff: 0.072,
                eyeR: 0.056,
                blushColor: '#d4908b',
                blushY: 0.515,
                blushUOff: 0.124,
                blushRx: 0.026,
                blushRy: 0.052,
            });

            // Bold dark zigzag crack marks on the sides/flanks
            const drawCrack = (cx, cy, dir) => {
                ctx.save();
                ctx.strokeStyle = '#361b1c';
                ctx.lineWidth = 14;
                ctx.lineCap = 'round';
                ctx.lineJoin = 'round';
                ctx.beginPath();
                ctx.moveTo(cx - 52 * dir, cy - 10);
                ctx.lineTo(cx - 16 * dir, cy + 26);
                ctx.lineTo(cx + 16 * dir, cy - 14);
                ctx.lineTo(cx + 50 * dir, cy + 16);
                ctx.stroke();
                ctx.restore();
            };
            drawCrack(W * 0.22, H * 0.48, 1);
            drawCrack(W * 0.78, H * 0.48, -1);
        }, {
            grainOpts: { seed: 101, strokeAlpha: 0.075, lightAlpha: 0.068, strokeCount: 1200, speckleCount: 3200 },
        });

        const sculpted = createSculptedBody({
            profilePts,
            deform: (phi, t, p) => {
                const env = Math.sin(t * Math.PI);
                const backWeight = 0.55 + 0.45 * Math.max(0, -Math.cos(phi));
                const lobe = 1 + 0.046 * Math.cos(phi * 4) * Math.pow(env, 1.2) * backWeight;
                const lowHip = 1 + 0.050 * Math.pow(Math.sin(phi), 2) * Math.sin(Math.pow(1 - t, 1.35) * Math.PI);
                p.x *= lobe * lowHip;
                p.z *= lobe;
                // Gentle quadruped spine arch along the elongated back
                if (Math.cos(phi) < 0 && t > 0.45 && t < 0.86) {
                    p.y -= 0.045 * Math.max(0, -Math.cos(phi)) * Math.sin(((t - 0.45) / 0.41) * Math.PI);
                }
                if (t > 0.92) {
                    const dt = (t - 0.92) / 0.08;
                    p.y -= 0.025 * dt * dt;
                }
            },
            material: bodyMat,
            outlineThickness: 0.050,
        });
        body.add(sculpted.mesh);

        // Green stem + 5 chunky draped leafy calyx sepals sitting cleanly atop the front crown
        const stemGrp = new THREE.Group();
        stemGrp.position.set(0, 1.17, 0.09);

        for (let i = 0; i < 5; i++) {
            const ang = (i / 5) * Math.PI * 2 + 0.3;
            const sepal = makePlumpLeaf({ width: 0.155, length: 0.27, thickness: 0.065, color: '#3b964e', outline: 0.034 });
            sepal.rotation.order = 'YXZ';
            sepal.rotation.y = ang;
            sepal.rotation.x = Math.PI * 0.54;
            sepal.position.y = 0.015;
            stemGrp.add(sepal);
        }

        const stem = makeTaperedStem([
            new THREE.Vector3(0.00, -0.03, 0.00),
            new THREE.Vector3(-0.01, 0.13, 0.00),
            new THREE.Vector3(-0.05, 0.26, -0.01),
            new THREE.Vector3(-0.14, 0.34, -0.02),
        ], {
            rStart: 0.13,
            rEnd: 0.095,
            color: '#348d48',
            outline: 0.044,
        });
        stemGrp.add(stem);
        body.add(stemGrp);

        // Cute curled chili-pepper tail sticking playfully out the rear rump
        const tailGrp = new THREE.Group();
        tailGrp.position.set(0, 0.42, -0.86);
        const chiliTail = makeTaperedStem([
            new THREE.Vector3(0, 0.00,  0.04),
            new THREE.Vector3(0, 0.06, -0.11),
            new THREE.Vector3(0, 0.18, -0.20),
            new THREE.Vector3(0, 0.29, -0.13),
        ], {
            rStart: 0.10,
            rEnd: 0.038,
            color: '#e54d1e',
            outline: 0.038,
        });
        tailGrp.add(chiliTail);
        body.add(tailGrp);

        // Separate blinking green-ringed eyes
        const drawChiliEye = (ctx, w, h) => {
            const cx = w * 0.5, cy = h * 0.5;
            drawOval(ctx, cx, cy, w * 0.44, h * 0.45, '#2d9965');
            drawOval(ctx, cx, cy, w * 0.18, h * 0.19, '#f3edcc');
        };
        const eyeL = createCurvedEye({
            body: sculpted,
            phi: -0.43,
            v: 0.575,
            rx: 0.144,
            ry: 0.156,
            lift: 0.016,
            drawFn: drawChiliEye,
        });
        const eyeR = createCurvedEye({
            body: sculpted,
            phi: 0.43,
            v: 0.575,
            rx: 0.144,
            ry: 0.156,
            lift: 0.016,
            drawFn: drawChiliEye,
        });
        body.add(eyeL, eyeR);

        // 4 clearly separated chunky quadruped legs: [FL, FR, BL, BR] with visible side stance!
        const hipY = 0.28;
        const legFL = makeQuadLegMesh('#cca095', { hipY, radiusTop: 0.145, radiusBot: 0.125, outline: 0.042 });
        legFL.position.set(-0.35, hipY,  0.46);
        const legFR = makeQuadLegMesh('#cca095', { hipY, radiusTop: 0.145, radiusBot: 0.125, outline: 0.042 });
        legFR.position.set( 0.35, hipY,  0.46);
        const legBL = makeQuadLegMesh('#cca095', { hipY, radiusTop: 0.145, radiusBot: 0.125, outline: 0.042 });
        legBL.position.set(-0.35, hipY, -0.49);
        const legBR = makeQuadLegMesh('#cca095', { hipY, radiusTop: 0.145, radiusBot: 0.125, outline: 0.042 });
        legBR.position.set( 0.35, hipY, -0.49);
        const feet = [legFL, legFR, legBL, legBR];
        root.add(...feet);

        return { root, body, eyes: [eyeL, eyeR], feet, tail: tailGrp, isQuadruped: true };
    },

    // BIPED: Electric yellow chick with lightning-bolt head crest, fanned yellow+blue-tip lightning tail & soft yellow wings
    lemon: () => {
        const root = new THREE.Group();
        const body = new THREE.Group();
        root.add(body);

        const profilePts = [
            [0.00, 0.05, 0.00, 0.00, 0.00],
            [0.06, 0.07, 0.44, 0.40, -0.01],
            [0.16, 0.18, 0.66, 0.60, -0.02],
            [0.30, 0.38, 0.72, 0.65, -0.03],
            [0.48, 0.63, 0.66, 0.60, -0.02],
            [0.68, 0.91, 0.55, 0.52,  0.00],
            [0.86, 1.13, 0.36, 0.35,  0.00],
            [0.95, 1.22, 0.17, 0.17,  0.00],
            [1.00, 1.25, 0.00, 0.00,  0.00],
        ];

        const bodyMat = makePaintedToonMaterial(1024, 512, (ctx, W, H) => {
            // Bright warm lemon yellow
            ctx.fillStyle = '#f8db26';
            ctx.fillRect(0, 0, W, H);

            // Warm golden-ochre bottom shading rim
            const grad = ctx.createLinearGradient(0, H * 0.72, 0, H);
            grad.addColorStop(0, 'rgba(220, 152, 16, 0)');
            grad.addColorStop(0.55, 'rgba(220, 152, 16, 0.50)');
            grad.addColorStop(1, 'rgba(212, 140, 14, 0.72)');
            ctx.fillStyle = grad;
            ctx.fillRect(0, H * 0.72, W, H * 0.28);

            // Soft crayon hatching across the back & sides
            drawBackCrayonHatch(ctx, W, H, {
                seed: 209,
                darkColor: 'rgba(205, 138, 14, 0.22)',
                lightColor: 'rgba(255, 253, 215, 0.28)',
                count: 420,
            });

            // Diagonal lightning-streak accents along the flanks (vertical/diagonal along body, NOT eye-like back pair!)
            const drawSideStreak = (uStart, yStart, dir, scale) => {
                const x = uStart * W;
                const y = yStart * H;
                ctx.save();
                ctx.strokeStyle = 'rgba(214, 138, 14, 0.62)';
                ctx.lineWidth = 7 * scale;
                ctx.lineCap = 'round';
                ctx.lineJoin = 'round';
                ctx.beginPath();
                ctx.moveTo(x, y);
                ctx.lineTo(x + 14 * dir * scale, y + 26 * scale);
                ctx.lineTo(x - 4 * dir * scale,  y + 34 * scale);
                ctx.lineTo(x + 16 * dir * scale, y + 66 * scale);
                ctx.stroke();
                ctx.restore();
            };
            drawSideStreak(0.18, 0.30,  1, 1.0);
            drawSideStreak(0.24, 0.44,  1, 0.8);
            drawSideStreak(0.82, 0.30, -1, 1.0);
            drawSideStreak(0.76, 0.44, -1, 0.8);
            // Single small crisp sky-blue static streak diagonally near lower-left flank/back
            ctx.save();
            ctx.strokeStyle = 'rgba(64, 164, 245, 0.72)';
            ctx.lineWidth = 6.5;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.beginPath();
            ctx.moveTo(W * 0.11, H * 0.34);
            ctx.lineTo(W * 0.13, H * 0.44);
            ctx.lineTo(W * 0.10, H * 0.47);
            ctx.lineTo(W * 0.13, H * 0.59);
            ctx.stroke();
            ctx.restore();

            // Subtle warm golden scalloped down-feather arcs across the back
            ctx.strokeStyle = 'rgba(204, 134, 16, 0.40)';
            ctx.lineWidth = 5.5;
            ctx.lineCap = 'round';
            const backFeatherRows = [
                { y: 0.38, us: [0.00, 0.08, 0.92, 1.00] },
                { y: 0.50, us: [0.04, 0.13, 0.87, 0.96] },
                { y: 0.62, us: [0.00, 0.09, 0.91, 1.00] },
            ];
            for (const row of backFeatherRows) {
                for (const u of row.us) {
                    ctx.beginPath();
                    ctx.arc(u * W, row.y * H, 18, 0.18 * Math.PI, 0.82 * Math.PI);
                    ctx.stroke();
                }
            }

            // Soft crayon specular highlight smudges (one on upper-left front, one on upper-left back)
            drawCrayonHighlight(ctx, W * 0.40, H * 0.18, W * 0.036, H * 0.044, -0.55, 0.65);
            drawCrayonHighlight(ctx, W * 0.91, H * 0.18, W * 0.036, H * 0.044, -0.55, 0.55);

            // Soft off-white oval belly on lower front
            drawOval(ctx, W * 0.5, H * 0.76, W * 0.175, H * 0.235, '#fbf7ea');
            ctx.save();
            ctx.beginPath();
            ctx.ellipse(W * 0.5, H * 0.76, W * 0.175, H * 0.235, 0, 0, Math.PI * 2);
            ctx.clip();
            drawOval(ctx, W * 0.5, H * 0.98, W * 0.18, H * 0.08, 'rgba(232, 198, 120, 0.45)');
            ctx.restore();

            // Warm peachy-orange oval cheek blushes
            drawOval(ctx, W * 0.5 - W * 0.142, H * 0.475, W * 0.028, H * 0.048, '#e6a64c');
            drawOval(ctx, W * 0.5 + W * 0.142, H * 0.475, W * 0.028, H * 0.048, '#e6a64c');
        }, {
            grainOpts: { seed: 202, strokeAlpha: 0.055, lightAlpha: 0.06, strokeCount: 1100, speckleCount: 2800 },
        });

        const sculpted = createSculptedBody({
            profilePts,
            deform: (phi, t, p) => {
                const cheek = 1 + 0.042 * Math.pow(Math.sin(phi), 2) * Math.sin(Math.pow(1 - t, 1.35) * Math.PI);
                p.x *= cheek;
            },
            material: bodyMat,
            outlineThickness: 0.048,
        });
        body.add(sculpted.mesh);

        // Big blue chick eyes
        const drawLemonEye = (ctx, w, h) => {
            const cx = w * 0.5, cy = h * 0.5;
            drawOval(ctx, cx, cy, w * 0.46, h * 0.48, '#ffffff');
            drawOval(ctx, cx, cy + h * 0.015, w * 0.35, h * 0.37, '#1d3256');
            drawOval(ctx, cx, cy + h * 0.015, w * 0.295, h * 0.315, '#3399ee');
            drawOval(ctx, cx, cy + h * 0.015, w * 0.16, h * 0.175, '#194684');
            drawOval(ctx, cx - w * 0.08, cy - h * 0.06, w * 0.068, h * 0.072, '#eaf7ff');
        };
        const eyeL = createCurvedEye({
            body: sculpted,
            phi: -0.47,
            v: 0.615,
            rx: 0.168,
            ry: 0.188,
            lift: 0.016,
            drawFn: drawLemonEye,
        });
        const eyeR = createCurvedEye({
            body: sculpted,
            phi: 0.47,
            v: 0.615,
            rx: 0.168,
            ry: 0.188,
            lift: 0.016,
            drawFn: drawLemonEye,
        });
        body.add(eyeL, eyeR);

        // Cute sculpted open chick beak
        const beakSurf = sculpted.surfaceAt(0, 0.55);
        const beakGrp = new THREE.Group();
        beakGrp.position.copy(beakSurf.pos).addScaledVector(beakSurf.normal, -0.015);

        const upperGeo = new THREE.ConeGeometry(0.11, 0.19, 12);
        upperGeo.scale(1.12, 1.0, 0.56);
        upperGeo.rotateX(Math.PI / 2 - 0.14);
        const upperBeak = new THREE.Mesh(upperGeo, makeToonMaterial('#efb028'));
        upperBeak.position.set(0, 0.028, 0.068);
        upperBeak.castShadow = true;
        addOutline(upperBeak, 0.034, '#2a1f36', { smooth: true });

        const lowerGeo = new THREE.ConeGeometry(0.088, 0.15, 12);
        lowerGeo.scale(1.10, 1.0, 0.48);
        lowerGeo.rotateX(Math.PI / 2 + 0.30);
        const lowerBeak = new THREE.Mesh(lowerGeo, makeToonMaterial('#df9720'));
        lowerBeak.position.set(0, -0.034, 0.052);
        addOutline(lowerBeak, 0.032, '#2a1f36', { smooth: true });

        const mouthInner = new THREE.Mesh(
            new THREE.SphereGeometry(0.068, 12, 8),
            new THREE.MeshBasicMaterial({ color: '#6b3424' })
        );
        mouthInner.material.isEye = true;
        mouthInner.scale.set(1.20, 0.56, 0.85);
        mouthInner.position.set(0, -0.004, 0.052);

        beakGrp.add(upperBeak, lowerBeak, mouthInner);
        body.add(beakGrp);

        // Iconic sky-blue lightning bolt head crest
        const boltShape = new THREE.Shape();
        boltShape.moveTo(-0.04, 0.00);
        boltShape.lineTo(0.21, 0.25);
        boltShape.lineTo(0.06, 0.26);
        boltShape.lineTo(0.15, 0.47);
        boltShape.lineTo(-0.18, 0.19);
        boltShape.lineTo(-0.02, 0.18);
        boltShape.closePath();

        const bolt = makeExtrudedShape(boltShape, {
            depth: 0.068,
            bevelThickness: 0.022,
            bevelSize: 0.020,
            bevelSegments: 2,
            color: '#41a6f5',
            outline: 0.044,
        });
        bolt.position.set(0.02, 1.15, 0.0);
        body.add(bolt);

        // Soft plump yellow feather-shaped side wings hugging tightly against the sides (thin clean outline, no black loops!)
        const makeChickWing = (side) => {
            const wing = makePlumpLeaf({
                width: 0.25,
                length: 0.40,
                thickness: 0.10,
                color: '#f6d524',
                outline: 0.022,
            });
            wing.position.set(side * 0.58, 0.62, -0.04);
            wing.rotation.order = 'YXZ';
            wing.rotation.y = side * 0.28;
            wing.rotation.x = -2.42; // Angle smoothly downward and slightly back along the side
            wing.rotation.z = side * 0.34;
            return wing;
        };
        body.add(makeChickWing(-1), makeChickWing(1));

        // 3 FANNED LIGHTNING TAIL FEATHERS (yellow base with bright sky-blue tips, fanning cleanly UP & OUT from lower back!)
        const tailGrp = new THREE.Group();
        tailGrp.position.set(0, 0.30, -0.60);

        const tailCenter = makeLemonTailFeather({ length: 0.46, width: 0.17, depth: 0.036, zigDir: 1, outline: 0.026 });
        tailCenter.position.set(0, 0.02, -0.02);
        tailCenter.rotation.x = -0.46; // Fans cleanly UP and BACK so full yellow-to-blue feather reads from side & back!
        tailGrp.add(tailCenter);

        const tailLeft = makeLemonTailFeather({ length: 0.38, width: 0.145, depth: 0.032, zigDir: -1, outline: 0.024 });
        tailLeft.position.set(-0.07, 0.00, 0.01);
        tailLeft.rotation.order = 'YXZ';
        tailLeft.rotation.y = -0.22;
        tailLeft.rotation.x = -0.52;
        tailLeft.rotation.z = 0.48;
        tailGrp.add(tailLeft);

        const tailRight = makeLemonTailFeather({ length: 0.38, width: 0.145, depth: 0.032, zigDir: 1, outline: 0.024 });
        tailRight.position.set(0.07, 0.00, 0.01);
        tailRight.rotation.order = 'YXZ';
        tailRight.rotation.y = 0.22;
        tailRight.rotation.x = -0.52;
        tailRight.rotation.z = -0.48;
        tailGrp.add(tailRight);

        body.add(tailGrp);

        // Two small cute stubby orange chick feet (biped!)
        const footL = makeStubbyFootMesh('#eb9b22', { rx: 0.125, ry: 0.072, rz: 0.145, outline: 0.034 });
        footL.position.set(-0.27, 0.08, 0.08);
        const footR = makeStubbyFootMesh('#eb9b22', { rx: 0.125, ry: 0.072, rz: 0.145, outline: 0.034 });
        footR.position.set( 0.27, 0.08, 0.08);
        const feet = [footL, footR];
        root.add(...feet);

        return { root, body, eyes: [eyeL, eyeR], feet, tail: tailGrp, isQuadruped: false };
    },

    // BIPED: Navy-blue round owl with layered wings, fanned 5-feather tail & rich back plumage
    blueberry: () => {
        const root = new THREE.Group();
        const body = new THREE.Group();
        root.add(body);

        const profilePts = [
            [0.00, 0.08, 0.00, 0.00, 0.00],
            [0.07, 0.10, 0.40, 0.37, 0.00],
            [0.18, 0.21, 0.61, 0.56, 0.00],
            [0.36, 0.45, 0.68, 0.63, 0.00],
            [0.58, 0.74, 0.64, 0.60, 0.00],
            [0.78, 1.01, 0.55, 0.52, 0.00],
            [0.92, 1.19, 0.34, 0.33, 0.00],
            [0.98, 1.26, 0.15, 0.15, 0.00],
            [1.00, 1.28, 0.00, 0.00, 0.00],
        ];

        const bodyMat = makePaintedToonMaterial(1024, 512, (ctx, W, H) => {
            ctx.fillStyle = '#1c4487';
            ctx.fillRect(0, 0, W, H);

            const grad = ctx.createLinearGradient(0, H * 0.75, 0, H);
            grad.addColorStop(0, 'rgba(14, 30, 68, 0)');
            grad.addColorStop(1, 'rgba(14, 30, 68, 0.42)');
            ctx.fillStyle = grad;
            ctx.fillRect(0, H * 0.75, W, H * 0.25);

            drawBackCrayonHatch(ctx, W, H, {
                seed: 309,
                darkColor: 'rgba(12, 24, 58, 0.26)',
                lightColor: 'rgba(124, 174, 238, 0.22)',
                count: 420,
            });

            ctx.strokeStyle = 'rgba(118, 168, 232, 0.55)';
            ctx.lineWidth = 6.0;
            ctx.lineCap = 'round';
            const backRows = [
                { y: 0.36, us: [0.04, 0.12, 0.88, 0.96] },
                { y: 0.48, us: [0.00, 0.08, 0.16, 0.84, 0.92, 1.00] },
                { y: 0.60, us: [0.04, 0.12, 0.88, 0.96] },
                { y: 0.71, us: [0.00, 0.08, 0.92, 1.00] },
            ];
            for (const row of backRows) {
                for (const u of row.us) {
                    ctx.beginPath();
                    ctx.arc(u * W, row.y * H, 19, 0.18 * Math.PI, 0.82 * Math.PI);
                    ctx.stroke();
                    drawOval(ctx, u * W, row.y * H + 8, 5.5, 5.5, 'rgba(126, 178, 234, 0.52)');
                }
            }

            const cx = W * 0.5;
            ctx.save();
            ctx.fillStyle = '#f8ebd6';
            ctx.beginPath();
            ctx.moveTo(cx, H * 0.285);
            ctx.bezierCurveTo(cx + W * 0.04, H * 0.15, cx + W * 0.16, H * 0.16, cx + W * 0.172, H * 0.35);
            ctx.bezierCurveTo(cx + W * 0.178, H * 0.53, cx + W * 0.09, H * 0.58, cx, H * 0.58);
            ctx.bezierCurveTo(cx - W * 0.09, H * 0.58, cx - W * 0.178, H * 0.53, cx - W * 0.172, H * 0.35);
            ctx.bezierCurveTo(cx - W * 0.16, H * 0.16, cx - W * 0.04, H * 0.15, cx, H * 0.285);
            ctx.closePath();
            ctx.fill();

            ctx.clip();
            drawOval(ctx, cx - W * 0.13, H * 0.485, W * 0.036, H * 0.056, '#ebb49d');
            drawOval(ctx, cx + W * 0.13, H * 0.485, W * 0.036, H * 0.056, '#ebb49d');
            ctx.restore();

            const dotCol = '#81b4ea';
            drawOval(ctx, cx - W * 0.072, H * 0.665, W * 0.017, H * 0.038, dotCol);
            drawOval(ctx, cx,             H * 0.675, W * 0.017, H * 0.038, dotCol);
            drawOval(ctx, cx + W * 0.072, H * 0.665, W * 0.017, H * 0.038, dotCol);
            drawOval(ctx, cx - W * 0.038, H * 0.775, W * 0.016, H * 0.036, dotCol);
            drawOval(ctx, cx + W * 0.038, H * 0.775, W * 0.016, H * 0.036, dotCol);
        }, {
            grainOpts: { seed: 303, strokeAlpha: 0.065, lightAlpha: 0.06, strokeCount: 1100, speckleCount: 3000 },
        });

        const sculpted = createSculptedBody({
            profilePts,
            material: bodyMat,
            outlineThickness: 0.050,
        });
        body.add(sculpted.mesh);

        const drawOwlEye = (ctx, w, h) => {
            const cx = w * 0.5, cy = h * 0.5;
            drawOval(ctx, cx, cy, w * 0.46, h * 0.46, '#231d2e');
            drawOval(ctx, cx, cy, w * 0.365, h * 0.365, '#78ace3');
            drawOval(ctx, cx, cy, w * 0.225, h * 0.225, '#1b2238');
            drawOval(ctx, cx - w * 0.08, cy - h * 0.08, w * 0.06, h * 0.06, '#e6f2ff');
        };
        const eyeL = createCurvedEye({
            body: sculpted,
            phi: -0.44,
            v: 0.625,
            rx: 0.175,
            ry: 0.180,
            lift: 0.016,
            drawFn: drawOwlEye,
        });
        const eyeR = createCurvedEye({
            body: sculpted,
            phi: 0.44,
            v: 0.625,
            rx: 0.175,
            ry: 0.180,
            lift: 0.016,
            drawFn: drawOwlEye,
        });
        body.add(eyeL, eyeR);

        // Tiny cute cream diamond-dome owl beak
        const beakSurf = sculpted.surfaceAt(0, 0.545);
        const beakGrp = new THREE.Group();
        beakGrp.position.copy(beakSurf.pos).addScaledVector(beakSurf.normal, 0.002);

        const beakMat = makePaintedToonMaterial(256, 256, (ctx, W, H) => {
            ctx.fillStyle = '#f5e4c8';
            ctx.fillRect(0, 0, W, H);
            ctx.strokeStyle = '#2a1f36';
            ctx.lineWidth = 18;
            ctx.beginPath();
            ctx.moveTo(W * 0.15, H * 0.56);
            ctx.quadraticCurveTo(W * 0.5, H * 0.66, W * 0.85, H * 0.56);
            ctx.stroke();
        }, { grainOpts: false });

        const beakGeo = new THREE.ConeGeometry(0.072, 0.14, 8);
        beakGeo.scale(1.0, 1.0, 0.85);
        beakGeo.rotateX(Math.PI / 2 + 0.08);
        const beak = new THREE.Mesh(beakGeo, beakMat);
        beak.position.set(0, 0.005, 0.050);
        addOutline(beak, 0.034, '#2a1f36', { smooth: true });
        beakGrp.add(beak);
        body.add(beakGrp);

        // Chunky rounded-tip navy ear tufts
        const earL = makeRoundedTuft(0.20, 0.34, '#1c4487', 0.044);
        earL.position.set(-0.37, 1.07, 0.01);
        earL.rotation.z = 0.34;
        const earR = makeRoundedTuft(0.20, 0.34, '#1c4487', 0.044);
        earR.position.set(0.37, 1.07, 0.01);
        earR.rotation.z = -0.34;
        body.add(earL, earR);

        // Little crown of 3 chunky rounded-tip feather tufts
        const crownSpecs = [
            { x: -0.14, y: 1.18, r: 0.11, h: 0.21, rz: 0.20 },
            { x:  0.00, y: 1.21, r: 0.125, h: 0.25, rz: 0.00 },
            { x:  0.14, y: 1.18, r: 0.11, h: 0.21, rz: -0.20 },
        ];
        for (const sp of crownSpecs) {
            const sm = makeRoundedTuft(sp.r, sp.h, '#1c4487', 0.040);
            sm.position.set(sp.x, sp.y, 0.0);
            sm.rotation.z = sp.rz;
            body.add(sm);
        }

        // Two-tiered scalloped layered owl wings
        const makeLayeredWing = (side) => {
            const wg = new THREE.Group();
            wg.position.set(side * 0.61, 0.47, -0.05);
            wg.rotation.y = side * (Math.PI / 2 - 0.32);
            wg.rotation.z = side * 0.22;
            wg.rotation.x = 0.28;

            const mainShape = new THREE.Shape();
            mainShape.moveTo(0, 0.27);
            mainShape.bezierCurveTo(0.22, 0.20, 0.27, -0.04, 0.19, -0.24);
            mainShape.quadraticCurveTo(0.11, -0.29, 0.06, -0.22);
            mainShape.quadraticCurveTo(-0.01, -0.31, -0.09, -0.21);
            mainShape.bezierCurveTo(-0.18, -0.08, -0.15, 0.20, 0, 0.27);
            const mainWing = makeExtrudedShape(mainShape, {
                depth: 0.12,
                bevelThickness: 0.036,
                bevelSize: 0.030,
                bevelSegments: 2,
                color: '#1c4487',
                outline: 0.044,
            });
            wg.add(mainWing);

            const capShape = new THREE.Shape();
            capShape.moveTo(0, 0.24);
            capShape.bezierCurveTo(0.16, 0.18, 0.19, 0.04, 0.12, -0.07);
            capShape.quadraticCurveTo(0.03, -0.11, -0.04, -0.04);
            capShape.bezierCurveTo(-0.12, 0.02, -0.11, 0.18, 0, 0.24);
            const upperCovert = makeExtrudedShape(capShape, {
                depth: 0.075,
                bevelThickness: 0.020,
                bevelSize: 0.018,
                bevelSegments: 2,
                color: '#2957a3',
                outline: 0.034,
            });
            upperCovert.position.set(0.01, 0.03, 0.065);
            wg.add(upperCovert);

            return wg;
        };
        body.add(makeLayeredWing(-1), makeLayeredWing(1));

        // Wide fanned 5-feather owl tail sticking cleanly out the lower back
        const tailGrp = new THREE.Group();
        tailGrp.position.set(0, 0.25, -0.57);
        const featherAngles = [-0.62, -0.31, 0, 0.31, 0.62];
        for (let i = 0; i < featherAngles.length; i++) {
            const ang = featherAngles[i];
            const isCenter = i === 2;
            const len = isCenter ? 0.30 : (Math.abs(i - 2) === 1 ? 0.28 : 0.24);
            const col = i % 2 === 0 ? '#1c4487' : '#2c5ca8';
            const f = makePlumpLeaf({ width: 0.145, length: len, thickness: 0.068, color: col, outline: 0.036 });
            f.rotation.order = 'YXZ';
            f.rotation.y = ang * 0.85;
            f.rotation.x = -Math.PI * 0.48;
            f.rotation.z = -ang * 0.55;
            f.position.set(Math.sin(ang) * 0.14, isCenter ? 0.015 : 0, -Math.abs(ang) * 0.02);
            tailGrp.add(f);
        }
        body.add(tailGrp);

        // Two chunky warm cream owl feet (biped!)
        const footL = makeStubbyFootMesh('#f4e2c6', { rx: 0.14, ry: 0.085, rz: 0.16, outline: 0.040 });
        footL.position.set(-0.30, 0.08, 0.10);
        const footR = makeStubbyFootMesh('#f4e2c6', { rx: 0.14, ry: 0.085, rz: 0.16, outline: 0.040 });
        footR.position.set( 0.30, 0.08, 0.10);
        const feet = [footL, footR];
        root.add(...feet);

        return { root, body, eyes: [eyeL, eyeR], feet, tail: tailGrp, isQuadruped: false };
    },
};
