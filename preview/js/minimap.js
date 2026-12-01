import { MOBA_SIZE, MOBA_HALF } from './moba_layout.js';

/**
 * 萌宠决斗场 · Pet Pals Arena — MOBA Interactive Minimap (§4 + Art Review 6 Wayfinding)
 * Comic ink border, fog of war, lane direction chevrons, turret & crystal icons,
 * live player position + crisp facing arrow + vision cone, pings, and drag free-look.
 */

const PING_META = {
    attack:  { col: '#ff4242', zh: '进攻!', en: 'ATTACK!' },
    retreat: { col: '#ffb81c', zh: '撤退!', en: 'RETREAT!' },
    omw:     { col: '#28c76f', zh: '赶来!', en: 'ON MY WAY!' }
};

export class MobaMinimap {
    constructor(opts = {}) {
        this.wrap = document.getElementById('moba-minimap-wrap');
        this.canvas = document.getElementById('moba-minimap');
        this.ctx = this.canvas ? this.canvas.getContext('2d') : null;
        this.fogCanvas = document.createElement('canvas');
        this.fogCanvas.width = this.fogCanvas.height = 256;
        this.fogCtx = this.fogCanvas.getContext('2d');

        this.terrainCanvas = null;
        this.pingKind = 'attack';
        this.myTeam = 0;
        this.onPing = opts.onPing || (() => {});
        this.onFreeLook = opts.onFreeLook || (() => {});
        this.onFreeLookEnd = opts.onFreeLookEnd || (() => {});

        this._drag = { active: false, pointerId: null, startX: 0, startY: 0, moved: false };
        this._bind();
    }

    setTerrainCanvas(srcCanvas) {
        this.terrainCanvas = srcCanvas;
    }

    show(visible) {
        if (this.wrap) this.wrap.classList.toggle('hidden', !visible);
    }

    _toCanvas(wx, wz, size) {
        const flip = this.myTeam === 1 ? -1 : 1;
        return [
            ((wx * flip + MOBA_HALF) / MOBA_SIZE) * size,
            ((wz * flip + MOBA_HALF) / MOBA_SIZE) * size
        ];
    }

    _toWorld(clientX, clientY) {
        const rect = this.canvas.getBoundingClientRect();
        const nx = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
        const ny = Math.max(0, Math.min(1, (clientY - rect.top) / Math.max(1, rect.height)));
        const flip = this.myTeam === 1 ? -1 : 1;
        return {
            x: (nx * MOBA_SIZE - MOBA_HALF) * flip,
            z: (ny * MOBA_SIZE - MOBA_HALF) * flip
        };
    }

