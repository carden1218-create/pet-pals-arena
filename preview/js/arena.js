import * as THREE from 'three';
import { getCrayonTexture, makeToonMaterial, addOutline } from './models.js';

/**
 * Pet Pals Arena — Hand-Drawn Crayon Storybook Arena & Warm Golden Atmosphere
 * Export contract: createArena(scene, renderer) -> { update(dt, time), groundHeightAt(x, z), dispose() }
 */

function makeRand(seed = 4201) {
    let a = seed >>> 0;
    return () => {
        a |= 0;
        a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

function drawCrayonStrokes(ctx, w, h, seed, count, lightA, darkA) {
    const rand = makeRand(seed);
    ctx.save();
    for (let i = 0; i < count; i++) {
        const x = rand() * w;
        const y = rand() * h;
        const len = 18 + rand() * 52;
        const ang = -0.58 + (rand() - 0.5) * 0.34;
        ctx.strokeStyle = rand() > 0.48
            ? `rgba(255, 250, 224, ${(lightA * (0.4 + rand() * 0.8)).toFixed(3)})`
            : `rgba(42, 56, 30, ${(darkA * (0.4 + rand() * 0.8)).toFixed(3)})`;
        ctx.lineWidth = 1.6 + rand() * 3.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
        ctx.stroke();
    }
    ctx.restore();
}

function makeArenaGroundTexture() {
    const size = 1024;
    const cx = size / 2, cy = size / 2;
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const ctx = c.getContext('2d');
    const rand = makeRand(2026);

    // 1. Warm sunlit meadow base radial gradient
    const bg = ctx.createRadialGradient(cx - 50, cy - 50, 40, cx, cy, 512);
    bg.addColorStop(0.0, '#b5e364');
    bg.addColorStop(0.45, '#99d452');
    bg.addColorStop(0.82, '#7ec043');
    bg.addColorStop(1.0, '#69a838');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size, size);

    // 2. Soft painterly sunlit & shaded meadow patches
    for (let i = 0; i < 48; i++) {
        const a = rand() * Math.PI * 2;
        const r = rand() * 440;
        const px = cx + Math.cos(a) * r;
        const py = cy + Math.sin(a) * r;
        const rad = 36 + rand() * 78;
        ctx.fillStyle = rand() > 0.45 ? 'rgba(210, 242, 118, 0.22)' : 'rgba(84, 150, 44, 0.16)';
        ctx.beginPath();
        ctx.ellipse(px, py, rad, rad * (0.7 + rand() * 0.4), rand() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
    }

    // 3. Hand-drawn warm sandy garden path (gentle circular promenade + north-south duel lane + east-west cross!)
    const drawSandStroke = (fn) => {
        // Dark grassy border shadow
        ctx.save();
        ctx.strokeStyle = 'rgba(72, 116, 36, 0.42)';
        ctx.lineWidth = 68;
        ctx.lineCap = 'round';
        fn();
        ctx.stroke();
        // Hand-drawn ink rim
        ctx.strokeStyle = 'rgba(78, 56, 42, 0.32)';
        ctx.lineWidth = 60;
        fn();
        ctx.stroke();
        // Warm cream-sand fill
        ctx.strokeStyle = '#f2ddab';
        ctx.lineWidth = 52;
        fn();
        ctx.stroke();
        // Bright sunlit sand center
        ctx.strokeStyle = '#faeac4';
        ctx.lineWidth = 30;
        fn();
        ctx.stroke();
        ctx.restore();
    };

    // Inner circular duel ring (radius ~275px = ~7.5u)
    drawSandStroke(() => {
        ctx.beginPath();
        ctx.arc(cx, cy, 275, 0, Math.PI * 2);
    });
    // Vertical & horizontal crossing paths
    drawSandStroke(() => {
        ctx.beginPath();
        ctx.moveTo(cx, cy - 468); ctx.lineTo(cx, cy + 468);
        ctx.moveTo(cx - 468, cy); ctx.lineTo(cx + 468, cy);
    });

    // Central sunlit cobblestone medallion
    ctx.save();
    ctx.fillStyle = '#f4e0b2';
    ctx.strokeStyle = 'rgba(72, 52, 42, 0.45)';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(cx, cy, 108, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    ctx.fillStyle = '#fff3d4';
    ctx.strokeStyle = 'rgba(196, 152, 88, 0.65)';
    ctx.lineWidth = 4;
    ctx.setLineDash([14, 10]);
    ctx.beginPath(); ctx.arc(cx, cy, 84, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.setLineDash([]);

    // Cute chalk-drawn arena star/flower emblem at exact center
    ctx.fillStyle = 'rgba(228, 184, 108, 0.42)';
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const rr = i % 2 === 0 ? 48 : 24;
        const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath(); ctx.fill();
    ctx.restore();

    // 4. Hand-drawn stepping pebbles along the sandy paths
    for (let i = 0; i < 85; i++) {
        let px, py;
        if (i < 44) {
            const a = (i / 44) * Math.PI * 2 + (rand() - 0.5) * 0.1;
            const rr = 275 + (rand() - 0.5) * 32;
            px = cx + Math.cos(a) * rr;
            py = cy + Math.sin(a) * rr;
        } else if (i < 65) {
            px = cx + (rand() - 0.5) * 30;
            py = cy + (rand() - 0.5) * 860;
        } else {
            px = cx + (rand() - 0.5) * 860;
            py = cy + (rand() - 0.5) * 30;
        }
        const rx = 6 + rand() * 8;
        const ry = 4 + rand() * 6;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(rand() * Math.PI);
        ctx.fillStyle = rand() > 0.5 ? '#e4ca92' : '#d8ba80';
        ctx.strokeStyle = 'rgba(72, 52, 42, 0.45)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        ctx.restore();
    }

    // 5. Painted tiny hand-drawn grass blades, clovers & meadow wildflowers
    const flowerColors = ['#ffffff', '#ff85b3', '#ffe052', '#99e0ff'];
    for (let i = 0; i < 220; i++) {
        const a = rand() * Math.PI * 2;
        const r = 120 + rand() * 370;
        const px = cx + Math.cos(a) * r;
        const py = cy + Math.sin(a) * r;
        // Skip direct path centers
        if (Math.abs(r - 275) < 34 || Math.abs(px - cx) < 34 || Math.abs(py - cy) < 34) continue;

        if (rand() < 0.72) {
            // Sketched grass V-tufts
            ctx.strokeStyle = 'rgba(56, 110, 32, 0.52)';
            ctx.lineWidth = 2.4;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(px - 5, py - 6); ctx.lineTo(px, py + 2); ctx.lineTo(px + 5, py - 7);
            ctx.stroke();
        } else {
            // Tiny 5-petal crayon wildflower
            const fc = flowerColors[Math.floor(rand() * flowerColors.length)];
            ctx.fillStyle = fc;
            ctx.strokeStyle = 'rgba(42, 31, 54, 0.45)';
            ctx.lineWidth = 1.4;
            for (let p = 0; p < 5; p++) {
                const pa = (p / 5) * Math.PI * 2;
                ctx.beginPath();
                ctx.arc(px + Math.cos(pa) * 4.5, py + Math.sin(pa) * 4.5, 3.2, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.fillStyle = '#ffd54a';
            ctx.beginPath(); ctx.arc(px, py, 2.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        }
    }

    // 6. Outer grassy shadow vignette & warm crayon tooth grain
    drawCrayonStrokes(ctx, size, size, 8821, 1400, 0.08, 0.055);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    return tex;
}

function makeCurbStoneTexture() {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#eed6a0';
    ctx.fillRect(0, 0, 512, 128);
    const rand = makeRand(5512);
    const stones = 8;
    const sw = 512 / stones;
    for (let i = 0; i < stones; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#f3ddb0' : '#e6ca90';
        ctx.fillRect(i * sw + 3, 6, sw - 6, 116);
        ctx.strokeStyle = '#5a4336';
        ctx.lineWidth = 4;
        ctx.strokeRect(i * sw + 3, 6, sw - 6, 116);
        // Little stone grain dots
        for (let d = 0; d < 8; d++) {
            ctx.fillStyle = 'rgba(90, 67, 54, 0.22)';
            ctx.beginPath();
            ctx.arc(i * sw + 10 + rand() * (sw - 20), 16 + rand() * 96, 1.5 + rand() * 2, 0, Math.PI * 2);
            ctx.fill();
        }
    }
    drawCrayonStrokes(ctx, 512, 128, 3311, 220, 0.1, 0.07);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(8, 1);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

function makePollenTexture() {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(32, 32, 3, 32, 32, 28);
    g.addColorStop(0, 'rgba(255, 253, 225, 1)');
    g.addColorStop(0.45, 'rgba(255, 240, 165, 0.8)');
    g.addColorStop(1, 'rgba(255, 232, 130, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

export function createArena(scene, renderer) {
    const group = new THREE.Group();
    scene.add(group);

    // Gentle warm sunlit storybook fog (bright & airy — never dulls grass or clouds!)
    scene.fog = new THREE.FogExp2('#e8f6ff', 0.0014);

    // --- G) Warm Golden Sunlight, Sky Fill & Rim Lighting ---
    const hemi = new THREE.HemisphereLight(0xdaf0ff, 0x94d456, 1.05);
    group.add(hemi);

    const sun = new THREE.DirectionalLight(0xffefc2, 1.92);
    sun.position.set(13, 24, 12);
    sun.castShadow = true;
    const isMobile = typeof window !== 'undefined' && window.innerWidth < 600;
    sun.shadow.mapSize.set(isMobile ? 1024 : 2048, isMobile ? 1024 : 2048);
    sun.shadow.camera.left = sun.shadow.camera.bottom = -13;
    sun.shadow.camera.right = sun.shadow.camera.top = 13;
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 52;
    sun.shadow.bias = -0.00045;
    sun.shadow.normalBias = 0.025;
    sun.shadow.radius = 3.5;
    group.add(sun);

    // Warm golden-honey back rim light for luminous character silhouettes
    const rim = new THREE.DirectionalLight(0xffdca0, 0.78);
    rim.position.set(-14, 11, -15);
    group.add(rim);

    const crayon = getCrayonTexture();
    const groundTex = makeArenaGroundTexture();
    const curbTex = makeCurbStoneTexture();

    // --- D + J1) Compact Playable Meadow Field (Radius 8.3 for ARENA_R = 8.2 so pets fill the screen!) ---
    const grassGeo = new THREE.CircleGeometry(8.3, 72);
    const grassMat = new THREE.MeshToonMaterial({
        map: groundTex,
        color: '#ffffff',
        gradientMap: makeToonMaterial('#ffffff').gradientMap
    });
    const grass = new THREE.Mesh(grassGeo, grassMat);
    grass.rotation.x = -Math.PI / 2;
    grass.receiveShadow = true;
    group.add(grass);

    // Subtle crisp crayon ink ring marking playable ARENA_R = 8.2 boundary
    const borderInk = new THREE.Mesh(
        new THREE.RingGeometry(8.12, 8.32, 72),
        new THREE.MeshBasicMaterial({ color: '#4c382a', transparent: true, opacity: 0.45, side: THREE.DoubleSide })
    );
    borderInk.rotation.x = -Math.PI / 2;
    borderInk.position.y = 0.015;
    group.add(borderInk);

    // --- Carved Stone & Sand Curb Promenade (Radius 8.2 to 9.25) ---
    const curbGeo = new THREE.RingGeometry(8.2, 9.25, 72, 1);
    const uvAttr = curbGeo.attributes.uv;
    const posAttr = curbGeo.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
        const x = posAttr.getX(i), y = posAttr.getY(i);
        const ang = (Math.atan2(y, x) + Math.PI) / (Math.PI * 2);
        const rad = Math.hypot(x, y);
        uvAttr.setXY(i, ang, (rad - 8.2) / 1.05);
    }
    const curbMat = makeToonMaterial('#ffffff');
    curbMat.map = curbTex;
    const curb = new THREE.Mesh(curbGeo, curbMat);
    curb.rotation.x = -Math.PI / 2;
    curb.position.y = 0.01;
    curb.receiveShadow = true;
    group.add(curb);

    // Outer grassy rim collar (Radius 9.2 to 11.2) for trees/fences/bushes
    const rimGrassGeo = new THREE.RingGeometry(9.2, 11.2, 64);
    const rimGrassMat = makeToonMaterial('#7ac244');
    rimGrassMat.map = crayon;
    const rimGrass = new THREE.Mesh(rimGrassGeo, rimGrassMat);
    rimGrass.rotation.x = -Math.PI / 2;
    rimGrass.position.y = -0.02;
    rimGrass.receiveShadow = true;
    group.add(rimGrass);

    // --- Floating Storybook Island Cliff Skirt ---
    const cliffMat = makeToonMaterial('#9c7456');
    cliffMat.map = crayon;
    const islandGeo = new THREE.CylinderGeometry(11.1, 6.8, 5.5, 36, 1, true);
    const island = new THREE.Mesh(islandGeo, cliffMat);
    island.position.y = -2.75;
    group.add(island);

    const islandBottom = new THREE.Mesh(
        new THREE.SphereGeometry(7.0, 28, 14, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
        makeToonMaterial('#7d5a42')
    );
    islandBottom.position.y = -5.4;
    islandBottom.scale.y = 0.55;
    group.add(islandBottom);

    // Overhanging grassy cliff lip bevel
    const lipGeo = new THREE.TorusGeometry(11.05, 0.32, 8, 56);
    const lipMat = makeToonMaterial('#6bb338');
    lipMat.map = crayon;
    const lip = new THREE.Mesh(lipGeo, lipMat);
    lip.rotation.x = Math.PI / 2;
    lip.position.y = -0.15;
    group.add(lip);

    // --- Stylized Hand-Drawn Crayon Perimeter Props (Trees, Wooden Fences, Blossoming Bushes, Mossy Rocks) ---
    const rand = makeRand(9042);
    const rockGeo = new THREE.DodecahedronGeometry(1, 1);
    const rockMat = makeToonMaterial('#a7a098'); rockMat.map = crayon;
    const rockDarkMat = makeToonMaterial('#8d867e'); rockDarkMat.map = crayon;
    const bushMainMat = makeToonMaterial('#5cb338'); bushMainMat.map = crayon;
    const bushLightMat = makeToonMaterial('#7ed44c'); bushLightMat.map = crayon;
    const woodMat = makeToonMaterial('#c48448'); woodMat.map = crayon;
    const woodDarkMat = makeToonMaterial('#9e6432'); woodDarkMat.map = crayon;
    const trunkMat = makeToonMaterial('#8c5634'); trunkMat.map = crayon;
    const appleMat = makeToonMaterial('#ff4f38');
    const blossomMats = ['#fff7e6', '#ff85b3', '#ffe052'].map(c => makeToonMaterial(c));

    // Helper: multi-puff storybook crayon tree
    const spawnTree = (px, pz, sc = 1.0) => {
        const t = new THREE.Group();
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.58, 2.3, 10), trunkMat);
        trunk.position.y = 1.15;
        trunk.castShadow = true;
        addOutline(trunk, 0.045);
        t.add(trunk);

        const puffs = [
            [0, 3.05, 0, 1.65, bushMainMat],
            [-0.85, 2.55, 0.45, 1.12, bushLightMat],
            [0.85, 2.65, -0.35, 1.18, bushMainMat],
            [0.15, 3.85, 0.25, 1.05, bushLightMat]
        ];
        puffs.forEach(([x, y, z, r, mat]) => {
            const lf = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), mat);
            lf.position.set(x, y, z);
            lf.scale.set(1.06, 0.92, 1.06);
            lf.castShadow = true;
            addOutline(lf, 0.045);
            t.add(lf);
        });

        // Cute red crayon apples peeking out
        for (let i = 0; i < 4; i++) {
            const a = (i / 4) * Math.PI * 2 + 0.5;
            const ap = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), appleMat);
            ap.position.set(Math.cos(a) * 1.48, 2.75 + (i % 2) * 0.55, Math.sin(a) * 1.48);
            addOutline(ap, 0.025);
            t.add(ap);
        }
        t.position.set(px, 0, pz);
        t.scale.setScalar(sc);
        t.rotation.y = rand() * Math.PI * 2;
        group.add(t);
    };

    // Helper: storybook wooden garden picket fence segment
    const spawnFence = (angle) => {
        const f = new THREE.Group();
        const r = 9.55;
        f.position.set(Math.cos(angle) * r, 0, Math.sin(angle) * r);
        f.rotation.y = -angle + Math.PI / 2;
        f.scale.setScalar(0.8);
        for (let p = -1; p <= 1; p++) {
            const post = new THREE.Mesh(new THREE.BoxGeometry(0.26, 1.15, 0.16), p === 0 ? woodDarkMat : woodMat);
            post.position.set(p * 0.72, 0.58, 0);
            post.rotation.z = (rand() - 0.5) * 0.08;
            post.castShadow = true;
            addOutline(post, 0.03);
            f.add(post);
        }
        for (const ry of [0.38, 0.82]) {
            const rail = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.16, 0.1), woodMat);
            rail.position.set(0, ry, 0.08);
            addOutline(rail, 0.025);
            f.add(rail);
        }
        group.add(f);
    };

    // Helper: plump scalloped blossoming bush
    const spawnBush = (x, z, sc = 1.0) => {
        const b = new THREE.Group();
        const puffs = [[0, 0.52, 0, 0.82], [-0.58, 0.42, 0.15, 0.62], [0.58, 0.45, -0.12, 0.65]];
        puffs.forEach(([px, py, pz, r], idx) => {
            const m = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), idx === 0 ? bushLightMat : bushMainMat);
            m.position.set(px, py, pz);
            m.scale.set(1.05, 0.84, 1.05);
            m.castShadow = true;
            addOutline(m, 0.035);
            b.add(m);
        });
        for (let k = 0; k < 3; k++) {
            const fl = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 6), blossomMats[(Math.floor(rand() * 3))]);
            fl.position.set((k - 1) * 0.48, 0.92 + (k % 2) * 0.12, 0.35);
            b.add(fl);
        }
        b.position.set(x, 0, z);
        b.scale.setScalar(sc);
        group.add(b);
    };

    // Place harmonious ring of fences, bushes, mossy rocks, and trees around the compact R=8.2 island rim
    for (let i = 0; i < 20; i++) {
        const angle = (i / 20) * Math.PI * 2;
        const x = Math.cos(angle) * 9.9;
        const z = Math.sin(angle) * 9.9;
        if (i % 4 === 0) {
            // Layered mossy boulder cluster
            const rk = new THREE.Mesh(rockGeo, rockMat);
            rk.position.set(x, 0.34, z);
            rk.scale.set(0.85 + rand() * 0.38, 0.55 + rand() * 0.28, 0.78 + rand() * 0.36);
            rk.rotation.set(rand() * 0.4, rand() * Math.PI, rand() * 0.4);
            rk.castShadow = true;
            addOutline(rk, 0.04);
            group.add(rk);

            const rk2 = new THREE.Mesh(rockGeo, rockDarkMat);
            rk2.position.set(x + Math.cos(angle + 0.18) * 0.65, 0.2, z + Math.sin(angle + 0.18) * 0.65);
            rk2.scale.set(0.46, 0.34, 0.46);
            addOutline(rk2, 0.03);
            group.add(rk2);
        } else if (i % 4 === 2) {
            spawnFence(angle);
        } else {
            spawnBush(x, z, 0.72 + rand() * 0.25);
        }
    }

    // Storybook trees framing the back/sides (kept away from +Z camera foreground so they NEVER block the angled oblique view!)
    const treeCoords = [
        [-8.8, -6.4, 0.88], [8.9, -6.2, 0.92], [-4.2, -9.9, 0.94], [4.4, -9.8, 0.85],
        [-10.4, -0.8, 0.82], [10.4, -0.6, 0.84], [-9.4, 5.2, 0.76], [9.6, 5.0, 0.78]
    ];
    treeCoords.forEach(([tx, tz, sc]) => spawnTree(tx, tz, sc));

    // --- Instanced Gently Swaying Grass Tufts & 3D Wildflowers ---
    const tuftGeo = new THREE.ConeGeometry(0.055, 0.26, 4);
    tuftGeo.translate(0, 0.13, 0);
    const tuftMat = makeToonMaterial('#ffffff');
    const grassCount = 140 * 3;
    const instGrass = new THREE.InstancedMesh(tuftGeo, tuftMat, grassCount);
    const dummy = new THREE.Object3D();
    const gCols = ['#84cc44', '#a0dc52', '#64b23c'].map(c => new THREE.Color(c));
    let idx = 0;
    for (let i = 0; i < 140; i++) {
        let r, a, x, z, ok = false;
        let tries = 0;
        while (!ok && tries < 20) {
            tries++;
            r = 1.6 + rand() * 6.0;
            a = rand() * Math.PI * 2;
            x = Math.cos(a) * r;
            z = Math.sin(a) * r;
            // Keep grass tufts off the sandy paths & spawn pads
            if (Math.abs(r - 4.4) > 0.75 && Math.abs(x) > 0.75 && Math.abs(z) > 0.75) ok = true;
        }
        const col = gCols[Math.floor(rand() * 3)];
        for (let j = 0; j < 3; j++) {
            dummy.position.set(x + (rand() - 0.5) * 0.2, 0.0, z + (rand() - 0.5) * 0.2);
            dummy.rotation.set((rand() - 0.5) * 0.25, rand() * Math.PI, (rand() - 0.5) * 0.25);
            dummy.scale.setScalar(0.65 + rand() * 0.7);
            dummy.updateMatrix();
            instGrass.setMatrixAt(idx, dummy.matrix);
            instGrass.setColorAt(idx, col);
            idx++;
        }
    }
    group.add(instGrass);

    const flowerCol = ['#fffdf5', '#ff85b3', '#ffe052', '#9be2ff'].map(c => new THREE.Color(c));
    const instFlower = new THREE.InstancedMesh(new THREE.SphereGeometry(0.08, 6, 6), new THREE.MeshToonMaterial({ color: '#ffffff' }), 26);
    for (let i = 0; i < 26; i++) {
        const r = 2.0 + rand() * 5.8, a = rand() * Math.PI * 2;
        dummy.position.set(Math.cos(a) * r, 0.07, Math.sin(a) * r);
        dummy.scale.set(1.1, 0.55, 1.1);
        dummy.updateMatrix();
        instFlower.setMatrixAt(i, dummy.matrix);
        instFlower.setColorAt(i, flowerCol[i % flowerCol.length]);
    }
    group.add(instFlower);

    // --- G) Painterly Warm Sky Dome with Glowing Storybook Sun & Airy Floating-Island Sky Below ---
    const skyGeo = new THREE.SphereGeometry(140, 32, 20);
    const skyMat = new THREE.ShaderMaterial({
        uniforms: {
            topColor: { value: new THREE.Color('#2894f6') },
            midColor: { value: new THREE.Color('#78ceff') },
            horizonColor: { value: new THREE.Color('#e8f7ff') },
            belowColor: { value: new THREE.Color('#a8dcff') },
            sunDir: { value: new THREE.Vector3(13, 24, 12).normalize() }
        },
        vertexShader: `
            varying vec3 vDir;
            void main() {
                vec4 wp = modelMatrix * vec4(position, 1.0);
                vDir = normalize(wp.xyz);
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
        `,
        fragmentShader: `
            uniform vec3 topColor;
            uniform vec3 midColor;
            uniform vec3 horizonColor;
            uniform vec3 belowColor;
            uniform vec3 sunDir;
            varying vec3 vDir;
            void main() {
                vec3 col;
                if (vDir.y >= -0.05) {
                    float h = clamp(vDir.y + 0.05, 0.0, 1.0);
                    col = mix(horizonColor, midColor, smoothstep(0.0, 0.16, h));
                    col = mix(col, topColor, smoothstep(0.14, 0.62, h));
                } else {
                    float d = clamp(-vDir.y - 0.05, 0.0, 1.0);
                    col = mix(horizonColor, belowColor, smoothstep(0.0, 0.38, d));
                }
                float sunAmt = max(dot(vDir, sunDir), 0.0);
                col += vec3(1.0, 0.94, 0.72) * pow(sunAmt, 12.0) * 0.42;
                col += vec3(1.0, 0.98, 0.86) * smoothstep(0.992, 0.997, sunAmt) * 0.85;
                gl_FragColor = vec4(col, 1.0);
            }
        `,
        side: THREE.BackSide,
        fog: false,
        depthWrite: false
    });
    group.add(new THREE.Mesh(skyGeo, skyMat));

    // Drifting fluffy 3D storybook clouds framed nicely in both eye-level sky AND floating-island overview!
    const cloudMat = new THREE.MeshBasicMaterial({ color: '#fffef8', transparent: true, opacity: 0.96, fog: false });
    const clouds = [];
    for (let i = 0; i < 12; i++) {
        const cg = new THREE.Group();
        const ang = (i / 12) * Math.PI * 2;
        const isHigh = i % 2 === 0;
        const rad = isHigh ? 22 + (i % 3) * 5 : 17 + (i % 3) * 3.5;
        const puffs = [[0, 0, 0, 2.3], [-1.8, -0.28, 0.28, 1.6], [1.9, -0.2, -0.24, 1.7], [0.28, 0.78, -0.28, 1.45]];
        puffs.forEach(([x, y, z, r]) => {
            const m = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), cloudMat);
            m.position.set(x, y, z);
            m.scale.set(1.25, 0.66, 0.95);
            cg.add(m);
        });
        const baseY = isHigh ? (4.6 + (i % 3) * 1.9) : (-3.6 - (i % 3) * 1.8);
        cg.position.set(Math.cos(ang) * rad, baseY, Math.sin(ang) * rad);
        cg.lookAt(0, baseY, 0);
        group.add(cg);
        clouds.push({ g: cg, ang, rad, baseY, spd: 0.014 + (i % 3) * 0.005 });
    }

    // --- G) Ambient Sunlit Pollen Motes & Floating Meadow Leaves ---
    const pollenCount = 72;
    const pollenPos = new Float32Array(pollenCount * 3);
    const pollenMeta = [];
    for (let i = 0; i < pollenCount; i++) {
        const a = rand() * Math.PI * 2;
        const r = rand() * 8.8;
        const x = Math.cos(a) * r;
        const y = 0.6 + rand() * 5.8;
        const z = Math.sin(a) * r;
        pollenPos[i * 3] = x;
        pollenPos[i * 3 + 1] = y;
        pollenPos[i * 3 + 2] = z;
        pollenMeta.push({ x, y, z, phase: rand() * Math.PI * 2, spd: 0.4 + rand() * 0.6 });
    }
    const pollenGeo = new THREE.BufferGeometry();
    const pollenAttr = new THREE.BufferAttribute(pollenPos, 3);
    pollenAttr.setUsage(THREE.DynamicDrawUsage);
    pollenGeo.setAttribute('position', pollenAttr);
    const pollenTex = makePollenTexture();
    const pollenMat = new THREE.PointsMaterial({
        map: pollenTex,
        color: '#fff4a8',
        size: 0.45,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });
    const pollenPoints = new THREE.Points(pollenGeo, pollenMat);
    pollenPoints.frustumCulled = false;
    group.add(pollenPoints);

    // Floating sunlit pastel meadow leaves drifting gently across the breeze
    const leafGeo = new THREE.PlaneGeometry(0.32, 0.18);
    const leafMat = new THREE.MeshToonMaterial({ color: '#ffffff', side: THREE.DoubleSide });
    const leafCount = 24;
    const instLeaves = new THREE.InstancedMesh(leafGeo, leafMat, leafCount);
    const leafColors = ['#9be858', '#ffe46b', '#ff9ec2', '#7ad850'].map(c => new THREE.Color(c));
    const leafMeta = [];
    for (let i = 0; i < leafCount; i++) {
        const a = rand() * Math.PI * 2, r = 1.2 + rand() * 8.2;
        leafMeta.push({ x: Math.cos(a) * r, y: 1.5 + rand() * 6.5, z: Math.sin(a) * r, phase: rand() * 6.28, spd: 0.5 + rand() * 0.5 });
        instLeaves.setColorAt(i, leafColors[i % leafColors.length]);
    }
    group.add(instLeaves);

    return {
        group,
        update(dt, time) {
            // Gentle breeze swaying grass
            instGrass.rotation.x = Math.sin(time * 1.8) * 0.025;
            // Drifting sky clouds
            for (let i = 0; i < clouds.length; i++) {
                const cl = clouds[i];
                cl.ang += cl.spd * dt;
                cl.g.position.set(Math.cos(cl.ang) * cl.rad, cl.baseY + Math.sin(time * 0.6 + i) * 0.35, Math.sin(cl.ang) * cl.rad);
                cl.g.lookAt(0, cl.baseY, 0);
            }
            // Gently drifting sunlit pollen motes
            for (let i = 0; i < pollenCount; i++) {
                const m = pollenMeta[i];
                const ph = time * m.spd + m.phase;
                pollenPos[i * 3] = m.x + Math.sin(ph) * 0.75;
                pollenPos[i * 3 + 1] = 0.5 + ((m.y + time * 0.22 * m.spd) % 6.0);
                pollenPos[i * 3 + 2] = m.z + Math.cos(ph * 0.85) * 0.75;
            }
            pollenAttr.needsUpdate = true;
            // Gently fluttering drifting leaves
            for (let i = 0; i < leafCount; i++) {
                const lm = leafMeta[i];
                const ph = time * lm.spd + lm.phase;
                const y = 7.5 - ((time * 0.45 * lm.spd + lm.y) % 7.0);
                dummy.position.set(lm.x + Math.sin(ph * 1.4) * 1.2, y, lm.z + Math.cos(ph) * 1.2);
                dummy.rotation.set(ph * 1.8, ph * 1.2, Math.sin(ph * 2.2) * 0.8);
                dummy.scale.setScalar(1.0);
                dummy.updateMatrix();
                instLeaves.setMatrixAt(i, dummy.matrix);
            }
            instLeaves.instanceMatrix.needsUpdate = true;
        },
        groundHeightAt() {
            return 0;
        },
        dispose() {
            groundTex.dispose();
            curbTex.dispose();
            pollenTex.dispose();
            group.traverse(m => {
                if (m.geometry) m.geometry.dispose();
                if (m.material) m.material.dispose();
            });
        }
    };
}
