import * as THREE from 'three';
import {
    makeToonMaterial,
    makeTaperedStem,
    makePlumpLeaf,
    buildSmoothOutlineGeometry,
    addInkEdges,
    applyCrayonGrain
} from './hero_kit.js';

/**
 * 萌宠决斗场 · Pet Pals Arena — Crafted 3D Comic-Book MOBA Models & Animation Rigs
 * Bold pure-black #0b0a0d ink outlines, internal EdgesGeometry panel seams, hard 2-tone cel shading
 * with Ben-Day halftone & ink hatching in shadows, and zero placeholder primitives!
 */

const INK = 0x0b0a0d;

// --- Shared Cached 2-Tone Comic Gradient, Single-Program Normal Outlines & Inked Panel Textures ---
let _gradMap = null;
let _texCache = null;
const _outlineMatCache = new Map();

function getGradientMap() {
    if (_gradMap) return _gradMap;
    // Crisp 2-tone comic cel ramp
    const data = new Uint8Array([140, 255]);
    _gradMap = new THREE.DataTexture(data, 2, 1, THREE.RedFormat);
    _gradMap.minFilter = THREE.NearestFilter;
    _gradMap.magFilter = THREE.NearestFilter;
    _gradMap.needsUpdate = true;
    return _gradMap;
}

/** Single-shader cached normal-extruded pure-black comic outline (zero SwiftShader lag!) */
function getOutlineMaterial(thickness = 0.044) {
    const thick = thickness * 1.16;
    const key = Math.round(thick * 1000);
    if (_outlineMatCache.has(key)) return _outlineMatCache.get(key);
    const mat = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
    mat.userData.uThick = { value: thick };
    mat.onBeforeCompile = (shader) => {
        shader.uniforms.uThick = mat.userData.uThick;
        shader.vertexShader = 'uniform float uThick;\n' + shader.vertexShader;
        shader.vertexShader = shader.vertexShader.replace(
            '#include <begin_vertex>',
            'vec3 transformed = position + normalize(normal) * uThick;'
        );
    };
    mat.customProgramCacheKey = () => 'moba_smooth_outline_v1';
    _outlineMatCache.set(key, mat);
    return mat;
}

function addSmoothOutline(mesh, thickness = 0.042, weldNormals = false) {
    if (!thickness || thickness <= 0) return null;
    const geo = weldNormals ? buildSmoothOutlineGeometry(mesh.geometry) : mesh.geometry;
    const outline = new THREE.Mesh(geo, getOutlineMaterial(thickness));
    outline.castShadow = false;
    outline.receiveShadow = false;
    outline.raycast = () => {};
    mesh.add(outline);
    return outline;
}

function makeCanvasTex(size, drawFn, grain = true) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const ctx = c.getContext('2d');
    drawFn(ctx, size);
    if (grain) applyCrayonGrain(ctx, size, size, { seed: size * 17, strokeCount: 380, speckleCount: 1100 });
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.needsUpdate = true;
    return tex;
}

function getTextures() {
    if (_texCache) return _texCache;

    // 1. River Boss Turtle hexagonal crayon carapace shell texture
    const turtleShell = makeCanvasTex(512, (ctx, S) => {
        ctx.fillStyle = '#26784a';
        ctx.fillRect(0, 0, S, S);
        const r = 46;
        const dx = r * 1.5;
        const dy = r * Math.sqrt(3);
        for (let row = -1; row < 10; row++) {
            for (let col = -1; col < 10; col++) {
                const cx = col * dx;
                const cy = row * dy + (col % 2 ? dy * 0.5 : 0);
                ctx.beginPath();
                for (let k = 0; k < 6; k++) {
                    const a = (k / 6) * Math.PI * 2;
                    const px = cx + Math.cos(a) * (r - 3);
                    const py = cy + Math.sin(a) * (r - 3);
                    if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
                }
                ctx.closePath();
                ctx.fillStyle = (row + col) % 3 === 0 ? '#36a05d' : ((row + col) % 3 === 1 ? '#298750' : '#45b268');
                ctx.fill();
                ctx.lineWidth = 7;
                ctx.strokeStyle = '#1c3a28';
                ctx.stroke();
                ctx.beginPath();
                ctx.arc(cx, cy, r * 0.48, 0, Math.PI * 2);
                ctx.strokeStyle = 'rgba(232, 248, 168, 0.48)';
                ctx.lineWidth = 4;
                ctx.stroke();
            }
        }
        for (let i = 0; i < 16; i++) {
            const mx = (i * 97 + 40) % S, my = (i * 151 + 20) % S;
            ctx.fillStyle = 'rgba(134, 224, 72, 0.45)';
            ctx.beginPath(); ctx.arc(mx, my, 16 + (i % 10), 0, Math.PI * 2); ctx.fill();
        }
    });

    // 2. Crafted Sunlit Comic Stone Masonry Brick texture (Warm sunlit ivory-limestone + pure-black mortar + comic hatch!)
    const stoneBrick = makeCanvasTex(512, (ctx, S) => {
        ctx.fillStyle = '#f2ead4';
        ctx.fillRect(0, 0, S, S);
        const rows = 8, cols = 4;
        const rh = S / rows, cw = S / cols;
        for (let r = 0; r < rows; r++) {
            const off = (r % 2) * (cw * 0.5);
            for (let c = -1; c <= cols; c++) {
                const x = c * cw + off, y = r * rh;
                const tone = ((r * 7 + c * 13) & 3);
                ctx.fillStyle = ['#faf4e4', '#ece3cb', '#f5eedc', '#e4d9be'][tone];
                ctx.fillRect(x + 3, y + 3, cw - 6, rh - 6);
                ctx.fillStyle = 'rgba(255,252,240,0.52)';
                ctx.fillRect(x + 5, y + 5, cw - 10, 6);
                // Crisp comic hatch lines on lower-right corner of alternating blocks
                if ((r + c) % 2 === 0) {
                    ctx.strokeStyle = 'rgba(11,10,13,0.28)';
                    ctx.lineWidth = 2.2;
                    for (let h = 0; h < 3; h++) {
                        ctx.beginPath();
                        ctx.moveTo(x + cw - 28 + h * 7, y + rh - 6);
                        ctx.lineTo(x + cw - 18 + h * 7, y + rh - 18);
                        ctx.stroke();
                    }
                }
                ctx.strokeStyle = '#0b0a0d';
                ctx.lineWidth = 4.5;
                ctx.strokeRect(x + 2, y + 2, cw - 4, rh - 4);
            }
        }
    }, false);

    // 2b. Clean Warm Sunlit River-Stone Texture (Moss Golem — ZERO noisy zigzag camo, clearly separate from bright moss!)
    const golemRock = makeCanvasTex(512, (ctx, S) => {
        ctx.fillStyle = '#d8d3c6';
        ctx.fillRect(0, 0, S, S);
        // Gentle soft warm mineral pebbles & sunlit granite mottling (clean, low-noise)
        for (let i = 0; i < 36; i++) {
            const x = (i * 107 + 20) % S, y = (i * 157 + 30) % S;
            const r = 16 + (i % 24);
            ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 252, 240, 0.28)' : 'rgba(138, 130, 118, 0.16)';
            ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
        }
        // Just 3 clean delicate hairline stone fractures + 3 subtle warm amber rune sigils
        ctx.lineCap = 'round';
        ctx.strokeStyle = 'rgba(92, 84, 78, 0.45)';
        ctx.lineWidth = 3;
        [[70, 90, 140, 135, 195, 125], [290, 210, 355, 260, 410, 245], [140, 350, 210, 395, 265, 385]].forEach(([x0, y0, x1, y1, x2, y2]) => {
            ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(x1, y1, x2, y2); ctx.stroke();
        });
        for (const [rx, ry] of [[120, 250], [340, 120], [310, 390]]) {
            ctx.strokeStyle = 'rgba(255, 198, 52, 0.62)';
            ctx.lineWidth = 3.5;
            ctx.beginPath(); ctx.arc(rx, ry, 13, 0, Math.PI * 1.55); ctx.stroke();
        }
    });

    // 3. Warm Crayon Wood Plank texture (Shields, Cannon Carts)
    const woodPlank = makeCanvasTex(256, (ctx, S) => {
        ctx.fillStyle = '#b4743e';
        ctx.fillRect(0, 0, S, S);
        for (let i = 0; i < 6; i++) {
            const y = (i / 6) * S;
            ctx.fillStyle = i % 2 ? '#c28046' : '#a66634';
            ctx.fillRect(0, y, S, S / 6);
            ctx.fillStyle = '#4a2b1a';
            ctx.fillRect(0, y, S, 3);
            ctx.fillStyle = 'rgba(255,220,165,0.22)';
            ctx.fillRect(0, y + 6, S, 4);
        }
    });

    // 4. Soft Plush Painterly Crayon Fur texture (Stag, Bull, Wolf, Raptor)
    const furStripe = makeCanvasTex(256, (ctx, S) => {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, S, S);
        ctx.lineCap = 'round';
        for (let i = 0; i < 160; i++) {
            const x = (i * 53) % S, y = (i * 89) % S;
            ctx.strokeStyle = i % 2 ? 'rgba(255,252,240,0.42)' : 'rgba(42,26,56,0.11)';
            ctx.lineWidth = 2.5 + (i % 3);
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x + 12 + (i % 10), y + 8 + (i % 6));
            ctx.stroke();
        }
    }, false);

    // 5. Golden-Coral Crab Shell texture with bold scalloped bands & crayon sheen
    const crabShell = makeCanvasTex(256, (ctx, S) => {
        ctx.fillStyle = '#ff6a28';
        ctx.fillRect(0, 0, S, S);
        ctx.strokeStyle = '#ffe248';
        ctx.lineWidth = 14;
        for (let i = 0; i < 5; i++) {
            ctx.beginPath();
            ctx.arc(S / 2, S * 0.84, 34 + i * 32, Math.PI * 1.12, Math.PI * 1.88);
            ctx.stroke();
        }
        for (let i = 0; i < 28; i++) {
            ctx.fillStyle = i % 2 ? '#fff4be' : '#d63616';
            ctx.beginPath(); ctx.arc((i * 67) % S, (i * 113) % S, 7, 0, Math.PI * 2); ctx.fill();
        }
    });

    // 6. Stitched Cloth Fabric texture (Minion Tunics, Wizard Cloaks, Tower Banners)
    const clothStitch = makeCanvasTex(256, (ctx, S) => {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, S, S);
        ctx.strokeStyle = 'rgba(30,19,43,0.14)';
        ctx.lineWidth = 3;
        for (let i = -S; i < S * 2; i += 18) {
            ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + S, S); ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(255,255,255,0.55)';
        ctx.lineWidth = 4;
        ctx.setLineDash([12, 8]);
        ctx.beginPath(); ctx.moveTo(0, S - 22); ctx.lineTo(S, S - 22); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, 22); ctx.lineTo(S, 22); ctx.stroke();
        ctx.setLineDash([]);
    }, false);

    // 7. Printed-Comic Riveted Steel Panel texture (Armor, Hulls, Fuselage, Barrels, Shields)
    const metalShine = makeCanvasTex(256, (ctx, S) => {
        ctx.fillStyle = '#e8e4d8';
        ctx.fillRect(0, 0, S, S);
        // Flat comic panel seam lines + subtle matte shade band
        ctx.fillStyle = '#d6d0c0';
        ctx.fillRect(0, S * 0.52, S, S * 0.48);
        ctx.strokeStyle = '#0b0a0d';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(0, S * 0.52); ctx.lineTo(S, S * 0.52);
        ctx.moveTo(S * 0.5, 0); ctx.lineTo(S * 0.5, S);
        ctx.stroke();
        // Crisp inked corner rivets & subtle ink hatch ticks
        for (const ry of [22, S * 0.52 - 18, S * 0.52 + 18, S - 22]) {
            for (let rx = 24; rx < S; rx += 48) {
                ctx.fillStyle = '#0b0a0d';
                ctx.beginPath(); ctx.arc(rx, ry, 5.2, 0, Math.PI * 2); ctx.fill();
                ctx.fillStyle = '#fff9eb';
                ctx.beginPath(); ctx.arc(rx - 1.5, ry - 1.5, 2.0, 0, Math.PI * 2); ctx.fill();
            }
        }
        ctx.strokeStyle = 'rgba(11,10,13,0.32)';
        ctx.lineWidth = 2.2;
        for (let i = 10; i < S; i += 24) {
            ctx.beginPath(); ctx.moveTo(i, S - 42); ctx.lineTo(i + 12, S - 28); ctx.stroke();
        }
    }, false);

    // 7b. Comic Aircraft Panel & Invasion-Stripe Rivet Skin (Fighter-Bomber wings & fuselage)
    const aircraftSkin = makeCanvasTex(512, (ctx, S) => {
        ctx.fillStyle = '#f5f0e2';
        ctx.fillRect(0, 0, S, S);
        // Crisp riveted metal panel grid
        ctx.strokeStyle = '#0b0a0d';
        ctx.lineWidth = 5;
        for (let x = 0; x <= S; x += 128) {
            ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, S); ctx.stroke();
        }
        for (let y = 0; y <= S; y += 128) {
            ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(S, y); ctx.stroke();
        }
        // Rivet rows along every panel seam
        for (let x = 16; x < S; x += 32) {
            for (let y = 14; y < S; y += 128) {
                ctx.fillStyle = '#0b0a0d';
                ctx.beginPath(); ctx.arc(x, y, 3.6, 0, Math.PI * 2); ctx.fill();
                ctx.beginPath(); ctx.arc(x, y + 100, 3.6, 0, Math.PI * 2); ctx.fill();
            }
        }
        // Subtle diagonal comic hatch wear marks along panel edges
        ctx.strokeStyle = 'rgba(11,10,13,0.28)';
        ctx.lineWidth = 2.6;
        for (let i = 0; i < 40; i++) {
            const hx = (i * 53) % S, hy = ((i * 97) % 4) * 128 + 108;
            ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + 10, hy + 14); ctx.stroke();
        }
    }, false);

    // 7c. Bold Comic Diagonal Hazard Stripes (Tank bumpers, Drone trim, Industrial accents!)
    const hazardStripe = makeCanvasTex(256, (ctx, S) => {
        ctx.fillStyle = '#f4c430';
        ctx.fillRect(0, 0, S, S);
        ctx.fillStyle = '#111014';
        for (let i = -S; i < S * 2; i += 48) {
            ctx.beginPath();
            ctx.moveTo(i, 0); ctx.lineTo(i + 24, 0);
            ctx.lineTo(i + 24 - S, S); ctx.lineTo(i - S, S);
            ctx.closePath();
            ctx.fill();
        }
        ctx.strokeStyle = '#0b0a0d';
        ctx.lineWidth = 8;
        ctx.strokeRect(4, 4, S - 8, S - 8);
    }, false);

    // 7d. Fighter Star Roundel & Team Decal
    const starRoundel = makeCanvasTex(256, (ctx, S) => {
        ctx.clearRect(0, 0, S, S);
        const cx = S / 2, cy = S / 2;
        ctx.fillStyle = '#0b0a0d';
        ctx.beginPath(); ctx.arc(cx, cy, 120, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#f4c430';
        ctx.beginPath(); ctx.arc(cx, cy, 108, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#0b0a0d';
        ctx.beginPath(); ctx.arc(cx, cy, 86, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#24588a';
        ctx.beginPath(); ctx.arc(cx, cy, 76, 0, Math.PI * 2); ctx.fill();
        // 5-point crisp comic star
        ctx.fillStyle = '#fff8e2';
        ctx.strokeStyle = '#0b0a0d';
        ctx.lineWidth = 6;
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
            const a = -Math.PI / 2 + (i / 10) * Math.PI * 2;
            const r = i % 2 === 0 ? 64 : 26;
            const px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r;
            if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath(); ctx.fill(); ctx.stroke();
    }, false);

    // 7e. Comic Glass Canopy Reflection texture (cyan sky tint + bold white diagonal comic glare bars!)
    const comicGlass = makeCanvasTex(256, (ctx, S) => {
        ctx.fillStyle = '#8ad6ea';
        ctx.fillRect(0, 0, S, S);
        ctx.fillStyle = '#5eb0cc';
        ctx.fillRect(0, S * 0.62, S, S * 0.38);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(32, 0); ctx.lineTo(74, 0); ctx.lineTo(14, S); ctx.lineTo(-20, S); ctx.closePath(); ctx.fill();
        ctx.beginPath();
        ctx.moveTo(92, 0); ctx.lineTo(110, 0); ctx.lineTo(50, S); ctx.lineTo(32, S); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#0b0a0d';
        ctx.lineWidth = 8;
        ctx.strokeRect(4, 4, S - 8, S - 8);
    }, false);

    // 8. Soft Radial Contact Shadow Disc texture (AO under every unit & tower!)
    const contactShadow = makeCanvasTex(128, (ctx, S) => {
        const g = ctx.createRadialGradient(64, 64, 10, 64, 64, 58);
        g.addColorStop(0.0, 'rgba(11, 10, 14, 0.58)');
        g.addColorStop(0.58, 'rgba(11, 10, 14, 0.30)');
        g.addColorStop(1.0, 'rgba(11, 10, 14, 0.0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, S, S);
    }, false);
    contactShadow.wrapS = contactShadow.wrapT = THREE.ClampToEdgeWrapping;

    _texCache = {
        turtleShell, stoneBrick, golemRock, woodPlank, furStripe, crabShell,
        clothStitch, metalShine, aircraftSkin, hazardStripe, starRoundel, comicGlass, contactShadow
    };
    return _texCache;
}

/** Add a grounded AO contact shadow disc under any creature, minion, or tower */
export function addContactShadow(parent, radius = 1.0) {
    const tex = getTextures().contactShadow;
    const m = new THREE.Mesh(
        new THREE.PlaneGeometry(radius * 2.2, radius * 2.2).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })
    );
    m.position.y = 0.03;
    parent.add(m);
    return m;
}

function toon(hex, opts = {}) {
    return makeToonMaterial(hex, {
        map: opts.map !== undefined ? opts.map : undefined,
        grain: opts.map ? false : true,
        transparent: !!opts.transparent,
        opacity: opts.opacity !== undefined ? opts.opacity : 1.0,
        side: opts.doubleSide ? THREE.DoubleSide : THREE.FrontSide,
        ...(opts.emissive ? { emissive: new THREE.Color(opts.emissive), emissiveIntensity: opts.emissiveIntensity ?? 0.35 } : {})
    });
}

const _inkMat = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });

/** Legacy uniform-outline helper kept for minions & towers */
function part(parent, geo, mat, pos = [0, 0, 0], scale = [1, 1, 1], rot = [0, 0, 0], ol = 1.11) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(...pos);
    m.scale.set(...scale);
    m.rotation.set(...rot);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    if (ol > 1.0) {
        const o = new THREE.Mesh(geo, _inkMat);
        o.position.copy(m.position);
        o.rotation.copy(m.rotation);
        o.scale.set(scale[0] * ol, scale[1] * ol, scale[2] * ol);
        parent.add(o);
    }
    return m;
}

/** High-craft smooth part using even normal-extruded pure-black comic outline + optional internal ink creases! */
function sPart(parent, geo, mat, pos = [0, 0, 0], scale = [1, 1, 1], rot = [0, 0, 0], outline = 0.038, weld = false, creaseDeg = 0) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(...pos);
    m.scale.set(...scale);
    m.rotation.set(...rot);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    if (outline > 0) addSmoothOutline(m, outline, weld);
    if (creaseDeg > 0) addInkEdges(m, creaseDeg);
    return m;
}

/** Create a smooth organically sculpted sphere with analytic vertex deformation */
function makeSculptedGeo(radius, segW, segH, deformFn) {
    const geo = new THREE.SphereGeometry(radius, segW, segH);
    if (deformFn) {
        const pos = geo.attributes.position;
        const v = new THREE.Vector3();
        for (let i = 0; i < pos.count; i++) {
            v.fromBufferAttribute(pos, i);
            deformFn(v);
            pos.setXYZ(i, v.x, v.y, v.z);
        }
        geo.computeVertexNormals();
    }
    return geo;
}

/** Chiseled Multi-Facet Rock Boulder Geometry (crisp rock edges with softly beveled crests — NOT round balls, NOT boxes!) */
function makeBoulderGeo(radius, seed = 1, sx = 1, sy = 1, sz = 1) {
    return makeSculptedGeo(radius, 22, 16, (v) => {
        const nx = v.x / radius, ny = v.y / radius, nz = v.z / radius;
        const r1 = Math.abs(Math.sin(nx * 2.5 + seed * 1.3 + nz * 1.4));
        const r2 = Math.abs(Math.cos(nz * 2.8 - seed * 1.1 + ny * 1.8));
        const d = 0.88 + 0.18 * Math.pow(r1, 1.45) + 0.14 * Math.pow(r2, 1.5);
        const flatBot = ny < -0.52 ? (ny + 0.52) * 0.34 : 0;
        v.set(v.x * d * sx, (v.y * d - flatBot * radius) * sy, v.z * d * sz);
    });
}

