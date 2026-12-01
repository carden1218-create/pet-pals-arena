import * as THREE from 'three';

// Deterministic PRNG so crayon grain and spike layouts never flicker across loads
export function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
        a |= 0;
        a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

// Overlay waxy diagonal crayon strokes + paper tooth speckle onto any 2D canvas
export function applyCrayonGrain(ctx, w, h, {
    seed = 1337,
    strokeAlpha = 0.055,
    lightAlpha = 0.05,
    speckleCount = 2600,
    strokeCount = 900,
} = {}) {
    const rand = mulberry32(seed);
    ctx.save();

    // Diagonal waxy strokes (matches crayon texture in the turnaround refs)
    for (let i = 0; i < strokeCount; i++) {
        const x = rand() * (w + 160) - 80;
        const y = rand() * (h + 160) - 80;
        const len = 18 + rand() * 58;
        const ang = -0.62 + (rand() - 0.5) * 0.24; // ~ -35 deg diagonal
        const lw = 1.0 + rand() * 2.8;
        const isLight = rand() > 0.52;
        ctx.strokeStyle = isLight
            ? `rgba(255, 250, 236, ${(lightAlpha * (0.4 + rand() * 0.9)).toFixed(3)})`
            : `rgba(48, 30, 42, ${(strokeAlpha * (0.4 + rand() * 0.9)).toFixed(3)})`;
        ctx.lineWidth = lw;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
        ctx.stroke();
    }

    // Subtle paper grain tooth
    for (let i = 0; i < speckleCount; i++) {
        const x = rand() * w;
        const y = rand() * h;
        const s = 0.8 + rand() * 1.8;
        const isLight = rand() > 0.5;
        ctx.fillStyle = isLight
            ? `rgba(255, 252, 240, ${(0.05 + rand() * 0.06).toFixed(3)})`
            : `rgba(42, 31, 54, ${(0.03 + rand() * 0.05).toFixed(3)})`;
        ctx.fillRect(x, y, s, s);
    }

    ctx.restore();
}

let _crayonTex = null;
export function getCrayonTexture() {
    if (_crayonTex) return _crayonTex;
    // Matte printed-comic paper grain + crisp subtle Ben-Day micro-tooth (no blurry smear)
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fcfaf2';
    ctx.fillRect(0, 0, 256, 256);

    const rand = mulberry32(4242);
    // Subtle printed paper speckling & light ink-pen hatch tooth
    for (let i = 0; i < 180; i++) {
        const x = rand() * 256;
        const y = rand() * 256;
        const len = 8 + rand() * 18;
        const ang = -0.78 + (rand() - 0.5) * 0.14;
        ctx.strokeStyle = rand() > 0.45 ? 'rgba(18, 16, 22, 0.032)' : 'rgba(255, 252, 240, 0.04)';
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
        ctx.stroke();
    }
    for (let i = 0; i < 650; i++) {
        const x = rand() * 256;
        const y = rand() * 256;
        ctx.fillStyle = rand() > 0.5 ? 'rgba(18, 16, 22, 0.025)' : 'rgba(255, 252, 242, 0.035)';
        ctx.fillRect(x, y, 1.2, 1.2);
    }

    _crayonTex = new THREE.CanvasTexture(canvas);
    _crayonTex.wrapS = _crayonTex.wrapT = THREE.RepeatWrapping;
    _crayonTex.repeat.set(2, 2);
    _crayonTex.colorSpace = THREE.SRGBColorSpace;
    return _crayonTex;
}

let _gradTex = null;
export function getGradientMap() {
    if (_gradTex) return _gradTex;
    // Bright airy sunny 2-tone comic cel ramp: luminous sunlit side vs light sky-tinted shadow side (never heavy dark gray!)
    const data = new Uint8Array([168, 255]);
    _gradTex = new THREE.DataTexture(data, 2, 1, THREE.RedFormat);
    _gradTex.magFilter = _gradTex.minFilter = THREE.NearestFilter;
    _gradTex.generateMipmaps = false;
    _gradTex.needsUpdate = true;
    return _gradTex;
}

