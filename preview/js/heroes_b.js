import * as THREE from 'three';
import {
    mulberry32,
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

export const BUILDERS_B = {
    // QUADRUPED: Horizontal acorn-critter with 4 visible stubby brown legs, 3D ribbed acorn cap & fluffy acorn-nub tail
    coco: () => {
        const root = new THREE.Group();
        const body = new THREE.Group();
        root.add(body);

        // Plump adorable mochi-acorn quadruped silhouette (smooth rounded pear-drop, stubby legs!)
        const profilePts = [
            [0.00, 0.12, 0.00, 0.00, -0.01],
            [0.08, 0.14, 0.45, 0.49, -0.01],
            [0.20, 0.25, 0.67, 0.71, -0.01],
            [0.36, 0.45, 0.72, 0.75,  0.00],
            [0.56, 0.68, 0.66, 0.69,  0.01],
            [0.78, 0.90, 0.54, 0.56,  0.03],
            [0.92, 1.03, 0.46, 0.48,  0.04],
            [1.00, 1.07, 0.00, 0.00,  0.04],
        ];

        const bodyMat = makePaintedToonMaterial(1024, 512, (ctx, W, H) => {
            // Warm velvety caramel-chestnut brown
            ctx.fillStyle = '#ae7748';
            ctx.fillRect(0, 0, W, H);

            // Soft warm dorsal shading on back
            const backSaddle = ctx.createRadialGradient(W * 0.0, H * 0.46, 20, W * 0.0, H * 0.46, W * 0.22);
            backSaddle.addColorStop(0, 'rgba(116, 68, 30, 0.22)');
            backSaddle.addColorStop(1, 'rgba(116, 68, 30, 0)');
            ctx.fillStyle = backSaddle;
            ctx.fillRect(0, H * 0.15, W * 0.26, H * 0.65);

            const backSaddle2 = ctx.createRadialGradient(W * 1.0, H * 0.46, 20, W * 1.0, H * 0.46, W * 0.22);
            backSaddle2.addColorStop(0, 'rgba(116, 68, 30, 0.22)');
            backSaddle2.addColorStop(1, 'rgba(116, 68, 30, 0)');
            ctx.fillStyle = backSaddle2;
            ctx.fillRect(W * 0.74, H * 0.15, W * 0.26, H * 0.65);

            // Soft velvety crayon hatching (matching Lemon's clean polish!)
            drawBackCrayonHatch(ctx, W, H, {
                seed: 409,
                darkColor: 'rgba(84, 46, 18, 0.11)',
                lightColor: 'rgba(248, 224, 185, 0.13)',
                count: 240,
            });

            // Warm deeper brown rim along lower belly
            const grad = ctx.createLinearGradient(0, H * 0.72, 0, H);
            grad.addColorStop(0, 'rgba(105, 60, 26, 0)');
            grad.addColorStop(1, 'rgba(105, 60, 26, 0.34)');
            ctx.fillStyle = grad;
            ctx.fillRect(0, H * 0.72, W, H * 0.28);

            // Wide cute cream face mask matching turnaround ref
            drawWavyFacePatch(ctx, W, H, {
                fill: '#fbf1db',
                shadowFill: '#e8d8b6',
                topY: 0.43,
                eyeArcY: 0.32,
                bottomY: 0.77,
                halfW: 0.205,
                eyeUOff: 0.078,
                eyeR: 0.062,
                blushColor: '#e29e96',
                blushY: 0.52,
                blushUOff: 0.140,
                blushRx: 0.030,
                blushRy: 0.050,
            });
        }, {
            grainOpts: { seed: 404, strokeAlpha: 0.042, lightAlpha: 0.044, strokeCount: 800, speckleCount: 1900 },
        });

        const sculpted = createSculptedBody({
            profilePts,
            deform: (phi, t, p) => {
                const hip = 1 + 0.045 * Math.pow(Math.sin(phi), 2) * Math.sin(Math.pow(1 - t, 1.35) * Math.PI);
                p.x *= hip;
            },
            material: bodyMat,
            outlineThickness: 0.048,
        });
        body.add(sculpted.mesh);

        // v7 Smooth snug-fitting plush acorn CAP hugging the rounded crown (wider beret silhouette like coco_turnaround.png!)
        const capProfilePts = [
            [0.00, 0.87, 0.00, 0.00, 0.03],
            [0.08, 0.88, 0.59, 0.62, 0.03],
            [0.20, 0.94, 0.62, 0.65, 0.03],
            [0.44, 1.08, 0.56, 0.59, 0.04],
            [0.70, 1.23, 0.42, 0.44, 0.04],
            [0.88, 1.32, 0.22, 0.23, 0.04],
            [1.00, 1.35, 0.00, 0.00, 0.04],
        ];
        const capMat = makePaintedToonMaterial(1024, 512, (ctx, W, H) => {
            ctx.fillStyle = '#8e572e';
            ctx.fillRect(0, 0, W, H);

            // Soft pale sunlit sheen along upper cap dome (clean like coco_turnaround.png!)
            const hi = ctx.createLinearGradient(0, H * 0.14, 0, H * 0.56);
            hi.addColorStop(0, 'rgba(255, 245, 222, 0.34)');
            hi.addColorStop(1, 'rgba(255, 245, 222, 0)');
            ctx.fillStyle = hi;
            ctx.fillRect(0, H * 0.14, W, H * 0.42);

            // Gentle subtle warm cap shading along bottom rim
            const rimGrad = ctx.createLinearGradient(0, H * 0.74, 0, H * 0.90);
            rimGrad.addColorStop(0, 'rgba(72, 38, 16, 0)');
            rimGrad.addColorStop(1, 'rgba(72, 38, 16, 0.28)');
            ctx.fillStyle = rimGrad;
            ctx.fillRect(0, H * 0.74, W, H * 0.16);

            // Clean thin crayon brim line
            ctx.fillStyle = '#2a1f36';
            ctx.fillRect(0, H * 0.91, W, H * 0.09);
        }, {
            grainOpts: { seed: 405, strokeAlpha: 0.032, lightAlpha: 0.034, strokeCount: 520, speckleCount: 1300 },
        });
        const cap = createSculptedBody({
            profilePts: capProfilePts,
            deform: (phi, t, p) => {
                const ribEnv = Math.sin(t * Math.PI);
                const rib = 1 + 0.016 * Math.cos(phi * 8) * ribEnv;
                p.x *= rib;
                p.z *= rib;
            },
            segU: 48,
            segV: 22,
            material: capMat,
            outlineThickness: 0.044,
        });
        body.add(cap.mesh);

        // Woody twig nub + two plump green leaves on top of cap
        const leafGrp = new THREE.Group();
        leafGrp.position.set(0, 1.31, 0.04);

        const twig = makeTaperedStem([
            new THREE.Vector3(0, -0.02, 0),
            new THREE.Vector3(-0.01, 0.07, -0.02),
            new THREE.Vector3(-0.02, 0.13, -0.04),
        ], { rStart: 0.062, rEnd: 0.040, color: '#6b4220', outline: 0.030 });
        leafGrp.add(twig);

        const leafTall = makePlumpLeaf({ width: 0.20, length: 0.35, thickness: 0.12, color: '#6ba853', outline: 0.038 });
        leafTall.position.set(-0.02, 0.02, 0.01);
        leafTall.rotation.z = -0.10;
        const leafSide = makePlumpLeaf({ width: 0.175, length: 0.28, thickness: 0.11, color: '#7ebc5e', outline: 0.036 });
        leafSide.position.set(0.05, 0.01, 0.02);
        leafSide.rotation.z = -0.88;
        leafSide.rotation.x = 0.14;
        const leafBack = makePlumpLeaf({ width: 0.135, length: 0.21, thickness: 0.085, color: '#5c9445', outline: 0.032 });
        leafBack.position.set(-0.04, 0.01, -0.04);
        leafBack.rotation.x = -0.78;
        leafBack.rotation.z = 0.35;
        leafGrp.add(leafTall, leafSide, leafBack);
        body.add(leafGrp);

        // Cute plush upturned chipmunk/acorn stubby tail tucked snugly at rear
        const tailGrp = new THREE.Group();
        tailGrp.position.set(0, 0.36, -0.70);

        const tailBase = makeTaperedStem([
            new THREE.Vector3(0, 0.00,  0.04),
            new THREE.Vector3(0, 0.06, -0.09),
            new THREE.Vector3(0, 0.17, -0.15),
            new THREE.Vector3(0, 0.27, -0.09),
        ], {
            rStart: 0.105,
            rEnd: 0.11,
            color: '#8b572d',
            outline: 0.038,
        });
        const tailTip = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 10), makeToonMaterial('#e0be8e'));
        tailTip.position.set(0, 0.28, -0.09);
        tailTip.castShadow = true;
        addOutline(tailTip, 0.035);
        tailGrp.add(tailBase, tailTip);
        body.add(tailGrp);

        // Glossy forest-green button eyes with crisp highlight
        const drawCocoEye = (ctx, w, h) => {
            const cx = w * 0.5, cy = h * 0.5;
            drawOval(ctx, cx, cy, w * 0.45, h * 0.45, '#2b4236');
            drawOval(ctx, cx, cy, w * 0.39, h * 0.39, '#446854');
            drawOval(ctx, cx, cy, w * 0.19, h * 0.19, '#8ab082');
            drawOval(ctx, cx - w * 0.11, cy - h * 0.10, w * 0.08, h * 0.08, '#ffffff');
        };
        const eyeL = createCurvedEye({
            body: sculpted,
            phi: -0.44,
            v: 0.575,
            rx: 0.148,
            ry: 0.152,
            lift: 0.016,
            drawFn: drawCocoEye,
        });
        const eyeR = createCurvedEye({
            body: sculpted,
            phi: 0.44,
            v: 0.575,
            rx: 0.148,
            ry: 0.152,
            lift: 0.016,
            drawFn: drawCocoEye,
        });
        body.add(eyeL, eyeR);

        // 4 adorable chubby stubby brown paws: [FL, FR, BL, BR]
        const hipY = 0.19;
        const legFL = makeQuadLegMesh('#ae7748', { hipY, radiusTop: 0.15, radiusBot: 0.13, outline: 0.040 });
        legFL.position.set(-0.36, hipY,  0.34);
        const legFR = makeQuadLegMesh('#ae7748', { hipY, radiusTop: 0.15, radiusBot: 0.13, outline: 0.040 });
        legFR.position.set( 0.36, hipY,  0.34);
        const legBL = makeQuadLegMesh('#ae7748', { hipY, radiusTop: 0.15, radiusBot: 0.13, outline: 0.040 });
        legBL.position.set(-0.36, hipY, -0.36);
        const legBR = makeQuadLegMesh('#ae7748', { hipY, radiusTop: 0.15, radiusBot: 0.13, outline: 0.040 });
        legBR.position.set( 0.36, hipY, -0.36);
        const feet = [legFL, legFR, legBL, legBR];
        root.add(...feet);

        return { root, body, eyes: [eyeL, eyeR], feet, tail: tailGrp, isQuadruped: true };
    },

    // QUADRUPED: Horizontal lilac sprout bear-cub with 4 visible chunky legs, notched M-tail & purple back spots
    taro: () => {
        const root = new THREE.Group();
        const body = new THREE.Group();
        root.add(body);

        // Plump adorable mochi lilac bear-cub quadruped silhouette (cute rounded proportions, stubby paws!)
        const profilePts = [
            [0.00, 0.12, 0.00, 0.00, -0.01],
            [0.07, 0.14, 0.45, 0.49, -0.01],
            [0.18, 0.24, 0.67, 0.71, -0.01],
            [0.36, 0.45, 0.72, 0.75,  0.00],
            [0.58, 0.70, 0.66, 0.69,  0.01],
            [0.78, 0.94, 0.55, 0.57,  0.03],
            [0.92, 1.11, 0.35, 0.36,  0.06],
            [0.98, 1.18, 0.15, 0.16,  0.07],
            [1.00, 1.20, 0.00, 0.00,  0.07],
        ];

        const bodyMat = makePaintedToonMaterial(1024, 512, (ctx, W, H) => {
            // Bright clean velvety pastel lavender matching taro_turnaround.png
            ctx.fillStyle = '#be94f0';
            ctx.fillRect(0, 0, W, H);

            // Soft lavender dorsal shading
            const backGrad = ctx.createRadialGradient(W * 0.0, H * 0.45, 25, W * 0.0, H * 0.45, W * 0.24);
            backGrad.addColorStop(0, 'rgba(136, 90, 192, 0.16)');
            backGrad.addColorStop(1, 'rgba(136, 90, 192, 0)');
            ctx.fillStyle = backGrad;
            ctx.fillRect(0, H * 0.14, W * 0.26, H * 0.68);

            const backGrad2 = ctx.createRadialGradient(W * 1.0, H * 0.45, 25, W * 1.0, H * 0.45, W * 0.24);
            backGrad2.addColorStop(0, 'rgba(136, 90, 192, 0.16)');
            backGrad2.addColorStop(1, 'rgba(136, 90, 192, 0)');
            ctx.fillStyle = backGrad2;
            ctx.fillRect(W * 0.74, H * 0.14, W * 0.26, H * 0.68);

            // Ultra-clean velvety crayon hatching (matching Lemon!)
            drawBackCrayonHatch(ctx, W, H, {
                seed: 509,
                darkColor: 'rgba(110, 68, 165, 0.07)',
                lightColor: 'rgba(248, 238, 255, 0.09)',
                count: 160,
            });

            // Gentle deeper lavender rim shadow near bottom belly
            const grad = ctx.createLinearGradient(0, H * 0.74, 0, H);
            grad.addColorStop(0, 'rgba(128, 82, 186, 0)');
            grad.addColorStop(1, 'rgba(128, 82, 186, 0.28)');
            ctx.fillStyle = grad;
            ctx.fillRect(0, H * 0.74, W, H * 0.26);

            // Soft crayon highlight smudges
            drawCrayonHighlight(ctx, W * 0.40, H * 0.19, W * 0.036, H * 0.046, -0.5, 0.62);
            drawCrayonHighlight(ctx, W * 0.90, H * 0.19, W * 0.036, H * 0.046, -0.5, 0.52);

            // Wide cute cream smile face patch
            drawWavyFacePatch(ctx, W, H, {
                fill: '#fff6e4',
                shadowFill: '#eee0c8',
                topY: 0.43,
                eyeArcY: 0.315,
                bottomY: 0.74,
                halfW: 0.212,
                eyeUOff: 0.076,
                eyeR: 0.064,
                blushColor: '#ea9fd0',
                blushY: 0.52,
                blushUOff: 0.144,
                blushRx: 0.032,
                blushRy: 0.050,
            });

            // Soft flat pastel-violet taro spots on flanks (no harsh dark outlines!)
            const drawSpotCluster = (uCenter, dir) => {
                const spots = [
                    { du: -0.026 * dir, v: 0.49, rx: 0.020, ry: 0.040 },
                    { du:  0.028 * dir, v: 0.61, rx: 0.024, ry: 0.046 },
                    { du: -0.022 * dir, v: 0.72, rx: 0.020, ry: 0.040 },
                ];
                for (const s of spots) {
                    drawOval(ctx, W * (uCenter + s.du), H * s.v, W * s.rx, H * s.ry, '#9a72cc');
                }
            };
            drawSpotCluster(0.22, 1);
            drawSpotCluster(0.78, -1);
            drawOval(ctx, W * 0.93, H * 0.36, W * 0.018, H * 0.034, '#9a72cc');
            drawOval(ctx, W * 0.06, H * 0.51, W * 0.020, H * 0.038, '#9a72cc');
        }, {
            grainOpts: { seed: 505, strokeAlpha: 0.032, lightAlpha: 0.034, strokeCount: 640, speckleCount: 1500 },
        });

        const sculpted = createSculptedBody({
            profilePts,
            deform: (phi, t, p) => {
                const cheek = 1 + 0.044 * Math.pow(Math.sin(phi), 2) * Math.sin(Math.pow(1 - t, 1.3) * Math.PI);
                p.x *= cheek;
            },
            material: bodyMat,
            outlineThickness: 0.048,
        });
        body.add(sculpted.mesh);

        // Plump adorable round lilac bear ears matching turnaround ref
        const makeBearEar = (side) => {
            const earGrp = new THREE.Group();
            earGrp.position.set(side * 0.47, 1.05, 0.14);
            earGrp.rotation.z = -side * 0.34;

            const outerGeo = new THREE.SphereGeometry(0.25, 18, 14);
            outerGeo.scale(1.0, 1.0, 0.64);
            const outer = new THREE.Mesh(outerGeo, makeToonMaterial('#be94f0'));
            outer.castShadow = true;
            addOutline(outer, 0.044);

            const innerGeo = new THREE.SphereGeometry(0.155, 14, 10);
            innerGeo.scale(1.0, 1.0, 0.45);
            const inner = new THREE.Mesh(innerGeo, makeToonMaterial('#fff4dc'));
            inner.position.set(0, -0.01, 0.112);

            earGrp.add(outer, inner);
            return earGrp;
        };
        body.add(makeBearEar(-1), makeBearEar(1));

        // Green star-shaped calyx + upright stem + 2 plump sprout leaves
        const sproutGrp = new THREE.Group();
        sproutGrp.position.set(0, 1.19, 0.08);

        for (let i = 0; i < 5; i++) {
            const ang = (i / 5) * Math.PI * 2 + 0.32;
            const lobe = makePlumpLeaf({ width: 0.16, length: 0.27, thickness: 0.062, color: '#79c25b', outline: 0.032 });
            lobe.rotation.order = 'YXZ';
            lobe.rotation.y = ang;
            lobe.rotation.x = Math.PI * 0.54;
            lobe.position.set(0, 0.014, 0);
            sproutGrp.add(lobe);
        }

        const stem = makeTaperedStem([
            new THREE.Vector3(0, -0.02, 0),
            new THREE.Vector3(0.012, 0.12, 0),
            new THREE.Vector3(0.00, 0.26, 0),
        ], {
            rStart: 0.054,
            rEnd: 0.046,
            color: '#72ba56',
            outline: 0.034,
        });
        sproutGrp.add(stem);

        const leafL = makePlumpLeaf({ width: 0.23, length: 0.36, thickness: 0.095, color: '#94d669', outline: 0.036 });
        leafL.position.set(-0.01, 0.23, 0);
        leafL.rotation.z = 1.22;
        leafL.rotation.x = 0.08;
        const leafR = makePlumpLeaf({ width: 0.23, length: 0.36, thickness: 0.095, color: '#94d669', outline: 0.036 });
        leafR.position.set(0.01, 0.23, 0);
        leafR.rotation.z = -1.22;
        leafR.rotation.x = 0.08;
        sproutGrp.add(leafL, leafR);
        body.add(sproutGrp);

        // Glossy slate-indigo donut eyes with crisp highlight
        const drawTaroEye = (ctx, w, h) => {
            const cx = w * 0.5, cy = h * 0.5;
            drawOval(ctx, cx, cy, w * 0.45, h * 0.45, '#3b3e6e');
            drawOval(ctx, cx, cy, w * 0.39, h * 0.39, '#555a96');
            drawOval(ctx, cx, cy, w * 0.18, h * 0.18, '#f4effc');
            drawOval(ctx, cx - w * 0.11, cy - h * 0.10, w * 0.075, h * 0.075, '#ffffff');
        };
        const eyeL = createCurvedEye({
            body: sculpted,
            phi: -0.44,
            v: 0.575,
            rx: 0.148,
            ry: 0.152,
            lift: 0.016,
            drawFn: drawTaroEye,
        });
        const eyeR = createCurvedEye({
            body: sculpted,
            phi: 0.44,
            v: 0.575,
            rx: 0.148,
            ry: 0.152,
            lift: 0.016,
            drawFn: drawTaroEye,
        });
        body.add(eyeL, eyeR);

        // Cute compact notched M-tip bear tail tucked cozily at rear
        const tailGrp = new THREE.Group();
        tailGrp.position.set(0, 0.32, -0.71);
        const tailShape = new THREE.Shape();
        tailShape.moveTo(-0.15, 0.00);
        tailShape.quadraticCurveTo(-0.21, 0.14, -0.15, 0.29);
        tailShape.lineTo(0.00, 0.13);
        tailShape.lineTo(0.15, 0.29);
        tailShape.quadraticCurveTo(0.21, 0.14, 0.15, 0.00);
        tailShape.closePath();
        const tailMesh = makeExtrudedShape(tailShape, {
            depth: 0.09,
            bevelThickness: 0.022,
            bevelSize: 0.016,
            bevelSegments: 2,
            color: '#be94f0',
            outline: 0.040,
        });
        tailMesh.rotation.x = -0.62;
        tailGrp.add(tailMesh);
        body.add(tailGrp);

        // 4 adorable chubby stubby lilac bear paws: [FL, FR, BL, BR]
        const hipY = 0.19;
        const legFL = makeQuadLegMesh('#be94f0', { hipY, radiusTop: 0.15, radiusBot: 0.13, outline: 0.040 });
        legFL.position.set(-0.37, hipY,  0.34);
        const legFR = makeQuadLegMesh('#be94f0', { hipY, radiusTop: 0.15, radiusBot: 0.13, outline: 0.040 });
        legFR.position.set( 0.37, hipY,  0.34);
        const legBL = makeQuadLegMesh('#be94f0', { hipY, radiusTop: 0.15, radiusBot: 0.13, outline: 0.040 });
        legBL.position.set(-0.37, hipY, -0.36);
        const legBR = makeQuadLegMesh('#be94f0', { hipY, radiusTop: 0.15, radiusBot: 0.13, outline: 0.040 });
        legBR.position.set( 0.37, hipY, -0.36);
        const feet = [legFL, legFR, legBL, legBR];
        root.add(...feet);

        return { root, body, eyes: [eyeL, eyeR], feet, tail: tailGrp, isQuadruped: true };
    },

    // BIPED: Upright fierce hedgehog with acorn cap hat, brown arms/feet, and huge lush spiky green chestnut-burr shell!
    chestnut: () => {
        const root = new THREE.Group();
        const body = new THREE.Group();
        root.add(body);

        // Plump, cozy, full-bodied upright hedgehog silhouette (v7 slightly taller & rounder!)
        const profilePts = [
            [0.00, 0.08, 0.00, 0.00, 0.00],
            [0.08, 0.10, 0.40, 0.38, 0.02],
            [0.20, 0.23, 0.57, 0.54, 0.04],
            [0.36, 0.46, 0.62, 0.59, 0.05],
            [0.56, 0.75, 0.60, 0.57, 0.05],
            [0.74, 1.00, 0.55, 0.53, 0.03],
            [0.90, 1.19, 0.38, 0.37, 0.00],
            [0.97, 1.22, 0.17, 0.17, 0.00],
            [1.00, 1.24, 0.00, 0.00, 0.00],
        ];

        const bodyMat = makePaintedToonMaterial(1024, 512, (ctx, W, H) => {
            ctx.fillStyle = '#a46a3a';
            ctx.fillRect(0, 0, W, H);

            const rand = mulberry32(606);
            ctx.strokeStyle = 'rgba(72, 40, 18, 0.16)';
            ctx.lineWidth = 3.5;
            for (let i = 0; i < 180; i++) {
                const x = rand() * W;
                const y = rand() * H;
                ctx.beginPath();
                ctx.moveTo(x, y);
                ctx.lineTo(x + (rand() - 0.5) * 10, y + 14 + rand() * 12);
                ctx.stroke();
            }

            const cx = W * 0.5;
            ctx.save();
            ctx.fillStyle = '#fbf0d8';
            ctx.beginPath();
            ctx.moveTo(cx, H * 0.25);
            ctx.bezierCurveTo(cx + W * 0.048, H * 0.14, cx + W * 0.185, H * 0.16, cx + W * 0.212, H * 0.34);
            ctx.bezierCurveTo(cx + W * 0.245, H * 0.45, cx + W * 0.225, H * 0.54, cx + W * 0.18, H * 0.58);
            ctx.bezierCurveTo(cx + W * 0.215, H * 0.69, cx + W * 0.195, H * 0.90, cx, H * 0.94);
            ctx.bezierCurveTo(cx - W * 0.195, H * 0.90, cx - W * 0.215, H * 0.69, cx - W * 0.18, H * 0.58);
            ctx.bezierCurveTo(cx - W * 0.225, H * 0.54, cx - W * 0.245, H * 0.45, cx - W * 0.212, H * 0.34);
            ctx.bezierCurveTo(cx - W * 0.185, H * 0.16, cx - W * 0.048, H * 0.14, cx, H * 0.25);
            ctx.closePath();
            ctx.fill();

            ctx.save();
            ctx.clip();
            drawOval(ctx, cx, H * 0.95, W * 0.23, H * 0.14, 'rgba(224, 184, 132, 0.45)');
            ctx.restore();

            drawOval(ctx, cx - W * 0.138, H * 0.47, W * 0.032, H * 0.040, '#ee9f80');
            drawOval(ctx, cx + W * 0.138, H * 0.47, W * 0.032, H * 0.040, '#ee9f80');

            ctx.strokeStyle = '#2a1f36';
            ctx.lineWidth = 7.5;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            const my = H * 0.468;
            ctx.beginPath();
            ctx.moveTo(cx - W * 0.054, my - H * 0.008);
            ctx.quadraticCurveTo(cx - W * 0.027, my + H * 0.034, cx, my + H * 0.004);
            ctx.quadraticCurveTo(cx + W * 0.027, my + H * 0.034, cx + W * 0.058, my - H * 0.012);
            ctx.stroke();

            // Cute tiny fang peeking out of confident smirk
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.moveTo(cx + W * 0.026, my + H * 0.012);
            ctx.lineTo(cx + W * 0.050, my + H * 0.002);
            ctx.lineTo(cx + W * 0.040, my + H * 0.044);
            ctx.closePath();
            ctx.fill();
            ctx.lineWidth = 4.0;
            ctx.stroke();

            ctx.restore();
        }, {
            grainOpts: { seed: 607, strokeAlpha: 0.042, lightAlpha: 0.044, strokeCount: 800, speckleCount: 1900 },
        });

        const sculpted = createSculptedBody({
            profilePts,
            deform: (phi, t, p) => {
                const snoutEnv = Math.exp(-Math.pow(phi / 0.46, 2)) * Math.exp(-Math.pow((t - 0.57) / 0.16, 2));
                p.z += 0.088 * snoutEnv;
            },
            material: bodyMat,
            outlineThickness: 0.046,
        });
        body.add(sculpted.mesh);

        // Bright expressive determined hedgehog eyes (cleaner brows, bigger catchlights!)
        const makeDeterminedEyeDrawer = (side) => (ctx, w, h) => {
            const cx = w * 0.5, cy = h * 0.55;
            ctx.save();
            drawOval(ctx, cx, cy, w * 0.37, h * 0.40, '#231922');
            drawOval(ctx, cx - w * 0.11, cy - h * 0.10, w * 0.14, h * 0.15, '#ffffff');
            drawOval(ctx, cx + w * 0.12, cy + h * 0.13, w * 0.065, h * 0.068, '#ffffff');
            ctx.strokeStyle = '#231922';
            ctx.lineWidth = 14;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(cx - side * w * 0.34, cy - h * 0.26);
            ctx.lineTo(cx + side * w * 0.34, cy - h * 0.44);
            ctx.stroke();
            ctx.restore();
        };
        const eyeL = createCurvedEye({
            body: sculpted,
            phi: -0.37,
            v: 0.635,
            rx: 0.148,
            ry: 0.158,
            lift: 0.016,
            drawFn: makeDeterminedEyeDrawer(-1),
        });
        const eyeR = createCurvedEye({
            body: sculpted,
            phi: 0.37,
            v: 0.635,
            rx: 0.148,
            ry: 0.158,
            lift: 0.016,
            drawFn: makeDeterminedEyeDrawer(1),
        });
        body.add(eyeL, eyeR);

        // Protruding glossy button nose
        const noseSurf = sculpted.surfaceAt(0, 0.565);
        const noseGeo = new THREE.SphereGeometry(0.066, 12, 10);
        noseGeo.scale(1.25, 0.85, 0.95);
        const nose = new THREE.Mesh(noseGeo, makeToonMaterial('#2a1f36', { grain: false }));
        nose.material.isEye = true;
        nose.position.copy(noseSurf.pos).addScaledVector(noseSurf.normal, 0.025);
        body.add(nose);

        // Round hedgehog ears
        const makeHedgeEar = (side) => {
            const g = new THREE.Group();
            g.position.set(side * 0.47, 1.01, 0.14);
            g.rotation.z = -side * 0.30;
            g.rotation.y = side * 0.18;

            const outerGeo = new THREE.SphereGeometry(0.18, 16, 12);
            outerGeo.scale(1.0, 1.05, 0.55);
            const outer = new THREE.Mesh(outerGeo, makeToonMaterial('#bc8754'));
            outer.castShadow = true;
            addOutline(outer, 0.038);

            const innerGeo = new THREE.SphereGeometry(0.112, 12, 10);
            innerGeo.scale(1.0, 1.05, 0.42);
            const inner = new THREE.Mesh(innerGeo, makeToonMaterial('#f8e8cc'));
            inner.position.set(0, -0.01, 0.072);

            g.add(outer, inner);
            return g;
        };
        body.add(makeHedgeEar(-1), makeHedgeEar(1));

        // Fuller glossy Chestnut-Acorn Crown Hat!
        const hatGrp = new THREE.Group();
        hatGrp.position.set(0, 1.19, 0.03);
        hatGrp.rotation.x = -0.06;

        const rimGeo = new THREE.TorusGeometry(0.39, 0.08, 12, 28);
        rimGeo.rotateX(Math.PI / 2);
        const rim = new THREE.Mesh(rimGeo, makeToonMaterial('#e2be8c'));
        rim.castShadow = true;
        addOutline(rim, 0.040);
        hatGrp.add(rim);

        const domeProfile = [
            [0.00, 0.00, 0.00, 0.00, 0.00],
            [0.10, 0.02, 0.40, 0.39, 0.00],
            [0.42, 0.18, 0.38, 0.37, 0.00],
            [0.76, 0.33, 0.24, 0.23, 0.00],
            [0.95, 0.40, 0.09, 0.09, 0.00],
            [1.00, 0.43, 0.00, 0.00, 0.00],
        ];
        const domeMat = makePaintedToonMaterial(512, 256, (ctx, W, H) => {
            ctx.fillStyle = '#734624';
            ctx.fillRect(0, 0, W, H);
            drawCrayonHighlight(ctx, W * 0.44, H * 0.42, W * 0.038, H * 0.13, -0.35, 0.78);
            drawCrayonHighlight(ctx, W * 0.56, H * 0.36, W * 0.026, H * 0.07, 0.2, 0.58);
        }, {
            grainOpts: { seed: 608, strokeAlpha: 0.04, lightAlpha: 0.04, strokeCount: 320, speckleCount: 800 },
        });
        const dome = createSculptedBody({
            profilePts: domeProfile,
            segU: 32,
            segV: 16,
            material: domeMat,
            outlineThickness: 0.040,
        });
        hatGrp.add(dome.mesh);

        const capStem = makeTaperedStem([
            new THREE.Vector3(0, 0.37, 0),
            new THREE.Vector3(0.01, 0.47, -0.01),
            new THREE.Vector3(0.03, 0.56, -0.02),
        ], {
            rStart: 0.064,
            rEnd: 0.042,
            color: '#734624',
            outline: 0.036,
        });
        hatGrp.add(capStem);
        body.add(hatGrp);

        // PLUSH ROUNDED 3D CHESTNUT-BURR CLOAK (fuller depth, softer velvet moss-green, cleaner silhouette!)
        const burrGrp = new THREE.Group();
        body.add(burrGrp);

        const burrMat = makePaintedToonMaterial(512, 512, (ctx, W, H) => {
            ctx.fillStyle = '#72903f';
            ctx.fillRect(0, 0, W, H);
            const rand = mulberry32(609);
            for (let i = 0; i < 650; i++) {
                const x = rand() * W;
                const y = rand() * H;
                const ang = -0.6 + (rand() - 0.5) * 0.7;
                ctx.strokeStyle = rand() > 0.48 ? 'rgba(52, 74, 20, 0.24)' : 'rgba(166, 198, 94, 0.24)';
                ctx.lineWidth = 2.6 + rand() * 2.8;
                ctx.beginPath();
                ctx.moveTo(x, y);
                ctx.lineTo(x + Math.cos(ang) * 28, y + Math.sin(ang) * 28);
                ctx.stroke();
            }
        }, {
            grainOpts: { seed: 610, strokeAlpha: 0.045, lightAlpha: 0.045, strokeCount: 450, speckleCount: 1200 },
        });

        const shellGeo = new THREE.SphereGeometry(1, 30, 22);
        const sPos = shellGeo.attributes.position;
        for (let i = 0; i < sPos.count; i++) {
            const ux = sPos.getX(i);
            const uy = sPos.getY(i);
            const uz = sPos.getZ(i);
            const rx = 0.77;
            const ry = 0.74;
            const rz = uz > 0 ? 0.30 : 0.65;
            sPos.setXYZ(i, ux * rx, 0.72 + uy * ry, -0.07 + uz * rz);
        }
        shellGeo.computeVertexNormals();
        const shellMesh = new THREE.Mesh(shellGeo, burrMat);
        shellMesh.castShadow = true;
        shellMesh.receiveShadow = true;
        addOutline(shellMesh, 0.044);
        burrGrp.add(shellMesh);

        const upVec = new THREE.Vector3(0, 1, 0);
        const greenSpikeMat = makeToonMaterial('#6c873b');
        const greenSpikeGeo = new THREE.ConeGeometry(0.15, 0.22, 5);
        greenSpikeGeo.translate(0, 0.05, 0);

        const brownThornMat = makeToonMaterial('#73421c');
        const brownThornGeo = new THREE.ConeGeometry(0.084, 0.23, 5);
        brownThornGeo.translate(0, 0.085, 0);

        const spineRand = mulberry32(612);
        const greenLayers = [
            { count: 26, radScale: 0.99, spikeScale: 1.02, ringMode: 'halo' },
            { count: 18, radScale: 0.97, spikeScale: 0.96, ringMode: 'mid' },
            { count: 14, radScale: 0.96, spikeScale: 0.92, ringMode: 'rear' },
        ];

        for (const layer of greenLayers) {
            for (let i = 0; i < layer.count; i++) {
                const ang = (i / layer.count) * Math.PI * 2 + (layer.ringMode === 'mid' ? 0.18 : 0);
                const ux = Math.cos(ang);
                const uy = Math.sin(ang);
                if (layer.ringMode === 'halo' && uy < -0.84) continue;

                let dx, dy, dz;
                if (layer.ringMode === 'halo') {
                    dx = ux * 0.99;
                    dy = uy * 0.96;
                    dz = -0.08 + (spineRand() - 0.5) * 0.06;
                } else if (layer.ringMode === 'mid') {
                    dx = ux * 0.78;
                    dy = uy * 0.78;
                    dz = -0.62;
                } else {
                    dx = ux * 0.48;
                    dy = uy * 0.50;
                    dz = -0.88;
                }

                const dir = new THREE.Vector3(dx, dy, dz).normalize();
                const bx = dir.x * 0.73 * layer.radScale;
                const by = 0.72 + dir.y * 0.71 * layer.radScale;
                const bz = -0.07 + dir.z * 0.61 * layer.radScale;

                const sp = new THREE.Mesh(greenSpikeGeo, greenSpikeMat);
                sp.position.set(bx, by, bz);
                sp.quaternion.setFromUnitVectors(upVec, dir);
                const s = layer.spikeScale * (0.94 + spineRand() * 0.14);
                sp.scale.set(s, s, s);
                sp.castShadow = true;
                addOutline(sp, 0.036, '#2a1f36', { smooth: true });
                burrGrp.add(sp);
            }
        }

        const brownCoords = [
            [-0.92,  0.28, -0.22], [ 0.92,  0.28, -0.22],
            [-0.94, -0.10, -0.20], [ 0.94, -0.10, -0.20],
            [-0.86, -0.46, -0.24], [ 0.86, -0.46, -0.24],
            [-0.64,  0.64, -0.36], [ 0.64,  0.64, -0.36],
            [-0.64,  0.22, -0.74], [ 0.64,  0.22, -0.74],
            [-0.66, -0.22, -0.72], [ 0.66, -0.22, -0.72],
            [-0.46, -0.58, -0.68], [ 0.46, -0.58, -0.68],
            [-0.38,  0.54, -0.75], [ 0.38,  0.54, -0.75],
            [ 0.00,  0.70, -0.70],
            [ 0.00,  0.32, -0.94],
            [-0.28,  0.04, -0.95], [ 0.28,  0.04, -0.95],
            [ 0.00, -0.28, -0.95],
            [-0.32, -0.48, -0.82], [ 0.32, -0.48, -0.82],
            [ 0.00, -0.66, -0.74],
        ];
        for (const [dx, dy, dz] of brownCoords) {
            const dir = new THREE.Vector3(dx, dy, dz).normalize();
            const bx = dir.x * 0.75;
            const by = 0.72 + dir.y * 0.72;
            const bz = -0.07 + dir.z * 0.64;
            const thorn = new THREE.Mesh(brownThornGeo, brownThornMat);
            thorn.position.set(bx, by, bz);
            thorn.quaternion.setFromUnitVectors(upVec, dir);
            thorn.castShadow = true;
            addOutline(thorn, 0.036, '#2a1f36', { smooth: true });
            burrGrp.add(thorn);
        }

        // Two short chunky brown hedgehog arms curving gently onto the cream belly
        const makeArm = (side) => {
            const armGrp = new THREE.Group();
            armGrp.position.set(side * 0.48, 0.44, 0.36);

            const armGeo = new THREE.CapsuleGeometry(0.115, 0.16, 6, 12);
            const armMesh = new THREE.Mesh(armGeo, makeToonMaterial('#9c6334'));
            armMesh.rotation.z = side * 0.55;
            armMesh.rotation.x = 0.52;
            armMesh.castShadow = true;
            addOutline(armMesh, 0.036);
            armGrp.add(armMesh);

            const paw = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 10), makeToonMaterial('#dab584'));
            paw.position.set(-side * 0.08, -0.10, 0.11);
            addOutline(paw, 0.030);
            armGrp.add(paw);

            return armGrp;
        };
        const armL = makeArm(-1);
        const armR = makeArm(1);
        body.add(armL, armR);

        const handSocket = new THREE.Object3D();
        handSocket.position.set(-0.08, -0.10, 0.15);
        armR.add(handSocket);

        // Two chunky tan/beige hedgehog feet (biped!)
        const footMat = makePaintedToonMaterial(256, 256, (ctx, W, H) => {
            ctx.fillStyle = '#d8b382';
            ctx.fillRect(0, 0, W, H);
            ctx.strokeStyle = '#3c2720';
            ctx.lineWidth = 10;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(W * 0.42, H * 0.48); ctx.lineTo(W * 0.42, H * 0.65);
            ctx.moveTo(W * 0.58, H * 0.48); ctx.lineTo(W * 0.58, H * 0.65);
            ctx.stroke();
        }, { grainOpts: { seed: 615, strokeCount: 150, speckleCount: 400 } });

        const makeHedgeFoot = (side) => {
            const f = makeStubbyFootMesh('#ffffff', {
                rx: 0.15,
                ry: 0.092,
                rz: 0.19,
                outline: 0.038,
                matOpts: { map: footMat.map },
            });
            f.position.set(side * 0.26, 0.08, 0.14);
            f.rotation.y = side * 0.18;
            return f;
        };
        const feet = [makeHedgeFoot(-1), makeHedgeFoot(1)];
        root.add(...feet);

        return { root, body, eyes: [eyeL, eyeR], feet, handSocket, isQuadruped: false };
    },
};
