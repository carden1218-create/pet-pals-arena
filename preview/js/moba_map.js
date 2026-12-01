import * as THREE from 'three';
import {
    MOBA_SIZE, MOBA_HALF, TEAM_BASES, LANE_WAYPOINTS,
    BUSHES, getModeCfg, getJungleCampsForMode, getTowersForMode, getBiomeAt
} from './moba_layout.js';
import { addInkEdges } from './hero_kit.js';

/**
 * 萌宠决斗场 · Pet Pals Arena — Printed Comic-Book 300×300 MOBA Map
 * Crisp pure-black #0b0a0d ink outlines & internal crease lines, hard 2-tone cel + Ben-Day halftone,
 * warm printed-comic palette (high contrast vs black ink), and abundant gameplay-distance ink detail!
 */

const INK = 0x0b0a0d;

function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
        a |= 0; a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

function distToSegmentSq(px, pz, ax, az, bx, bz) {
    const abx = bx - ax, abz = bz - az;
    const lenSq = abx * abx + abz * abz || 1;
    const t = Math.max(0, Math.min(1, ((px - ax) * abx + (pz - az) * abz) / lenSq));
    const cx = ax + abx * t, cz = az + abz * t;
    return (px - cx) * (px - cx) + (pz - cz) * (pz - cz);
}

function isNearLane(x, z, lanes, pad = 12.0) {
    const padSq = pad * pad;
    for (const ln of lanes) {
        const wps = LANE_WAYPOINTS[ln];
        for (let i = 0; i < wps.length - 1; i++) {
            if (distToSegmentSq(x, z, wps[i][0], wps[i][1], wps[i + 1][0], wps[i + 1][1]) < padSq) return true;
        }
    }
    return false;
}