export function makeToonMaterial(color, opts = {}) {
    const { grain = true, isEye = false, rim = !isEye, ...rest } = opts;
    const mat = new THREE.MeshToonMaterial({
        color: new THREE.Color(color),
        gradientMap: getGradientMap(),
        map: rest.map !== undefined ? rest.map : (grain ? getCrayonTexture() : null),
        ...rest,
    });
    if (rim && !isEye) {
        // Sunny Comic 2-Tone Cel Shader: bright warm golden sunlight highlight on lit side; clean cool-indigo halftone/hatching ONLY inside shadows!
        mat.onBeforeCompile = (shader) => {
            shader.vertexShader = 'varying vec3 vComicWorldN;\n' + shader.vertexShader;
            shader.vertexShader = shader.vertexShader.replace(
                '#include <beginnormal_vertex>',
                `#include <beginnormal_vertex>
                vComicWorldN = normalize( mat3( modelMatrix ) * objectNormal );`
            );
            shader.fragmentShader = 'varying vec3 vComicWorldN;\n' + shader.fragmentShader;
            shader.fragmentShader = shader.fragmentShader.replace(
                '#include <dithering_fragment>',
                `
                vec3 wN = normalize( vComicWorldN );
                float sunNL = dot( wN, normalize( vec3( 0.52, 0.74, 0.42 ) ) );
                // 1. Bright warm golden sunlight kiss on top/lit side (airy & sunny, NEVER grayed!)
                float sunHi = smoothstep( 0.56, 0.68, sunNL );
                gl_FragColor.rgb += vec3( 0.14, 0.11, 0.03 ) * sunHi;
                // 2. Light, airy sky-blue/periwinkle shadow halftone & ink hatching strictly INSIDE the shadow side!
                float inShadow = 1.0 - smoothstep( 0.04, 0.16, sunNL );
                float deepShadow = 1.0 - smoothstep( -0.26, -0.06, sunNL );
                vec2 hUV = mat2( 0.7071, -0.7071, 0.7071, 0.7071 ) * ( gl_FragCoord.xy * 0.22 );
                float hDot = 1.0 - smoothstep( 0.17, 0.24, length( fract( hUV ) - 0.5 ) );
                float hatch1 = 1.0 - smoothstep( 0.0, 0.14, abs( fract( ( gl_FragCoord.x + gl_FragCoord.y ) * 0.14 ) - 0.5 ) );
                float shadeAmt = clamp( inShadow * ( 0.10 + hDot * 0.20 ) + deepShadow * hatch1 * 0.26, 0.0, 0.38 );
                gl_FragColor.rgb *= mix( vec3( 1.0 ), vec3( 0.72, 0.78, 0.95 ), shadeAmt );
                #include <dithering_fragment>
                `
            );
        };
        mat.customProgramCacheKey = () => 'comic-sun-cel-v5';
    }
    mat.userData.origCol = mat.color.getHex();
    if (isEye) mat.isEye = true;
    return mat;
}