/** Tapered Pointed-With-Soft-Tip Leaf/Ear/Feather Geometry (尖中带一点小弧度 — distinct pointed silhouette with tiny soft rounded tip!) */
function pointedLeaf(parent, mat, pos, rot, { width = 0.28, length = 0.54, thickness = 0.11, curve = 0.14, outline = 0.028 } = {}) {
    const geo = new THREE.SphereGeometry(1, 14, 12);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
        const ux = p.getX(i), uy = p.getY(i), uz = p.getZ(i);
        const t = (uy + 1) * 0.5; // 0 base .. 1 tip
        // Plump lower-mid profile tapering smoothly to a sleek soft-rounded point (tip ~ 8% width!)
        const wProf = Math.sin(Math.pow(t, 0.62) * Math.PI) * (1.0 - t * 0.42) + (1.0 - t) * 0.18;
        const x = ux * width * 0.5 * Math.max(0.06, wProf);
        const y = t * length;
        const z = uz * thickness * 0.5 * Math.max(0.08, wProf) + Math.pow(t, 1.8) * length * curve;
        p.setXYZ(i, x, y, z);
    }
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(...pos);
    mesh.rotation.set(...rot);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    if (outline > 0) addSmoothOutline(mesh, outline, true);
    parent.add(mesh);
    return mesh;
}

/** Faceted Pointed Crystal Shard with Softly Beveled Tip (尖中带一点小弧度!) */
function makeShardGeo(rad = 0.18, len = 0.68) {
    const geo = new THREE.CylinderGeometry(rad * 0.16, rad, len, 6, 3);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        const t = (y + len * 0.5) / len;
        const s = t < 0.58 ? (1.0 + 0.18 * Math.sin(t * Math.PI)) : Math.max(0.14, 1.0 - (t - 0.58) * 2.05);
        p.setXYZ(i, x * s, y + len * 0.5, z * s);
    }
    geo.computeVertexNormals();
    return geo;
}

/** Smooth curved limb/horn/antler/tail tube using hero_kit CatmullRomCurve3 + cached single-shader outline */
function curvedTube(parent, pts, mat, rStart, rEnd, outline = 0.034, tubularSegs = 14, radialSegs = 10) {
    const mesh = makeTaperedStem(pts.map(p => new THREE.Vector3(p[0], p[1], p[2])), {
        rStart, rEnd, tubularSegs, radialSegs, outline: 0, capTop: true
    });
    mesh.material = mat;
    if (outline > 0) addSmoothOutline(mesh, outline, true);
    parent.add(mesh);
    return mesh;
}

/** Sculpted plump teardrop feather/leaf/ear with smooth outline */
function plumpLeaf(parent, mat, pos, rot, { width = 0.28, length = 0.44, thickness = 0.11, outline = 0.03 } = {}) {
    const mesh = makePlumpLeaf({ width, length, thickness, outline: 0 });
    mesh.material = mat;
    mesh.position.set(...pos);
    mesh.rotation.set(...rot);
    if (outline > 0) addSmoothOutline(mesh, outline, true);
    parent.add(mesh);
    return mesh;
}

/** Expressive storybook cartoon eyes with crisp white sclera, rich colored iris, dark pupil, DUAL white highlights, smooth curved brows & optional cheeks! */
function addCartoonEyes(parent, opts = {}) {
    const {
        sep = 0.24, y = 0.10, z = 0.42, size = 0.14,
        irisHex = '#ff9818', angry = false, browHex = '#2a1f36',
        yawOut = 0.22, cheekHex = null, cheekOff = [0.06, -0.14, -0.02]
    } = opts;
    const whiteMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    const irisMat = new THREE.MeshBasicMaterial({ color: irisHex });
    const pupilMat = new THREE.MeshBasicMaterial({ color: '#1b1226' });
    const rimMat = new THREE.MeshBasicMaterial({ color: '#20142e' });
    const browMat = toon(browHex);
    const sph = new THREE.SphereGeometry(1, 14, 12);
    const browGeo = new THREE.CapsuleGeometry(size * 0.22, size * 1.15, 5, 8);
    const cheekMat = cheekHex ? toon(cheekHex) : null;

    for (const s of [-1, 1]) {
        const e = new THREE.Group();
        e.position.set(s * sep, y, z);
        e.rotation.y = s * yawOut;

        // Soft dark lash-rim behind sclera
        const rim = new THREE.Mesh(sph, rimMat);
        rim.scale.set(size * 1.18, size * 1.26, size * 0.48);
        rim.position.z = -size * 0.08;
        e.add(rim);

        // Bright white sclera dome
        const sc = new THREE.Mesh(sph, whiteMat);
        sc.scale.set(size * 1.02, size * 1.12, size * 0.56);
        e.add(sc);

        // Saturated iris disc
        const ir = new THREE.Mesh(sph, irisMat);
        ir.scale.set(size * 0.72, size * 0.82, size * 0.46);
        ir.position.set(-s * size * 0.04, -size * 0.04, size * 0.26);
        e.add(ir);

        // Glossy deep pupil
        const pu = new THREE.Mesh(sph, pupilMat);
        pu.scale.set(size * 0.44, size * 0.52, size * 0.36);
        pu.position.set(-s * size * 0.04, -size * 0.04, size * 0.46);
        e.add(pu);

        // Primary big sparkling white catchlight (top-left) + secondary tiny glint (bottom-right)!
        const hi1 = new THREE.Mesh(sph, whiteMat);
        hi1.scale.set(size * 0.28, size * 0.28, size * 0.22);
        hi1.position.set(-s * size * 0.28, size * 0.32, size * 0.60);
        e.add(hi1);

        const hi2 = new THREE.Mesh(sph, whiteMat);
        hi2.scale.set(size * 0.13, size * 0.13, size * 0.12);
        hi2.position.set(s * size * 0.18, -size * 0.24, size * 0.60);
        e.add(hi2);

        if (angry) {
            // Smooth sculpted capsule brow (NEVER a boxy block!)
            const br = new THREE.Mesh(browGeo, browMat);
            br.position.set(-s * size * 0.05, size * 1.12, size * 0.24);
            br.rotation.z = Math.PI / 2 + s * 0.34;
            addSmoothOutline(br, size * 0.16);
            e.add(br);
        }
        if (cheekMat) {
            const ck = new THREE.Mesh(sph, cheekMat);
            ck.position.set(s * cheekOff[0], cheekOff[1], cheekOff[2]);
            ck.scale.set(size * 0.75, size * 0.48, size * 0.35);
            e.add(ck);
        }
        parent.add(e);
    }
}

/** Shared hit-flash & base rig factory so every creature has walk/idle/attack/hit/death animations! */
function makeRig(root, body, animFn) {
    const state = {
        hitT: 0,
        atkT: 0,
        deathT: 0,
        dead: false,
        walkPhase: Math.random() * Math.PI * 2,
        mats: []
    };
    root.traverse(o => {
        if (o.isMesh && o.material && o.material.isMeshToonMaterial) {
            state.mats.push({
                mat: o.material,
                baseEmissive: o.material.emissive.clone(),
                baseInt: o.material.emissiveIntensity
            });
        }
    });
    return {
        group: root,
        body,
        triggerHit() { state.hitT = 0.22; },
        triggerAtk() { state.atkT = 0.44; },
        triggerDeath() { state.dead = true; state.deathT = 0; },
        isDeadDone() { return state.dead && state.deathT >= 0.72; },
        animate(dt, elapsed, moving = false) {
            if (state.dead) {
                state.deathT += dt;
                const t = Math.min(1, state.deathT / 0.72);
                body.rotation.z = t * 1.45;
                body.position.y = Math.sin(t * Math.PI) * 0.65 - t * 0.45;
                const sc = Math.max(0.05, 1 - t * 0.85);
                body.scale.setScalar(sc);
                return;
            }
            if (state.hitT > 0) {
                state.hitT = Math.max(0, state.hitT - dt);
                const f = state.hitT / 0.22;
                for (const m of state.mats) {
                    m.mat.emissive.setHex(0xffffff);
                    m.mat.emissiveIntensity = 0.65 * f;
                }
            } else if (state.mats.length && state.mats[0].mat.emissiveIntensity !== state.mats[0].baseInt) {
                for (const m of state.mats) {
                    m.mat.emissive.copy(m.baseEmissive);
                    m.mat.emissiveIntensity = m.baseInt;
                }
            }
            if (state.atkT > 0) state.atkT = Math.max(0, state.atkT - dt);
            if (moving) state.walkPhase += dt * 9.5;
            const atkP = state.atkT > 0 ? Math.sin((1 - state.atkT / 0.44) * Math.PI) : 0;
            const hitP = state.hitT > 0 ? Math.sin((state.hitT / 0.22) * Math.PI) : 0;
            animFn(dt, elapsed, moving, state.walkPhase, atkP, hitP);
        }
    };
}

// ============================================================================
// 1. RIVER BOSS TURTLE (暴君巨龟 / Ancient River Tortoise — Smooth Sculpted Hero-Grade!)
// ============================================================================
export function buildRiverTurtle() {
    const tex = getTextures();
    const root = new THREE.Group();
    addContactShadow(root, 2.45);
    const body = new THREE.Group();
    root.add(body);

    const shellMat = toon('#ffffff', { map: tex.turtleShell });
    const scuteMat = toon('#38a660');
    const rimMat = toon('#f4df9e');
    const bellyMat = toon('#faeab8');
    const skinMat = toon('#54c880');
    const darkSkinMat = toon('#349660');
    const jawMat = toon('#b8e6a2');
    const ivoryMat = toon('#fff4d4');
    const mossMat = toon('#78e044');
    const lotusMat = toon('#ff88b8');

    // 1. Visible plump tortoise lower body & warm cream plastron belly (shell sits ON a living body!)
    const lowerBodyGeo = makeSculptedGeo(1.48, 24, 16, (v) => {
        v.x *= 1.06; v.y *= 0.50; v.z *= 1.24;
    });
    sPart(body, lowerBodyGeo, darkSkinMat, [0, 0.56, 0.0], [1, 1, 1], [0, 0, 0], 0.052);
    const bellyGeo = makeSculptedGeo(1.38, 22, 14, (v) => {
        v.x *= 1.02; v.y *= 0.34; v.z *= 1.18;
    });
    sPart(body, bellyGeo, bellyMat, [0, 0.38, 0.02], [1, 1, 1], [0, 0, 0], 0.044);

    // 2. Smooth High-Detail Domed Carapace + 3D Beveled Raised Scute Plates + Scalloped Rim
    const shellGeo = new THREE.SphereGeometry(1.74, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.54);
    sPart(body, shellGeo, shellMat, [0, 0.72, -0.05], [1.06, 0.90, 1.22], [0, 0, 0], 0.055);
    // Scalloped golden-cream carapace rim collar
    sPart(body, new THREE.TorusGeometry(1.75, 0.22, 12, 32), rimMat, [0, 0.74, -0.05], [1.06, 1.22, 0.80], [Math.PI / 2, 0, 0], 0.048);

    // 3D Beveled Raised Scute Plates + Curved Pointed-Soft-Tip Dorsal Shell Ridge Spikes (尖中带一点小弧度!)
    const scuteGeo = makeSculptedGeo(0.52, 16, 12, (v) => { v.y *= 0.44; });
    [
        [0, 2.08, 0.68, 0.95, 0.22, 0],
        [0, 2.22, -0.08, 1.12, 0.0, 0],
        [0, 2.02, -0.84, 0.92, -0.26, 0],
        [-0.96, 1.72, 0.42, 0.86, 0.14, 0.55],
        [0.96, 1.72, 0.42, 0.86, 0.14, -0.55],
        [-0.98, 1.66, -0.52, 0.86, -0.16, 0.56],
        [0.98, 1.66, -0.52, 0.86, -0.16, -0.56],
    ].forEach(([x, y, z, sc, rx, rz], idx) => {
        sPart(body, scuteGeo, scuteMat, [x, y, z], [sc, sc, sc * 1.12], [rx, 0, rz], 0.036);
        if (idx !== 1) {
            // Curved pointed ivory-tipped shell ridge spur arching gracefully back!
            curvedTube(body, [
                [x, y + 0.10, z],
                [x * 1.16, y + 0.42, z - 0.14],
                [x * 1.24, y + 0.66, z - 0.34]
            ], ivoryMat, 0.14 * sc, 0.024, 0.026, 10, 8);
        }
    });

    // Soft rounded emerald moss drapes + plump 3D leaves + pink river lotus blossom + glowing cyan rune gem!
    const mossGeo = makeSculptedGeo(0.36, 14, 10, (v) => { v.y *= 0.48; });
    [[-1.08, 1.38, -0.18], [0.98, 1.44, -0.32], [-0.46, 1.88, -1.04], [0.52, 1.88, 0.74]].forEach(([x, y, z], i) => {
        sPart(body, mossGeo, mossMat, [x, y, z], [1.22, 0.9, 1.08], [0, i * 0.9, 0], 0.032);
    });
    plumpLeaf(body, mossMat, [-0.88, 1.54, -0.25], [0.4, 0.6, 0.7], { width: 0.34, length: 0.52, thickness: 0.12 });
    plumpLeaf(body, mossMat, [0.88, 1.56, -0.30], [0.35, -0.5, -0.65], { width: 0.34, length: 0.52, thickness: 0.12 });
    // Cute little lotus blossom tucked by the moss
    for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        plumpLeaf(body, lotusMat, [0.84 + Math.cos(a) * 0.08, 1.62, -0.22 + Math.sin(a) * 0.08], [0.85, a, 0], { width: 0.18, length: 0.28, thickness: 0.08, outline: 0.022 });
    }
    const gem = sPart(body, new THREE.OctahedronGeometry(0.32, 0), toon('#46f2ff', { emissive: '#1cc8ff', emissiveIntensity: 0.72 }), [0, 2.58, -0.06], [1, 1.32, 1], [0, 0, 0], 0.036, true);

    // 3. Real Sculpted Tortoise Head & Curved Muscular Neck (ZERO boxes!)
    const headPivot = new THREE.Group();
    headPivot.position.set(0, 0.64, 1.54);
    body.add(headPivot);

    // Gracefully arching tortoise neck emerging from under the shell collar
    curvedTube(headPivot, [[0, 0.0, -0.05], [0, 0.16, 0.44], [0, 0.44, 0.82]], darkSkinMat, 0.46, 0.38, 0.042, 14, 12);
    // Warm cream throat band along underside of neck
    curvedTube(headPivot, [[0, -0.14, 0.04], [0, 0.02, 0.48], [0, 0.26, 0.80]], jawMat, 0.30, 0.24, 0.0, 12, 10);

    const headMesh = new THREE.Group();
    headMesh.position.set(0, 0.52, 0.94);
    headPivot.add(headMesh);

    // Smooth plump rounded tortoise skull with full cheeks & tapered friendly-fierce snout!
    const headGeo = makeSculptedGeo(0.58, 24, 18, (v) => {
        v.x *= 1.06; v.y *= 0.90; v.z *= 1.18;
        // Full cute rounded cheeks on lower sides
        if (v.y < 0.08 && Math.abs(v.x) > 0.22) v.x *= 1.12;
        // Smooth snout taper toward front
        if (v.z > 0.25) { v.y -= (v.z - 0.25) * 0.10; v.x *= 1.0 - (v.z - 0.25) * 0.24; }
    });
    sPart(headMesh, headGeo, skinMat, [0, 0.04, 0.02], [1, 1, 1], [0, 0, 0], 0.042);

    // Rounded sculpted snout tip + warm cream lower jaw & happy-fierce turtle beak smile!
    const snoutGeo = makeSculptedGeo(0.36, 18, 14, (v) => { v.x *= 1.12; v.y *= 0.72; v.z *= 1.06; });
    sPart(headMesh, snoutGeo, skinMat, [0, -0.04, 0.56], [1, 1, 1], [0.08, 0, 0], 0.036);
    const chinGeo = makeSculptedGeo(0.34, 18, 14, (v) => { v.x *= 1.08; v.y *= 0.56; v.z *= 1.05; });
    sPart(headMesh, chinGeo, jawMat, [0, -0.24, 0.44], [1, 1, 1], [0.06, 0, 0], 0.034);

    // Cute nostrils & dark curved smile seam
    const darkDot = new THREE.MeshBasicMaterial({ color: '#1b2c20' });
    for (const s of [-0.11, 0.11]) {
        const nost = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), darkDot);
        nost.position.set(s, 0.06, 0.88);
        nost.scale.set(0.85, 1.15, 0.5);
        headMesh.add(nost);
    }
    // Smile arc tucked cleanly between snout & chin
    const smile = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.026, 8, 16, Math.PI * 0.72), darkDot);
    smile.position.set(0, -0.14, 0.64);
    smile.rotation.set(Math.PI * 0.55, 0, Math.PI * 0.14);
    headMesh.add(smile);

    // Little curved pointed ivory cheek spurs & subtle hooked beak tip (尖中带一点小弧度!)
    for (const s of [-1, 1]) {
        curvedTube(headMesh, [[s * 0.44, -0.04, -0.04], [s * 0.68, 0.02, -0.22], [s * 0.78, 0.20, -0.44]], ivoryMat, 0.12, 0.020, 0.024, 10, 8);
    }
    // Big glossy amber eyes with white sclera, pupils, dual white catchlights, curved brows & rosy cheeks!
    addCartoonEyes(headMesh, { sep: 0.30, y: 0.18, z: 0.48, size: 0.175, irisHex: '#ffaa18', angry: true, yawOut: 0.24, cheekHex: '#ff9a8a', cheekOff: [0.08, -0.18, -0.02] });

    // 4. Four Muscular Rounded Elephantine Tortoise Legs with Curved Pointed Ivory Claws!
    const legs = [];
    const legCoords = [[-1.26, 0.46, 1.06], [1.26, 0.46, 1.06], [-1.30, 0.46, -1.04], [1.30, 0.46, -1.04]];
    const legGeo = makeSculptedGeo(0.42, 18, 14, (v) => {
        const t = (v.y + 0.42) / 0.84;
        const r = THREE.MathUtils.lerp(1.06, 0.84, t);
        v.x *= r; v.z *= r * (t < 0.35 ? 1.18 : 1.0);
        v.y *= 1.12;
        if (v.y < -0.36) v.y = -0.36 + (v.y + 0.36) * 0.28;
    });
    legCoords.forEach(([x, y, z]) => {
        const lp = new THREE.Group();
        lp.position.set(x, y, z);
        sPart(lp, legGeo, darkSkinMat, [0, -0.04, 0], [1, 1, 1], [0, 0, 0], 0.042);
        sPart(lp, new THREE.SphereGeometry(0.22, 12, 10), skinMat, [0, -0.02, 0.26], [1, 0.85, 0.6], [0, 0, 0], 0.0);
        for (const cx of [-0.19, 0, 0.19]) {
            curvedTube(lp, [[cx, -0.32, 0.24], [cx * 1.12, -0.34, 0.46], [cx * 1.18, -0.44, 0.62]], ivoryMat, 0.095, 0.018, 0.022, 8, 7);
        }
        body.add(lp);
        legs.push(lp);
    });

    // Curved tortoise tail with pointed ivory tip spur
    const tail = new THREE.Group();
    tail.position.set(0, 0.56, -1.86);
    body.add(tail);
    curvedTube(tail, [[0, 0, 0], [0, -0.06, -0.48], [0, 0.10, -1.02]], darkSkinMat, 0.28, 0.024, 0.036, 12, 10);
    curvedTube(tail, [[0, 0.12, -0.42], [0, 0.34, -0.60]], ivoryMat, 0.09, 0.018, 0.022, 8, 7);

    return makeRig(root, body, (dt, t, moving, wp, atkP, hitP) => {
        gem.rotation.y = t * 2.2;
        gem.position.y = 2.58 + Math.sin(t * 3.0) * 0.10;
        const stomp = moving ? Math.sin(wp) : Math.sin(t * 2.2) * 0.2;
        body.position.y = Math.abs(stomp) * (moving ? 0.14 : 0.04) + atkP * 0.42;
        body.rotation.x = -atkP * 0.28 + hitP * 0.14;
        body.scale.set(1 + hitP * 0.08, 1 - hitP * 0.08, 1 + hitP * 0.08);
        headPivot.rotation.x = Math.sin(t * 2.4) * 0.07 + atkP * 0.34;
        headPivot.rotation.y = Math.sin(t * 1.4) * 0.14;
        tail.rotation.y = Math.sin(t * 3.2) * 0.22;
        const amp = moving ? 0.48 : 0.06;
        legs[0].rotation.x = Math.sin(wp) * amp - atkP * 0.7;
        legs[1].rotation.x = -Math.sin(wp) * amp - atkP * 0.7;
        legs[2].rotation.x = -Math.sin(wp) * amp;
        legs[3].rotation.x = Math.sin(wp) * amp;
    });
}

