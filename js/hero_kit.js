import * as THREE from 'three';

let _crayonTex = null;
export function getCrayonTexture() {
    if (_crayonTex) return _crayonTex;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = 'rgba(0,0,0,0.07)';
    ctx.lineWidth = 1.2;
    for (let i = -256; i < 512; i += 5) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i - 128, 256); ctx.stroke();
    }
    _crayonTex = new THREE.CanvasTexture(canvas);
    _crayonTex.wrapS = _crayonTex.wrapT = THREE.RepeatWrapping;
    _crayonTex.repeat.set(2, 2);
    _crayonTex.colorSpace = THREE.SRGBColorSpace;
    return _crayonTex;
}

let _gradTex = null;
function getGradientMap() {
    if (_gradTex) return _gradTex;
    const data = new Uint8Array([110, 185, 255]);
    _gradTex = new THREE.DataTexture(data, 3, 1, THREE.RedFormat);
    _gradTex.magFilter = _gradTex.minFilter = THREE.NearestFilter;
    _gradTex.needsUpdate = true;
    return _gradTex;
}

export function makeToonMaterial(color, opts = {}) {
    const mat = new THREE.MeshToonMaterial({
        color: new THREE.Color(color),
        gradientMap: getGradientMap(),
        map: opts.grain !== false ? getCrayonTexture() : null,
        ...opts
    });
    mat.userData.origCol = mat.color.getHex();
    return mat;
}

export function addOutline(mesh, thickness = 0.025, color = '#2a1f36') {
    const mat = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide });
    mat.onBeforeCompile = (shader) => {
        shader.vertexShader = shader.vertexShader.replace(
            '#include <begin_vertex>',
            `vec3 transformed = position + normal * ${thickness.toFixed(4)};`
        );
    };
    const outline = new THREE.Mesh(mesh.geometry, mat);
    outline.castShadow = outline.receiveShadow = false;
    outline.matrixAutoUpdate = false; 
    mesh.add(outline);
    return outline;
}

export function shapeBody({ w = 1, h = 1.2, d = 1, color, pear = 0.15, lobes = 0, lobeAmp = 0 }) {
    const geo = new THREE.SphereGeometry(0.5, 48, 32);
    const pos = geo.attributes.position;
    const baseHeight = 0.04;
    
    function surfaceRaw(u, vFrac) {
        const phi = u * Math.PI * 2;
        const theta = (1 - vFrac) * Math.PI;
        let r = 1.0 + (1 - vFrac) * pear;
        if (vFrac < 0.1) r *= (0.5 + vFrac * 5);
        if (lobes > 0) r *= (1 + lobeAmp * Math.cos(phi * lobes));
        return new THREE.Vector3(
            Math.sin(theta) * Math.sin(phi) * w * 0.5 * r,
            vFrac * h + baseHeight,
            Math.sin(theta) * Math.cos(phi) * d * 0.5 * r
        );
    }

    const surface = (u, vFrac) => {
        const p = surfaceRaw(u, vFrac);
        const eps = 0.005;
        const pU = surfaceRaw(u + eps, vFrac);
        const pV = surfaceRaw(u, vFrac + eps);
        const normal = new THREE.Vector3().crossVectors(pU.clone().sub(p), pV.clone().sub(p)).normalize();
        if (normal.length() < 0.5) normal.set(0,1,0);
        return { pos: p, normal };
    };

    const v3 = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
        v3.fromBufferAttribute(pos, i);
        let u = Math.atan2(v3.x, v3.z) / (Math.PI * 2);
        if (u < 0) u += 1;
        const vFrac = (v3.y + 0.5);
        const s = surface(u, vFrac);
        pos.setXYZ(i, s.pos.x, s.pos.y, s.pos.z);
    }
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, makeToonMaterial(color));
    mesh.castShadow = mesh.receiveShadow = true;
    addOutline(mesh);
    return { mesh, surface };
}