export function makePaintedTexture(w, h, drawFn, grainOpts = {}) {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    drawFn(ctx, w, h);
    if (grainOpts !== false) {
        applyCrayonGrain(ctx, w, h, grainOpts);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
}

export function makePaintedToonMaterial(w, h, drawFn, opts = {}) {
    const { grainOpts = {}, ...matOpts } = opts;
    const tex = makePaintedTexture(w, h, drawFn, grainOpts);
    return makeToonMaterial('#ffffff', { map: tex, ...matOpts });
}

// Welds vertex normals by quantized position so inverted-hull outlines on cones,
// extruded shapes, and beveled pieces stay continuous without splitting at hard edges.
export function buildSmoothOutlineGeometry(srcGeo) {
    const geo = srcGeo.clone();
    const pos = geo.attributes.position;
    if (!pos) return geo;
    geo.computeVertexNormals();
    const norm = geo.attributes.normal;
    const accum = new Map();
    const keyOf = (i) =>
        `${Math.round(pos.getX(i) * 2000)},${Math.round(pos.getY(i) * 2000)},${Math.round(pos.getZ(i) * 2000)}`;

    for (let i = 0; i < pos.count; i++) {
        const k = keyOf(i);
        let a = accum.get(k);
        if (!a) {
            a = [0, 0, 0];
            accum.set(k, a);
        }
        a[0] += norm.getX(i);
        a[1] += norm.getY(i);
        a[2] += norm.getZ(i);
    }
    for (let i = 0; i < pos.count; i++) {
        const a = accum.get(keyOf(i));
        const len = Math.hypot(a[0], a[1], a[2]) || 1;
        norm.setXYZ(i, a[0] / len, a[1] / len, a[2] / len);
    }
    norm.needsUpdate = true;
    return geo;
}

export function addOutline(mesh, thickness = 0.048, color = '#0b0a0d', opts = {}) {
    const inkColor = (color === '#2a1f36' || color === '#241733') ? '#0b0a0d' : color;
    const thick = thickness * 1.15;
    const mat = new THREE.MeshBasicMaterial({
        color: inkColor,
        side: THREE.BackSide,
    });
    mat.userData.origCol = mat.color.getHex();
    mat.userData.uThick = { value: thick };
    mat.isEye = true; // Prevent status tints from recoloring dark ink outlines
    mat.onBeforeCompile = (shader) => {
        shader.uniforms.uThick = mat.userData.uThick;
        shader.vertexShader = 'uniform float uThick;\n' + shader.vertexShader;
        shader.vertexShader = shader.vertexShader.replace(
            '#include <begin_vertex>',
            'vec3 transformed = position + normalize(normal) * uThick;'
        );
    };
    mat.customProgramCacheKey = () => 'comic-outline-v1';
    const outlineGeo = opts.smooth ? buildSmoothOutlineGeometry(mesh.geometry) : mesh.geometry;
    const outline = new THREE.Mesh(outlineGeo, mat);
    outline.castShadow = false;
    outline.receiveShadow = false;
    outline.raycast = () => {};
    outline.matrixAutoUpdate = false;
    mesh.add(outline);
    return outline;
}

const _sharedInkEdgeMat = new THREE.LineBasicMaterial({ color: 0x0b0a0d });
/** Adds crisp pure-black internal crease/panel comic ink lines onto any mesh */
export function addInkEdges(mesh, thresholdDeg = 28, color = null) {
    if (!mesh || !mesh.geometry) return null;
    const edges = new THREE.EdgesGeometry(mesh.geometry, thresholdDeg);
    const mat = color ? new THREE.LineBasicMaterial({ color }) : _sharedInkEdgeMat;
    const lines = new THREE.LineSegments(edges, mat);
    lines.raycast = () => {};
    mesh.add(lines);
    return lines;
}

// Smooth spline interpolation over control points [[t, rx, rz, zOff], ...]
function sampleProfile(pts, t) {
    const clamped = Math.max(0, Math.min(1, t));
    const n = pts.length;
    let i = 0;
    while (i < n - 2 && clamped > pts[i + 1][0]) i++;
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[Math.min(n - 1, i + 1)];
    const p3 = pts[Math.min(n - 1, i + 2)];
    const span = Math.max(1e-5, p2[0] - p1[0]);
    const u = Math.max(0, Math.min(1, (clamped - p1[0]) / span));

    const catmull = (v0, v1, v2, v3) => {
        const u2 = u * u;
        const u3 = u2 * u;
        return 0.5 * (
            (2 * v1) +
            (-v0 + v2) * u +
            (2 * v0 - 5 * v1 + 4 * v2 - v3) * u2 +
            (-v0 + 3 * v1 - 3 * v2 + v3) * u3
        );
    };

    const y = catmull(p0[1], p1[1], p2[1], p3[1]);
    const rx = Math.max(0, catmull(p0[2], p1[2], p2[2], p3[2]));
    const rz = Math.max(0, catmull(p0[3], p1[3], p2[3], p3[3]));
    const zOff = catmull(p0[4] || 0, p1[4] || 0, p2[4] || 0, p3[4] || 0);
    return { y, rx, rz, zOff };
}

/**
 * Builds a closed, smoothly sculpted body mesh with seamless UV mapping:
 * - u = 0.5 is dead-center front (+Z)
 * - u = 0.0 / 1.0 meet at center back (-Z)
 * - v = 0 is bottom pole, v = 1 is top pole
 *
 * profilePts: array of [t, y, rx, rz, zOff?] from t=0 (bottom pole, rx=rz=0) to t=1 (top pole, rx=rz=0).
 * deform(phi, t, p): optional per-vertex tweak in-place on Vector3 p (e.g. pepper lobes, snout).
 */
export function createSculptedBody({
    profilePts,
    deform = null,
    segU = 52,
    segV = 36,
    material,
    outlineThickness = 0.048,
    outlineColor = '#0b0a0d',
}) {
    function evalPoint(phi, t) {
        const s = sampleProfile(profilePts, t);
        const sp = Math.sin(phi);
        const cp = Math.cos(phi);
        const p = new THREE.Vector3(sp * s.rx, s.y, cp * s.rz + s.zOff);
        if (deform) deform(phi, t, p);
        return p;
    }

    function surfaceAt(phi, t) {
        const tc = Math.max(0.002, Math.min(0.998, t));
        const p = evalPoint(phi, tc);
        const epsU = 0.004;
        const epsV = 0.004;
        const pU = evalPoint(phi + epsU, tc).sub(evalPoint(phi - epsU, tc));
        const pV = evalPoint(phi, Math.min(0.999, tc + epsV)).sub(evalPoint(phi, Math.max(0.001, tc - epsV)));
        const normal = new THREE.Vector3().crossVectors(pU, pV).normalize();
        if (normal.lengthSq() < 0.1) normal.set(0, tc > 0.5 ? 1 : -1, 0);
        const tangentU = pU.normalize();
        const tangentV = new THREE.Vector3().crossVectors(normal, tangentU).normalize();
        return { pos: p, normal, tangentU, tangentV };
    }

    const verts = [];
    const uvs = [];
    const normals = [];
    const indices = [];

    for (let iv = 0; iv <= segV; iv++) {
        const v = iv / segV;
        for (let iu = 0; iu <= segU; iu++) {
            const u = iu / segU;
            const phi = (u - 0.5) * Math.PI * 2; // u=0.5 -> phi=0 (+Z front)
            const p = evalPoint(phi, v);
            verts.push(p.x, p.y, p.z);
            uvs.push(u, v);

            if (iv === 0) {
                normals.push(0, -1, 0);
            } else if (iv === segV) {
                normals.push(0, 1, 0);
            } else {
                const s = surfaceAt(phi, v);
                normals.push(s.normal.x, s.normal.y, s.normal.z);
            }
        }
    }

    const stride = segU + 1;
    for (let iv = 0; iv < segV; iv++) {
        for (let iu = 0; iu < segU; iu++) {
            const a = iv * stride + iu;
            const b = a + 1;
            const c = a + stride + 1;
            const d = a + stride;
            indices.push(a, b, c, a, c, d);
        }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);

    const mesh = new THREE.Mesh(geo, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    if (outlineThickness > 0) {
        addOutline(mesh, outlineThickness, outlineColor);
    }

    return { mesh, surfaceAt, evalPoint };
}

/**
 * Creates a curved eye decal mesh inside a pivot Group centered at the eye's surface point.
 * Scaling the returned Group's `scale.y` to 0.1 blinks cleanly around the eye center!
 */
export function createCurvedEye({
    body,
    phi,
    v,
    rx = 0.15,
    ry = 0.16,
    lift = 0.014,
    curve = 0.45,
    drawFn,
}) {
    const surf = body.surfaceAt(phi, v);
    const pivot = new THREE.Group();
    pivot.position.copy(surf.pos).addScaledVector(surf.normal, lift);

    // Orient local +Z along surface normal, local +Y toward world up projected onto tangent plane
    const zAxis = surf.normal.clone().normalize();
    const worldUp = new THREE.Vector3(0, 1, 0);
    const xAxis = new THREE.Vector3().crossVectors(worldUp, zAxis);
    if (xAxis.lengthSq() < 1e-4) xAxis.set(1, 0, 0);
    else xAxis.normalize();
    const yAxis = new THREE.Vector3().crossVectors(zAxis, xAxis).normalize();

    const rotMat = new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis);
    pivot.quaternion.setFromRotationMatrix(rotMat);

    // Build a curved quad grid conforming gently back into the body so side views stay flush
    const segs = 10;
    const verts = [];
    const uvs = [];
    const indices = [];
    for (let iy = 0; iy <= segs; iy++) {
        const ty = (iy / segs) * 2 - 1;
        for (let ix = 0; ix <= segs; ix++) {
            const tx = (ix / segs) * 2 - 1;
            const lx = tx * rx;
            const ly = ty * ry;
            const r2 = tx * tx + ty * ty;
            // Subtle backward wrap around the rounded toy surface
            const lz = -r2 * curve * Math.max(rx, ry) * 0.28;
            verts.push(lx, ly, lz);
            uvs.push(ix / segs, iy / segs);
        }
    }
    const stride = segs + 1;
    for (let iy = 0; iy < segs; iy++) {
        for (let ix = 0; ix < segs; ix++) {
            const a = iy * stride + ix;
            const b = a + 1;
            const c = a + stride + 1;
            const d = a + stride;
            indices.push(a, b, c, a, c, d);
        }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();

    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, 256, 256);
    drawFn(ctx, 256, 256);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;

    const mat = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        alphaTest: 0.08,
        depthWrite: true,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4,
    });
    mat.isEye = true;
    mat.userData.origCol = 0xffffff;

    const disc = new THREE.Mesh(geo, mat);
    disc.castShadow = false;
    disc.receiveShadow = false;
    pivot.add(disc);
    return pivot;
}