    _bind() {
        if (!this.canvas) return;
        this.canvas.addEventListener('pointerdown', (e) => {
            e.preventDefault();
            e.stopPropagation();
            this.canvas.setPointerCapture?.(e.pointerId);
            this._drag = { active: true, pointerId: e.pointerId, startX: e.clientX, startY: e.clientY, moved: false };
        });
        this.canvas.addEventListener('pointermove', (e) => {
            if (!this._drag.active || this._drag.pointerId !== e.pointerId) return;
            const d = Math.hypot(e.clientX - this._drag.startX, e.clientY - this._drag.startY);
            if (d >= 7) {
                this._drag.moved = true;
                const w = this._toWorld(e.clientX, e.clientY);
                this.onFreeLook(w.x, w.z);
            }
        });
        const endDrag = (e) => {
            if (!this._drag.active || this._drag.pointerId !== e.pointerId) return;
            const wasMoved = this._drag.moved;
            this._drag.active = false;
            this._drag.pointerId = null;
            if (wasMoved) {
                this.onFreeLookEnd();
            } else {
                const w = this._toWorld(e.clientX, e.clientY);
                this.onPing(this.pingKind, w.x, w.z);
            }
        };
        this.canvas.addEventListener('pointerup', endDrag);
        this.canvas.addEventListener('pointercancel', endDrag);

        document.querySelectorAll('.mm-ping-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.pingKind = btn.dataset.ping || 'attack';
                document.querySelectorAll('.mm-ping-btn').forEach(b => b.classList.toggle('active', b === btn));
            });
        });
    }

    _drawTowerIcon(ctx, tx, ty, teamColor, isCrystal) {
        ctx.save();
        ctx.translate(tx, ty);
        ctx.scale(0.84, 0.84);
        ctx.strokeStyle = '#100e14';
        ctx.lineJoin = 'round';
        if (isCrystal) {
            // High-contrast Faceted Crystal Shield-Star emblem w/ bright white outer halo
            ctx.beginPath();
            ctx.moveTo(0, -12.5);
            ctx.lineTo(10.0, -3.2);
            ctx.lineTo(7.4, 10.8);
            ctx.lineTo(0, 13.0);
            ctx.lineTo(-7.4, 10.8);
            ctx.lineTo(-10.0, -3.2);
            ctx.closePath();
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 4.6;
            ctx.stroke();
            ctx.fillStyle = teamColor;
            ctx.strokeStyle = '#100e14';
            ctx.lineWidth = 2.6;
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.moveTo(0, -6.4);
            ctx.lineTo(4.4, 0.6);
            ctx.lineTo(0, 6.4);
            ctx.lineTo(-4.4, 0.6);
            ctx.closePath();
            ctx.fill();
        } else {
            // Unmistakable high-contrast comic castle-turret icon (crisp white halo + dark ink + battlements)
            ctx.beginPath();
            ctx.moveTo(-6.6, 7.0);
            ctx.lineTo(-5.2, -3.0);
            ctx.lineTo(-6.6, -3.0);
            ctx.lineTo(-6.6, -7.8);
            ctx.lineTo(-3.0, -7.8);
            ctx.lineTo(-3.0, -5.4);
            ctx.lineTo(-1.4, -5.4);
            ctx.lineTo(-1.4, -7.8);
            ctx.lineTo(1.4, -7.8);
            ctx.lineTo(1.4, -5.4);
            ctx.lineTo(3.0, -5.4);
            ctx.lineTo(3.0, -7.8);
            ctx.lineTo(6.6, -7.8);
            ctx.lineTo(6.6, -3.0);
            ctx.lineTo(5.2, -3.0);
            ctx.lineTo(6.6, 7.0);
            ctx.closePath();
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
            ctx.lineWidth = 4.2;
            ctx.stroke();
            ctx.fillStyle = teamColor;
            ctx.strokeStyle = '#100e14';
            ctx.lineWidth = 2.2;
            ctx.fill();
            ctx.stroke();
            // Bright turret gem glint
            ctx.fillStyle = '#fffce0';
            ctx.beginPath();
            ctx.arc(0, 0.8, 2.3, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
    }

    render(snap, mySlot, camFocus, elapsed = 0, localMe = null, viewFootprint = null) {
        if (!this.ctx || !snap || snap.type !== 'moba') return;
        const ctx = this.ctx;
        const S = this.canvas.width;
        const myP = snap.players?.[mySlot];
        const myTeam = myP ? myP.team : 0;
        this.myTeam = myTeam;

        ctx.clearRect(0, 0, S, S);

        // 1. Baked terrain map backing (mirrored 180° for Team 1 so YOUR base is always bottom-left!)
        if (this.terrainCanvas) {
            if (myTeam === 1) {
                ctx.save();
                ctx.translate(S, S);
                ctx.rotate(Math.PI);
                ctx.drawImage(this.terrainCanvas, 0, 0, S, S);
                ctx.restore();
            } else {
                ctx.drawImage(this.terrainCanvas, 0, 0, S, S);
            }
        } else {
            ctx.fillStyle = '#e8e2c4';
            ctx.fillRect(0, 0, S, S);
        }

        // 1b. Subtle directional lane chevrons pointing from own base (bottom-left) -> enemy base (top-right)
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 244, 180, 0.72)';
        ctx.lineWidth = 2.0;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        const laneMarks = [
            // Mid lane progression
            [-78, 78, 1, -1], [-18, 18, 1, -1], [54, -54, 1, -1],
            // Top lane progression
            [-124, 52, 0, -1], [-124, -56, 0, -1], [-56, -124, 1, 0], [52, -124, 1, 0],
            // Bot lane progression
            [-52, 124, 1, 0], [56, 124, 1, 0], [124, 56, 0, -1], [124, -52, 0, -1]
        ];
        for (const [wx, wz, dx, dz] of laneMarks) {
            const [mx, my] = this._toCanvas(wx, wz, S);
            // Own base is always bottom-left & enemy top-right on the minimap canvas
            const ang = Math.atan2(dz, dx);
            ctx.save();
            ctx.translate(mx, my);
            ctx.rotate(ang);
            ctx.beginPath();
            ctx.moveTo(-3.2, -3.6);
            ctx.lineTo(2.4, 0);
            ctx.lineTo(-3.2, 3.6);
            ctx.stroke();
            ctx.restore();
        }
        ctx.restore();

        // 2. Fog of War mask (darken unseen areas, punch out allied vision circles!)
        const fctx = this.fogCtx;
        const FS = this.fogCanvas.width;
        fctx.globalCompositeOperation = 'source-over';
        fctx.clearRect(0, 0, FS, FS);
        fctx.fillStyle = 'rgba(32, 26, 48, 0.36)';
        fctx.fillRect(0, 0, FS, FS);

        fctx.globalCompositeOperation = 'destination-out';
        const punch = (wx, wz, wr) => {
            const [px, py] = this._toCanvas(wx, wz, FS);
            const pr = (wr / MOBA_SIZE) * FS;
            const g = fctx.createRadialGradient(px, py, pr * 0.45, px, py, pr);
            g.addColorStop(0, 'rgba(0,0,0,1)');
            g.addColorStop(1, 'rgba(0,0,0,0)');
            fctx.fillStyle = g;
            fctx.beginPath(); fctx.arc(px, py, pr, 0, Math.PI * 2); fctx.fill();
        };

        (snap.players || []).forEach(p => {
            if (p && p.alive && p.team === myTeam) {
                const useLocal = p.slot === mySlot && localMe;
                punch(useLocal ? localMe.x : p.x, useLocal ? localMe.z : p.z, 19.5);
            }
        });
        (snap.towers || []).forEach(tw => {
            if (tw.alive && tw.team === myTeam) punch(tw.x, tw.z, 17.5);
        });
        (snap.minions || []).forEach(m => {
            if (m.team === myTeam) punch(m.x, m.z, 10.5);
        });
        (snap.drones || []).forEach(dr => {
            if (dr.team === myTeam) punch(dr.x, dr.z, dr.visionR || 18.0);
        });
        fctx.globalCompositeOperation = 'source-over';
        ctx.drawImage(this.fogCanvas, 0, 0, S, S);

        // 3. Jungle Camps (alive icons + respawn countdowns)
        const campColor = {
            epic: '#2ee6ff', red: '#ff4b2b', blue: '#38a8ff',
            wolf: '#a864ff', golem: '#72d852', raptor: '#ff9628', crab: '#ffe038'
        };
        (snap.camps || []).forEach(c => {
            const [cx, cy] = this._toCanvas(c.x, c.z, S);
            if (c.alive) {
                const rad = c.kind === 'epic' ? 7 : ((c.kind === 'red' || c.kind === 'blue') ? 5.5 : 4.2);
                ctx.fillStyle = campColor[c.kind] || '#ffd84a';
                ctx.strokeStyle = '#141218';
                ctx.lineWidth = 2;
                ctx.beginPath(); ctx.arc(cx, cy, rad, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            } else if (c.respawnLeft > 0 && c.respawnLeft <= 180) {
                ctx.fillStyle = 'rgba(255,249,235,0.88)';
                ctx.font = '900 11px "Fredoka", sans-serif';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.strokeStyle = '#141218';
                ctx.lineWidth = 3;
                ctx.strokeText(`${c.respawnLeft}`, cx, cy);
                ctx.fillText(`${c.respawnLeft}`, cx, cy);
            }
        });

        // 4. Crisp Tower Icons & Base Crystals
        (snap.towers || []).forEach(tw => {
            const [tx, ty] = this._toCanvas(tw.x, tw.z, S);
            if (!tw.alive) {
                ctx.strokeStyle = 'rgba(24,18,32,0.52)';
                ctx.lineWidth = 2.2;
                ctx.beginPath(); ctx.moveTo(tx - 3.5, ty - 3.5); ctx.lineTo(tx + 3.5, ty + 3.5);
                ctx.moveTo(tx + 3.5, ty - 3.5); ctx.lineTo(tx - 3.5, ty + 3.5); ctx.stroke();
                return;
            }
            const col = tw.team === 0 ? '#2ca4ff' : '#ff4c62';
            this._drawTowerIcon(ctx, tx, ty, col, tw.tier === 'crystal');
        });

        // 5. Minion dots
        (snap.minions || []).forEach(m => {
            const [mx, my] = this._toCanvas(m.x, m.z, S);
            ctx.fillStyle = m.team === 0 ? '#68d4ff' : '#ff7b8e';
            ctx.beginPath(); ctx.arc(mx, my, m.kind === 'super' || m.kind === 'cannon' ? 3.2 : 2.2, 0, Math.PI * 2); ctx.fill();
        });

        // 6. Heroes (visible enemies, allies, and own pet with live position + bold facing arrow!)
        let meDraw = null;
        (snap.players || []).forEach(p => {
            if (!p || !p.alive || !p.visible) return;
            const isMe = p.slot === mySlot;
            if (isMe) {
                meDraw = {
                    x: localMe ? localMe.x : p.x,
                    z: localMe ? localMe.z : p.z,
                    ry: (localMe && Number.isFinite(localMe.ry)) ? localMe.ry : (p.ry ?? 0)
                };
                return;
            }
            const [px, py] = this._toCanvas(p.x, p.z, S);
            ctx.fillStyle = p.team === myTeam ? '#48e878' : '#ff4464';
            ctx.strokeStyle = '#141218';
            ctx.lineWidth = 2.2;
            ctx.beginPath(); ctx.arc(px, py, 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        });

        // 7. Animated Ping Ripples
        (snap.pings || []).forEach(pg => {
            const [px, py] = this._toCanvas(pg.x, pg.z, S);
            const meta = PING_META[pg.kind] || PING_META.attack;
            const pulse = (elapsed * 2.2) % 1;
            ctx.strokeStyle = meta.col;
            ctx.lineWidth = 3;
            ctx.globalAlpha = 1 - pulse;
            ctx.beginPath(); ctx.arc(px, py, 5 + pulse * 18, 0, Math.PI * 2); ctx.stroke();
            ctx.globalAlpha = 1;
            ctx.fillStyle = meta.col;
            ctx.beginPath(); ctx.arc(px, py, 4, 0, Math.PI * 2); ctx.fill();
        });

        // 8. Accurate Camera Viewport Box (drawn UNDER own player marker so player icon & arrow always read #1!)
        if (camFocus) {
            const [cx, cy] = this._toCanvas(camFocus.x, camFocus.z, S);
            const fw = viewFootprint?.w || 42;
            const fh = viewFootprint?.h || 30;
            const bw = (fw / MOBA_SIZE) * S;
            const bh = (fh / MOBA_SIZE) * S;
            ctx.strokeStyle = 'rgba(20, 18, 24, 0.72)';
            ctx.lineWidth = 3.6;
            ctx.strokeRect(cx - bw / 2, cy - bh / 2, bw, bh);
            ctx.strokeStyle = '#fffdf5';
            ctx.lineWidth = 1.8;
            ctx.strokeRect(cx - bw / 2, cy - bh / 2, bw, bh);
        }

        // 9. Own Player Marker ON TOP OF EVERYTHING — clearly the BIGGEST, boldest, high-contrast outlined icon + obvious facing arrow (readable even at phone 108px scale!)
        if (meDraw) {
            const [px, py] = this._toCanvas(meDraw.x, meDraw.z, S);
            const flip = myTeam === 1 ? -1 : 1;
            const fx = Math.sin(meDraw.ry) * flip;
            const fy = Math.cos(meDraw.ry) * flip;
            const ang = Math.atan2(fy, fx);

            ctx.save();
            ctx.translate(px, py);
            ctx.rotate(ang);

            // Luminous forward facing vision wedge so heading pops instantly at phone scale
            const coneG = ctx.createRadialGradient(0, 0, 8, 0, 0, 56);
            coneG.addColorStop(0, 'rgba(255, 248, 92, 0.92)');
            coneG.addColorStop(0.58, 'rgba(255, 234, 48, 0.46)');
            coneG.addColorStop(1, 'rgba(255, 234, 48, 0.0)');
            ctx.fillStyle = coneG;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.arc(0, 0, 56, -0.58, 0.58);
            ctx.closePath();
            ctx.fill();

            // MASSIVE high-contrast facing arrow (black outer rim -> pure white halo -> pure black ink -> electric gold fill!)
            ctx.beginPath();
            ctx.moveTo(39.0, 0);
            ctx.lineTo(8.5, -18.0);
            ctx.lineTo(14.5, 0);
            ctx.lineTo(8.5, 18.0);
            ctx.closePath();
            ctx.lineJoin = 'round';
            ctx.strokeStyle = '#09080c';
            ctx.lineWidth = 13.0;
            ctx.stroke();
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 8.4;
            ctx.stroke();
            ctx.fillStyle = '#ffeb1a';
            ctx.strokeStyle = '#09080c';
            ctx.lineWidth = 3.8;
            ctx.fill();
            ctx.stroke();

            // Triple-contrast outer ring around player disc (black rim + thick white halo + bold electric-gold disc)
            ctx.fillStyle = '#09080c';
            ctx.beginPath();
            ctx.arc(0, 0, 19.2, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(0, 0, 16.4, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#ffeb1a';
            ctx.strokeStyle = '#09080c';
            ctx.lineWidth = 4.0;
            ctx.beginPath();
            ctx.arc(0, 0, 12.6, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            // Crisp dark pinpoint center dot
            ctx.fillStyle = '#09080c';
            ctx.beginPath();
            ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }
    }
}

export { PING_META };
