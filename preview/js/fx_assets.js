import * as THREE from 'three';

/**
 * Pet Pals Arena — Procedural Crayon FX Assets, Atlases, Decals, Shaders & Geometries
 * Zero external assets; deterministic crayon/toon style matching hero_kit.js.
 */

export function makeRand(seed = 1337) {
    let a = (seed >>> 0) || 1;
    return () => {
        a |= 0;
        a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
}

function crayonStrokeOverlay(ctx, x, y, w, h, seed = 99, alpha = 0.16, strokes = 48) {
    const r = makeRand(seed);
    ctx.save();
    ctx.globalCompositeOperation = 'source-atop';
    for (let i = 0; i < strokes; i++) {
        const sx = x + r() * w;
        const sy = y + r() * h;
        const len = 8 + r() * (w * 0.28);
        const ang = -0.62 + (r() - 0.5) * 0.35;
        ctx.strokeStyle = r() > 0.5
            ? `rgba(255,252,240,${(alpha * (0.5 + r() * 0.7)).toFixed(3)})`
            : `rgba(38,24,48,${(alpha * 0.75 * (0.4 + r() * 0.7)).toFixed(3)})`;
        ctx.lineWidth = 1.4 + r() * 3.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + Math.cos(ang) * len, sy + Math.sin(ang) * len);
        ctx.stroke();
    }
    ctx.restore();
}

function markShared(obj) {
    if (!obj) return obj;
    obj.userData = obj.userData || {};
    obj.userData.shared = true;
    return obj;
}

export class FXAssets {
    constructor() {
        this.tex = {};
        this.geos = {};
        this.decalCache = new Map();
        this.starburstCache = new Map();
        this._buildToonRamp();
        this._buildCrayonPatternTex();
        this._buildParticleAtlases();
        this._buildSharedGeos();
    }

    _buildToonRamp() {
        const data = new Uint8Array([138, 255]);
        const g = new THREE.DataTexture(data, 2, 1, THREE.RedFormat);
        g.minFilter = THREE.NearestFilter;
        g.magFilter = THREE.NearestFilter;
        g.generateMipmaps = false;
        g.needsUpdate = true;
        this.toonGrad = g;
    }