// ============================================================================
// 2. SIX DISTINCT HIGH-DETAIL ROUNDED JUNGLE CREATURES (ZERO BOX HEADS!)
// ============================================================================

/** Species A: Red Buff — Ember Bull (烈焰蛮牛 — Smooth Muscular Rounded Ox!) */
function buildEmberBull() {
    const tex = getTextures();
    const root = new THREE.Group();
    addContactShadow(root, 1.62);
    const body = new THREE.Group();
    root.add(body);

    // Rich velvety comic crimson & warm ember tones (vivid yet comfortable — ZERO glaring/晃眼睛 neon red!)
    const coatMat = toon('#b8342e', { map: tex.furStripe });
    const bellyMat = toon('#f0c29c');
    const muzzleMat = toon('#e8b288');
    const maneMat = toon('#e87c24', { emissive: '#c44a12', emissiveIntensity: 0.14 });
    const flameTipMat = toon('#f5be38', { emissive: '#d87a14', emissiveIntensity: 0.18 });
    const hornMat = toon('#f8eed6');
    const goldMat = toon('#e2b030', { map: tex.metalShine });
    const leatherMat = toon('#643622');
    const hoofMat = toon('#2c1c2e');

    // 1. Broad muscular rounded ox barrel torso + warm cream belly + leather battle sash!
    const torsoGeo = makeSculptedGeo(0.98, 24, 18, (v) => {
        v.x *= 1.06; v.y *= 0.94; v.z *= 1.32;
        if (v.z > 0.15) { v.x *= 1.12; v.y *= 1.08; } // muscular front chest!
    });
    sPart(body, torsoGeo, coatMat, [0, 1.08, 0.02], [1, 1, 1], [0, 0, 0], 0.046);
    sPart(body, new THREE.SphereGeometry(0.76, 18, 14), bellyMat, [0, 0.84, 0.16], [0.95, 0.72, 1.24], [0, 0, 0], 0.0);
    // Snug battle leather sash + round gold shield emblem
    sPart(body, new THREE.TorusGeometry(1.02, 0.10, 10, 26), leatherMat, [0, 1.10, 0.08], [1.0, 0.96, 1.0], [0.16, 0, 0], 0.032);
    sPart(body, new THREE.CylinderGeometry(0.24, 0.24, 0.10, 14), goldMat, [0, 1.98, 0.26], [1, 1, 1], [0.16, 0, 0], 0.028);

    // 2. Sweeping Pointed-With-Soft-Tip Flame Mane Spikes + Studded Brass Harness Spikes!
    const maneFlames = [];
    for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2;
        const bx = Math.cos(a) * 0.72, by = 1.28 + Math.sin(a) * 0.42, bz = 0.72;
        const fm = curvedTube(body, [
            [bx, by, bz],
            [bx * 1.24, by + 0.18 + Math.max(0, Math.sin(a)) * 0.26, bz - 0.16],
            [bx * 1.44, by + 0.46 + Math.max(0, Math.sin(a)) * 0.38, bz - 0.46]
        ], i % 2 ? maneMat : flameTipMat, 0.21, 0.018, 0.030, 12, 8);
        maneFlames.push(fm);
    }
    // Pointed golden studs along shoulder sash
    for (const s of [-0.72, 0.72]) {
        curvedTube(body, [[s, 1.56, 0.14], [s * 1.26, 1.76, 0.18]], goldMat, 0.10, 0.018, 0.022, 8, 7);
    }

    // 3. Real Smooth Sculpted Bull Head (ZERO cube head, ZERO cube snout!)
    const head = new THREE.Group();
    head.position.set(0, 1.28, 1.16);
    body.add(head);

    // Rounded muscular bull skull
    const bullSkullGeo = makeSculptedGeo(0.56, 22, 16, (v) => {
        v.x *= 1.08; v.y *= 0.98; v.z *= 1.06;
        if (v.y > 0.12) v.x *= 1.06; // strong brow
    });
    sPart(head, bullSkullGeo, coatMat, [0, 0.06, 0.0], [1, 1, 1], [0.06, 0, 0], 0.040);

    // Wide plump pillowy rounded bull muzzle + nostrils + shiny golden nose ring + cute tusks!
    const muzzleGeo = makeSculptedGeo(0.42, 20, 14, (v) => { v.x *= 1.24; v.y *= 0.78; v.z *= 0.92; });
    sPart(head, muzzleGeo, muzzleMat, [0, -0.18, 0.46], [1, 1, 1], [0.08, 0, 0], 0.036);
    const nostMat = new THREE.MeshBasicMaterial({ color: '#421614' });
    for (const s of [-0.19, 0.19]) {
        const n = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), nostMat);
        n.position.set(s, -0.12, 0.80);
        n.scale.set(0.85, 1.18, 0.55);
        n.rotation.z = -s * 0.9;
        head.add(n);
    }
    // Gleaming golden nose ring hanging cleanly below septum
    sPart(head, new THREE.TorusGeometry(0.15, 0.044, 10, 20), goldMat, [0, -0.34, 0.78], [1, 1, 1], [0.22, 0, 0], 0.024);
    // Cute curved ivory tusks peeking from sides of muzzle
    for (const s of [-1, 1]) {
        curvedTube(head, [[s * 0.28, -0.26, 0.54], [s * 0.36, -0.18, 0.70], [s * 0.34, -0.02, 0.76]], hornMat, 0.068, 0.018, 0.020, 8, 7);
    }

    // Sweeping Curved Pointed-Soft-Tip Ivory Bull Horns + Tapered Ox Ears + Pointed Brow Flame Crest!
    for (const s of [-1, 1]) {
        curvedTube(head, [
            [s * 0.42, 0.34, 0.02],
            [s * 0.88, 0.48, 0.16],
            [s * 1.08, 0.88, 0.30],
            [s * 0.84, 1.24, 0.42]
        ], hornMat, 0.17, 0.018, 0.032, 16, 10);
        // Pointed-soft-tip drooping ox ears (outer crimson + inner peach!)
        pointedLeaf(head, coatMat, [s * 0.52, 0.16, -0.08], [0.15, s * 0.25, -s * 1.18], { width: 0.28, length: 0.52, thickness: 0.12, outline: 0.028 });
        pointedLeaf(head, muzzleMat, [s * 0.54, 0.14, -0.02], [0.15, s * 0.25, -s * 1.18], { width: 0.16, length: 0.34, thickness: 0.06, outline: 0 });
    }
    // Fiery pointed brow flame crest + expressive golden eyes!
    pointedLeaf(head, maneMat, [0, 0.48, 0.20], [0.42, 0, 0], { width: 0.30, length: 0.52, thickness: 0.16, curve: -0.22, outline: 0.028 });
    addCartoonEyes(head, { sep: 0.28, y: 0.16, z: 0.46, size: 0.145, irisHex: '#ffe038', angry: true, yawOut: 0.24 });

    // 4. Four Muscular Rounded Hoofed Legs + Curved Swishing Flame Tail
    const legs = [];
    const legGeo = makeSculptedGeo(0.28, 16, 12, (v) => { v.y *= 1.45; });
    const hoofGeo = makeSculptedGeo(0.25, 16, 12, (v) => {
        v.y *= 0.65;
        if (v.y < -0.10) v.y = -0.10 + (v.y + 0.10) * 0.25;
    });
    [[-0.64, 0.50, 0.68], [0.64, 0.50, 0.68], [-0.62, 0.50, -0.68], [0.62, 0.50, -0.68]].forEach(([x, y, z]) => {
        const lp = new THREE.Group();
        lp.position.set(x, y, z);
        sPart(lp, legGeo, coatMat, [0, -0.08, 0], [1, 1, 1], [0, 0, 0], 0.036);
        sPart(lp, hoofGeo, hoofMat, [0, -0.38, 0.03], [1, 1, 1.12], [0, 0, 0], 0.030);
        body.add(lp);
        legs.push(lp);
    });

    const tail = new THREE.Group();
    tail.position.set(0, 1.12, -1.24);
    body.add(tail);
    curvedTube(tail, [[0, 0, 0], [0, -0.14, -0.38], [0, -0.06, -0.74]], coatMat, 0.09, 0.055, 0.026, 10, 8);
    plumpLeaf(tail, maneMat, [0, -0.06, -0.74], [-1.25, 0, 0], { width: 0.34, length: 0.52, thickness: 0.24, outline: 0.030 });

    return makeRig(root, body, (dt, t, moving, wp, atkP, hitP) => {
        const b = moving ? Math.abs(Math.sin(wp)) * 0.16 : Math.sin(t * 3.0) * 0.04;
        body.position.y = b;
        body.position.z = atkP * 0.52;
        head.rotation.x = 0.06 + atkP * 0.55 - hitP * 0.25;
        tail.rotation.y = Math.sin(t * 5.2) * 0.35;
        const amp = moving ? 0.55 : 0.05;
        legs[0].rotation.x = Math.sin(wp) * amp;
        legs[1].rotation.x = -Math.sin(wp) * amp;
        legs[2].rotation.x = -Math.sin(wp) * amp;
        legs[3].rotation.x = Math.sin(wp) * amp;
    });
}

/** Species B: Blue Buff — Crystal Stag (苍蓝晶鹿 — Graceful Rounded Forest Spirit Deer, ZERO Cube Face!) */
function buildCrystalStag() {
    const tex = getTextures();
    const root = new THREE.Group();
    addContactShadow(root, 1.38);
    const body = new THREE.Group();
    root.add(body);

    const coatMat = toon('#2e78f0', { map: tex.furStripe });
    const lightFurMat = toon('#7cc4ff', { map: tex.furStripe });
    const creamMat = toon('#eef8ff');
    const innerEarMat = toon('#ffb4d2');
    const iceMat = toon('#64f4ff', { emissive: '#22c8ff', emissiveIntensity: 0.56 });
    const goldMat = toon('#ffd848');
    const hoofMat = toon('#1e2c52');

    // 1. Graceful Sculpted Deer Torso + Fluffy Cream Belly & Chest Ruff + Physically Attached Sapphire Collar Gem!
    const torsoGeo = makeSculptedGeo(0.68, 24, 18, (v) => {
        v.x *= 0.94; v.y *= 0.90; v.z *= 1.62;
        if (v.z > 0.25) v.y += (v.z - 0.25) * 0.16; // noble lifted chest
    });
    sPart(body, torsoGeo, coatMat, [0, 1.12, 0.0], [1, 1, 1], [0, 0, 0], 0.042);
    // Soft pale-blue dorsal spots & plush cream chest ruff
    sPart(body, new THREE.SphereGeometry(0.54, 18, 14), creamMat, [0, 0.98, 0.42], [0.95, 0.88, 1.05], [0, 0, 0], 0.0);
    for (const [sx, sy, sz, sr] of [[-0.56, 1.36, -0.25, 0.13], [0.56, 1.36, -0.25, 0.13], [-0.54, 1.24, -0.58, 0.10], [0.54, 1.24, -0.58, 0.10]]) {
        sPart(body, new THREE.SphereGeometry(sr, 10, 8), iceMat, [sx, sy, sz], [0.5, 1, 1.2], [0, 0, 0], 0.0);
    }
    // Snug golden collar band & physically attached glowing sapphire pendant (ZERO floating parts!)
    sPart(body, new THREE.TorusGeometry(0.42, 0.052, 10, 22), goldMat, [0, 1.48, 0.72], [1, 1, 1], [1.05, 0, 0], 0.026);
    const coreGem = sPart(body, new THREE.OctahedronGeometry(0.22, 0), iceMat, [0, 1.30, 1.10], [0.9, 1.28, 0.55], [0, 0, 0], 0.028, true);

    // 2. Graceful Arched Neck + Real Sculpted Cute-Noble Deer Head (ZERO Black Cube!)
    const head = new THREE.Group();
    head.position.set(0, 1.98, 0.78);
    body.add(head);

    // Smooth arched sapphire neck connecting chest seamlessly to head
    curvedTube(head, [[0, -0.78, -0.22], [0, -0.36, -0.10], [0, 0.04, 0.0]], coatMat, 0.36, 0.26, 0.036, 14, 12);
    // Fluffy cream throat-mane tuft on front of neck
    plumpLeaf(head, creamMat, [0, -0.52, 0.14], [2.45, 0, 0], { width: 0.42, length: 0.52, thickness: 0.24, outline: 0.028 });

    // Smooth sculpted rounded deer cranium (sapphire fur!)
    const deerHeadGeo = makeSculptedGeo(0.46, 22, 16, (v) => {
        v.x *= 0.96; v.y *= 0.92; v.z *= 1.14;
    });
    sPart(head, deerHeadGeo, coatMat, [0, 0.12, 0.06], [1, 1, 1], [0, 0, 0], 0.038);

    // Tapered soft-cream deer muzzle/snout + glossy dark deer nose + gentle smile!
    const deerMuzzleGeo = makeSculptedGeo(0.28, 18, 14, (v) => {
        v.x *= 0.96; v.y *= 0.76; v.z *= 1.36;
        if (v.z > 0.1) { v.x *= 0.84; v.y *= 0.86; }
    });
    sPart(head, deerMuzzleGeo, creamMat, [0, -0.02, 0.44], [1, 1, 1], [0.10, 0, 0], 0.032);
    sPart(head, new THREE.SphereGeometry(0.105, 12, 10), hoofMat, [0, 0.04, 0.80], [1.12, 0.82, 0.85], [0, 0, 0], 0.022);
    // Bright specular shine dot on cute deer nose!
    const noseHi = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
    noseHi.position.set(-0.03, 0.08, 0.88);
    head.add(noseHi);

    // Tapered pointed-with-soft-tip leaf-shaped deer ears (sapphire outer + soft pink inner ear!)
    for (const s of [-1, 1]) {
        pointedLeaf(head, coatMat, [s * 0.36, 0.34, -0.08], [-0.15, s * 0.32, -s * 0.86], { width: 0.28, length: 0.64, thickness: 0.11, curve: -0.14, outline: 0.028 });
        pointedLeaf(head, innerEarMat, [s * 0.38, 0.33, -0.02], [-0.15, s * 0.32, -s * 0.86], { width: 0.15, length: 0.42, thickness: 0.05, curve: -0.12, outline: 0 });
    }

    // Majestic Sweeping Pointed-Soft-Tip Branching Glowing Crystal Antlers + Snug Shoulder Crystal Shards!
    const stagShard = makeShardGeo(0.11, 0.42);
    for (const s of [-1, 1]) {
        sPart(body, stagShard, iceMat, [s * 0.56, 1.38, 0.40], [1, 1, 1], [-0.35, 0, -s * 0.68], 0.022, true);
        // Main sweeping curved antler beam tapering cleanly to a sleek curved crystal point!
        curvedTube(head, [
            [s * 0.18, 0.44, 0.02],
            [s * 0.48, 0.84, -0.06],
            [s * 0.72, 1.30, 0.04],
            [s * 0.58, 1.72, 0.20]
        ], iceMat, 0.095, 0.016, 0.026, 16, 9);
        // Front royal brow tine
        curvedTube(head, [
            [s * 0.36, 0.72, -0.02],
            [s * 0.44, 0.98, 0.26],
            [s * 0.34, 1.24, 0.46]
        ], iceMat, 0.065, 0.015, 0.022, 12, 8);
        // Outer crown tine
        curvedTube(head, [
            [s * 0.60, 1.08, -0.02],
            [s * 0.92, 1.26, -0.06],
            [s * 1.06, 1.56, 0.04]
        ], iceMat, 0.060, 0.014, 0.022, 12, 8);
    }

    // Big luminous cyan-white deer eyes with crisp sclera, pupils, dual catchlights & rosy glow cheeks!
    addCartoonEyes(head, { sep: 0.25, y: 0.16, z: 0.38, size: 0.145, irisHex: '#28d8ff', angry: false, yawOut: 0.32, cheekHex: '#84ecff', cheekOff: [0.06, -0.15, -0.04] });

    // 3. Four Slim Graceful Deer Legs with Frost Fetlock Cuffs & Rounded Cloven Hooves
    const legs = [];
    const upperLegGeo = makeSculptedGeo(0.16, 14, 10, (v) => { v.y *= 2.15; });
    const lowerLegGeo = makeSculptedGeo(0.11, 14, 10, (v) => { v.y *= 2.35; });
    const hoofGeo = makeSculptedGeo(0.14, 14, 10, (v) => {
        v.y *= 0.85; v.z *= 1.18;
        if (v.y < -0.08) v.y = -0.08 + (v.y + 0.08) * 0.25;
    });
    [[-0.42, 0.64, 0.62], [0.42, 0.64, 0.62], [-0.42, 0.64, -0.64], [0.42, 0.64, -0.64]].forEach(([x, y, z]) => {
        const lp = new THREE.Group();
        lp.position.set(x, y, z);
        sPart(lp, upperLegGeo, coatMat, [0, 0.08, 0], [1, 1, 1], [0, 0, 0], 0.030);
        sPart(lp, lowerLegGeo, lightFurMat, [0, -0.28, 0], [1, 1, 1], [0, 0, 0], 0.026);
        sPart(lp, new THREE.SphereGeometry(0.15, 10, 8), creamMat, [0, -0.44, -0.02], [1, 0.72, 1.1], [0, 0, 0], 0.022);
        sPart(lp, hoofGeo, hoofMat, [0, -0.56, 0.03], [1, 1, 1], [0, 0, 0], 0.024);
        body.add(lp);
        legs.push(lp);
    });

    // Cute fluffy cream-and-sapphire deer bobtail
    const tail = new THREE.Group();
    tail.position.set(0, 1.24, -1.04);
    body.add(tail);
    plumpLeaf(tail, coatMat, [0, 0, 0], [-0.95, 0, 0], { width: 0.34, length: 0.48, thickness: 0.24, outline: 0.030 });
    plumpLeaf(tail, creamMat, [0, -0.04, -0.06], [-0.95, 0, 0], { width: 0.24, length: 0.36, thickness: 0.16, outline: 0 });

    return makeRig(root, body, (dt, t, moving, wp, atkP, hitP) => {
        coreGem.rotation.y = Math.sin(t * 2.2) * 0.28;
        body.position.y = (moving ? Math.abs(Math.sin(wp)) * 0.16 : Math.sin(t * 2.5) * 0.05);
        head.rotation.x = atkP * 0.48 - hitP * 0.18 + Math.sin(t * 2.0) * 0.04;
        tail.rotation.y = Math.sin(t * 4.5) * 0.25;
        const amp = moving ? 0.58 : 0.04;
        legs[0].rotation.x = Math.sin(wp) * amp;
        legs[1].rotation.x = -Math.sin(wp) * amp;
        legs[2].rotation.x = -Math.sin(wp) * amp;
        legs[3].rotation.x = Math.sin(wp) * amp;
    });
}

