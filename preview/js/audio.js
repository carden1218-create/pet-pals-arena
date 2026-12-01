/**
 * 萌宠决斗场 · Pet Pals Arena — Soft, Throttled Web Audio Engine
 * - Lower master volume (~40% down, default 0.36), SFX bus lower than music bus
 * - Master DynamicsCompressorNode limiter (zero clipping / ear fatigue)
 * - Per-sound throttle (max 1 per 80ms) + max 6 concurrent voices
 * - Distance attenuation for off-screen / far units (minions, towers)
 * - Soft low-pass filtered tones (zero harsh high-pitched or constant loops; minion hits very quiet)
 * - Mute + Master/SFX/Music sliders persisted in localStorage
 */

const LS_KEY = 'ppa-audio-cfg-v1';

const DEFAULT_CFG = {
    muted: false,
    master: 0.36, // ~40% lower than full-scale loud defaults
    sfx: 0.58,    // SFX bus lower than music
    music: 0.72
};

export class GameAudio {
    constructor() {
        this.cfg = this._loadCfg();
        this.ctx = null;
        this.masterGain = null;
        this.sfxGain = null;
        this.musicGain = null;
        this.compressor = null;
        this.unlocked = false;

        this.activeVoices = 0;
        this.maxVoices = 6;
        this.lastPlayed = new Map(); // soundId -> timestamp ms
        this.minThrottleMs = 80;
        this.listener = { x: 0, z: 0 };
        this._musicTimer = null;
        this._musicStep = 0;
    }

    _loadCfg() {
        try {
            const raw = localStorage.getItem(LS_KEY);
            if (!raw) return { ...DEFAULT_CFG };
            const parsed = JSON.parse(raw);
            return {
                muted: !!parsed.muted,
                master: Number.isFinite(parsed.master) ? Math.max(0, Math.min(1, parsed.master)) : DEFAULT_CFG.master,
                sfx: Number.isFinite(parsed.sfx) ? Math.max(0, Math.min(1, parsed.sfx)) : DEFAULT_CFG.sfx,
                music: Number.isFinite(parsed.music) ? Math.max(0, Math.min(1, parsed.music)) : DEFAULT_CFG.music
            };
        } catch {
            return { ...DEFAULT_CFG };
        }
    }

    _saveCfg() {
        try { localStorage.setItem(LS_KEY, JSON.stringify(this.cfg)); } catch {}
    }

    unlock() {
        if (this.unlocked && this.ctx) {
            if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
            return;
        }
        try {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (!AC) return;
            this.ctx = new AC();
            this.compressor = this.ctx.createDynamicsCompressor();
            this.compressor.threshold.value = -16;
            this.compressor.knee.value = 14;
            this.compressor.ratio.value = 8;
            this.compressor.attack.value = 0.004;
            this.compressor.release.value = 0.14;

            this.masterGain = this.ctx.createGain();
            this.sfxGain = this.ctx.createGain();
            this.musicGain = this.ctx.createGain();

            this.sfxGain.connect(this.masterGain);
            this.musicGain.connect(this.masterGain);
            this.masterGain.connect(this.compressor);
            this.compressor.connect(this.ctx.destination);

            this.unlocked = true;
            this._applyGains();
            if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
        } catch {}
    }

    _applyGains() {
        if (!this.ctx || !this.masterGain) return;
        const now = this.ctx.currentTime;
        const m = this.cfg.muted ? 0 : this.cfg.master * 0.60; // extra 40% ceiling headroom
        this.masterGain.gain.setTargetAtTime(m, now, 0.02);
        this.sfxGain.gain.setTargetAtTime(this.cfg.sfx * 0.65, now, 0.02);
        this.musicGain.gain.setTargetAtTime(this.cfg.music * 0.85, now, 0.02);
    }

    setMuted(v) { this.cfg.muted = !!v; this._saveCfg(); this._applyGains(); }
    setMaster(v) { this.cfg.master = Math.max(0, Math.min(1, Number(v) || 0)); this._saveCfg(); this._applyGains(); }
    setSfx(v) { this.cfg.sfx = Math.max(0, Math.min(1, Number(v) || 0)); this._saveCfg(); this._applyGains(); }
    setMusic(v) { this.cfg.music = Math.max(0, Math.min(1, Number(v) || 0)); this._saveCfg(); this._applyGains(); }
    setListener(x, z) { this.listener.x = x || 0; this.listener.z = z || 0; }