/**
 * Helper to draw a soft crayon-filled circle/oval on a 2D canvas.
 */
export function drawOval(ctx, cx, cy, rx, ry, fill, stroke = null, lineWidth = 0) {
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    if (fill) {
        ctx.fillStyle = fill;
        ctx.fill();
    }
    if (stroke && lineWidth > 0) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = lineWidth;
        ctx.stroke();
    }
    ctx.restore();
}

/**
 * Builds a chunky, flat-bottomed stubby toy foot whose bottom rests at local y = -0.08
 * (so when models.js places foot.position.y = 0.08 in idle, the foot stands cleanly at y = 0).
 */
export function makeStubbyFootMesh(color, {
    rx = 0.145,
    ry = 0.105,
    rz = 0.165,
    outline = 0.036,
    matOpts = {},
} = {}) {
    const geo = new THREE.SphereGeometry(1, 16, 12);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
        let x = pos.getX(i) * rx;
        let y = pos.getY(i) * ry;
        let z = pos.getZ(i) * rz;
        // Flatten underside gently so feet plant firmly on the ground
        if (y < -ry * 0.45) {
            y = -ry * 0.45 + (y + ry * 0.45) * 0.45;
        }
        // Shift so lowest point is around local y = -0.08
        y += (-0.08 + ry * 0.7);
        pos.setXYZ(i, x, y, z);
    }
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, makeToonMaterial(color, matOpts));
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    if (outline > 0) addOutline(mesh, outline);
    return mesh;
}