/** Species C: Wolf Camp — Shadow Fox-Wolf (暗影疾狼 — Smooth Sleek Cute-Fierce Lupine!) */
function buildShadowWolf() {
    const tex = getTextures();
    const root = new THREE.Group();
    addContactShadow(root, 1.20);
    const body = new THREE.Group();
    root.add(body);

    const furMat = toon('#643cc8', { map: tex.furStripe });
    const darkFurMat = toon('#442694', { map: tex.furStripe });
    const ruffMat = toon('#efe4ff');
    const innerEarMat = toon('#ff9ec8');
    const noseMat = toon('#221430');

    // 1. Sleek rounded canine torso + plush sculpted cream chest mane + crimson collar
    const torsoGeo = makeSculptedGeo(0.56, 22, 16, (v) => { v.x *= 0.94; v.y *= 0.88; v.z *= 1.56; });
    sPart(body, torsoGeo, furMat, [0, 0.78, 0.0], [1, 1, 1], [0, 0, 0], 0.040);
    // Fluffy sculpted chest ruff (soft overlapping rounded tufts, zero sharp dodecahedron!)
    const ruffGeo = makeSculptedGeo(0.52, 18, 14, (v) => { v.x *= 1.08; v.y *= 0.96; v.z *= 0.82; });
    sPart(body, ruffGeo, ruffMat, [0, 0.84, 0.56], [1, 1, 1], [0, 0, 0], 0.036);
    sPart(body, new THREE.TorusGeometry(0.46, 0.072, 10, 22), toon('#d82a4c'), [0, 0.94, 0.66], [1, 1, 1], [0.28, 0, 0], 0.028);
    // Pointed golden collar studs around the wolf's crimson collar!
    const goldStudMat = toon('#ffd836');
    for (let i = 0; i < 5; i++) {
        const a = -0.9 + i * 0.45;
        curvedTube(body, [[Math.sin(a) * 0.44, 0.94 - Math.cos(a) * 0.10, 0.72 + Math.cos(a) * 0.34], [Math.sin(a) * 0.58, 0.90 - Math.cos(a) * 0.12, 0.82 + Math.cos(a) * 0.44]], goldStudMat, 0.052, 0.012, 0.016, 6, 6);
    }

    // 2. Smooth Sculpted Fox-Wolf Head + Tapered Rounded Muzzle + Tall Plush Ears
    const head = new THREE.Group();
    head.position.set(0, 1.12, 0.92);
    body.add(head);

    const skullGeo = makeSculptedGeo(0.46, 22, 16, (v) => {
        v.x *= 1.08; v.y *= 0.94; v.z *= 1.08;
        if (v.y < 0.0 && Math.abs(v.x) > 0.25) v.x *= 1.14; // cute fluffy cheek tufts!
    });
    sPart(head, skullGeo, furMat, [0, 0.02, 0], [1, 1, 1], [0, 0, 0], 0.038);
    // Smooth cream cheeks & rounded tapered wolf muzzle (NO 6-sided cone!)
    const snoutGeo = makeSculptedGeo(0.28, 18, 14, (v) => {
        v.x *= 0.96; v.y *= 0.78; v.z *= 1.48;
        if (v.z > 0.08) { v.x *= 0.80; v.y *= 0.82; }
    });
    sPart(head, snoutGeo, furMat, [0, -0.05, 0.42], [1, 1, 1], [0.06, 0, 0], 0.032);
    sPart(head, new THREE.SphereGeometry(0.22, 14, 12), ruffMat, [0, -0.14, 0.42], [1.06, 0.64, 1.24], [0, 0, 0], 0.026);
    // Cute glossy nose + highlight + tiny fangs
    sPart(head, new THREE.SphereGeometry(0.095, 12, 10), noseMat, [0, 0.01, 0.80], [1.1, 0.84, 0.85], [0, 0, 0], 0.020);
    const nHi = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
    nHi.position.set(-0.03, 0.05, 0.87); head.add(nHi);
    for (const s of [-0.11, 0.11]) {
        curvedTube(head, [[s, -0.12, 0.56], [s * 1.05, -0.22, 0.60], [s * 0.95, -0.32, 0.58]], toon('#ffffff'), 0.048, 0.012, 0.015, 8, 6);
    }
    // Tall sleek pointed-with-soft-tip wolf ears (尖中带一点小弧度!)
    for (const s of [-1, 1]) {
        pointedLeaf(head, furMat, [s * 0.28, 0.34, -0.04], [0.12, s * 0.16, -s * 0.22], { width: 0.30, length: 0.68, thickness: 0.14, curve: -0.12, outline: 0.030 });
        pointedLeaf(head, innerEarMat, [s * 0.28, 0.34, 0.03], [0.12, s * 0.16, -s * 0.22], { width: 0.17, length: 0.44, thickness: 0.06, curve: -0.10, outline: 0 });
    }
    addCartoonEyes(head, { sep: 0.22, y: 0.10, z: 0.38, size: 0.135, irisHex: '#ffd028', angry: true, yawOut: 0.24 });

    // 3. Four Swift Rounded Legs with Plush Cream Paws + Sleek Curved Claws + Pointed-Tip Fluffy Tail!
    const legs = [];
    const legGeo = makeSculptedGeo(0.14, 14, 10, (v) => { v.y *= 2.15; });
    const pawGeo = makeSculptedGeo(0.15, 14, 10, (v) => { v.y *= 0.72; v.z *= 1.24; });
    [[-0.34, 0.42, 0.48], [0.34, 0.42, 0.48], [-0.34, 0.42, -0.48], [0.34, 0.42, -0.48]].forEach(([x, y, z]) => {
        const lp = new THREE.Group();
        lp.position.set(x, y, z);
        sPart(lp, legGeo, darkFurMat, [0, -0.06, 0], [1, 1, 1], [0, 0, 0], 0.028);
        sPart(lp, pawGeo, ruffMat, [0, -0.34, 0.05], [1, 1, 1], [0, 0, 0], 0.026);
        for (const cx of [-0.07, 0, 0.07]) {
            curvedTube(lp, [[cx, -0.36, 0.16], [cx, -0.39, 0.29]], noseMat, 0.028, 0.008, 0.010, 6, 6);
        }
        body.add(lp);
        legs.push(lp);
    });

    const tail = new THREE.Group();
    tail.position.set(0, 0.88, -0.82);
    body.add(tail);
    curvedTube(tail, [[0, 0, 0], [0, 0.28, -0.46], [0, 0.62, -0.86]], furMat, 0.18, 0.24, 0.034, 12, 10);
    pointedLeaf(tail, ruffMat, [0, 0.56, -0.80], [-0.72, 0, 0], { width: 0.44, length: 0.64, thickness: 0.36, curve: 0.18, outline: 0.032 });

    return makeRig(root, body, (dt, t, moving, wp, atkP, hitP) => {
        body.position.y = (moving ? Math.abs(Math.sin(wp)) * 0.22 : Math.sin(t * 3.8) * 0.04) + atkP * 0.35;
        body.position.z = atkP * 0.55;
        tail.rotation.y = Math.sin(t * 6.5) * 0.42;
        head.rotation.x = atkP * 0.25 - hitP * 0.2;
        const amp = moving ? 0.72 : 0.05;
        legs[0].rotation.x = Math.sin(wp) * amp;
        legs[1].rotation.x = Math.sin(wp + 0.5) * amp;
        legs[2].rotation.x = -Math.sin(wp) * amp;
        legs[3].rotation.x = -Math.sin(wp + 0.5) * amp;
    });
}

/** Species D: Golem Camp — Moss Stone Golem (苔岩巨像 — Clean Pale Granite Boulder Giant + Super-Readable Face!) */
function buildMossGolem() {
    const tex = getTextures();
    const root = new THREE.Group();
    addContactShadow(root, 1.56);
    const body = new THREE.Group();
    root.add(body);

    const rockMat = toon('#ded8ca', { map: tex.golemRock });
    const faceStoneMat = toon('#ece6d8'); // Ultra-clean warm pale limestone face so eyes, brow & smile pop!
    const darkRockMat = toon('#b4ada0', { map: tex.golemRock });
    const mossMat = toon('#44cf36');
    const lightMossMat = toon('#78e84c');
    const coreMat = toon('#ffca24', { emissive: '#ff9610', emissiveIntensity: 0.78 });

    // 1. Organic Merged Warm River-Boulder Torso (clean pale stone, ZERO zigzag camo!)
    sPart(body, makeBoulderGeo(0.96, 1.1, 1.14, 0.94, 0.88), rockMat, [0, 1.24, 0], [1, 1, 1], [0, 0, 0], 0.048);
    sPart(body, makeBoulderGeo(0.68, 2.3, 1.08, 0.72, 0.88), darkRockMat, [0, 0.64, 0], [1, 1, 1], [0, 0, 0], 0.042);
    // Glowing amber forest-heart crystal nestled in carved stone chest ring!
    sPart(body, new THREE.TorusGeometry(0.32, 0.075, 10, 18), darkRockMat, [0, 1.18, 0.78], [1, 1.1, 0.7], [0, 0, 0], 0.028);
    const coreGem = sPart(body, new THREE.OctahedronGeometry(0.26, 0), coreMat, [0, 1.18, 0.82], [0.95, 1.18, 0.58], [0, 0, 0], 0.028, true);

    // Asymmetric chiseled shoulder boulders + bright lush moss cushions + POINTED glowing amber crystal shards!
    const shardBig = makeShardGeo(0.16, 0.66);
    const shardSm  = makeShardGeo(0.11, 0.44);
    for (const s of [-1, 1]) {
        sPart(body, makeBoulderGeo(0.56, s > 0 ? 3.5 : 4.7, 1.15, 0.92, 1.05), rockMat, [s * 0.88, 1.72, -0.02], [1, 1, 1], [0, 0, -s * 0.18], 0.042);
        const mossCap = makeSculptedGeo(0.46, 16, 12, (v) => { v.x *= 1.18; v.y *= 0.52; v.z *= 1.08; });
        sPart(body, mossCap, s > 0 ? mossMat : lightMossMat, [s * 0.90, 2.08, 0.0], [1, 1, 1], [0, 0, -s * 0.16], 0.032);
        pointedLeaf(body, lightMossMat, [s * 1.14, 1.88, 0.24], [0.55, s * 0.4, -s * 0.85], { width: 0.26, length: 0.48, thickness: 0.10 });
        // Pointed beveled amber crystal shard cluster jutting cleanly from each shoulder!
        sPart(body, shardBig, coreMat, [s * 0.94, 2.12, -0.18], [1, 1, 1], [-0.24, 0, -s * 0.36], 0.026, true);
        sPart(body, shardSm,  coreMat, [s * 1.14, 1.98, -0.06], [1, 1, 1], [-0.14, 0, -s * 0.64], 0.022, true);
    }
    // Cute yellow daisy blossom + white petals sprouting on right mossy shoulder!
    const flGrp = new THREE.Group();
    flGrp.position.set(0.84, 2.34, 0.10);
    body.add(flGrp);
    curvedTube(flGrp, [[0, -0.14, 0], [0.04, 0.10, 0.02]], mossMat, 0.045, 0.035, 0.016, 6, 6);
    for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        plumpLeaf(flGrp, toon('#fffcf0'), [0.04 + Math.cos(a) * 0.06, 0.12, 0.02 + Math.sin(a) * 0.06], [1.1, a, 0], { width: 0.12, length: 0.20, thickness: 0.05, outline: 0.016 });
    }
    sPart(flGrp, new THREE.SphereGeometry(0.11, 10, 8), toon('#ffd828'), [0.04, 0.14, 0.02], [1, 0.72, 1], [0, 0, 0], 0.018);

    // 2. Super-Readable Clean Pale-Limestone Rounded Head with Big Expressive Eyes, Brow & Friendly-Fierce Smile!
    const head = new THREE.Group();
    head.position.set(0, 2.10, 0.26);
    body.add(head);
    sPart(head, makeBoulderGeo(0.58, 7.1, 1.18, 0.90, 1.02), faceStoneMat, [0, 0.02, 0], [1, 1, 1], [0, 0, 0], 0.040);
    // Bright separate moss hair-cap resting cleanly on crown
    const headMoss = makeSculptedGeo(0.52, 16, 12, (v) => { v.x *= 1.22; v.y *= 0.42; v.z *= 1.06; });
    sPart(head, headMoss, mossMat, [0, 0.40, -0.02], [1, 1, 1], [0, 0, 0], 0.032);
    // Cute rounded pebble nose & warm carved smile arc so face reads instantly!
    sPart(head, new THREE.SphereGeometry(0.11, 12, 10), darkRockMat, [0, -0.02, 0.56], [1.15, 0.85, 0.75], [0, 0, 0], 0.022);
    const smile = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.032, 8, 18, Math.PI * 0.78), new THREE.MeshBasicMaterial({ color: '#241733' }));
    smile.position.set(0, -0.14, 0.54);
    smile.rotation.set(0.12, 0, Math.PI * 1.11);
    head.add(smile);
    // Big bright readable golden-amber eyes with bold dark brows, white sclera, dual highlights & rosy stone cheeks!
    addCartoonEyes(head, { sep: 0.27, y: 0.10, z: 0.49, size: 0.165, irisHex: '#ffa814', angry: true, browHex: '#3c6e2c', yawOut: 0.16, cheekHex: '#eab4a2', cheekOff: [0.06, -0.17, -0.02] });

    // 3. Articulated Organic Boulder Arms & Rounded Pebble-Knuckle Fists (ZERO box limbs!)
    const armL = new THREE.Group(); armL.position.set(-1.18, 1.54, 0.08); body.add(armL);
    const armR = new THREE.Group(); armR.position.set(1.18, 1.54, 0.08); body.add(armR);
    for (const [arm, s] of [[armL, -1], [armR, 1]]) {
        sPart(arm, makeBoulderGeo(0.34, s > 0 ? 9.1 : 10.4, 0.92, 1.34, 0.96), darkRockMat, [s * 0.10, -0.34, 0], [1, 1, 1], [0, 0, s * 0.10], 0.036);
        // Huge rounded river-stone boulder fist + moss wrist band!
        sPart(arm, new THREE.TorusGeometry(0.30, 0.085, 8, 16), mossMat, [s * 0.14, -0.62, 0.04], [1, 1, 1], [Math.PI / 2, 0, 0], 0.026);
        sPart(arm, makeBoulderGeo(0.46, s > 0 ? 11.2 : 12.6, 1.06, 0.96, 1.12), rockMat, [s * 0.16, -0.92, 0.10], [1, 1, 1], [0, 0, 0], 0.040);
    }

    // 4. Sturdy Rounded Tree-Stump Granite Legs & Mossy Boulder Feet
    const legL = new THREE.Group(); legL.position.set(-0.48, 0.54, 0); body.add(legL);
    const legR = new THREE.Group(); legR.position.set(0.48, 0.54, 0); body.add(legR);
    sPart(legL, makeBoulderGeo(0.38, 13.1, 0.96, 1.16, 1.14), darkRockMat, [0, -0.18, 0.04], [1, 1, 1], [0, 0, 0], 0.036);
    sPart(legR, makeBoulderGeo(0.38, 14.5, 0.96, 1.16, 1.14), darkRockMat, [0, -0.18, 0.04], [1, 1, 1], [0, 0, 0], 0.036);

    return makeRig(root, body, (dt, t, moving, wp, atkP, hitP) => {
        coreGem.rotation.y = Math.sin(t * 2.5) * 0.3;
        body.position.y = (moving ? Math.abs(Math.sin(wp)) * 0.12 : Math.sin(t * 2.0) * 0.03);
        body.rotation.z = moving ? Math.sin(wp) * 0.07 : 0;
        const slam = atkP > 0 ? -Math.sin(atkP * Math.PI * 0.85) * 1.4 : 0;
        armL.rotation.x = slam + (moving ? Math.sin(wp) * 0.35 : Math.sin(t * 2.0) * 0.06);
        armR.rotation.x = slam + (moving ? -Math.sin(wp) * 0.35 : -Math.sin(t * 2.0) * 0.06);
        legL.rotation.x = moving ? -Math.sin(wp) * 0.38 : 0;
        legR.rotation.x = moving ? Math.sin(wp) * 0.38 : 0;
    });
}

/** Species E: Raptor Camp — Suncrest Raptor (炽羽彩鸟 — Smooth Feathered Tropical Bird, ZERO Box Wings!) */
function buildSunRaptor() {
    const tex = getTextures();
    const root = new THREE.Group();
    addContactShadow(root, 1.08);
    const body = new THREE.Group();
    root.add(body);

    const redMat = toon('#f44820', { map: tex.furStripe });
    const goldMat = toon('#ffd82c', { map: tex.furStripe });
    const creamMat = toon('#fff0b2');
    const tealMat = toon('#1ccce0');
    const beakMat = toon('#ffa018');

    // 1. Plump smooth tropical bird torso + warm golden-cream breast plumage
    const torsoGeo = makeSculptedGeo(0.58, 22, 16, (v) => { v.x *= 0.94; v.y *= 0.90; v.z *= 1.32; });
    sPart(body, torsoGeo, redMat, [0, 0.94, 0], [1, 1, 1], [-0.24, 0, 0], 0.040);
    sPart(body, new THREE.SphereGeometry(0.46, 16, 12), creamMat, [0, 0.84, 0.24], [0.88, 0.86, 0.94], [0, 0, 0], 0.0);

    // 2. Smooth Bird Head + Curved Two-Part Hooked Beak + 3 Graceful Curved Crest Plumes!
    const head = new THREE.Group();
    head.position.set(0, 1.44, 0.54);
    body.add(head);
    sPart(head, new THREE.SphereGeometry(0.40, 20, 16), redMat, [0, 0, 0], [0.96, 0.96, 1.10], [0, 0, 0], 0.036);
    // Distinct hooked pointed raptor beak (尖中带一点小弧度!) + snug lower mandible
    curvedTube(head, [[0, 0.06, 0.32], [0, 0.05, 0.60], [0, -0.14, 0.82]], beakMat, 0.16, 0.016, 0.028, 12, 9);
    sPart(head, makeSculptedGeo(0.14, 12, 10, (v) => { v.x *= 0.90; v.y *= 0.52; v.z *= 1.50; }), toon('#e87810'), [0, -0.11, 0.44], [1, 1, 1], [0.12, 0, 0], 0.022);
    // Triple sweeping pointed-soft-tip suncrest plumes!
    [[-0.14, 0.32, -0.14, goldMat, 0.34, 0.64], [0, 0.36, -0.18, tealMat, 0.0, 0.74], [0.14, 0.32, -0.14, goldMat, -0.34, 0.64]].forEach(([x, y, z, m, rz, len]) => {
        pointedLeaf(head, m, [x, y, z], [-0.72, 0, rz], { width: 0.19, length: len, thickness: 0.08, curve: -0.18, outline: 0.024 });
    });
    addCartoonEyes(head, { sep: 0.24, y: 0.08, z: 0.28, size: 0.135, irisHex: '#ffe44a', angry: true, yawOut: 0.42, cheekHex: '#ff8a78', cheekOff: [0.04, -0.14, -0.02] });

    // 3. Layered Sculpted Pointed-Tip Multi-Feather Wings!
    const wingL = new THREE.Group(); wingL.position.set(-0.48, 1.06, 0.08); body.add(wingL);
    const wingR = new THREE.Group(); wingR.position.set(0.48, 1.06, 0.08); body.add(wingR);
    for (const [wg, s] of [[wingL, -1], [wingR, 1]]) {
        [
            { ox: 0.06, oz: 0.08, ry: 0.12, rz: 1.32, len: 0.88, m: goldMat },
            { ox: 0.04, oz: -0.04, ry: -0.08, rz: 1.48, len: 0.76, m: redMat },
            { ox: 0.02, oz: -0.16, ry: -0.26, rz: 1.62, len: 0.64, m: tealMat },
        ].forEach(f => {
            pointedLeaf(wg, f.m, [s * f.ox, 0, f.oz], [0.15, s * f.ry, -s * f.rz], { width: 0.26, length: f.len, thickness: 0.10, curve: -0.12, outline: 0.026 });
        });
    }

    // 4. Fanned Pointed-Tip Tail Feathers!
    const tail = new THREE.Group();
    tail.position.set(0, 0.96, -0.68);
    body.add(tail);
    [-0.36, 0, 0.36].forEach((a, i) => {
        pointedLeaf(tail, i === 1 ? tealMat : goldMat, [Math.sin(a) * 0.14, 0.04, -0.06], [-1.35, a, 0], { width: 0.24, length: 0.94, thickness: 0.09, curve: 0.14, outline: 0.026 });
    });

    // 5. Bird Legs with Three-Toed Feet & Curved Pointed Dark Talons!
    const talonMat = toon('#241830');
    const legL = new THREE.Group(); legL.position.set(-0.24, 0.52, 0); body.add(legL);
    const legR = new THREE.Group(); legR.position.set(0.24, 0.52, 0); body.add(legR);
    for (const lp of [legL, legR]) {
        curvedTube(lp, [[0, 0.04, 0], [0, -0.22, -0.06], [0, -0.44, 0.02]], beakMat, 0.08, 0.06, 0.022, 8, 8);
        for (const a of [-0.42, 0, 0.42]) {
            const tx = Math.sin(a) * 0.12, tz = Math.cos(a) * 0.14;
            sPart(lp, makeSculptedGeo(0.075, 10, 8, (v) => { v.x *= 0.72; v.y *= 0.58; v.z *= 1.85; }), beakMat, [tx, -0.46, tz], [1, 1, 1], [0, a, 0], 0.018);
            curvedTube(lp, [[tx * 1.4, -0.46, tz * 1.7], [tx * 1.9, -0.52, tz * 2.4]], talonMat, 0.032, 0.008, 0.010, 6, 6);
        }
    }

    return makeRig(root, body, (dt, t, moving, wp, atkP, hitP) => {
        const flap = Math.sin(t * (moving || atkP > 0 ? 15 : 6)) * (moving || atkP > 0 ? 0.55 : 0.16);
        wingL.rotation.z = flap;
        wingR.rotation.z = -flap;
        body.position.y = (moving ? Math.abs(Math.sin(wp)) * 0.2 : Math.sin(t * 4.2) * 0.05) + atkP * 0.28;
        head.rotation.x = atkP * 0.55;
        legL.rotation.x = moving ? Math.sin(wp) * 0.65 : 0;
        legR.rotation.x = moving ? -Math.sin(wp) * 0.65 : 0;
    });
}

