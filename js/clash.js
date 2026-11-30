/**
 * M4: Body Clash (对撞) — Clean Toggleable Tug-of-War Module
 * Locks two colliding pets in a head-to-head push contest with a top tug-of-war gauge.
 */

export class ClashController {
    constructor(opts = {}) {
        this.enabled = opts.enabled !== false;
        this.root = document.getElementById('clash-bar');
        this.fillMe = document.getElementById('clash-fill-me');
        this.fillOpp = document.getElementById('clash-fill-opp');
        this.marker = document.getElementById('clash-marker');
        this.timerEl = document.getElementById('clash-timer');
        this.nameMeEl = document.getElementById('clash-name-me');
        this.nameOppEl = document.getElementById('clash-name-opp');
        this.active = false;
        this._pulseTimer = null;
    }

    setEnabled(val, sim = null) {
        this.enabled = !!val;
        if (sim && typeof sim.setClashEnabled === 'function') {
            sim.setClashEnabled(this.enabled);
        }
        if (!this.enabled) {
            this.hide();
        }
        return this.enabled;
    }

    sync(clashSnap, mySlot = 0, myName = 'ME', oppName = 'OPP') {
        if (!this.root) return;
        if (!this.enabled || !clashSnap) {
            this.hide();
            return;
        }
        this.active = true;
        this.root.classList.remove('hidden');

        // progress in [-1, 1]: -1 means slot 0 winning, +1 means slot 1 winning
        const p = Math.max(-1, Math.min(1, Number(clashSnap.progress) || 0));
        const myRatio = mySlot === 0 ? (1 - p) * 0.5 : (1 + p) * 0.5;
        const pct = Math.max(6, Math.min(94, myRatio * 100));

        if (this.fillMe) this.fillMe.style.width = `${pct.toFixed(1)}%`;
        if (this.fillOpp) this.fillOpp.style.width = `${(100 - pct).toFixed(1)}%`;
        if (this.marker) this.marker.style.left = `${pct.toFixed(1)}%`;
        if (this.timerEl) this.timerEl.innerText = `${Math.max(0, clashSnap.timer || 0).toFixed(1)}s`;
        if (this.nameMeEl) this.nameMeEl.innerText = myName || 'ME';
        if (this.nameOppEl) this.nameOppEl.innerText = oppName || 'OPP';
    }

    pulse() {
        if (!this.root || !this.active) return;
        this.root.classList.add('clash-pulse');
        if (this._pulseTimer) clearTimeout(this._pulseTimer);
        this._pulseTimer = setTimeout(() => this.root?.classList.remove('clash-pulse'), 90);
    }

    hide() {
        this.active = false;
        if (this.root) this.root.classList.add('hidden');
    }
}