export const KIT = {
    place(obj, body, u, v, outward = 0.035, rot = 0) {
        const s = body.surface(u, v);
        obj.position.copy(s.pos).add(s.normal.clone().multiplyScalar(outward));
        obj.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1), s.normal);
        if (rot) obj.rotateZ(rot);
    },
    surfacePatch(body, uCenter, vCenter, uExtent, vExtent, color, outward = 0.012) {
        const geo = new THREE.CircleGeometry(1, 32);
        const pos = geo.attributes.position;
        const v3 = new THREE.Vector3();
        for (let i = 0; i < pos.count; i++) {
            v3.fromBufferAttribute(pos, i);
            const u = uCenter + v3.x * uExtent;
            const v = vCenter + v3.y * vExtent;
            const s = body.surface(u, v);
            pos.setXYZ(i, s.pos.x + s.normal.x * outward, s.pos.y + s.normal.y * outward, s.pos.z + s.normal.z * outward);
        }
        geo.computeVertexNormals();
        const mat = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
        return new THREE.Mesh(geo, mat);
    },
    eye({ iris = '#3bb273', size = 0.17 }) {
        const g = new THREE.Group();
        const createDisc = (r, col, z, offset) => {
            const m = new THREE.MeshBasicMaterial({ color: col, depthWrite: true, polygonOffset: true, polygonOffsetFactor: offset, polygonOffsetUnits: 1 });
            const mesh = new THREE.Mesh(new THREE.CircleGeometry(r, 24), m);
            mesh.position.z = z;
            return mesh;
        };
        g.add(createDisc(size, '#2a1f36', 0, -2));
        g.add(createDisc(size * 0.82, iris, 0.005, -3));
        g.add(createDisc(size * 0.45, '#000', 0.01, -4));
        const h1 = createDisc(size * 0.22, '#fff', 0.015, -5);
        h1.position.set(size * 0.35, size * 0.35, 0.015);
        const h2 = createDisc(size * 0.1, '#fff', 0.015, -5);
        h2.position.set(-size * 0.25, -size * 0.25, 0.015);
        g.add(h1, h2);
        return g;
    },
    blush() {
        const m = new THREE.Mesh(new THREE.CircleGeometry(0.08, 16), new THREE.MeshBasicMaterial({ color: '#ff99aa', transparent: true, opacity: 0.6, depthWrite: false }));
        m.scale.set(1.5, 0.8, 1);
        return m;
    },
    mouth(w = 0.12) {
        const c = new THREE.QuadraticBezierCurve3(new THREE.Vector3(-w,0,0), new THREE.Vector3(0,-w*0.6,0), new THREE.Vector3(w,0,0));
        return new THREE.Mesh(new THREE.TubeGeometry(c, 8, 0.015, 8, false), new THREE.MeshBasicMaterial({ color: '#2a1f36' }));
    },
    foot(color) {
        const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.08, 4, 10), makeToonMaterial(color));
        m.rotation.x = Math.PI / 2; addOutline(m); return m;
    },
    leaf(color, scale=1) {
        const s = new THREE.Shape();
        s.moveTo(0,0); s.bezierCurveTo(0.2,0.2, 0.2,0.5, 0,0.7); s.bezierCurveTo(-0.2,0.5, -0.2,0.2, 0,0);
        const g = new THREE.ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: false });
        const m = new THREE.Mesh(g, makeToonMaterial(color));
        m.scale.set(scale, scale, scale); addOutline(m); return m;
    },
    bolt(color) {
        const s = new THREE.Shape();
        s.moveTo(0,0); s.lineTo(0.3, 0.4); s.lineTo(0.1, 0.4); s.lineTo(0.4, 1.0); s.lineTo(-0.1, 0.5); s.lineTo(0.1, 0.5); s.closePath();
        const g = new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: false });
        const m = new THREE.Mesh(g, makeToonMaterial(color));
        addOutline(m); return m;
    }
};