/** Species F: Treasure Crab (河道金蟹 — Smooth Glossy Coral Crab with Sculpted Pincers & Cute Smile!) */
function buildTreasureCrab() {
    const tex = getTextures();
    const root = new THREE.Group();
    addContactShadow(root, 1.28);
    const body = new THREE.Group();
    root.add(body);

    const shellMat = toon('#ffffff', { map: tex.crabShell });
    const bellyMat = toon('#ffe2a4');
    const clawMat = toon('#f44424');
    const goldMat = toon('#ffe028', { map: tex.metalShine, emissive: '#ff9c10', emissiveIntensity: 0.32 });
    const gemMat = toon('#ff2058', { emissive: '#ff1046', emissiveIntensity: 0.65 });

    // 1. Smooth Glossy Rounded Carapace + Warm Belly + Snug Treasure Strap & Coins!
    const crabShellGeo = makeSculptedGeo(0.90, 26, 18, (v) => { v.x *= 1.24; v.y *= 0.58; v.z *= 0.96; });
    sPart(body, crabShellGeo, shellMat, [0, 0.60, 0], [1, 1, 1], [0, 0, 0], 0.044);
    sPart(body, new THREE.SphereGeometry(0.76, 18, 12), bellyMat, [0, 0.44, 0.06], [1.14, 0.40, 0.88], [0, 0, 0], 0.030);
    // Cute smiling crab mouth & rosy cheeks right on front of carapace!
    const smile = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.028, 8, 16, Math.PI * 0.82), new THREE.MeshBasicMaterial({ color: '#3a1414' }));
    smile.position.set(0, 0.54, 0.86);
    smile.rotation.set(0.15, 0, Math.PI * 1.09);
    body.add(smile);
    for (const s of [-0.34, 0.34]) {
        sPart(body, new THREE.SphereGeometry(0.10, 10, 8), toon('#ff8aa2'), [s, 0.56, 0.78], [1.1, 0.68, 0.4], [0, s * 0.35, 0], 0.0);
    }

    // Small pointed-soft-tip coral rim spikes along rear carapace edge!
    for (const a of [-2.4, -1.9, -1.4, 1.4, 1.9, 2.4]) {
        const sx = Math.sin(a) * 1.02, sz = Math.cos(a) * 0.78;
        curvedTube(body, [[sx, 0.62, sz], [sx * 1.18, 0.74, sz * 1.18]], clawMat, 0.085, 0.016, 0.020, 7, 7);
    }

    // Snug leather belt + gleaming stacked gold coins & pointed faceted ruby crystal on shell!
    sPart(body, new THREE.TorusGeometry(0.84, 0.075, 10, 26), toon('#663a1e'), [0, 0.76, 0], [1.16, 0.74, 1.0], [Math.PI / 2, 0, 0], 0.030);
    sPart(body, new THREE.CylinderGeometry(0.36, 0.38, 0.22, 16), goldMat, [-0.14, 1.12, -0.06], [1, 1, 1], [0, 0, 0], 0.028);
    sPart(body, new THREE.CylinderGeometry(0.30, 0.32, 0.18, 16), goldMat, [0.22, 1.08, 0.08], [1, 1, 1], [0, 0, 0], 0.026);
    sPart(body, makeShardGeo(0.20, 0.56), gemMat, [0.02, 1.18, 0.0], [1, 1, 1], [0, 0, 0], 0.026, true);

    // 2. Cute Curved Eyestalks with Big Glossy Expressive Cartoon Eyes + Dual Highlights!
    const stalkL = new THREE.Group(); stalkL.position.set(-0.34, 0.86, 0.66); body.add(stalkL);
    const stalkR = new THREE.Group(); stalkR.position.set(0.34, 0.86, 0.66); body.add(stalkR);
    const whiteMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    const pupilMat = new THREE.MeshBasicMaterial({ color: '#1b1226' });
    const irisMat = new THREE.MeshBasicMaterial({ color: '#2694ff' });
    for (const [st, s] of [[stalkL, -1], [stalkR, 1]]) {
        curvedTube(st, [[0, 0, 0], [s * 0.05, 0.22, 0.04], [s * 0.04, 0.40, 0.06]], clawMat, 0.085, 0.068, 0.022, 8, 8);
        const eb = new THREE.Group(); eb.position.set(s * 0.04, 0.44, 0.07); st.add(eb);
        sPart(eb, new THREE.SphereGeometry(0.21, 16, 12), whiteMat, [0, 0, 0], [1, 1.06, 0.92], [0, 0, 0], 0.028);
        const ir = new THREE.Mesh(new THREE.SphereGeometry(0.135, 12, 10), irisMat); ir.position.set(0, 0, 0.13); eb.add(ir);
        const pu = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), pupilMat); pu.position.set(0, 0, 0.19); eb.add(pu);
        const h1 = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 6), whiteMat); h1.position.set(-0.06, 0.07, 0.23); eb.add(h1);
        const h2 = new THREE.Mesh(new THREE.SphereGeometry(0.026, 6, 6), whiteMat); h2.position.set(0.05, -0.05, 0.24); eb.add(h2);
    }

    // 3. Curved Crescent Pointed-Soft-Tip Snapping Crab Pincers (distinct upper & lower curved jaws!)
    const clawL = new THREE.Group(); clawL.position.set(-0.92, 0.56, 0.52); body.add(clawL);
    const clawR = new THREE.Group(); clawR.position.set(0.92, 0.56, 0.52); body.add(clawR);
    for (const [cl, s] of [[clawL, -1], [clawR, 1]]) {
        curvedTube(cl, [[0, 0, 0], [s * 0.18, 0.04, 0.22], [s * 0.14, 0.08, 0.44]], clawMat, 0.12, 0.13, 0.026, 8, 8);
        // Sculpted palm + outer curved pointed pincer tip (尖中带一点小弧度!)
        sPart(cl, new THREE.SphereGeometry(0.26, 16, 12), clawMat, [s * 0.14, 0.08, 0.56], [1.05, 0.86, 1.12], [0, 0, 0], 0.032);
        curvedTube(cl, [[s * 0.24, 0.09, 0.62], [s * 0.26, 0.10, 0.94], [s * 0.04, 0.10, 1.18]], clawMat, 0.17, 0.020, 0.028, 12, 9);
        // Inner golden-tipped curved pointed thumb pincer!
        curvedTube(cl, [[-s * 0.02, 0.07, 0.62], [-s * 0.16, 0.07, 0.88], [-s * 0.02, 0.08, 1.10]], goldMat, 0.12, 0.018, 0.024, 10, 8);
    }

    // 4. Six Curved Jointed Scuttling Crab Legs tapering cleanly to pointed-soft tips!
    const legs = [];
    for (const s of [-1, 1]) {
        for (const zi of [-0.40, 0, 0.40]) {
            const lp = new THREE.Group();
            lp.position.set(s * 0.94, 0.46, zi);
            curvedTube(lp, [[0, 0, 0], [s * 0.36, 0.06, zi * 0.18], [s * 0.56, -0.42, zi * 0.30]], clawMat, 0.095, 0.018, 0.024, 10, 8);
            body.add(lp);
            legs.push(lp);
        }
    }

    return makeRig(root, body, (dt, t, moving, wp, atkP, hitP) => {
        body.position.y = moving ? Math.abs(Math.sin(wp * 1.4)) * 0.12 : Math.sin(t * 3.0) * 0.03;
        body.rotation.y = moving ? Math.sin(wp) * 0.16 : 0;
        clawL.rotation.y = Math.sin(t * 4.0) * 0.18 + atkP * 0.65;
        clawR.rotation.y = -Math.sin(t * 4.0) * 0.18 - atkP * 0.65;
        stalkL.rotation.z = Math.sin(t * 3.5) * 0.12;
        stalkR.rotation.z = -Math.sin(t * 3.5) * 0.12;
        legs.forEach((lp, i) => {
            lp.rotation.y = moving ? Math.sin(wp * 1.6 + i * 1.3) * 0.45 : Math.sin(t * 2 + i) * 0.06;
        });
    });
}

export function buildJungleMonster(kind) {
    if (kind === 'epic') return buildRiverTurtle();
    if (kind === 'red') return buildEmberBull();
    if (kind === 'blue') return buildCrystalStag();
    if (kind === 'wolf') return buildShadowWolf();
    if (kind === 'golem') return buildMossGolem();
    if (kind === 'raptor') return buildSunRaptor();
    if (kind === 'crab') return buildTreasureCrab();
    return buildShadowWolf();
}