/**
 * Creates an extruded flat shape centered on Z=0 with small smooth bevels so
 * outlines look crisp and chunky from all angles (great for lightning bolt, leaves, tails).
 */
export function makeExtrudedShape(shape, {
    depth = 0.08,
    bevelThickness = 0.02,
    bevelSize = 0.018,
    bevelSegments = 2,
    curveSegments = 16,
    color = '#ffffff',
    material = null,
    outline = 0.038,
} = {}) {
    const geo = new THREE.ExtrudeGeometry(shape, {
        depth,
        bevelEnabled: bevelThickness > 0,
        bevelThickness,
        bevelSize,
        bevelSegments,
        curveSegments,
    });
    geo.translate(0, 0, -depth * 0.5);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, material || makeToonMaterial(color));
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    if (outline > 0) addOutline(mesh, outline, '#2a1f36', { smooth: true });
    return mesh;
}

/**
 * Builds a plump 3D teardrop leaf mesh (with stem base at origin, pointing +Y).
 */
export function makePlumpLeaf({
    width = 0.24,
    length = 0.36,
    thickness = 0.09,
    color = '#6ba353',
    outline = 0.034,
} = {}) {
    const geo = new THREE.SphereGeometry(1, 14, 12);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
        const ux = pos.getX(i);
        const uy = pos.getY(i); // -1..1
        const uz = pos.getZ(i);
        const t = (uy + 1) * 0.5; // 0 at base, 1 at tip
        // Leaf width profile: narrow base, plump upper-middle, softly rounded tip
        const wFactor = Math.sin(Math.pow(t, 0.72) * Math.PI);
        const x = ux * width * 0.5 * (0.25 + 0.85 * wFactor);
        const y = t * length;
        const z = uz * thickness * 0.5 * (0.35 + 0.75 * wFactor) + Math.sin(t * Math.PI) * 0.02;
        pos.setXYZ(i, x, y, z);
    }
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, makeToonMaterial(color));
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    if (outline > 0) addOutline(mesh, outline, '#2a1f36', { smooth: true });
    return mesh;
}

