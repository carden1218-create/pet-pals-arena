import { MOBA_SIZE, MOBA_HALF } from './moba_layout.js';

/**
 * 萌宠决斗场 · Pet Pals Arena — MOBA Interactive Minimap (§4)
 * Light parchment + dark crayon border, fog of war, towers, minions, camps, pings, and drag free-look.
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
        return [
            ((wx + MOBA_HALF) / MOBA_SIZE) * size,
            ((wz + MOBA_HALF) / MOBA_SIZE) * size
        ];
    }

    _toWorld(clientX, clientY) {
        const rect = this.canvas.getBoundingClientRect();
        const nx = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
        const ny = Math.max(0, Math.min(1, (clientY - rect.top) / Math.max(1, rect.height)));
        return {
            x: nx * MOBA_SIZE - MOBA_HALF,
            z: ny * MOBA_SIZE - MOBA_HALF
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

    render(snap, mySlot, camFocus, elapsed = 0) {
        if (!this.ctx || !snap || snap.type !== 'moba') return;
        const ctx = this.ctx;
        const S = this.canvas.width;
        const myP = snap.players?.[mySlot];
        const myTeam = myP ? myP.team : 0;

        ctx.clearRect(0, 0, S, S);

        // 1. Baked terrain map backing
        if (this.terrainCanvas) {
            ctx.drawImage(this.terrainCanvas, 0, 0, S, S);
        } else {
            ctx.fillStyle = '#e8e2c4';
            ctx.fillRect(0, 0, S, S);
        }

        // 2. Fog of War mask (darken unseen areas, punch out allied vision circles!)
        const fctx = this.fogCtx;
        const FS = this.fogCanvas.width;
        fctx.globalCompositeOperation = 'source-over';
        fctx.clearRect(0, 0, FS, FS);
        fctx.fillStyle = 'rgba(32, 26, 48, 0.42)';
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
            if (p && p.alive && p.team === myTeam) punch(p.x, p.z, 19.0);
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
                ctx.strokeStyle = '#2a1f36';
                ctx.lineWidth = 2;
                ctx.beginPath(); ctx.arc(cx, cy, rad, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            } else if (c.respawnLeft > 0 && c.respawnLeft <= 180) {
                ctx.fillStyle = 'rgba(255,249,235,0.88)';
                ctx.font = '900 11px "Fredoka", sans-serif';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.strokeStyle = '#2a1f36';
                ctx.lineWidth = 3;
                ctx.strokeText(`${c.respawnLeft}`, cx, cy);
                ctx.fillText(`${c.respawnLeft}`, cx, cy);
            }
        });

        // 4. Towers & Crystals
        (snap.towers || []).forEach(tw => {
            const [tx, ty] = this._toCanvas(tw.x, tw.z, S);
            if (!tw.alive) {
                ctx.strokeStyle = 'rgba(42,31,54,0.45)';
                ctx.lineWidth = 2;
                ctx.beginPath(); ctx.moveTo(tx - 3, ty - 3); ctx.lineTo(tx + 3, ty + 3);
                ctx.moveTo(tx + 3, ty - 3); ctx.lineTo(tx - 3, ty + 3); ctx.stroke();
                return;
            }
            ctx.fillStyle = tw.team === 0 ? '#38a8ff' : '#ff5a6e';
            ctx.strokeStyle = '#2a1f36';
            ctx.lineWidth = 2.2;
            if (tw.tier === 'crystal') {
                ctx.beginPath();
                ctx.moveTo(tx, ty - 8); ctx.lineTo(tx + 8, ty); ctx.lineTo(tx, ty + 8); ctx.lineTo(tx - 8, ty);
                ctx.closePath(); ctx.fill(); ctx.stroke();
            } else {
                ctx.beginPath();
                ctx.rect(tx - 4.5, ty - 4.5, 9, 9);
                ctx.fill(); ctx.stroke();
            }
        });

        // 5. Minion dots
        (snap.minions || []).forEach(m => {
            const [mx, my] = this._toCanvas(m.x, m.z, S);
            ctx.fillStyle = m.team === 0 ? '#68d4ff' : '#ff7b8e';
            ctx.beginPath(); ctx.arc(mx, my, m.kind === 'super' || m.kind === 'cannon' ? 3.2 : 2.2, 0, Math.PI * 2); ctx.fill();
        });

        // 6. Heroes (visible enemies, allies, and big own pet icon)
        (snap.players || []).forEach(p => {
            if (!p || !p.alive || !p.visible) return;
            const [px, py] = this._toCanvas(p.x, p.z, S);
            const isMe = p.slot === mySlot;
            const r = isMe ? 8.5 : 6;
            ctx.fillStyle = isMe ? '#ffe44a' : (p.team === myTeam ? '#48e878' : '#ff4464');
            ctx.strokeStyle = '#2a1f36';
            ctx.lineWidth = isMe ? 3 : 2.2;
            ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            if (isMe) {
                ctx.fillStyle = '#2a1f36';
                ctx.beginPath(); ctx.arc(px, py, 2.5, 0, Math.PI * 2); ctx.fill();
            }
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

        // 8. Camera Viewport Box
        if (camFocus) {
            const [cx, cy] = this._toCanvas(camFocus.x, camFocus.z, S);
            const bw = (28 / MOBA_SIZE) * S;
            const bh = (20 / MOBA_SIZE) * S;
            ctx.strokeStyle = '#fffdf5';
            ctx.lineWidth = 2;
            ctx.strokeRect(cx - bw / 2, cy - bh / 2, bw, bh);
        }
    }
}

export { PING_META };