    /** Distance attenuation: full inside 12u, smooth falloff to 0 at 36u (off-screen/far units silent!) */
    _distGain(wx, wz) {
        if (wx === undefined || wz === undefined) return 1.0;
        const d = Math.hypot(wx - this.listener.x, wz - this.listener.z);
        if (d <= 12) return 1.0;
        if (d >= 36) return 0.0;
        const t = 1 - (d - 12) / 24;
        return t * t;
    }

    playSfx(kind, opts = {}) {
        if (this.cfg.muted || !this.ctx || this.ctx.state !== 'running') return;
        const nowMs = performance.now();
        const throttleMs = opts.throttleMs ?? this.minThrottleMs;
        const prev = this.lastPlayed.get(kind) || 0;
        if (nowMs - prev < throttleMs) return;
        if (this.activeVoices >= this.maxVoices) return;

        const atten = this._distGain(opts.x, opts.z);
        if (atten <= 0.03) return;

        this.lastPlayed.set(kind, nowMs);
        this.activeVoices++;

        const ctx = this.ctx;
        const t0 = ctx.currentTime;
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 1150; // Soft warm tone — never harsh or piercing!
        filter.Q.value = 0.7;

        const env = ctx.createGain();
        env.connect(filter);
        filter.connect(this.sfxGain);

        const osc = ctx.createOscillator();
        osc.connect(env);

        let dur = 0.11;
        let peak = 0.24 * atten;
        let fStart = 340, fEnd = 190, wave = 'triangle';

        switch (kind) {
            case 'minionHit':
                // Very quiet soft tap so minion waves never create noise spam
                dur = 0.055; peak = 0.06 * atten; fStart = 240; fEnd = 140; wave = 'sine';
                filter.frequency.value = 720;
                break;
            case 'towerShot':
                dur = 0.12; peak = 0.12 * atten; fStart = 320; fEnd = 160; wave = 'triangle';
                filter.frequency.value = 880;
                break;
            case 'hit':
                dur = 0.095; peak = 0.20 * atten; fStart = 280; fEnd = 115; wave = 'triangle';
                break;
            case 'crit':
                dur = 0.14; peak = 0.26 * atten; fStart = 420; fEnd = 165; wave = 'triangle';
                filter.frequency.value = 1300;
                break;
            case 'cast':
                dur = 0.11; peak = 0.16 * atten; fStart = 360; fEnd = 520; wave = 'sine';
                break;
            case 'ult':
            case 'summon':
                dur = 0.26; peak = 0.28 * atten; fStart = 220; fEnd = 88; wave = 'triangle';
                filter.frequency.value = 960;
                break;
            case 'ko':
            case 'towerDown':
                dur = 0.30; peak = 0.26 * atten; fStart = 300; fEnd = 96; wave = 'sine';
                break;
            case 'levelUp':
            case 'equip':
                dur = 0.18; peak = 0.18; fStart = 440; fEnd = 660; wave = 'sine';
                filter.frequency.value = 1350;
                break;
            case 'ping':
                dur = 0.12; peak = 0.14; fStart = 520; fEnd = 620; wave = 'sine';
                filter.frequency.value = 1200;
                break;
            default:
                dur = 0.09; peak = 0.14 * atten; fStart = 320; fEnd = 220; wave = 'sine';
                break;
        }

        osc.type = wave;
        osc.frequency.setValueAtTime(fStart, t0);
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, fEnd), t0 + dur);

        env.gain.setValueAtTime(0.0001, t0);
        env.gain.linearRampToValueAtTime(Math.max(0.0002, peak), t0 + 0.01);
        env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

        osc.onended = () => {
            this.activeVoices = Math.max(0, this.activeVoices - 1);
            try { osc.disconnect(); env.disconnect(); filter.disconnect(); } catch {}
        };
        osc.start(t0);
        osc.stop(t0 + dur + 0.015);
    }
}