/**
 * Builds a smooth curved tube with tapered radius along a CatmullRomCurve3, closed cleanly at ends.
 */
export function makeTaperedStem(points, {
    rStart = 0.08,
    rEnd = 0.06,
    tubularSegs = 16,
    radialSegs = 12,
    color = '#368846',
    outline = 0.036,
    capTop = true,
} = {}) {
    const curve = new THREE.CatmullRomCurve3(points);
    const frames = curve.computeFrenetFrames(tubularSegs, false);
    const verts = [];
    const uvs = [];
    const indices = [];

    for (let i = 0; i <= tubularSegs; i++) {
        const t = i / tubularSegs;
        const center = curve.getPointAt(t);
        const N = frames.normals[i];
        const B = frames.binormals[i];
        // Slight bulge near very tip for chunky cartoon stem look
        let r = THREE.MathUtils.lerp(rStart, rEnd, t);
        if (capTop && t > 0.9) {
            const ct = (t - 0.9) / 0.1;
            r *= Math.sqrt(Math.max(0.02, 1 - ct * ct * 0.65));
        }
        for (let j = 0; j <= radialSegs; j++) {
            const ang = (j / radialSegs) * Math.PI * 2;
            const c = Math.cos(ang);
            const s = Math.sin(ang);
            const vx = center.x + r * (c * N.x + s * B.x);
            const vy = center.y + r * (c * N.y + s * B.y);
            const vz = center.z + r * (c * N.z + s * B.z);
            verts.push(vx, vy, vz);
            uvs.push(j / radialSegs, t);
        }
    }

    const stride = radialSegs + 1;
    for (let i = 0; i < tubularSegs; i++) {
        for (let j = 0; j < radialSegs; j++) {
            const a = i * stride + j;
            const b = a + stride;
            const c = b + 1;
            const d = a + 1;
            indices.push(a, d, b, b, d, c);
        }
    }

    // Close top dome cleanly (outward winding)
    if (capTop) {
        const tipCenter = curve.getPointAt(1);
        const tangent = curve.getTangentAt(1);
        const tipIdx = verts.length / 3;
        const tipPos = tipCenter.clone().addScaledVector(tangent, rEnd * 0.45);
        verts.push(tipPos.x, tipPos.y, tipPos.z);
        uvs.push(0.5, 1);
        const ringStart = tubularSegs * stride;
        for (let j = 0; j < radialSegs; j++) {
            indices.push(ringStart + j, ringStart + j + 1, tipIdx);
        }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();

    const mesh = new THREE.Mesh(geo, makeToonMaterial(color));
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    if (outline > 0) addOutline(mesh, outline, '#2a1f36', { smooth: true });
    return mesh;
}

/**
 * Helper to draw the signature crayon highlight blob (soft pale diagonal smudge on upper-left).
 */
export function drawCrayonHighlight(ctx, x, y, rx, ry, rot = -0.5, alpha = 0.42) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.fillStyle = `rgba(255, 250, 235, ${alpha})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
}

/**
 * Draws the shared wavy cream face/belly patch used by Chili, Coco, and Taro.
 * Centered at u = 0.5 (x = W * 0.5).
 */
export function drawWavyFacePatch(ctx, W, H, {
    fill = '#f5e7ca',
    shadowFill = '#e5d4b2',
    topY = 0.51,     // Canvas Y fraction of the dip between eyes
    eyeArcY = 0.43,  // Canvas Y fraction of top of eye arches
    bottomY = 0.87,  // Canvas Y fraction of bottom of cream patch
    halfW = 0.185,   // Half-width in U fraction
    eyeUOff = 0.082, // U offset of eye centers
    eyeR = 0.056,    // Radius of cream eye rings in U
    blushColor = '#d6938f',
    blushY = 0.565,
    blushUOff = 0.132,
    blushRx = 0.032,
    blushRy = 0.030,
    hasShadowBand = true,
} = {}) {
    const cx = W * 0.5;
    const yDip = H * topY;
    const yBot = H * bottomY;
    const hw = W * halfW;

    ctx.save();
    ctx.fillStyle = fill;

    // Main lower belly/cheek bowl
    ctx.beginPath();
    ctx.moveTo(cx - hw, H * (topY + 0.09));
    ctx.bezierCurveTo(
        cx - hw * 1.08, H * (topY + 0.25),
        cx - hw * 0.78, yBot,
        cx, yBot
    );
    ctx.bezierCurveTo(
        cx + hw * 0.78, yBot,
        cx + hw * 1.08, H * (topY + 0.25),
        cx + hw, H * (topY + 0.09)
    );
    // Wavy upper contour curving up around right eye, dipping in middle 'w', up around left eye
    ctx.bezierCurveTo(
        cx + hw * 0.92, H * (eyeArcY - 0.02),
        cx + W * (eyeUOff - 0.035), H * (eyeArcY - 0.01),
        cx + W * 0.032, yDip + H * 0.012
    );
    // Cute rounded nose-bridge bump in the middle
    ctx.quadraticCurveTo(cx + W * 0.016, yDip + H * 0.034, cx, yDip + H * 0.004);
    ctx.quadraticCurveTo(cx - W * 0.016, yDip + H * 0.034, cx - W * 0.032, yDip + H * 0.012);
    ctx.bezierCurveTo(
        cx - W * (eyeUOff - 0.035), H * (eyeArcY - 0.01),
        cx - hw * 0.92, H * (eyeArcY - 0.02),
        cx - hw, H * (topY + 0.09)
    );
    ctx.closePath();
    ctx.fill();
    // Crisp hand-inked comic contour around the face mask so pet faces pop clearly from top-down camera!
    ctx.strokeStyle = '#16141a';
    ctx.lineWidth = Math.max(4, W * 0.0055);
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Ensure crisp cream circles right behind each eye so eye borders always sit cleanly on cream
    const erX = W * eyeR;
    const erY = H * eyeR * 1.95;
    drawOval(ctx, cx - W * eyeUOff, H * (eyeArcY + 0.068), erX, erY, fill);
    drawOval(ctx, cx + W * eyeUOff, H * (eyeArcY + 0.068), erX, erY, fill);

    // Soft bottom shadow crescent inside the cream belly
    if (hasShadowBand) {
        ctx.save();
        ctx.clip();
        ctx.fillStyle = shadowFill;
        ctx.beginPath();
        ctx.ellipse(cx, yBot + H * 0.02, hw * 1.05, H * 0.09, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    // Pink blush ovals on outer cheeks
    if (blushColor) {
        drawOval(ctx, cx - W * blushUOff, H * blushY, W * blushRx, H * blushRy, blushColor);
        drawOval(ctx, cx + W * blushUOff, H * blushY, W * blushRx, H * blushRy, blushColor);
    }

    ctx.restore();
}

/**
 * Builds a chunky stubby quadruped leg whose pivot is near the upper hip/shoulder
 * and whose flat-rounded paw bottom rests cleanly at world y = 0 when placed at y = hipY.
 */
export function makeQuadLegMesh(color, {
    hipY = 0.24,
    radiusTop = 0.135,
    radiusBot = 0.115,
    outline = 0.042,
    pawStretchZ = 1.18,
    matOpts = {},
} = {}) {
    const geo = new THREE.SphereGeometry(1, 14, 12);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
        const ux = pos.getX(i);
        const uy = pos.getY(i); // -1..1
        const uz = pos.getZ(i);
        const t = (uy + 1) * 0.5; // 0 at paw sole, 1 at top hip
        const r = THREE.MathUtils.lerp(radiusBot, radiusTop, Math.pow(t, 0.7));
        let x = ux * r;
        let z = uz * r * (t < 0.45 ? pawStretchZ : 1.0);
        // Span vertically from local y = -hipY (sole at world y=0) up to +0.08 (tucked into torso)
        let y = THREE.MathUtils.lerp(-hipY, 0.08, t);
        if (t < 0.16) {
            // Flatten sole gently so paws sit planted cleanly on the ground
            y = -hipY + t * 0.12;
        }
        pos.setXYZ(i, x, y, z);
    }
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, makeToonMaterial(color, matOpts));
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    if (outline > 0) addOutline(mesh, outline);
    return mesh;
}

/**
 * Paints extra visible waxy diagonal crayon shading strokes specifically across the back/sides
 * (u near 0..0.32 and 0.68..1.0) so backs look hand-colored and richly textured!
 */
export function drawBackCrayonHatch(ctx, W, H, {
    seed = 777,
    darkColor = 'rgba(42, 24, 38, 0.13)',
    lightColor = 'rgba(255, 250, 232, 0.15)',
    count = 360,
} = {}) {
    const rand = mulberry32(seed);
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 0; i < count; i++) {
        // Focus strokes on back & flanks (u in [0..0.34] or [0.66..1.0])
        const leftHalf = rand() > 0.5;
        const u = leftHalf ? rand() * 0.34 : 0.66 + rand() * 0.34;
        const x = u * W;
        const y = (0.12 + rand() * 0.76) * H;
        const len = 26 + rand() * 68;
        const ang = -0.58 + (rand() - 0.5) * 0.25;
        ctx.strokeStyle = rand() > 0.48 ? darkColor : lightColor;
        ctx.lineWidth = 2.2 + rand() * 3.8;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
        ctx.stroke();
    }
    ctx.restore();
}