// ============================================================================
// 3. FOUR DISTINCT TEAM MINION SOLDIER CLASSES (Cute Armed Critters + Walk!)
// ============================================================================
export function buildMinionModel(team, kind) {
    const tex = getTextures();
    const root = new THREE.Group();
    addContactShadow(root, kind === 'super' ? 1.18 : (kind === 'cannon' ? 1.10 : 0.80));
    const body = new THREE.Group();
    root.add(body);

    const isBlue = team === 0;
    // Printed-comic high-contrast Team Palette (Cobalt Steel-Blue vs Vermilion Rust-Red, Mustard Brass, Slate Steel!)
    const teamMat = toon(isBlue ? '#2878d8' : '#d93c34', { map: tex.clothStitch });
    const armorTeamMat = toon(isBlue ? '#246ec8' : '#cc322c', { map: tex.metalShine });
    const darkTeamMat = toon(isBlue ? '#164688' : '#8a1e20', { map: tex.metalShine });
    const skinMat = toon(isBlue ? '#faeed4' : '#f6e2c4');
    const goldMat = toon('#f4c430', { map: tex.metalShine });
    const steelMat = toon('#cdd8e0', { map: tex.metalShine });
    const ironMat = toon('#4a545e', { map: tex.metalShine });
    const leatherMat = toon('#6c4226');
    const woodMat = toon('#ffffff', { map: tex.woodPlank });
    const hazMat = toon('#ffffff', { map: tex.hazardStripe });

    if (kind === 'cannon') {
        // --- Comic Siege Cannon-Cart: Riveted Timber Carriage, Spoked Iron-Rim Wheels, Armored Gun Shield, Ammo Box & Goggled Gunner! ---
        const hull = sPart(body, new THREE.BoxGeometry(0.96, 0.34, 1.24), woodMat, [0, 0.44, 0], [1, 1, 1], [0, 0, 0], 0.036, true, 28);
        // Sloped armored iron front gun shield with viewing slit & hazard bumper
        sPart(body, new THREE.BoxGeometry(1.06, 0.62, 0.12), armorTeamMat, [0, 0.82, 0.56], [1, 1, 1], [-0.22, 0, 0], 0.032, true, 26);
        sPart(body, new THREE.BoxGeometry(0.98, 0.14, 0.14), hazMat, [0, 0.36, 0.64], [1, 1, 1], [0, 0, 0], 0.024, true, 30);
        // Riveted iron side rails & rear ammo crate with iron cannonballs
        for (const sx of [-0.46, 0.46]) {
            sPart(body, new THREE.BoxGeometry(0.10, 0.22, 1.18), ironMat, [sx, 0.64, -0.02], [1, 1, 1], [0, 0, 0], 0.024, true, 30);
        }
        sPart(body, new THREE.BoxGeometry(0.54, 0.26, 0.34), woodMat, [0, 0.68, -0.46], [1, 1, 1], [0, 0, 0], 0.026, true, 28);
        for (const bx of [-0.14, 0, 0.14]) {
            sPart(body, new THREE.SphereGeometry(0.09, 10, 8), ironMat, [bx, 0.84, -0.46], [1, 1, 1], [0, 0, 0], 0.018);
        }
        // 4 Detailed Spoked Wheels with Iron Tire Rims & Brass Hubs!
        const wheels = [];
        const rimGeo = new THREE.TorusGeometry(0.30, 0.065, 8, 16);
        const spokeGeo = new THREE.BoxGeometry(0.055, 0.56, 0.06);
        const hubGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.16, 10);
        [[-0.56, 0.34, 0.42], [0.56, 0.34, 0.42], [-0.56, 0.34, -0.42], [0.56, 0.34, -0.42]].forEach(([x, y, z]) => {
            const wp = new THREE.Group();
            wp.position.set(x, y, z);
            sPart(wp, rimGeo, ironMat, [0, 0, 0], [1, 1, 1], [0, Math.PI / 2, 0], 0.024);
            for (let k = 0; k < 3; k++) {
                sPart(wp, spokeGeo, woodMat, [0, 0, 0], [1, 1, 1], [k * Math.PI / 3, 0, 0], 0.012);
            }
            sPart(wp, hubGeo, goldMat, [0, 0, 0], [1, 1, 1], [0, 0, Math.PI / 2], 0.018);
            body.add(wp);
            wheels.push(wp);
        });
        // Heavy Tapered Reinforced Cannon Barrel + Brass Trunnion Bands + Flared Muzzle!
        const barrel = new THREE.Group();
        barrel.position.set(0, 0.90, 0.08);
        body.add(barrel);
        sPart(barrel, new THREE.CylinderGeometry(0.20, 0.29, 1.24, 14), darkTeamMat, [0, 0.04, 0.32], [1, 1, 1], [Math.PI / 2 - 0.10, 0, 0], 0.036, false, 35);
        sPart(barrel, new THREE.TorusGeometry(0.25, 0.055, 8, 16), goldMat, [0, 0.02, 0.24], [1, 1, 1], [-0.10, 0, 0], 0.020);
        sPart(barrel, new THREE.TorusGeometry(0.22, 0.06, 8, 16), goldMat, [0, 0.10, 0.90], [1, 1, 1], [-0.10, 0, 0], 0.022);
        sPart(barrel, new THREE.CylinderGeometry(0.14, 0.14, 0.08, 12), new THREE.MeshBasicMaterial({ color: INK }), [0, 0.11, 0.94], [1, 1, 1], [Math.PI / 2 - 0.10, 0, 0], 0);
        // Cute Goggled Helmeted Artillery Critter peeking behind the gun!
        const gunner = new THREE.Group();
        gunner.position.set(0, 1.06, -0.26);
        body.add(gunner);
        sPart(gunner, new THREE.SphereGeometry(0.27, 14, 10), skinMat, [0, 0, 0], [1, 0.95, 1], [0, 0, 0], 0.028);
        sPart(gunner, new THREE.SphereGeometry(0.30, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.54), armorTeamMat, [0, 0.06, 0], [1, 1, 1], [0, 0, 0], 0.026);
        sPart(gunner, new THREE.TorusGeometry(0.29, 0.04, 6, 16), leatherMat, [0, 0.12, 0], [1, 1, 1], [Math.PI / 2, 0, 0], 0.016);
        addCartoonEyes(gunner, { sep: 0.12, y: 0.01, z: 0.24, size: 0.078, irisHex: isBlue ? '#2488ee' : '#e03630' });

        return makeRig(root, body, (dt, t, moving, wp, atkP, hitP) => {
            if (moving) wheels.forEach(w => { w.rotation.x += dt * 7.5; });
            body.position.y = moving ? Math.abs(Math.sin(wp)) * 0.06 : 0;
            barrel.position.z = 0.08 - atkP * 0.34;
            barrel.rotation.x = -atkP * 0.18;
            gunner.position.y = 1.06 + Math.sin(t * 5.0) * 0.04;
        });
    }

    if (kind === 'ranged') {
        // --- Comic Ranged Mage Critter: Layered Mantle Cloak, Curved Pointed Wizard Hat w/ Brass Buckle & Runed Crystal Staff! ---
        const robeGeo = new THREE.CylinderGeometry(0.28, 0.50, 0.88, 12);
        sPart(body, robeGeo, teamMat, [0, 0.56, 0], [1, 1, 1], [0, 0, 0], 0.036, false, 38);
        // Layered shoulder capelet + gold trim belt
        sPart(body, new THREE.CylinderGeometry(0.32, 0.46, 0.24, 12), darkTeamMat, [0, 0.84, 0], [1, 1, 1], [0, 0, 0], 0.026, false, 35);
        sPart(body, new THREE.TorusGeometry(0.37, 0.055, 6, 16), goldMat, [0, 0.54, 0], [1, 1, 1], [Math.PI / 2, 0, 0], 0.020);
        // Head + Sculpted Curved Pointed-Soft-Tip Wizard Hat!
        const head = new THREE.Group(); head.position.set(0, 1.06, 0.04); body.add(head);
        sPart(head, new THREE.SphereGeometry(0.33, 16, 12), skinMat, [0, 0, 0], [1, 0.94, 1], [0, 0, 0], 0.032);
        addCartoonEyes(head, { sep: 0.14, y: 0.01, z: 0.29, size: 0.086, irisHex: isBlue ? '#2898ee' : '#e03630' });
        // Wavy brim + curved pointed-tip hat spire + brass star buckle
        sPart(head, new THREE.CylinderGeometry(0.56, 0.58, 0.075, 16), darkTeamMat, [0, 0.22, 0], [1, 1, 1], [-0.06, 0, 0], 0.026);
        curvedTube(head, [[0, 0.24, 0], [-0.04, 0.56, -0.04], [0.06, 0.84, -0.14], [0.16, 1.00, -0.26]], teamMat, 0.34, 0.032, 0.034, 12, 12);
        sPart(head, new THREE.TorusGeometry(0.34, 0.052, 8, 16), goldMat, [0, 0.28, 0], [1, 1, 1], [Math.PI / 2, 0, 0], 0.020);
        sPart(head, new THREE.OctahedronGeometry(0.095, 0), goldMat, [0, 0.32, 0.34], [1, 1, 0.45], [0, 0, 0], 0.016, false, 20);

        // Crooked Runed Wooden Staff with Riveted Iron Collar & Ink-Creased Faceted Crystal!
        const armR = new THREE.Group(); armR.position.set(0.44, 0.78, 0.14); body.add(armR);
        curvedTube(armR, [[0, -0.44, 0.06], [0, 0.12, 0.16], [0.04, 0.56, 0.26]], woodMat, 0.055, 0.045, 0.020, 8, 8);
        sPart(armR, new THREE.TorusGeometry(0.15, 0.036, 6, 12), ironMat, [0.04, 0.64, 0.28], [1, 1, 1], [0, Math.PI / 4, 0], 0.016);
        const orb = sPart(armR, new THREE.OctahedronGeometry(0.20, 0), toon(isBlue ? '#6ae6ff' : '#ffd844', { emissive: isBlue ? '#28a8ee' : '#e85a20', emissiveIntensity: 0.45 }), [0.04, 0.72, 0.30], [0.85, 1.25, 0.85], [0, 0, 0], 0.024, true, 18);

        // Cuffed pointed-toe mage boots
        const footL = new THREE.Group(); footL.position.set(-0.19, 0.18, 0); body.add(footL);
        const footR = new THREE.Group(); footR.position.set(0.19, 0.18, 0); body.add(footR);
        const bootGeo = makeSculptedGeo(0.15, 12, 8, (v) => { v.x *= 0.88; v.y *= 0.72; v.z *= 1.38; if (v.z > 0.08) v.y += v.z * 0.22; });
        sPart(footL, bootGeo, darkTeamMat, [0, -0.05, 0.06], [1, 1, 1], [0, 0, 0], 0.022);
        sPart(footR, bootGeo, darkTeamMat, [0, -0.05, 0.06], [1, 1, 1], [0, 0, 0], 0.022);

        return makeRig(root, body, (dt, t, moving, wp, atkP, hitP) => {
            orb.rotation.y = t * 3.5;
            body.position.y = moving ? Math.abs(Math.sin(wp)) * 0.14 : Math.sin(t * 3.6) * 0.03;
            armR.rotation.x = -atkP * 0.85 + (moving ? Math.sin(wp) * 0.25 : 0);
            footL.rotation.x = moving ? Math.sin(wp) * 0.75 : 0;
            footR.rotation.x = moving ? -Math.sin(wp) * 0.75 : 0;
        });
    }

    if (kind === 'super') {
        // --- Sculpted Comic Super Champion Knight (ZERO box primitives! Curved Plate Cuirass, Domed Horned Greathelm, Draped Cape & Octagonal Forged Warhammer!) ---
        // Sculpted heroic barrel-chested tapered armored cuirass
        const torsoGeo = makeSculptedGeo(0.68, 22, 16, (v) => {
            v.x *= 1.08; v.y *= 0.92; v.z *= 0.92;
            const t = (v.y + 0.62) / 1.24; // 0 waist .. 1 shoulders
            const flare = 0.78 + t * 0.34;
            v.x *= flare; v.z *= (0.84 + t * 0.22);
            if (v.z > 0.25 && v.y > -0.1) v.z += 0.10 * Math.cos(v.x * 2.0); // proud sculpted breastplate ridge!
        });
        sPart(body, torsoGeo, armorTeamMat, [0, 0.92, 0], [1, 1, 1], [0, 0, 0], 0.044);

        // Sculpted curved steel pectoral shield plate + golden gorget neck collar + leather belt w/ faceted crest buckle!
        const chestSh = new THREE.Shape();
        chestSh.moveTo(-0.36, 0.26);
        chestSh.quadraticCurveTo(0, 0.34, 0.36, 0.26);
        chestSh.lineTo(0.28, -0.18);
        chestSh.quadraticCurveTo(0, -0.34, -0.28, -0.18);
        chestSh.closePath();
        const chestGeo = new THREE.ExtrudeGeometry(chestSh, { depth: 0.10, bevelEnabled: true, bevelThickness: 0.035, bevelSize: 0.03, bevelSegments: 2 });
        chestGeo.center();
        sPart(body, chestGeo, steelMat, [0, 1.00, 0.68], [1, 1, 1], [0.06, 0, 0], 0.028, true, 24);
        sPart(body, new THREE.OctahedronGeometry(0.14, 0), goldMat, [0, 1.02, 0.78], [1, 1.25, 0.45], [0, 0, 0], 0.018, true, 20);
        // Sculpted leather waist belt + overlapping curved armored hip tasset plates
        sPart(body, new THREE.TorusGeometry(0.56, 0.095, 8, 22), leatherMat, [0, 0.50, 0], [1.05, 0.92, 1], [Math.PI / 2, 0, 0], 0.024);
        sPart(body, new THREE.OctahedronGeometry(0.14, 0), goldMat, [0, 0.50, 0.58], [1.1, 0.9, 0.45], [0, 0, 0], 0.018, true, 20);
        for (const a of [-0.55, 0, 0.55, Math.PI - 0.5, Math.PI + 0.5]) {
            sPart(body, makeRoundedPillGeo(0.32, 0.30, 0.08, 0.028), darkTeamMat, [Math.sin(a) * 0.54, 0.36, Math.cos(a) * 0.50], [1, 1, 1], [0.16 * Math.cos(a), a, -0.16 * Math.sin(a)], 0.020, true, 26);
        }

        // Multi-Tiered Layered Curved Domed Pauldrons with Brass Trim + Swept Curved Pointed-Soft-Tip Spikes!
        for (const s of [-1, 1]) {
            sPart(body, new THREE.SphereGeometry(0.36, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), goldMat, [s * 0.72, 1.26, 0], [1.12, 0.94, 1.08], [0, 0, -s * 0.38], 0.032);
            sPart(body, new THREE.SphereGeometry(0.32, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.54), steelMat, [s * 0.78, 1.12, 0], [1.06, 0.88, 1.02], [0, 0, -s * 0.48], 0.026);
            curvedTube(body, [[s * 0.86, 1.38, 0], [s * 1.14, 1.56, 0.05], [s * 1.30, 1.74, 0.08]], steelMat, 0.082, 0.016, 0.022, 8, 8);
        }

        // Sculpted Draped Curved Battle Cape (Extruded arched swallowtail banner — ZERO flat box!)
        const capeSh = new THREE.Shape();
        capeSh.moveTo(-0.46, 0.52);
        capeSh.quadraticCurveTo(0, 0.58, 0.46, 0.52);
        capeSh.lineTo(0.56, -0.42);
        capeSh.lineTo(0.24, -0.28);
        capeSh.lineTo(0, -0.54);
        capeSh.lineTo(-0.24, -0.28);
        capeSh.lineTo(-0.56, -0.42);
        capeSh.closePath();
        const capeGeo = new THREE.ExtrudeGeometry(capeSh, { depth: 0.055, bevelEnabled: true, bevelThickness: 0.018, bevelSize: 0.018, bevelSegments: 2 });
        capeGeo.center();
        const cape = sPart(body, capeGeo, teamMat, [0, 0.82, -0.56], [1, 1, 1], [0.26, 0, 0], 0.028, true, 26);

        // Sculpted Rounded Domed Knight Greathelm + Curved Crest Ridge + Curved Visor Arch + Sweeping Golden Horns!
        const head = new THREE.Group(); head.position.set(0, 1.56, 0.06); body.add(head);
        const helmGeo = makeSculptedGeo(0.46, 20, 14, (v) => {
            v.x *= 0.96; v.y *= 1.04; v.z *= 1.02;
            if (v.z > 0.15 && v.y < 0.05) v.z += 0.08 * (1 - Math.abs(v.x) * 1.6); // sculpted knight snout/chin bevel!
        });
        sPart(head, helmGeo, steelMat, [0, 0.06, 0], [1, 1, 1], [0, 0, 0], 0.038);
        // Curved golden helmet brow rim & sweeping dorsal ridge crest
        sPart(head, new THREE.TorusGeometry(0.42, 0.048, 8, 18, Math.PI * 1.1), goldMat, [0, 0.14, 0.06], [1, 1, 1], [0.22, -Math.PI * 0.05, 0], 0.020);
        curvedTube(head, [[0, 0.36, 0.30], [0, 0.56, 0.04], [0, 0.44, -0.34]], goldMat, 0.062, 0.042, 0.020, 8, 8);
        // Curved dark visor recess & expressive glowing eyes!
        const visorGeo = makeRoundedPillGeo(0.54, 0.18, 0.16, 0.03);
        sPart(head, visorGeo, new THREE.MeshBasicMaterial({ color: INK }), [0, 0.05, 0.40], [1, 1, 1], [0, 0, 0], 0);
        addCartoonEyes(head, { sep: 0.145, y: 0.05, z: 0.48, size: 0.085, irisHex: isBlue ? '#48e8ff' : '#ffd028', angry: true });
        for (const s of [-1, 1]) {
            curvedTube(head, [[s * 0.36, 0.18, 0], [s * 0.58, 0.38, 0.10], [s * 0.66, 0.66, 0.18]], goldMat, 0.105, 0.018, 0.024, 10, 8);
        }

        // Right Arm wielding Sculpted Octagonal Forged Comic Battle Warhammer (ZERO boxes!)
        const armR = new THREE.Group(); armR.position.set(0.72, 1.08, 0.14); body.add(armR);
        // Armored gauntlet cuff
        sPart(armR, new THREE.SphereGeometry(0.18, 12, 10), ironMat, [0, -0.02, 0.12], [1, 0.9, 1.1], [0, 0, 0], 0.022);
        sPart(armR, new THREE.CylinderGeometry(0.062, 0.074, 1.60, 10), woodMat, [0, 0.22, 0.26], [1, 1, 1], [0.42, 0, 0], 0.022);
        sPart(armR, new THREE.SphereGeometry(0.095, 10, 8), goldMat, [0, -0.46, -0.06], [1, 1, 1], [0, 0, 0], 0.018);
        // Sculpted beveled octagonal forged hammer head + double striking faces + pointed-soft-tip top spike!
        const hammerHead = new THREE.CylinderGeometry(0.28, 0.28, 0.84, 8);
        hammerHead.rotateX(Math.PI / 2);
        sPart(armR, hammerHead, goldMat, [0, 0.90, 0.58], [0.95, 0.95, 1], [0.42, 0, 0], 0.036, true, 24);
        const faceCapGeo = new THREE.CylinderGeometry(0.32, 0.29, 0.16, 8);
        faceCapGeo.rotateX(Math.PI / 2);
        sPart(armR, faceCapGeo, ironMat, [0, 0.74, 0.92], [1, 1, 1], [0.42, 0, 0], 0.024, true, 24);
        sPart(armR, faceCapGeo, ironMat, [0, 1.06, 0.24], [1, 1, 1], [0.42, 0, 0], 0.024, true, 24);
        curvedTube(armR, [[0, 1.10, 0.66], [0, 1.38, 0.78]], steelMat, 0.082, 0.016, 0.020, 6, 8);

        // Sculpted Contoured Armored Sabaton Boots (curved toe caps + knee guards — ZERO boxes!)
        const footL = new THREE.Group(); footL.position.set(-0.32, 0.34, 0); body.add(footL);
        const footR = new THREE.Group(); footR.position.set(0.32, 0.34, 0); body.add(footR);
        const sabatonGeo = makeSculptedGeo(0.24, 14, 10, (v) => {
            v.x *= 0.86; v.y *= 0.82; v.z *= 1.32;
            if (v.y < -0.08) v.y = -0.14;
            if (v.z > 0.14) v.y *= 0.84;
        });
        for (const ft of [footL, footR]) {
            sPart(ft, sabatonGeo, darkTeamMat, [0, -0.16, 0.06], [1, 1, 1], [0, 0, 0], 0.028);
            sPart(ft, new THREE.SphereGeometry(0.14, 10, 8), goldMat, [0, 0.02, 0.16], [1, 0.85, 0.65], [0, 0, 0], 0.018);
        }

        return makeRig(root, body, (dt, t, moving, wp, atkP, hitP) => {
            body.position.y = moving ? Math.abs(Math.sin(wp)) * 0.16 : Math.sin(t * 2.8) * 0.04;
            cape.rotation.x = 0.26 + Math.sin(t * 5.2) * 0.14 + (moving ? 0.18 : 0);
            armR.rotation.x = atkP > 0 ? Math.sin(atkP * Math.PI) * 1.45 : (moving ? -Math.sin(wp) * 0.38 : 0);
            footL.rotation.x = moving ? Math.sin(wp) * 0.62 : 0;
            footR.rotation.x = moving ? -Math.sin(wp) * 0.62 : 0;
        });
    }

    // --- Default: Comic Melee Footman (Riveted Breastplate, Visored Crested Kettle Helm, Riveted Heater Shield & Tapered Broadsword!) ---
    sPart(body, new THREE.CylinderGeometry(0.36, 0.44, 0.68, 12), armorTeamMat, [0, 0.56, 0], [1, 1, 1], [0, 0, 0], 0.036, false, 34);
    // Leather belt + brass buckle + shoulder guard pads
    sPart(body, new THREE.CylinderGeometry(0.43, 0.44, 0.13, 12), leatherMat, [0, 0.42, 0], [1, 1, 1], [0, 0, 0], 0.024);
    sPart(body, new THREE.BoxGeometry(0.18, 0.16, 0.10), goldMat, [0, 0.42, 0.43], [1, 1, 1], [0, 0, 0], 0.018, true, 24);
    for (const sx of [-0.42, 0.42]) {
        sPart(body, new THREE.SphereGeometry(0.16, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.6), steelMat, [sx, 0.80, 0], [1.1, 0.85, 1.0], [0, 0, -sx * 0.7], 0.022);
    }
    // Head + Riveted Visor Kettle Helm + Swept Pointed-Soft-Tip Crest Plume!
    const head = new THREE.Group(); head.position.set(0, 1.04, 0.04); body.add(head);
    sPart(head, new THREE.SphereGeometry(0.34, 14, 10), skinMat, [0, 0, 0], [1, 0.94, 1], [0, 0, 0], 0.030);
    sPart(head, new THREE.SphereGeometry(0.39, 14, 9, 0, Math.PI * 2, 0, Math.PI * 0.54), steelMat, [0, 0.06, 0], [1, 1, 1], [0, 0, 0], 0.030);
    sPart(head, new THREE.CylinderGeometry(0.47, 0.49, 0.075, 14), armorTeamMat, [0, 0.10, 0], [1, 1, 1], [-0.06, 0, 0], 0.024);
    curvedTube(head, [[0, 0.40, 0.04], [0, 0.60, -0.06], [0, 0.72, -0.20]], goldMat, 0.085, 0.018, 0.022, 8, 8);
    addCartoonEyes(head, { sep: 0.15, y: -0.02, z: 0.30, size: 0.088, irisHex: isBlue ? '#2284e8' : '#e03630' });

    // Left Arm with Riveted Team Heater Shield (custom beveled shield shape + brass star boss!)
    const armL = new THREE.Group(); armL.position.set(-0.48, 0.64, 0.16); body.add(armL);
    const shieldSh = new THREE.Shape();
    shieldSh.moveTo(-0.28, 0.34);
    shieldSh.lineTo(0.28, 0.34);
    shieldSh.lineTo(0.26, -0.04);
    shieldSh.quadraticCurveTo(0.18, -0.28, 0, -0.38);
    shieldSh.quadraticCurveTo(-0.18, -0.28, -0.26, -0.04);
    shieldSh.closePath();
    const shieldGeo = new THREE.ExtrudeGeometry(shieldSh, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.025, bevelSegments: 2 });
    shieldGeo.center();
    sPart(armL, shieldGeo, armorTeamMat, [-0.04, 0, 0.18], [1, 1, 1], [0, -0.32, 0], 0.028, true, 26);
    sPart(armL, new THREE.SphereGeometry(0.11, 10, 8), goldMat, [-0.07, 0.02, 0.25], [1, 1, 0.6], [0, -0.32, 0], 0.018);

    // Right Arm with Tapered Comic Broadsword (pointed-soft-tip blade + crossguard + grip + pommel!)
    const armR = new THREE.Group(); armR.position.set(0.48, 0.66, 0.12); body.add(armR);
    const bladeSh = new THREE.Shape();
    bladeSh.moveTo(-0.075, 0);
    bladeSh.lineTo(0.075, 0);
    bladeSh.lineTo(0.06, 0.56);
    bladeSh.quadraticCurveTo(0, 0.72, -0.06, 0.56);
    bladeSh.closePath();
    const bladeGeo = new THREE.ExtrudeGeometry(bladeSh, { depth: 0.035, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2 });
    bladeGeo.center();
    sPart(armR, bladeGeo, steelMat, [0.04, 0.38, 0.22], [1, 1, 1], [0.36, 0, 0], 0.024, true, 24);
    sPart(armR, new THREE.BoxGeometry(0.32, 0.085, 0.10), goldMat, [0.04, 0.04, 0.08], [1, 1, 1], [0.36, 0, 0], 0.020, true, 24);
    sPart(armR, new THREE.SphereGeometry(0.075, 8, 6), goldMat, [0.04, -0.14, 0.01], [1, 1, 1], [0, 0, 0], 0.016);

    // Armored cuffed boots
    const footL = new THREE.Group(); footL.position.set(-0.19, 0.20, 0); body.add(footL);
    const footR = new THREE.Group(); footR.position.set(0.19, 0.20, 0); body.add(footR);
    const fBootGeo = makeSculptedGeo(0.15, 10, 8, (v) => { v.x *= 0.92; v.y *= 0.78; v.z *= 1.32; });
    sPart(footL, fBootGeo, darkTeamMat, [0, -0.05, 0.06], [1, 1, 1], [0, 0, 0], 0.022);
    sPart(footR, fBootGeo, darkTeamMat, [0, -0.05, 0.06], [1, 1, 1], [0, 0, 0], 0.022);

    return makeRig(root, body, (dt, t, moving, wp, atkP, hitP) => {
        body.position.y = moving ? Math.abs(Math.sin(wp)) * 0.16 : Math.sin(t * 3.8) * 0.03;
        armR.rotation.x = atkP > 0 ? Math.sin(atkP * Math.PI) * 1.45 : (moving ? -Math.sin(wp) * 0.45 : 0);
        armL.rotation.x = moving ? Math.sin(wp) * 0.32 : 0;
        footL.rotation.x = moving ? Math.sin(wp) * 0.8 : 0;
        footR.rotation.x = moving ? -Math.sin(wp) * 0.8 : 0;
    });
}