function makeContactShadowTex() {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 10, 64, 64, 60);
    g.addColorStop(0.0, 'rgba(20, 14, 34, 0.56)');
    g.addColorStop(0.55, 'rgba(20, 14, 34, 0.34)');
    g.addColorStop(1.0, 'rgba(20, 14, 34, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

/** High-frequency 512×512 seamless tiling crayon ground detail texture (rich grass blades, clover, pebbles, crayon tooth, micro-cracks visible at gameplay cam!) */
function makeGroundDetailTex() {
    const c = document.createElement('canvas');
    c.width = c.height = 512;
    const ctx = c.getContext('2d');
    const rng = mulberry32(7731);
    ctx.fillStyle = '#dcdcdc';
    ctx.fillRect(0, 0, 512, 512);

    const drawWrap = (x, y, fn) => {
        for (const ox of [-512, 0, 512]) for (const oy of [-512, 0, 512]) {
            if (x + ox > -40 && x + ox < 552 && y + oy > -40 && y + oy < 552) fn(x + ox, y + oy);
        }
    };

    // Soft dappled crayon tonal patches so large grass/dirt areas never look flat
    for (let i = 0; i < 42; i++) {
        const px = rng() * 512, py = rng() * 512, r = 18 + rng() * 34;
        drawWrap(px, py, (x, y) => {
            ctx.fillStyle = i % 2 ? 'rgba(255,255,244,0.16)' : 'rgba(24,36,20,0.12)';
            ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.7, rng() * 3, 0, Math.PI * 2); ctx.fill();
        });
    }

    // Diagonal waxy crayon hatch strokes & paper tooth grain
    ctx.lineCap = 'round';
    for (let i = 0; i < 620; i++) {
        const x = rng() * 512, y = rng() * 512, len = 10 + rng() * 20;
        const isHi = i % 2 === 0;
        ctx.strokeStyle = isHi ? 'rgba(255,255,238,0.24)' : 'rgba(26,20,38,0.16)';
        ctx.lineWidth = 1.6 + rng() * 2.0;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + len * 0.8, y - len * 0.6); ctx.stroke();
    }

    // Bold crisp hand-inked comic grass tufts, clover sprigs & cross-hatch accents (72px/unit on grass!)
    for (let i = 0; i < 240; i++) {
        const gx = rng() * 512, gy = rng() * 512;
        const h = 12 + rng() * 14;
        drawWrap(gx, gy, (px, py) => {
            ctx.strokeStyle = 'rgba(18, 28, 16, 0.64)';
            ctx.lineWidth = 2.6;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(px, py); ctx.quadraticCurveTo(px - 4, py - h * 0.55, px - 8, py - h * 0.85);
            ctx.moveTo(px, py); ctx.quadraticCurveTo(px + 1, py - h * 0.6, px + 2, py - h * 1.05);
            ctx.moveTo(px, py); ctx.quadraticCurveTo(px + 5, py - h * 0.5, px + 9, py - h * 0.80);
            ctx.stroke();
            ctx.strokeStyle = 'rgba(255, 255, 224, 0.40)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(px + 1, py - 2); ctx.quadraticCurveTo(px + 2, py - h * 0.55, px + 3, py - h * 0.90);
            ctx.stroke();
        });
    }

    // Crisp inked comic pebbles, clover rosettes, earth root twigs & hairline cracks
    for (let i = 0; i < 105; i++) {
        const rx = rng() * 512, ry = rng() * 512, rr = 3.6 + rng() * 5.0;
        drawWrap(rx, ry, (px, py) => {
            ctx.fillStyle = i % 3 === 0 ? 'rgba(242,232,206,0.72)' : 'rgba(196,184,162,0.62)';
            ctx.strokeStyle = 'rgba(14,12,18,0.68)';
            ctx.lineWidth = 2.2;
            ctx.beginPath(); ctx.ellipse(px, py, rr, rr * 0.68, rng() * 3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            if (i % 2 === 0) {
                ctx.strokeStyle = 'rgba(14,12,18,0.44)';
                ctx.lineWidth = 1.8;
                ctx.beginPath();
                ctx.moveTo(px + rr, py); ctx.lineTo(px + rr + 12, py + 5); ctx.lineTo(px + rr + 20, py + 1);
                ctx.stroke();
            }
        });
    }
    // Delicate clover/blossom micro-dots baked into meadow detail so close-ups feel lush and handcrafted
    for (let i = 0; i < 46; i++) {
        const fx = rng() * 512, fy = rng() * 512;
        drawWrap(fx, fy, (px, py) => {
            ctx.fillStyle = i % 2 === 0 ? 'rgba(255,248,210,0.74)' : 'rgba(255,232,140,0.66)';
            ctx.strokeStyle = 'rgba(18,16,22,0.52)';
            ctx.lineWidth = 1.4;
            ctx.beginPath(); ctx.arc(px, py, 3.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        });
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 4;
    return tex;
}

/** 1024×1024 Hand-Inked Comic Base Plaza Patterned Paving & Team Emblem Mosaic (Blue Sapphire Star / Red Crimson Sun) */
function makeBasePlazaMosaicTex(team) {
    const c = document.createElement('canvas');
    const S = 1024;
    const cx = S / 2, cy = S / 2;
    c.width = c.height = S;
    const ctx = c.getContext('2d');
    const rng = mulberry32(team === 0 ? 1041 : 2089);

    const isBlue = team === 0;
    const teamMain  = isBlue ? '#2898ff' : '#ff465e';
    const teamDeep  = isBlue ? '#1a6ad0' : '#cc2642';
    const teamLight = isBlue ? '#7ad4ff' : '#ff9aa8';
    const teamPale  = isBlue ? '#d4f0ff' : '#ffe0e4';
    const goldMain  = '#ffd852';
    const goldLight = '#fff3aa';

    // Clip everything neatly into a soft-edged circular plaza disc
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, 496, 0, Math.PI * 2);
    ctx.clip();

    // Warm sunlit sandstone base plaza paving (preserves Art 8 warm golden-ivory brightness!)
    const bg = ctx.createRadialGradient(cx, cy, 40, cx, cy, 496);
    bg.addColorStop(0, '#fcf2d4');
    bg.addColorStop(0.62, '#f5e2b6');
    bg.addColorStop(0.92, '#ecd4a0');
    bg.addColorStop(1, 'rgba(236, 212, 160, 0)');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, S, S);

    // Concentric radial fan-laid paving stone rings with varied sunlit sandstone & ivory tones
    const ringRadii = [110, 178, 250, 326, 404, 466];
    const tileCols = ['#faf0cf', '#f3e1b4', '#fdf7df', '#ebd4a2', '#f7e6bc', '#efd9a8'];
    for (let ri = 0; ri < ringRadii.length - 1; ri++) {
        const r0 = ringRadii[ri], r1 = ringRadii[ri + 1];
        const segs = 16 + ri * 8;
        const step = (Math.PI * 2) / segs;
        for (let i = 0; i < segs; i++) {
            const a0 = i * step + (ri % 2) * (step * 0.5);
            const a1 = a0 + step;
            ctx.beginPath();
            ctx.arc(cx, cy, r1 - 2.5, a0 + 0.012, a1 - 0.012);
            ctx.arc(cx, cy, r0 + 2.5, a1 - 0.012, a0 + 0.012, true);
            ctx.closePath();

            // Subtle team-accent inlay ring on ring index 2 & brass-gold accents on cardinal axes
            let fill = tileCols[(ri * 7 + i * 5) % tileCols.length];
            if (ri === 2 && i % 2 === 0) fill = teamPale;
            if (ri === 4 && i % 4 === 0) fill = '#f8e09e';
            ctx.fillStyle = fill;
            ctx.fill();

            // Sunlit top-left edge highlight inside paving block
            ctx.strokeStyle = 'rgba(255, 253, 240, 0.45)';
            ctx.lineWidth = 2.0;
            ctx.stroke();

            // Hand-inked comic grout seam
            ctx.strokeStyle = 'rgba(30, 22, 34, 0.62)';
            ctx.lineWidth = 3.0;
            ctx.stroke();
        }
    }

    // Ceremonial inlaid mosaic runner bands pointing toward Fountain & all 3 Lane Exits!
    // In plane-UV space (rotated -PI/2 around X): +X -> right (0 rad), +Z -> down (+PI/2 rad)
    // Blue base: Fountain is (-20, +20) -> 135° (3*PI/4), Mid exit is (+20, -20) -> -45° (-PI/4),
    // Top exit -> -105°, Bot exit -> +15°. Red base is mirrored by +PI.
    const baseRot = isBlue ? 0 : Math.PI;
    const rays = [
        -Math.PI * 0.25 + baseRot,  // Mid lane gateway
        Math.PI * 0.75 + baseRot,   // Fountain ceremonial walkway (right under spawn!)
        -Math.PI * 0.60 + baseRot,  // Top lane exit
        Math.PI * 0.10 + baseRot    // Bot lane exit
    ];
    for (let rIdx = 0; rIdx < rays.length; rIdx++) {
        const ang = rays[rIdx];
        const isMainAxis = rIdx < 2;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(ang);
        const rw = isMainAxis ? 56 : 38;
        // Inlaid sandstone & team-color ceremonial runner
        ctx.fillStyle = isMainAxis ? teamPale : '#f9ebc2';
        ctx.strokeStyle = '#18141c';
        ctx.lineWidth = 4.2;
        ctx.beginPath();
        ctx.roundRect(108, -rw / 2, 354, rw, 12);
        ctx.fill();
        ctx.stroke();
        // Inner golden-brass chevron inlay stripe
        ctx.fillStyle = isMainAxis ? teamMain : goldMain;
        ctx.beginPath();
        ctx.roundRect(120, -rw * 0.20, 326, rw * 0.40, 6);
        ctx.fill();
        ctx.strokeStyle = '#18141c';
        ctx.lineWidth = 2.4;
        ctx.stroke();
        // Decorative diamond inlay tiles along the runner
        for (let d = 152; d <= 412; d += 52) {
            ctx.fillStyle = goldLight;
            ctx.beginPath();
            ctx.moveTo(d, -10); ctx.lineTo(d + 12, 0); ctx.lineTo(d, 10); ctx.lineTo(d - 12, 0);
            ctx.closePath();
            ctx.fill(); ctx.stroke();
        }
        ctx.restore();
    }

    // Grand Team Emblem Mosaic Medallion around the Crystal heart + secondary crest on Spawn Promenade!
    const drawTeamMedallion = (mx, my, rad, rotOff) => {
        ctx.save();
        ctx.translate(mx, my);
        ctx.rotate(rotOff);

        // Outer golden brass border ring
        ctx.fillStyle = goldMain;
        ctx.strokeStyle = '#16131c';
        ctx.lineWidth = 5.0;
        ctx.beginPath(); ctx.arc(0, 0, rad, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

        // Rich team-colored mosaic inner disc
        ctx.fillStyle = teamMain;
        ctx.beginPath(); ctx.arc(0, 0, rad * 0.86, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

        // Radial mosaic tile wedges inside the crest
        ctx.strokeStyle = 'rgba(20, 16, 26, 0.35)';
        ctx.lineWidth = 2.2;
        for (let k = 0; k < 12; k++) {
            const a = (k / 12) * Math.PI * 2;
            ctx.beginPath();
            ctx.moveTo(Math.cos(a) * rad * 0.36, Math.sin(a) * rad * 0.36);
            ctx.lineTo(Math.cos(a) * rad * 0.85, Math.sin(a) * rad * 0.85);
            ctx.stroke();
        }

        // Team Heraldic Emblem: Blue = 8-point Sapphire Compass Star; Red = Blazing 8-flame Crimson Sun
        ctx.fillStyle = goldLight;
        ctx.strokeStyle = '#16131c';
        ctx.lineWidth = 3.8;
        ctx.beginPath();
        const pts = 8;
        for (let i = 0; i < pts * 2; i++) {
            const a = (i / (pts * 2)) * Math.PI * 2 - Math.PI / 2;
            const r = (i % 2 === 0) ? rad * 0.74 : rad * (isBlue ? 0.34 : 0.42);
            const px = Math.cos(a) * r, py = Math.sin(a) * r;
            if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Inner team jewel & playful Pet Paw Mosaic Center!
        ctx.fillStyle = teamDeep;
        ctx.beginPath(); ctx.arc(0, 0, rad * 0.32, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = teamLight;
        // Main paw pad
        ctx.beginPath(); ctx.ellipse(0, rad * 0.06, rad * 0.14, rad * 0.11, 0, 0, Math.PI * 2); ctx.fill();
        // 3 toe beans
        for (const [tx, ty] of [[-0.12, -0.09], [0, -0.14], [0.12, -0.09]]) {
            ctx.beginPath(); ctx.arc(tx * rad, ty * rad, rad * 0.052, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
    };

    // Main huge Crystal heart medallion
    drawTeamMedallion(cx, cy, 134, baseRot);
    // Secondary Spawn-Promenade Mosaic Emblem right between Fountain & Crystal so spawn view pops with craft!
    const spAng = Math.PI * 0.75 + baseRot;
    drawTeamMedallion(cx + Math.cos(spAng) * 265, cy + Math.sin(spAng) * 265, 72, baseRot - Math.PI * 0.25);

    // Outer stepped-curb decorative stone rim border
    ctx.strokeStyle = '#f8ebc2';
    ctx.lineWidth = 22;
    ctx.beginPath(); ctx.arc(cx, cy, 468, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#18141c';
    ctx.lineWidth = 4.6;
    ctx.beginPath(); ctx.arc(cx, cy, 479, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, 457, 0, Math.PI * 2); ctx.stroke();
    // Radial curb block joints on outer ring
    for (let k = 0; k < 48; k++) {
        const a = (k / 48) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * 457, cy + Math.sin(a) * 457);
        ctx.lineTo(cx + Math.cos(a) * 479, cy + Math.sin(a) * 479);
        ctx.stroke();
    }

    // Subtle worn cracks & comic moss tufts in outer paving seams
    for (let i = 0; i < 36; i++) {
        const a = rng() * Math.PI * 2;
        const r = 155 + rng() * 300;
        const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
        ctx.strokeStyle = 'rgba(24, 18, 30, 0.50)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + (rng() - 0.5) * 26, y + (rng() - 0.5) * 26);
        ctx.lineTo(x + (rng() - 0.5) * 38, y + (rng() - 0.5) * 38);
        ctx.stroke();
    }
    for (let i = 0; i < 28; i++) {
        const a = rng() * Math.PI * 2;
        const r = 340 + rng() * 124;
        const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
        ctx.fillStyle = '#52b43c';
        ctx.strokeStyle = '#16141a';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.ellipse(x, y, 7 + rng() * 7, 4 + rng() * 4, rng() * Math.PI, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#8ef05a';
        ctx.beginPath();
        ctx.arc(x - 2, y - 1, 3.2, 0, Math.PI * 2);
        ctx.fill();
    }

    // Charming sunlit rainwater puddles with crisp sky reflections & comic white specular glints!
    const puddleOffsets = [
        [2.75, 295, 38, 22], [1.95, 310, 32, 19], [-0.95, 280, 34, 20], [0.52, 265, 30, 17]
    ];
    for (const [pa, pr, rx, ry] of puddleOffsets) {
        const a = pa + baseRot;
        const px = cx + Math.cos(a) * pr, py = cy + Math.sin(a) * pr;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(a + 0.4);
        ctx.fillStyle = isBlue ? 'rgba(92, 204, 255, 0.56)' : 'rgba(116, 214, 255, 0.50)';
        ctx.strokeStyle = 'rgba(24, 34, 48, 0.55)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        // Crisp comic sky-reflection streak
        ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
        ctx.beginPath();
        ctx.ellipse(-rx * 0.24, -ry * 0.25, rx * 0.44, ry * 0.20, -0.18, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(rx * 0.34, ry * 0.16, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    ctx.restore();

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
}

/** 256×256 Hand-Inked Comic Wooden Supply Crate Texture */
function makeCrateTex() {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#cf8c44';
    ctx.fillRect(0, 0, 256, 256);

    // Horizontal inner timber planks
    const plankCols = ['#d8984e', '#c68038', '#dfa056', '#cc863e'];
    for (let i = 0; i < 4; i++) {
        ctx.fillStyle = plankCols[i];
        ctx.fillRect(24, 24 + i * 52, 208, 52);
        ctx.strokeStyle = '#18141c';
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(24, 24 + i * 52); ctx.lineTo(232, 24 + i * 52); ctx.stroke();
    }
    // Diagonal comic cross brace
    ctx.save();
    ctx.fillStyle = '#e6aa5c';
    ctx.strokeStyle = '#18141c';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(28, 48); ctx.lineTo(48, 28); ctx.lineTo(228, 208); ctx.lineTo(208, 228);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.restore();
    // Outer reinforced wood frame
    ctx.strokeStyle = '#e8b062';
    ctx.lineWidth = 28;
    ctx.strokeRect(14, 14, 228, 228);
    ctx.strokeStyle = '#18141c';
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, 250, 250);
    ctx.strokeRect(26, 26, 204, 204);
    // Brass corner rivets
    for (const [rx, ry] of [[15, 15], [241, 15], [15, 241], [241, 241]]) {
        ctx.fillStyle = '#ffe066';
        ctx.strokeStyle = '#18141c';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(rx, ry, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
}

/** 256×256 Hand-Inked Comic Oak Barrel Texture w/ Iron Hoops & Brass Studs */
function makeBarrelTex() {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const ctx = c.getContext('2d');
    const staves = ['#b86e34', '#c97e3e', '#a9622c', '#d28a48'];
    const sw = 256 / 8;
    for (let i = 0; i < 8; i++) {
        ctx.fillStyle = staves[i % staves.length];
        ctx.fillRect(i * sw, 0, sw, 256);
        ctx.strokeStyle = '#1a141c';
        ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.moveTo(i * sw, 0); ctx.lineTo(i * sw, 256); ctx.stroke();
    }
    // Forged dark-steel iron hoops + golden rivets
    for (const hy of [44, 194]) {
        ctx.fillStyle = '#4e5868';
        ctx.fillRect(0, hy, 256, 24);
        ctx.fillStyle = 'rgba(255,255,255,0.28)';
        ctx.fillRect(0, hy + 3, 256, 5);
        ctx.strokeStyle = '#141218';
        ctx.lineWidth = 4;
        ctx.strokeRect(0, hy, 256, 24);
        for (let r = 16; r < 256; r += 32) {
            ctx.fillStyle = '#ffd858';
            ctx.beginPath(); ctx.arc(r, hy + 12, 4.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.anisotropy = 4;
    return tex;
}

/** 256×512 Comic Heraldic Banner Cloth Texture (neutral bright white base so instanceColor tints Blue/Red cleanly!) */
function makeBannerClothTex() {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 512;
    const ctx = c.getContext('2d');
    // Pure white base multiplied cleanly by Blue/Red instanceColor!
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 256, 512);
    // Subtle lighter center cloth sheen
    const sheen = ctx.createLinearGradient(0, 0, 256, 0);
    sheen.addColorStop(0, 'rgba(0,0,0,0.12)');
    sheen.addColorStop(0.5, 'rgba(255,255,255,0.22)');
    sheen.addColorStop(1, 'rgba(0,0,0,0.14)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, 256, 512);
    // Warm sunlit golden trim bands & bold comic chevron emblem (stays bright gold on both Blue & Red!)
    ctx.fillStyle = '#fff2b0';
    ctx.fillRect(0, 0, 26, 512);
    ctx.fillRect(230, 0, 26, 512);
    ctx.fillRect(0, 0, 256, 28);
    // Heraldic chevron + diamond crest
    ctx.beginPath();
    ctx.moveTo(40, 150); ctx.lineTo(128, 224); ctx.lineTo(216, 150);
    ctx.lineTo(216, 204); ctx.lineTo(128, 278); ctx.lineTo(40, 204);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#18141c';
    ctx.lineWidth = 7;
    ctx.stroke();
    // Crisp dark ink border lines framing outer & inner heraldic margins
    ctx.strokeStyle = '#18141c';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, 246, 502);
    ctx.lineWidth = 6;
    ctx.strokeRect(26, 28, 204, 476);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
}

/** 512×512 Carved Stone & Luminous Healing Pool Basin Texture for Team Fountains (eliminates plaza edge seam!) */
function makeFountainBasinTex(team) {
    const c = document.createElement('canvas');
    const S = 512;
    const cx = S / 2, cy = S / 2;
    c.width = c.height = S;
    const ctx = c.getContext('2d');
    const isBlue = team === 0;
    const deepPool = isBlue ? '#1c8ce8' : '#e63c58';
    const midPool  = isBlue ? '#46c6ff' : '#ff6f88';
    const palePool = isBlue ? '#c6f6ff' : '#ffe2e8';

    // Outer stepped carved warm sandstone basin rim
    ctx.fillStyle = '#f5e4bc';
    ctx.strokeStyle = '#16131c';
    ctx.lineWidth = 8;
    ctx.beginPath(); ctx.arc(cx, cy, 248, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    // Radial rim stone joints
    ctx.strokeStyle = 'rgba(24, 18, 30, 0.55)';
    ctx.lineWidth = 3.5;
    for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * 218, cy + Math.sin(a) * 218);
        ctx.lineTo(cx + Math.cos(a) * 246, cy + Math.sin(a) * 246);
        ctx.stroke();
    }

    // Luminous healing pool fill (bright, airy, crisp comic water!)
    const poolG = ctx.createRadialGradient(cx, cy, 18, cx, cy, 218);
    poolG.addColorStop(0, '#fffef4');
    poolG.addColorStop(0.28, palePool);
    poolG.addColorStop(0.70, midPool);
    poolG.addColorStop(1, deepPool);
    ctx.fillStyle = poolG;
    ctx.strokeStyle = '#16131c';
    ctx.lineWidth = 7;
    ctx.beginPath(); ctx.arc(cx, cy, 218, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    // Concentric comic water ripple arcs & sparkling highlights
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.62)';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    for (const [r, a0, a1] of [[168, 0.2, 1.3], [168, 2.3, 3.6], [168, 4.4, 5.7], [118, 0.8, 2.4], [118, 3.8, 5.2]]) {
        ctx.beginPath(); ctx.arc(cx, cy, r, a0, a1); ctx.stroke();
    }

    // Center inlaid mosaic star emblem beneath healing water
    ctx.fillStyle = isBlue ? 'rgba(255, 255, 255, 0.72)' : 'rgba(255, 248, 224, 0.72)';
    ctx.strokeStyle = 'rgba(22, 18, 30, 0.45)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const r = i % 2 === 0 ? 74 : 34;
        const px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
}

/** Sculpted Beveled Stepped Stone Curb Block (ZERO bare sharp box!) */
function makeCurbStepGeo() {
    const g = new THREE.BoxGeometry(3.4, 0.44, 1.05, 3, 2, 2);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
        let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
        if (y > 0.05) {
            // Chamfered top crown for crisp sunlit comic highlight catch
            x *= 0.91;
            z *= 0.84;
        }
        // Subtle hand-hewn bow along curb length
        z += Math.cos((x / 1.7) * Math.PI * 0.5) * 0.05;
        pos.setXYZ(i, x, y, z);
    }
    g.computeVertexNormals();
    return g;
}

/** Sculpted Chamfered Comic Wooden Supply Crate (slightly tapered waist + beveled edges — ZERO bare box!) */
function makeCrateGeo() {
    const g = new THREE.BoxGeometry(1.12, 1.12, 1.12, 2, 2, 2);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
        let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
        const corner = (Math.abs(x) > 0.4 && Math.abs(y) > 0.4 && Math.abs(z) > 0.4);
        if (corner) {
            x *= 0.94; y *= 0.95; z *= 0.94;
        }
        // Slight organic barrel-crate bulge at mid-height
        if (Math.abs(y) < 0.2) {
            x *= 1.03; z *= 1.03;
        }
        pos.setXYZ(i, x, y, z);
    }
    g.computeVertexNormals();
    return g;
}

/** Sculpted Curved-Stave Comic Barrel Geometry (Lathe — ZERO bare cylinders!) */
function makeBarrelGeo() {
    const pts = [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.42, 0.0),
        new THREE.Vector2(0.48, 0.16),
        new THREE.Vector2(0.56, 0.44),
        new THREE.Vector2(0.58, 0.62),
        new THREE.Vector2(0.56, 0.80),
        new THREE.Vector2(0.48, 1.08),
        new THREE.Vector2(0.42, 1.24),
        new THREE.Vector2(0.36, 1.24),
        new THREE.Vector2(0.36, 1.18),
        new THREE.Vector2(0.0, 1.18)
    ];
    const g = new THREE.LatheGeometry(pts, 12);
    g.computeVertexNormals();
    return g;
}

/** Sculpted Comic Guardian Spire Statue (stepped collar + fluted pointed-soft-tip crown — 尖中带一点小弧度!) */
function makeGuardianStatueGeo() {
    const pts = [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.68, 0.0),
        new THREE.Vector2(0.72, 0.24),
        new THREE.Vector2(0.52, 0.42),
        new THREE.Vector2(0.62, 0.62),
        new THREE.Vector2(0.46, 0.85),
        new THREE.Vector2(0.58, 1.38),
        new THREE.Vector2(0.44, 1.98),
        new THREE.Vector2(0.24, 2.48),
        new THREE.Vector2(0.085, 2.74),
        new THREE.Vector2(0.0, 2.80)
    ];
    const g = new THREE.LatheGeometry(pts, 8);
    // Subtle organic facet ripple on torso so it catches crisp comic cel bands
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i);
        if (y > 0.7 && y < 2.6) {
            const x = pos.getX(i), z = pos.getZ(i);
            const a = Math.atan2(z, x);
            const flute = 1.0 + 0.08 * Math.cos(a * 4.0);
            pos.setX(i, x * flute);
            pos.setZ(i, z * flute);
        }
    }
    g.computeVertexNormals();
    return g;
}

/** Sculpted Wavy Comic Heraldic Banner Cloth w/ Pointed-Soft-Tip Tail (尖中带一点小弧度!) */
function makeBannerClothGeo() {
    const g = new THREE.PlaneGeometry(1.18, 2.35, 4, 8);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
        let x = pos.getX(i);
        let y = pos.getY(i); // +1.175 top -> -1.175 bottom
        const t = (1.175 - y) / 2.35; // 0 at top -> 1 at bottom tip
        // Taper gracefully toward a rounded-point heraldic pennant tip at bottom!
        const taper = t < 0.65 ? (1.0 - t * 0.14) : (0.91 * (1.0 - Math.pow((t - 0.65) / 0.35, 1.35) * 0.88));
        x *= taper;
        // Soft natural billow ripple in Z
        const billow = Math.sin(t * Math.PI * 1.65) * 0.14 * (0.35 + t * 0.65);
        pos.setXYZ(i, x, y, billow);
    }
    g.computeVertexNormals();
    return g;
}

/** Sculpted Carved Stone Edge Planter Box (flared upper rim lip — ZERO bare box!) */
function makePlanterBoxGeo() {
    const pts = [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.95, 0.0),
        new THREE.Vector2(1.04, 0.14),
        new THREE.Vector2(0.92, 0.22),
        new THREE.Vector2(0.98, 0.68),
        new THREE.Vector2(1.14, 0.78),
        new THREE.Vector2(1.14, 0.94),
        new THREE.Vector2(0.86, 0.94),
        new THREE.Vector2(0.84, 0.72),
        new THREE.Vector2(0.0, 0.72)
    ];
    const g = new THREE.LatheGeometry(pts, 4);
    g.rotateY(Math.PI / 4);
    g.scale(1.42, 1.0, 0.88);
    g.computeVertexNormals();
    return g;
}

/** Razor-sharp 1024×1024 seamless tiling Hand-Inked Comic Flagstone Road Texture (varied brick widths, color variation, cracks, moss seams — ZERO repetitive tiling!) */
function makeRoadCobbleTex() {
    const c = document.createElement('canvas');
    const S = 1024;
    c.width = c.height = S;
    const ctx = c.getContext('2d');
    const rng = mulberry32(9107);

    // Warm sunlit sandy mortar bed underneath flagstones (keeps Art 8 bright sunny tone!)
    ctx.fillStyle = '#8b7050';
    ctx.fillRect(0, 0, S, S);

    // Subtle mortar grain & warm soil variation
    for (let i = 0; i < 220; i++) {
        ctx.fillStyle = i % 2 ? 'rgba(255,244,212,0.14)' : 'rgba(54,38,24,0.16)';
        ctx.beginPath();
        ctx.arc(rng() * S, rng() * S, 2 + rng() * 5, 0, Math.PI * 2);
        ctx.fill();
    }

    // Irregular row heights that sum cleanly to 1024 for seamless vertical wrap
    const rowWeights = [1.05, 0.86, 1.14, 0.92, 1.08, 0.84, 1.12, 0.95, 1.04, 0.88, 1.15, 0.97];
    const wSum = rowWeights.reduce((a, b) => a + b, 0);
    const rowHeights = rowWeights.map(w => (w / wSum) * S);

    const stoneTones = [
        '#faf0cc', '#f3e1b2', '#fdf6de', '#ebd39e', '#f6e4b8',
        '#edd8a6', '#f2dcae', '#f8e9c0', '#e7cc94', '#f5dfb2',
        '#f1d39a', '#f7e6bd'
    ];

    const drawStone = (sx, sy, bw, bh, tone, seedA, seedB) => {
        const pad = 4.5;
        const x = sx + pad, y = sy + pad;
        const w = Math.max(24, bw - pad * 2);
        const h = Math.max(24, bh - pad * 2);
        const rad = 7 + (seedA % 5);

        // Main hand-painted warm sandstone flagstone fill
        ctx.fillStyle = tone;
        ctx.beginPath();
        ctx.roundRect(x, y, w, h, rad);
        ctx.fill();

        // Subtle warm/cool mineral wash inside each individual brick for natural variation
        if (seedA % 3 === 0) {
            ctx.fillStyle = 'rgba(235, 178, 108, 0.14)';
            ctx.beginPath(); ctx.roundRect(x + 3, y + 3, w - 6, h - 6, rad); ctx.fill();
        } else if (seedA % 5 === 0) {
            ctx.fillStyle = 'rgba(255, 253, 240, 0.22)';
            ctx.beginPath(); ctx.roundRect(x + 3, y + 3, w - 6, h - 6, rad); ctx.fill();
        } else if (seedA % 7 === 0) {
            ctx.fillStyle = 'rgba(182, 168, 132, 0.12)';
            ctx.beginPath(); ctx.roundRect(x + 3, y + 3, w - 6, h - 6, rad); ctx.fill();
        }

        // Sunlit warm top-left chiseled bevel highlight
        ctx.fillStyle = 'rgba(255, 252, 238, 0.54)';
        ctx.beginPath();
        ctx.roundRect(x + 5, y + 4, w - 12, Math.min(11, h * 0.18), 4);
        ctx.fill();

        // Warm comic bottom-right bevel shadow + varied hand-inked hatch ticks
        ctx.fillStyle = 'rgba(128, 98, 66, 0.17)';
        ctx.beginPath();
        ctx.roundRect(x + 5, y + h - 14, w - 10, 10, 4);
        ctx.fill();

        if (seedB % 2 === 0) {
            ctx.strokeStyle = 'rgba(24, 20, 30, 0.28)';
            ctx.lineWidth = 2.0;
            const ticks = 2 + (seedA % 3);
            for (let k = 0; k < ticks; k++) {
                const hx = x + w - 14 - k * 8;
                ctx.beginPath();
                ctx.moveTo(hx - 6, y + h - 4);
                ctx.lineTo(hx + 2, y + h - 14);
                ctx.stroke();
            }
        }

        // Occasional worn corner chip
        if ((seedA + seedB) % 6 === 0) {
            ctx.fillStyle = '#8b7050';
            ctx.beginPath();
            ctx.moveTo(x + w - 1, y + h - 13);
            ctx.lineTo(x + w + 1, y + h + 1);
            ctx.lineTo(x + w - 15, y + h + 1);
            ctx.closePath();
            ctx.fill();
        }

        // Crisp pure-black comic ink mortar outline around each flagstone
        ctx.strokeStyle = '#19151e';
        ctx.lineWidth = 4.2;
        ctx.beginPath();
        ctx.roundRect(x, y, w, h, rad);
        ctx.stroke();

        // Branching hand-inked cracks on ~36% of bricks (with tiny light chipped edge!)
        if ((seedA * 3 + seedB) % 11 < 4) {
            const fromTop = (seedB & 1) === 0;
            const cx0 = x + w * (0.24 + ((seedA % 5) * 0.12));
            const cy0 = fromTop ? (y + 3) : (y + h - 3);
            const dirY = fromTop ? 1 : -1;
            const cx1 = cx0 + (((seedB % 3) - 1) * 14);
            const cy1 = cy0 + dirY * (h * (0.34 + (seedA % 3) * 0.08));
            const cx2 = cx1 + (((seedA % 2) ? 1 : -1) * (10 + (seedB % 9)));
            const cy2 = cy1 + dirY * (h * 0.28);

            // Light chipped highlight along crack
            ctx.strokeStyle = 'rgba(255, 250, 234, 0.55)';
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.moveTo(cx0 + 1.5, cy0); ctx.lineTo(cx1 + 1.5, cy1); ctx.lineTo(cx2 + 1.5, cy2);
            ctx.stroke();

            // Dark comic crack line + secondary fork
            ctx.strokeStyle = 'rgba(22, 18, 28, 0.72)';
            ctx.lineWidth = 2.3;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.beginPath();
            ctx.moveTo(cx0, cy0); ctx.lineTo(cx1, cy1); ctx.lineTo(cx2, cy2);
            ctx.stroke();
            if (seedA % 2 === 0) {
                ctx.lineWidth = 1.6;
                ctx.beginPath();
                ctx.moveTo(cx1, cy1);
                ctx.lineTo(cx1 - (((seedA % 2) ? 1 : -1) * 12), cy1 + dirY * (h * 0.16));
                ctx.stroke();
            }
        }
    };

    // Draw all 12 irregular ashlar rows + collect seam moss positions (wrapped horizontally for seamless repeat!)
    const mossSpots = [];
    let curY = 0;
    for (let r = 0; r < rowHeights.length; r++) {
        const rh = rowHeights[r];
        const colCount = [6, 7, 5, 8, 6, 7, 5, 7, 6, 8, 5, 7][r];
        // Build varied widths summing to exactly S
        const cwWeights = [];
        let cwSum = 0;
        for (let cIdx = 0; cIdx < colCount; cIdx++) {
            const wt = 0.72 + rng() * 0.62;
            cwWeights.push(wt);
            cwSum += wt;
        }
        const xShift = (r % 2 === 0 ? 0 : (S / colCount) * (0.35 + (r % 3) * 0.12));
        let curX = -S + xShift;
        const widths = cwWeights.map(w => (w / cwSum) * S);

        // Tile across [-S, 2*S] horizontally so shifted rows wrap seamlessly at x=0 and x=S!
        for (let rep = 0; rep < 3; rep++) {
            let rx = (rep - 1) * S + xShift;
            for (let cIdx = 0; cIdx < colCount; cIdx++) {
                const bw = widths[cIdx];
                if (rx + bw > -4 && rx < S + 4) {
                    const seedA = (r * 17 + cIdx * 31 + 13) & 255;
                    const seedB = (r * 23 + cIdx * 11 + 7) & 255;
                    const tone = stoneTones[(seedA + seedB) % stoneTones.length];
                    drawStone(rx, curY, bw, rh, tone, seedA, seedB);
                    // Seam moss tucked into stone corners & mortar joints (~38% of seams)
                    if ((seedA + seedB * 2) % 8 < 3) {
                        mossSpots.push({
                            x: rx + 2, y: curY + 2,
                            rx: 9 + (seedA % 11), ry: 5 + (seedB % 6),
                            rot: ((seedA % 7) - 3) * 0.14
                        });
                    }
                    if ((seedA * 2 + seedB) % 11 === 0) {
                        mossSpots.push({
                            x: rx + bw * 0.48, y: curY + 1.5,
                            rx: 13 + (seedB % 9), ry: 4.2 + (seedA % 3),
                            rot: 0.05
                        });
                    }
                }
                rx += bw;
            }
        }
        curY += rh;
    }

    // Paint lush comic moss clusters nestled inside mortar seams (wrapped vertically & horizontally!)
    for (const m of mossSpots) {
        for (const ox of [-S, 0, S]) {
            for (const oy of [-S, 0, S]) {
                const mx = m.x + ox, my = m.y + oy;
                if (mx < -30 || mx > S + 30 || my < -30 || my > S + 30) continue;
                ctx.save();
                ctx.translate(mx, my);
                ctx.rotate(m.rot);
                // Base moss tuft with dark ink outline
                ctx.fillStyle = '#48a636';
                ctx.strokeStyle = '#16141a';
                ctx.lineWidth = 2.2;
                ctx.beginPath();
                ctx.ellipse(0, 0, m.rx, m.ry, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                // Bright sunlit lime moss highlight puff
                ctx.fillStyle = '#84e452';
                ctx.beginPath();
                ctx.ellipse(-m.rx * 0.24, -m.ry * 0.22, m.rx * 0.52, m.ry * 0.52, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
            }
        }
    }

    // Fine sandstone mineral speckles & tiny gravel dots across the flagstones
    for (let i = 0; i < 420; i++) {
        const x = rng() * S, y = rng() * S;
        ctx.fillStyle = i % 3 === 0 ? 'rgba(255,252,238,0.34)' : (i % 3 === 1 ? 'rgba(28,20,30,0.22)' : 'rgba(160,118,68,0.20)');
        ctx.beginPath(); ctx.arc(x, y, 1.4 + rng() * 2.4, 0, Math.PI * 2); ctx.fill();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 4;
    return tex;
}



/** Razor-sharp 512×512 seamless tiling Hand-Inked Comic Dirt Jungle Path Texture (pebbles, ink cracks, soil hatching!) */
function makeDirtPathTex() {
    const c = document.createElement('canvas');
    c.width = c.height = 512;
    const ctx = c.getContext('2d');
    const rng = mulberry32(6143);

    ctx.fillStyle = '#f2d69c';
    ctx.fillRect(0, 0, 512, 512);

    const drawWrap = (x, y, fn) => {
        for (const ox of [-512, 0, 512]) for (const oy of [-512, 0, 512]) {
            if (x + ox > -48 && x + ox < 560 && y + oy > -48 && y + oy < 560) fn(x + ox, y + oy);
        }
    };

    // Warm sunlit packed-earth tonal stepping patches
    for (let i = 0; i < 48; i++) {
        const px = rng() * 512, py = rng() * 512, rx = 18 + rng() * 34, ry = 12 + rng() * 22;
        drawWrap(px, py, (x, y) => {
            ctx.fillStyle = i % 2 ? 'rgba(255, 242, 208, 0.40)' : 'rgba(176, 134, 82, 0.18)';
            ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rng() * 3, 0, Math.PI * 2); ctx.fill();
        });
    }

    // Comic diagonal earth-hatching strokes
    ctx.lineCap = 'round';
    for (let i = 0; i < 240; i++) {
        const x = rng() * 512, y = rng() * 512, len = 10 + rng() * 18;
        ctx.strokeStyle = i % 2 ? 'rgba(42, 28, 18, 0.24)' : 'rgba(255, 244, 214, 0.22)';
        ctx.lineWidth = 2.0;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + len * 0.85, y - len * 0.45); ctx.stroke();
    }

    // Crisp pure-black hand-inked trail pebbles & stone clusters
    for (let i = 0; i < 95; i++) {
        const px = rng() * 512, py = rng() * 512, r = 4.5 + rng() * 7.5;
        const ang = rng() * Math.PI;
        drawWrap(px, py, (x, y) => {
            ctx.fillStyle = i % 3 === 0 ? '#e6d6b4' : (i % 3 === 1 ? '#b8a68c' : '#c89b66');
            ctx.strokeStyle = '#18141c';
            ctx.lineWidth = 2.6;
            ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.68, ang, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            // Sunlit dot on pebble
            ctx.fillStyle = 'rgba(255,252,240,0.48)';
            ctx.beginPath(); ctx.arc(x - r * 0.25, y - r * 0.2, Math.max(1.4, r * 0.25), 0, Math.PI * 2); ctx.fill();
        });
    }

    // Crisp hand-inked soil cracks & stray grass sprigs on trail edges
    for (let i = 0; i < 42; i++) {
        const cx = rng() * 512, cy = rng() * 512;
        drawWrap(cx, cy, (x, y) => {
            ctx.strokeStyle = 'rgba(22, 16, 20, 0.56)';
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x + 12 + rng() * 10, y + (rng() - 0.5) * 12);
            ctx.lineTo(x + 24 + rng() * 12, y + (rng() - 0.5) * 16);
            ctx.stroke();
        });
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 4;
    return tex;
}



/** Crisp 512×512 hand-painted carved flagstone & tribal rune camp clearing pad (ZERO black center squares, rich surface detail!) */
function makeCampClearingTex(style) {
    const c = document.createElement('canvas');
    c.width = c.height = 512;
    const ctx = c.getContext('2d');
    const cx = 256, cy = 256;
    const rng = mulberry32(style.fill.charCodeAt(1) * 733 + style.ring.charCodeAt(2) * 41);

    // Soft outer grass-edge shadow
    const ao = ctx.createRadialGradient(cx, cy, 195, cx, cy, 250);
    ao.addColorStop(0, 'rgba(22, 16, 32, 0.50)');
    ao.addColorStop(1, 'rgba(22, 16, 32, 0.0)');
    ctx.fillStyle = ao;
    ctx.beginPath(); ctx.arc(cx, cy, 250, 0, Math.PI * 2); ctx.fill();

    // Base warm earth/stone pad
    ctx.fillStyle = style.fill;
    ctx.strokeStyle = '#1e132b';
    ctx.lineWidth = 10;
    ctx.beginPath(); ctx.arc(cx, cy, 212, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    // Radial carved flagstone paving arcs with subtle tonal variation & warm top highlights!
    for (let ring = 0; ring < 2; ring++) {
        const segs = ring === 0 ? 16 : 12;
        const rOut = ring === 0 ? 206 : 168;
        const rIn = ring === 0 ? 172 : 124;
        for (let i = 0; i < segs; i++) {
            const a0 = (i / segs) * Math.PI * 2 + ring * 0.15;
            const a1 = ((i + 0.88) / segs) * Math.PI * 2 + ring * 0.15;
            ctx.fillStyle = (i + ring) % 2 ? 'rgba(255,248,225,0.34)' : 'rgba(62,46,34,0.16)';
            ctx.strokeStyle = ring === 0 ? '#2a1f36' : 'rgba(42,31,54,0.42)';
            ctx.lineWidth = ring === 0 ? 4.2 : 2.8;
            ctx.beginPath();
            ctx.arc(cx, cy, rOut, a0, a1);
            ctx.arc(cx, cy, rIn, a1, a0, true);
            ctx.closePath();
            ctx.fill(); ctx.stroke();
        }
    }

    // Natural weathered stone cracks & little mossy rim tufts
    ctx.lineCap = 'round';
    for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2 + rng() * 0.3;
        const r0 = 164 + rng() * 28;
        const mx = cx + Math.cos(a) * r0, my = cy + Math.sin(a) * r0;
        ctx.fillStyle = 'rgba(72, 184, 52, 0.56)';
        ctx.beginPath(); ctx.ellipse(mx, my, 9 + rng() * 7, 5 + rng() * 4, a, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(34, 24, 44, 0.42)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * 195, cy + Math.sin(a) * 195);
        ctx.lineTo(cx + Math.cos(a + 0.08) * 145, cy + Math.sin(a + 0.08) * 145);
        ctx.stroke();
    }

    // Fine crayon stone speckles & pebble clusters
    for (let i = 0; i < 160; i++) {
        const a = (i * 2.399);
        const r = Math.sqrt(i / 160) * 162;
        ctx.fillStyle = i % 2 ? 'rgba(255,255,240,0.32)' : 'rgba(42,31,54,0.22)';
        ctx.beginPath(); ctx.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 2.8 + (i % 4), 0, Math.PI * 2); ctx.fill();
    }

    // Crisp colored tribal rune ring + small painted rune ticks + soft sunlit circular center (ZERO black squares!)
    ctx.strokeStyle = style.ring;
    ctx.lineWidth = 9;
    ctx.setLineDash([28, 18]);
    ctx.beginPath(); ctx.arc(cx, cy, 134, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);

    ctx.strokeStyle = style.accent;
    ctx.lineWidth = 3.5;
    for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * 102, cy + Math.sin(a) * 102);
        ctx.lineTo(cx + Math.cos(a) * 118, cy + Math.sin(a) * 118);
        ctx.stroke();
    }

    const cg = ctx.createRadialGradient(cx, cy, 8, cx, cy, 88);
    cg.addColorStop(0, 'rgba(255, 250, 232, 0.30)');
    cg.addColorStop(0.6, 'rgba(255, 248, 224, 0.14)');
    cg.addColorStop(1, 'rgba(255, 248, 224, 0.0)');
    ctx.fillStyle = cg;
    ctx.beginPath(); ctx.arc(cx, cy, 88, 0, Math.PI * 2); ctx.fill();

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
}

/** Hand-drawn Crayon Chiseled Stone Texture (boulders & cliff rocks with grain, cracks & moss hints!) */
function makeRockTex() {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const ctx = c.getContext('2d');
    const rng = mulberry32(5519);
    ctx.fillStyle = '#928b80';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 55; i++) {
        ctx.fillStyle = i % 3 === 0 ? 'rgba(235,228,214,0.28)' : (i % 3 === 1 ? 'rgba(48,40,56,0.24)' : 'rgba(92,164,62,0.18)');
        ctx.beginPath(); ctx.ellipse(rng() * 256, rng() * 256, 12 + rng() * 26, 8 + rng() * 18, rng() * 3, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(34, 24, 42, 0.55)';
    ctx.lineWidth = 2.8;
    ctx.lineCap = 'round';
    for (let i = 0; i < 12; i++) {
        const sx = rng() * 220, sy = rng() * 220;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + 18 + rng() * 22, sy + (rng() - 0.5) * 28);
        ctx.lineTo(sx + 38 + rng() * 24, sy + (rng() - 0.5) * 34);
        ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    return tex;
}

/** Hand-Inked Comic Leaf-Cluster Canopy Texture (dense pointed-soft-tip leaf fans, crisp ink contours, sunlit gold-tipped upper leaves!) */
function makeLeafClumpTex(baseHex, darkHex, hiHex, accentHex = null) {
    const c = document.createElement('canvas');
    c.width = c.height = 512;
    const ctx = c.getContext('2d');
    const rng = mulberry32(baseHex.charCodeAt(1) * 997 + hiHex.charCodeAt(2) * 31);
    ctx.fillStyle = darkHex;
    ctx.fillRect(0, 0, 512, 512);

    const drawPointedLeaf = (x, y, ang, len, wid, col) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(ang);
        ctx.fillStyle = col;
        ctx.strokeStyle = '#100e16';
        ctx.lineWidth = 4.2;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(-len * 0.5, 0);
        ctx.quadraticCurveTo(0, -wid, len * 0.55, 0);
        ctx.quadraticCurveTo(0, wid, -len * 0.5, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Crisp central leaf mid-vein & sunlit edge highlight
        ctx.strokeStyle = 'rgba(255, 255, 224, 0.55)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(-len * 0.34, 0);
        ctx.lineTo(len * 0.36, 0);
        ctx.stroke();
        ctx.restore();
    };

    // 140 dense overlapping hand-inked pointed-soft-tip leaf fronds layered dark -> base -> sunlit highlights!
    for (let i = 0; i < 140; i++) {
        const lx = rng() * 512, ly = rng() * 512;
        const ang = rng() * Math.PI * 2;
        const len = 36 + rng() * 28;
        const wid = 16 + rng() * 11;
        const col = i > 96 ? hiHex : (i > 38 ? baseHex : darkHex);
        for (const ox of [-512, 0, 512]) for (const oy of [-512, 0, 512]) {
            if (lx + ox > -64 && lx + ox < 576 && ly + oy > -64 && ly + oy < 576) {
                drawPointedLeaf(lx + ox, ly + oy, ang, len, wid, col);
            }
        }
    }
    if (accentHex) {
        for (let i = 0; i < 24; i++) {
            const bx = rng() * 512, by = rng() * 512;
            ctx.fillStyle = accentHex;
            ctx.strokeStyle = '#100e16';
            ctx.lineWidth = 3.2;
            ctx.beginPath(); ctx.arc(bx, by, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 4;
    return tex;
}



/** Hand-Inked Comic Gnarled Tree Bark Texture (vertical fissures, bark plates, knots & shadow cross-hatch!) */
function makeBarkTex(baseHex = '#7c4a28', darkHex = '#482614') {
    const c = document.createElement('canvas');
    c.width = c.height = 512;
    const ctx = c.getContext('2d');
    const rng = mulberry32(baseHex.charCodeAt(1) * 521 + 19);
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 512, 512);
    // Warm sunlit bark ridge strips & shaded fissures
    for (let x = 0; x < 512; x += 28) {
        ctx.fillStyle = (x / 28) % 2 ? darkHex : 'rgba(255, 224, 174, 0.24)';
        ctx.fillRect(x, 0, 12, 512);
    }
    // Bold wavy black ink bark groove lines
    ctx.strokeStyle = '#140e12';
    ctx.lineWidth = 4.2;
    ctx.lineCap = 'round';
    for (let i = 0; i < 24; i++) {
        const bx = (i * 22 + rng() * 8) % 512;
        ctx.beginPath();
        ctx.moveTo(bx, 0);
        ctx.bezierCurveTo(bx + 14, 170, bx - 14, 340, bx, 512);
        ctx.stroke();
    }
    // Hand-inked bark knots & horizontal cross-hatch bark ticks
    for (let k = 0; k < 7; k++) {
        const kx = 48 + rng() * 416, ky = 60 + rng() * 392;
        ctx.fillStyle = darkHex;
        ctx.strokeStyle = '#140e12';
        ctx.lineWidth = 3.8;
        ctx.beginPath(); ctx.ellipse(kx, ky, 14, 24, 0.08, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(kx, ky, 6, 11, 0.08, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(18, 12, 16, 0.45)';
    ctx.lineWidth = 2.4;
    for (let h = 0; h < 65; h++) {
        const hx = rng() * 512, hy = rng() * 512;
        ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + 16, hy + 8); ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 4;
    return tex;
}



/** Sculpted Tapered Gnarled Tree Trunk with Seamless Flared 5-Buttress Roots & Natural Storybook Bend (ZERO bare cylinders!) */
function makeSculptedTrunkGeo(h = 3.4, rTop = 0.28, rBot = 0.56) {
    const geo = new THREE.CylinderGeometry(rTop, rBot, h, 10, 6);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
        const t = (y + h * 0.5) / h; // 0 ground .. 1 crown fork
        const ang = Math.atan2(z, x);
        // 5 organic flared buttress roots gripping the earth smoothly at t < 0.35!
        const rootMask = Math.pow(Math.max(0, 1.0 - t * 2.7), 1.85);
        const buttress = 1.0 + rootMask * (0.52 + 0.58 * Math.pow(Math.max(0, Math.cos(ang * 5.0 + 0.4)), 1.6));
        // Upper crown fork flare at t > 0.78
        const crownFlare = t > 0.78 ? 1.0 + (t - 0.78) * 1.15 : 1.0;
        // Gentle natural organic trunk sway + bark flutes
        const flute = 1.0 + 0.055 * Math.sin(ang * 5.0 + t * 2.2);
        const bendX = Math.sin(t * Math.PI * 0.9) * 0.22;
        const bendZ = Math.cos(t * Math.PI * 0.8) * 0.10 - 0.10;
        pos.setXYZ(i, x * buttress * crownFlare * flute + bendX, y, z * buttress * crownFlare * flute + bendZ);
    }
    geo.computeVertexNormals();
    return geo;
}

/** Sculpted Gently Curved Tapered Tree Limb/Branch */
function makeCurvedBranchGeo(len = 2.0, rBase = 0.22, rTip = 0.09) {
    const geo = new THREE.CylinderGeometry(rTip, rBase, len, 6, 4);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
        const t = (y + len * 0.5) / len;
        const arch = Math.sin(t * Math.PI) * 0.24;
        pos.setXYZ(i, x + arch, y, z);
    }
    geo.computeVertexNormals();
    return geo;
}

/** Finely Layered Pointed-Soft-Tip Comic Foliage Cloud Cluster (billowy scalloped silhouette with softly pointed leaf tufts!) */
function makeSculptedFoliageGeo(radius = 1.5, seed = 1) {
    const geo = new THREE.SphereGeometry(radius, 12, 8);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
        const r = Math.hypot(x, y, z) || 1;
        const nx = x / r, ny = y / r, nz = z / r;
        const theta = Math.atan2(nz, nx);
        const phi = Math.acos(Math.max(-1, Math.min(1, ny)));
        // Layered scalloped foliage lobes with soft pointed leaf-tuft crests (尖中带一点小弧度!)
        const w1 = Math.sin(theta * 5.0 + seed) * Math.sin(phi * 2.2);
        const w2 = Math.cos(theta * 7.0 - phi * 3.0 + seed * 1.7);
        const lobe = 1.0
            + 0.16 * (w1 > 0 ? Math.pow(w1, 1.25) : w1 * 0.7)
            + 0.08 * w2;
        // Tucked shady underside + fuller sunlit upper crown puff
        const vertShape = ny < -0.15 ? 0.74 : (ny > 0.35 ? 1.08 : 1.0);
        pos.setXYZ(i, x * lobe, y * lobe * vertShape, z * lobe);
    }
    geo.computeVertexNormals();
    return geo;
}

/** Pointed-With-Soft-Tip Star-Fringe Alpine Pine Bough Geometry (尖中带一点小弧度 — curved pointed pine needle boughs!) */
function makeFlutedPineGeo(rad = 1.85, height = 2.6) {
    const geo = new THREE.ConeGeometry(rad, height, 14, 4);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
        const r = Math.hypot(x, z);
        const hNorm = (y + height * 0.5) / height; // 0 bottom .. 1 tip
        if (r > 0.05) {
            const ang = Math.atan2(z, x);
            // Distinct 7-point curved pine-bough tips with soft rounded curve (NOT jagged spikes, NOT smooth cone!)
            const rawWave = Math.sin(ang * 7.0);
            const softPoint = rawWave > 0 ? Math.pow(rawWave, 1.35) : rawWave * 0.65;
            const flare = 1.0 + 0.22 * softPoint * (1.0 - hNorm * 0.55);
            const droop = hNorm < 0.30 ? -0.22 * (1.0 - hNorm * 3.3) * (0.65 + 0.55 * Math.max(0, softPoint)) : 0;
            pos.setXYZ(i, x * flare, y + droop, z * flare);
        } else if (y > 0) {
            // Softly rounded pine treetop finial (尖中带一点小弧度!)
            pos.setXYZ(i, 0, y * 0.94, 0);
        }
    }
    geo.computeVertexNormals();
    return geo;
}

/** Chiseled Multi-Facet Storybook Boulder Geometry (angular rock edges with softly beveled crests — NOT round balls!) */
function makeSmoothBoulderGeo(radius = 1.28) {
    const geo = new THREE.SphereGeometry(radius, 10, 7);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
        const nx = x / radius, ny = y / radius, nz = z / radius;
        // Chiseled angular ridge planes softened with smooth pow curve (尖中带一点小弧度!)
        const r1 = Math.abs(Math.sin(nx * 2.4 + nz * 1.6 + 0.7));
        const r2 = Math.abs(Math.cos(nz * 2.7 - ny * 1.9 - 0.5));
        const d = 0.90 + 0.20 * Math.pow(r1, 1.4) + 0.14 * Math.pow(r2, 1.5);
        const flatBot = ny < -0.45 ? (ny + 0.45) * 0.42 : 0;
        pos.setXYZ(i, x * d, y * d - flatBot * radius, z * d);
    }
    geo.computeVertexNormals();
    return geo;
}

/** Sleek Pointed-With-Soft-Tip Curved Leaf & Grass Blade Cluster Geometry (尖中带一点小弧度!) */
function makeFernBushGeo() {
    // 7 gracefully arching tapered pointed-tip blades (small soft rounded tip — NOT blunt paddles, NOT sharp triangles!)
    const positions = [], uvs = [], indices = [];
    let vOff = 0;
    const leaves = [
        { ang: 0.00, lean: 0.58, h: 1.92, w: 0.64 },
        { ang: 0.90, lean: 0.68, h: 1.68, w: 0.58 },
        { ang: 1.80, lean: 0.56, h: 1.88, w: 0.62 },
        { ang: 2.70, lean: 0.70, h: 1.62, w: 0.56 },
        { ang: 3.60, lean: 0.52, h: 1.98, w: 0.66 },
        { ang: 4.50, lean: 0.64, h: 1.74, w: 0.60 },
        { ang: 5.40, lean: 0.58, h: 1.82, w: 0.62 }
    ];
    // Taper smoothly to a sleek softly-curved pointed tip (wMul tapers down to 0.055 at apex!)
    const rings = [
        { t: 0.00, wMul: 0.42, arch: 0.00 },
        { t: 0.25, wMul: 0.94, arch: 0.18 },
        { t: 0.55, wMul: 0.80, arch: 0.48 },
        { t: 0.82, wMul: 0.36, arch: 0.84 },
        { t: 1.00, wMul: 0.055, arch: 1.12 }
    ];
    for (const lf of leaves) {
        const ca = Math.cos(lf.ang), sa = Math.sin(lf.ang);
        const rx = -sa, rz = ca;
        for (let r = 0; r < rings.length; r++) {
            const rg = rings[r];
            const y = rg.t * lf.h * (1.0 - rg.t * 0.18);
            const fwd = rg.arch * lf.h * lf.lean;
            const hw = lf.w * 0.5 * rg.wMul;
            const cup = (1.0 - rg.t * 0.7) * 0.09;
            const cols = [[-hw, -cup, 0], [0, cup * 1.4, 0.5], [hw, -cup, 1]];
            for (const [lx, lCup, u] of cols) {
                const wx = lx * rx + (fwd + lCup) * ca;
                const wz = lx * rz + (fwd + lCup) * sa;
                positions.push(wx, y, wz);
                uvs.push(u, rg.t);
            }
        }
        for (let r = 0; r < rings.length - 1; r++) {
            const a = vOff + r * 3;
            const b = a + 3;
            indices.push(a, a + 1, b, a + 1, b + 1, b);
            indices.push(a + 1, a + 2, b + 1, a + 2, b + 2, b + 1);
        }
        vOff += rings.length * 3;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
}

/** Sculpted 5-Petal Pointed-Soft-Tip Star Wildflower Geometry */
function makeStarFlowerGeo() {
    const sh = new THREE.Shape();
    const petals = 5;
    for (let i = 0; i < petals; i++) {
        const a0 = (i / petals) * Math.PI * 2;
        const aMid = ((i + 0.5) / petals) * Math.PI * 2;
        const a1 = ((i + 1) / petals) * Math.PI * 2;
        const rIn = 0.14, rOut = 0.44;
        if (i === 0) sh.moveTo(Math.cos(a0) * rIn, Math.sin(a0) * rIn);
        sh.quadraticCurveTo(Math.cos(aMid - 0.22) * rOut * 0.85, Math.sin(aMid - 0.22) * rOut * 0.85, Math.cos(aMid) * rOut, Math.sin(aMid) * rOut);
        sh.quadraticCurveTo(Math.cos(aMid + 0.22) * rOut * 0.85, Math.sin(aMid + 0.22) * rOut * 0.85, Math.cos(a1) * rIn, Math.sin(a1) * rIn);
    }
    sh.closePath();
    const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.08, bevelEnabled: false, curveSegments: 2 });
    geo.rotateX(-Math.PI / 2);
    geo.computeVertexNormals();
    return geo;
}

/** Pointed Hexagonal Crystal/Rock Spire with Small Soft Rounded Apex Tip (尖中带一点小弧度!) */
function makeCrystalSpireGeo(rad = 0.85, h = 2.6) {
    const pts = [
        new THREE.Vector2(0.0, -h * 0.5),
        new THREE.Vector2(rad * 0.96, -h * 0.5),
        new THREE.Vector2(rad * 1.04, -h * 0.12),
        new THREE.Vector2(rad * 0.88,  h * 0.18),
        new THREE.Vector2(rad * 0.44,  h * 0.38),
        new THREE.Vector2(rad * 0.16,  h * 0.475),
        new THREE.Vector2(rad * 0.06,  h * 0.497),
        new THREE.Vector2(0.0,         h * 0.50),
    ];
    const geo = new THREE.LatheGeometry(pts, 6);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
        const t = (y + h * 0.5) / h;
        pos.setXYZ(i, x + t * 0.16, y, z);
    }
    geo.computeVertexNormals();
    return geo;
}

