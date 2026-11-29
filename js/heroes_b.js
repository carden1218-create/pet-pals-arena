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

        // Clearly horizontal elongated quadruped acorn body (rz = 0.90 vs rx = 0.62, lifted belly for 4-leg stance!)
        const profilePts = [
            [0.00, 0.19, 0.00, 0.00, -0.02],
            [0.08, 0.21, 0.37, 0.58, -0.02],
            [0.20, 0.31, 0.57, 0.84, -0.02],
            [0.36, 0.49, 0.62, 0.90, -0.01],
            [0.56, 0.70, 0.57, 0.81,  0.00],
            [0.78, 0.91, 0.49, 0.67,  0.04],
            [0.92, 1.03, 0.43, 0.56,  0.06],
            [1.00, 1.07, 0.00, 0.00,  0.06],
        ];

        const bodyMat = makePaintedToonMaterial(1024, 512, (ctx, W, H) => {
            // Warm caramel-chestnut brown
            ctx.fillStyle = '#a87143';
            ctx.fillRect(0, 0, W, H);

            // Soft warm darker-brown dorsal saddle patch & acorn-shell speckles on the back!
            const backSaddle = ctx.createRadialGradient(W * 0.0, H * 0.46, 20, W * 0.0, H * 0.46, W * 0.22);
            backSaddle.addColorStop(0, 'rgba(116, 68, 30, 0.32)');
            backSaddle.addColorStop(1, 'rgba(116, 68, 30, 0)');
            ctx.fillStyle = backSaddle;
            ctx.fillRect(0, H * 0.15, W * 0.26, H * 0.65);

            const backSaddle2 = ctx.createRadialGradient(W * 1.0, H * 0.46, 20, W * 1.0, H * 0.46, W * 0.22);
            backSaddle2.addColorStop(0, 'rgba(116, 68, 30, 0.32)');
            backSaddle2.addColorStop(1, 'rgba(116, 68, 30, 0)');
            ctx.fillStyle = backSaddle2;
            ctx.fillRect(W * 0.74, H * 0.15, W * 0.26, H * 0.65);

            // Subtle cream-tan acorn freckles / fur-tuft ticks on the back & haunches
            const rand = mulberry32(411);
            for (let i = 0; i < 42; i++) {
                const leftHalf = rand() > 0.5;
                const u = leftHalf ? rand() * 0.28 : 0.72 + rand() * 0.28;
                const y = (0.24 + rand() * 0.54) * H;
                const isLight = rand() > 0.45;
                drawOval(ctx, u * W, y, 5 + rand() * 7, 8 + rand() * 9,
                    isLight ? 'rgba(232, 198, 152, 0.35)' : 'rgba(92, 52, 22, 0.30)');
            }

            // Bold hand-colored crayon hatching across the back & flanks
            drawBackCrayonHatch(ctx, W, H, {
                seed: 409,
                darkColor: 'rgba(84, 46, 18, 0.22)',
                lightColor: 'rgba(248, 224, 185, 0.22)',
                count: 420,
            });

            // Subtle deeper brown rim along bottom belly
            const grad = ctx.createLinearGradient(0, H * 0.72, 0, H);
            grad.addColorStop(0, 'rgba(105, 60, 26, 0)');
            grad.addColorStop(1, 'rgba(105, 60, 26, 0.38)');
            ctx.fillStyle = grad;
            ctx.fillRect(0, H * 0.72, W, H * 0.28);

            // Wavy cream face patch centered nicely with brown margin above and below
            drawWavyFacePatch(ctx, W, H, {
                fill: '#f6ead0',
                shadowFill: '#e4d4b2',
                topY: 0.43,
                eyeArcY: 0.33,
                bottomY: 0.76,
                halfW: 0.168,
                eyeUOff: 0.072,
                eyeR: 0.055,
                blushColor: '#d99b94',
                blushY: 0.515,
                blushUOff: 0.124,
                blushRx: 0.027,
                blushRy: 0.048,
            });
        }, {
            grainOpts: { seed: 404, strokeAlpha: 0.068, lightAlpha: 0.06, strokeCount: 1100, speckleCount: 3000 },
        });

        const sculpted = createSculptedBody({
            profilePts,
            deform: (phi, t, p) => {
                const hip = 1 + 0.05 * Math.pow(Math.sin(phi), 2) * Math.sin(Math.pow(1 - t, 1.35) * Math.PI);
                p.x *= hip;
            },
            material: bodyMat,
            outlineThickness: 0.050,
        });
        body.add(sculpted.mesh);

        // Separate 3D sculpted ribbed darker-brown acorn CAP fitting the elongated quadruped crown!
        const capProfilePts = [
            [0.00, 0.90, 0.00, 0.00, 0.04],
            [0.08, 0.91, 0.52, 0.70, 0.04],
            [0.20, 0.96, 0.56, 0.75, 0.04],
            [0.44, 1.09, 0.52, 0.69, 0.05],
            [0.70, 1.24, 0.39, 0.50, 0.06],
            [0.88, 1.33, 0.20, 0.25, 0.06],
            [1.00, 1.36, 0.00, 0.00, 0.06],
        ];
        const capMat = makePaintedToonMaterial(1024, 512, (ctx, W, H) => {
            ctx.fillStyle = '#8e5d32';
            ctx.fillRect(0, 0, W, H);

            // Soft pale highlight arc along upper half of cap
            const hi = ctx.createLinearGradient(0, H * 0.16, 0, H * 0.55);
            hi.addColorStop(0, 'rgba(255, 240, 212, 0.25)');
            hi.addColorStop(1, 'rgba(255, 240, 212, 0)');
            ctx.fillStyle = hi;
            ctx.fillRect(0, H * 0.16, W, H * 0.39);

            // 8 vertical radial segment lines around the acorn cap
            ctx.strokeStyle = 'rgba(72, 38, 16, 0.78)';
            ctx.lineWidth = 8.0;
            for (let i = 0; i < 8; i++) {
                const x = (i + 0.5) * (W / 8);
                ctx.beginPath();
                ctx.moveTo(x, H * 0.04);
                ctx.lineTo(x, H * 0.85);
                ctx.stroke();
            }

            // Crisp dark ink brim band along the very bottom rim of the cap
            ctx.fillStyle = '#2a1f36';
            ctx.fillRect(0, H * 0.84, W, H * 0.16);
        }, {
            grainOpts: { seed: 405, strokeAlpha: 0.065, lightAlpha: 0.055, strokeCount: 900, speckleCount: 2500 },
        });
        const cap = createSculptedBody({
            profilePts: capProfilePts,
            deform: (phi, t, p) => {
                // Subtle 3D fluted acorn-cap ribs so side & back silhouettes show real segmented ridges!
                const ribEnv = Math.sin(t * Math.PI);
                const rib = 1 + 0.024 * Math.cos(phi * 8) * ribEnv;
                p.x *= rib;
                p.z *= rib;
            },
            segU: 48,
            segV: 22,
            material: capMat,
            outlineThickness: 0.048,
        });
        body.add(cap.mesh);

        // Woody twig nub + two plump green leaves + tiny rear sprout leaf on top of cap!
        const leafGrp = new THREE.Group();
        leafGrp.position.set(0, 1.32, 0.06);

        const twig = makeTaperedStem([
            new THREE.Vector3(0, -0.02, 0),
            new THREE.Vector3(-0.01, 0.07, -0.02),
            new THREE.Vector3(-0.02, 0.13, -0.04),
        ], { rStart: 0.065, rEnd: 0.042, color: '#6b4220', outline: 0.032 });
        leafGrp.add(twig);

        const leafTall = makePlumpLeaf({ width: 0.21, length: 0.36, thickness: 0.13, color: '#6ba353', outline: 0.040 });
        leafTall.position.set(-0.02, 0.02, 0.01);
        leafTall.rotation.z = -0.10;
        const leafSide = makePlumpLeaf({ width: 0.185, length: 0.29, thickness: 0.115, color: '#7db55e', outline: 0.038 });
        leafSide.position.set(0.05, 0.01, 0.02);
        leafSide.rotation.z = -0.88;
        leafSide.rotation.x = 0.14;
        const leafBack = makePlumpLeaf({ width: 0.14, length: 0.22, thickness: 0.09, color: '#5c9145', outline: 0.034 });
        leafBack.position.set(-0.04, 0.01, -0.04);
        leafBack.rotation.x = -0.78;
        leafBack.rotation.z = 0.35;
        leafGrp.add(leafTall, leafSide, leafBack);
        body.add(leafGrp);

        // Cute plump upturned brown acorn/chipmunk stubby tail on the rear haunch!
        const tailGrp = new THREE.Group();
        tailGrp.position.set(0, 0.42, -0.86);

        const tailBase = makeTaperedStem([
            new THREE.Vector3(0, 0.00,  0.04),
            new THREE.Vector3(0, 0.06, -0.10),
            new THREE.Vector3(0, 0.19, -0.17),
            new THREE.Vector3(0, 0.31, -0.11),
        ], {
            rStart: 0.11,
            rEnd: 0.12,
            color: '#8e5d32',
            outline: 0.042,
        });
        const tailTip = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 10), makeToonMaterial('#d9b686'));
        tailTip.position.set(0, 0.32, -0.11);
        tailTip.castShadow = true;
        addOutline(tailTip, 0.038);
        tailGrp.add(tailBase, tailTip);
        body.add(tailGrp);

        // Dark forest-green / charcoal ringed eyes
        const drawCocoEye = (ctx, w, h) => {
            const cx = w * 0.5, cy = h * 0.5;
            drawOval(ctx, cx, cy, w * 0.44, h * 0.45, '#374e41');
            drawOval(ctx, cx, cy, w * 0.19, h * 0.20, '#74966e');
            drawOval(ctx, cx - w * 0.04, cy - h * 0.04, w * 0.07, h * 0.07, '#dde8d2');
        };
        const eyeL = createCurvedEye({
            body: sculpted,
            phi: -0.42,
            v: 0.575,
            rx: 0.136,
            ry: 0.146,
            lift: 0.016,
            drawFn: drawCocoEye,
        });
        const eyeR = createCurvedEye({
            body: sculpted,
            phi: 0.42,
            v: 0.575,
            rx: 0.136,
            ry: 0.146,
            lift: 0.016,
            drawFn: drawCocoEye,
        });
        body.add(eyeL, eyeR);

        // 4 clearly separated chunky brown quadruped legs: [FL, FR, BL, BR]
        const hipY = 0.28;
        const legFL = makeQuadLegMesh('#a87143', { hipY, radiusTop: 0.14, radiusBot: 0.12, outline: 0.042 });
        legFL.position.set(-0.34, hipY,  0.46);
        const legFR = makeQuadLegMesh('#a87143', { hipY, radiusTop: 0.14, radiusBot: 0.12, outline: 0.042 });
        legFR.position.set( 0.34, hipY,  0.46);
        const legBL = makeQuadLegMesh('#a87143', { hipY, radiusTop: 0.14, radiusBot: 0.12, outline: 0.042 });
        legBL.position.set(-0.34, hipY, -0.49);
        const legBR = makeQuadLegMesh('#a87143', { hipY, radiusTop: 0.14, radiusBot: 0.12, outline: 0.042 });
        legBR.position.set( 0.34, hipY, -0.49);
        const feet = [legFL, legFR, legBL, legBR];
        root.add(...feet);

        return { root, body, eyes: [eyeL, eyeR], feet, tail: tailGrp, isQuadruped: true };
    },

    // QUADRUPED: Horizontal lilac sprout bear-cub with 4 visible chunky legs, notched M-tail & purple back spots
    taro: () => {
        const root = new THREE.Group();
        const body = new THREE.Group();
        root.add(body);

        // Clearly horizontal elongated quadruped lilac bear-cub body (rz = 0.91 vs rx = 0.63)
        const profilePts = [
            [0.00, 0.19, 0.00, 0.00, -0.02],
            [0.07, 0.21, 0.38, 0.58, -0.02],
            [0.18, 0.30, 0.58, 0.85, -0.02],
            [0.36, 0.49, 0.63, 0.91, -0.01],
            [0.58, 0.72, 0.58, 0.82,  0.01],
            [0.78, 0.95, 0.49, 0.66,  0.05],
            [0.92, 1.12, 0.31, 0.39,  0.09],
            [0.98, 1.18, 0.14, 0.17,  0.10],
            [1.00, 1.20, 0.00, 0.00,  0.10],
        ];

        const bodyMat = makePaintedToonMaterial(1024, 512, (ctx, W, H) => {
            // Soft pastel lilac-purple
            ctx.fillStyle = '#b184e0';
            ctx.fillRect(0, 0, W, H);

            // Subtle darker lavender dorsal saddle gradient across upper-mid back
            const backGrad = ctx.createRadialGradient(W * 0.0, H * 0.45, 25, W * 0.0, H * 0.45, W * 0.24);
            backGrad.addColorStop(0, 'rgba(132, 86, 186, 0.34)');
            backGrad.addColorStop(1, 'rgba(132, 86, 186, 0)');
            ctx.fillStyle = backGrad;
            ctx.fillRect(0, H * 0.14, W * 0.26, H * 0.68);

            const backGrad2 = ctx.createRadialGradient(W * 1.0, H * 0.45, 25, W * 1.0, H * 0.45, W * 0.24);
            backGrad2.addColorStop(0, 'rgba(132, 86, 186, 0.34)');
            backGrad2.addColorStop(1, 'rgba(132, 86, 186, 0)');
            ctx.fillStyle = backGrad2;
            ctx.fillRect(W * 0.74, H * 0.14, W * 0.26, H * 0.68);

            // Bold hand-colored crayon hatching across the back & flanks
            drawBackCrayonHatch(ctx, W, H, {
                seed: 509,
                darkColor: 'rgba(104, 62, 158, 0.22)',
                lightColor: 'rgba(244, 232, 255, 0.26)',
                count: 420,
            });

            // Gentle deeper lavender rim shadow near bottom belly
            const grad = ctx.createLinearGradient(0, H * 0.72, 0, H);
            grad.addColorStop(0, 'rgba(122, 76, 178, 0)');
            grad.addColorStop(1, 'rgba(122, 76, 178, 0.38)');
            ctx.fillStyle = grad;
            ctx.fillRect(0, H * 0.72, W, H * 0.28);

            // Cute soft white crayon highlight smudges on upper-left front & back
            drawCrayonHighlight(ctx, W * 0.40, H * 0.19, W * 0.032, H * 0.042, -0.5, 0.65);
            drawCrayonHighlight(ctx, W * 0.90, H * 0.19, W * 0.034, H * 0.044, -0.5, 0.58);

            // Wide cream smile face patch positioned nicely so lilac belly sits below it
            drawWavyFacePatch(ctx, W, H, {
                fill: '#f7edd5',
                shadowFill: '#e7dac0',
                topY: 0.43,
                eyeArcY: 0.33,
                bottomY: 0.71,
                halfW: 0.168,
                eyeUOff: 0.072,
                eyeR: 0.054,
                blushColor: '#da96c4',
                blushY: 0.515,
                blushUOff: 0.130,
                blushRx: 0.027,
                blushRy: 0.048,
            });

            // Organic purple taro-spot clusters on both flanks & lower haunches (no symmetric center-back eye-like pair!)
            const drawSpotCluster = (uCenter, dir) => {
                const spots = [
                    { du: -0.026 * dir, v: 0.47, rx: 0.022, ry: 0.044 },
                    { du:  0.028 * dir, v: 0.59, rx: 0.025, ry: 0.050 },
                    { du: -0.022 * dir, v: 0.70, rx: 0.022, ry: 0.044 },
                    { du: -0.082 * dir, v: 0.56, rx: 0.020, ry: 0.040 },
                ];
                for (const s of spots) {
                    drawOval(ctx, W * (uCenter + s.du), H * s.v, W * s.rx, H * s.ry, '#845cb2', '#684494', 5.0);
                }
            };
            drawSpotCluster(0.21, 1);
            drawSpotCluster(0.79, -1);
            // Organic staggered back spots (asymmetric trio on left/lower-right back, never face-like)
            drawOval(ctx, W * 0.93, H * 0.34, W * 0.018, H * 0.035, '#845cb2', '#684494', 4.5);
            drawOval(ctx, W * 0.06, H * 0.49, W * 0.021, H * 0.040, '#845cb2', '#684494', 4.5);
            drawOval(ctx, W * 0.91, H * 0.57, W * 0.016, H * 0.032, '#845cb2', '#684494', 4.5);
        }, {
            grainOpts: { seed: 505, strokeAlpha: 0.065, lightAlpha: 0.06, strokeCount: 1100, speckleCount: 3000 },
        });

        const sculpted = createSculptedBody({
            profilePts,
            deform: (phi, t, p) => {
                const cheek = 1 + 0.044 * Math.pow(Math.sin(phi), 2) * Math.sin(Math.pow(1 - t, 1.3) * Math.PI);
                p.x *= cheek;
                // Gentle quadruped back arch dipping slightly behind shoulders
                if (Math.cos(phi) < 0 && t > 0.50 && t < 0.85) {
                    p.y -= 0.032 * Math.max(0, -Math.cos(phi)) * Math.sin(((t - 0.50) / 0.35) * Math.PI);
                }
            },
            material: bodyMat,
            outlineThickness: 0.050,
        });
        body.add(sculpted.mesh);

        // Chunky round lilac bear ears positioned forward over the quadruped head
        const makeBearEar = (side) => {
            const earGrp = new THREE.Group();
            earGrp.position.set(side * 0.44, 1.07, 0.22);
            earGrp.rotation.z = -side * 0.36;

            const outerGeo = new THREE.SphereGeometry(0.23, 18, 14);
            outerGeo.scale(1.0, 1.0, 0.64);
            const outer = new THREE.Mesh(outerGeo, makeToonMaterial('#b184e0'));
            outer.castShadow = true;
            addOutline(outer, 0.046);

            const innerGeo = new THREE.SphereGeometry(0.145, 14, 10);
            innerGeo.scale(1.0, 1.0, 0.45);
            const inner = new THREE.Mesh(innerGeo, makeToonMaterial('#f4e7cd'));
            inner.position.set(0, -0.01, 0.102);

            earGrp.add(outer, inner);
            return earGrp;
        };
        body.add(makeBearEar(-1), makeBearEar(1));

        // Green draped star-shaped calyx sitting cleanly atop the lilac head dome + upright stem + 2 wide sprout leaves
        const sproutGrp = new THREE.Group();
        sproutGrp.position.set(0, 1.21, 0.12);

        for (let i = 0; i < 5; i++) {
            const ang = (i / 5) * Math.PI * 2 + 0.32;
            const lobe = makePlumpLeaf({ width: 0.165, length: 0.28, thickness: 0.068, color: '#79c25b', outline: 0.034 });
            lobe.rotation.order = 'YXZ';
            lobe.rotation.y = ang;
            lobe.rotation.x = Math.PI * 0.54;
            lobe.position.set(0, 0.015, 0);
            sproutGrp.add(lobe);
        }

        const stem = makeTaperedStem([
            new THREE.Vector3(0, -0.02, 0),
            new THREE.Vector3(0.015, 0.13, 0),
            new THREE.Vector3(0.00, 0.27, 0),
        ], {
            rStart: 0.056,
            rEnd: 0.048,
            color: '#72ba56',
            outline: 0.036,
        });
        sproutGrp.add(stem);

        const leafL = makePlumpLeaf({ width: 0.24, length: 0.38, thickness: 0.10, color: '#94d669', outline: 0.038 });
        leafL.position.set(-0.01, 0.24, 0);
        leafL.rotation.z = 1.24;
        leafL.rotation.x = 0.08;
        const leafR = makePlumpLeaf({ width: 0.24, length: 0.38, thickness: 0.10, color: '#94d669', outline: 0.038 });
        leafR.position.set(0.01, 0.24, 0);
        leafR.rotation.z = -1.24;
        leafR.rotation.x = 0.08;
        sproutGrp.add(leafL, leafR);
        body.add(sproutGrp);

        // Dark slate-indigo donut eyes
        const drawTaroEye = (ctx, w, h) => {
            const cx = w * 0.5, cy = h * 0.5;
            drawOval(ctx, cx, cy, w * 0.44, h * 0.45, '#4e5288');
            drawOval(ctx, cx, cy, w * 0.18, h * 0.19, '#ece7f6');
        };
        const eyeL = createCurvedEye({
            body: sculpted,
            phi: -0.42,
            v: 0.57,
            rx: 0.136,
            ry: 0.146,
            lift: 0.016,
            drawFn: drawTaroEye,
        });
        const eyeR = createCurvedEye({
            body: sculpted,
            phi: 0.42,
            v: 0.57,
            rx: 0.136,
            ry: 0.146,
            lift: 0.016,
            drawFn: drawTaroEye,
        });
        body.add(eyeL, eyeR);

        // Prominent sculpted notched M-tip tail at the rear rump (clearly visible from 3/4, side, and back!)
        const tailGrp = new THREE.Group();
        tailGrp.position.set(0, 0.36, -0.86);
        const tailShape = new THREE.Shape();
        tailShape.moveTo(-0.18, 0.00);
        tailShape.quadraticCurveTo(-0.26, 0.18, -0.19, 0.38);
        tailShape.lineTo(0.00, 0.16); // Crisp deep V-notch!
        tailShape.lineTo(0.19, 0.38);
        tailShape.quadraticCurveTo(0.26, 0.18, 0.18, 0.00);
        tailShape.closePath();
        const tailMesh = makeExtrudedShape(tailShape, {
            depth: 0.10,
            bevelThickness: 0.024,
            bevelSize: 0.018,
            bevelSegments: 2,
            color: '#b184e0',
            outline: 0.044,
        });
        tailMesh.rotation.x = -0.68;
        tailGrp.add(tailMesh);
        body.add(tailGrp);

        // 4 clearly separated chunky lilac quadruped legs: [FL, FR, BL, BR]
        const hipY = 0.28;
        const legFL = makeQuadLegMesh('#b184e0', { hipY, radiusTop: 0.14, radiusBot: 0.12, outline: 0.042 });
        legFL.position.set(-0.35, hipY,  0.46);
        const legFR = makeQuadLegMesh('#b184e0', { hipY, radiusTop: 0.14, radiusBot: 0.12, outline: 0.042 });
        legFR.position.set( 0.35, hipY,  0.46);
        const legBL = makeQuadLegMesh('#b184e0', { hipY, radiusTop: 0.14, radiusBot: 0.12, outline: 0.042 });
        legBL.position.set(-0.35, hipY, -0.49);
        const legBR = makeQuadLegMesh('#b184e0', { hipY, radiusTop: 0.14, radiusBot: 0.12, outline: 0.042 });
        legBR.position.set( 0.35, hipY, -0.49);
        const feet = [legFL, legFR, legBL, legBR];
        root.add(...feet);

        return { root, body, eyes: [eyeL, eyeR], feet, tail: tailGrp, isQuadruped: true };
    },

    // BIPED: Upright fierce hedgehog with acorn cap hat, brown arms/feet, and huge lush spiky green chestnut-burr shell!
    chestnut: () => {
        const root = new THREE.Group();
        const body = new THREE.Group();
        root.add(body);

        const profilePts = [
            [0.00, 0.09, 0.00, 0.00, 0.00],
            [0.08, 0.11, 0.32, 0.30, 0.02],
            [0.20, 0.23, 0.48, 0.45, 0.04],
            [0.36, 0.44, 0.52, 0.49, 0.05],
            [0.56, 0.70, 0.51, 0.48, 0.05],
            [0.74, 0.93, 0.47, 0.45, 0.03],
            [0.90, 1.12, 0.32, 0.32, 0.00],
            [0.97, 1.19, 0.15, 0.15, 0.00],
            [1.00, 1.21, 0.00, 0.00, 0.00],
        ];

        const bodyMat = makePaintedToonMaterial(1024, 512, (ctx, W, H) => {
            ctx.fillStyle = '#9c6436';
            ctx.fillRect(0, 0, W, H);

            const rand = mulberry32(606);
            ctx.strokeStyle = 'rgba(72, 40, 18, 0.28)';
            ctx.lineWidth = 4.0;
            for (let i = 0; i < 280; i++) {
                const x = rand() * W;
                const y = rand() * H;
                ctx.beginPath();
                ctx.moveTo(x, y);
                ctx.lineTo(x + (rand() - 0.5) * 14, y + 18 + rand() * 14);
                ctx.stroke();
            }

            const cx = W * 0.5;
            ctx.save();
            ctx.fillStyle = '#f8e9ca';
            ctx.beginPath();
            ctx.moveTo(cx, H * 0.265);
            ctx.bezierCurveTo(cx + W * 0.042, H * 0.15, cx + W * 0.16, H * 0.17, cx + W * 0.185, H * 0.34);
            ctx.bezierCurveTo(cx + W * 0.22, H * 0.44, cx + W * 0.20, H * 0.53, cx + W * 0.158, H * 0.57);
            ctx.bezierCurveTo(cx + W * 0.195, H * 0.68, cx + W * 0.178, H * 0.89, cx, H * 0.93);
            ctx.bezierCurveTo(cx - W * 0.178, H * 0.89, cx - W * 0.195, H * 0.68, cx - W * 0.158, H * 0.57);
            ctx.bezierCurveTo(cx - W * 0.20, H * 0.53, cx - W * 0.22, H * 0.44, cx - W * 0.185, H * 0.34);
            ctx.bezierCurveTo(cx - W * 0.16, H * 0.17, cx - W * 0.042, H * 0.15, cx, H * 0.265);
            ctx.closePath();
            ctx.fill();

            ctx.save();
            ctx.clip();
            drawOval(ctx, cx, H * 0.94, W * 0.21, H * 0.14, 'rgba(218, 176, 124, 0.56)');
            ctx.restore();

            drawOval(ctx, cx - W * 0.122, H * 0.465, W * 0.028, H * 0.036, '#e59c7a');
            drawOval(ctx, cx + W * 0.122, H * 0.465, W * 0.028, H * 0.036, '#e59c7a');

            ctx.strokeStyle = '#2a1f36';
            ctx.lineWidth = 8.0;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            const my = H * 0.462;
            ctx.beginPath();
            ctx.moveTo(cx - W * 0.052, my - H * 0.008);
            ctx.quadraticCurveTo(cx - W * 0.026, my + H * 0.036, cx, my + H * 0.004);
            ctx.quadraticCurveTo(cx + W * 0.026, my + H * 0.036, cx + W * 0.056, my - H * 0.012);
            ctx.stroke();

            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.moveTo(cx + W * 0.026, my + H * 0.012);
            ctx.lineTo(cx + W * 0.049, my + H * 0.002);
            ctx.lineTo(cx + W * 0.039, my + H * 0.046);
            ctx.closePath();
            ctx.fill();
            ctx.lineWidth = 4.5;
            ctx.stroke();

            ctx.restore();
        }, {
            grainOpts: { seed: 607, strokeAlpha: 0.065, lightAlpha: 0.06, strokeCount: 1200, speckleCount: 3200 },
        });

        const sculpted = createSculptedBody({
            profilePts,
            deform: (phi, t, p) => {
                const snoutEnv = Math.exp(-Math.pow(phi / 0.46, 2)) * Math.exp(-Math.pow((t - 0.57) / 0.16, 2));
                p.z += 0.095 * snoutEnv;
            },
            material: bodyMat,
            outlineThickness: 0.046,
        });
        body.add(sculpted.mesh);

        // Determined shiny dark hedgehog eyes
        const makeDeterminedEyeDrawer = (side) => (ctx, w, h) => {
            const cx = w * 0.5, cy = h * 0.54;
            ctx.save();
            drawOval(ctx, cx, cy, w * 0.36, h * 0.39, '#231922');
            drawOval(ctx, cx - w * 0.12, cy - h * 0.09, w * 0.125, h * 0.135, '#ffffff');
            drawOval(ctx, cx + w * 0.12, cy + h * 0.13, w * 0.058, h * 0.062, '#ffffff');
            ctx.strokeStyle = '#231922';
            ctx.lineWidth = 18;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(cx - side * w * 0.34, cy - h * 0.25);
            ctx.lineTo(cx + side * w * 0.34, cy - h * 0.44);
            ctx.stroke();
            ctx.restore();
        };
        const eyeL = createCurvedEye({
            body: sculpted,
            phi: -0.37,
            v: 0.635,
            rx: 0.132,
            ry: 0.142,
            lift: 0.016,
            drawFn: makeDeterminedEyeDrawer(-1),
        });
        const eyeR = createCurvedEye({
            body: sculpted,
            phi: 0.37,
            v: 0.635,
            rx: 0.132,
            ry: 0.142,
            lift: 0.016,
            drawFn: makeDeterminedEyeDrawer(1),
        });
        body.add(eyeL, eyeR);

        // Protruding dark-brown button nose
        const noseSurf = sculpted.surfaceAt(0, 0.57);
        const noseGeo = new THREE.SphereGeometry(0.062, 12, 10);
        noseGeo.scale(1.25, 0.85, 0.95);
        const nose = new THREE.Mesh(noseGeo, makeToonMaterial('#2a1f36', { grain: false }));
        nose.material.isEye = true;
        nose.position.copy(noseSurf.pos).addScaledVector(noseSurf.normal, 0.025);
        body.add(nose);

        // Round hedgehog ears
        const makeHedgeEar = (side) => {
            const g = new THREE.Group();
            g.position.set(side * 0.42, 0.98, 0.14);
            g.rotation.z = -side * 0.32;
            g.rotation.y = side * 0.18;

            const outerGeo = new THREE.SphereGeometry(0.165, 16, 12);
            outerGeo.scale(1.0, 1.05, 0.55);
            const outer = new THREE.Mesh(outerGeo, makeToonMaterial('#b6814e'));
            outer.castShadow = true;
            addOutline(outer, 0.038);

            const innerGeo = new THREE.SphereGeometry(0.10, 12, 10);
            innerGeo.scale(1.0, 1.05, 0.42);
            const inner = new THREE.Mesh(innerGeo, makeToonMaterial('#f5e2c3'));
            inner.position.set(0, -0.01, 0.066);

            g.add(outer, inner);
            return g;
        };
        body.add(makeHedgeEar(-1), makeHedgeEar(1));

        // Acorn cap hat
        const hatGrp = new THREE.Group();
        hatGrp.position.set(0, 1.13, 0.04);
        hatGrp.rotation.x = -0.08;

        const rimGeo = new THREE.TorusGeometry(0.34, 0.072, 12, 26);
        rimGeo.rotateX(Math.PI / 2);
        const rim = new THREE.Mesh(rimGeo, makeToonMaterial('#dab684'));
        rim.castShadow = true;
        addOutline(rim, 0.040);
        hatGrp.add(rim);

        const domeProfile = [
            [0.00, 0.00, 0.00, 0.00, 0.00],
            [0.10, 0.02, 0.35, 0.34, 0.00],
            [0.42, 0.16, 0.33, 0.32, 0.00],
            [0.76, 0.30, 0.21, 0.20, 0.00],
            [0.95, 0.36, 0.08, 0.08, 0.00],
            [1.00, 0.39, 0.00, 0.00, 0.00],
        ];
        const domeMat = makePaintedToonMaterial(512, 256, (ctx, W, H) => {
            ctx.fillStyle = '#6b4122';
            ctx.fillRect(0, 0, W, H);
            drawCrayonHighlight(ctx, W * 0.44, H * 0.42, W * 0.032, H * 0.12, -0.35, 0.72);
            drawCrayonHighlight(ctx, W * 0.56, H * 0.36, W * 0.022, H * 0.06, 0.2, 0.55);
        }, {
            grainOpts: { seed: 608, strokeAlpha: 0.055, lightAlpha: 0.055, strokeCount: 450, speckleCount: 1100 },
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
            new THREE.Vector3(0, 0.33, 0),
            new THREE.Vector3(0.01, 0.43, -0.01),
            new THREE.Vector3(0.03, 0.52, -0.02),
        ], {
            rStart: 0.060,
            rEnd: 0.040,
            color: '#6b4122',
            outline: 0.036,
        });
        hatGrp.add(capStem);
        body.add(hatGrp);

        // BIG LUSH SPIKY GREEN CHESTNUT-BURR SHELL covering the back, top-shoulders, and framing BOTH sides
        const burrGrp = new THREE.Group();
        body.add(burrGrp);

        const burrMat = makePaintedToonMaterial(512, 512, (ctx, W, H) => {
            ctx.fillStyle = '#6c873b';
            ctx.fillRect(0, 0, W, H);
            const rand = mulberry32(609);
            for (let i = 0; i < 950; i++) {
                const x = rand() * W;
                const y = rand() * H;
                const ang = -0.6 + (rand() - 0.5) * 0.9;
                ctx.strokeStyle = rand() > 0.46 ? 'rgba(52, 74, 20, 0.42)' : 'rgba(156, 186, 86, 0.34)';
                ctx.lineWidth = 2.8 + rand() * 3.2;
                ctx.beginPath();
                ctx.moveTo(x, y);
                ctx.lineTo(x + Math.cos(ang) * 34, y + Math.sin(ang) * 34);
                ctx.stroke();
            }
        }, {
            grainOpts: { seed: 610, strokeAlpha: 0.07, lightAlpha: 0.06, strokeCount: 600, speckleCount: 1800 },
        });

        const shellGeo = new THREE.SphereGeometry(1, 30, 22);
        const sPos = shellGeo.attributes.position;
        for (let i = 0; i < sPos.count; i++) {
            const ux = sPos.getX(i);
            const uy = sPos.getY(i);
            const uz = sPos.getZ(i);
            const rx = 0.72;
            const ry = 0.70;
            const rz = uz > 0 ? 0.24 : 0.58;
            sPos.setXYZ(i, ux * rx, 0.70 + uy * ry, -0.06 + uz * rz);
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
                const bx = dir.x * 0.68 * layer.radScale;
                const by = 0.70 + dir.y * 0.67 * layer.radScale;
                const bz = -0.07 + dir.z * 0.54 * layer.radScale;

                const sp = new THREE.Mesh(greenSpikeGeo, greenSpikeMat);
                sp.position.set(bx, by, bz);
                sp.quaternion.setFromUnitVectors(upVec, dir);
                const s = layer.spikeScale * (0.92 + spineRand() * 0.16);
                sp.scale.set(s, s, s);
                sp.castShadow = true;
                addOutline(sp, 0.038, '#2a1f36', { smooth: true });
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
            const bx = dir.x * 0.70;
            const by = 0.70 + dir.y * 0.68;
            const bz = -0.07 + dir.z * 0.58;
            const thorn = new THREE.Mesh(brownThornGeo, brownThornMat);
            thorn.position.set(bx, by, bz);
            thorn.quaternion.setFromUnitVectors(upVec, dir);
            thorn.castShadow = true;
            addOutline(thorn, 0.040, '#2a1f36', { smooth: true });
            burrGrp.add(thorn);
        }

        // Two short chunky brown hedgehog arms curving gently onto the cream belly
        const makeArm = (side) => {
            const armGrp = new THREE.Group();
            armGrp.position.set(side * 0.42, 0.44, 0.30);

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