// ============================================================================
// 4. CRAFTED COMIC CITADEL TOWERS & GRAND NEXUS CRYSTALS (INKED ARCHITECTURE!)
// ============================================================================
export function buildTowerModel(tw) {
    const tex = getTextures();
    const g = new THREE.Group();
    const isBlue = tw.team === 0;
    const isCrystal = tw.tier === 'crystal';
    const isHigh = tw.tier === 'high' || tw.tier === 'guard';
    addContactShadow(g, isCrystal ? 4.8 : 3.4);

    const stoneMat = toon('#ffffff', { map: tex.stoneBrick });
    const trimStoneMat = toon('#cfc5ad', { map: tex.metalShine });
    const ironMat = toon('#444e58', { map: tex.metalShine });
    const teamMat = toon(isBlue ? '#2886e8' : '#e03c34', { emissive: isBlue ? '#1458b8' : '#a8221e', emissiveIntensity: 0.25 });
    const bannerMat = toon(isBlue ? '#2a8cf0' : '#e44238', { map: tex.clothStitch, doubleSide: true });
    const goldMat = toon('#f4c430', { map: tex.metalShine });
    const woodMat = toon('#ffffff', { map: tex.woodPlank });

    const anim = { crystals: [], rings: [], banners: [] };

    if (isCrystal) {
        // Grand Comic Sanctuary Pedestal with bolted iron corner straps & ink creases!
        sPart(g, new THREE.CylinderGeometry(3.85, 4.35, 0.92, 8), stoneMat, [0, 0.46, 0], [1, 1, 1], [0, 0, 0], 0.065, true, 24);
        sPart(g, new THREE.CylinderGeometry(2.95, 3.35, 0.78, 8), trimStoneMat, [0, 1.28, 0], [1, 1, 1], [0, 0, 0], 0.055, true, 24);
        sPart(g, new THREE.CylinderGeometry(2.25, 2.55, 0.36, 8), goldMat, [0, 1.82, 0], [1, 1, 1], [0, 0, 0], 0.048, true, 24);

        // 4 Ink-Creased Sloped Stone Rune Obelisks with iron bands & pointed crystal tips!
        for (let i = 0; i < 4; i++) {
            const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
            const ob = new THREE.Group();
            ob.position.set(Math.cos(a) * 3.05, 0.8, Math.sin(a) * 3.05);
            ob.rotation.y = -a;
            sPart(ob, new THREE.CylinderGeometry(0.32, 0.56, 3.3, 6), stoneMat, [0, 1.65, 0], [1, 1, 1], [0, 0, 0.16], 0.048, true, 24);
            sPart(ob, new THREE.CylinderGeometry(0.46, 0.50, 0.28, 6), ironMat, [-0.14, 1.4, 0], [1, 1, 1], [0, 0, 0.16], 0.032, true, 24);
            sPart(ob, new THREE.OctahedronGeometry(0.46, 0), teamMat, [-0.28, 3.55, 0], [0.85, 1.35, 0.85], [0, 0, 0], 0.042, true, 20);
            g.add(ob);
        }

        // 2 Tall Fluttering Swallowtail War Banners
        for (const s of [-1, 1]) {
            const pole = new THREE.Group();
            pole.position.set(s * 3.6, 0.9, 0);
            sPart(pole, new THREE.CylinderGeometry(0.09, 0.12, 5.0, 8), ironMat, [0, 2.5, 0], [1, 1, 1], [0, 0, 0], 0.028);
            sPart(pole, new THREE.OctahedronGeometry(0.22, 0), goldMat, [0, 5.12, 0], [0.8, 1.4, 0.8], [0, 0, 0], 0.024, true, 20);
            const cloth = sPart(pole, new THREE.BoxGeometry(1.0, 2.15, 0.07), bannerMat, [s * 0.54, 3.5, 0], [1, 1, 1], [0, 0, 0], 0.032, true, 28);
            anim.banners.push(cloth);
            g.add(pole);
        }

        // Massive Faceted Ink-Lined Heart Crystal + 2 Counter-Rotating Golden Astrolabe Rings!
        const core = sPart(g, new THREE.OctahedronGeometry(1.78, 0), teamMat, [0, 4.5, 0], [0.95, 1.50, 0.95], [0, 0, 0], 0.068, true, 18);
        const r1 = sPart(g, new THREE.TorusGeometry(2.48, 0.15, 8, 24), goldMat, [0, 4.5, 0], [1, 1, 1], [Math.PI / 3, 0, 0], 0.040);
        const r2 = sPart(g, new THREE.TorusGeometry(2.15, 0.13, 8, 24), ironMat, [0, 4.5, 0], [1, 1, 1], [-Math.PI / 3, 0.5, 0], 0.036);
        anim.crystals.push(core);
        anim.rings.push(r1, r2);
    } else {
        // Crafted Comic Stone-and-Iron Fortress Turret (UNMISTAKABLE INKED CASTLE CITADEL!)
        sPart(g, new THREE.CylinderGeometry(2.30, 2.72, 0.88, 8), trimStoneMat, [0, 0.44, 0], [1, 1, 1], [0, 0, 0], 0.060, true, 24);
        // 4 Sloped Masonry Buttresses with riveted iron straps
        for (let i = 0; i < 4; i++) {
            const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
            const bx = Math.cos(a) * 1.72, bz = Math.sin(a) * 1.72;
            sPart(g, new THREE.BoxGeometry(0.70, 2.45, 0.96), stoneMat, [bx, 1.44, bz], [1, 1, 1], [0, -a, 0], 0.048, true, 24);
            sPart(g, new THREE.BoxGeometry(0.76, 0.22, 1.02), ironMat, [bx, 1.85, bz], [1, 1, 1], [0, -a, 0], 0.030, true, 24);
        }
        // Main Octagonal Masonry Tower Shaft + Dark Arrow-Slit Embrasures!
        sPart(g, new THREE.CylinderGeometry(1.44, 1.78, 3.65, 8), stoneMat, [0, 2.58, 0], [1, 1, 1], [0, 0, 0], 0.056, true, 26);
        for (let i = 0; i < 4; i++) {
            const a = (i / 4) * Math.PI * 2;
            sPart(g, new THREE.BoxGeometry(0.22, 0.72, 0.12), new THREE.MeshBasicMaterial({ color: INK }), [Math.cos(a) * 1.56, 3.45, Math.sin(a) * 1.56], [1, 1, 1], [0, -a + Math.PI / 2, 0], 0);
        }
        // Riveted Iron & Team-Colored Mid Armor Band
        sPart(g, new THREE.CylinderGeometry(1.58, 1.64, 0.56, 8), teamMat, [0, 2.62, 0], [1, 1, 1], [0, 0, 0], 0.046, true, 26);
        sPart(g, new THREE.TorusGeometry(1.60, 0.08, 6, 16), ironMat, [0, 2.92, 0], [1, 1, 1], [Math.PI / 2, 0, 0], 0.028);
        sPart(g, new THREE.TorusGeometry(1.64, 0.08, 6, 16), ironMat, [0, 2.32, 0], [1, 1, 1], [Math.PI / 2, 0, 0], 0.028);

        // Cantilevered Timber Hoarding Corbels + Upper Gallery Crown + 6 Crenellated Battlements + Pointed-Soft-Tip Spires!
        sPart(g, new THREE.CylinderGeometry(1.98, 1.54, 0.68, 8), trimStoneMat, [0, 4.48, 0], [1, 1, 1], [0, 0, 0], 0.052, true, 24);
        for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2;
            sPart(g, new THREE.BoxGeometry(0.22, 0.54, 0.42), woodMat, [Math.cos(a) * 1.58, 4.12, Math.sin(a) * 1.58], [1, 1, 1], [0, -a, 0], 0.024, true, 24);
        }
        for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2;
            sPart(g, new THREE.BoxGeometry(0.70, 0.72, 0.54), stoneMat, [Math.cos(a) * 1.64, 5.08, Math.sin(a) * 1.64], [1, 1, 1], [0, -a, 0], 0.042, true, 24);
            if (i % 2 === 0) {
                // Pointed-with-soft-tip armored spire finial
                sPart(g, new THREE.ConeGeometry(0.32, 0.78, 6), teamMat, [Math.cos(a) * 1.64, 5.78, Math.sin(a) * 1.64], [1, 1, 1], [0, -a, 0], 0.036, true, 26);
                sPart(g, new THREE.SphereGeometry(0.08, 8, 6), goldMat, [Math.cos(a) * 1.64, 6.18, Math.sin(a) * 1.64], [1, 1, 1], [0, 0, 0], 0.018);
            }
        }
        // Chiseled mossy angular base boulders hugging tower pedestal!
        const mossBaseMat = toon('#72a846');
        for (let i = 0; i < 4; i++) {
            const a = (i / 4) * Math.PI * 2 + 0.4;
            sPart(g, makeBoulderGeo(0.56, 31 + i * 7, 1.15, 0.62, 1.05), mossBaseMat, [Math.cos(a) * 2.40, 0.24, Math.sin(a) * 2.40], [1, 1, 1], [0, a, 0], 0.034, false, 30);
        }

        // 2 Fluttering Side Team Swallowtail Banners hung from iron-and-gold brackets!
        for (const s of [-1, 1]) {
            sPart(g, new THREE.BoxGeometry(1.02, 0.14, 0.14), ironMat, [s * 1.74, 3.92, 0], [1, 1, 1], [0, 0, 0], 0.024, true, 24);
            sPart(g, new THREE.SphereGeometry(0.12, 8, 6), goldMat, [s * 2.26, 3.92, 0], [1, 1, 1], [0, 0, 0], 0.018);
            const banner = new THREE.Group();
            banner.position.set(s * 1.92, 3.84, 0);
            sPart(banner, new THREE.BoxGeometry(0.70, 1.28, 0.07), bannerMat, [0, -0.64, 0], [1, 1, 1], [0, 0, 0], 0.030, true, 28);
            sPart(banner, new THREE.ConeGeometry(0.35, 0.66, 4), bannerMat, [0, -1.56, 0], [1.0, 1.0, 0.18], [Math.PI, Math.PI / 4, 0], 0.028, true, 26);
            g.add(banner);
            anim.banners.push(banner);
        }

        // Geared Golden Cradle + Faceted Ink-Lined Spinning Team Crystal Beacon at Top
        sPart(g, new THREE.TorusGeometry(1.20, 0.15, 8, 18), goldMat, [0, 5.38, 0], [1, 1, 1], [Math.PI / 2, 0, 0], 0.034);
        const crystal = sPart(g, new THREE.OctahedronGeometry(0.95, 0), teamMat, [0, 6.32, 0], [0.95, 1.46, 0.95], [0, 0, 0], 0.056, true, 18);
        anim.crystals.push(crystal);
        if (isHigh) {
            const halo = sPart(g, new THREE.TorusGeometry(1.46, 0.11, 8, 22), goldMat, [0, 6.32, 0], [1, 1, 1], [Math.PI / 2, 0, 0], 0.032);
            anim.rings.push(halo);
        }
    }

    return { group: g, anim };
}

// ============================================================================
// 5. HIGH-DETAIL COMIC SUMMON VEHICLES (Fighter-Bomber, Armored Radish Tank & Recon Scout Drone!)
// ============================================================================

/** Helper: smooth rounded pill/stadium shape for beveled tracks */
function makeRoundedPillGeo(length, height, depth, bevel = 0.07) {
    const r = height * 0.5;
    const hw = Math.max(0.01, length * 0.5 - r);
    const sh = new THREE.Shape();
    sh.absarc(-hw, 0, r, Math.PI * 0.5, Math.PI * 1.5, false);
    sh.absarc(hw, 0, r, -Math.PI * 0.5, Math.PI * 0.5, false);
    sh.closePath();
    const geo = new THREE.ExtrudeGeometry(sh, {
        depth: Math.max(0.02, depth - bevel * 2),
        bevelEnabled: true,
        bevelThickness: bevel,
        bevelSize: bevel,
        bevelSegments: 3,
        curveSegments: 14
    });
    geo.center();
    geo.computeVertexNormals();
    return geo;
}

/** Detailed Comic Armored Radish Battle Tank (萝卜坦克 — Sloped Bolted Hull, 5-Wheel Grouser Tracks, Armored Side Skirts, Radish-Crest Turret & Rifled Bore-Evacuator Cannon!) */
export function buildRadishTank(team = 0) {
    const tex = getTextures();
    const g = new THREE.Group();
    addContactShadow(g, 1.95);

    const isBlue = team === 0;
    const teamMat = toon(isBlue ? '#2886e8' : '#dc3c4c', { map: tex.metalShine });
    const darkTeamMat = toon(isBlue ? '#1854a0' : '#962230', { map: tex.metalShine });
    const armorCreamMat = toon('#f8f4e8', { map: tex.aircraftSkin });
    const radishPinkMat = toon('#ea6c8c', { map: tex.metalShine });
    const steelMat = toon('#586a7c', { map: tex.metalShine });
    const darkIronMat = toon('#2c3240', { map: tex.metalShine });
    const brassMat = toon('#f5c432', { map: tex.metalShine });
    const hazMat = toon('#ffffff', { map: tex.hazardStripe });
    const leafMat = toon('#46b842');
    const lightLeafMat = toon('#72d44e');
    const glassMat = toon('#ffffff', { map: tex.comicGlass });

    // 1. Twin Heavy Armored Caterpillar Track Units: 5 Road Wheels + Sprockets + Grouser Treads + Bolted Side Skirts!
    const treadGeo = makeRoundedPillGeo(2.55, 0.62, 0.44, 0.055);
    const wheelGeo = new THREE.CylinderGeometry(0.21, 0.21, 0.48, 14);
    const rimGeo = new THREE.TorusGeometry(0.19, 0.045, 6, 14);
    const hubGeo = new THREE.CylinderGeometry(0.085, 0.085, 0.54, 8);
    const grouserGeo = new THREE.BoxGeometry(0.46, 0.055, 0.11);
    const wheels = [];

    for (const sx of [-1.02, 1.02]) {
        // Main armored track loop with ink creases
        sPart(g, treadGeo, darkIronMat, [sx, 0.36, 0], [1, 1, 1], [0, Math.PI / 2, 0], 0.036, true, 32);
        // Individual track grouser cleats across top and front/rear slope
        for (let gz = -0.92; gz <= 0.92; gz += 0.23) {
            sPart(g, grouserGeo, steelMat, [sx, 0.68, gz], [1, 1, 1], [0, 0, 0], 0.012);
        }
        // 5 Detailed Spinning Road Wheels with brass rims & bolted hubs
        for (const wz of [-0.88, -0.44, 0, 0.44, 0.88]) {
            const wp = new THREE.Group();
            wp.position.set(sx, 0.35, wz);
            sPart(wp, wheelGeo, steelMat, [0, 0, 0], [1, 1, 1], [0, 0, Math.PI / 2], 0.020);
            sPart(wp, rimGeo, brassMat, [sx > 0 ? 0.22 : -0.22, 0, 0], [1, 1, 1], [0, Math.PI / 2, 0], 0.012);
            sPart(wp, hubGeo, darkIronMat, [0, 0, 0], [1, 1, 1], [0, 0, Math.PI / 2], 0.014);
            g.add(wp);
            wheels.push(wp);
        }
        // Sloped Bolted Armored Side Skirt guarding upper track + team chevron stripe!
        const sideSign = sx > 0 ? 1 : -1;
        sPart(g, new THREE.BoxGeometry(0.11, 0.34, 2.38), teamMat, [sx + sideSign * 0.24, 0.62, 0], [1, 1, 1], [0, 0, -sideSign * 0.14], 0.028, true, 24);
        sPart(g, new THREE.BoxGeometry(0.13, 0.12, 0.56), hazMat, [sx + sideSign * 0.25, 0.60, 0.88], [1, 1, 1], [0, 0, -sideSign * 0.14], 0.016, true, 24);
    }

    // 2. Heavy Sloped Armored Chassis Hull (Extruded Tank Glacis Profile — ZERO blobs!)
    const hullSh = new THREE.Shape();
    hullSh.moveTo(-1.18, 0.0);    // rear lower
    hullSh.lineTo(1.12, 0.0);     // front lower belly
    hullSh.lineTo(1.36, 0.24);    // lower front glacis nose
    hullSh.lineTo(0.88, 0.64);    // upper sloped front glacis
    hullSh.lineTo(-1.02, 0.64);   // engine deck top
    hullSh.lineTo(-1.26, 0.36);   // rear engine deck slope
    hullSh.closePath();
    const hullGeo = new THREE.ExtrudeGeometry(hullSh, { depth: 1.54, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 2 });
    hullGeo.center();
    hullGeo.rotateY(-Math.PI / 2); // +Z forward
    sPart(g, hullGeo, radishPinkMat, [0, 0.74, -0.02], [1, 1, 1], [0, 0, 0], 0.044, true, 24);

    // Front Comic Hazard-Stripe Bumper + Tow Shackles + Armored Twin Headlights!
    sPart(g, new THREE.BoxGeometry(1.52, 0.17, 0.16), hazMat, [0, 0.66, 1.32], [1, 1, 1], [0.22, 0, 0], 0.026, true, 24);
    for (const hx of [-0.56, 0.56]) {
        sPart(g, new THREE.CylinderGeometry(0.12, 0.14, 0.22, 10), steelMat, [hx, 0.92, 1.14], [1, 1, 1], [Math.PI / 2, 0, 0], 0.022, false, 30);
        sPart(g, new THREE.CylinderGeometry(0.095, 0.095, 0.04, 10), brassMat, [hx, 0.92, 1.26], [1, 1, 1], [Math.PI / 2, 0, 0], 0);
        // Front tow shackle rings
        sPart(g, new THREE.TorusGeometry(0.085, 0.026, 6, 10), darkIronMat, [hx * 0.85, 0.56, 1.36], [1, 1, 1], [0, 0, 0], 0.014);
    }
    // Rear Engine Louver Grille + Twin Armored Exhaust Muffler Pipes + Spare Track Plate!
    sPart(g, new THREE.BoxGeometry(1.06, 0.10, 0.54), darkIronMat, [0, 1.09, -0.78], [1, 1, 1], [0, 0, 0], 0.024, true, 24);
    for (const ex of [-0.46, 0.46]) {
        sPart(g, new THREE.CylinderGeometry(0.085, 0.085, 0.52, 10), steelMat, [ex, 0.94, -1.24], [1, 1, 1], [0.28, 0, 0], 0.022, false, 30);
        sPart(g, new THREE.CylinderGeometry(0.11, 0.11, 0.14, 10), darkIronMat, [ex, 1.16, -1.16], [1, 1, 1], [0.28, 0, 0], 0.018);
    }

    // 3. Detailed Armored Radish Battle Turret (Beveled Multi-Faceted Dome + Bustle Rack + Cupola + Antenna + Veined Pointed Radish Crest Leaves!)
    const turret = new THREE.Group();
    turret.position.set(0, 1.24, 0.04);
    g.add(turret);

    // Armored turret ring collar
    sPart(turret, new THREE.CylinderGeometry(0.84, 0.90, 0.18, 12), steelMat, [0, -0.06, 0], [1, 1, 1], [0, 0, 0], 0.028, false, 28);
    // Main sculpted armored cream-radish turret body (facet-chamfered crown!)
    const domeGeo = makeSculptedGeo(0.88, 18, 14, (v) => {
        v.x *= 1.02; v.y *= 0.80; v.z *= 1.12;
        if (v.z > 0.25) v.y *= 0.92; // sloped armor front cheek
        if (v.z < -0.35) v.y *= 0.96;
    });
    sPart(turret, domeGeo, armorCreamMat, [0, 0.24, 0], [1, 1, 1], [0, 0, 0], 0.044);
    // Bolted armored side cheek plates + team star roundel badge on turret flanks!
    for (const sx of [-0.84, 0.84]) {
        sPart(turret, new THREE.BoxGeometry(0.12, 0.42, 0.86), teamMat, [sx, 0.22, -0.04], [1, 1, 1], [0, 0, sx > 0 ? 0.18 : -0.18], 0.026, true, 24);
    }
    // Rear armored stowage bustle rack & supply crate
    sPart(turret, new THREE.BoxGeometry(0.92, 0.36, 0.42), darkTeamMat, [0, 0.28, -0.94], [1, 1, 1], [0, 0, 0], 0.028, true, 24);
    sPart(turret, new THREE.BoxGeometry(0.68, 0.18, 0.26), hazMat, [0, 0.48, -0.94], [1, 1, 1], [0, 0, 0], 0.020, true, 24);

    // Commander Cupola Hatch with Periscope Glass Slits + Whip Radio Antenna w/ Fluttering Team Pennant!
    sPart(turret, new THREE.CylinderGeometry(0.32, 0.36, 0.20, 10), teamMat, [-0.28, 0.86, -0.18], [1, 1, 1], [0, 0, 0], 0.026, true, 26);
    sPart(turret, new THREE.CylinderGeometry(0.34, 0.34, 0.06, 10), brassMat, [-0.28, 0.97, -0.18], [1, 1, 1], [0, 0, 0], 0.018);
    sPart(turret, new THREE.BoxGeometry(0.18, 0.08, 0.08), glassMat, [-0.28, 0.89, 0.14], [1, 1, 1], [0, 0, 0], 0.012);
    // Radio antenna rod + triangular team pennant
    curvedTube(turret, [[0.56, 0.62, -0.54], [0.64, 1.32, -0.68], [0.72, 1.88, -0.84]], darkIronMat, 0.026, 0.012, 0.014, 6, 8);
    const flagGeo = new THREE.ConeGeometry(0.16, 0.46, 3);
    sPart(turret, flagGeo, teamMat, [0.70, 1.66, -1.04], [0.2, 1, 1], [-Math.PI / 2, 0, 0], 0.018, true, 24);

    // 5 Pointed-With-Soft-Tip Armored Radish Crest Leaves sprouting from crown hatch!
    sPart(turret, new THREE.TorusGeometry(0.28, 0.06, 8, 16), brassMat, [0.10, 0.86, 0.04], [1, 1, 1], [Math.PI / 2, 0, 0], 0.022);
    for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + 0.25;
        pointedLeaf(turret, i % 2 ? lightLeafMat : leafMat, [0.10 + Math.cos(a) * 0.12, 0.84, 0.04 + Math.sin(a) * 0.12], [0.52, a, 0.28], {
            width: 0.30, length: 0.72, thickness: 0.11, outline: 0.028
        });
    }
    // Fierce cute comic battle-eyes flanking the armored mantlet!
    addCartoonEyes(turret, { sep: 0.44, y: 0.30, z: 0.72, size: 0.135, irisHex: isBlue ? '#28a0ff' : '#e03630', angry: true, yawOut: 0.34, cheekHex: '#f08898', cheekOff: [0.06, -0.14, -0.02] });

    // 4. Heavy Rifled Main Cannon: Bolted Armored Mantlet + Recoil Sleeve + Mid-Barrel Bore Evacuator + Slotted Comic Muzzle Brake!
    const barrel = new THREE.Group();
    barrel.position.set(0, 0.24, 0.96);
    turret.add(barrel);
    // Bolted armored gun mantlet
    sPart(barrel, new THREE.BoxGeometry(0.64, 0.44, 0.34), steelMat, [0, 0, -0.04], [1, 1, 1], [0, 0, 0], 0.032, true, 24);
    // Recoil collar + tapered rifled main tube
    sPart(barrel, new THREE.CylinderGeometry(0.22, 0.26, 0.44, 14), darkTeamMat, [0, 0, 0.28], [1, 1, 1], [Math.PI / 2, 0, 0], 0.030, false, 30);
    sPart(barrel, new THREE.CylinderGeometry(0.14, 0.19, 1.56, 14), teamMat, [0, 0, 0.92], [1, 1, 1], [Math.PI / 2, 0, 0], 0.034, false, 32);
    // Mid-barrel cylindrical bore evacuator (fume extractor) with brass rings
    sPart(barrel, new THREE.CylinderGeometry(0.22, 0.22, 0.40, 14), steelMat, [0, 0, 0.96], [1, 1, 1], [Math.PI / 2, 0, 0], 0.028, false, 28);
    // Heavy slotted comic muzzle brake at barrel tip
    sPart(barrel, new THREE.BoxGeometry(0.38, 0.30, 0.38), darkIronMat, [0, 0, 1.76], [1, 1, 1], [0, 0, 0], 0.030, true, 24);
    sPart(barrel, new THREE.BoxGeometry(0.42, 0.14, 0.14), brassMat, [0, 0, 1.76], [1, 1, 1], [0, 0, 0], 0.016, true, 24);
    sPart(barrel, new THREE.CylinderGeometry(0.12, 0.12, 0.08, 12), new THREE.MeshBasicMaterial({ color: INK }), [0, 0, 1.96], [1, 1, 1], [Math.PI / 2, 0, 0], 0);

    return { group: g, turret, barrel, wheels };
}

