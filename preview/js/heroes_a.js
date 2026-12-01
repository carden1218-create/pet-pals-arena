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

        // v8 Directional Quadruped Silhouette: slightly elongated front-to-back (never a round blob top-down!)
        const profilePts = [
            [0.00, 0.10, 0.00, 0.00, -0.01],
            [0.08, 0.12, 0.44, 0.58, -0.01],
            [0.20, 0.25, 0.64, 0.84, -0.01],
            [0.36, 0.46, 0.67, 0.88,  0.00],
            [0.56, 0.72, 0.63, 0.82,  0.02],
            [0.76, 0.96, 0.52, 0.66,  0.05],
            [0.90, 1.12, 0.35, 0.44,  0.07],
            [0.97, 1.19, 0.16, 0.18,  0.08],
            [1.00, 1.21, 0.00, 0.00,  0.08],
        ];

        const bodyMat = makePaintedToonMaterial(1024, 512, (ctx, W, H) => {
            // Bright plush storybook crimson-red
            ctx.fillStyle = '#e83424';
            ctx.fillRect(0, 0, W, H);

            // Bold bell-pepper vertical ridge grooves + sunlit lobe highlights across the back & sides (J5)
            const ribUs = [0.00, 0.13, 0.87, 1.00];
            for (const ru of ribUs) {
                const gx = ru * W;
                const rg = ctx.createLinearGradient(gx - 34, 0, gx + 34, 0);
                rg.addColorStop(0, 'rgba(128, 14, 10, 0)');
                rg.addColorStop(0.5, 'rgba(128, 14, 10, 0.34)');
                rg.addColorStop(1, 'rgba(128, 14, 10, 0)');
                ctx.fillStyle = rg;
                ctx.fillRect(gx - 34, H * 0.08, 68, H * 0.80);
                // Crisp subtle crayon crease stroke along each back pepper ridge
                ctx.strokeStyle = 'rgba(110, 12, 10, 0.42)';
                ctx.lineWidth = 4.5;
                ctx.lineCap = 'round';
                ctx.beginPath();
                ctx.moveTo(gx, H * 0.10);
                ctx.quadraticCurveTo(gx + (ru < 0.5 ? 6 : -6), H * 0.48, gx, H * 0.82);
                ctx.stroke();
            }
            // Bright warm-red specular bands on the plump lobes between back ridges
            for (const hu of [0.065, 0.21, 0.79, 0.935]) {
                drawCrayonHighlight(ctx, W * hu, H * 0.36, W * 0.026, H * 0.12, 0.0, 0.26);
            }

            // Cute golden-cream chili seed specks scattered neatly across the back & flanks (J5)
            const backSeeds = [
                [0.04, 0.34, 0.3], [0.09, 0.54, -0.4], [0.17, 0.42, 0.5], [0.02, 0.62, 0.1],
                [0.96, 0.36, -0.3], [0.91, 0.56, 0.4], [0.83, 0.44, -0.5], [0.93, 0.26, 0.2],
                [0.07, 0.25, -0.2], [0.88, 0.68, 0.3], [0.12, 0.69, -0.3], [0.98, 0.50, 0.0]
            ];
            for (const [su, sv, srot] of backSeeds) {
                ctx.save();
                ctx.translate(su * W, sv * H);
                ctx.rotate(srot);
                ctx.fillStyle = 'rgba(120, 18, 10, 0.38)';
                ctx.beginPath(); ctx.ellipse(2, 3, 9, 5.5, 0, 0, Math.PI * 2); ctx.fill();
                ctx.fillStyle = '#ffe9a6';
                ctx.beginPath(); ctx.ellipse(0, 0, 8.5, 5, 0, 0, Math.PI * 2); ctx.fill();
                ctx.fillStyle = '#fff9df';
                ctx.beginPath(); ctx.ellipse(-2, -1, 3.5, 2, 0, 0, Math.PI * 2); ctx.fill();
                ctx.restore();
            }

            // Soft warm shading along bottom belly
            const grad = ctx.createLinearGradient(0, H * 0.74, 0, H);
            grad.addColorStop(0, 'rgba(158, 22, 14, 0)');
            grad.addColorStop(1, 'rgba(158, 22, 14, 0.30)');
            ctx.fillStyle = grad;
            ctx.fillRect(0, H * 0.74, W, H * 0.26);

            // Ultra-clean velvety crayon hatching (matching Lemon!)
            drawBackCrayonHatch(ctx, W, H, {
                seed: 109,
                darkColor: 'rgba(140, 18, 12, 0.08)',
                lightColor: 'rgba(255, 220, 198, 0.10)',
                count: 200,
            });

            // Soft glossy crayon highlights
            drawCrayonHighlight(ctx, W * 0.40, H * 0.18, W * 0.040, H * 0.048, -0.55, 0.58);
            drawCrayonHighlight(ctx, W * 0.91, H * 0.20, W * 0.040, H * 0.048, -0.55, 0.46);

            // Small calyx ring at very crown
            ctx.fillStyle = '#7b3828';
            ctx.fillRect(0, 0, W, H * 0.045);

            // Plump wide cream face & belly mask raised high for crisp 53° top-down MOBA readability!
            drawWavyFacePatch(ctx, W, H, {
                fill: '#fffaf0',
                shadowFill: '#ede0c6',
                topY: 0.265,
                eyeArcY: 0.185,
                bottomY: 0.93,
                halfW: 0.265,
                eyeUOff: 0.084,
                eyeR: 0.082,
                blushColor: '#f2827c',
                blushY: 0.43,
                blushUOff: 0.158,
                blushRx: 0.038,
                blushRy: 0.056,
            });

            // Clean crisp zigzag chili marks on flanks
            const drawCrack = (cx, cy, dir) => {
                ctx.save();
                ctx.strokeStyle = '#381a1c';
                ctx.lineWidth = 10;
                ctx.lineCap = 'round';
                ctx.lineJoin = 'round';
                ctx.beginPath();
                ctx.moveTo(cx - 38 * dir, cy - 8);
                ctx.lineTo(cx - 11 * dir, cy + 18);
                ctx.lineTo(cx + 11 * dir, cy - 10);
                ctx.lineTo(cx + 38 * dir, cy + 10);
                ctx.stroke();
                ctx.restore();
            };
            drawCrack(W * 0.23, H * 0.49, 1);
            drawCrack(W * 0.77, H * 0.49, -1);
        }, {
            grainOpts: { seed: 101, strokeAlpha: 0.034, lightAlpha: 0.038, strokeCount: 680, speckleCount: 1600 },
        });

        const sculpted = createSculptedBody({
            profilePts,
            deform: (phi, t, p) => {
                const env = Math.sin(t * Math.PI);
                const backWeight = 0.52 + 0.48 * Math.max(0, -Math.cos(phi));
                const lobe = 1 + 0.052 * Math.cos(phi * 4) * Math.pow(env, 1.15) * backWeight;
                const lowHip = 1 + 0.048 * Math.pow(Math.sin(phi), 2) * Math.sin(Math.pow(1 - t, 1.35) * Math.PI);
                p.x *= lobe * lowHip;
                p.z *= lobe;
                if (t > 0.92) {
                    const dt = (t - 0.92) / 0.08;
                    p.y -= 0.022 * dt * dt;
                }
            },
            material: bodyMat,
            outlineThickness: 0.064,
        });
        body.add(sculpted.mesh);

        // Sleek curved green pepper stem + 6 lush calyx sepals & cascading back stem leaves (J5)
        const stemGrp = new THREE.Group();
        stemGrp.position.set(0, 1.20, 0.06);

        for (let i = 0; i < 6; i++) {
            const ang = (i / 6) * Math.PI * 2 + 0.25;
            const isBack = Math.cos(ang) < -0.15;
            const sepal = makePlumpLeaf({
                width: isBack ? 0.25 : 0.21,
                length: isBack ? 0.48 : 0.36,
                thickness: 0.075,
                color: isBack ? '#48c254' : '#38a848',
                outline: 0.044,
            });
            sepal.rotation.order = 'YXZ';
            sepal.rotation.y = ang;
            sepal.rotation.x = isBack ? Math.PI * 0.62 : Math.PI * 0.56;
            sepal.position.y = 0.015;
            stemGrp.add(sepal);
        }

        // Two BIG widely splayed perky Chili-Mouse Ears tilted up toward 53° camera with bright cream inner fronts (ZERO blending into red body!)
        for (const side of [-1, 1]) {
            const earGrp = new THREE.Group();
            earGrp.position.set(side * 0.54, 1.00, 0.24);
            earGrp.rotation.set(-0.24, side * 0.22, -side * 0.78);
            const eOuter = makeRoundedTuft(0.29, 0.68, '#e83424', 0.062);
            eOuter.scale.set(1.0, 1.0, 0.60);
            const eInner = makeRoundedTuft(0.20, 0.48, '#fff5e2', 0);
            eInner.scale.set(1.0, 1.0, 0.46);
            eInner.position.set(0, 0.06, 0.095);
            const eTip = makeRoundedTuft(0.11, 0.20, '#ffd43b', 0.036);
            eTip.position.set(0, 0.54, 0.0);
            earGrp.add(eOuter, eInner, eTip);
            body.add(earGrp);
        }

        // Two extra playful green stem leaves arching over the back shoulder so Chili's back pops!
        for (const side of [-1, 1]) {
            const backLeaf = makePlumpLeaf({ width: 0.22, length: 0.44, thickness: 0.072, color: '#58cc60', outline: 0.042 });
            backLeaf.position.set(side * 0.16, 0.04, -0.10);
            backLeaf.rotation.order = 'YXZ';
            backLeaf.rotation.y = Math.PI + side * 0.45;
            backLeaf.rotation.x = Math.PI * 0.44;
            backLeaf.rotation.z = side * 0.22;
            stemGrp.add(backLeaf);
        }

        const stem = makeTaperedStem([
            new THREE.Vector3(0.00, -0.02, 0.00),
            new THREE.Vector3(-0.01, 0.16, 0.00),
            new THREE.Vector3(-0.07, 0.32, -0.01),
            new THREE.Vector3(-0.18, 0.42, -0.02),
        ], {
            rStart: 0.125,
            rEnd: 0.082,
            color: '#34a84c',
            outline: 0.048,
        });
        stemGrp.add(stem);
        body.add(stemGrp);

        // Bold sweeping fiery chili-pepper tail extending clearly OUTSIDE the rump silhouette (instant top-down front/back read!)
        const tailGrp = new THREE.Group();
        tailGrp.position.set(0, 0.46, -0.76);
        const chiliTail = makeTaperedStem([
            new THREE.Vector3(0, 0.00,  0.04),
            new THREE.Vector3(0, 0.10, -0.32),
            new THREE.Vector3(0, 0.34, -0.64),
            new THREE.Vector3(0, 0.68, -0.70),
            new THREE.Vector3(0, 0.90, -0.50),
        ], {
            rStart: 0.155,
            rEnd: 0.062,
            color: '#ff6c1e',
            outline: 0.056,
        });
        const tailTip = makeRoundedTuft(0.21, 0.42, '#ffe844', 0.050);
        tailTip.position.set(0, 0.82, -0.52);
        tailTip.rotation.x = 0.56;
        tailGrp.add(chiliTail, tailTip);
        body.add(tailGrp);

        // Crisp protruding cream snout/muzzle + black button nose + high top-down comic eyes (unmistakable cute face from 53° camera!)
        const muzzleMesh = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12), makeToonMaterial('#fff8ea'));
        muzzleMesh.scale.set(1.38, 0.88, 0.96);
        muzzleMesh.position.set(0, 0.62, 0.78);
        muzzleMesh.castShadow = true;
        addOutline(muzzleMesh, 0.048);

        const drawChiliEye = (ctx, w, h) => {
            const cx = w * 0.5, cy = h * 0.5;
            drawOval(ctx, cx, cy, w * 0.48, h * 0.48, '#0b0a0d');
            drawOval(ctx, cx, cy, w * 0.41, h * 0.41, '#22b870');
            drawOval(ctx, cx, cy, w * 0.19, h * 0.19, '#121018');
            drawOval(ctx, cx - w * 0.12, cy - h * 0.12, w * 0.12, h * 0.12, '#ffffff');
            drawOval(ctx, cx + w * 0.10, cy + h * 0.10, w * 0.06, h * 0.06, '#fff8dc');
        };
        const eyeL = createCurvedEye({
            body: sculpted,
            phi: -0.42,
            v: 0.675,
            rx: 0.195,
            ry: 0.195,
            lift: 0.022,
            drawFn: drawChiliEye,
        });
        const eyeR = createCurvedEye({
            body: sculpted,
            phi: 0.42,
            v: 0.675,
            rx: 0.195,
            ry: 0.195,
            lift: 0.022,
            drawFn: drawChiliEye,
        });
        const noseMesh = new THREE.Mesh(new THREE.SphereGeometry(0.082, 12, 10), makeToonMaterial('#181018'));
        noseMesh.scale.set(1.30, 0.88, 0.90);
        noseMesh.position.set(0, 0.72, 0.98);
        body.add(muzzleMesh, eyeL, eyeR, noseMesh);

        // 4 adorable chubby stubby quadruped paws: [FL, FR, BL, BR]
        const hipY = 0.19;
        const legFL = makeQuadLegMesh('#d8a898', { hipY, radiusTop: 0.155, radiusBot: 0.135, outline: 0.040 });
        legFL.position.set(-0.37, hipY,  0.34);
        const legFR = makeQuadLegMesh('#d8a898', { hipY, radiusTop: 0.155, radiusBot: 0.135, outline: 0.040 });
        legFR.position.set( 0.37, hipY,  0.34);
        const legBL = makeQuadLegMesh('#d8a898', { hipY, radiusTop: 0.155, radiusBot: 0.135, outline: 0.040 });
        legBL.position.set(-0.37, hipY, -0.36);
        const legBR = makeQuadLegMesh('#d8a898', { hipY, radiusTop: 0.155, radiusBot: 0.135, outline: 0.040 });
        legBR.position.set( 0.37, hipY, -0.36);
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

        // v7 Plush Royal-Indigo Owl: taller mochi crown & crisp facial disc matching blueberry_turnaround.png
        const profilePts = [
            [0.00, 0.05, 0.00, 0.00, 0.00],
            [0.07, 0.07, 0.50, 0.45, 0.00],
            [0.18, 0.21, 0.72, 0.66, 0.00],
            [0.36, 0.47, 0.78, 0.71, 0.00],
            [0.58, 0.80, 0.74, 0.68, 0.00],
            [0.78, 1.09, 0.64, 0.60, 0.00],
            [0.92, 1.27, 0.41, 0.39, 0.00],
            [0.98, 1.34, 0.17, 0.17, 0.00],
            [1.00, 1.36, 0.00, 0.00, 0.00],
        ];

        const bodyMat = makePaintedToonMaterial(1024, 512, (ctx, W, H) => {
            ctx.fillStyle = '#20509e';
            ctx.fillRect(0, 0, W, H);

            const grad = ctx.createLinearGradient(0, H * 0.74, 0, H);
            grad.addColorStop(0, 'rgba(14, 34, 78, 0)');
            grad.addColorStop(1, 'rgba(14, 34, 78, 0.34)');
            ctx.fillStyle = grad;
            ctx.fillRect(0, H * 0.74, W, H * 0.26);

            // Rich layered scalloped owl feather pattern across the back & flanks (J5 — matching Lemon's expressive back!)
            drawBackCrayonHatch(ctx, W, H, {
                seed: 309,
                darkColor: 'rgba(12, 26, 62, 0.11)',
                lightColor: 'rgba(140, 200, 255, 0.12)',
                count: 200,
            });

            ctx.lineCap = 'round';
            const backRows = [
                { y: 0.27, us: [0.00, 0.09, 0.18, 0.82, 0.91, 1.00], r: 22, fill: '#356ec4', hi: '#8cc4fa' },
                { y: 0.39, us: [0.045, 0.135, 0.22, 0.78, 0.865, 0.955], r: 25, fill: '#3c78cf', hi: '#a4d4ff' },
                { y: 0.52, us: [0.00, 0.09, 0.18, 0.82, 0.91, 1.00], r: 27, fill: '#356ec4', hi: '#92cafc' },
                { y: 0.65, us: [0.045, 0.135, 0.865, 0.955], r: 24, fill: '#2c60b5', hi: '#7cb8f4' },
            ];
            for (const row of backRows) {
                for (const u of row.us) {
                    const fx = u * W, fy = row.y * H;
                    // Filled scalloped feather petal
                    ctx.fillStyle = row.fill;
                    ctx.beginPath();
                    ctx.arc(fx, fy, row.r, 0.12 * Math.PI, 0.88 * Math.PI);
                    ctx.closePath();
                    ctx.fill();
                    // Soft dark ink shadow rim under feather
                    ctx.strokeStyle = 'rgba(14, 30, 74, 0.52)';
                    ctx.lineWidth = 4.5;
                    ctx.beginPath();
                    ctx.arc(fx, fy + 2, row.r, 0.15 * Math.PI, 0.85 * Math.PI);
                    ctx.stroke();
                    // Bright ice-blue crayon highlight arc
                    ctx.strokeStyle = row.hi;
                    ctx.lineWidth = 5.0;
                    ctx.beginPath();
                    ctx.arc(fx, fy - 2, row.r * 0.72, 0.20 * Math.PI, 0.80 * Math.PI);
                    ctx.stroke();
                }
            }

            // Crisp bright creamy heart-shaped owl facial disc
            const cx = W * 0.5;
            ctx.save();
            ctx.fillStyle = '#fff6e4';
            ctx.beginPath();
            ctx.moveTo(cx, H * 0.26);
            ctx.bezierCurveTo(cx + W * 0.048, H * 0.13, cx + W * 0.205, H * 0.14, cx + W * 0.214, H * 0.35);
            ctx.bezierCurveTo(cx + W * 0.220, H * 0.54, cx + W * 0.115, H * 0.595, cx, H * 0.595);
            ctx.bezierCurveTo(cx - W * 0.115, H * 0.595, cx - W * 0.220, H * 0.54, cx - W * 0.214, H * 0.35);
            ctx.bezierCurveTo(cx - W * 0.205, H * 0.14, cx - W * 0.048, H * 0.13, cx, H * 0.26);
            ctx.closePath();
            ctx.fill();

            ctx.clip();
            drawOval(ctx, cx - W * 0.155, H * 0.485, W * 0.039, H * 0.056, '#f4baa4');
            drawOval(ctx, cx + W * 0.155, H * 0.485, W * 0.039, H * 0.056, '#f4baa4');
            ctx.restore();

            // Crisp bright sky-blue belly polka spots
            const dotCol = '#9ed2fc';
            drawOval(ctx, cx - W * 0.084, H * 0.672, W * 0.023, H * 0.046, dotCol);
            drawOval(ctx, cx,             H * 0.686, W * 0.023, H * 0.046, dotCol);
            drawOval(ctx, cx + W * 0.084, H * 0.672, W * 0.023, H * 0.046, dotCol);
            drawOval(ctx, cx - W * 0.046, H * 0.790, W * 0.022, H * 0.043, dotCol);
            drawOval(ctx, cx + W * 0.046, H * 0.790, W * 0.022, H * 0.043, dotCol);
        }, {
            grainOpts: { seed: 303, strokeAlpha: 0.034, lightAlpha: 0.036, strokeCount: 680, speckleCount: 1600 },
        });

        const sculpted = createSculptedBody({
            profilePts,
            material: bodyMat,
            outlineThickness: 0.048,
        });
        body.add(sculpted.mesh);

        const drawOwlEye = (ctx, w, h) => {
            const cx = w * 0.5, cy = h * 0.5;
            drawOval(ctx, cx, cy, w * 0.46, h * 0.46, '#231d2e');
            drawOval(ctx, cx, cy, w * 0.375, h * 0.375, '#7cb4ec');
            drawOval(ctx, cx, cy, w * 0.225, h * 0.225, '#192238');
            drawOval(ctx, cx - w * 0.09, cy - h * 0.09, w * 0.078, h * 0.078, '#ffffff');
        };
        const eyeL = createCurvedEye({
            body: sculpted,
            phi: -0.45,
            v: 0.625,
            rx: 0.188,
            ry: 0.192,
            lift: 0.016,
            drawFn: drawOwlEye,
        });
        const eyeR = createCurvedEye({
            body: sculpted,
            phi: 0.45,
            v: 0.625,
            rx: 0.188,
            ry: 0.192,
            lift: 0.016,
            drawFn: drawOwlEye,
        });
        body.add(eyeL, eyeR);

        // Cute plump cream-gold owl beak
        const beakSurf = sculpted.surfaceAt(0, 0.54);
        const beakGrp = new THREE.Group();
        beakGrp.position.copy(beakSurf.pos).addScaledVector(beakSurf.normal, 0.002);

        const beakMat = makePaintedToonMaterial(256, 256, (ctx, W, H) => {
            ctx.fillStyle = '#f8e6c6';
            ctx.fillRect(0, 0, W, H);
            ctx.strokeStyle = '#2a1f36';
            ctx.lineWidth = 16;
            ctx.beginPath();
            ctx.moveTo(W * 0.15, H * 0.56);
            ctx.quadraticCurveTo(W * 0.5, H * 0.66, W * 0.85, H * 0.56);
            ctx.stroke();
        }, { grainOpts: false });

        const beakGeo = new THREE.ConeGeometry(0.092, 0.16, 10);
        beakGeo.scale(1.05, 1.0, 0.82);
        beakGeo.rotateX(Math.PI / 2 + 0.08);
        const beak = new THREE.Mesh(beakGeo, beakMat);
        beak.position.set(0, 0.005, 0.056);
        addOutline(beak, 0.032, '#2a1f36', { smooth: true });
        beakGrp.add(beak);
        body.add(beakGrp);

        // Clean sculpted owl ear tufts matching the turnaround silhouette
        const earL = makeRoundedTuft(0.22, 0.34, '#20509e', 0.042);
        earL.position.set(-0.43, 1.13, 0.01);
        earL.rotation.z = 0.36;
        const earR = makeRoundedTuft(0.22, 0.34, '#20509e', 0.042);
        earR.position.set(0.43, 1.13, 0.01);
        earR.rotation.z = -0.36;
        body.add(earL, earR);

        // Soft 3-tuft crown crest
        const crownSpecs = [
            { x: -0.14, y: 1.24, r: 0.11, h: 0.18, rz: 0.18 },
            { x:  0.00, y: 1.26, r: 0.125, h: 0.21, rz: 0.00 },
            { x:  0.14, y: 1.24, r: 0.11, h: 0.18, rz: -0.18 },
        ];
        for (const sp of crownSpecs) {
            const sm = makeRoundedTuft(sp.r, sp.h, '#20509e', 0.036);
            sm.position.set(sp.x, sp.y, 0.0);
            sm.rotation.z = sp.rz;
            body.add(sm);
        }

        // Two-tiered scalloped layered owl wings hugging the plump owl sides
        const makeLayeredWing = (side) => {
            const wg = new THREE.Group();
            wg.position.set(side * 0.67, 0.46, -0.05);
            wg.rotation.y = side * (Math.PI / 2 - 0.30);
            wg.rotation.z = side * 0.22;
            wg.rotation.x = 0.26;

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
                color: '#1e4a92',
                outline: 0.040,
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
                color: '#2c5da8',
                outline: 0.030,
            });
            upperCovert.position.set(0.01, 0.03, 0.065);
            wg.add(upperCovert);

            return wg;
        };
        body.add(makeLayeredWing(-1), makeLayeredWing(1));

        // Wide fanned 5-feather owl tail + layered 3D sky-blue back feather crest (J5 — like Lemon's iconic back!)
        const tailGrp = new THREE.Group();
        tailGrp.position.set(0, 0.28, -0.62);
        const featherAngles = [-0.62, -0.31, 0, 0.31, 0.62];
        for (let i = 0; i < featherAngles.length; i++) {
            const ang = featherAngles[i];
            const isCenter = i === 2;
            const len = isCenter ? 0.34 : (Math.abs(i - 2) === 1 ? 0.30 : 0.25);
            const col = isCenter ? '#6cb8f8' : (i % 2 === 0 ? '#1c4487' : '#3a76cc');
            const f = makePlumpLeaf({ width: 0.155, length: len, thickness: 0.072, color: col, outline: 0.038 });
            f.rotation.order = 'YXZ';
            f.rotation.y = ang * 0.85;
            f.rotation.x = -Math.PI * 0.44;
            f.rotation.z = -ang * 0.52;
            f.position.set(Math.sin(ang) * 0.15, isCenter ? 0.02 : 0, -Math.abs(ang) * 0.02);
            tailGrp.add(f);
        }
        // Upper 3-tuft bright ice-blue back plumage crest hugging the lower back right above tail!
        const backTufts = [
            { x: -0.17, y: 0.12, z: 0.02, rz: 0.34, r: 0.11, h: 0.24, col: '#5aa8f4' },
            { x:  0.00, y: 0.15, z: -0.01, rz: 0.00, r: 0.135, h: 0.30, col: '#94d0ff' },
            { x:  0.17, y: 0.12, z: 0.02, rz: -0.34, r: 0.11, h: 0.24, col: '#5aa8f4' },
        ];
        for (const bt of backTufts) {
            const tf = makeRoundedTuft(bt.r, bt.h, bt.col, 0.036);
            tf.position.set(bt.x, bt.y, bt.z);
            tf.rotation.x = -0.38;
            tf.rotation.z = bt.rz;
            tailGrp.add(tf);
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