    _buildCrayonPatternTex() {
        const c = makeCanvas(256, 256);
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, 256, 256);
        const r = makeRand(7331);
        for (let i = 0; i < 420; i++) {
            const x = r() * 256, y = r() * 256;
            const len = 14 + r() * 36;
            const ang = -0.62 + (r() - 0.5) * 0.25;
            const dx = Math.cos(ang) * len, dy = Math.sin(ang) * len;
            ctx.strokeStyle = r() > 0.5
                ? `rgba(255,255,255,${(0.08 + r() * 0.08).toFixed(3)})`
                : `rgba(42,31,54,${(0.06 + r() * 0.08).toFixed(3)})`;
            ctx.lineWidth = 1.4 + r() * 2.6;
            ctx.lineCap = 'round';
            for (const ox of [-256, 0, 256]) {
                for (const oy of [-256, 0, 256]) {
                    if (x + ox < -45 || x + ox > 301 || y + oy < -45 || y + oy > 301) continue;
                    ctx.beginPath();
                    ctx.moveTo(x + ox, y + oy);
                    ctx.lineTo(x + ox + dx, y + oy + dy);
                    ctx.stroke();
                }
            }
        }
        const tex = new THREE.CanvasTexture(c);
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(2, 2);
        tex.colorSpace = THREE.SRGBColorSpace;
        this.tex.crayon = tex;
    }

    _buildParticleAtlases() {
        // 4x2 Additive Crayon Sprite Atlas (512x256, each cell 128x128)
        // 0: soft radiant glow   1: crayon flame lick   2: 4-pt electric spark   3: 6-pt snowflake
        // 4: comic 5-pt star     5: energy ring         6: zig-zag bolt flash    7: razor slash flare
        const addC = makeCanvas(512, 256);
        const actx = addC.getContext('2d');
        const cell = (idx, fn) => {
            const cx = (idx % 4) * 128;
            const cy = Math.floor(idx / 4) * 128;
            actx.save();
            actx.translate(cx + 64, cy + 64);
            fn(actx);
            actx.restore();
        };

        // 0: soft radiant glow
        cell(0, (ctx) => {
            const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 58);
            g.addColorStop(0, 'rgba(255,255,255,1)');
            g.addColorStop(0.32, 'rgba(255,255,255,0.85)');
            g.addColorStop(0.68, 'rgba(255,255,255,0.28)');
            g.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.fillStyle = g;
            ctx.beginPath(); ctx.arc(0, 0, 60, 0, Math.PI * 2); ctx.fill();
        });

        // 1: crayon flame tongue
        cell(1, (ctx) => {
            const g = ctx.createRadialGradient(0, 14, 4, 0, 0, 56);
            g.addColorStop(0, 'rgba(255,255,255,1)');
            g.addColorStop(0.55, 'rgba(255,255,255,0.92)');
            g.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.moveTo(0, -56);
            ctx.bezierCurveTo(28, -28, 44, 10, 26, 42);
            ctx.quadraticCurveTo(0, 58, -26, 42);
            ctx.bezierCurveTo(-44, 10, -28, -28, 0, -56);
            ctx.closePath();
            ctx.fill();
            // Inner bright lick
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.moveTo(0, -32);
            ctx.bezierCurveTo(14, -10, 20, 14, 0, 36);
            ctx.bezierCurveTo(-20, 14, -14, -10, 0, -32);
            ctx.fill();
        });

        // 2: 4-pt electric spark
        cell(2, (ctx) => {
            const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 48);
            g.addColorStop(0, 'rgba(255,255,255,1)');
            g.addColorStop(0.5, 'rgba(255,255,255,0.55)');
            g.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.fillStyle = g;
            ctx.beginPath(); ctx.arc(0, 0, 48, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            for (let i = 0; i < 8; i++) {
                const a = (i / 8) * Math.PI * 2;
                const rad = i % 2 === 0 ? 58 : 11;
                if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
                else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
            }
            ctx.closePath(); ctx.fill();
        });

        // 3: 6-pt crystalline crayon snowflake
        cell(3, (ctx) => {
            ctx.strokeStyle = '#ffffff';
            ctx.lineCap = 'round';
            for (let i = 0; i < 6; i++) {
                ctx.save();
                ctx.rotate((i / 6) * Math.PI * 2);
                ctx.lineWidth = 7;
                ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -50); ctx.stroke();
                ctx.lineWidth = 5;
                ctx.beginPath();
                ctx.moveTo(0, -24); ctx.lineTo(-14, -36);
                ctx.moveTo(0, -24); ctx.lineTo(14, -36);
                ctx.moveTo(0, -38); ctx.lineTo(-10, -47);
                ctx.moveTo(0, -38); ctx.lineTo(10, -47);
                ctx.stroke();
                ctx.restore();
            }
            ctx.fillStyle = '#ffffff';
            ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.fill();
        });

        // 4: chunky comic 5-pt star
        cell(4, (ctx) => {
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            for (let i = 0; i < 10; i++) {
                const a = -Math.PI / 2 + (i / 10) * Math.PI * 2;
                const rad = i % 2 === 0 ? 54 : 23;
                if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
                else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
            }
            ctx.closePath(); ctx.fill();
        });

        // 5: crisp glowing ring
        cell(5, (ctx) => {
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 13;
            ctx.beginPath(); ctx.arc(0, 0, 44, 0, Math.PI * 2); ctx.stroke();
        });

        // 6: electric lightning zig-zag flash
        cell(6, (ctx) => {
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 9;
            ctx.lineJoin = 'round';
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(-18, -52);
            ctx.lineTo(18, -14);
            ctx.lineTo(-14, 4);
            ctx.lineTo(22, 52);
            ctx.stroke();
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.moveTo(6, -24); ctx.lineTo(42, -36);
            ctx.moveTo(-8, 12); ctx.lineTo(-42, 26);
            ctx.stroke();
        });

        // 7: razor slash lens flare
        cell(7, (ctx) => {
            const g = ctx.createRadialGradient(0, 0, 1, 0, 0, 56);
            g.addColorStop(0, 'rgba(255,255,255,1)');
            g.addColorStop(0.4, 'rgba(255,255,255,0.6)');
            g.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.fillStyle = g;
            ctx.save(); ctx.scale(1.0, 0.22);
            ctx.beginPath(); ctx.arc(0, 0, 58, 0, Math.PI * 2); ctx.fill();
            ctx.restore();
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.moveTo(-56, 0); ctx.quadraticCurveTo(0, -14, 56, 0);
            ctx.quadraticCurveTo(0, 14, -56, 0); ctx.fill();
        });

        const addTex = new THREE.CanvasTexture(addC);
        addTex.colorSpace = THREE.SRGBColorSpace;
        this.tex.addAtlas = addTex;

        // 4x2 Alpha-Blended Crayon Sprite Atlas (512x256)
        // 0: fluffy crayon smoke/dust puff   1: ink-outlined water droplet   2: faceted ice crystal
        // 3: chunky crayon rock chip         4: soap bubble with specular    5: crayon fire puff (ink rim)
        // 6: comic diamond/blade petal       7: splatter blob
        const alpC = makeCanvas(512, 256);
        const lctx = alpC.getContext('2d');
        const lcell = (idx, fn) => {
            const cx = (idx % 4) * 128;
            const cy = Math.floor(idx / 4) * 128;
            lctx.save();
            lctx.translate(cx + 64, cy + 64);
            fn(lctx);
            lctx.restore();
        };

        // 0: fluffy crayon smoke/dust cloud
        lcell(0, (ctx) => {
            const blobs = [[-22, 6, 28], [22, 8, 26], [0, -14, 32], [-10, 18, 24], [14, 16, 24], [0, 2, 34]];
            ctx.fillStyle = '#ffffff';
            ctx.strokeStyle = 'rgba(42,31,54,0.65)';
            ctx.lineWidth = 7;
            ctx.beginPath();
            blobs.forEach(([bx, by, br]) => { ctx.moveTo(bx + br, by); ctx.arc(bx, by, br, 0, Math.PI * 2); });
            ctx.stroke();
            ctx.fill();
            crayonStrokeOverlay(ctx, -56, -56, 112, 112, 11, 0.14, 34);
        });

        // 1: teardrop water droplet with thick comic outline
        lcell(1, (ctx) => {
            ctx.fillStyle = '#ffffff';
            ctx.strokeStyle = '#1b2b4a';
            ctx.lineWidth = 7;
            ctx.beginPath();
            ctx.moveTo(0, -50);
            ctx.bezierCurveTo(32, -8, 38, 22, 0, 46);
            ctx.bezierCurveTo(-38, 22, -32, -8, 0, -50);
            ctx.closePath();
            ctx.fill(); ctx.stroke();
            ctx.fillStyle = 'rgba(255,255,255,0.95)';
            ctx.beginPath(); ctx.ellipse(-10, 8, 6, 14, -0.25, 0, Math.PI * 2); ctx.fill();
        });

        // 2: faceted crystal shard
        lcell(2, (ctx) => {
            ctx.fillStyle = '#ffffff';
            ctx.strokeStyle = '#173068';
            ctx.lineWidth = 6;
            ctx.beginPath();
            ctx.moveTo(0, -54); ctx.lineTo(28, -10); ctx.lineTo(16, 50);
            ctx.lineTo(-18, 46); ctx.lineTo(-30, -6); ctx.closePath();
            ctx.fill(); ctx.stroke();
            ctx.strokeStyle = 'rgba(255,255,255,0.85)';
            ctx.lineWidth = 4;
            ctx.beginPath(); ctx.moveTo(0, -48); ctx.lineTo(-2, 42); ctx.stroke();
        });

        // 3: chunky angular rock chip with ink outline
        lcell(3, (ctx) => {
            ctx.fillStyle = '#ffffff';
            ctx.strokeStyle = '#2a1f36';
            ctx.lineWidth = 8;
            ctx.beginPath();
            ctx.moveTo(-36, -24); ctx.lineTo(14, -44); ctx.lineTo(44, -8);
            ctx.lineTo(30, 38); ctx.lineTo(-24, 42); ctx.lineTo(-46, 8); ctx.closePath();
            ctx.fill(); ctx.stroke();
            crayonStrokeOverlay(ctx, -50, -50, 100, 100, 33, 0.22, 28);
        });

        // 4: iridescent soap bubble
        lcell(4, (ctx) => {
            const g = ctx.createRadialGradient(-14, -16, 4, 0, 0, 48);
            g.addColorStop(0, 'rgba(255,255,255,0.65)');
            g.addColorStop(0.55, 'rgba(255,255,255,0.22)');
            g.addColorStop(0.86, 'rgba(255,255,255,0.85)');
            g.addColorStop(1, 'rgba(255,255,255,0.95)');
            ctx.fillStyle = g;
            ctx.beginPath(); ctx.arc(0, 0, 48, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = 'rgba(24,62,110,0.75)';
            ctx.lineWidth = 5;
            ctx.stroke();
            ctx.fillStyle = '#ffffff';
            ctx.beginPath(); ctx.ellipse(-18, -18, 12, 7, -0.65, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.arc(-4, -28, 4, 0, Math.PI * 2); ctx.fill();
        });

        // 5: bold ink-rimmed comic flame puff
        lcell(5, (ctx) => {
            ctx.fillStyle = '#ffffff';
            ctx.strokeStyle = '#3d150c';
            ctx.lineWidth = 7;
            ctx.beginPath();
            ctx.moveTo(0, -52);
            ctx.bezierCurveTo(22, -24, 42, 6, 28, 38);
            ctx.quadraticCurveTo(0, 54, -28, 38);
            ctx.bezierCurveTo(-42, 6, -22, -24, 0, -52);
            ctx.closePath();
            ctx.fill(); ctx.stroke();
            crayonStrokeOverlay(ctx, -45, -52, 90, 105, 55, 0.16, 24);
        });

        // 6: sharp blade petal / diamond spark
        lcell(6, (ctx) => {
            ctx.fillStyle = '#ffffff';
            ctx.strokeStyle = '#1a2858';
            ctx.lineWidth = 6;
            ctx.beginPath();
            ctx.moveTo(0, -52); ctx.lineTo(24, 0); ctx.lineTo(0, 52); ctx.lineTo(-24, 0);
            ctx.closePath();
            ctx.fill(); ctx.stroke();
        });

        // 7: comic ink splatter
        lcell(7, (ctx) => {
            ctx.fillStyle = '#ffffff';
            ctx.strokeStyle = '#2a1f36';
            ctx.lineWidth = 6;
            ctx.beginPath();
            const r = makeRand(777);
            for (let i = 0; i < 16; i++) {
                const a = (i / 16) * Math.PI * 2;
                const rad = i % 2 === 0 ? 36 + r() * 16 : 18 + r() * 10;
                if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
                else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
            }
            ctx.closePath(); ctx.fill(); ctx.stroke();
        });

        const alpTex = new THREE.CanvasTexture(alpC);
        alpTex.colorSpace = THREE.SRGBColorSpace;
        this.tex.alphaAtlas = alpTex;

        // Single standalone glow sprite texture
        const glowC = makeCanvas(128, 128);
        const gctx = glowC.getContext('2d');
        const gg = gctx.createRadialGradient(64, 64, 2, 64, 64, 62);
        gg.addColorStop(0, 'rgba(255,255,255,1)');
        gg.addColorStop(0.28, 'rgba(255,255,255,0.85)');
        gg.addColorStop(0.62, 'rgba(255,255,255,0.28)');
        gg.addColorStop(1, 'rgba(255,255,255,0)');
        gctx.fillStyle = gg;
        gctx.fillRect(0, 0, 128, 128);
        this.tex.glow = new THREE.CanvasTexture(glowC);
        this.tex.glow.colorSpace = THREE.SRGBColorSpace;
    }

    _buildSharedGeos() {
        const g = this.geos;
        g.plane = markShared(new THREE.PlaneGeometry(1, 1));
        g.box = markShared(new THREE.BoxGeometry(1, 1, 1));
        g.sphere = markShared(new THREE.SphereGeometry(1, 16, 12));
        g.sphereLow = markShared(new THREE.SphereGeometry(1, 10, 8));
        g.circle = markShared(new THREE.CircleGeometry(1, 36));
        g.ring = markShared(new THREE.RingGeometry(0.76, 1.0, 40));
        g.ringThin = markShared(new THREE.RingGeometry(0.88, 1.0, 40));
        g.cone = markShared(new THREE.ConeGeometry(1, 1, 14));
        g.cylOpen = markShared(new THREE.CylinderGeometry(1, 1, 1, 24, 1, true));
        g.funnel = markShared(new THREE.CylinderGeometry(1.15, 0.22, 1, 28, 8, true));
        g.rock = markShared(new THREE.DodecahedronGeometry(1, 0));
        g.crystal = markShared(new THREE.OctahedronGeometry(1, 0));
        g.chip = markShared(new THREE.DodecahedronGeometry(0.26, 0));
        g.shard = markShared(new THREE.ConeGeometry(0.16, 0.72, 5));
        g.star = markShared(this._makeStarGeo(5, 0.42, 1.0));
        g.flame = markShared(this._makeFlameGeo());
        g.spire = markShared(this._makeSpireGeo());
        g.icicle = markShared(this._makeIcicleGeo());
        g.swordBlade = markShared(this._makeSwordBladeGeo());
        g.crescent = markShared(this._makeCrescentGeo());
        g.waveWall = markShared(this._makeWaveWallGeo());
    }

    _makeStarGeo(pts, inner, outer) {
        const s = new THREE.Shape();
        for (let i = 0; i < pts * 2; i++) {
            const r = i % 2 === 0 ? outer : inner;
            const a = (i / (pts * 2)) * Math.PI * 2;
            if (i === 0) s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
            else s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        s.closePath();
        return new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: false });
    }

    _makeFlameGeo() {
        // Lush, plump curving crayon flame teardrop (wider body, curving organic lick tip)
        const geo = new THREE.SphereGeometry(0.68, 12, 10);
        const pos = geo.attributes.position;
        for (let i = 0; i < pos.count; i++) {
            const x = pos.getX(i);
            const y = pos.getY(i);
            const z = pos.getZ(i);
            const ny = Math.max(0, Math.min(1, (y + 0.68) / 1.36)); // 0 at bottom, 1 at top
            const taper = ny < 0.35 ? (0.72 + (ny / 0.35) * 0.38) : Math.pow(Math.max(0, 1.0 - (ny - 0.35) / 0.65), 1.35) * 1.1;
            const swayX = Math.sin(ny * Math.PI * 1.4) * 0.24 * ny;
            const swayZ = Math.cos(ny * Math.PI * 1.2) * 0.12 * ny;
            pos.setXYZ(i, x * taper + swayX, ny * 2.05, z * taper + swayZ);
        }
        geo.computeVertexNormals();
        return geo;
    }

    _makeSpireGeo() {
        // Craggy hexagonal erupting stone pillar
        const geo = new THREE.CylinderGeometry(0.14, 0.78, 3.2, 6, 5);
        geo.translate(0, 1.6, 0);
        const pos = geo.attributes.position;
        const r = makeRand(9021);
        for (let i = 0; i < pos.count; i++) {
            const y = pos.getY(i);
            const t = y / 3.2;
            const jitter = 0.86 + r() * 0.28;
            const bend = Math.sin(t * Math.PI) * 0.14;
            pos.setXYZ(i, pos.getX(i) * jitter + bend, y, pos.getZ(i) * jitter);
        }
        geo.computeVertexNormals();
        return geo;
    }

    _makeIcicleGeo() {
        // Sharp faceted crystal icicle
        const geo = new THREE.ConeGeometry(0.45, 2.6, 5, 3);
        geo.translate(0, 1.3, 0);
        const pos = geo.attributes.position;
        for (let i = 0; i < pos.count; i++) {
            const y = pos.getY(i);
            const t = y / 2.6;
            const facet = t < 0.25 ? 0.75 + t : 1.0;
            pos.setXYZ(i, pos.getX(i) * facet, y, pos.getZ(i) * facet);
        }
        geo.computeVertexNormals();
        return geo;
    }

    _makeSwordBladeGeo() {
        // Proper tapered double-edged anime/fantasy sword blade pointing +Y
        const shape = new THREE.Shape();
        shape.moveTo(0, 0);
        shape.lineTo(0.17, 0.08);
        shape.lineTo(0.15, 1.35);
        shape.lineTo(0, 1.85);
        shape.lineTo(-0.15, 1.35);
        shape.lineTo(-0.17, 0.08);
        shape.closePath();
        const geo = new THREE.ExtrudeGeometry(shape, {
            depth: 0.06,
            bevelEnabled: true,
            bevelThickness: 0.03,
            bevelSize: 0.025,
            bevelSegments: 1
        });
        geo.translate(0, 0, -0.03);
        return geo;
    }

    _makeCrescentGeo() {
        // Sweeping horizontal crescent slash arc (in XZ plane, facing +Z)
        const segs = 28;
        const positions = [];
        const uvs = [];
        const indices = [];
        const arc = Math.PI * 1.15;
        for (let i = 0; i <= segs; i++) {
            const u = i / segs;
            const ang = (u - 0.5) * arc;
            const taper = Math.sin(u * Math.PI);
            const rOuter = 1.0 + taper * 0.18;
            const rInner = 1.0 - taper * 0.48;
            const sa = Math.sin(ang), ca = Math.cos(ang);
            const lift = Math.sin(u * Math.PI) * 0.14;
            positions.push(sa * rInner, lift * 0.4, ca * rInner);
            uvs.push(u, 0);
            positions.push(sa * rOuter, lift, ca * rOuter);
            uvs.push(u, 1);
            if (i < segs) {
                const b = i * 2;
                indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
            }
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
        geo.setIndex(indices);
        geo.computeVertexNormals();
        return geo;
    }

    _makeWaveWallGeo() {
        // Curling Hokusai-style 3D tsunami wave crest spanning X=[-1,1], curving forward (+Z) at top
        const segX = 22, segY = 14;
        const positions = [];
        const uvs = [];
        const indices = [];
        for (let iy = 0; iy <= segY; iy++) {
            const v = iy / segY; // 0 = base, 1 = curled lip
            // Curling wave profile in (z, y)
            let y, z;
            if (v < 0.72) {
                const t = v / 0.72;
                y = Math.sin(t * Math.PI * 0.5) * 1.05;
                z = -0.35 + Math.pow(t, 1.5) * 0.78;
            } else {
                const t = (v - 0.72) / 0.28;
                y = 1.05 - Math.sin(t * Math.PI * 0.65) * 0.26;
                z = 0.43 + Math.sin(t * Math.PI * 0.85) * 0.52;
            }
            for (let ix = 0; ix <= segX; ix++) {
                const u = ix / segX;
                const x = (u - 0.5) * 2.0;
                const arch = 1.0 - Math.pow((u - 0.5) * 1.65, 2) * 0.24;
                const ripple = Math.sin(u * Math.PI * 6) * 0.05 * v;
                positions.push(x, y * arch + ripple, z + Math.cos((u - 0.5) * Math.PI) * 0.28);
                uvs.push(u, v);
            }
        }
        for (let iy = 0; iy < segY; iy++) {
            for (let ix = 0; ix < segX; ix++) {
                const a = iy * (segX + 1) + ix;
                const b = a + 1;
                const c = a + (segX + 1);
                const d = c + 1;
                indices.push(a, c, b, b, c, d);
            }
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
        geo.setIndex(indices);
        geo.computeVertexNormals();
        return geo;
    }

    // --- Iconic Printed-Comic Jagged Starburst Explosion Texture (matching ref/clang/f_2.jpg & f_10.5.jpg!) ---
    getStarburstTexture(outerHex, midHex, coreHex) {
        const key = `C2|${outerHex}|${midHex}|${coreHex}`;
        if (this.starburstCache.has(key)) return this.starburstCache.get(key);
        const c = makeCanvas(512, 512);
        const ctx = c.getContext('2d');
        const cx = 256, cy = 256;

        // 1. Radiating flat comic sunburst accent wedges (yellow/red/cream with black ink borders!)
        const randR = makeRand(707);
        for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2 + 0.25 + randR() * 0.25;
            const spread = 0.08 + randR() * 0.05;
            const rLen = 225 + randR() * 24;
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.lineTo(cx + Math.cos(a - spread) * rLen, cy + Math.sin(a - spread) * rLen);
            ctx.lineTo(cx + Math.cos(a + spread) * rLen, cy + Math.sin(a + spread) * rLen);
            ctx.closePath();
            ctx.fillStyle = i % 3 === 0 ? '#ffd633' : (i % 3 === 1 ? '#e64a38' : '#faf3dc');
            ctx.fill();
            ctx.strokeStyle = '#0b0a0d';
            ctx.lineWidth = 7;
            ctx.lineJoin = 'miter';
            ctx.stroke();
        }

        const drawSpiky = (spikes, rOut, rIn, rot, fill, stroke, lw, seed, halftone = false) => {
            const rand = makeRand(seed);
            ctx.save();
            ctx.beginPath();
            for (let i = 0; i < spikes * 2; i++) {
                const a = rot + (i / (spikes * 2)) * Math.PI * 2;
                const jitter = 0.80 + rand() * 0.36;
                const rad = (i % 2 === 0 ? rOut : rIn) * jitter;
                const px = cx + Math.cos(a) * rad;
                const py = cy + Math.sin(a) * rad;
                if (i === 0) ctx.moveTo(px, py);
                else ctx.lineTo(px, py);
            }
            ctx.closePath();
            ctx.fillStyle = fill;
            ctx.fill();
            if (halftone) {
                ctx.save();
                ctx.clip();
                ctx.fillStyle = 'rgba(218, 66, 38, 0.36)';
                for (let hx = 24; hx < 490; hx += 18) {
                    for (let hy = 24; hy < 490; hy += 18) {
                        const d = Math.hypot(hx - cx, hy - cy);
                        if (d > 82 && d < 210) {
                            ctx.beginPath(); ctx.arc(hx, hy, 4.2, 0, Math.PI * 2); ctx.fill();
                        }
                    }
                }
                ctx.restore();
            }
            if (stroke) {
                ctx.strokeStyle = stroke;
                ctx.lineWidth = lw;
                ctx.lineJoin = 'miter';
                ctx.stroke();
            }
            ctx.restore();
        };

        // Bold vivid fire-gold outer jagged burst + pure-black comic border + subtle Ben-Day dots (OUR fire colors in comic style!)
        drawSpiky(12, 224, 96, 0.12, '#ffbe28', '#0b0a0d', 14, 101, true);
        // Blazing vivid orange-red mid jagged spikes + pure-black outline
        drawSpiky(10, 162, 68, 0.38, outerHex || '#ff4e14', '#0b0a0d', 10, 303, false);
        // Clean crisp white-gold inner comic flash core
        drawSpiky(8, 98, 42, 0.65, coreHex || '#fff8e0', '#0b0a0d', 6, 404, false);

        const tex = new THREE.CanvasTexture(c);
        tex.colorSpace = THREE.SRGBColorSpace;
        this.starburstCache.set(key, tex);
        return tex;
    }

    // --- Iconic Flat Stylized Comic Smoke Puff (Dark charcoal w/ vivid red/coral rim & Ben-Day dots — ref/clang/f_2.jpg!) ---
    getComicSmokeTexture(rimHex = '#e64a38') {
        const key = `SMOKE|${rimHex}`;
        if (this.starburstCache.has(key)) return this.starburstCache.get(key);
        const c = makeCanvas(256, 256);
        const ctx = c.getContext('2d');
        const puffs = [
            [128, 128, 72], [84, 146, 52], [174, 142, 54], [108, 86, 48], [160, 96, 46]
        ];
        // Thick pure-black outer silhouette
        ctx.fillStyle = '#0b0a0d';
        for (const [x, y, r] of puffs) { ctx.beginPath(); ctx.arc(x, y, r + 10, 0, Math.PI * 2); ctx.fill(); }
        // Vivid vermilion/coral rim glow layer offset slightly toward top-right (just like ref/clang/f_2.jpg!)
        ctx.fillStyle = rimHex;
        for (const [x, y, r] of puffs) { ctx.beginPath(); ctx.arc(x + 4, y - 4, r + 2, 0, Math.PI * 2); ctx.fill(); }
        // Flat charcoal/plum comic smoke fill
        ctx.save();
        ctx.beginPath();
        for (const [x, y, r] of puffs) { ctx.moveTo(x + r - 8, y); ctx.arc(x - 5, y + 5, r - 6, 0, Math.PI * 2); }
        ctx.fillStyle = '#25202a';
        ctx.fill();
        ctx.clip();
        // Subtle darker Ben-Day halftone dots inside the dark smoke cloud
        ctx.fillStyle = 'rgba(8, 6, 12, 0.52)';
        for (let hx = 16; hx < 248; hx += 16) {
            for (let hy = 16; hy < 248; hy += 16) {
                ctx.beginPath(); ctx.arc(hx + ((hy / 16) % 2) * 8, hy, 4.2, 0, Math.PI * 2); ctx.fill();
            }
        }
        ctx.restore();
        const tex = new THREE.CanvasTexture(c);
        tex.colorSpace = THREE.SRGBColorSpace;
        this.starburstCache.set(key, tex);
        return tex;
    }

    // --- Crisp Comic Doodle Sprites: Swirl '@' & Pop Star (matching ref/clang/f_2.jpg & f_11.5.jpg!) ---
    getComicDoodleTexture(kind = 'spiral') {
        const key = `DOODLE|${kind}`;
        if (this.starburstCache.has(key)) return this.starburstCache.get(key);
        const c = makeCanvas(128, 128);
        const ctx = c.getContext('2d');
        const cx = 64, cy = 64;
        if (kind === 'star') {
            ctx.beginPath();
            for (let i = 0; i < 10; i++) {
                const a = -Math.PI / 2 + (i / 10) * Math.PI * 2;
                const r = i % 2 === 0 ? 52 : 21;
                if (i === 0) ctx.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
                else ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
            }
            ctx.closePath();
            ctx.fillStyle = '#ffd633';
            ctx.fill();
            ctx.strokeStyle = '#0b0a0d';
            ctx.lineWidth = 9;
            ctx.lineJoin = 'miter';
            ctx.stroke();
        } else {
            ctx.lineCap = 'round';
            const drawSpiral = (stroke, lw) => {
                ctx.strokeStyle = stroke;
                ctx.lineWidth = lw;
                ctx.beginPath();
                for (let t = 0; t < 56; t++) {
                    const a = t * 0.25;
                    const r = 4 + t * 0.82;
                    const px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r;
                    if (t === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
                }
                ctx.stroke();
            };
            drawSpiral('#0b0a0d', 15);
            drawSpiral('#faf3dc', 7);
        }
        const tex = new THREE.CanvasTexture(c);
        tex.colorSpace = THREE.SRGBColorSpace;
        this.starburstCache.set(key, tex);
        return tex;
    }

    // --- Procedural Ground Decals (cached by kind) ---
    // kinds: 'scorch', 'lava', 'ozone', 'frost', 'puddle', 'crater', 'swordSeal', 'whirlpool', 'inksplat'
    getDecalTexture(kind) {
        if (this.decalCache.has(kind)) return this.decalCache.get(kind);
        const c = makeCanvas(256, 256);
        const ctx = c.getContext('2d');
        const rand = makeRand(kind.length * 997 + 13);

        if (kind === 'inksplat') {
            // Bold Comic Ink Debris Splatter + Vermilion/Mustard paint flecks on ground (matching ref/clang/f_10.5.jpg!)
            ctx.fillStyle = '#0b0a0d';
            ctx.beginPath();
            for (let i = 0; i < 24; i++) {
                const a = (i / 24) * Math.PI * 2;
                const r = (i % 2 === 0 ? 52 : 28) + rand() * 32;
                const px = 128 + Math.cos(a) * r, py = 128 + Math.sin(a) * r;
                if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
            }
            ctx.closePath(); ctx.fill();
            // Radial flying ink droplets & vermilion comic streaks
            for (let i = 0; i < 34; i++) {
                const a = rand() * Math.PI * 2;
                const d = 44 + rand() * 76;
                const rx = 4 + rand() * 11, ry = 3 + rand() * 6;
                ctx.save();
                ctx.translate(128 + Math.cos(a) * d, 128 + Math.sin(a) * d);
                ctx.rotate(a);
                ctx.fillStyle = i % 5 === 0 ? '#e64a38' : (i % 7 === 0 ? '#f4c430' : '#0b0a0d');
                ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
                ctx.restore();
            }
            const tex = new THREE.CanvasTexture(c);
            tex.colorSpace = THREE.SRGBColorSpace;
            this.decalCache.set(kind, tex);
            return tex;
        }

        if (kind === 'scorch' || kind === 'lava') {
            const g = ctx.createRadialGradient(128, 128, 10, 128, 128, 118);
            if (kind === 'lava') {
                g.addColorStop(0, 'rgba(255,215,90,0.95)');
                g.addColorStop(0.35, 'rgba(255,95,20,0.88)');
                g.addColorStop(0.68, 'rgba(54,24,14,0.85)');
                g.addColorStop(1, 'rgba(42,20,16,0)');
            } else {
                g.addColorStop(0, 'rgba(255,110,30,0.75)');
                g.addColorStop(0.45, 'rgba(48,22,16,0.80)');
                g.addColorStop(0.82, 'rgba(36,18,14,0.38)');
                g.addColorStop(1, 'rgba(36,18,14,0)');
            }
            ctx.fillStyle = g;
            ctx.beginPath(); ctx.arc(128, 128, 118, 0, Math.PI * 2); ctx.fill();
            // Radial glowing cracks
            for (let i = 0; i < 12; i++) {
                const a = (i / 12) * Math.PI * 2 + rand() * 0.3;
                ctx.strokeStyle = kind === 'lava' ? '#ffe052' : '#ff6b1a';
                ctx.lineWidth = kind === 'lava' ? 5 : 3;
                ctx.lineCap = 'round';
                ctx.beginPath();
                ctx.moveTo(128, 128);
                let px = 128, py = 128;
                for (let s = 1; s <= 4; s++) {
                    const aa = a + (rand() - 0.5) * 0.35;
                    px += Math.cos(aa) * (20 + rand() * 8);
                    py += Math.sin(aa) * (20 + rand() * 8);
                    ctx.lineTo(px, py);
                }
                ctx.stroke();
            }
            crayonStrokeOverlay(ctx, 0, 0, 256, 256, 61, 0.2, 65);
        } else if (kind === 'ozone') {
            const g = ctx.createRadialGradient(128, 128, 8, 128, 128, 118);
            g.addColorStop(0, 'rgba(255,250,150,0.92)');
            g.addColorStop(0.32, 'rgba(41,182,255,0.68)');
            g.addColorStop(0.66, 'rgba(22,32,68,0.72)');
            g.addColorStop(1, 'rgba(22,32,68,0)');
            ctx.fillStyle = g;
            ctx.beginPath(); ctx.arc(128, 128, 118, 0, Math.PI * 2); ctx.fill();
            // Lichtenberg electric forks
            for (let i = 0; i < 10; i++) {
                const a = (i / 10) * Math.PI * 2 + rand() * 0.2;
                ctx.strokeStyle = i % 2 === 0 ? '#fff799' : '#6be3ff';
                ctx.lineWidth = 3.5;
                ctx.beginPath();
                let px = 128, py = 128;
                ctx.moveTo(px, py);
                for (let s = 0; s < 5; s++) {
                    const aa = a + (rand() - 0.5) * 0.7;
                    px += Math.cos(aa) * 20;
                    py += Math.sin(aa) * 20;
                    ctx.lineTo(px, py);
                }
                ctx.stroke();
            }
        } else if (kind === 'frost') {
            const g = ctx.createRadialGradient(128, 128, 12, 128, 128, 118);
            g.addColorStop(0, 'rgba(235,252,255,0.90)');
            g.addColorStop(0.55, 'rgba(115,216,255,0.75)');
            g.addColorStop(0.85, 'rgba(60,124,245,0.45)');
            g.addColorStop(1, 'rgba(60,124,245,0)');
            ctx.fillStyle = g;
            ctx.beginPath(); ctx.arc(128, 128, 118, 0, Math.PI * 2); ctx.fill();
            // Hexagonal snowflake etchings
            ctx.strokeStyle = 'rgba(255,255,255,0.92)';
            ctx.lineWidth = 4;
            for (let i = 0; i < 6; i++) {
                const a = (i / 6) * Math.PI * 2;
                ctx.beginPath();
                ctx.moveTo(128, 128);
                ctx.lineTo(128 + Math.cos(a) * 102, 128 + Math.sin(a) * 102);
                ctx.stroke();
            }
            ctx.strokeStyle = 'rgba(28,74,158,0.55)';
            ctx.lineWidth = 4;
            ctx.beginPath(); ctx.arc(128, 128, 68, 0, Math.PI * 2); ctx.stroke();
            crayonStrokeOverlay(ctx, 0, 0, 256, 256, 88, 0.14, 55);
        } else if (kind === 'puddle' || kind === 'whirlpool') {
            const g = ctx.createRadialGradient(128, 128, 6, 128, 128, 116);
            g.addColorStop(0, kind === 'whirlpool' ? 'rgba(12,68,145,0.92)' : 'rgba(45,168,255,0.75)');
            g.addColorStop(0.55, 'rgba(45,180,255,0.68)');
            g.addColorStop(0.86, 'rgba(210,248,255,0.65)');
            g.addColorStop(1, 'rgba(210,248,255,0)');
            ctx.fillStyle = g;
            ctx.beginPath(); ctx.arc(128, 128, 116, 0, Math.PI * 2); ctx.fill();
            // Spiraling foam arcs
            ctx.strokeStyle = 'rgba(240,252,255,0.92)';
            ctx.lineCap = 'round';
            const arms = kind === 'whirlpool' ? 5 : 3;
            for (let k = 0; k < arms; k++) {
                ctx.lineWidth = kind === 'whirlpool' ? 6 : 4;
                ctx.beginPath();
                const base = (k / arms) * Math.PI * 2;
                for (let s = 0; s <= 24; s++) {
                    const t = s / 24;
                    const rad = 14 + t * 94;
                    const ang = base + t * (kind === 'whirlpool' ? 4.2 : 1.6);
                    const px = 128 + Math.cos(ang) * rad;
                    const py = 128 + Math.sin(ang) * rad;
                    if (s === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
                }
                ctx.stroke();
            }
        } else if (kind === 'crater') {
            const g = ctx.createRadialGradient(128, 128, 14, 128, 128, 116);
            g.addColorStop(0, 'rgba(42,28,22,0.88)');
            g.addColorStop(0.52, 'rgba(116,86,62,0.72)');
            g.addColorStop(0.82, 'rgba(164,86,255,0.35)');
            g.addColorStop(1, 'rgba(90,65,48,0)');
            ctx.fillStyle = g;
            ctx.beginPath(); ctx.arc(128, 128, 116, 0, Math.PI * 2); ctx.fill();
            // Deep jagged tectonic cracks
            for (let i = 0; i < 11; i++) {
                const a = (i / 11) * Math.PI * 2 + rand() * 0.25;
                ctx.strokeStyle = '#2a1f36';
                ctx.lineWidth = 6.5;
                ctx.lineCap = 'round';
                ctx.beginPath();
                let px = 128, py = 128;
                ctx.moveTo(px, py);
                for (let s = 0; s < 4; s++) {
                    const aa = a + (rand() - 0.5) * 0.45;
                    px += Math.cos(aa) * 24;
                    py += Math.sin(aa) * 24;
                    ctx.lineTo(px, py);
                }
                ctx.stroke();
                ctx.strokeStyle = i % 3 === 0 ? '#c385ff' : '#e6c299';
                ctx.lineWidth = 2.2;
                ctx.stroke();
            }
        } else if (kind === 'swordSeal') {
            // Radiant celestial sword formation magic circle!
            ctx.strokeStyle = '#5cf2ff';
            ctx.lineWidth = 8;
            ctx.beginPath(); ctx.arc(128, 128, 110, 0, Math.PI * 2); ctx.stroke();
            ctx.strokeStyle = '#ffe24a';
            ctx.lineWidth = 5;
            ctx.beginPath(); ctx.arc(128, 128, 92, 0, Math.PI * 2); ctx.stroke();
            ctx.beginPath(); ctx.arc(128, 128, 52, 0, Math.PI * 2); ctx.stroke();
            // Two overlapping 4-pt sacred stars
            for (const rot of [0, Math.PI / 4]) {
                ctx.strokeStyle = rot === 0 ? '#ffffff' : '#5cf2ff';
                ctx.lineWidth = 4;
                ctx.beginPath();
                for (let i = 0; i < 4; i++) {
                    const a = rot + (i / 4) * Math.PI * 2;
                    const px = 128 + Math.cos(a) * 92;
                    const py = 128 + Math.sin(a) * 92;
                    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
                }
                ctx.closePath(); ctx.stroke();
            }
            // Radial rune ticks
            ctx.strokeStyle = '#ffe24a';
            ctx.lineWidth = 4;
            for (let i = 0; i < 16; i++) {
                const a = (i / 16) * Math.PI * 2;
                ctx.beginPath();
                ctx.moveTo(128 + Math.cos(a) * 94, 128 + Math.sin(a) * 94);
                ctx.lineTo(128 + Math.cos(a) * 108, 128 + Math.sin(a) * 108);
                ctx.stroke();
            }
        }

        const tex = new THREE.CanvasTexture(c);
        tex.colorSpace = THREE.SRGBColorSpace;
        this.decalCache.set(kind, tex);
        return tex;
    }

    // --- Custom GLSL Shaders ---

    /** Animated swirling vortex funnel shader (used by fire/water/frost/sword tornadoes & pillars) */
    makeVortexMaterial({ colorA = '#ff3b14', colorB = '#ffe44a', ink = '#2a1f36', speed = 4.0, twist = 7.0, additive = false, opacity = 0.92 } = {}) {
        return new THREE.ShaderMaterial({
            uniforms: {
                uTime: { value: 0 },
                uAlpha: { value: opacity },
                uColorA: { value: new THREE.Color(colorA) },
                uColorB: { value: new THREE.Color(colorB) },
                uInk: { value: new THREE.Color(ink) },
                uSpeed: { value: speed },
                uTwist: { value: twist }
            },
            vertexShader: `
                varying vec2 vUv;
                uniform float uTime;
                uniform float uSpeed;
                void main() {
                    vUv = uv;
                    vec3 p = position;
                    float sway = sin(uTime * uSpeed * 1.3 + uv.y * 5.0) * 0.08 * uv.y;
                    p.x += sway;
                    p.z += cos(uTime * uSpeed * 1.1 + uv.y * 5.0) * 0.08 * uv.y;
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
                }
            `,
            fragmentShader: `
                varying vec2 vUv;
                uniform float uTime;
                uniform float uAlpha;
                uniform vec3 uColorA;
                uniform vec3 uColorB;
                uniform vec3 uInk;
                uniform float uSpeed;
                uniform float uTwist;
                void main() {
                    float spiral = sin((vUv.x * 6.28318 * 3.0) + vUv.y * uTwist - uTime * uSpeed * 2.4);
                    float spiral2 = sin((vUv.x * 6.28318 * 5.0) - vUv.y * (uTwist * 0.65) - uTime * uSpeed * 3.5);
                    float band = smoothstep(-0.25, 0.35, spiral + spiral2 * 0.45);
                    float edgeFade = smoothstep(0.0, 0.14, vUv.y) * smoothstep(1.0, 0.78, vUv.y);
                    float inkRim = smoothstep(0.05, 0.16, abs(spiral + spiral2 * 0.45));
                    vec3 col = mix(uColorA, uColorB, smoothstep(0.2, 0.9, vUv.y * 0.5 + band * 0.6));
                    col = mix(uInk, col, mix(0.45, 1.0, inkRim));
                    float a = band * edgeFade * uAlpha;
                    if (a < 0.04) discard;
                    gl_FragColor = vec4(col, a);
                }
            `,
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide,
            blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending
        });
    }

    /** Crayon Hokusai-style animated ocean wave surf shader (looks crisp from front & back!) */
    makeWaveMaterial() {
        return new THREE.ShaderMaterial({
            uniforms: {
                uTime: { value: 0 },
                uAlpha: { value: 0.94 }
            },
            vertexShader: `
                varying vec2 vUv;
                uniform float uTime;
                void main() {
                    vUv = uv;
                    vec3 p = position;
                    p.y += sin(uv.x * 16.0 + uTime * 9.0) * 0.04 * uv.y;
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
                }
            `,
            fragmentShader: `
                varying vec2 vUv;
                uniform float uTime;
                uniform float uAlpha;
                void main() {
                    vec3 deepBlue = vec3(0.06, 0.36, 0.86);
                    vec3 brightAqua = vec3(0.16, 0.72, 1.0);
                    vec3 seafoam = vec3(0.92, 0.99, 1.0);
                    vec3 ink = vec3(0.05, 0.16, 0.36);

                    float streak = sin(vUv.x * 26.0 + sin(vUv.y * 10.0 - uTime * 6.0) * 1.6);
                    float band = smoothstep(0.1, 0.65, vUv.y + streak * 0.06);
                    vec3 col = mix(deepBlue, brightAqua, band);

                    // Flowing crayon white foam ribbons climbing up the wave
                    float foamRibbon = smoothstep(0.55, 0.85, sin(vUv.x * 18.0 + vUv.y * 8.0 - uTime * 7.5)) * smoothstep(0.25, 0.85, vUv.y);
                    float crestFoam = smoothstep(0.74, 0.92, vUv.y + sin(vUv.x * 22.0 + uTime * 5.0) * 0.05);
                    col = mix(col, seafoam, clamp(foamRibbon * 0.55 + crestFoam * 0.95, 0.0, 1.0));

                    // Bold hand-drawn toon ink contour lines along wave folds
                    float inkLine = smoothstep(0.88, 0.96, abs(sin(vUv.x * 12.0 + vUv.y * 5.0)));
                    col = mix(col, ink, inkLine * 0.32 * (1.0 - crestFoam));

                    float alpha = uAlpha * smoothstep(0.0, 0.08, vUv.y);
                    gl_FragColor = vec4(col, alpha);
                }
            `,
            transparent: true,
            side: THREE.DoubleSide
        });
    }

    /** Crisp comic sword-qi crescent slash shader */
    makeSlashMaterial({ color = '#4bf2ff', core = '#ffffff', accent = '#ffe24a', opacity = 1.0 } = {}) {
        return new THREE.ShaderMaterial({
            uniforms: {
                uProg: { value: 0 },
                uAlpha: { value: opacity },
                uColor: { value: new THREE.Color(color) },
                uCore: { value: new THREE.Color(core) },
                uAccent: { value: new THREE.Color(accent) }
            },
            vertexShader: `
                varying vec2 vUv;
                void main() {
                    vUv = uv;
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                }
            `,
            fragmentShader: `
                varying vec2 vUv;
                uniform float uProg;
                uniform float uAlpha;
                uniform vec3 uColor;
                uniform vec3 uCore;
                uniform vec3 uAccent;
                void main() {
                    float tipFade = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);
                    float sweep = smoothstep(uProg - 0.6, uProg, vUv.x) * (1.0 - smoothstep(uProg + 0.08, uProg + 0.4, vUv.x));
                    float razor = smoothstep(0.68, 0.94, vUv.y);
                    float outerInk = smoothstep(0.93, 0.99, vUv.y);
                    float streak = 0.78 + 0.22 * sin(vUv.x * 32.0 + vUv.y * 10.0);
                    vec3 col = mix(uColor, uAccent, smoothstep(0.22, 0.7, vUv.y) * 0.5);
                    col = mix(col, uCore, razor);
                    col = mix(col, vec3(0.08, 0.14, 0.34), outerInk * 0.75);
                    float a = tipFade * max(sweep, 0.48) * smoothstep(0.0, 0.18, vUv.y) * streak * uAlpha;
                    if (a < 0.03) discard;
                    gl_FragColor = vec4(col, a);
                }
            `,
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide
        });
    }

    /** Fresnel iridescent soap/water bubble shader */
    makeBubbleMaterial({ tint = '#35b8ff', rim = '#ffffff', opacity = 0.78 } = {}) {
        return new THREE.ShaderMaterial({
            uniforms: {
                uTime: { value: 0 },
                uAlpha: { value: opacity },
                uTint: { value: new THREE.Color(tint) },
                uRim: { value: new THREE.Color(rim) }
            },
            vertexShader: `
                varying vec3 vNormal;
                varying vec3 vView;
                varying vec2 vUv;
                uniform float uTime;
                void main() {
                    vUv = uv;
                    vec3 p = position;
                    float wob = sin(uTime * 8.0 + position.y * 4.5 + position.x * 3.0) * 0.05;
                    p += normal * wob;
                    vec4 mv = modelViewMatrix * vec4(p, 1.0);
                    vNormal = normalize(normalMatrix * normal);
                    vView = normalize(-mv.xyz);
                    gl_Position = projectionMatrix * mv;
                }
            `,
            fragmentShader: `
                varying vec3 vNormal;
                varying vec3 vView;
                varying vec2 vUv;
                uniform float uTime;
                uniform float uAlpha;
                uniform vec3 uTint;
                uniform vec3 uRim;
                void main() {
                    float ndv = clamp(dot(normalize(vNormal), normalize(vView)), 0.0, 1.0);
                    float fres = pow(1.0 - ndv, 2.2);
                    vec3 rainbow = 0.5 + 0.5 * cos(vec3(0.0, 2.1, 4.2) + fres * 5.0 + vUv.y * 4.0 + uTime * 3.0);
                    float spec = smoothstep(0.82, 0.94, dot(normalize(vNormal), normalize(vec3(-0.45, 0.72, 0.55))));
                    vec3 col = mix(uTint, mix(rainbow, uRim, 0.45), fres);
                    col = mix(col, vec3(1.0), spec);
                    float a = clamp(0.18 + fres * 0.85 + spec * 0.9, 0.0, 1.0) * uAlpha;
                    gl_FragColor = vec4(col, a);
                }
            `,
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide
        });
    }

    /** Toon Crayon Material with waxy grain texture */
    makeToon(color, opts = {}) {
        const mat = new THREE.MeshToonMaterial({
            color,
            gradientMap: this.toonGrad,
            map: opts.noCrayon ? null : this.tex.crayon,
            emissive: opts.emissive ? new THREE.Color(opts.emissive) : new THREE.Color(0x000000),
            emissiveIntensity: opts.emissiveIntensity ?? (opts.emissive ? 0.45 : 0),
            transparent: opts.opacity !== undefined && opts.opacity < 1.0,
            opacity: opts.opacity ?? 1.0,
            side: opts.double ? THREE.DoubleSide : THREE.FrontSide,
            depthWrite: opts.depthWrite !== undefined ? opts.depthWrite : !(opts.opacity !== undefined && opts.opacity < 0.98)
        });
        return mat;
    }

    dispose() {
        Object.values(this.tex).forEach(t => t?.dispose?.());
        Object.values(this.geos).forEach(g => g?.dispose?.());
        this.decalCache.forEach(t => t.dispose());
        this.starburstCache.forEach(t => t.dispose());
        this.toonGrad?.dispose?.();
    }
}