/** Jaw-Dropping Comic Fighter-Bomber Aircraft (地毯轰炸机 — Tapered Multi-Station Fuselage, Swept Tapered Airfoil Wings w/ Ailerons, Flaps, Guns, Roundels & Bombs on Pylons, Framed Glass Cockpit w/ Cute Pet Pilot, 3-Blade Prop & Landing Gear!) */
export function buildBiplaneBomber() {
    const tex = getTextures();
    const plane = new THREE.Group();

    const crimsonMat = toon('#d93842', { map: tex.aircraftSkin });
    const creamMat = toon('#f6f8fa', { map: tex.aircraftSkin });
    const slateMat = toon('#3886d8', { map: tex.aircraftSkin });
    const mustardMat = toon('#f5c02e', { map: tex.metalShine });
    const darkSteelMat = toon('#2e3848', { map: tex.metalShine });
    const ironMat = toon('#566678', { map: tex.metalShine });
    const hazMat = toon('#ffffff', { map: tex.hazardStripe });
    const glassMat = toon('#ffffff', { map: tex.comicGlass });
    const roundelMat = toon('#ffffff', { map: tex.starRoundel, transparent: true });
    const leatherMat = toon('#6c3e24');
    const furPilotMat = toon('#fae2c4');
    const bombOliveMat = toon('#3c5268', { map: tex.metalShine });

    // 1. Streamlined Multi-Station Tapered Fighter Fuselage (LatheGeometry along +Z!)
    const fusePts = [
        new THREE.Vector2(0.02, -2.35), // pointed-soft-tip tailcone end
        new THREE.Vector2(0.18, -2.05),
        new THREE.Vector2(0.30, -1.45),
        new THREE.Vector2(0.45, -0.75),
        new THREE.Vector2(0.58, 0.05),  // cockpit widest waist
        new THREE.Vector2(0.61, 0.78),  // forward engine bay
        new THREE.Vector2(0.58, 1.38),  // radial engine cowling lip
        new THREE.Vector2(0.46, 1.56),  // cowling front bevel
        new THREE.Vector2(0.14, 1.60),
    ];
    const fuseGeo = new THREE.LatheGeometry(fusePts, 18);
    fuseGeo.rotateX(Math.PI / 2); // align +Y lathe axis -> +Z nose forward!
    // Slightly compress sides so it has a muscular aircraft cross-section (not a round balloon!)
    const fPos = fuseGeo.attributes.position;
    for (let i = 0; i < fPos.count; i++) {
        fPos.setX(i, fPos.getX(i) * 0.86);
        fPos.setY(i, fPos.getY(i) * 1.04);
    }
    fuseGeo.computeVertexNormals();
    sPart(plane, fuseGeo, crimsonMat, [0, 0, 0], [1, 1, 1], [0, 0, 0], 0.052, false, 34);

    // Bold Mustard-Yellow Nose Cowling Ring + Black/White Invasion Stripe Band on Mid-Fuselage!
    sPart(plane, new THREE.CylinderGeometry(0.51, 0.56, 0.36, 16), mustardMat, [0, 0, 1.36], [0.88, 1, 1.04], [Math.PI / 2, 0, 0], 0.036, false, 30);
    sPart(plane, new THREE.CylinderGeometry(0.45, 0.50, 0.34, 16), creamMat, [0, 0, -0.68], [0.88, 1, 1.04], [Math.PI / 2, 0, 0], 0.030);
    sPart(plane, new THREE.CylinderGeometry(0.40, 0.44, 0.22, 16), darkSteelMat, [0, 0, -0.96], [0.88, 1, 1.04], [Math.PI / 2, 0, 0], 0.026);
    // Ventral Chin Oil-Cooler Radiator Intake Scoop + Grille!
    sPart(plane, new THREE.BoxGeometry(0.46, 0.30, 0.78), slateMat, [0, -0.54, 0.84], [1, 1, 1], [0.12, 0, 0], 0.032, true, 24);
    sPart(plane, new THREE.BoxGeometry(0.36, 0.20, 0.08), new THREE.MeshBasicMaterial({ color: INK }), [0, -0.56, 1.24], [1, 1, 1], [0, 0, 0], 0);
    // Twin Side 3-Stack Dark Iron Exhaust Manifolds along engine cowling!
    for (const sx of [-1, 1]) {
        for (let k = 0; k < 3; k++) {
            sPart(plane, new THREE.CylinderGeometry(0.05, 0.055, 0.24, 8), darkSteelMat, [sx * 0.52, 0.06, 0.98 - k * 0.19], [1, 1, 1], [-0.4, 0, sx * 1.15], 0.016);
        }
    }
    // Dorsal Armored Spine Fairing behind cockpit
    sPart(plane, new THREE.CylinderGeometry(0.16, 0.34, 1.35, 10), crimsonMat, [0, 0.42, -0.92], [0.9, 1, 0.9], [-Math.PI / 2 + 0.16, 0, 0], 0.030, false, 30);

    // 2. Framed Multi-Pane Comic Glass Cockpit Canopy + Detailed Cute Pet Pilot inside!
    const canopyGeo = new THREE.SphereGeometry(0.42, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56);
    sPart(plane, canopyGeo, glassMat, [0, 0.38, -0.02], [0.86, 0.92, 1.65], [0, 0, 0], 0.032);
    // Black comic steel canopy framing arches
    for (const cz of [-0.36, 0.04, 0.38]) {
        sPart(plane, new THREE.TorusGeometry(0.35, 0.035, 6, 14, Math.PI), darkSteelMat, [0, 0.40, cz], [0.96, 1.0, 1], [0, 0, 0], 0.014);
    }
    // Cute Pet Pilot inside canopy: rounded head, ears, aviator helmet, brass goggles & fluttering scarf!
    const pilot = new THREE.Group();
    pilot.position.set(0, 0.48, 0.04);
    plane.add(pilot);
    sPart(pilot, new THREE.SphereGeometry(0.22, 14, 10), furPilotMat, [0, 0, 0], [1, 0.96, 1], [0, 0, 0], 0.022);
    sPart(pilot, new THREE.SphereGeometry(0.24, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56), leatherMat, [0, 0.04, -0.02], [1, 1, 1], [0, 0, 0], 0.020);
    // Aviator brass goggles on pilot brow
    for (const gx of [-0.09, 0.09]) {
        sPart(pilot, new THREE.TorusGeometry(0.068, 0.022, 6, 12), mustardMat, [gx, 0.07, 0.21], [1, 1, 1], [0, gx * 1.6, 0], 0.012);
        sPart(pilot, new THREE.CircleGeometry(0.055, 10), glassMat, [gx, 0.07, 0.225], [1, 1, 1], [0, gx * 1.6, 0], 0);
    }
    // Cute aviator scarf fluttering back
    curvedTube(pilot, [[0, -0.14, 0.08], [0.10, -0.10, -0.18], [0.16, -0.04, -0.42]], mustardMat, 0.065, 0.032, 0.016, 6, 8);

    // 3. Shaped Swept Tapered Airfoil Fighter Wings (left & right with upward dihedral, distinct Ailerons, Flaps, Wing Guns, Star Roundels & Bombs on Pylons!)
    const makeWingHalfGeo = (sign) => {
        const sh = new THREE.Shape();
        sh.moveTo(0, 0.72);               // wing root leading edge
        sh.lineTo(sign * 2.55, 0.26);     // swept tapered wingtip leading edge
        sh.quadraticCurveTo(sign * 2.84, 0.06, sign * 2.62, -0.26); // soft curved wingtip!
        sh.lineTo(0, -0.58);              // wing root trailing edge
        sh.closePath();
        const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.14, bevelEnabled: true, bevelThickness: 0.038, bevelSize: 0.038, bevelSegments: 2 });
        geo.rotateX(-Math.PI / 2); // lay flat in XZ plane (+Z leading edge)
        geo.computeVertexNormals();
        return geo;
    };

    for (const s of [-1, 1]) {
        const wingGrp = new THREE.Group();
        wingGrp.position.set(s * 0.36, -0.10, 0.24);
        wingGrp.rotation.z = s * 0.075; // authentic fighter dihedral!
        plane.add(wingGrp);

        // Main swept airfoil wing
        sPart(wingGrp, makeWingHalfGeo(s), slateMat, [0, 0, 0], [1, 1, 1], [0, 0, 0], 0.046, true, 24);
        // Distinct inked trailing Aileron & inner Flap panels!
        sPart(wingGrp, new THREE.BoxGeometry(0.95, 0.10, 0.26), crimsonMat, [s * 1.72, 0.02, -0.34], [1, 1, 1], [0.06, s * -0.11, 0], 0.024, true, 22);
        sPart(wingGrp, new THREE.BoxGeometry(0.90, 0.11, 0.28), mustardMat, [s * 0.68, 0.01, -0.46], [1, 1, 1], [0.08, s * -0.11, 0], 0.024, true, 22);
        // Bold comic invasion stripe band across inner wing
        sPart(wingGrp, new THREE.BoxGeometry(0.46, 0.23, 1.06), creamMat, [s * 0.88, 0.07, 0.05], [1, 1, 1], [0, 0, 0], 0.020, true, 24);
        sPart(wingGrp, new THREE.BoxGeometry(0.18, 0.24, 1.04), darkSteelMat, [s * 0.88, 0.07, 0.05], [1, 1, 1], [0, 0, 0], 0);
        // Painted Comic Star Roundel Decal on upper wing surface!
        const rDisc = new THREE.Mesh(new THREE.CircleGeometry(0.44, 18), roundelMat);
        rDisc.rotation.x = -Math.PI / 2;
        rDisc.position.set(s * 1.82, 0.195, 0.02);
        wingGrp.add(rDisc);
        // Wingtip Nav Light pod (Red port / Green starboard)
        sPart(wingGrp, new THREE.SphereGeometry(0.085, 10, 8), toon(s < 0 ? '#ff3830' : '#40e858', { emissive: s < 0 ? '#e02018' : '#28c840', emissiveIntensity: 0.4 }), [s * 2.74, 0.07, 0.0], [1.2, 0.8, 1.4], [0, 0, 0], 0.018);
        // Twin protruding Wing Machine-Gun Barrels!
        for (const gx of [1.18, 1.46]) {
            sPart(wingGrp, new THREE.CylinderGeometry(0.036, 0.046, 0.56, 8), darkSteelMat, [s * gx, 0.05, 0.62], [1, 1, 1], [Math.PI / 2, 0, 0], 0.016);
        }

        // 2 Underwing Ordnance Pylons carrying Finned Comic Bombs with Yellow Warhead Stripes!
        for (const px of [0.96, 1.72]) {
            sPart(wingGrp, new THREE.BoxGeometry(0.12, 0.26, 0.48), ironMat, [s * px, -0.14, 0.06], [1, 1, 1], [0, 0, 0], 0.018, true, 24);
            const bomb = new THREE.Group();
            bomb.position.set(s * px, -0.34, 0.12);
            wingGrp.add(bomb);
            // Bomb body + pointed-soft-tip nose + yellow warhead stripe + 4 cruciform tail fins!
            sPart(bomb, new THREE.CylinderGeometry(0.11, 0.12, 0.56, 10), bombOliveMat, [0, 0, 0], [1, 1, 1], [Math.PI / 2, 0, 0], 0.022);
            sPart(bomb, new THREE.SphereGeometry(0.11, 10, 8), mustardMat, [0, 0, 0.28], [1, 1, 1.35], [0, 0, 0], 0.020);
            sPart(bomb, new THREE.CylinderGeometry(0.125, 0.125, 0.10, 10), mustardMat, [0, 0, 0.14], [1, 1, 1], [Math.PI / 2, 0, 0], 0);
            for (const fa of [0, Math.PI / 2]) {
                sPart(bomb, new THREE.BoxGeometry(0.28, 0.03, 0.22), crimsonMat, [0, 0, -0.28], [1, 1, 1], [0, 0, fa], 0.012, true, 24);
            }
        }
    }

    // 4. Swept Vertical Tailfin w/ Separate Rudder + Tapered Horizontal Stabilizers w/ Elevators!
    const vFinSh = new THREE.Shape();
    vFinSh.moveTo(0, 0);
    vFinSh.lineTo(0.86, 0);
    vFinSh.lineTo(0.28, 1.06);
    vFinSh.quadraticCurveTo(0.08, 1.18, -0.14, 1.02); // soft curved fin tip!
    vFinSh.lineTo(-0.24, 0);
    vFinSh.closePath();
    const vFinGeo = new THREE.ExtrudeGeometry(vFinSh, { depth: 0.10, bevelEnabled: true, bevelThickness: 0.028, bevelSize: 0.028, bevelSegments: 2 });
    vFinGeo.center();
    vFinGeo.rotateY(Math.PI / 2); // along YZ plane
    sPart(plane, vFinGeo, crimsonMat, [0, 0.58, -1.82], [1, 1, 1], [0, 0, 0], 0.040, true, 24);
    // Distinct Mustard Rudder panel on trailing edge of tailfin
    sPart(plane, new THREE.BoxGeometry(0.12, 0.88, 0.26), mustardMat, [0, 0.54, -2.26], [1, 1, 1], [-0.12, 0, 0], 0.024, true, 22);

    // Tapered Horizontal Tailplanes + Elevators
    for (const s of [-1, 1]) {
        const hStabSh = new THREE.Shape();
        hStabSh.moveTo(0, 0.34);
        hStabSh.lineTo(s * 1.05, 0.12);
        hStabSh.quadraticCurveTo(s * 1.18, -0.02, s * 1.02, -0.22);
        hStabSh.lineTo(0, -0.32);
        hStabSh.closePath();
        const hStabGeo = new THREE.ExtrudeGeometry(hStabSh, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.024, bevelSize: 0.024, bevelSegments: 2 });
        hStabGeo.rotateX(-Math.PI / 2);
        sPart(plane, hStabGeo, slateMat, [s * 0.14, 0.08, -1.86], [1, 1, 1], [0, 0, 0], 0.034, true, 24);
        sPart(plane, new THREE.BoxGeometry(0.76, 0.07, 0.16), crimsonMat, [s * 0.58, 0.11, -2.14], [1, 1, 1], [0, 0, 0], 0.018, true, 22);
    }

    // 5. Pointed-Soft-Tip Nose Spinner Hub + Spinning 3-Blade Tapered Comic Propeller w/ Yellow Warning Tips!
    const spinnerGeo = new THREE.ConeGeometry(0.36, 0.62, 16);
    spinnerGeo.rotateX(Math.PI / 2);
    sPart(plane, spinnerGeo, mustardMat, [0, 0, 1.82], [1, 1, 1], [0, 0, 0], 0.036, false, 30);
    sPart(plane, new THREE.SphereGeometry(0.085, 10, 8), crimsonMat, [0, 0, 2.12], [1, 1, 1.1], [0, 0, 0], 0.018);

    const prop = new THREE.Group();
    prop.position.set(0, 0, 1.72);
    plane.add(prop);
    for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        const bGrp = new THREE.Group();
        bGrp.rotation.z = a;
        prop.add(bGrp);
        sPart(bGrp, new THREE.BoxGeometry(0.17, 0.96, 0.045), darkSteelMat, [0, 0.56, 0], [1, 1, 1], [0, 0.24, 0], 0.022, true, 24);
        sPart(bGrp, new THREE.BoxGeometry(0.15, 0.16, 0.05), mustardMat, [0, 0.96, 0], [1, 1, 1], [0, 0.24, 0], 0.014, true, 24);
    }

    // 6. Twin Main Landing Gear Oleo Struts + Mudguard Fairings + Chunky Rubber Tires + Tailwheel!
    const tireGeo = new THREE.TorusGeometry(0.20, 0.085, 8, 16);
    for (const sx of [-0.84, 0.84]) {
        // Oleo strut + diagonal brace + wheel pant fairing
        sPart(plane, new THREE.CylinderGeometry(0.055, 0.05, 0.72, 8), ironMat, [sx, -0.44, 0.54], [1, 1, 1], [0.12, 0, sx > 0 ? -0.10 : 0.10], 0.020);
        sPart(plane, new THREE.BoxGeometry(0.10, 0.44, 0.22), creamMat, [sx + (sx > 0 ? 0.07 : -0.07), -0.40, 0.54], [1, 1, 1], [0.12, 0, 0], 0.016, true, 24);
        sPart(plane, tireGeo, darkSteelMat, [sx, -0.82, 0.58], [1, 1, 1], [0, Math.PI / 2, 0], 0.026);
        sPart(plane, new THREE.CylinderGeometry(0.12, 0.12, 0.14, 10), mustardMat, [sx, -0.82, 0.58], [1, 1, 1], [0, 0, Math.PI / 2], 0.014);
    }
    // Tailwheel
    sPart(plane, new THREE.CylinderGeometry(0.03, 0.03, 0.28, 6), ironMat, [0, -0.22, -1.96], [1, 1, 1], [-0.25, 0, 0], 0.014);
    sPart(plane, new THREE.TorusGeometry(0.10, 0.042, 6, 12), darkSteelMat, [0, -0.36, -2.02], [1, 1, 1], [0, Math.PI / 2, 0], 0.016);

    return { group: plane, prop };
}

/** Detailed Comic Tactical Quad-Rotor Recon Drone (侦察无人机 — Beveled Armored Chassis, Gimbaled Camera Dome, 4 Shrouded Rotors & Radar Fins!) */
export function buildScoutDrone(team = 0) {
    const tex = getTextures();
    const g = new THREE.Group();
    addContactShadow(g, 1.55);

    const isBlue = team === 0;
    const teamMat = toon(isBlue ? '#2884e6' : '#dc3c34', { map: tex.aircraftSkin });
    const slateMat = toon('#566672', { map: tex.metalShine });
    const darkMat = toon('#242830', { map: tex.metalShine });
    const hazMat = toon('#ffffff', { map: tex.hazardStripe });
    const brassMat = toon('#f4c430', { map: tex.metalShine });
    const glassMat = toon('#ffffff', { map: tex.comicGlass });

    const body = new THREE.Group();
    body.position.y = 3.85;
    g.add(body);

    // Beveled hexagonal armored drone chassis + hazard trim band
    sPart(body, new THREE.CylinderGeometry(0.68, 0.78, 0.34, 6), teamMat, [0, 0, 0], [1.15, 1, 1.05], [0, Math.PI / 6, 0], 0.036, true, 24);
    sPart(body, new THREE.CylinderGeometry(0.46, 0.58, 0.16, 6), hazMat, [0, 0.22, 0], [1.1, 1, 1.0], [0, Math.PI / 6, 0], 0.024, true, 24);
    // Underside gimbaled glass recon camera dome + lens iris!
    sPart(body, new THREE.SphereGeometry(0.32, 14, 10), glassMat, [0, -0.24, 0.18], [1, 0.9, 1], [0, 0, 0], 0.026);
    sPart(body, new THREE.TorusGeometry(0.22, 0.045, 6, 14), darkMat, [0, -0.28, 0.44], [1, 1, 1], [0.22, 0, 0], 0.016);
    // Twin rear angled comms antennae + top sensor dish
    for (const sx of [-0.28, 0.28]) {
        curvedTube(body, [[sx, 0.24, -0.45], [sx * 1.4, 0.72, -0.68]], darkMat, 0.026, 0.012, 0.014, 6, 6);
    }

    // 4 Angled Carbon Outrigger Arms + Protective Shroud Rings + Spinning 3-Blade Rotors!
    const rotors = [];
    for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        const rx = Math.cos(a) * 1.18, rz = Math.sin(a) * 1.18;
        sPart(body, new THREE.BoxGeometry(0.14, 0.10, 0.92), slateMat, [rx * 0.52, 0.06, rz * 0.52], [1, 1, 1], [0, -a + Math.PI / 2, 0], 0.020, true, 24);
        // Shroud guard ring
        sPart(body, new THREE.TorusGeometry(0.46, 0.055, 8, 16), darkMat, [rx, 0.14, rz], [1, 1, 1], [Math.PI / 2, 0, 0], 0.024);
        // Rotor hub + 3 spinning blades
        const rHub = new THREE.Group();
        rHub.position.set(rx, 0.16, rz);
        body.add(rHub);
        sPart(rHub, new THREE.CylinderGeometry(0.08, 0.09, 0.14, 8), brassMat, [0, 0, 0], [1, 1, 1], [0, 0, 0], 0.016);
        for (let b = 0; b < 3; b++) {
            const ba = (b / 3) * Math.PI * 2;
            sPart(rHub, new THREE.BoxGeometry(0.38, 0.025, 0.09), brassMat, [Math.cos(ba) * 0.20, 0.04, Math.sin(ba) * 0.20], [1, 1, 1], [0, -ba, 0], 0.012);
        }
        rotors.push(rHub);
    }

    return { group: g, body, rotors };
}