/** Curved Flared-Eaves 8-Sided Pagoda Roof with Pointed-Soft-Tip Peak (replaces primitive cones!) */
function makePagodaRoofGeo(rBot = 0.82, h = 0.68) {
    const pts = [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(rBot, 0.0),
        new THREE.Vector2(rBot * 0.94, h * 0.12),
        new THREE.Vector2(rBot * 0.66, h * 0.34),
        new THREE.Vector2(rBot * 0.40, h * 0.62),
        new THREE.Vector2(rBot * 0.18, h * 0.88),
        new THREE.Vector2(rBot * 0.07, h * 0.98),
        new THREE.Vector2(0.0, h),
    ];
    const geo = new THREE.LatheGeometry(pts, 8);
    geo.computeVertexNormals();
    return geo;
}

/** Hand-painted weathered wooden-plank + carved sandstone curb + knots/nails/moss bridge deck texture */
function makeBridgeDeckTex() {
    const c = document.createElement('canvas');
    c.width = 1024; c.height = 512;
    const ctx = c.getContext('2d');
    const rng = mulberry32(3197);
    ctx.fillStyle = '#e0aa64';
    ctx.fillRect(0, 0, 1024, 512);
    const planks = 18;
    const pw = 1024 / planks;
    for (let i = 0; i < planks; i++) {
        const x = i * pw;
        ctx.fillStyle = ['#ecb874', '#d89e5a', '#e6b06c', '#d09652'][i % 4];
        ctx.fillRect(x + 2, 42, pw - 4, 428);
        // Sunlit worn foot-traffic center highlight + darker plank edges
        ctx.fillStyle = 'rgba(255, 236, 182, 0.28)';
        ctx.fillRect(x + 6, 118, pw * 0.45, 276);
        ctx.strokeStyle = 'rgba(66, 36, 16, 0.34)';
        ctx.lineWidth = 2.6;
        for (let g = 0; g < 4; g++) {
            const gx = x + 8 + g * (pw * 0.22);
            ctx.beginPath(); ctx.moveTo(gx, 50); ctx.quadraticCurveTo(gx + (g % 2 ? 7 : -7), 256, gx, 462); ctx.stroke();
        }
        // Wood grain knots & tiny plank-edge wear cracks!
        const ky = 120 + ((i * 83) % 270);
        ctx.strokeStyle = 'rgba(60, 32, 14, 0.46)';
        ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.ellipse(x + pw * 0.52, ky, 7, 13, 0.12, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(x + pw * 0.52, ky, 3, 6, 0.12, 0, Math.PI * 2); ctx.stroke();
        // Plank seam & twin hammered iron bolt studs per rail side!
        ctx.fillStyle = '#321b0f';
        ctx.fillRect(x, 40, 3.8, 432);
        for (const by of [66, 94, 418, 446]) {
            ctx.fillStyle = '#2a1f36';
            ctx.beginPath(); ctx.arc(x + pw * 0.5, by, 5.2, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#a8b8cc';
            ctx.beginPath(); ctx.arc(x + pw * 0.5 - 1.5, by - 1.5, 2.3, 0, Math.PI * 2); ctx.fill();
        }
    }
    // Weathered carved sandstone curbs with mossy crevices & iron edge plates!
    for (const cy of [0, 468]) {
        ctx.fillStyle = '#dfcfa4';
        ctx.fillRect(0, cy, 1024, 44);
        ctx.strokeStyle = '#2a1f36';
        ctx.lineWidth = 5;
        ctx.strokeRect(2, cy + 2, 1020, 40);
        for (let sx = 64; sx < 1024; sx += 64) {
            ctx.beginPath(); ctx.moveTo(sx, cy); ctx.lineTo(sx, cy + 44); ctx.stroke();
            if (sx % 128 === 0) {
                ctx.fillStyle = 'rgba(68, 178, 52, 0.58)';
                ctx.beginPath(); ctx.ellipse(sx, cy + (cy === 0 ? 38 : 6), 14, 7, 0.2, 0, Math.PI * 2); ctx.fill();
            }
        }
    }
    // Scattered colorful fallen petals & worn grit on the bridge planks!
    const petalCols = ['#ff85c0', '#ffe44a', '#7ce850', '#ff9848'];
    for (let i = 0; i < 28; i++) {
        ctx.fillStyle = petalCols[i % petalCols.length];
        ctx.beginPath(); ctx.ellipse(40 + rng() * 944, 58 + rng() * 396, 6, 3.5, rng() * 3, 0, Math.PI * 2); ctx.fill();
    }
    const aoTop = ctx.createLinearGradient(0, 40, 0, 122);
    aoTop.addColorStop(0, 'rgba(30,18,10,0.38)'); aoTop.addColorStop(1, 'rgba(30,18,10,0)');
    ctx.fillStyle = aoTop; ctx.fillRect(0, 40, 1024, 82);
    const aoBot = ctx.createLinearGradient(0, 470, 0, 388);
    aoBot.addColorStop(0, 'rgba(30,18,10,0.38)'); aoBot.addColorStop(1, 'rgba(30,18,10,0)');
    ctx.fillStyle = aoBot; ctx.fillRect(0, 388, 1024, 82);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
}

function buildBakedGroundTexture(modeId) {
    const cfg = getModeCfg(modeId);
    const lanes = cfg.lanes.length ? cfg.lanes : ['top', 'mid', 'bot'];
    const S = 2048;
    const c = document.createElement('canvas');
    c.width = c.height = S;
    const ctx = c.getContext('2d');
    const toPx = (v) => ((v + MOBA_HALF) / MOBA_SIZE) * S;
    const toLen = (v) => (v / MOBA_SIZE) * S;

    // 1. Bright, Sunny, Airy Natural Grass Greens + Warm Earth (vivid yet calm & comfortable — NEVER dark or flat pink!)
    ctx.fillStyle = '#6cc648'; ctx.fillRect(0, S / 2, S / 2, S / 2);       // Bright Sunlit Orchard Meadow (SW)
    ctx.fillStyle = '#60b85e'; ctx.fillRect(0, 0, S / 2, S / 2);           // Airy Highland Pine Meadow (NW)
    ctx.fillStyle = '#68c04e'; ctx.fillRect(S / 2, 0, S / 2, S / 2);       // Bright Spring Sakura Meadow (NE)
    ctx.fillStyle = '#78ba46'; ctx.fillRect(S / 2, S / 2, S / 2, S / 2);   // Warm Sunlit Meadow & Earth (SE)

    const rng = mulberry32(4207);
    const patches = {
        orchard: ['#58b23c', '#82d858', '#52a638', '#cab476'],
        snow:    ['#50a452', '#74cc6c', '#48964a', '#a2b682'],
        candy:   ['#56ae42', '#7ed45e', '#60b848', '#d2bc80'],
        lava:    ['#64a83c', '#8ecc56', '#caa66c', '#dcb87e']
    };
    for (let i = 0; i < 1650; i++) {
        const wx = (rng() - 0.5) * (MOBA_SIZE - 8);
        const wz = (rng() - 0.5) * (MOBA_SIZE - 8);
        const bm = getBiomeAt(wx, wz);
        if (bm === 'river') continue;
        const pal = patches[bm];
        ctx.fillStyle = pal[Math.floor(rng() * pal.length)];
        ctx.globalAlpha = 0.54;
        ctx.beginPath();
        ctx.ellipse(toPx(wx), toPx(wz), toLen(2.5 + rng() * 8.5), toLen(2.0 + rng() * 6.5), rng() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
    }
    // Delicate scattered fallen sakura petals on the NE spring meadow (subtle floral accent, NEVER a flat pink sheet!)
    for (let i = 0; i < 420; i++) {
        const wx = 4 + rng() * (MOBA_HALF - 10);
        const wz = -(4 + rng() * (MOBA_HALF - 10));
        if (getBiomeAt(wx, wz) === 'river') continue;
        ctx.fillStyle = i % 2 === 0 ? '#ffb6d4' : '#ffe4f0';
        ctx.globalAlpha = 0.72;
        ctx.beginPath();
        ctx.ellipse(toPx(wx), toPx(wz), toLen(0.42 + rng() * 0.35), toLen(0.24 + rng() * 0.2), rng() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Companion 1024px Surface Mask (R = cobblestone lane, G = dirt jungle trail, B = inked curb border!)
    const MS = 1024;
    const mc = document.createElement('canvas');
    mc.width = mc.height = MS;
    const mctx = mc.getContext('2d');
    mctx.fillStyle = '#000000';
    mctx.fillRect(0, 0, MS, MS);
    const toMPx = (v) => ((v + MOBA_HALF) / MOBA_SIZE) * MS;
    const toMLen = (v) => (v / MOBA_SIZE) * MS;

    // 2. Worn Dirt Jungle Footpaths (painted both into macro map & Green channel of mask for crisp 72px/u pebble dirt shader!)
    const drawDirtTrail = (pts, w = 5.8) => {
        ctx.save();
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.strokeStyle = 'rgba(42, 30, 18, 0.56)';
        ctx.lineWidth = toLen(w + 1.6);
        ctx.beginPath();
        pts.forEach(([x, z], i) => (i === 0 ? ctx.moveTo(toPx(x), toPx(z)) : ctx.lineTo(toPx(x), toPx(z))));
        ctx.stroke();
        ctx.strokeStyle = '#cfa972';
        ctx.lineWidth = toLen(w);
        ctx.beginPath();
        pts.forEach(([x, z], i) => (i === 0 ? ctx.moveTo(toPx(x), toPx(z)) : ctx.lineTo(toPx(x), toPx(z))));
        ctx.stroke();
        ctx.restore();

        // Write into Green channel (dirt trail) + Blue channel (inked border!)
        mctx.save();
        mctx.lineCap = 'round'; mctx.lineJoin = 'round';
        mctx.globalCompositeOperation = 'lighter';
        mctx.strokeStyle = '#00ff00';
        mctx.lineWidth = toMLen(w);
        mctx.beginPath();
        pts.forEach(([x, z], i) => (i === 0 ? mctx.moveTo(toMPx(x), toMPx(z)) : mctx.lineTo(toMPx(x), toMPx(z))));
        mctx.stroke();
        mctx.restore();
    };
    drawDirtTrail([[-74, 74], [-58, 92], [-28, 76], [14, 88], [32, 124]]);
    drawDirtTrail([[-74, 74], [-92, 58], [-76, 28], [-88, -12], [-124, -32]]);
    drawDirtTrail([[-76, 28], [-38, 38], [-28, 76]]);
    drawDirtTrail([[74, -74], [58, -92], [28, -76], [-14, -88], [-32, -124]]);
    drawDirtTrail([[74, -74], [92, -58], [76, -28], [88, 12], [124, 32]]);
    drawDirtTrail([[76, -28], [38, -38], [28, -76]]);

    // 3. Riverbed & Pebbled Sandy Shoreline (underneath the GPU Flowing Sunlit Water Shader!)
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#2e241c';
    ctx.lineWidth = toLen(26.5);
    ctx.beginPath(); ctx.moveTo(toPx(-114), toPx(-114)); ctx.lineTo(toPx(114), toPx(114)); ctx.stroke();
    ctx.strokeStyle = '#c8aa6e';
    ctx.lineWidth = toLen(23.8);
    ctx.beginPath(); ctx.moveTo(toPx(-114), toPx(-114)); ctx.lineTo(toPx(114), toPx(114)); ctx.stroke();
    ctx.strokeStyle = '#1896d0';
    ctx.lineWidth = toLen(18.5);
    ctx.beginPath(); ctx.moveTo(toPx(-112), toPx(-112)); ctx.lineTo(toPx(112), toPx(112)); ctx.stroke();
    ctx.restore();

    // 4. Three Cobblestone Lanes with Raised Curbs
    const drawLanePath = (wps, widthWorld, strokeCol, dash = null) => {
        ctx.save();
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.strokeStyle = strokeCol;
        ctx.lineWidth = toLen(widthWorld);
        if (dash) ctx.setLineDash(dash);
        ctx.beginPath();
        wps.forEach(([x, z], idx) => (idx === 0 ? ctx.moveTo(toPx(x), toPx(z)) : ctx.lineTo(toPx(x), toPx(z))));
        ctx.stroke();
        ctx.restore();
    };
    for (const ln of ['top', 'bot', 'mid']) {
        const active = lanes.includes(ln);
        const wps = LANE_WAYPOINTS[ln];
        drawLanePath(wps, active ? 18.2 : 12.6, 'rgba(18, 16, 22, 0.28)');
        drawLanePath(wps, active ? 15.8 : 11.2, '#16141a');
        drawLanePath(wps, active ? 14.2 : 10.0, active ? '#b49260' : '#9c8b70');
        drawLanePath(wps, active ? 12.4 : 8.4, active ? '#dfbf86' : '#c6b492');
        // Write crisp cobblestone lane footprint into Red channel of surface mask (75 px/unit comic flagstones!)
        // Write crisp cobblestone lane footprint (Red) + chiseled curb edge stones (Blue) into surface mask!
        mctx.save();
        mctx.lineCap = 'round'; mctx.lineJoin = 'round';
        mctx.globalCompositeOperation = 'lighter';
        mctx.strokeStyle = '#0000ff';
        mctx.lineWidth = toMLen(active ? 15.2 : 10.6);
        mctx.beginPath();
        wps.forEach(([x, z], idx) => (idx === 0 ? mctx.moveTo(toMPx(x), toMPx(z)) : mctx.lineTo(toMPx(x), toMPx(z))));
        mctx.stroke();
        mctx.strokeStyle = '#ff0000';
        mctx.lineWidth = toMLen(active ? 12.6 : 8.6);
        mctx.beginPath();
        wps.forEach(([x, z], idx) => (idx === 0 ? mctx.moveTo(toMPx(x), toMPx(z)) : mctx.lineTo(toMPx(x), toMPx(z))));
        mctx.stroke();
        mctx.restore();
    }

    // 5. Stealth Bush Soft Under-Pad (NO harsh blurry ring — real crisp 3D leafy ferns sit on top!)
    for (const b of BUSHES) {
        const g = ctx.createRadialGradient(toPx(b.x), toPx(b.z), toLen(b.r * 0.2), toPx(b.x), toPx(b.z), toLen(b.r * 1.1));
        g.addColorStop(0, 'rgba(18, 66, 22, 0.65)');
        g.addColorStop(1, 'rgba(18, 66, 22, 0.0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(toPx(b.x), toPx(b.z), toLen(b.r * 1.1), 0, Math.PI * 2); ctx.fill();
    }

    // 6. Grand Team Bases & Healing Fountains (Warm Sunlit Golden-Sandstone Plazas w/ Team Ceremony Rings!)
    for (const team of [0, 1]) {
        const base = TEAM_BASES[team];
        const col = team === 0 ? '#1c96ff' : '#f23c56';
        const warmPlaza = team === 0 ? '#f6e4bc' : '#f8dfc4';
        ctx.save();
        ctx.fillStyle = warmPlaza; ctx.strokeStyle = '#1e132b'; ctx.lineWidth = 10;
        ctx.beginPath(); ctx.arc(toPx(base.crystal.x), toPx(base.crystal.z), toLen(26.5), 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = col; ctx.lineWidth = 9;
        ctx.beginPath(); ctx.arc(toPx(base.crystal.x), toPx(base.crystal.z), toLen(20.5), 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = col; ctx.strokeStyle = '#1e132b'; ctx.lineWidth = 8;
        ctx.beginPath(); ctx.arc(toPx(base.fountain.x), toPx(base.fountain.z), toLen(base.fountain.r), 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fff9e8'; ctx.globalAlpha = 0.85;
        ctx.beginPath(); ctx.arc(toPx(base.fountain.x), toPx(base.fountain.z), toLen(base.fountain.r * 0.56), 0, Math.PI * 2); ctx.fill();
        ctx.restore();

        // Warm sunlit cobblestone flagstones across entire Base Plaza (zero cool pale gray!)
        mctx.save();
        mctx.fillStyle = 'rgba(255, 0, 0, 0.88)';
        mctx.beginPath();
        mctx.arc(toMPx(base.crystal.x), toMPx(base.crystal.z), toMLen(26.2), 0, Math.PI * 2);
        mctx.fill();
        mctx.restore();
    }

    ctx.strokeStyle = '#1e132b';
    ctx.lineWidth = 14;
    ctx.strokeRect(toLen(5), toLen(5), S - toLen(10), S - toLen(10));

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    const maskTex = new THREE.CanvasTexture(mc);
    maskTex.minFilter = THREE.LinearFilter;
    maskTex.magFilter = THREE.LinearFilter;
    return { tex, maskTex, canvas: c };
}

let _envGrad = null;
function envGradMap() {
    if (_envGrad) return _envGrad;
    // Bright airy sunny 2-tone comic cel ramp: luminous sunlit side vs lifted sky-tinted shadow side!
    const data = new Uint8Array([164, 255]);
    _envGrad = new THREE.DataTexture(data, 2, 1, THREE.RedFormat);
    _envGrad.minFilter = THREE.NearestFilter;
    _envGrad.magFilter = THREE.NearestFilter;
    _envGrad.needsUpdate = true;
    return _envGrad;
}

const COMIC_SUN_ENV_VERT = `
    #include <beginnormal_vertex>
    #ifdef USE_INSTANCING
        vEnvWorldN = normalize( mat3( modelMatrix ) * ( mat3( instanceMatrix ) * objectNormal ) );
    #else
        vEnvWorldN = normalize( mat3( modelMatrix ) * objectNormal );
    #endif
`;

const COMIC_HALFTONE_FRAG = `
    vec3 eN = normalize( vEnvWorldN );
    float eNL = dot( eN, normalize( vec3( 0.52, 0.74, 0.42 ) ) );
    // 1. Bright warm golden sunlight top-highlight kiss on sunlit side (airy & sunny!)
    float eSunHi = smoothstep( 0.54, 0.66, eNL );
    gl_FragColor.rgb += vec3( 0.14, 0.11, 0.03 ) * eSunHi;
    // 2. Light, airy sky-blue/periwinkle shadow halftone & subtle hatching strictly INSIDE shadow side!
    float eShad = 1.0 - smoothstep( 0.04, 0.16, eNL );
    float eDeep = 1.0 - smoothstep( -0.24, -0.06, eNL );
    vec2 ehUV = mat2( 0.7071, -0.7071, 0.7071, 0.7071 ) * ( gl_FragCoord.xy * 0.22 );
    float ehDot = 1.0 - smoothstep( 0.17, 0.24, length( fract( ehUV ) - 0.5 ) );
    float eHatch = 1.0 - smoothstep( 0.0, 0.14, abs( fract( ( gl_FragCoord.x + gl_FragCoord.y ) * 0.14 ) - 0.5 ) );
    float eInk = clamp( eShad * ( 0.09 + ehDot * 0.18 ) + eDeep * eHatch * 0.24, 0.0, 0.36 );
    gl_FragColor.rgb *= mix( vec3( 1.0 ), vec3( 0.72, 0.79, 0.95 ), eInk );
    #include <dithering_fragment>
`;

/** Shared GPU vertex wind sway + world-space sunlit comic halftone shader (single cached WebGL program!) */
function applyWindSway(mat, windUniform, amp = 0.28, speed = 2.4, withHalftone = false) {
    mat.customProgramCacheKey = () => (withHalftone ? 'comic_wind_sun_v2' : 'crayon_wind_v2');
    mat.onBeforeCompile = (shader) => {
        shader.uniforms.uWindTime = windUniform;
        shader.uniforms.uWindAmp = { value: amp };
        shader.uniforms.uWindSpeed = { value: speed };
        shader.vertexShader = (withHalftone ? 'varying vec3 vEnvWorldN;\n' : '')
            + `uniform float uWindTime;\nuniform float uWindAmp;\nuniform float uWindSpeed;\n` + shader.vertexShader;
        if (withHalftone) {
            shader.vertexShader = shader.vertexShader.replace('#include <beginnormal_vertex>', COMIC_SUN_ENV_VERT);
        }
        shader.vertexShader = shader.vertexShader.replace(
            '#include <begin_vertex>',
            `#include <begin_vertex>
            #ifdef USE_INSTANCING
                float wPhase = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.29;
                float wMask = smoothstep(-0.35, 1.35, position.y + 0.4);
                float wGust = sin(uWindTime * uWindSpeed + wPhase) + 0.45 * sin(uWindTime * uWindSpeed * 1.9 + wPhase * 1.7);
                transformed.x += wGust * uWindAmp * wMask;
                transformed.z += cos(uWindTime * uWindSpeed * 0.85 + wPhase) * uWindAmp * 0.65 * wMask;
            #endif`
        );
        if (withHalftone) {
            shader.fragmentShader = 'varying vec3 vEnvWorldN;\n' + shader.fragmentShader;
            shader.fragmentShader = shader.fragmentShader.replace('#include <dithering_fragment>', COMIC_HALFTONE_FRAG);
        }
    };
    return mat;
}

/** Top-pinned cloth flutter shader for instanced heraldic base banners (top stays locked to crossbar, tail billows!) */
function applyBannerWave(mat, windUniform, amp = 0.22, speed = 3.2) {
    mat.customProgramCacheKey = () => 'comic_banner_wave_v1';
    mat.onBeforeCompile = (shader) => {
        shader.uniforms.uWindTime = windUniform;
        shader.uniforms.uWindAmp = { value: amp };
        shader.uniforms.uWindSpeed = { value: speed };
        shader.vertexShader = `uniform float uWindTime;\nuniform float uWindAmp;\nuniform float uWindSpeed;\n` + shader.vertexShader;
        shader.vertexShader = shader.vertexShader.replace(
            '#include <begin_vertex>',
            `#include <begin_vertex>
            #ifdef USE_INSTANCING
                float bPhase = instanceMatrix[3].x * 0.31 + instanceMatrix[3].z * 0.27;
                float bHang = clamp((1.15 - position.y) / 2.35, 0.0, 1.0);
                float bWave = sin(uWindTime * uWindSpeed + bPhase - bHang * 4.2) + 0.35 * sin(uWindTime * uWindSpeed * 1.8 + bPhase);
                transformed.z += bWave * uWindAmp * bHang * bHang;
                transformed.x += cos(uWindTime * uWindSpeed * 0.9 + bPhase) * uWindAmp * 0.28 * bHang;
            #endif`
        );
    };
    return mat;
}

/** Custom GPU Flowing Sunlit River Shader: dual-layer scrolling ripples, shore-depth fade, bank foam & dancing sun glints! */
function makeFlowingWaterMaterial(timeUniform) {
    return new THREE.ShaderMaterial({
        uniforms: {
            uTime: timeUniform,
            uDeepCol:  { value: new THREE.Color('#24a8f2') },
            uMidCol:   { value: new THREE.Color('#4edaff') },
            uShoreCol: { value: new THREE.Color('#b2f8ff') },
            uFoamCol:  { value: new THREE.Color('#ffffff') },
            uSunCol:   { value: new THREE.Color('#fff99c') }
        },
        vertexShader: `
            varying vec2 vUv;
            void main() {
                vUv = uv;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
        `,
        fragmentShader: `
            uniform float uTime;
            uniform vec3 uDeepCol;
            uniform vec3 uMidCol;
            uniform vec3 uShoreCol;
            uniform vec3 uFoamCol;
            uniform vec3 uSunCol;
            varying vec2 vUv;

            float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
            float noise(vec2 p) {
                vec2 i = floor(p), f = fract(p);
                f = f * f * (3.0 - 2.0 * f);
                return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
            }
            void main() {
                float edgeDist = min(vUv.x, 1.0 - vUv.x) * 2.0;
                vec2 flow1 = vec2(vUv.x * 5.0, vUv.y * 42.0 + uTime * 1.45);
                vec2 flow2 = vec2(vUv.x * 8.5 + 1.7, vUv.y * 64.0 + uTime * 2.35);
                float n1 = noise(flow1);
                float n2 = noise(flow2 + vec2(n1 * 0.9, 0.0));
                float ripple = sin(vUv.y * 120.0 + uTime * 4.2 + n1 * 6.0) * 0.5 + 0.5;

                vec3 col = mix(uShoreCol, uMidCol, smoothstep(0.06, 0.36, edgeDist));
                col = mix(col, uDeepCol, smoothstep(0.32, 0.82, edgeDist));
                float ribbon = smoothstep(0.60, 0.84, n1 * 0.55 + n2 * 0.45);
                col = mix(col, uShoreCol, ribbon * 0.52);

                float bankWave = 0.075 + 0.028 * sin(vUv.y * 95.0 + uTime * 3.6 + n1 * 4.0);
                float bankFoam = (1.0 - smoothstep(bankWave * 0.55, bankWave * 1.45, edgeDist)) * smoothstep(0.01, 0.05, edgeDist);
                float midFoam = smoothstep(0.76, 0.91, n2 * 0.65 + ripple * 0.35) * smoothstep(0.15, 0.4, edgeDist);
                float nearBridge = exp(-pow((vUv.y - 0.50) * 28.0, 2.0));
                float pillarFoam = nearBridge * smoothstep(0.45, 0.78, sin((vUv.y - 0.5) * 140.0 + uTime * 5.5 + n1 * 4.0) * 0.5 + 0.5);

                float foam = clamp(bankFoam * 0.92 + midFoam * 0.68 + pillarFoam * 0.65, 0.0, 1.0);
                // Hard comic cel-stepped foam edge with thin black ink contour!
                float foamBand = step(0.46, foam);
                float foamInk = step(0.36, foam) * (1.0 - foamBand);
                col = mix(col, vec3(0.05, 0.045, 0.06), foamInk * 0.72);
                col = mix(col, uFoamCol, foamBand);

                float glint = smoothstep(0.86, 0.96, noise(vec2(vUv.x * 22.0, vUv.y * 165.0 + uTime * 3.1)));
                float glint2 = smoothstep(0.88, 0.97, noise(vec2(vUv.x * 30.0 + 7.1, vUv.y * 210.0 - uTime * 2.2)));
                col = mix(col, uSunCol, clamp((glint + glint2) * 0.95, 0.0, 1.0));

                float alpha = smoothstep(0.0, 0.08, edgeDist) * mix(0.68, 0.94, smoothstep(0.08, 0.45, edgeDist));
                gl_FragColor = vec4(col, alpha);
            }
        `,
        transparent: true,
        depthWrite: false
    });
}

function makeInstancedPair(geo, color, count, outlineScale = 1.12, opts = {}) {
    const mat = new THREE.MeshToonMaterial({
        color,
        map: opts.map || null,
        gradientMap: envGradMap(),
        side: opts.doubleSide ? THREE.DoubleSide : THREE.FrontSide
    });
    const olMat = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
    if (opts.wind) {
        applyWindSway(mat, opts.wind.uTime, opts.wind.amp, opts.wind.speed, true);
        applyWindSway(olMat, opts.wind.uTime, opts.wind.amp, opts.wind.speed, false);
    } else {
        mat.customProgramCacheKey = () => 'comic_env_sun_v2';
        mat.onBeforeCompile = (shader) => {
            shader.vertexShader = 'varying vec3 vEnvWorldN;\n' + shader.vertexShader;
            shader.vertexShader = shader.vertexShader.replace('#include <beginnormal_vertex>', COMIC_SUN_ENV_VERT);
            shader.fragmentShader = 'varying vec3 vEnvWorldN;\n' + shader.fragmentShader;
            shader.fragmentShader = shader.fragmentShader.replace('#include <dithering_fragment>', COMIC_HALFTONE_FRAG);
        };
    }
    const main = new THREE.InstancedMesh(geo, mat, count);
    main.castShadow = opts.castShadow !== false;
    main.receiveShadow = opts.receiveShadow !== false;
    const ol = opts.noOutline ? null : new THREE.InstancedMesh(geo, olMat, count);
    if (ol) { ol.castShadow = false; ol.receiveShadow = false; }
    return { main, ol, outlineScale };
}

export function createMobaMap(scene, renderer, modeId = 'moba5v5') {
    const cfg = getModeCfg(modeId);
    const camps = getJungleCampsForMode(modeId);
    const root = new THREE.Group();
    root.name = 'moba_map_root';
    scene.add(root);

    const uTime = { value: 0 };

    // Bright Airy Sunlit Sky (fresh sunny morning cartoon sky!)
    scene.background = new THREE.Color('#86daff');
    scene.fog = new THREE.Fog('#b0e8ff', 290, 680);

    // BRIGHT WARM GOLDEN SUN KEY LIGHT + AIRY SKY/MEADOW BOUNCE FILL + LIGHTER CRISP 2048x2048 CAST SHADOWS!
    const hemi = new THREE.HemisphereLight(0xa4e2ff, 0x7ac062, 0.92);
    root.add(hemi);
    const dir = new THREE.DirectionalLight(0xfff5cc, 2.48);
    dir.position.set(34, 48, 26);
    dir.castShadow = true;
    dir.shadow.mapSize.set(1024, 1024);
    dir.shadow.camera.near = 6;
    dir.shadow.camera.far = 130;
    const sd = 38;
    dir.shadow.camera.left = -sd; dir.shadow.camera.right = sd;
    dir.shadow.camera.top = sd; dir.shadow.camera.bottom = -sd;
    dir.shadow.bias = -0.0006;
    root.add(dir);
    root.add(dir.target);

    // Gentle airy cool-blue sky back-rim to keep shadow sides luminous & sky-tinted (never heavy dark gray!)
    const rim = new THREE.DirectionalLight(0xa6e8ff, 0.28);
    rim.position.set(-28, 24, -32);
    root.add(rim);

    // 1. Chunked 10x10 Terrain Grid + RAZOR-SHARP Tri-Surface Comic Terrain Shader (75 px/u Inked Cobblestones + Inked Dirt Paths + Inked Grass!)
    const { tex: groundTex, maskTex: roadMaskTex, canvas: mapCanvas } = buildBakedGroundTexture(modeId);
    const detailTex = makeGroundDetailTex();
    const roadCobbleTex = makeRoadCobbleTex();
    const dirtPathTex = makeDirtPathTex();
    const chunkMat = new THREE.MeshLambertMaterial({ map: groundTex });
    chunkMat.customProgramCacheKey = () => 'comic_ground_tri_v1';
    chunkMat.onBeforeCompile = (shader) => {
        shader.uniforms.uDetailMap = { value: detailTex };
        shader.uniforms.uRoadMap = { value: roadCobbleTex };
        shader.uniforms.uDirtMap = { value: dirtPathTex };
        shader.uniforms.uRoadMask = { value: roadMaskTex };
        shader.fragmentShader = `
            uniform sampler2D uDetailMap;
            uniform sampler2D uRoadMap;
            uniform sampler2D uDirtMap;
            uniform sampler2D uRoadMask;
        ` + shader.fragmentShader;
        shader.fragmentShader = shader.fragmentShader.replace(
            '#include <map_fragment>',
            `#include <map_fragment>
            vec3 rMask = texture2D(uRoadMask, vMapUv).rgb;
            float isRoad = smoothstep(0.28, 0.72, rMask.r);
            float isCurb = smoothstep(0.32, 0.72, rMask.b) * (1.0 - isRoad);
            float isDirt = smoothstep(0.25, 0.72, rMask.g) * (1.0 - isRoad) * (1.0 - isCurb);
            float isGrass = clamp(1.0 - isRoad - isCurb - isDirt, 0.0, 1.0);
            vec3 gDet = texture2D(uDetailMap, vMapUv * 40.0).rgb;
            vec3 rCob = texture2D(uRoadMap, vMapUv * 22.0).rgb;
            vec3 dTrl = texture2D(uDirtMap, vMapUv * 36.0).rgb;

            // Low-frequency world-space weathering + warm/cool stone drift so lane brick roads NEVER read as a repeated tile!
            float macroW1 = sin(vMapUv.x * 37.0 + sin(vMapUv.y * 23.0) * 1.4) * cos(vMapUv.y * 31.0 - vMapUv.x * 19.0);
            float macroW2 = sin((vMapUv.x + vMapUv.y) * 53.0) * cos((vMapUv.x - vMapUv.y) * 41.0);
            float macroW3 = sin(vMapUv.x * 89.0 - vMapUv.y * 71.0) * cos(vMapUv.y * 67.0 + vMapUv.x * 43.0);
            vec3 roadToneShift = mix(vec3(0.92, 0.89, 0.83), vec3(1.06, 1.04, 0.96), clamp(macroW1 * 0.5 + 0.5, 0.0, 1.0));
            roadToneShift *= mix(vec3(0.96, 0.95, 0.93), vec3(1.04, 1.02, 0.99), clamp(macroW3 * 0.5 + 0.5, 0.0, 1.0));
            // Subtle sunlit moss patches creeping near outer lane edges & worn mortar pockets (keeps Art 8 sunny brightness!)
            float roadEdgeProx = smoothstep(0.94, 0.34, rMask.r) * isRoad;
            float mossPatch = smoothstep(0.26, 0.76, macroW2 * 0.5 + 0.5 + roadEdgeProx * 0.42) * roadEdgeProx * 0.38;
            vec3 weatheredCob = mix(rCob * roadToneShift, vec3(0.42, 0.72, 0.28), mossPatch);

            // Crisp Chiseled Comic Edge Curbstones bordering every lane (1.4u wide, individual stone blocks, joints & ink borders!)
            float curbCoord = (vMapUv.x + vMapUv.y) * 86.0 + sin((vMapUv.x - vMapUv.y) * 54.0) * 0.12;
            float curbSeg = fract(curbCoord);
            float curbId = floor(curbCoord);
            float curbJoint = 1.0 - smoothstep(0.0, 0.085, min(curbSeg, 1.0 - curbSeg));
            float curbShade = 0.91 + 0.12 * sin(curbId * 12.73 + sin(curbId * 3.1) * 2.0);
            vec3 curbStoneCol = vec3(0.97, 0.91, 0.75) * curbShade;
            float curbMoss = smoothstep(0.55, 0.88, sin(curbId * 5.7) * 0.5 + 0.5) * 0.24;
            curbStoneCol = mix(curbStoneCol, vec3(0.44, 0.74, 0.30), curbMoss * curbJoint);
            curbStoneCol = mix(curbStoneCol, vec3(0.11, 0.09, 0.14), curbJoint * 0.82);
            // Crisp comic ink outline on outer & inner curb borders
            float curbOuterInk = smoothstep(0.18, 0.32, rMask.b) * (1.0 - smoothstep(0.32, 0.44, rMask.b));
            float curbInnerInk = smoothstep(0.16, 0.30, rMask.r) * (1.0 - smoothstep(0.30, 0.44, rMask.r));

            vec3 grassCol = diffuseColor.rgb * mix(vec3(1.0), gDet * 1.15, 0.72);
            vec3 dirtCol = mix(diffuseColor.rgb, dTrl, 0.86);
            vec3 roadCol = mix(diffuseColor.rgb, weatheredCob, 0.93);

            // Crisp light comic edge-hatching band along lane & dirt-path borders (no dark muddy borders!)
            float edgeBand = (isDirt * (1.0 - isDirt)) * 4.0;
            float edgeHatch = 1.0 - smoothstep(0.0, 0.22, abs(fract((gl_FragCoord.x + gl_FragCoord.y) * 0.16) - 0.5));
            diffuseColor.rgb = grassCol * isGrass + dirtCol * isDirt + curbStoneCol * isCurb + roadCol * isRoad;
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.11, 0.09, 0.14), clamp((curbOuterInk + curbInnerInk) * 0.78, 0.0, 0.82));
            diffuseColor.rgb *= mix(vec3(1.0), vec3(0.66, 0.68, 0.80), clamp(edgeBand * edgeHatch * 0.34, 0.0, 0.34));`
        );
    };

    const chunks = 10;
    const chunkSize = MOBA_SIZE / chunks;
    for (let cx = 0; cx < chunks; cx++) {
        for (let cz = 0; cz < chunks; cz++) {
            const geo = new THREE.PlaneGeometry(chunkSize, chunkSize, 1, 1);
            const uv = geo.attributes.uv;
            const u0 = cx / chunks, u1 = (cx + 1) / chunks;
            const vTop = 1 - cz / chunks;
            const vBot = 1 - (cz + 1) / chunks;
            uv.setXY(0, u0, vTop);
            uv.setXY(1, u1, vTop);
            uv.setXY(2, u0, vBot);
            uv.setXY(3, u1, vBot);
            const m = new THREE.Mesh(geo, chunkMat);
            m.rotation.x = -Math.PI / 2;
            m.position.set(-MOBA_HALF + (cx + 0.5) * chunkSize, 0, -MOBA_HALF + (cz + 0.5) * chunkSize);
            m.receiveShadow = true;
            root.add(m);
        }
    }

    // 1b. CRISP 512px Dedicated Stone Clearing & Tribal Rune Pad Meshes at EVERY Jungle Camp & River Pit (ZERO blurry outlines!)
    const campStyles = {
        red:    { fill: '#e8b690', ring: '#d8563a', accent: '#f4d668' },
        blue:   { fill: '#9ad0f0', ring: '#3890dc', accent: '#daf4ff' },
        wolf:   { fill: '#bfb0e2', ring: '#7858c8', accent: '#f4eeff' },
        golem:  { fill: '#b6d09c', ring: '#529c46', accent: '#f4d668' },
        raptor: { fill: '#ecc892', ring: '#dc7834', accent: '#f8dc6e' },
        crab:   { fill: '#eedca0', ring: '#d69038', accent: '#fff4d0' },
        epic:   { fill: '#70cce8', ring: '#f0ca50', accent: '#ffffff' }
    };
    const campTexCache = {};
    const campPlaneGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    for (const cp of camps) {
        const key = cp.kind;
        if (!campTexCache[key]) campTexCache[key] = makeCampClearingTex(campStyles[key] || campStyles.wolf);
        const rad = cp.kind === 'epic' ? 14.2 : (cp.id === 'river_crab' ? 9.6 : ((cp.kind === 'red' || cp.kind === 'blue' || cp.kind === 'golem') ? 8.2 : 6.8));
        const pad = new THREE.Mesh(
            campPlaneGeo,
            new THREE.MeshLambertMaterial({ map: campTexCache[key], transparent: true, depthWrite: false })
        );
        pad.scale.set(rad * 2.1, 1, rad * 2.1);
        pad.position.set(cp.x, cp.kind === 'epic' || cp.id === 'river_crab' ? 0.065 : 0.024, cp.z);
        pad.receiveShadow = true;
        root.add(pad);
    }

    // 2. Custom GPU Flowing Sunlit River Water Plane
    const waterMat = makeFlowingWaterMaterial(uTime);
    const riverPlane = new THREE.Mesh(new THREE.PlaneGeometry(20.0, 312, 1, 1), waterMat);
    riverPlane.rotation.x = -Math.PI / 2;
    riverPlane.rotation.z = Math.PI / 4;
    riverPlane.position.y = 0.05;
    root.add(riverPlane);

    // 3. Detailed Timber-Plank & Stone-Curb Mid-Lane River Bridge with Posts, Lanterns & Under-Shadow!
    const bridgeTex = makeBridgeDeckTex();
    const bridgeGrp = new THREE.Group();
    bridgeGrp.rotation.y = Math.PI / 4;
    const underShad = new THREE.Mesh(
        new THREE.PlaneGeometry(30.5, 18.2),
        new THREE.MeshBasicMaterial({ color: 0x164468, transparent: true, opacity: 0.24, depthWrite: false })
    );
    underShad.rotation.x = -Math.PI / 2;
    underShad.position.y = 0.06;
    bridgeGrp.add(underShad);

    const deck = new THREE.Mesh(
        new THREE.BoxGeometry(28.0, 0.28, 15.8),
        new THREE.MeshLambertMaterial({ map: bridgeTex })
    );
    deck.position.y = 0.04;
    deck.receiveShadow = true;
    bridgeGrp.add(deck);

    const railWoodMat = new THREE.MeshToonMaterial({ color: 0x8f582c, gradientMap: envGradMap() });
    const trussSteelMat = new THREE.MeshToonMaterial({ color: 0x4c5862, gradientMap: envGradMap() });
    const ropeMat = new THREE.MeshToonMaterial({ color: 0xdfba6c, gradientMap: envGradMap() });
    const roofCapMat = new THREE.MeshToonMaterial({ color: 0xc84034, gradientMap: envGradMap() });
    const postCapMat = new THREE.MeshToonMaterial({ color: 0xf4c430, emissive: 0xd48e12, emissiveIntensity: 0.35, gradientMap: envGradMap() });
    const inkMat = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
    const addBridgePart = (geo, mat, pos, rot = [0, 0, 0], creases = true) => {
        const m = new THREE.Mesh(geo, mat); m.position.set(...pos); m.rotation.set(...rot); m.castShadow = true; bridgeGrp.add(m);
        const o = new THREE.Mesh(geo, inkMat); o.position.set(...pos); o.rotation.set(...rot); o.scale.setScalar(1.09); bridgeGrp.add(o);
        if (creases) addInkEdges(m, 26);
    };
    const stonePedMat = new THREE.MeshToonMaterial({ color: 0xe2d8c0, gradientMap: envGradMap() });
    const postGeo = new THREE.BoxGeometry(0.88, 1.44, 0.88);
    const postBaseGeo = new THREE.CylinderGeometry(0.62, 0.74, 0.34, 8);
    const postCapPyrGeo = makePagodaRoofGeo(0.64, 0.30);
    const braceGeo = new THREE.BoxGeometry(3.2, 0.18, 0.22);
    const ropeGeo = new THREE.TorusGeometry(0.54, 0.08, 7, 16);
    const lanternGeo = new THREE.SphereGeometry(0.36, 10, 8);
    lanternGeo.scale(1.0, 1.18, 1.0);
    const lanternRingGeo = new THREE.TorusGeometry(0.30, 0.055, 6, 12);
    // Gracefully curved flared-eaves pagoda roof with small soft rounded finial tip (尖中带一点小弧度!)
    const pagodaGeo = makePagodaRoofGeo(0.88, 0.68);
    const finialGeo = new THREE.SphereGeometry(0.12, 10, 8);
    // Instanced bridge parts + instanced roadside lantern posts + instanced fountain pylons + base plaza props!
    const addInstBatch = (parent, geo, mat, mats, olScale = 1.09, castSh = true, colors = null) => {
        if (!mats.length) return null;
        const m = new THREE.InstancedMesh(geo, mat, mats.length);
        m.castShadow = castSh; m.receiveShadow = true;
        mats.forEach((mx, i) => {
            m.setMatrixAt(i, mx);
            if (colors && colors[i]) m.setColorAt(i, colors[i]);
        });
        m.instanceMatrix.needsUpdate = true;
        if (colors && m.instanceColor) m.instanceColor.needsUpdate = true;
        parent.add(m);
        if (olScale > 1) {
            const o = new THREE.InstancedMesh(geo, inkMat, mats.length);
            o.castShadow = false; o.receiveShadow = false;
            const sMat = new THREE.Matrix4().makeScale(olScale, olScale, olScale);
            const tmp = new THREE.Matrix4();
            mats.forEach((mx, i) => { tmp.copy(mx).multiply(sMat); o.setMatrixAt(i, tmp); });
            o.instanceMatrix.needsUpdate = true;
            parent.add(o);
        }
        return m;
    };
    const mkM4 = (pos, rot = [0, 0, 0]) => {
        const o = new THREE.Object3D();
        o.position.set(...pos); o.rotation.set(...rot); o.updateMatrix();
        return o.matrix.clone();
    };
    const bPedM = [], bPostM = [], bRopeM = [], bBraceM = [], bLanRingM = [], bLanM = [], bPagM = [], bFinM = [], bMidCapM = [];
    for (const sz of [-7.5, 7.5]) {
        addBridgePart(new THREE.BoxGeometry(28.0, 0.36, 0.62), railWoodMat, [0, 0.96, sz]);
        addBridgePart(new THREE.BoxGeometry(28.0, 0.26, 0.48), trussSteelMat, [0, 0.38, sz]);
        for (const bx of [-9.9, -3.3, 3.3, 9.9]) {
            bBraceM.push(mkM4([bx, 0.66, sz], [0, 0, 0.22]), mkM4([bx, 0.66, sz], [0, 0, -0.22]));
        }
        for (const px of [-13.2, -6.6, 0, 6.6, 13.2]) {
            bPedM.push(mkM4([px, 0.18, sz]));
            bPostM.push(mkM4([px, 0.82, sz]));
            bRopeM.push(mkM4([px, 0.96, sz], [Math.PI / 2, 0, 0]));
            if (Math.abs(px) > 10) {
                bLanRingM.push(mkM4([px, 1.56, sz], [Math.PI / 2, 0, 0]), mkM4([px, 2.20, sz], [Math.PI / 2, 0, 0]));
                bLanM.push(mkM4([px, 1.88, sz]));
                bPagM.push(mkM4([px, 2.22, sz]));
                bFinM.push(mkM4([px, 2.92, sz]));
            } else {
                bMidCapM.push(mkM4([px, 1.52, sz]));
                bFinM.push(mkM4([px, 1.84, sz]));
            }
        }
    }
    addInstBatch(bridgeGrp, postBaseGeo, stonePedMat, bPedM, 1.09, false);
    addInstBatch(bridgeGrp, postGeo, railWoodMat, bPostM, 1.09, true);
    addInstBatch(bridgeGrp, braceGeo, trussSteelMat, bBraceM, 1.09, false);
    addInstBatch(bridgeGrp, ropeGeo, ropeMat, bRopeM, 1.09, false);
    addInstBatch(bridgeGrp, lanternRingGeo, trussSteelMat, bLanRingM, 1.09, false);
    addInstBatch(bridgeGrp, lanternGeo, postCapMat, bLanM, 1.09, false);
    addInstBatch(bridgeGrp, pagodaGeo, roofCapMat, bPagM, 1.09, true);
    addInstBatch(bridgeGrp, postCapPyrGeo, trussSteelMat, bMidCapM, 1.09, false);
    addInstBatch(bridgeGrp, finialGeo, postCapMat, bFinM, 1.12, false);
    root.add(bridgeGrp);

    // 4. Ornate Comic Team Healing Fountains (Inked Arcane Rune Ring + 6 Pointed-Soft-Tip Crystal Pylons!)
    const makeFountainRuneTex = (hexMain, hexSoft) => {
        const c = document.createElement('canvas');
        c.width = c.height = 512;
        const ctx = c.getContext('2d');
        ctx.strokeStyle = hexMain;
        ctx.lineWidth = 22;
        ctx.beginPath(); ctx.arc(256, 256, 224, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = '#141218';
        ctx.lineWidth = 7;
        ctx.beginPath(); ctx.arc(256, 256, 236, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(256, 256, 212, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = hexSoft;
        ctx.lineWidth = 10;
        ctx.setLineDash([28, 18]);
        ctx.beginPath(); ctx.arc(256, 256, 178, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        // 8 crisp diamond rune notches around the inner fountain ring
        for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2;
            ctx.save();
            ctx.translate(256 + Math.cos(a) * 196, 256 + Math.sin(a) * 196);
            ctx.rotate(a);
            ctx.fillStyle = '#fffef2';
            ctx.strokeStyle = '#141218';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.moveTo(14, 0); ctx.lineTo(0, 9); ctx.lineTo(-14, 0); ctx.lineTo(0, -9);
            ctx.closePath(); ctx.fill(); ctx.stroke();
            ctx.restore();
        }
        const tex = new THREE.CanvasTexture(c);
        tex.colorSpace = THREE.SRGBColorSpace;
        return tex;
    };
    const fountainRings = [];
    const fountainBasinBlueTex = makeFountainBasinTex(0);
    const fountainBasinRedTex  = makeFountainBasinTex(1);
    const fountainBasinGeo = new THREE.CircleGeometry(12.35, 40).rotateX(-Math.PI / 2);
    const pylonBaseGeo = new THREE.CylinderGeometry(0.68, 0.88, 0.72, 8);
    const pylonCollarGeo = new THREE.TorusGeometry(0.56, 0.10, 8, 16);
    const pylonCrystalGeo = makeCrystalSpireGeo(0.52, 1.95);
    const pylonBaseM = [], pylonCollarM = [], pylonCrystalM = [], pylonCrystalCols = [];
    const _pylO = new THREE.Object3D();
    for (const team of [0, 1]) {
        const fn = TEAM_BASES[team].fountain;
        // Circular Carved Stone & Luminous Healing Pool Basin Floor (sits cleanly over plaza decal edge!)
        const basinMat = new THREE.MeshLambertMaterial({
            map: team === 0 ? fountainBasinBlueTex : fountainBasinRedTex,
            transparent: true,
            depthWrite: false,
            polygonOffset: true,
            polygonOffsetFactor: -2
        });
        const basin = new THREE.Mesh(fountainBasinGeo, basinMat);
        basin.position.set(fn.x, 0.044, fn.z);
        basin.receiveShadow = true;
        root.add(basin);

        const runeTex = makeFountainRuneTex(team === 0 ? '#5ce4ff' : '#ff7a94', team === 0 ? '#c8f8ff' : '#ffd2dc');
        const ring = new THREE.Mesh(
            new THREE.PlaneGeometry(fn.r * 2.02, fn.r * 2.02),
            new THREE.MeshBasicMaterial({ map: runeTex, transparent: true, opacity: 0.90, depthWrite: false })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(fn.x, 0.08, fn.z);
        root.add(ring);
        fountainRings.push(ring);

        // 6 crafted stone-and-crystal boundary pylons ringing the outer half of each Team Fountain (fully instanced!)
        const crysCol = new THREE.Color(team === 0 ? 0x38c8ff : 0xff5a78);
        for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2 + 0.26;
            const px = fn.x + Math.cos(a) * (fn.r + 0.55);
            const pz = fn.z + Math.sin(a) * (fn.r + 0.55);
            // Keep the fountain's direct exit gate toward the Crystal completely clear!
            const toCrysX = TEAM_BASES[team].crystal.x - fn.x;
            const toCrysZ = TEAM_BASES[team].crystal.z - fn.z;
            const dotExit = (Math.cos(a) * toCrysX + Math.sin(a) * toCrysZ) / (Math.hypot(toCrysX, toCrysZ) || 1);
            if (dotExit > 0.58) continue;

            _pylO.position.set(px, 0.36, pz); _pylO.rotation.set(0, a, 0); _pylO.scale.set(1, 1, 1); _pylO.updateMatrix();
            pylonBaseM.push(_pylO.matrix.clone());
            _pylO.position.set(px, 0.76, pz); _pylO.rotation.set(Math.PI / 2, 0, 0); _pylO.updateMatrix();
            pylonCollarM.push(_pylO.matrix.clone());
            _pylO.position.set(px, 1.65, pz); _pylO.rotation.set(0, a, 0); _pylO.updateMatrix();
            pylonCrystalM.push(_pylO.matrix.clone());
            pylonCrystalCols.push(crysCol);
        }
    }
    const pylonCrystalMat = new THREE.MeshToonMaterial({
        color: 0xffffff,
        emissive: 0x203048,
        emissiveIntensity: 0.28,
        gradientMap: envGradMap()
    });
    addInstBatch(root, pylonBaseGeo, stonePedMat, pylonBaseM, 1.09, true);
    addInstBatch(root, pylonCollarGeo, postCapMat, pylonCollarM, 1.0, false);
    addInstBatch(root, pylonCrystalGeo, pylonCrystalMat, pylonCrystalM, 1.11, true, pylonCrystalCols);

    // 5. Real Crafted Varied Trees + Exposed Roots + Abundant Gameplay-Distance Micro-Props
    //    (Grass Tufts, Wildflowers, Pebbles, Exposed Roots, Small Pointed-Soft-Tip Rocks, Low Shrubs, Mushrooms, Reeds, Fallen Leaves!)
    const rng = mulberry32(9917);
    const placements = {
        orchard: [], snow: [], candy: [], lava: [], boulders: [],
        flowers: [], grassTufts: [], mushrooms: [], pebbles: [], pointedRocks: [], roots: [], shrubs: [], reeds: [], fallenLeaves: [], shadows: []
    };

    const isBlockedProp = (x, z) => {
        if (Math.abs(x) > MOBA_HALF - 5 || Math.abs(z) > MOBA_HALF - 5) return false;
        if (Math.hypot(x + 118, z - 118) < 36 || Math.hypot(x - 118, z + 118) < 36) return true;
        if (Math.hypot(x + 46, z + 46) < 19 || Math.hypot(x - 42, z - 42) < 14) return true;
        if (Math.hypot(x, z) < 20) return true;
        if (Math.abs(x - z) < 16.5 && Math.abs(x + z) < 210) return true;
        if (isNearLane(x, z, ['top', 'mid', 'bot'], 16.5)) return true;
        if (camps.some(cp => Math.hypot(x - cp.x, z - cp.z) < 11.5)) return true;
        if (BUSHES.some(b => Math.hypot(x - b.x, z - b.z) < b.r + 3.5)) return true;
        return false;
    };

    for (let i = 0; i < 840; i++) {
        const border = i < 280;
        let x, z;
        if (border) {
            const side = i % 4;
            const u = (rng() - 0.5) * (MOBA_SIZE - 8);
            const e = MOBA_HALF - 5.5 + rng() * 4.0;
            if (side === 0) { x = u; z = -e; }
            else if (side === 1) { x = u; z = e; }
            else if (side === 2) { x = -e; z = u; }
            else { x = e; z = u; }
        } else {
            x = (rng() - 0.5) * (MOBA_SIZE - 18);
            z = (rng() - 0.5) * (MOBA_SIZE - 18);
            if (isBlockedProp(x, z)) continue;
        }
        const bm = getBiomeAt(x, z);
        if (bm === 'river') continue;
        const sc = 0.90 + rng() * 0.65;
        if (rng() < 0.28) {
            placements.boulders.push({ x, z, sc, rot: rng() * Math.PI * 2 });
            placements.shadows.push({ x, z, sc: sc * 1.45 });
        } else {
            placements[bm].push({ x, z, sc, rot: rng() * Math.PI * 2 });
            placements.shadows.push({ x, z, sc: sc * 2.35 });
            // Nest cute spotted toadstool mushrooms & exposed gnarled roots right beside tree bases!
            if (!border && rng() < 0.55) {
                const ma = rng() * Math.PI * 2;
                placements.mushrooms.push({ x: x + Math.cos(ma) * 1.9, z: z + Math.sin(ma) * 1.9, sc: 0.65 + rng() * 0.45, rot: rng() * 6.28 });
            }
            if (!border && rng() < 0.72) {
                const ra = rng() * Math.PI * 2;
                placements.roots.push({ x: x + Math.cos(ra) * 1.45, z: z + Math.sin(ra) * 1.45, sc: 0.85 + rng() * 0.55, rot: ra });
            }
        }
    }

    // Riverbank stones, boulders & tall curved cattail reeds right along river edges (vivid near bridge & turtle pit!)
    for (let i = 0; i < 220; i++) {
        const t = (rng() - 0.5) * 204;
        const side = i % 2 ? 1 : -1;
        const off = 10.8 + rng() * 2.8;
        const rx = t + side * off * 0.707;
        const rz = t - side * off * 0.707;
        if (Math.hypot(rx, rz) < 13.5 || Math.hypot(rx + 46, rz + 46) < 13.5 || Math.hypot(rx - 42, rz - 42) < 9.5) continue;
        if (i < 110) {
            const sc = 0.45 + rng() * 0.52;
            placements.boulders.push({ x: rx, z: rz, sc, rot: rng() * Math.PI * 2 });
            placements.shadows.push({ x: rx, z: rz, sc: sc * 1.4 });
        } else {
            placements.reeds.push({ x: rx, z: rz, sc: 0.78 + rng() * 0.48, rot: rng() * Math.PI * 2 });
        }
    }

    // Curated rich camp-rim micro-props (mushrooms, star flowers, grass tufts, mossy pebbles!) framing EVERY jungle camp!
    for (const cp of camps) {
        if (cp.kind === 'epic' || cp.id === 'river_crab') continue;
        const baseR = (cp.kind === 'red' || cp.kind === 'blue' || cp.kind === 'golem') ? 9.1 : 7.6;
        for (let k = 0; k < 10; k++) {
            const a = (k / 10) * Math.PI * 2 + rng() * 0.35;
            const r = baseR + rng() * 2.2;
            const px = cp.x + Math.cos(a) * r, pz = cp.z + Math.sin(a) * r;
            if (isNearLane(px, pz, ['top', 'mid', 'bot'], 7.4)) continue;
            if (k % 3 === 0) placements.mushrooms.push({ x: px, z: pz, sc: 0.72 + rng() * 0.42, rot: rng() * 6.28 });
            else if (k % 3 === 1) placements.grassTufts.push({ x: px, z: pz, sc: 0.52 + rng() * 0.34, rot: rng() * 6.28 });
            else placements.flowers.push({ x: px, z: pz, sc: 0.72 + rng() * 0.42, rot: rng() * 6.28 });
            if (k % 2 === 0) {
                placements.pebbles.push({ x: px + (rng() - 0.5) * 1.4, z: pz + (rng() - 0.5) * 1.4, sc: 0.45 + rng() * 0.42, rot: rng() * 6.28 });
            }
        }
    }

    // Curated DENSE Mid-Lane & Roadside micro-props right beside lanes & bridge approaches (ZERO empty off-lane patches at gameplay cam!)
    for (const ln of ['mid', 'top', 'bot']) {
        const wps = LANE_WAYPOINTS[ln];
        for (let wi = 0; wi < wps.length - 1; wi++) {
            const [ax, az] = wps[wi], [bx, bz] = wps[wi + 1];
            const len = Math.hypot(bx - ax, bz - az);
            const count = Math.max(8, Math.floor(len / 2.2));
            const ux = (bx - ax) / len, uz = (bz - az) / len;
            const nx = -uz, nz = ux;
            for (let s = 0; s < count; s++) {
                const f = (s + 0.15 + rng() * 0.7) / count;
                for (const side of [-1, 1]) {
                    const off = 8.0 + rng() * 13.5;
                    const px = ax + (bx - ax) * f + nx * side * off;
                    const pz = az + (bz - az) * f + nz * side * off;
                    if (getBiomeAt(px, pz) === 'river' || Math.hypot(px, pz) < 15.5) continue;
                    if (Math.hypot(px + 118, pz - 118) < 28 || Math.hypot(px - 118, pz + 118) < 28) continue;
                    if (camps.some(cp => Math.hypot(px - cp.x, pz - cp.z) < 8.4)) continue;
                    const roll = rng();
                    if (roll < 0.34) placements.grassTufts.push({ x: px, z: pz, sc: 0.56 + rng() * 0.42, rot: rng() * 6.28 });
                    else if (roll < 0.54) placements.flowers.push({ x: px, z: pz, sc: 0.68 + rng() * 0.44, rot: rng() * 6.28 });
                    else if (roll < 0.68) placements.pebbles.push({ x: px, z: pz, sc: 0.48 + rng() * 0.44, rot: rng() * 6.28 });
                    else if (roll < 0.80) placements.pointedRocks.push({ x: px, z: pz, sc: 0.52 + rng() * 0.45, rot: rng() * 6.28 });
                    else if (roll < 0.90) placements.roots.push({ x: px, z: pz, sc: 0.72 + rng() * 0.48, rot: rng() * 6.28 });
                    else if (roll < 0.96 && off > 11.2) placements.shrubs.push({ x: px, z: pz, sc: 0.58 + rng() * 0.36, rot: rng() * 6.28 });
                    else placements.mushrooms.push({ x: px, z: pz, sc: 0.66 + rng() * 0.38, rot: rng() * 6.28 });
                }
            }
        }
    }

    // Abundant meadow 3D Grass Blade Tufts, Wildflowers, Pointed-Soft-Tip Rocks, Exposed Roots, Pebbles, Low Shrubs & Fallen Leaves across the whole valley!
    for (let i = 0; i < 2100; i++) {
        const fx = (rng() - 0.5) * (MOBA_SIZE - 20);
        const fz = (rng() - 0.5) * (MOBA_SIZE - 20);
        if (getBiomeAt(fx, fz) === 'river' || isNearLane(fx, fz, ['top', 'mid', 'bot'], 7.8)) continue;
        if (Math.hypot(fx + 118, fz - 118) < 28 || Math.hypot(fx - 118, fz + 118) < 28) continue;
        if (camps.some(cp => Math.hypot(fx - cp.x, fz - cp.z) < 7.8)) continue;
        if (i < 740) placements.grassTufts.push({ x: fx, z: fz, sc: 0.50 + rng() * 0.44, rot: rng() * Math.PI * 2 });
        else if (i < 1180) placements.flowers.push({ x: fx, z: fz, sc: 0.62 + rng() * 0.48, rot: rng() * Math.PI * 2 });
        else if (i < 1460) placements.pebbles.push({ x: fx, z: fz, sc: 0.44 + rng() * 0.46, rot: rng() * Math.PI * 2 });
        else if (i < 1680) placements.pointedRocks.push({ x: fx, z: fz, sc: 0.48 + rng() * 0.48, rot: rng() * Math.PI * 2 });
        else if (i < 1840) placements.roots.push({ x: fx, z: fz, sc: 0.70 + rng() * 0.52, rot: rng() * Math.PI * 2 });
        else if (i < 1980) placements.shrubs.push({ x: fx, z: fz, sc: 0.56 + rng() * 0.36, rot: rng() * Math.PI * 2 });
        else placements.fallenLeaves.push({ x: fx, z: fz, sc: 0.65 + rng() * 0.55, rot: rng() * Math.PI * 2 });
    }

    if (cfg.lanes.length === 1) {
        for (const sign of [-1, 1]) {
            for (let t = -86; t <= 86; t += 7.0) {
                const bx = (sign * 100 + t) * 0.5;
                const bz = (sign * 100 - t) * 0.5;
                if (Math.abs(bx) > MOBA_HALF - 8 || Math.abs(bz) > MOBA_HALF - 8) continue;
                placements.boulders.push({ x: bx, z: bz, sc: 2.3 + rng() * 0.65, rot: rng() * Math.PI * 2 });
            }
        }
    }

    // Scattered fallen courtyard leaves across BOTH Blue & Red base plazas (0 extra draw calls!)
    for (const s of [-1, 1]) {
        const bx = s * 112, bz = -s * 112;
        for (let k = 0; k < 28; k++) {
            const ang = (k / 28) * Math.PI * 2 + rng() * 0.35;
            const rad = 7.5 + rng() * 17.0;
            const lx = bx + Math.cos(ang) * rad;
            const lz = bz + Math.sin(ang) * rad;
            if (Math.hypot(lx - s * 132, lz + s * 132) < 11.4) continue;
            placements.fallenLeaves.push({ x: lx, z: lz, sc: 0.72 + rng() * 0.58, rot: rng() * Math.PI * 2 });
        }
    }

    // Crafted Comic Roadside + Base Plaza Lantern Posts — fully instanced (0 extra draw calls for 12 base lamps!)
    const lanternPosts = [
        [-16.5, 5.5], [-5.5, 16.5], [16.5, -5.5], [5.5, -16.5],
        [-38, 86], [-86, 38], [38, -86], [86, -38],
        // Blue Base Plaza gateway & promenade lamp posts (curved lantern arm facing into plaza!)
        [-131, 116, Math.atan2(19, -4)],
        [-116, 131, Math.atan2(4, -19)],
        [-127, 102, Math.atan2(15, 10)],
        [-102, 127, Math.atan2(-10, -15)],
        [-97.5, 90.5,  Math.atan2(-11, 17)],
        [-90.5, 97.5,  Math.atan2(-17, 11)],
        // Red Base Plaza mirrored gateway & promenade lamp posts
        [131, -116, Math.atan2(-19, 4)],
        [116, -131, Math.atan2(-4, 19)],
        [127, -102, Math.atan2(-15, -10)],
        [102, -127, Math.atan2(10, 15)],
        [97.5, -90.5,  Math.atan2(11, -17)],
        [90.5, -97.5,  Math.atan2(17, -11)]
    ];
    const lpPoleGeo = makeCurvedBranchGeo(3.25, 0.22, 0.14);
    const lpArmGeo = makeCurvedBranchGeo(1.18, 0.10, 0.075);
    const lpRoofGeo = makePagodaRoofGeo(0.58, 0.44);
    const lpBaseGeo = new THREE.CylinderGeometry(0.42, 0.58, 0.44, 8);
    const lpLampGeo = new THREE.SphereGeometry(0.28, 8, 6);
    lpLampGeo.scale(1.0, 1.24, 1.0);
    const lpBaseM = [], lpPoleM = [], lpArmM = [], lpLampM = [], lpRoofM = [], lpFinM = [];
    const _lpRoot = new THREE.Object3D();
    const _lpSub = new THREE.Object3D();
    const pushLp = (arr, pos, rot = [0, 0, 0]) => {
        _lpSub.position.set(...pos); _lpSub.rotation.set(...rot); _lpSub.updateMatrix();
        arr.push(new THREE.Matrix4().multiplyMatrices(_lpRoot.matrix, _lpSub.matrix));
    };
    for (const lp of lanternPosts) {
        const lx = lp[0], lz = lp[1];
        const yaw = lp.length >= 3 ? lp[2] : Math.atan2(-lx, -lz);
        _lpRoot.position.set(lx, 0, lz);
        _lpRoot.rotation.set(0, yaw, 0);
        _lpRoot.updateMatrix();
        pushLp(lpBaseM, [0, 0.22, 0]);
        pushLp(lpPoleM, [0, 1.80, 0]);
        pushLp(lpArmM,  [0.46, 3.05, 0], [0, 0, -Math.PI * 0.46]);
        pushLp(lpLampM, [0.92, 2.74, 0]);
        pushLp(lpRoofM, [0.92, 3.04, 0]);
        pushLp(lpFinM,  [0.92, 3.50, 0]);
    }
    addInstBatch(root, lpBaseGeo, stonePedMat, lpBaseM, 1.11, false);
    addInstBatch(root, lpPoleGeo, railWoodMat, lpPoleM, 1.11, true);
    addInstBatch(root, lpArmGeo, trussSteelMat, lpArmM, 1.12, false);
    addInstBatch(root, lpLampGeo, postCapMat, lpLampM, 1.12, false);
    addInstBatch(root, lpRoofGeo, roofCapMat, lpRoofM, 1.11, true);
    addInstBatch(root, finialGeo, postCapMat, lpFinM, 1.14, false);

    const dummy = new THREE.Object3D();
    const fillInst = (pair, list, yOff, sy = 1, sxz = 1, ox = 0, oz = 0, tiltZ = 0) => {
        list.forEach((p, idx) => {
            const c = Math.cos(p.rot), s = Math.sin(p.rot);
            dummy.position.set(p.x + (ox * c - oz * s) * p.sc, yOff * p.sc, p.z + (ox * s + oz * c) * p.sc);
            dummy.rotation.set(0, p.rot, tiltZ);
            dummy.scale.set(p.sc * sxz, p.sc * sy, p.sc * sxz);
            dummy.updateMatrix();
            pair.main.setMatrixAt(idx, dummy.matrix);
            if (pair.ol) {
                dummy.scale.set(p.sc * sxz * pair.outlineScale, p.sc * sy * pair.outlineScale, p.sc * sxz * pair.outlineScale);
                dummy.updateMatrix();
                pair.ol.setMatrixAt(idx, dummy.matrix);
            }
        });
        pair.main.instanceMatrix.needsUpdate = true;
        root.add(pair.main);
        if (pair.ol) { pair.ol.instanceMatrix.needsUpdate = true; root.add(pair.ol); }
    };

    // Instanced Contact AO Shadows under all trees & boulders
    const shadowTex = makeContactShadowTex();
    if (placements.shadows.length) {
        const sMesh = new THREE.InstancedMesh(
            new THREE.PlaneGeometry(2.2, 2.2).rotateX(-Math.PI / 2),
            new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }),
            placements.shadows.length
        );
        placements.shadows.forEach((p, idx) => {
            dummy.position.set(p.x, 0.03, p.z);
            dummy.rotation.set(0, 0, 0);
            dummy.scale.set(p.sc, 1, p.sc);
            dummy.updateMatrix();
            sMesh.setMatrixAt(idx, dummy.matrix);
        });
        sMesh.instanceMatrix.needsUpdate = true;
        root.add(sMesh);
    }

    // Finely Crafted Comic Tree, Rock & Foliage Geometries + Crisp Hand-Inked Leaf/Bark/Rock Textures!
    const barkTex = makeBarkTex('#7c4a28', '#482614');
    const cherryBarkTex = makeBarkTex('#8a5248', '#522a24');
    const rockTex = makeRockTex();
    const oakLeafTex = makeLeafClumpTex('#42be36', '#217428', '#98f44c');
    const oakSunTex  = makeLeafClumpTex('#6ed842', '#349430', '#c4ff64');
    const pineLeafTex = makeLeafClumpTex('#26a27a', '#145c4c', '#6ae6b0');
    const sakuraLeafTex = makeLeafClumpTex('#ff7ab8', '#d23c7e', '#ffd4ec', '#ffffff');
    const sakuraSunTex  = makeLeafClumpTex('#ffa2cc', '#e45e98', '#fff0f8', '#ffe452');
    const bushLeafTex = makeLeafClumpTex('#42c440', '#1c7426', '#94f450');

    // Seamless sculpted flared-root gnarled trunks + curved tapered limbs + multi-lobed foliage clouds (ZERO bare cylinders/cones!)
    const trunkGeo = makeSculptedTrunkGeo(3.4, 0.28, 0.56);
    const pineTrunkGeo = makeSculptedTrunkGeo(3.2, 0.22, 0.48);
    const branchGeo = makeCurvedBranchGeo(2.05, 0.22, 0.085);
    const oakCrownGeo1 = makeSculptedFoliageGeo(1.58, 1.3);
    const oakCrownGeo2 = makeSculptedFoliageGeo(1.24, 3.7);
    const oakCrownGeo3 = makeSculptedFoliageGeo(1.06, 6.1);
    const pineTierGeo = makeFlutedPineGeo(2.02, 2.35);
    const crystalGeo = makeCrystalSpireGeo(0.95, 2.8);
    const rockGeo = makeSmoothBoulderGeo(1.26);
    const appleGeo = new THREE.SphereGeometry(0.26, 12, 10);
    const flowerGeo = makeStarFlowerGeo();
    const fernBushGeo = makeFernBushGeo();
    const mushStemGeo = makeCurvedBranchGeo(0.48, 0.16, 0.10);
    const mushCapPts = [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.38, 0.0),
        new THREE.Vector2(0.40, 0.08),
        new THREE.Vector2(0.31, 0.20),
        new THREE.Vector2(0.16, 0.28),
        new THREE.Vector2(0.0, 0.30),
    ];
    const mushCapGeo = new THREE.LatheGeometry(mushCapPts, 14);
    mushCapGeo.computeVertexNormals();
    const reedStalkGeo = new THREE.CylinderGeometry(0.04, 0.065, 2.15, 7);
    const cattailGeo = new THREE.CapsuleGeometry(0.11, 0.36, 5, 8);
    const fallenLeafGeo = new THREE.CircleGeometry(0.36, 6).rotateX(-Math.PI / 2);

    const treeWind = { uTime, amp: 0.42, speed: 2.4 };
    const topWind  = { uTime, amp: 0.56, speed: 2.7 };
    const flwWind  = { uTime, amp: 0.20, speed: 3.4 };
    const bushWind = { uTime, amp: 0.24, speed: 2.8 };

    // 5a. Finely Sculpted Orchard Oak Trees (only main trunk + primary canopy cast shadows -> 3x fewer shadow tris!)
    if (placements.orchard.length) {
        fillInst(makeInstancedPair(trunkGeo, 0xffffff, placements.orchard.length, 1.11, { map: barkTex }), placements.orchard, 1.65);
        fillInst(makeInstancedPair(branchGeo, 0xffffff, placements.orchard.length, 1.13, { map: barkTex, castShadow: false }), placements.orchard, 2.68, 1.0, 1.0, 0.68, 0.22, -0.78);
        fillInst(makeInstancedPair(branchGeo, 0xffffff, placements.orchard.length, 1.13, { map: barkTex, castShadow: false }), placements.orchard, 2.58, 0.92, 0.92, -0.62, -0.26, 0.74);
        fillInst(makeInstancedPair(branchGeo, 0xffffff, placements.orchard.length, 1.13, { map: barkTex, castShadow: false }), placements.orchard, 2.75, 0.85, 0.85, 0.12, -0.62, 0.38);
        fillInst(makeInstancedPair(oakCrownGeo1, 0xffffff, placements.orchard.length, 1.08, { map: oakLeafTex, wind: treeWind }), placements.orchard, 3.42, 0.72, 1.08, 0.56, 0.22);
        fillInst(makeInstancedPair(oakCrownGeo2, 0xffffff, placements.orchard.length, 1.08, { map: oakLeafTex, wind: treeWind, castShadow: false }), placements.orchard, 3.56, 0.74, 1.06, -0.68, -0.22);
        fillInst(makeInstancedPair(oakCrownGeo2, 0xffffff, placements.orchard.length, 1.08, { map: oakLeafTex, wind: topWind, castShadow: false }), placements.orchard, 3.72, 0.70, 0.96, -0.05, -0.64);
        fillInst(makeInstancedPair(oakCrownGeo3, 0xffffff, placements.orchard.length, 1.08, { map: oakSunTex, wind: topWind, castShadow: false }), placements.orchard, 4.52, 0.76, 1.02, 0.16, 0.18);
        fillInst(makeInstancedPair(appleGeo, 0xff3438, placements.orchard.length, 1.16, { wind: treeWind, castShadow: false }), placements.orchard, 3.28, 1.0, 1.0, 1.25, 0.68);
        fillInst(makeInstancedPair(appleGeo, 0xff5a28, placements.orchard.length, 1.16, { wind: topWind, castShadow: false }), placements.orchard, 4.18, 0.92, 0.92, -0.82, 0.72);
    }
    // 5b. Finely Sculpted Alpine Snow Pines
    if (placements.snow.length) {
        fillInst(makeInstancedPair(pineTrunkGeo, 0xffffff, placements.snow.length, 1.11, { map: barkTex }), placements.snow, 1.55, 0.95, 0.95);
        fillInst(makeInstancedPair(pineTierGeo, 0xffffff, placements.snow.length, 1.08, { map: pineLeafTex, wind: treeWind }), placements.snow, 2.38, 0.88, 1.18);
        fillInst(makeInstancedPair(pineTierGeo, 0xffffff, placements.snow.length, 1.08, { map: pineLeafTex, wind: treeWind, castShadow: false }), placements.snow, 3.35, 0.82, 0.96, 0.05, 0.04, 0.04);
        fillInst(makeInstancedPair(pineTierGeo, 0xffffff, placements.snow.length, 1.08, { map: pineLeafTex, wind: topWind, castShadow: false }), placements.snow, 4.28, 0.76, 0.72, -0.04, 0.04, -0.03);
        fillInst(makeInstancedPair(pineTierGeo, 0xf6fdff, placements.snow.length, 1.08, { wind: topWind, castShadow: false }), placements.snow, 5.15, 0.60, 0.52);
    }
    // 5c. Finely Sculpted Sakura Cherry Blossom Trees
    if (placements.candy.length) {
        fillInst(makeInstancedPair(trunkGeo, 0xffffff, placements.candy.length, 1.11, { map: cherryBarkTex }), placements.candy, 1.65, 1.0, 0.92);
        fillInst(makeInstancedPair(branchGeo, 0xffffff, placements.candy.length, 1.13, { map: cherryBarkTex, castShadow: false }), placements.candy, 2.72, 1.0, 1.0, 0.66, -0.15, -0.82);
        fillInst(makeInstancedPair(branchGeo, 0xffffff, placements.candy.length, 1.13, { map: cherryBarkTex, castShadow: false }), placements.candy, 2.58, 0.92, 0.92, -0.58, 0.25, 0.76);
        fillInst(makeInstancedPair(oakCrownGeo1, 0xffffff, placements.candy.length, 1.08, { map: sakuraLeafTex, wind: treeWind }), placements.candy, 3.48, 0.68, 1.12, -0.45, 0.22);
        fillInst(makeInstancedPair(oakCrownGeo2, 0xffffff, placements.candy.length, 1.08, { map: sakuraLeafTex, wind: treeWind, castShadow: false }), placements.candy, 3.66, 0.68, 1.04, 0.68, -0.20);
        fillInst(makeInstancedPair(oakCrownGeo3, 0xffffff, placements.candy.length, 1.08, { map: sakuraSunTex, wind: topWind, castShadow: false }), placements.candy, 4.48, 0.72, 0.98, 0.14, 0.16);
    }
    // 5d. Volcanic Canyon Pointed Hexagonal Crystal Spires (尖中带一点小弧度!)
    if (placements.lava.length) {
        fillInst(makeInstancedPair(crystalGeo, 0xe83e14, placements.lava.length, 1.10), placements.lava, 1.55, 1.25, 0.95);
        fillInst(makeInstancedPair(crystalGeo, 0xffa024, placements.lava.length, 1.10), placements.lava, 1.05, 0.82, 0.65, 0.85, 0.45, -0.22);
    }
    // 5e. Chiseled Textured Moss-Capped Boulders (NO flat single-color lumps!)
    if (placements.boulders.length) {
        fillInst(makeInstancedPair(rockGeo, 0xffffff, placements.boulders.length, 1.10, { map: rockTex }), placements.boulders, 0.62, 0.68, 1.12);
        fillInst(makeInstancedPair(oakCrownGeo2, 0x52cc3a, placements.boulders.length, 1.08, { map: bushLeafTex }), placements.boulders, 1.02, 0.22, 0.56);
    }
    // 5f. Rich Gameplay-Distance Micro-Props (castShadow: false on tiny ground details to save millions of shadow tris!)
    if (placements.flowers.length) {
        const fYellow = placements.flowers.filter((_, i) => i % 4 === 0);
        const fPink   = placements.flowers.filter((_, i) => i % 4 === 1);
        const fWhite  = placements.flowers.filter((_, i) => i % 4 === 2);
        const fSky    = placements.flowers.filter((_, i) => i % 4 === 3);
        if (fYellow.length) fillInst(makeInstancedPair(flowerGeo, 0xffe028, fYellow.length, 1.12, { wind: flwWind, castShadow: false }), fYellow, 0.18, 1.0, 1.0);
        if (fPink.length)   fillInst(makeInstancedPair(flowerGeo, 0xff5a9c, fPink.length,   1.12, { wind: flwWind, castShadow: false }), fPink,   0.18, 1.0, 1.0);
        if (fWhite.length)  fillInst(makeInstancedPair(flowerGeo, 0xfffdf2, fWhite.length,  1.12, { wind: flwWind, castShadow: false }), fWhite,  0.18, 1.0, 1.0);
        if (fSky.length)    fillInst(makeInstancedPair(flowerGeo, 0x62dcff, fSky.length,    1.12, { wind: flwWind, castShadow: false }), fSky,    0.18, 1.0, 1.0);
        // Warm button centers on every star flower!
        fillInst(makeInstancedPair(appleGeo, 0xff9818, placements.flowers.length, 1.0, { noOutline: true, wind: flwWind, castShadow: false }), placements.flowers, 0.24, 0.35, 0.45);
    }
    if (placements.grassTufts.length) {
        fillInst(makeInstancedPair(fernBushGeo, 0x58cc3c, placements.grassTufts.length, 1.0, { map: bushLeafTex, doubleSide: true, noOutline: true, wind: flwWind, castShadow: false }), placements.grassTufts, 0.0, 0.58, 0.72);
    }
    if (placements.mushrooms.length) {
        fillInst(makeInstancedPair(mushStemGeo, 0xfff2d2, placements.mushrooms.length, 1.12, { castShadow: false }), placements.mushrooms, 0.21, 1.0, 1.0);
        fillInst(makeInstancedPair(mushCapGeo,  0xe83238, placements.mushrooms.length, 1.12, { castShadow: false }), placements.mushrooms, 0.38, 0.92, 1.05);
        fillInst(makeInstancedPair(appleGeo,    0xfffaf0, placements.mushrooms.length, 1.0, { noOutline: true, castShadow: false }), placements.mushrooms, 0.56, 0.28, 0.36, 0.14, 0.08);
        fillInst(makeInstancedPair(appleGeo,    0xfffaf0, placements.mushrooms.length, 1.0, { noOutline: true, castShadow: false }), placements.mushrooms, 0.54, 0.26, 0.32, -0.15, -0.06);
    }
    if (placements.pebbles.length) {
        fillInst(makeInstancedPair(rockGeo, 0xd4cdc0, placements.pebbles.length, 1.10, { map: rockTex, castShadow: false }), placements.pebbles, 0.14, 0.28, 0.42);
    }
    // Small pointed-soft-tip meadow rocks (key mid-sized outcrops cast shadows, companion stone skips shadow!)
    if (placements.pointedRocks.length) {
        const pointedRockGeo = makeCrystalSpireGeo(0.68, 1.25);
        fillInst(makeInstancedPair(pointedRockGeo, 0xd8d0be, placements.pointedRocks.length, 1.11, { map: rockTex, castShadow: true }), placements.pointedRocks, 0.42, 0.78, 0.92);
        fillInst(makeInstancedPair(pointedRockGeo, 0xbab29e, placements.pointedRocks.length, 1.11, { map: rockTex, castShadow: false }), placements.pointedRocks, 0.28, 0.52, 0.62, 0.46, 0.24, -0.26);
    }
    // Exposed gnarled surface roots hugging earth & tree bases!
    if (placements.roots.length) {
        const rootGeo = makeCurvedBranchGeo(1.75, 0.20, 0.055);
        rootGeo.rotateZ(-Math.PI * 0.44);
        fillInst(makeInstancedPair(rootGeo, 0xffffff, placements.roots.length, 1.12, { map: barkTex, castShadow: false }), placements.roots, 0.08, 0.65, 1.0);
    }
    // Low decorative meadow/roadside leafy shrubs
    if (placements.shrubs.length) {
        fillInst(makeInstancedPair(oakCrownGeo2, 0xffffff, placements.shrubs.length, 1.09, { map: bushLeafTex, wind: bushWind, castShadow: false }), placements.shrubs, 0.52, 0.56, 0.88);
        fillInst(makeInstancedPair(oakCrownGeo3, 0xffffff, placements.shrubs.length, 1.09, { map: oakSunTex, wind: bushWind, castShadow: false, noOutline: true }), placements.shrubs, 0.72, 0.42, 0.62, 0.22, 0.16);
    }
    if (placements.reeds.length) {
        fillInst(makeInstancedPair(reedStalkGeo, 0x4ca832, placements.reeds.length, 1.0, { noOutline: true, wind: bushWind, castShadow: false }), placements.reeds, 1.05, 1.0, 1.0, 0, 0, 0.10);
        fillInst(makeInstancedPair(reedStalkGeo, 0x62c43a, placements.reeds.length, 1.0, { noOutline: true, wind: bushWind, castShadow: false }), placements.reeds, 0.95, 0.88, 0.9, 0.26, 0.18, -0.14);
        fillInst(makeInstancedPair(cattailGeo,   0x7a4224, placements.reeds.length, 1.12, { wind: bushWind, castShadow: false }), placements.reeds, 1.88, 1.0, 1.0, 0.14, 0, 0.10);
    }
    if (placements.fallenLeaves.length) {
        fillInst(makeInstancedPair(fallenLeafGeo, 0xff9e2c, placements.fallenLeaves.length, 1.0, { noOutline: true, castShadow: false }), placements.fallenLeaves, 0.04, 1.0, 1.0);
    }

    // 5g. Rich Storybook Comic Base Plazas (BOTH Blue & Red — Patterned Paving Mosaic, Stepped Curbs, Edge Planters, Team Banners, Crates/Barrels, Guardian Statues, Puddle Sparkles — Fully Instanced!)
    const plazaBlueTex = makeBasePlazaMosaicTex(0);
    const plazaRedTex  = makeBasePlazaMosaicTex(1);
    const crateTex     = makeCrateTex();
    const barrelTex    = makeBarrelTex();
    const bannerTex    = makeBannerClothTex();

    // 2 circular high-res Base Plaza Patterned Paving & Team Emblem Mosaic decals (2 draw calls total!)
    const plazaDecalGeo = new THREE.CircleGeometry(26.2, 48).rotateX(-Math.PI / 2);
    for (const team of [0, 1]) {
        const base = TEAM_BASES[team];
        const decalMat = new THREE.MeshLambertMaterial({
            map: team === 0 ? plazaBlueTex : plazaRedTex,
            transparent: true,
            depthWrite: false,
            polygonOffset: true,
            polygonOffsetFactor: -1
        });
        const decal = new THREE.Mesh(plazaDecalGeo, decalMat);
        decal.position.set(base.crystal.x, 0.032, base.crystal.z);
        decal.receiveShadow = true;
        root.add(decal);
    }

    // Instanced Base Plaza Prop Matrices (shared across BOTH Blue & Red bases for ~20 draw calls total!)
    const curbMats = [], planterMats = [], planterShrubMats = [], planterFlwMats = [], planterFlwCols = [];
    const crateMats = [], barrelMats = [], statuePlinthMats = [], statueBodyMats = [], statueCols = [];
    const bannerPoleMats = [], bannerFinMats = [], bannerClothMats = [], bannerCols = [];
    const sparkleAnchors = [];

    const _pm = new THREE.Object3D();
    const pushM4 = (arr, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => {
        _pm.position.set(x, y, z);
        _pm.rotation.set(rx, ry, rz);
        _pm.scale.set(sx, sy, sz);
        _pm.updateMatrix();
        arr.push(_pm.matrix.clone());
    };

    const colBlue = new THREE.Color('#289eff');
    const colRed  = new THREE.Color('#ff4862');
    const colBlueStone = new THREE.Color('#a4d8ff');
    const colRedStone  = new THREE.Color('#ffb8c2');
    const flwPaletteBlue = [new THREE.Color('#64dcff'), new THREE.Color('#ffe448'), new THREE.Color('#ffffff')];
    const flwPaletteRed  = [new THREE.Color('#ff6a82'), new THREE.Color('#ffe048'), new THREE.Color('#fff5e0')];

    for (const team of [0, 1]) {
        const s = team === 0 ? 1 : -1; // Blue = (+1), Red = exact 180° point-mirror (-1)
        const bx = -112 * s, bz = 112 * s;
        const teamBannerCol = team === 0 ? colBlue : colRed;
        const teamStatueCol = team === 0 ? colBlueStone : colRedStone;
        const flwPal = team === 0 ? flwPaletteBlue : flwPaletteRed;

        // 1) Stepped perimeter stone curb blocks ringing the plaza rim (skipping lane & fountain openings!)
        for (let k = 0; k < 24; k++) {
            const a = (k / 24) * Math.PI * 2;
            const px = bx + Math.cos(a) * 25.0;
            const pz = bz + Math.sin(a) * 25.0;
            // Skip openings: Mid exit, Fountain corridor, Top & Bot exits
            if (Math.hypot(px + 94 * s, pz - 94 * s) < 10.5) continue;
            if (Math.hypot(px + 132 * s, pz - 132 * s) < 13.8) continue;
            if (Math.hypot(px + 116 * s, pz - 88 * s) < 7.5) continue;
            if (Math.hypot(px + 88 * s, pz - 116 * s) < 7.5) continue;
            pushM4(curbMats, px, 0.22, pz, 0, -a + Math.PI / 2, 0, 1.0, 1.0, 1.0);
        }
        // Ceremonial twin stone steps framing the Fountain-to-Plaza promenade
        pushM4(curbMats, -124.2 * s, 0.14, 121.2 * s, 0, Math.PI * 0.25, 0, 1.15, 0.72, 0.85);
        pushM4(curbMats, -121.2 * s, 0.14, 124.2 * s, 0, Math.PI * 0.25, 0, 1.15, 0.72, 0.85);

        // 2) Carved Stone Edge Planters w/ lush flowering shrubs (8 per base, safely clear of fountain rim!)
        const planterSpots = [
            [-132, 114, 0.35], [-129, 111, 0.65],
            [-114, 132, 1.22], [-111, 129, 0.92],
            [-119, 102, 0.15], [-102, 119, 1.42],
            [-138.5, 119.5, 0.05], [-119.5, 138.5, 1.52]
        ];
        planterSpots.forEach(([x0, z0, rot], idx) => {
            const px = x0 * s, pz = z0 * s;
            const ry = rot + (team === 1 ? Math.PI : 0);
            pushM4(planterMats, px, 0.0, pz, 0, ry, 0, 1.05, 0.95, 1.05);
            pushM4(planterShrubMats, px, 1.08, pz, 0, ry + idx, 0, 0.86, 0.56, 0.64);
            // 3 crisp colorful blossoms perched atop each planter shrub!
            for (let b = 0; b < 3; b++) {
                const ba = ry + (b - 1) * 1.1;
                const ox = Math.cos(ba) * 0.52, oz = Math.sin(ba) * 0.42;
                pushM4(planterFlwMats, px + ox, 1.48 + (b % 2) * 0.14, pz + oz, 0, ba, 0, 0.78, 0.78, 0.78);
                planterFlwCols.push(flwPal[(idx + b) % flwPal.length]);
            }
        });

        // 3) Team Heraldic Banners / Flagpoles (6 per base, crossbar + golden finial + billowing pennant!)
        const bannerSpots = [
            [-126, 113,  0.42], [-113, 126,  1.15],
            [-135, 119, -0.30], [-119, 135,  1.88],
            [-116,  98,  0.78], [ -98, 116,  0.78]
        ];
        bannerSpots.forEach(([x0, z0, rot]) => {
            const px = x0 * s, pz = z0 * s;
            const ry = rot + (team === 1 ? Math.PI : 0);
            // Curved tapered timber flagpole
            pushM4(bannerPoleMats, px, 2.25, pz, 0, ry, 0, 0.95, 1.38, 0.95);
            // Horizontal banner crossbar mounted high on flagpole (reuses bannerPoleMats batch — 0 extra draw calls!)
            const cx = px + Math.sin(ry) * 0.24, cz = pz + Math.cos(ry) * 0.24;
            pushM4(bannerPoleMats, cx, 4.22, cz, 0, ry, Math.PI / 2, 0.55, 0.46, 0.55);
            // Golden top finial orb on flagpole (reuses sparkleGeo or dedicated finial batch)
            pushM4(bannerFinMats, px, 4.58, pz, 0, ry, 0, 1.55, 1.55, 1.55);
            // Billowing scalloped team pennant cloth pinned neatly to crossbar!
            pushM4(bannerClothMats, cx, 3.05, cz, 0, ry, 0, 1.0, 1.0, 1.0);
            bannerCols.push(teamBannerCol);
            // Stepped stone banner plinth (reuses statue plinth batch!)
            pushM4(statuePlinthMats, px, 0.24, pz, 0, ry, 0, 0.76, 0.75, 0.76);
        });

        // 4) Wooden Supply Crates & Sculpted Iron-Banded Barrels tucked in neat courtyard nooks!
        const crates = [
            [-135.2, 116.8, 0.56, 0.35, 1.0], [-133.9, 115.6, 0.50, -0.18, 0.88], [-134.8, 116.3, 1.56, 0.78, 0.78],
            [-116.8, 135.2, 0.56, 0.22, 1.0], [-115.6, 133.9, 0.50, -0.35, 0.88], [-116.3, 134.8, 1.56, 0.62, 0.78],
            [-118.4, 106.4, 0.54, 0.45, 0.95], [-106.4, 118.4, 0.54, -0.45, 0.95]
        ];
        for (const [x0, z0, y0, rot, sc] of crates) {
            pushM4(crateMats, x0 * s, y0, z0 * s, 0, rot + (team === 1 ? Math.PI : 0), 0, sc, sc, sc);
        }
        const barrels = [
            [-133.3, 117.1, 0.96], [-135.7, 115.0, 0.88],
            [-117.1, 133.3, 0.96], [-115.0, 135.7, 0.88],
            [-117.2, 105.5, 0.92], [-119.3, 107.4, 0.86],
            [-105.5, 117.2, 0.92], [-107.4, 119.3, 0.86]
        ];
        for (const [x0, z0, sc] of barrels) {
            pushM4(barrelMats, x0 * s, 0.0, z0 * s, 0, x0 * 0.7, 0, sc, sc, sc);
        }

        // 5) Sculpted Guardian Spire Statues flanking Spawn Promenade & Mid-Lane Gateway (4 per base!)
        const statueSpots = [
            [-122, 110,  Math.PI * 0.25], [-110, 122,  Math.PI * 0.25],
            [-102,  95.5, Math.PI * 0.25], [ -95.5, 102, Math.PI * 0.25]
        ];
        for (const [x0, z0, rot] of statueSpots) {
            const px = x0 * s, pz = z0 * s;
            const ry = rot + (team === 1 ? Math.PI : 0);
            pushM4(statuePlinthMats, px, 0.34, pz, 0, ry, 0, 1.38, 1.35, 1.38);
            pushM4(statueBodyMats,   px, 0.62, pz, 0, ry, 0, 1.02, 1.06, 1.02);
            statueCols.push(teamStatueCol);
        }

        // 6) Sunlit Puddle Sparkle anchors matching the painted mosaic puddles!
        const baseRot = team === 0 ? 0 : Math.PI;
        for (const [pa, pr] of [[2.75, 15.1], [1.95, 15.8], [-0.95, 14.3], [0.52, 13.5]]) {
            const a = pa + baseRot;
            sparkleAnchors.push({ x: bx + Math.cos(a) * pr, z: bz + Math.sin(a) * pr, phase: a * 3.1 });
        }
    }

    // Build all instanced Base Plaza prop meshes (castShadow = false on low props -> minimal shadow-pass cost!)
    const curbStepGeo = makeCurbStepGeo();
    const planterBoxGeo = makePlanterBoxGeo();
    const crateGeo = makeCrateGeo();
    const barrelGeo = makeBarrelGeo();
    const guardianStatueGeo = makeGuardianStatueGeo();
    const bannerClothGeo = makeBannerClothGeo();
    const sparkleGeo = new THREE.OctahedronGeometry(0.24, 0);

    const plazaStoneMat = new THREE.MeshToonMaterial({ color: 0xf0e4c4, map: rockTex, gradientMap: envGradMap() });
    const crateMat = new THREE.MeshToonMaterial({ color: 0xffffff, map: crateTex, gradientMap: envGradMap() });
    const barrelMat = new THREE.MeshToonMaterial({ color: 0xffffff, map: barrelTex, gradientMap: envGradMap() });
    const statueMat = new THREE.MeshToonMaterial({ color: 0xffffff, map: rockTex, gradientMap: envGradMap() });
    const planterShrubMat = new THREE.MeshToonMaterial({ color: 0xffffff, map: bushLeafTex, gradientMap: envGradMap() });
    const planterFlwMat = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: envGradMap() });
    const bannerClothMat = new THREE.MeshToonMaterial({ color: 0xffffff, map: bannerTex, side: THREE.DoubleSide, gradientMap: envGradMap() });
    applyBannerWave(bannerClothMat, uTime, 0.22, 3.2);

    addInstBatch(root, curbStepGeo, plazaStoneMat, curbMats, 1.08, false);
    addInstBatch(root, planterBoxGeo, plazaStoneMat, planterMats, 1.09, false);
    addInstBatch(root, oakCrownGeo2, planterShrubMat, planterShrubMats, 1.08, false);
    addInstBatch(root, flowerGeo, planterFlwMat, planterFlwMats, 1.0, false, planterFlwCols);
    addInstBatch(root, crateGeo, crateMat, crateMats, 1.09, false);
    addInstBatch(root, barrelGeo, barrelMat, barrelMats, 1.09, false);
    addInstBatch(root, lpBaseGeo, plazaStoneMat, statuePlinthMats, 1.09, false);
    addInstBatch(root, guardianStatueGeo, statueMat, statueBodyMats, 1.09, true, statueCols);
    addInstBatch(root, lpPoleGeo, railWoodMat, bannerPoleMats, 1.10, true);
    addInstBatch(root, finialGeo, postCapMat, bannerFinMats, 1.14, false);
    addInstBatch(root, bannerClothGeo, bannerClothMat, bannerClothMats, 1.0, false, bannerCols);

    const plazaSparkleMat = new THREE.MeshBasicMaterial({ color: 0xfffce0 });
    const plazaSparkleMesh = new THREE.InstancedMesh(sparkleGeo, plazaSparkleMat, sparkleAnchors.length);
    plazaSparkleMesh.castShadow = false;
    plazaSparkleMesh.receiveShadow = false;
    root.add(plazaSparkleMesh);

    // 6. Lush Leafy Fern-Frond Stealth Bushes (castShadow: false — huge perf win!)
    const bushFronds = [], bushFlowers = [];
    for (const b of BUSHES) {
        const count = 10;
        for (let i = 0; i < count; i++) {
            const ang = (i / count) * Math.PI * 2 + rng() * 0.4;
            const rad = (i === 0 ? 0 : (0.32 + rng() * 0.48)) * b.r;
            const bx = b.x + Math.cos(ang) * rad, bz = b.z + Math.sin(ang) * rad;
            const sc = 0.85 + rng() * 0.38;
            const rot = rng() * Math.PI * 2;
            bushFronds.push({ x: bx, z: bz, sc, rot, bushId: b.id });
            if (i % 3 === 0) bushFlowers.push({ x: bx, z: bz, sc: sc * 0.55, rot, bushId: b.id });
        }
    }
    const bushPair = makeInstancedPair(fernBushGeo, 0xffffff, bushFronds.length, 1.0, { map: bushLeafTex, doubleSide: true, noOutline: true, wind: bushWind, castShadow: false });
    const bushFlwPair = makeInstancedPair(appleGeo, 0xffe44a, bushFlowers.length, 1.16, { wind: bushWind, castShadow: false });
    fillInst(bushPair, bushFronds, 0.0, 1.0, 1.05);
    fillInst(bushFlwPair, bushFlowers, 1.45, 1.0, 1.0);
    const bushWobble = new Float32Array(BUSHES.length);

    // 7. Floating Storybook Clouds + Drifting Cloud Ground Shadows!
    const cloudGroup = new THREE.Group();
    const cloudShadows = [];
    const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.72 });
    const cloudPuffGeo = new THREE.IcosahedronGeometry(1.5, 1);
    const cloudShadMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.22, depthWrite: false });
    const cloudShadGeo = new THREE.PlaneGeometry(24, 15).rotateX(-Math.PI / 2);
    for (let i = 0; i < 14; i++) {
        const cl = new THREE.Group();
        for (let j = 0; j < 3; j++) {
            const puff = new THREE.Mesh(cloudPuffGeo, cloudMat);
            puff.position.set((j - 1) * 3.8, (j === 1 ? 1.0 : 0), 0);
            puff.scale.set(2.8, 1.3, 2.0);
            cl.add(puff);
        }
        const cx = (rng() - 0.5) * 280, cz = (rng() - 0.5) * 280;
        cl.position.set(cx, 38 + rng() * 12, cz);
        cloudGroup.add(cl);
        const sh = new THREE.Mesh(cloudShadGeo, cloudShadMat);
        sh.position.set(cx - 8, 0.048, cz - 8);
        root.add(sh);
        cloudShadows.push({ cl, sh, spd: 1.4 + (i % 3) * 0.45 });
    }
    root.add(cloudGroup);

    // 8. Ambient Life: Falling Leaves/Petals + Fluttering Crayon Butterflies + Shallow-Water Splash Rings!
    const leafCount = 42;
    const leafGeo = new THREE.PlaneGeometry(0.42, 0.26);
    const leafMesh = new THREE.InstancedMesh(leafGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }), leafCount);
    const leafColors = [new THREE.Color('#6ee848'), new THREE.Color('#ff85c0'), new THREE.Color('#ffe44a'), new THREE.Color('#a4f468')];
    const leafData = [];
    for (let i = 0; i < leafCount; i++) {
        leafMesh.setColorAt(i, leafColors[i % leafColors.length]);
        leafData.push({
            ox: (rng() - 0.5) * 44, oy: 1.5 + rng() * 9.5, oz: (rng() - 0.5) * 44,
            vy: 0.75 + rng() * 0.65, phase: rng() * Math.PI * 2, spin: 1.8 + rng() * 2.5
        });
    }
    if (leafMesh.instanceColor) leafMesh.instanceColor.needsUpdate = true;
    root.add(leafMesh);

    const butterflies = [];
    const bfWingGeo = new THREE.PlaneGeometry(0.28, 0.22);
    const bfCols = [0xffe44a, 0xff78c8, 0x64f0ff, 0xff9838];
    for (let i = 0; i < 8; i++) {
        const bg = new THREE.Group();
        const wm = new THREE.MeshBasicMaterial({ color: bfCols[i % bfCols.length], side: THREE.DoubleSide });
        const wL = new THREE.Mesh(bfWingGeo, wm); wL.position.x = -0.14;
        const wR = new THREE.Mesh(bfWingGeo, wm); wR.position.x = 0.14;
        bg.add(wL, wR);
        root.add(bg);
        butterflies.push({ g: bg, wL, wR, ox: (rng() - 0.5) * 26, oz: (rng() - 0.5) * 26, phase: rng() * 6.28, rad: 2.2 + rng() * 2.8 });
    }

    // --- Subtle Inlaid Comic Lane Wayfinding Arrows (always point toward the enemy base!) ---
    const makeWayfindingArrowTex = (isGate = false) => {
        const c = document.createElement('canvas');
        c.width = c.height = 256;
        const ctx = c.getContext('2d');
        // Soft sunlit medallion glow underneath
        const g = ctx.createRadialGradient(128, 128, 18, 128, 128, 118);
        g.addColorStop(0, isGate ? 'rgba(255, 240, 148, 0.42)' : 'rgba(255, 238, 160, 0.24)');
        g.addColorStop(1, 'rgba(255, 238, 160, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 256, 256);

        const drawChevron = (yTip, halfW, thick, fillCol) => {
            ctx.beginPath();
            ctx.moveTo(128, yTip);
            ctx.lineTo(128 + halfW, yTip + halfW * 0.92);
            ctx.lineTo(128 + halfW - thick * 0.88, yTip + halfW * 0.92 + thick * 0.72);
            ctx.lineTo(128, yTip + thick * 1.18);
            ctx.lineTo(128 - halfW + thick * 0.88, yTip + halfW * 0.92 + thick * 0.72);
            ctx.lineTo(128 - halfW, yTip + halfW * 0.92);
            ctx.closePath();
            ctx.fillStyle = fillCol;
            ctx.fill();
            ctx.strokeStyle = '#141218';
            ctx.lineWidth = isGate ? 11 : 9;
            ctx.lineJoin = 'round';
            ctx.stroke();
            // Crisp sunlit ivory inner highlight so chevrons pop cleanly on sandstone cobblestones
            ctx.strokeStyle = 'rgba(255, 254, 240, 0.88)';
            ctx.lineWidth = 3.5;
            ctx.beginPath();
            ctx.moveTo(128 - halfW * 0.72, yTip + halfW * 0.78);
            ctx.lineTo(128, yTip + thick * 0.42);
            ctx.lineTo(128 + halfW * 0.72, yTip + halfW * 0.78);
            ctx.stroke();
        };
        // Double inlaid ivory-gold comic chevron pointing toward -Z (top of canvas)
        drawChevron(34, 82, 34, isGate ? '#fff080' : '#ffea8c');
        drawChevron(116, 68, 28, isGate ? '#fff9c4' : '#fff5c8');

        const tex = new THREE.CanvasTexture(c);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 4;
        return tex;
    };

    const laneArrowTex = makeWayfindingArrowTex(false);
    const gateArrowTex = makeWayfindingArrowTex(true);
    const laneArrowGeo = new THREE.PlaneGeometry(4.4, 4.4).rotateX(-Math.PI / 2);
    const gateArrowGeo = new THREE.PlaneGeometry(5.6, 5.6).rotateX(-Math.PI / 2);
    const wayfindingArrows = [];
    const activeLanes = getModeCfg(modeId).lanes.length ? getModeCfg(modeId).lanes : ['mid'];
    const allTowers = getTowersForMode(modeId);
    const nearTowerOrBridge = (wx, wz) => {
        if (Math.hypot(wx, wz) < 13.5) return true;
        for (const tw of allTowers) {
            if (Math.hypot(wx - tw.x, wz - tw.z) < 7.2) return true;
        }
        return false;
    };
    const addWayArrow = (wx, wz, dx, dz, progress, isGate = false) => {
        const len = Math.hypot(dx, dz) || 1;
        const baseYaw = Math.atan2(-(dx / len), -(dz / len));
        const mat = new THREE.MeshBasicMaterial({
            map: isGate ? gateArrowTex : laneArrowTex,
            transparent: true,
            opacity: isGate ? 0.88 : 0.74,
            depthWrite: false,
            polygonOffset: true,
            polygonOffsetFactor: -2
        });
        const m = new THREE.Mesh(isGate ? gateArrowGeo : laneArrowGeo, mat);
        m.position.set(wx, 0.045, wz);
        m.rotation.y = baseYaw;
        m.renderOrder = 2;
        root.add(m);
        wayfindingArrows.push({ mesh: m, mat, baseYaw, progress, isGate });
    };

    // Base courtyard exit chevrons right outside Blue & Red bases so spawn orientation is unmistakable
    addWayArrow(-121, 121, 1, -1, 0.0, true);
    addWayArrow(-96, 96, 1, -1, 0.06, true);
    if (activeLanes.includes('top')) addWayArrow(-120, 92, -0.22, -0.97, 0.06, true);
    if (activeLanes.includes('bot')) addWayArrow(-92, 120, 0.97, 0.22, 0.06, true);
    addWayArrow(121, -121, 1, -1, 1.0, true);
    addWayArrow(96, -96, 1, -1, 0.94, true);

    // Subtle evenly spaced lane chevrons along every active lane pointing from Team 0 -> Team 1
    for (const ln of activeLanes) {
        const wps = LANE_WAYPOINTS[ln];
        if (!wps || wps.length < 2) continue;
        let accum = 0;
        let totalLen = 0;
        for (let i = 0; i < wps.length - 1; i++) {
            totalLen += Math.hypot(wps[i + 1][0] - wps[i][0], wps[i + 1][1] - wps[i][1]);
        }
        const spacing = 20;
        let nextMark = 12;
        for (let i = 0; i < wps.length - 1; i++) {
            const [x0, z0] = wps[i], [x1, z1] = wps[i + 1];
            const segLen = Math.hypot(x1 - x0, z1 - z0);
            if (segLen < 0.01) continue;
            while (nextMark <= accum + segLen) {
                const t = (nextMark - accum) / segLen;
                const wx = x0 + (x1 - x0) * t;
                const wz = z0 + (z1 - z0) * t;
                if (!nearTowerOrBridge(wx, wz)) {
                    addWayArrow(wx, wz, x1 - x0, z1 - z0, nextMark / Math.max(1, totalLen), false);
                }
                nextMark += spacing;
            }
            accum += segLen;
        }
    }

    let playerTeam = 0;

    const splashPool = [];
    const splashGeo = new THREE.RingGeometry(0.62, 0.92, 20).rotateX(-Math.PI / 2);
    for (let i = 0; i < 10; i++) {
        const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
        const m = new THREE.Mesh(splashGeo, mat);
        m.position.y = 0.08;
        m.visible = false;
        root.add(m);
        splashPool.push({ mesh: m, mat, age: 99, life: 0.55 });
    }
    let splashCursor = 0;
    let splashCooldown = 0;

    return {
        root,
        mapCanvas,
        setPlayerTeam(team) {
            playerTeam = team === 1 ? 1 : 0;
            const flip = playerTeam === 1 ? Math.PI : 0;
            for (const wa of wayfindingArrows) {
                wa.mesh.rotation.y = wa.baseYaw + flip;
            }
        },
        setQualityTier(tier) {
            dir.castShadow = tier !== 'low';
            cloudGroup.visible = tier !== 'low';
            leafMesh.visible = tier === 'high';
        },
        spawnWaterSplash(wx, wz) {
            const sp = splashPool[splashCursor++ % splashPool.length];
            sp.mesh.position.set(wx, 0.08, wz);
            sp.mesh.scale.setScalar(0.35);
            sp.mesh.visible = true;
            sp.mat.opacity = 0.88;
            sp.age = 0;
        },
        update(dt, elapsed, focusX = 0, focusZ = 0, units = []) {
            uTime.value = elapsed;

            // Gentle forward-flowing shimmer along ground lane wayfinding chevrons
            for (const wa of wayfindingArrows) {
                const dirProg = playerTeam === 1 ? (1 - wa.progress) : wa.progress;
                const wave = 0.5 + 0.5 * Math.sin(elapsed * 2.4 - dirProg * 14.0);
                wa.mat.opacity = wa.isGate ? (0.74 + wave * 0.22) : (0.56 + wave * 0.24);
            }

            dir.position.set(focusX + 34, 48, focusZ + 26);
            dir.target.position.set(focusX, 0, focusZ);
            dir.target.updateMatrixWorld();

            fountainRings.forEach((r, idx) => {
                r.rotation.z = elapsed * (idx === 0 ? 0.6 : -0.6);
                const s = 1 + Math.sin(elapsed * 3.0) * 0.04;
                r.scale.set(s, s, 1);
            });

            // Twinkling sunlit puddle sparkle glints across both Base Plazas
            for (let i = 0; i < sparkleAnchors.length; i++) {
                const sp = sparkleAnchors[i];
                const pulse = 0.45 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(elapsed * 3.8 + sp.phase), 2.0);
                dummy.position.set(sp.x, 0.24 + Math.sin(elapsed * 2.5 + sp.phase) * 0.08, sp.z);
                dummy.rotation.set(0, elapsed * 2.2 + sp.phase, 0);
                dummy.scale.set(pulse * 0.72, pulse * 1.45, pulse * 0.72);
                dummy.updateMatrix();
                plazaSparkleMesh.setMatrixAt(i, dummy.matrix);
            }
            plazaSparkleMesh.instanceMatrix.needsUpdate = true;

            for (const c of cloudShadows) {
                c.cl.position.x += dt * c.spd;
                if (c.cl.position.x > 165) c.cl.position.x = -165;
                c.sh.position.x = c.cl.position.x - 8;
                c.sh.position.z = c.cl.position.z - 8;
            }

            for (let i = 0; i < leafCount; i++) {
                const lf = leafData[i];
                lf.oy -= lf.vy * dt;
                if (lf.oy < 0.15) lf.oy = 9.5 + (i % 4);
                const wx = focusX + lf.ox + Math.sin(elapsed * 1.4 + lf.phase) * 2.6;
                const wz = focusZ + lf.oz + Math.cos(elapsed * 1.1 + lf.phase) * 2.0;
                dummy.position.set(wx, lf.oy, wz);
                dummy.rotation.set(elapsed * lf.spin, elapsed * lf.spin * 0.7, Math.sin(elapsed * 2 + lf.phase));
                dummy.scale.setScalar(1.0);
                dummy.updateMatrix();
                leafMesh.setMatrixAt(i, dummy.matrix);
            }
            leafMesh.instanceMatrix.needsUpdate = true;

            for (const bf of butterflies) {
                const a = elapsed * 0.9 + bf.phase;
                bf.g.position.set(
                    focusX + bf.ox + Math.cos(a) * bf.rad,
                    1.35 + Math.sin(elapsed * 3.6 + bf.phase) * 0.45,
                    focusZ + bf.oz + Math.sin(a * 1.2) * bf.rad
                );
                bf.g.rotation.y = -a;
                const fl = Math.sin(elapsed * 18 + bf.phase) * 0.85;
                bf.wL.rotation.y = fl;
                bf.wR.rotation.y = -fl;
            }

            splashCooldown = Math.max(0, splashCooldown - dt);
            let bushDirty = false;
            for (let b = 0; b < BUSHES.length; b++) {
                if (bushWobble[b] > 0.01) { bushWobble[b] *= Math.max(0, 1 - dt * 4.5); bushDirty = true; }
            }
            if (units && units.length) {
                for (const u of units) {
                    if (!u || !u.moving) continue;
                    const onBridge = Math.hypot(u.x, u.z) < 16.5;
                    if (!onBridge && splashCooldown <= 0 && getBiomeAt(u.x, u.z) === 'river') {
                        this.spawnWaterSplash(u.x, u.z);
                        splashCooldown = 0.22;
                    }
                    for (let b = 0; b < BUSHES.length; b++) {
                        const bp = BUSHES[b];
                        if (Math.hypot(u.x - bp.x, u.z - bp.z) <= bp.r) {
                            bushWobble[b] = 1.0;
                            bushDirty = true;
                        }
                    }
                }
            }
            if (bushDirty) {
                bushFronds.forEach((p, idx) => {
                    const w = bushWobble[p.bushId];
                    const sxz = 1.05 + Math.sin(elapsed * 22 + idx) * 0.16 * w;
                    const sy = 1.0 - Math.sin(elapsed * 22 + idx) * 0.12 * w;
                    dummy.position.set(p.x, 0.0, p.z);
                    dummy.rotation.set(0, p.rot, 0);
                    dummy.scale.set(p.sc * sxz, p.sc * sy, p.sc * sxz);
                    dummy.updateMatrix();
                    bushPair.main.setMatrixAt(idx, dummy.matrix);
                });
                bushPair.main.instanceMatrix.needsUpdate = true;
            }

            for (const sp of splashPool) {
                if (sp.age >= sp.life) continue;
                sp.age += dt;
                const t = sp.age / sp.life;
                if (t >= 1) { sp.mesh.visible = false; continue; }
                sp.mesh.scale.setScalar(0.35 + t * 2.1);
                sp.mat.opacity = (1 - t) * 0.85;
            }
        },
        dispose() {
            scene.remove(root);
            groundTex.dispose();
            detailTex.dispose();
            waterMat.dispose();
            bridgeTex.dispose();
            shadowTex.dispose();
            barkTex.dispose();
            cherryBarkTex.dispose();
            oakLeafTex.dispose();
            pineLeafTex.dispose();
            sakuraLeafTex.dispose();
            bushLeafTex.dispose();
            plazaBlueTex.dispose();
            plazaRedTex.dispose();
            fountainBasinBlueTex.dispose();
            fountainBasinRedTex.dispose();
            crateTex.dispose();
            barrelTex.dispose();
            bannerTex.dispose();
            Object.values(campTexCache).forEach(t => t.dispose());
            root.traverse(obj => {
                if (obj.geometry) obj.geometry.dispose();
                if (obj.material) {
                    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
                    mats.forEach(m => m.dispose());
                }
            });
        }
    };
}
