import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { HEROES, HERO_ORDER, MODES, getModeCfg, t, setLang, getLang, ARENA_R, SITE_URL } from './config.js';
import { clampMobaPos, TEAM_BASES } from './moba_layout.js';
import {
    HERO_SKILL_POOLS, getHeroPoolSkill, sanitizeLoadout,
    SHOP_ITEMS, getShopItem, SHARED_SUMMONS, getSummonsForHero, getSummonDef
} from './moba_catalog.js';
import { GearVisualManager } from './gear_visuals.js';
import { Net } from './net.js';
import { createHero } from './models.js';
import { createArena } from './arena.js';
import { createMobaMap } from './moba_map.js';
import { MobaEntityRenderer } from './moba_entities.js';
import { addContactShadow } from './moba_models.js';
import { MobaMinimap, PING_META } from './minimap.js';
import { FX } from './fx.js';
import { AimIndicator } from './aim.js';
import { PickupManager } from './pickups.js';
import { ClashController } from './clash.js';
import { GameAudio } from './audio.js';
import { getSkillIconSvg, getPoolSkillIconSvg, getElementIconSvg, UI_ICONS } from './icons.js';

/**
 * 萌宠决斗场 · Pet Pals Arena — Main Controller
 * Fixed Board-Game Battle Camera + MOBA/Genshin Skill Aiming + Crayon Graphics Pipeline
 */

class App {
    constructor() {
        this.renderer = null;
        this.composer = null;
        this.fxaaPass = null;
        this.bloomPass = null;
        this.comicPass = null;
        this.scene = null;
        this.camera = null;
        this.arena = null;
        this.mobaMap = null;
        this.mobaEntities = null;
        this.minimap = null;
        this.gear = null;
        this.fx = null;
        this.aim = null;
        this.pickups = null;
        this.clashUI = null;
        this.hitstop = 0;
        this.audio = new GameAudio();
        this.net = new Net();
        this.clock = new THREE.Clock();
        this.elapsed = 0;
        this._lastMinimapT = -1;
        this._domCache = new Map();
        this._lowFpsSec = 0;
        this._smoothFps = 60;
        this._lastShakeCss = '';
        this._lastFlashAlpha = -1;
        this._lastRttTxt = '';

        this.raycaster = new THREE.Raycaster();
        this.groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
        this.mouseNdc = new THREE.Vector2(0, 0);
        this.aimState = {
            active: false,
            skill: null,
            source: null, // 'key' | 'pointer'
            startTime: 0,
            startX: 0,
            startY: 0,
            moved: false,
            pointerId: null
        };

        const params = new URLSearchParams(location.search);
        const savedZoomRaw = parseFloat(localStorage.getItem('ppa-cam-zoom'));
        const savedZoom = Number.isFinite(savedZoomRaw) ? THREE.MathUtils.clamp(savedZoomRaw, 0.52, 1.32) : 1.0;
        const initMode = getModeCfg(params.get('mode') || localStorage.getItem('ppa-mode') || 'duel').id;
        let savedLoadouts = {};
        try { savedLoadouts = JSON.parse(localStorage.getItem('ppa-loadouts') || '{}') || {}; } catch {}
        this.state = {
            screen: 'title',
            gameMode: initMode,
            loadouts: savedLoadouts,
            shopOpen: false,
            summonOpen: false,
            lastOfferSig: '',
            mySlot: 0,
            myTeam: 0,
            hostSlot: 0,
            lobby: null,
            myHeroKey: params.get('hero') || localStorage.getItem('ppa-hero') || 'chili',
            name: params.get('name') || localStorage.getItem('ppa-name') || `玩家${Math.floor(100 + Math.random() * 899)}`,
            snapshot: null,
            players: [null, null],
            input: { x: 0, z: 0, move: false, keys: new Set(), joy: { dx: 0, dz: 0, active: false }, atk_key: false },
            cam: { targetYaw: Math.PI, zoom: savedZoom, targetZoom: savedZoom, pinchDist: 0, pinchStartZoom: savedZoom, focus: { x: 0, z: 0 }, freeLook: null },
            syncCounter: 0,
            fps: 60,
            botCfg: { idle: params.get('bot') === 'idle', nextActionT: 0, reactDelay: 0.25 }
        };

        this.ui = {};
        this.init();
    }

    isPhoneViewport() {
        return Math.min(window.innerWidth, window.innerHeight) < 620 || ('ontouchstart' in window && window.innerWidth < 900);
    }

    getTargetDpr(tier = this.state.qualityTier || 'high') {
        const raw = window.devicePixelRatio || 1;
        const isPhone = this.isPhoneViewport();
        if (tier === 'low') return 1.0;
        if (tier === 'med') return Math.min(raw, isPhone ? 1.0 : 1.25);
        return Math.min(raw, isPhone ? 1.25 : 1.5);
    }

    setQualityTier(tier, savePref = false) {
        const t = (tier === 'low' || tier === 'med' || tier === 'high') ? tier : 'high';
        this.state.qualityTier = t;
        if (savePref) {
            this.state.qualityPref = t;
            try { localStorage.setItem('ppa-quality', t); } catch {}
        }
        const dpr = this.getTargetDpr(t);
        const w = window.innerWidth, h = window.innerHeight;
        if (this.renderer) {
            this.renderer.setPixelRatio(dpr);
            this.renderer.setSize(w, h);
            this.renderer.shadowMap.enabled = t !== 'low';
        }
        if (this.composer) {
            this.composer.setPixelRatio(dpr);
            this.composer.setSize(w, h);
        }
        if (this.comicPass) this.comicPass.material.uniforms['uRes'].value.set(w * dpr, h * dpr);
        if (this.fxaaPass) {
            this.fxaaPass.enabled = t === 'high';
            this.fxaaPass.material.uniforms['resolution'].value.set(1 / (w * dpr), 1 / (h * dpr));
        }
        this.mobaMap?.setQualityTier?.(t);
        this.fx?.setQualityTier?.(t);
    }

    _setText(el, val) {
        if (!el) return;
        const s = String(val);
        if (this._domCache.get(el) !== s) {
            this._domCache.set(el, s);
            el.innerText = s;
        }
    }

    async init() {
        const savedQual = (() => { try { return localStorage.getItem('ppa-quality') || 'auto'; } catch { return 'auto'; } })();
        this.state.qualityPref = savedQual;
        this.state.qualityTier = savedQual === 'auto' ? 'high' : savedQual;
        const dpr = this.getTargetDpr(this.state.qualityTier);
        this.renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('game'), antialias: !this.isPhoneViewport(), powerPreference: 'high-performance' });
        this.renderer.setPixelRatio(dpr);
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.shadowMap.enabled = this.state.qualityTier !== 'low';
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;
        // Matte printed-comic color pipeline: zero muddy filmic rolloff or bloom glow washout
        this.renderer.toneMapping = THREE.NoToneMapping;
        this.renderer.toneMappingExposure = 1.0;

        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.2, 750);

        this.arena = createArena(this.scene, this.renderer);
        this.aim = new AimIndicator(this.scene);
        this.pickups = new PickupManager(this.scene);
        this.clashUI = new ClashController({ enabled: true });
        this.gear = new GearVisualManager();
        this.minimap = new MobaMinimap({
            onPing: (kind, x, z) => { this.net.send({ t: 'ping', kind, x, z }); this._lastMinimapT = -1; },
            onFreeLook: (x, z) => { this.state.cam.freeLook = { x, z }; this._lastMinimapT = -1; },
            onFreeLookEnd: () => { this.state.cam.freeLook = null; this._lastMinimapT = -1; }
        });
        this.fx = new FX(this.scene, this.camera, {
            getHeroPos: (slot) => this.state.players[slot]?.group.position || new THREE.Vector3(),
            getHeroGroup: (slot) => this.state.players[slot]?.group,
            getHeroKey: (slot) => this.state.players[slot]?.key,
            heroColors: Object.fromEntries(Object.entries(HEROES).map(([k, v]) => [k, v.colors])),
            heroWords: Object.fromEntries(Object.entries(HEROES).map(([k, v]) => [k, v.words]))
        });
        this.fx.localSlot = this.state.mySlot;
        this.fx.setQualityTier(this.state.qualityTier);

        this.setupPostProcessing();
        this.bindUI();
        this.bindEvents();
        this.setupTitleLineup();
        this.setupQA();
        this.checkParams();
        this.loop();
    }

    setupPostProcessing() {
        try {
            const w = window.innerWidth, h = window.innerHeight;
            const dpr = this.getTargetDpr(this.state.qualityTier);
            this.composer = new EffectComposer(this.renderer);
            this.composer.setPixelRatio(dpr);
            this.composer.setSize(w, h);

            this.composer.addPass(new RenderPass(this.scene, this.camera));

            // No UnrealBloomPass — printed comic-book look is crisp & matte with bold black ink!
            this.bloomPass = null;
            this.composer.addPass(new OutputPass());

            // Printed-Comic Post Pass: subtle crisp ink-edge reinforcement + dynamic radial black speed lines on ultimates/big hits!
            const ComicPostShader = {
                uniforms: {
                    tDiffuse: { value: null },
                    uRes: { value: new THREE.Vector2(w * dpr, h * dpr) },
                    uSpeedLines: { value: 0.0 },
                    uTime: { value: 0.0 }
                },
                vertexShader: `
                    varying vec2 vUv;
                    void main() {
                        vUv = uv;
                        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                    }
                `,
                fragmentShader: `
                    uniform sampler2D tDiffuse;
                    uniform vec2 uRes;
                    uniform float uSpeedLines;
                    uniform float uTime;
                    varying vec2 vUv;

                    float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }

                    void main() {
                        vec4 src = texture2D(tDiffuse, vUv);
                        vec3 col = src.rgb;
                        vec2 px = 1.0 / uRes;

                        // Subtle Sobel luma crease reinforcement to keep interior comic lines punchy & razor sharp
                        float tl = luma(texture2D(tDiffuse, vUv + vec2(-px.x,  px.y)).rgb);
                        float tc = luma(texture2D(tDiffuse, vUv + vec2( 0.0,   px.y)).rgb);
                        float tr = luma(texture2D(tDiffuse, vUv + vec2( px.x,  px.y)).rgb);
                        float ml = luma(texture2D(tDiffuse, vUv + vec2(-px.x,  0.0 )).rgb);
                        float mr = luma(texture2D(tDiffuse, vUv + vec2( px.x,  0.0 )).rgb);
                        float bl = luma(texture2D(tDiffuse, vUv + vec2(-px.x, -px.y)).rgb);
                        float bc = luma(texture2D(tDiffuse, vUv + vec2( 0.0,  -px.y)).rgb);
                        float br = luma(texture2D(tDiffuse, vUv + vec2( px.x, -px.y)).rgb);
                        float gx = -tl - 2.0 * ml - bl + tr + 2.0 * mr + br;
                        float gy = -tl - 2.0 * tc - tr + bl + 2.0 * bc + br;
                        float edge = smoothstep(0.48, 0.84, sqrt(gx * gx + gy * gy));
                        // Bright, sunny, airy comic tone lift (lifted shadows, high clean saturation, soft highlight rolloff — NOT glaring or washed out!)
                        col = pow(max(col, vec3(0.0)), vec3(0.92)) * 1.06;
                        float l = luma(col);
                        col = mix(vec3(l), col, 1.13);
                        col *= vec3(1.015, 1.012, 0.99);
                        // Gentle top shoulder so bright highlights stay comfortable & never blow out
                        col = col - max(col - vec3(0.92), vec3(0.0)) * 0.28;
                        col = mix(col, vec3(0.05, 0.04, 0.08), edge * 0.18);

                        gl_FragColor = vec4(col, src.a);
                    }
                `
            };
            this.comicPass = new ShaderPass(ComicPostShader);
            this.composer.addPass(this.comicPass);

            this.fxaaPass = new ShaderPass(FXAAShader);
            this.fxaaPass.material.uniforms['resolution'].value.set(1 / (w * dpr), 1 / (h * dpr));
            this.composer.addPass(this.fxaaPass);
        } catch (err) {
            console.warn('Post-processing fallback to direct render:', err);
            this.composer = null;
        }
    }

    bindUI() {
        const ids = [
            'screen-title', 'screen-select', 'screen-wait', 'screen-result', 'hud',
            'name-input', 'btn-play', 'btn-lang', 'hero-cards', 'hero-detail',
            'btn-quick', 'btn-create', 'btn-join', 'join-code', 'btn-practice', 'btn-back',
            'room-code', 'btn-copy-link', 'btn-copy-code', 'wait-status', 'btn-cancel',
            'lobby-mode-badge', 'team-lobby', 'team-slots-0', 'team-slots-1',
            'btn-join-blue', 'btn-join-red', 'chk-bot-fill', 'btn-start-match',
            'moba-minimap-wrap', 'moba-stat-pill', 'moba-lv', 'moba-gold', 'moba-kda', 'moba-stealth', 'respawn-banner',
            'loadout-box', 'loadout-count', 'loadout-grid',
            'aim-cancel-zone', 'levelup-tray', 'lu-timer', 'lu-cards',
            'btn-flash', 'btn-f', 'lv-q', 'lv-r', 'lv-f', 'ult-energy-txt',
            'moba-tools', 'btn-shop', 'btn-summon', 'summon-pts-txt',
            'shop-drawer', 'shop-zone-badge', 'shop-gold-txt', 'btn-shop-close', 'shop-equipped', 'shop-grid',
            'summon-drawer', 'summon-drawer-pts', 'btn-summon-close', 'summon-list',
            'hp-me-fill', 'hp-me-num', 'hp-opp-fill', 'hp-opp-num', 'name-me', 'name-opp',
            'hud-timer', 'hud-round', 'pips-me', 'pips-opp', 'btn-atk', 'btn-q', 'btn-e', 'btn-r',
            'joy-base', 'joy-knob', 'banner', 'net-badge', 'btn-menu', 'btn-zoom-in', 'btn-zoom-out', 'result-title', 'result-score',
            'settings-drawer', 'btn-settings-close', 'btn-mute-toggle', 'sl-vol-master', 'val-vol-master',
            'sl-vol-sfx', 'val-vol-sfx', 'sl-vol-music', 'val-vol-music', 'sel-quality', 'btn-exit-match',
            'btn-rematch', 'btn-home', 'flash', 'toast-area', 'hud-me', 'hud-opp'
        ];
        ids.forEach(id => this.ui[id] = document.getElementById(id));

        // Phase 1: Mode Selector Strip
        document.querySelectorAll('.mode-pill').forEach(btn => {
            btn.classList.toggle('selected', btn.dataset.mode === this.state.gameMode);
            btn.onclick = () => this.selectGameMode(btn.dataset.mode);
        });
        if (this.ui['btn-join-blue']) this.ui['btn-join-blue'].onclick = () => this.net.send({ t: 'pickTeam', team: 0 });
        if (this.ui['btn-join-red']) this.ui['btn-join-red'].onclick = () => this.net.send({ t: 'pickTeam', team: 1 });
        if (this.ui['chk-bot-fill']) this.ui['chk-bot-fill'].onchange = (e) => this.net.send({ t: 'setBotFill', enabled: !!e.target.checked });
        if (this.ui['btn-start-match']) this.ui['btn-start-match'].onclick = () => this.net.send({ t: 'startMatch' });
        if (this.ui['btn-shop']) this.ui['btn-shop'].onclick = () => this.toggleShop();
        if (this.ui['btn-shop-close']) this.ui['btn-shop-close'].onclick = () => this.toggleShop(false);
        if (this.ui['btn-summon']) this.ui['btn-summon'].onclick = () => this.toggleSummonShop();
        if (this.ui['btn-summon-close']) this.ui['btn-summon-close'].onclick = () => this.toggleSummonShop(false);

        if (this.ui['btn-menu']) this.ui['btn-menu'].innerHTML = UI_ICONS.settings;

        this.ui['name-input'].value = this.state.name;
        this.applyLang();

        this.ui['btn-play'].onclick = () => this.showScreen('select');
        this.ui['btn-lang'].onclick = () => {
            const cur = getLang();
            setLang(cur === 'bi' ? 'zh' : (cur === 'zh' ? 'en' : 'bi'));
            this.applyLang();
        };
        this.ui['btn-back'].onclick = () => this.showScreen('title');
        this.ui['btn-practice'].onclick = () => this.startMatch('practice');
        this.ui['btn-create'].onclick = () => this.startMatch('create');
        this.ui['btn-quick'].onclick = () => this.startMatch('quick');
        this.ui['btn-join'].onclick = () => {
            const code = this.ui['join-code'].value.toUpperCase();
            if (code.length >= 4) this.startMatch('join', code);
        };
        this.ui['btn-cancel'].onclick = () => { this.net.close(); this.showScreen('select'); };
        this.ui['btn-home'].onclick = () => { this.net.close(); location.reload(); };
        this.ui['btn-rematch'].onclick = () => this.net.send({ t: 'rematch' });

        // Settings gear panel: Mute + Master/SFX/Music sliders + Quality tier + Exit
        const syncSettingsUI = () => {
            const c = this.audio.cfg;
            const muteBtn = this.ui['btn-mute-toggle'];
            if (muteBtn) {
                muteBtn.innerText = c.muted ? '🔇 已静音 MUTED' : '🔊 开启 ON';
                muteBtn.classList.toggle('muted', c.muted);
            }
            if (this.ui['sl-vol-master']) this.ui['sl-vol-master'].value = Math.round(c.master * 100);
            if (this.ui['val-vol-master']) this.ui['val-vol-master'].innerText = `${Math.round(c.master * 100)}%`;
            if (this.ui['sl-vol-sfx']) this.ui['sl-vol-sfx'].value = Math.round(c.sfx * 100);
            if (this.ui['val-vol-sfx']) this.ui['val-vol-sfx'].innerText = `${Math.round(c.sfx * 100)}%`;
            if (this.ui['sl-vol-music']) this.ui['sl-vol-music'].value = Math.round(c.music * 100);
            if (this.ui['val-vol-music']) this.ui['val-vol-music'].innerText = `${Math.round(c.music * 100)}%`;
            if (this.ui['sel-quality']) this.ui['sel-quality'].value = this.state.qualityPref || 'auto';
        };
        syncSettingsUI();
        const unlockAudio = () => this.audio.unlock();
        window.addEventListener('pointerdown', unlockAudio, { once: true, passive: true });
        window.addEventListener('keydown', unlockAudio, { once: true, passive: true });

        this.ui['btn-menu'].onclick = () => {
            this.audio.unlock();
            syncSettingsUI();
            this.ui['settings-drawer']?.classList.toggle('hidden');
        };
        if (this.ui['btn-settings-close']) this.ui['btn-settings-close'].onclick = () => this.ui['settings-drawer']?.classList.add('hidden');
        if (this.ui['btn-mute-toggle']) this.ui['btn-mute-toggle'].onclick = () => { this.audio.unlock(); this.audio.setMuted(!this.audio.cfg.muted); syncSettingsUI(); };
        if (this.ui['sl-vol-master']) this.ui['sl-vol-master'].oninput = (e) => { this.audio.unlock(); this.audio.setMaster(Number(e.target.value) / 100); syncSettingsUI(); };
        if (this.ui['sl-vol-sfx']) this.ui['sl-vol-sfx'].oninput = (e) => { this.audio.unlock(); this.audio.setSfx(Number(e.target.value) / 100); syncSettingsUI(); };
        if (this.ui['sl-vol-music']) this.ui['sl-vol-music'].oninput = (e) => { this.audio.unlock(); this.audio.setMusic(Number(e.target.value) / 100); syncSettingsUI(); };
        if (this.ui['sel-quality']) this.ui['sel-quality'].onchange = (e) => {
            const v = e.target.value;
            this.state.qualityPref = v;
            try { localStorage.setItem('ppa-quality', v); } catch {}
            this.setQualityTier(v === 'auto' ? 'high' : v, false);
        };
        if (this.ui['btn-exit-match']) this.ui['btn-exit-match'].onclick = () => { location.reload(); };
        if (this.ui['btn-zoom-in']) this.ui['btn-zoom-in'].onclick = () => this.setCamZoom(this.state.cam.targetZoom - 0.12);
        if (this.ui['btn-zoom-out']) this.ui['btn-zoom-out'].onclick = () => this.setCamZoom(this.state.cam.targetZoom + 0.12);
        this.syncZoomButtons();

        this.ui['btn-copy-code'].onclick = () => this.copyToClipboard(this.net.code, t('copied'));
        this.ui['btn-copy-link'].onclick = () => {
            const url = `${SITE_URL}?room=${this.net.code}`;
            this.copyToClipboard(url, t('copied'));
        };

        HERO_ORDER.forEach(key => {
            const h = HEROES[key];
            const card = document.createElement('div');
            card.className = `hero-card ${key === this.state.myHeroKey ? 'selected' : ''}`;
            card.dataset.hero = key;
            card.innerHTML = `
                <span class="card-elem elem-badge ${h.element}">${getElementIconSvg(h.element)}</span>
                <div class="portrait-wrap"><span class="fallback-emoji">${getElementIconSvg(h.element)}</span></div>
                <span class="name">${this.formatHeroNameHtml(h)}</span>
            `;
            card.onclick = () => this.selectHero(key);
            this.ui['hero-cards'].appendChild(card);
        });

        this.renderPortraits();

        if (!('ontouchstart' in window)) this.ui['joy-base'].style.display = 'none';
        this.selectHero(this.state.myHeroKey);
    }

    renderPortraits() {
        if (this._portraitsRendered) return;
        this._portraitsRendered = true;

        const w = 160, h = 160;
        const tempScene = new THREE.Scene();
        tempScene.background = new THREE.Color('#fff7e2');
        const tempCam = new THREE.PerspectiveCamera(38, 1, 0.1, 50);
        tempCam.position.set(0, 1.15, 2.75);
        tempCam.lookAt(0, 0.72, 0);

        tempScene.add(new THREE.HemisphereLight(0xfff8e6, 0xb8d88e, 1.25));
        const dir = new THREE.DirectionalLight(0xfff2cc, 1.55);
        dir.position.set(2.5, 4.5, 3.5);
        tempScene.add(dir);

        const prevRt = this.renderer.getRenderTarget();
        const prevSize = new THREE.Vector2();
        this.renderer.getSize(prevSize);
        const prevPixelRatio = this.renderer.getPixelRatio();
        const prevAutoClear = this.renderer.autoClear;

        this.renderer.setRenderTarget(null);
        this.renderer.setPixelRatio(1);
        this.renderer.setSize(w, h, false);
        this.renderer.autoClear = true;

        HERO_ORDER.forEach(key => {
            try {
                const heroObj = createHero(key);
                heroObj.group.position.set(0, 0, 0);
                heroObj.group.rotation.y = 0.42;
                tempScene.add(heroObj.group);
                if (heroObj.playAnim) heroObj.playAnim('victory');

                this.renderer.render(tempScene, tempCam);
                const dataUrl = this.renderer.domElement.toDataURL('image/png');

                tempScene.remove(heroObj.group);
                if (heroObj.dispose) heroObj.dispose();

                const card = this.ui['hero-cards'].querySelector(`[data-hero="${key}"]`);
                if (card) {
                    const wrap = card.querySelector('.portrait-wrap');
                    if (wrap) wrap.innerHTML = `<img class="portrait" src="${dataUrl}" alt="${key}">`;
                }
            } catch (err) {
                console.error('Portrait render error for', key, err);
            }
        });

        this.renderer.setPixelRatio(prevPixelRatio);
        this.renderer.setSize(prevSize.x, prevSize.y, false);
        this.renderer.setRenderTarget(prevRt);
        this.renderer.autoClear = prevAutoClear;
    }

    formatHeroNameHtml(h) {
        const l = getLang();
        if (l === 'bi') return `<span class="nm-zh">${h.nameZh}</span><span class="nm-en">${h.nameEn}</span>`;
        return `<span class="nm-zh">${l === 'zh' ? h.nameZh : h.nameEn}</span>`;
    }

    formatSkillTitle(sk, isAtk = false) {
        const l = getLang();
        if (l === 'bi') return isAtk ? `普攻 · ${sk.nameZh} ${sk.nameEn}` : `${sk.nameZh} ${sk.nameEn}`;
        if (l === 'zh') return isAtk ? `普攻 · ${sk.nameZh}` : sk.nameZh;
        return isAtk ? `Basic · ${sk.nameEn}` : sk.nameEn;
    }

    formatSkillDescHtml(sk) {
        const l = getLang();
        if (l === 'bi') return `<span class="desc-zh">${sk.descZh}</span><span class="desc-en">${sk.descEn}</span>`;
        return `<span class="desc-zh">${l === 'zh' ? sk.descZh : sk.descEn}</span>`;
    }

    applyLang() {
        const l = getLang();
        ['btn-play', 'btn-quick', 'btn-create', 'btn-join', 'btn-practice', 'btn-back', 'btn-home', 'btn-rematch'].forEach(k => {
            const btn = this.ui[k];
            if (btn) btn.innerText = t(k.replace('btn-', ''));
        });
        if (this.ui['btn-lang']) {
            this.ui['btn-lang'].innerText = l === 'bi' ? '中英双语 · Bilingual' : (l === 'zh' ? '仅中文 · ZH' : 'English Only');
        }
        const joinInput = this.ui['join-code'];
        if (joinInput) joinInput.placeholder = l === 'en' ? 'Room Code' : '房间码 / Room code';
        this.ui['wait-status'].innerText = this.net.mode === 'online' ? t('wait_friend') : t('matching');
        document.querySelectorAll('.hero-card').forEach(c => {
            const h = HEROES[c.dataset.hero];
            c.querySelector('.name').innerHTML = this.formatHeroNameHtml(h);
        });
        this.selectHero(this.state.myHeroKey);
        if (this.state.players[this.state.mySlot]) this.setupActionButtons(this.state.players[this.state.mySlot].key);
    }

    selectHero(key) {
        if (!HEROES[key]) key = 'chili';
        this.state.myHeroKey = key;
        localStorage.setItem('ppa-hero', key);
        document.querySelectorAll('.hero-card').forEach(c => c.classList.toggle('selected', c.dataset.hero === key));

        const h = HEROES[key];
        const detEmoji = this.ui['hero-detail'].querySelector('#det-emoji');
        detEmoji.innerHTML = getElementIconSvg(h.element);
        detEmoji.className = `det-emoji elem-badge ${h.element}`;
        this.ui['hero-detail'].querySelector('#det-name-zh').innerText = h.nameZh;
        this.ui['hero-detail'].querySelector('#det-name-en').innerText = h.nameEn;
        const tag = this.ui['hero-detail'].querySelector('#det-element');
        tag.className = `tag ${h.element}`;
        tag.innerText = t(`elem_${h.element}`);

        const setBar = (id, val, max) => this.ui['hero-detail'].querySelector(id).style.width = (val / max * 100) + '%';
        setBar('#bar-hp', h.maxHp, 3000);
        setBar('#bar-atk', h.dmg, 60);
        setBar('#bar-spd', h.moveSpd, 6);
        setBar('#bar-rng', h.range, 5);

        const moveIcons = this.ui['hero-detail'].querySelectorAll('.move-item .m-ico');
        ['atk', 'q', 'e', 'r'].forEach((sk, idx) => {
            if (moveIcons[idx]) moveIcons[idx].innerHTML = getSkillIconSvg(key, sk);
        });

        const atkNameEl = this.ui['hero-detail'].querySelector('#det-atk-name');
        if (atkNameEl) atkNameEl.innerText = this.formatSkillTitle(h.skills.atk, true);
        this.ui['hero-detail'].querySelector('#det-atk-desc').innerHTML = this.formatSkillDescHtml(h.skills.atk);
        ['q', 'e', 'r'].forEach(sk => {
            const s = h.skills[sk];
            this.ui['hero-detail'].querySelector(`#det-${sk}-name`).innerText = this.formatSkillTitle(s, false);
            this.ui['hero-detail'].querySelector(`#det-${sk}-cd`).innerText = s.cd + 's';
            this.ui['hero-detail'].querySelector(`#det-${sk}-desc`).innerHTML = this.formatSkillDescHtml(s);
        });
        this.renderLoadoutPicker(key);
        this.showPreviewHero(key);
    }

    getLoadout(heroKey) {
        return sanitizeLoadout(heroKey, this.state.loadouts[heroKey]);
    }

    renderLoadoutPicker(heroKey) {
        const grid = this.ui['loadout-grid'];
        const cntEl = this.ui['loadout-count'];
        if (!grid) return;
        const poolDef = HERO_SKILL_POOLS[heroKey];
        if (!poolDef) return;
        const picked = this.getLoadout(heroKey);
        this.state.loadouts[heroKey] = picked;
        if (cntEl) cntEl.innerText = `${picked.length}/3`;
        grid.innerHTML = '';
        poolDef.pool.forEach(sk => {
            const isPicked = picked.includes(sk.id);
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = `loadout-pill ${isPicked ? 'picked' : ''} ${sk.mobility ? 'mobility' : ''}`;
            btn.title = `${sk.descZh} / ${sk.descEn}`;
            btn.innerHTML = `<span class="lp-ico">${getPoolSkillIconSvg(sk.id, heroKey)}</span><span class="lp-txt"><b>${sk.nameZh}</b><span>${sk.nameEn}</span></span>`;
            btn.onclick = () => {
                const cur = [...this.getLoadout(heroKey)];
                const idx = cur.indexOf(sk.id);
                if (idx >= 0) {
                    if (cur.length <= 1) return;
                    cur.splice(idx, 1);
                } else {
                    if (cur.length >= 3) cur.shift();
                    cur.push(sk.id);
                }
                this.state.loadouts[heroKey] = cur;
                try { localStorage.setItem('ppa-loadouts', JSON.stringify(this.state.loadouts)); } catch {}
                this.renderLoadoutPicker(heroKey);
            };
            grid.appendChild(btn);
        });
    }

    showPreviewHero(key) {
        if (this.previewHero) { this.previewHero.dispose(); this.scene.remove(this.previewHero.group); }
        this.previewHero = createHero(key);
        this.previewHero.group.scale.setScalar(1.5);
        this.scene.add(this.previewHero.group);
        this.previewHero.playAnim('victory');
        this.state.cam.targetYaw = Math.PI;
    }

    setupTitleLineup() {
        this.titleHeroes = [];
        HERO_ORDER.forEach((key, i) => {
            const h = createHero(key);
            const ang = (i / HERO_ORDER.length) * Math.PI * 2;
            h.group.position.set(Math.cos(ang) * 4.2, 0, Math.sin(ang) * 4.2);
            h.group.lookAt(0, 0, 0);
            this.scene.add(h.group);
            this.titleHeroes.push(h);
        });
    }

    isMoba() {
        return getModeCfg(this.state.gameMode).type === 'moba';
    }

    selectGameMode(modeId) {
        const cfg = getModeCfg(modeId);
        this.state.gameMode = cfg.id;
        try { localStorage.setItem('ppa-mode', cfg.id); } catch {}
        document.querySelectorAll('.mode-pill').forEach(btn => {
            btn.classList.toggle('selected', btn.dataset.mode === cfg.id);
        });
        document.getElementById('screen-select')?.classList.toggle('moba-select', cfg.type === 'moba');
    }

    setupWorldForMode(modeId) {
        const cfg = getModeCfg(modeId);
        this.state.gameMode = cfg.id;
        this.state.players.forEach(p => { if (p?.group) this.scene.remove(p.group); });
        this.state.players = new Array(cfg.maxPlayers).fill(null);
        this.fx?.clearAll();
        this.pickups?.clear();
        this.clashUI?.hide();
        this.gear?.clear();
        this.state.shopOpen = false;
        this.state.summonOpen = false;
        this.state.lastOfferSig = '';

        if (this.mobaMap) { this.mobaMap.dispose(); this.mobaMap = null; }
        if (this.mobaEntities) { this.mobaEntities.dispose(); this.mobaEntities = null; }

        const isMoba = cfg.type === 'moba';
        if (this.arena?.group) this.arena.group.visible = !isMoba;
        this.ui['hud']?.classList.toggle('moba-mode', isMoba);
        this.minimap?.show(isMoba);
        this.ui['moba-stat-pill']?.classList.toggle('hidden', !isMoba);
        this.ui['moba-tools']?.classList.toggle('hidden', !isMoba);
        this.ui['shop-drawer']?.classList.add('hidden');
        this.ui['summon-drawer']?.classList.add('hidden');
        this.ui['levelup-tray']?.classList.add('hidden');
        this.ui['respawn-banner']?.classList.add('hidden');
        this.ui['pips-me']?.classList.toggle('hidden', isMoba);
        this.ui['pips-opp']?.classList.toggle('hidden', isMoba);

        if (isMoba) {
            this.mobaMap = createMobaMap(this.scene, this.renderer, cfg.id);
            this.mobaMap.setQualityTier?.(this.state.qualityTier || 'high');
            this.mobaEntities = new MobaEntityRenderer(this.scene);
            this.mobaMap.setPlayerTeam?.(this.state.myTeam || 0);
            this.minimap?.setTerrainCanvas(this.mobaMap.mapCanvas);
            this.state.cam.freeLook = null;
            const sp = (TEAM_BASES[this.state.myTeam || 0] || TEAM_BASES[0]).spawns[0];
            this.state.cam.focus = { x: sp.x, z: sp.z };
        } else {
            this.scene.background = new THREE.Color('#cceeff');
            this.scene.fog = new THREE.Fog('#d6f0ff', 42, 120);
            this.state.cam.focus = { x: 0, z: 0 };
            this.state.cam.freeLook = null;
        }
    }

    renderLobby(m) {
        this.state.lobby = m;
        const cfg = getModeCfg(m.mode || this.state.gameMode);
        if (this.ui['lobby-mode-badge']) {
            this.ui['lobby-mode-badge'].innerText = `${cfg.labelZh} · ${cfg.labelEn}`;
        }
        const isMoba = cfg.type === 'moba';
        this.ui['team-lobby']?.classList.toggle('hidden', !isMoba);
        if (!isMoba) return;

        const isHost = m.hostSlot === this.state.mySlot;
        if (this.ui['chk-bot-fill']) {
            this.ui['chk-bot-fill'].checked = !!m.botFill;
            this.ui['chk-bot-fill'].disabled = !isHost;
        }
        if (this.ui['btn-start-match']) {
            this.ui['btn-start-match'].disabled = !isHost;
            this.ui['btn-start-match'].style.opacity = isHost ? '1' : '0.55';
        }
        for (const team of [0, 1]) {
            const box = this.ui[`team-slots-${team}`];
            if (!box) continue;
            box.innerHTML = '';
            for (let i = 0; i < cfg.perTeam; i++) {
                const slot = team * cfg.perTeam + i;
                const pl = (m.players || []).find(p => p.slot === slot);
                const row = document.createElement('div');
                row.className = `team-slot-row ${pl ? (pl.slot === this.state.mySlot ? 'me' : '') : 'open'}`;
                if (pl) {
                    const hName = HEROES[pl.hero]?.nameZh || pl.hero;
                    const tag = pl.slot === m.hostSlot ? '👑' : (pl.isBot ? '🤖' : '');
                    row.innerHTML = `<span>${tag} ${pl.name}</span><span>${hName}</span>`;
                } else {
                    row.innerHTML = `<span>${m.botFill ? '伙伴补位 Auto-Fill' : '空位 Open'}</span><span>—</span>`;
                }
                box.appendChild(row);
            }
        }
    }

    async startMatch(type, code) {
        this.state.name = this.ui['name-input'].value || this.state.name;
        localStorage.setItem('ppa-name', this.state.name);
        const profile = {
            name: this.state.name,
            hero: this.state.myHeroKey,
            loadout: this.getLoadout(this.state.myHeroKey),
            lang: getLang()
        };
        const modeId = this.state.gameMode;
        this.setupWorldForMode(modeId);

        try {
            if (type === 'practice') {
                const botHeros = HERO_ORDER.filter(h => h !== this.state.myHeroKey);
                const botHero = botHeros[Math.floor(Math.random() * botHeros.length)];
                this.net.startPractice(profile, botHero, modeId);
                this.showScreen('hud');
            } else {
                this.showScreen('wait');
                if (type === 'create') {
                    await this.net.createRoom(profile, modeId);
                    this.ui['room-code'].innerText = this.net.code;
                } else if (type === 'quick') {
                    this.ui['room-code'].innerText = '...';
                    await this.net.quickMatch(profile, modeId);
                } else if (type === 'join') {
                    await this.net.connectRoom(code, profile, modeId);
                }
            }
        } catch (e) {
            this.toast(e.toString());
            this.showScreen('select');
        }
    }

    showScreen(name) {
        this.state.screen = name;
        document.querySelectorAll('.screen').forEach(s => s.classList.add('hidden'));
        const el = document.getElementById(`screen-${name}`);
        if (el) el.classList.remove('hidden');
        this.ui['hud'].classList.toggle('hidden', name !== 'hud');

        if (name === 'hud') {
            if (this.previewHero) this.scene.remove(this.previewHero.group);
            this.titleHeroes?.forEach(h => this.scene.remove(h.group));
            this.applyBoardCamera();
        } else {
            this.pickups?.clear();
            this.clashUI?.hide();
            this.minimap?.show(false);
            if (name === 'select' || name === 'title') {
                if (this.mobaMap) { this.mobaMap.dispose(); this.mobaMap = null; }
                if (this.mobaEntities) { this.mobaEntities.dispose(); this.mobaEntities = null; }
                if (this.arena?.group) this.arena.group.visible = true;
                this.scene.background = new THREE.Color('#cceeff');
                this.scene.fog = new THREE.Fog('#d6f0ff', 42, 120);
            }
        }
    }

    toast(msg) {
        const area = this.ui['toast-area'];
        while (area.children.length >= 2) area.firstElementChild.remove();
        const div = document.createElement('div');
        div.className = 'toast';
        div.innerText = msg;
        area.appendChild(div);
        setTimeout(() => div.remove(), 2600);
    }

    copyToClipboard(text, msg) {
        navigator.clipboard.writeText(text).then(() => this.toast(msg)).catch(() => this.toast('Copy failed'));
    }

    // --- Item B: MOBA / Genshin Skill Aiming Helpers ---

    screenToGround(clientX, clientY) {
        const rect = this.renderer.domElement.getBoundingClientRect();
        this.mouseNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
        this.mouseNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
        this.raycaster.setFromCamera(this.mouseNdc, this.camera);
        const hit = new THREE.Vector3();
        return this.raycaster.ray.intersectPlane(this.groundPlane, hit) ? hit : null;
    }

    // --- Phase 2: Home-Base Equipment Shop, Summon Shop & Non-Blocking Level-Up Tray ---

    toggleShop(force) {
        if (!this.isMoba()) return;
        this.state.shopOpen = force !== undefined ? !!force : !this.state.shopOpen;
        if (this.state.shopOpen) this.toggleSummonShop(false);
        this.ui['shop-drawer']?.classList.toggle('hidden', !this.state.shopOpen);
        if (this.state.shopOpen) this.renderShop();
    }

    renderShop() {
        const snap = this.state.snapshot;
        const me = snap?.players?.[this.state.mySlot];
        if (!me || !this.ui['shop-grid']) return;
        const inShop = !!me.inShop;
        if (this.ui['shop-gold-txt']) this.ui['shop-gold-txt'].innerText = `💰 ${me.gold || 0}`;
        if (this.ui['shop-zone-badge']) {
            this.ui['shop-zone-badge'].innerText = inShop ? '泉水可购 IN HOME SHOP' : '请回泉水购买 RETURN TO BASE';
            this.ui['shop-zone-badge'].classList.toggle('ok', inShop);
        }
        // 6 Equipped Slots
        if (this.ui['shop-equipped']) {
            this.ui['shop-equipped'].innerHTML = '';
            for (let i = 0; i < 6; i++) {
                const id = me.items?.[i];
                const it = id ? getShopItem(id) : null;
                const d = document.createElement('div');
                d.className = `eq-slot ${it ? 'filled' : ''}`;
                d.innerHTML = it ? `<span>${it.nameZh}</span><small>T${it.tier}</small>` : `<span>槽位 ${i + 1}</span>`;
                this.ui['shop-equipped'].appendChild(d);
            }
        }
        // 18 Shop Items (Basic 300g / Mid 900g / Legendary 2200g)
        const grid = this.ui['shop-grid'];
        grid.innerHTML = '';
        SHOP_ITEMS.forEach(it => {
            const canBuy = inShop && (me.gold >= it.cost) && ((me.items?.length || 0) < 6);
            const statParts = [];
            if (it.stats.hp) statParts.push(`+${it.stats.hp}HP`);
            if (it.stats.dmgPct) statParts.push(`+${Math.round(it.stats.dmgPct * 100)}%攻`);
            if (it.stats.crit) statParts.push(`+${Math.round(it.stats.crit * 100)}%暴`);
            if (it.stats.spd) statParts.push(`+${it.stats.spd}速`);
            if (it.stats.cdr) statParts.push(`-${Math.round(it.stats.cdr * 100)}%CD`);
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = `shop-item t${it.tier}`;
            btn.disabled = !canBuy;
            btn.innerHTML = `
                <div class="si-top"><span>${it.nameZh}</span><span>💰${it.cost}</span></div>
                <div class="si-en">${it.nameEn} · T${it.tier}</div>
                <div class="si-stat">${statParts.join(' ')}</div>
            `;
            btn.onclick = () => this.net.send({ t: 'buy', itemId: it.id });
            grid.appendChild(btn);
        });
    }

    toggleSummonShop(force) {
        if (!this.isMoba()) return;
        this.state.summonOpen = force !== undefined ? !!force : !this.state.summonOpen;
        if (this.state.summonOpen) this.toggleShop(false);
        this.ui['summon-drawer']?.classList.toggle('hidden', !this.state.summonOpen);
        if (this.state.summonOpen) this.renderSummonShop();
    }

    renderSummonShop() {
        const snap = this.state.snapshot;
        const me = snap?.players?.[this.state.mySlot];
        if (!me || !this.ui['summon-list']) return;
        const ptsInt = Math.floor(me.summonPts || 0);
        const cds = snap.summonCds || {};
        if (this.ui['summon-drawer-pts']) this.ui['summon-drawer-pts'].innerText = `召唤积分 ${ptsInt}`;
        const list = this.ui['summon-list'];
        list.innerHTML = '';
        const myHeroKey = me.hero || this.state.myHeroKey || 'chili';
        getSummonsForHero(myHeroKey).forEach(s => {
            const cd = cds[s.id] || 0;
            const ok = ptsInt >= s.cost && cd <= 0;
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = `summon-card ${s.exclusive ? 'exclusive' : ''}`;
            btn.disabled = !ok;
            const exBadge = s.exclusive ? '<span class="summon-ex-tag">专属</span>' : '';
            btn.innerHTML = `
                <div>
                    <b>${exBadge}${s.ico} ${s.nameZh} · ${s.nameEn}</b>
                    <div class="si-en">${s.descZh}</div>
                </div>
                <span class="summon-cost">${cd > 0 ? Math.ceil(cd) + 's' : s.cost + ' 分'}</span>
            `;
            btn.onclick = () => {
                this.toggleSummonShop(false);
                if (s.id === 'minion_wave' || s.id === 'radish_tank') {
                    this.net.send({ t: 'summon', id: s.id });
                } else {
                    const meObj = this.state.players[this.state.mySlot];
                    const tgt = this._lastMouseGround || (meObj ? { x: meObj.group.position.x + Math.sin(meObj.group.rotation.y) * 9, z: meObj.group.position.z + Math.cos(meObj.group.rotation.y) * 9 } : { x: 0, z: 0 });
                    this.net.send({ t: 'summon', id: s.id, tx: tgt.x, tz: tgt.z });
                }
            };
            list.appendChild(btn);
        });
    }

    renderLevelUpOffer(offer) {
        const tray = this.ui['levelup-tray'];
        if (!tray) return;
        if (!offer) {
            tray.classList.add('hidden');
            this.state.lastOfferSig = '';
            return;
        }
        tray.classList.remove('hidden');
        if (this.ui['lu-timer']) this.ui['lu-timer'].innerText = `${Math.max(0, offer.ttl || 0).toFixed(1)}s`;
        const sig = offer.cards.map(c => `${c.kind}:${c.id}:${c.nextLv || 0}`).join('|');
        if (sig === this.state.lastOfferSig) return;
        this.state.lastOfferSig = sig;
        const box = this.ui['lu-cards'];
        if (!box) return;
        box.innerHTML = '';
        const myHeroKey = this.state.players[this.state.mySlot]?.key || this.state.myHeroKey || 'chili';
        offer.cards.forEach((c, idx) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = `lu-card ${c.kind === 'skill' ? 'skill-card' : ''} ${c.evolve ? 'evo-card' : ''}`;
            const leadIco = c.kind === 'skill'
                ? `<span class="lu-ico">${getPoolSkillIconSvg(c.id, myHeroKey)}</span>`
                : `${c.ico || '✨'} `;
            btn.innerHTML = `
                <div class="lu-top"><span>${leadIco}${c.nameZh}</span><span class="lu-key">${idx + 1}</span></div>
                <div class="lu-en">${c.nameEn}</div>
                <div class="lu-desc">${c.descZh}</div>
            `;
            btn.onclick = () => this.net.send({ t: 'pickCard', idx });
            box.appendChild(btn);
        });
    }

    isPointInCancelZone(clientX, clientY) {
        const el = this.ui['aim-cancel-zone'];
        if (!el || el.classList.contains('hidden')) return false;
        const r = el.getBoundingClientRect();
        return clientX >= r.left - 18 && clientX <= r.right + 18 && clientY >= r.top - 18 && clientY <= r.bottom + 18;
    }

    beginAim(sk, source, clientX = 0, clientY = 0, pointerId = null) {
        if (this.state.screen !== 'hud' || !this.state.snapshot) return;
        const sm = this.state.snapshot.players[this.state.mySlot];
        const me = this.state.players[this.state.mySlot];
        const opp = this.state.players[1 - this.state.mySlot];
        if (!sm || !me || !sm.alive) return;
        if (this.isMoba() && sk === 'e') {
            if ((sm.energy || 0) < 100) return;
        } else if (sk !== 'atk' && (sm.cds?.[sk] || 0) > 0) {
            return;
        }

        const heroColor = sk === 'flash' ? '#ffe44a' : (HEROES[me.key]?.colors.main || '#ff6d28');
        const defaultTgt = (source === 'key' && this._lastMouseGround)
            ? this._lastMouseGround
            : (opp && !this.isMoba() ? opp.group.position : me.group.position.clone().add(new THREE.Vector3(Math.sin(me.group.rotation.y) * 5, 0, Math.cos(me.group.rotation.y) * 5)));

        let started = false;
        if (sk === 'flash') {
            started = this.aim.startSpec({ type: 'arrow', len: 5.0, width: 1.6, range: 5.0 }, '#ffe44a', me.group.position, defaultTgt);
        } else if (sk === 'atk') {
            const rng = HEROES[me.key]?.range || 3.5;
            started = this.aim.startSpec({ type: 'arrow', len: rng, width: 1.4, range: rng }, '#ffe44a', me.group.position, defaultTgt);
        } else if (this.isMoba()) {
            const poolId = sk === 'e'
                ? HERO_SKILL_POOLS[me.key]?.ult?.id
                : sm.loadout?.[sk === 'q' ? 0 : (sk === 'r' ? 1 : 2)];
            const poolDef = getHeroPoolSkill(me.key, poolId);
            started = poolDef?.aim
                ? this.aim.startSpec(poolDef.aim, heroColor, me.group.position, defaultTgt)
                : this.aim.start(me.key, sk === 'f' ? 'q' : sk, heroColor, me.group.position, defaultTgt);
        } else {
            started = this.aim.start(me.key, sk, heroColor, me.group.position, defaultTgt);
        }

        if (started) {
            this.aimState = {
                active: true, skill: sk, source, startTime: performance.now(),
                startX: clientX, startY: clientY, moved: false, inCancel: false, pointerId
            };
            this.ui[`btn-${sk}`]?.classList.add('aiming');
            if (source === 'pointer') {
                this.ui['aim-cancel-zone']?.classList.remove('hidden');
                this.ui['aim-cancel-zone']?.classList.remove('hot');
            }
        }
    }

    releaseAim(cancel = false) {
        if (!this.aimState.active) return;
        const st = { ...this.aimState };
        this.aimState.active = false;
        this.aimState.skill = null;
        this.aimState.pointerId = null;
        this.ui[`btn-${st.skill}`]?.classList.remove('aiming');
        this.ui['aim-cancel-zone']?.classList.add('hidden');
        this.ui['aim-cancel-zone']?.classList.remove('hot');

        const result = this.aim.stop();
        if (cancel || st.inCancel || !result.active) return;

        const heldMs = performance.now() - st.startTime;
        const isQuickTap = heldMs < 170 && !st.moved;
        if (st.skill === 'flash') {
            if (isQuickTap) {
                const me = this.state.players[this.state.mySlot];
                this.net.send({ t: 'flash', ry: me ? me.group.rotation.y : 0 });
            } else {
                this.net.send({ t: 'flash', ry: result.ry, tx: result.tx, tz: result.tz });
            }
            return;
        }
        if (isQuickTap) {
            this.cast(st.skill);
        } else {
            this.cast(st.skill, { ry: result.ry, tx: result.tx, tz: result.tz });
        }
    }

    bindEvents() {
        window.addEventListener('resize', () => {
            const w = window.innerWidth, h = window.innerHeight;
            const dpr = this.getTargetDpr();
            this.renderer.setPixelRatio(dpr);
            this.renderer.setSize(w, h);
            this.camera.aspect = w / h;
            this.camera.updateProjectionMatrix();
            if (this.composer) {
                this.composer.setPixelRatio(dpr);
                this.composer.setSize(w, h);
                if (this.fxaaPass) this.fxaaPass.material.uniforms['resolution'].value.set(1 / (w * dpr), 1 / (h * dpr));
                if (this.comicPass) this.comicPass.material.uniforms['uRes'].value.set(w * dpr, h * dpr);
                if (this.bloomPass) this.bloomPass.resolution.set(Math.max(128, Math.floor(w * 0.5)), Math.max(128, Math.floor(h * 0.5)));
            }
            if (this.state.screen === 'hud') this.applyBoardCamera();
            this.updateOverheadScales();
        });

        // Desktop Keyboard: Hold Q/E/R/F/D to aim, release to cast (1/2/3 pick level-up cards, B shop, V summons!)
        window.addEventListener('keydown', e => {
            if (this.state.screen !== 'hud') return;
            this.state.input.keys.add(e.code);
            if (e.repeat) return;
            if (e.code === 'KeyQ') this.beginAim('q', 'key');
            if (e.code === 'KeyE') this.beginAim('e', 'key');
            if (e.code === 'KeyR') this.beginAim('r', 'key');
            if (e.code === 'KeyF' && this.isMoba()) this.beginAim('f', 'key');
            if (e.code === 'KeyD' && this.isMoba()) this.beginAim('flash', 'key');
            if (e.code === 'KeyB' && this.isMoba()) this.toggleShop();
            if (e.code === 'KeyV' && this.isMoba()) this.toggleSummonShop();
            if (e.code === 'Digit1' && this.isMoba()) this.net.send({ t: 'pickCard', idx: 0 });
            if (e.code === 'Digit2' && this.isMoba()) this.net.send({ t: 'pickCard', idx: 1 });
            if (e.code === 'Digit3' && this.isMoba()) this.net.send({ t: 'pickCard', idx: 2 });
            if (e.code === 'Escape') {
                if (this.aimState.active) this.releaseAim(true);
                else { this.toggleShop(false); this.toggleSummonShop(false); }
            }
            if (e.code === 'KeyJ' || e.code === 'Space') {
                this.state.input.atk_key = true;
                if (this.state.snapshot?.clash) this.net.send({ t: 'cast', slot: 'atk' });
            }
        });

        window.addEventListener('keyup', e => {
            this.state.input.keys.delete(e.code);
            if (e.code === 'KeyQ' && this.aimState.active && this.aimState.skill === 'q') this.releaseAim(false);
            if (e.code === 'KeyE' && this.aimState.active && this.aimState.skill === 'e') this.releaseAim(false);
            if (e.code === 'KeyR' && this.aimState.active && this.aimState.skill === 'r') this.releaseAim(false);
            if (e.code === 'KeyF' && this.aimState.active && this.aimState.skill === 'f') this.releaseAim(false);
            if (e.code === 'KeyD' && this.aimState.active && this.aimState.skill === 'flash') this.releaseAim(false);
            if (e.code === 'KeyJ' || e.code === 'Space') this.state.input.atk_key = false;
        });

        // Mouse move for desktop skill aiming (fixed board camera: no orbit drag!)
        window.addEventListener('mousemove', e => {
            if (this.state.screen !== 'hud') return;
            const gPt = this.screenToGround(e.clientX, e.clientY);
            if (gPt) {
                this._lastMouseGround = gPt;
                if (this.aimState.active && this.aimState.source === 'key') {
                    const me = this.state.players[this.state.mySlot];
                    if (me) {
                        this.aimState.moved = true;
                        this.aim.updateAim(me.group.position, gPt.x, gPt.z, this.isMoba() ? 150 : ARENA_R);
                    }
                }
            }
        });

        // L1: Mouse wheel camera zoom (changes distance only along the fixed 39° oblique view!)
        window.addEventListener('wheel', e => {
            if (this.state.screen !== 'hud') return;
            e.preventDefault();
            const step = Math.sign(e.deltaY) * 0.08;
            this.setCamZoom(this.state.cam.targetZoom + step);
        }, { passive: false });

        // L1: Two-finger pinch camera zoom on phone/tablet
        this.renderer.domElement.addEventListener('touchstart', e => {
            if (this.state.screen !== 'hud' || e.touches.length !== 2) return;
            const dx = e.touches[0].clientX - e.touches[1].clientX;
            const dy = e.touches[0].clientY - e.touches[1].clientY;
            this.state.cam.pinchDist = Math.hypot(dx, dy);
            this.state.cam.pinchStartZoom = this.state.cam.targetZoom;
        }, { passive: true });
        this.renderer.domElement.addEventListener('touchmove', e => {
            if (this.state.screen !== 'hud' || e.touches.length !== 2 || this.state.cam.pinchDist <= 0) return;
            e.preventDefault();
            const dx = e.touches[0].clientX - e.touches[1].clientX;
            const dy = e.touches[0].clientY - e.touches[1].clientY;
            const cur = Math.max(20, Math.hypot(dx, dy));
            this.setCamZoom(this.state.cam.pinchStartZoom * (this.state.cam.pinchDist / cur));
        }, { passive: false });
        this.renderer.domElement.addEventListener('touchend', e => {
            if (e.touches.length < 2) this.state.cam.pinchDist = 0;
        }, { passive: true });

        // Right-click cancels active aim
        window.addEventListener('contextmenu', e => {
            if (this.aimState.active) {
                e.preventDefault();
                this.releaseAim(true);
            }
        });

        // Touch Joystick (left bottom — maps screen-aligned dx/dz to fixed board-game XZ!)
        this.ui['joy-base'].addEventListener('touchstart', e => {
            this.state.input.joy.active = true;
            const rect = this.ui['joy-base'].getBoundingClientRect();
            this.state.input.joy.baseX = rect.left + rect.width / 2;
            this.state.input.joy.baseY = rect.top + rect.height / 2;
            this.state.input.joy.touchId = e.changedTouches[0].identifier;
        }, { passive: true });

        window.addEventListener('touchmove', e => {
            if (!this.state.input.joy.active) return;
            let touch = null;
            for (const tc of e.touches) {
                if (tc.identifier === this.state.input.joy.touchId) { touch = tc; break; }
            }
            if (!touch) return;
            const dx = touch.clientX - this.state.input.joy.baseX;
            const dy = touch.clientY - this.state.input.joy.baseY;
            const d = Math.hypot(dx, dy);
            if (d < 4) {
                this.ui['joy-knob'].style.transform = 'translate(0,0)';
                this.state.input.joy.dx = 0;
                this.state.input.joy.dz = 0;
                return;
            }
            const r = Math.min(d, 50);
            const a = Math.atan2(dy, dx);
            this.ui['joy-knob'].style.transform = `translate(${Math.cos(a) * r}px, ${Math.sin(a) * r}px)`;
            this.state.input.joy.dx = Math.cos(a) * (r / 50);
            this.state.input.joy.dz = Math.sin(a) * (r / 50);
        }, { passive: true });

        window.addEventListener('touchend', e => {
            if (!this.state.input.joy.active) return;
            for (const tc of e.changedTouches) {
                if (tc.identifier === this.state.input.joy.touchId) {
                    this.state.input.joy.active = false;
                    this.ui['joy-knob'].style.transform = 'translate(0,0)';
                    this.state.input.joy.dx = 0;
                    this.state.input.joy.dz = 0;
                    break;
                }
            }
        });

        // Action Skill Buttons: Honor-of-Kings Drag-to-Aim + Red Cancel Zone for ATK, Q, R, F, E, Flash!
        ['atk', 'q', 'e', 'r', 'f', 'flash'].forEach(sk => {
            const btn = this.ui[`btn-${sk}`];
            if (!btn) return;
            btn.addEventListener('pointerdown', (e) => {
                e.preventDefault();
                if (sk === 'atk' && this.state.snapshot?.clash) {
                    this.net.send({ t: 'cast', slot: 'atk' });
                    return;
                }
                if (sk === 'atk' && !this.isMoba()) {
                    this.cast('atk');
                    return;
                }
                btn.setPointerCapture?.(e.pointerId);
                this.beginAim(sk, 'pointer', e.clientX, e.clientY, e.pointerId);
            });
            btn.addEventListener('pointermove', (e) => {
                if (!this.aimState.active || this.aimState.source !== 'pointer' || this.aimState.pointerId !== e.pointerId) return;
                const dx = e.clientX - this.aimState.startX;
                const dy = e.clientY - this.aimState.startY;
                const dist = Math.hypot(dx, dy);
                const overCancel = this.isPointInCancelZone(e.clientX, e.clientY);
                this.aimState.inCancel = overCancel;
                this.ui['aim-cancel-zone']?.classList.toggle('hot', overCancel);
                if (dist > 12) {
                    this.aimState.moved = true;
                    const me = this.state.players[this.state.mySlot];
                    if (me) {
                        const camYaw = this.isMoba() ? this.getMobaCamYaw() : 0;
                        const maxDrag = 72;
                        const norm = Math.min(dist, maxDrag) / maxDrag;
                        const ang = Math.atan2(dx, dy) + camYaw;
                        const worldDist = norm * (sk === 'flash' ? 5.0 : 9.0);
                        const wx = me.group.position.x + Math.sin(ang) * worldDist;
                        const wz = me.group.position.z + Math.cos(ang) * worldDist;
                        this.aim.updateAim(me.group.position, wx, wz, this.isMoba() ? 90 : ARENA_R);
                    }
                }
            });
            btn.addEventListener('pointerup', (e) => {
                if (this.aimState.active && this.aimState.source === 'pointer' && this.aimState.pointerId === e.pointerId) {
                    this.releaseAim(false);
                }
            });
            btn.addEventListener('pointercancel', (e) => {
                if (this.aimState.active && this.aimState.source === 'pointer' && this.aimState.pointerId === e.pointerId) {
                    this.releaseAim(true);
                }
            });
        });

        // Net Listeners
        this.net.on('welcome', (m) => {
            this.state.mySlot = m.you;
            this.state.hostSlot = m.hostSlot ?? 0;
            if (m.mode && m.mode !== this.state.gameMode) {
                this.setupWorldForMode(m.mode);
            }
            const cfg = getModeCfg(this.state.gameMode);
            this.state.myTeam = cfg.type === 'moba' ? (m.you < cfg.perTeam ? 0 : 1) : m.you;
            this.mobaMap?.setPlayerTeam?.(this.state.myTeam);
            this.fx.localSlot = m.you;
            this.ui['room-code'].innerText = this.net.code || '...';
        });
        this.net.on('lobby', (m) => {
            if (m.mode && m.mode !== this.state.gameMode) {
                this.setupWorldForMode(m.mode);
            }
            this.renderLobby(m);
            (m.players || []).forEach(p => this.spawnHero(p.slot, p.hero, p.name, p.team));
            if (m.type !== 'moba' && m.players.length === 2 && this.state.screen === 'wait') this.showScreen('hud');
        });
        this.net.on('snap', (m) => {
            const prevPhase = this.state.snapshot?.phase;
            const firstSnap = !this.state.snapshot;
            this.state.snapshot = m.s;
            if (m.s.type === 'moba' && (m.s.phase === 'countdown' || m.s.phase === 'fight') && this.state.screen === 'wait') {
                this.showScreen('hud');
            }
            // Spawn any newly filled bot/player heroes from snapshot
            (m.s.players || []).forEach((p, i) => {
                if (p && !this.state.players[i]) this.spawnHero(i, p.hero, p.name, p.team);
            });
            this.updateHUD(m.s);

            const phaseChangedToCountdown = prevPhase && prevPhase !== 'countdown' && m.s.phase === 'countdown';
            if (firstSnap || phaseChangedToCountdown) {
                (m.s.players || []).forEach((p, i) => {
                    const ph = this.state.players[i];
                    if (ph && p && p.visible !== false) {
                        ph.group.position.set(p.x, 0, p.z);
                        ph.group.rotation.set(0, p.ry !== undefined ? p.ry : (i === 0 ? Math.PI : 0), 0);
                        ph.hero.playAnim('reset');
                        ph.buffer = [];
                        if (i === this.state.mySlot && m.s.type === 'moba') {
                            this.state.cam.focus = { x: p.x, z: p.z };
                        }
                    }
                });
                this.state.positionedOnce = true;
            }
        });
        this.net.on('ev', (m) => m.list.forEach(ev => this.handleEvent(ev)));
        this.net.on('opp', (m) => {
            const p = this.state.players[m.slot];
            if (p) p.buffer.push({ t: performance.now(), x: m.x, z: m.z, ry: m.ry, moving: m.moving });
        });
        this.net.on('close', () => {
            this.toast(t('connecting'));
            this.net.close();
            this.showScreen('select');
        });
    }

    // --- Hero Readability: Ground Rings + Overhead Mini HP Bars (for Far Board-Game Camera!) ---

    createGroundRing(isMine) {
        const c = document.createElement('canvas');
        c.width = c.height = 256;
        const ctx = c.getContext('2d');
        const mainCol = isMine ? '#4ae87c' : '#ff546e';
        const hiCol = isMine ? '#ffe852' : '#ff9eb0';

        // Soft fill disc
        const g = ctx.createRadialGradient(128, 128, 30, 128, 128, 112);
        g.addColorStop(0, isMine ? 'rgba(74,232,124,0.12)' : 'rgba(255,84,110,0.12)');
        g.addColorStop(0.8, isMine ? 'rgba(74,232,124,0.34)' : 'rgba(255,84,110,0.34)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(128, 128, 112, 0, Math.PI * 2); ctx.fill();

        // Bold crayon double ring
        ctx.strokeStyle = '#2a1f36';
        ctx.lineWidth = 18;
        ctx.beginPath(); ctx.arc(128, 128, 92, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = mainCol;
        ctx.lineWidth = 10;
        ctx.beginPath(); ctx.arc(128, 128, 92, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = hiCol;
        ctx.lineWidth = 4;
        ctx.setLineDash([18, 14]);
        ctx.beginPath(); ctx.arc(128, 128, 74, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);

        // Facing chevron pointing toward +Z (bottom of canvas when rotated -PI/2 around X)
        ctx.fillStyle = hiCol;
        ctx.strokeStyle = '#2a1f36';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(128, 250);
        ctx.lineTo(104, 212);
        ctx.lineTo(152, 212);
        ctx.closePath();
        ctx.fill(); ctx.stroke();

        const tex = new THREE.CanvasTexture(c);
        tex.colorSpace = THREE.SRGBColorSpace;
        const mesh = new THREE.Mesh(
            new THREE.PlaneGeometry(1.92, 1.92),
            new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide })
        );
        mesh.name = 'ground_ring';
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.y = 0.025;
        mesh.renderOrder = 3;
        return mesh;
    }

    getOverheadScale() {
        const isPhone = window.innerWidth < 520;
        const heroSc = this.isMoba() ? 1.72 : 1.70;
        const inv = 1 / heroSc;
        if (this.isMoba()) {
            return isPhone ? [0.088 * inv, 0.029 * inv] : [0.098 * inv, 0.032 * inv];
        }
        return isPhone ? [0.102 * inv, 0.033 * inv] : [0.125 * inv, 0.041 * inv];
    }

    updateOverheadScales() {
        const [sx, sy] = this.getOverheadScale();
        this.state.players.forEach(p => {
            if (p?.tag) p.tag.scale.set(sx, sy, 1);
        });
    }

    createOverheadBar(name, isFriendly, isOwnPlayer = false) {
        const canvas = document.createElement('canvas');
        canvas.width = 320;
        canvas.height = 104;
        const tex = new THREE.CanvasTexture(canvas);
        tex.colorSpace = THREE.SRGBColorSpace;

        const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
            map: tex, depthTest: false, sizeAttenuation: false, transparent: true
        }));
        sprite.name = 'name_tag';
        sprite.renderOrder = isOwnPlayer ? 1005 : 999;
        sprite.position.y = this.isMoba() ? 2.04 : 1.56;

        const [sx, sy] = this.getOverheadScale();
        sprite.scale.set(sx, sy, 1);

        const redraw = (hpPct, label) => {
            const pct = THREE.MathUtils.clamp(hpPct, 0, 1);
            const ctx = canvas.getContext('2d');
            ctx.clearRect(0, 0, 320, 104);

            // Name pill
            ctx.fillStyle = '#2a1f36';
            ctx.beginPath(); ctx.roundRect(22, 4, 276, 48, 20); ctx.fill();
            ctx.fillStyle = isFriendly ? '#fff4c2' : '#ffe2e8';
            ctx.beginPath(); ctx.roundRect(26, 8, 268, 40, 16); ctx.fill();
            ctx.font = '900 28px "Fredoka", "Noto Sans SC", sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = '#2a1f36';
            ctx.fillText(label, 160, 29);

            // Crisp crayon mini HP bar underneath name
            ctx.fillStyle = '#2a1f36';
            ctx.beginPath(); ctx.roundRect(18, 58, 284, 34, 15); ctx.fill();
            ctx.fillStyle = '#473652';
            ctx.beginPath(); ctx.roundRect(24, 64, 272, 22, 10); ctx.fill();
            const fillW = Math.max(0, Math.round(272 * pct));
            if (fillW > 4) {
                ctx.fillStyle = isFriendly ? '#5cd438' : '#ff546e';
                ctx.beginPath(); ctx.roundRect(24, 64, fillW, 22, 10); ctx.fill();
                ctx.fillStyle = 'rgba(255,255,255,0.34)';
                ctx.beginPath(); ctx.roundRect(28, 67, Math.max(0, fillW - 8), 7, 4); ctx.fill();
            }
            tex.needsUpdate = true;
        };

        redraw(1, name);
        sprite.userData = { redraw, lastPct: 1, name };
        return sprite;
    }

    spawnHero(slot, heroKey, name, teamOverride = undefined) {
        const isMoba = this.isMoba();
        const cfg = getModeCfg(this.state.gameMode);
        const team = teamOverride !== undefined ? teamOverride : (isMoba ? (slot < cfg.perTeam ? 0 : 1) : slot);
        const isMine = slot === this.state.mySlot;
        const isFriendly = isMoba ? (team === this.state.myTeam) : isMine;

        let p = this.state.players[slot];
        if (p && p.key === heroKey) {
            p.name = name;
            p.team = team;
            if (!isMoba || isMine) this.updateHudIdentity(slot, heroKey, name);
            if (isMine) this.setupActionButtons(heroKey);
            return;
        }
        if (p) { this.scene.remove(p.group); }
        const h = createHero(heroKey);

        // Duel: 1.70x in compact R=8.2 arena; MOBA: 1.72x crisp readable hero silhouette under fixed 53° MOBA camera!
        h.group.scale.setScalar(isMoba ? 1.72 : 1.70);

        // Ground contact AO shadow + team ring & overhead HP+name plate
        addContactShadow(h.group, 0.96);
        h.group.add(this.createGroundRing(isFriendly));
        const tag = this.createOverheadBar(name, isFriendly, isMine);
        h.group.add(tag);

        const snapP = this.state.snapshot?.players?.[slot];
        if (snapP && snapP.visible !== false && Math.abs(snapP.x) < 1000) {
            h.group.position.set(snapP.x, 0, snapP.z);
            h.group.rotation.y = snapP.ry !== undefined ? snapP.ry : (slot === 0 ? Math.PI : 0);
        } else if (isMoba) {
            const idx = team === 0 ? slot : slot - cfg.perTeam;
            const sp = TEAM_BASES[team].spawns[idx % TEAM_BASES[team].spawns.length];
            h.group.position.set(sp.x, 0, sp.z);
            h.group.rotation.y = team === 0 ? Math.PI * 0.75 : -Math.PI * 0.25;
        } else {
            h.group.position.set(0, 0, slot === 0 ? 4.6 : -4.6);
            h.group.rotation.y = slot === 0 ? Math.PI : 0;
        }

        this.scene.add(h.group);
        this.state.players[slot] = { group: h.group, hero: h, key: heroKey, name, team, buffer: [], moving: false, tag };

        if (!isMoba || isMine) this.updateHudIdentity(slot, heroKey, name);
        if (isMine) this.setupActionButtons(heroKey);
    }

    updateHudIdentity(slot, heroKey, name) {
        const isMine = slot === this.state.mySlot;
        const card = this.ui[isMine ? 'hud-me' : 'hud-opp'];
        const nameEl = card.querySelector(isMine ? '#name-me' : '#name-opp');
        const elem = HEROES[heroKey]?.element || 'fire';
        nameEl.innerHTML = `<span class="hud-elem ${elem}">${getElementIconSvg(elem)}</span><span class="hud-nm">${name}</span>`;
    }

    setupActionButtons(heroKey) {
        const h = HEROES[heroKey], l = getLang();
        const isMoba = this.isMoba();
        const loadout = isMoba ? this.getLoadout(heroKey) : null;
        const slots = isMoba ? ['atk', 'q', 'r', 'f', 'e'] : ['atk', 'q', 'e', 'r'];
        slots.forEach(id => {
            const btn = this.ui[`btn-${id}`];
            if (!btn) return;
            let sk = h.skills[id];
            if (isMoba && (id === 'q' || id === 'r' || id === 'f')) {
                const pickId = loadout[id === 'q' ? 0 : (id === 'r' ? 1 : 2)];
                sk = getHeroPoolSkill(heroKey, pickId) || sk;
                btn.querySelector('.ico').innerHTML = getPoolSkillIconSvg(sk.id, heroKey, id === 'f' ? 'q' : id);
            } else if (isMoba && id === 'e') {
                const ult = HERO_SKILL_POOLS[heroKey]?.ult;
                sk = ult || sk;
                btn.querySelector('.ico').innerHTML = getPoolSkillIconSvg(ult?.id, heroKey, 'e');
            } else {
                btn.querySelector('.ico').innerHTML = getSkillIconSvg(heroKey, id);
            }
            btn.dataset.elem = h.element;
            let slotEl = btn.parentElement;
            let lbl = slotEl.querySelector('.btn-label');
            if (!lbl) { lbl = document.createElement('span'); lbl.className = 'btn-label'; slotEl.appendChild(lbl); }
            if (sk) {
                if (l === 'bi') {
                    lbl.innerHTML = `<span class="lbl-zh">${sk.nameZh}</span><span class="lbl-en">${sk.nameEn}</span>`;
                } else {
                    lbl.innerText = l === 'zh' ? sk.nameZh : sk.nameEn;
                }
            }
        });
    }

    handleEvent(ev) {
        if (!ev) return;
        const p = ev.slot !== undefined ? this.state.players[ev.slot] : null;
        switch (ev.e) {
            case 'cast':
                if (!p) return;
                this.fx.playCast(ev, new THREE.Vector3(ev.x, 0, ev.z), new THREE.Vector3(ev.tx, 0, ev.tz), p.key);
                this.audio.playSfx(ev.skill === 'e' ? 'ult' : 'cast', { x: ev.x, z: ev.z });
                p.hero.playAnim(ev.skill === 'e' ? 'ult' : 'attack');
                break;
            case 'tele':
                this.fx.onTele(ev);
                break;
            case 'strike':
                this.fx.onStrike(ev);
                break;
            case 'pos':
                if (p && Number.isFinite(ev.x) && Number.isFinite(ev.z)) {
                    p.group.position.set(ev.x, 0, ev.z);
                    if (Number.isFinite(ev.ry)) p.group.rotation.y = ev.ry;
                    p.buffer = [];
                }
                break;
            case 'hit':
                // In MOBA mode, skip offscreen FX > 44u from camera focus to keep phone 60fps
                if (this.isMoba() && Math.hypot((ev.x || 0) - this.state.cam.focus.x, (ev.z || 0) - this.state.cam.focus.z) > 44) break;
                this.fx.playHit(ev, this.state.players[ev.src]?.key);
                this.audio.playSfx(ev.crit ? 'crit' : 'hit', { x: ev.x, z: ev.z });
                this.state.players[ev.target]?.hero.playAnim('hit');
                // M1: Brief anime impact freeze (hitstop ~45-65ms) on own hits only (so MOBA teamfights stay fluid!)
                if (ev.dmg > 0 && (!this.isMoba() || ev.src === this.state.mySlot || ev.target === this.state.mySlot)) {
                    const isHeavy = !!ev.crit || ev.dmg >= 65 || (ev.id && !ev.id.endsWith('_atk'));
                    this.hitstop = Math.max(this.hitstop, ev.crit ? 0.065 : (isHeavy ? 0.055 : 0.042));
                }
                break;
            case 'unitHit':
                if (ev.src === this.state.mySlot && ev.dmg > 0) {
                    this.fx.damageNumber(ev.dmg, new THREE.Vector3(ev.x || 0, ev.kind === 'tower' ? 5.2 : 2.8, ev.z || 0), { isSkill: ev.dmg >= 70 });
                    this.audio.playSfx('minionHit', { x: ev.x, z: ev.z, throttleMs: 110 });
                }
                break;
            case 'towerShot':
                this.mobaEntities?.playTowerShot(ev);
                this.audio.playSfx('towerShot', { x: ev.x, z: ev.z, throttleMs: 140 });
                break;
            case 'towerDown':
                this.banner(ev.tier === 'crystal' ? '水晶爆破! CRYSTAL!' : '摧毁防御塔! TOWER DOWN!', 1800);
                this.audio.playSfx('towerDown', { x: ev.x, z: ev.z });
                this.fx.shake(1.5, 0.25);
                break;
            case 'epicSpawn':
                this.toast('河道巨兽已降临! Epic Monster Spawned!');
                break;
            case 'epicKill':
                this.banner('击杀河道巨兽! EPIC SLAIN!', 2000);
                break;
            case 'ping': {
                const pm = PING_META[ev.kind] || PING_META.attack;
                this.toast(`${pm.zh} ${pm.en}`);
                break;
            }
            case 'respawn':
                if (p) {
                    p.group.position.set(ev.x, 0, ev.z);
                    p.group.rotation.set(0, p.team === 0 ? Math.PI * 0.75 : -Math.PI * 0.25, 0);
                    p.hero.playAnim('reset');
                    if (ev.slot === this.state.mySlot) {
                        this.state.cam.focus = { x: ev.x, z: ev.z };
                        this.ui['respawn-banner']?.classList.add('hidden');
                    }
                }
                break;
            case 'levelUp':
                if (ev.slot === this.state.mySlot) {
                    this.fx.comicWord(`升级 LV.${ev.level}!`, new THREE.Vector3(ev.x || 0, 3.6, ev.z || 0), '#ffe44a', '#2a1f36', 1.0);
                }
                break;
            case 'flash':
                this.fx.playFlash(ev);
                break;
            case 'equip':
                this.fx.playEquipBurst(ev);
                if (ev.slot === this.state.mySlot) {
                    this.toast(`装备 ${ev.nameZh} · ${ev.nameEn}!`);
                    if (this.state.shopOpen) this.renderShop();
                }
                break;
            case 'shopError':
                if (ev.slot === this.state.mySlot) {
                    const msg = ev.reason === 'not_at_base'
                        ? '请回基地泉水购买装备! Return to Home Base Shop!'
                        : (ev.reason === 'full' ? '装备栏已满! 6/6 Full!' : '金币不足! Not enough gold!');
                    this.toast(msg);
                }
                break;
            case 'ultReady':
                if (ev.slot === this.state.mySlot) this.banner('大招就绪! ULT READY!', 1300);
                break;
            case 'summonWarn':
                this.fx.playSummonStrike(ev);
                this.toast('⚠️ 闪电打击预警! Lightning Strike Incoming!');
                break;
            case 'summonDrone':
                this.toast('🛸 侦察无人机已部署! Scout Drone Deployed!');
                break;
            case 'summonWave':
                this.toast('🚩 超级小兵波出击! Super Minion Wave Deployed!');
                break;
            case 'summonFx': {
                this.fx.playSummonFx(ev);
                const def = getSummonDef(ev.id);
                if (def) this.toast(`${def.ico} ${def.nameZh} · ${def.nameEn}!`);
                break;
            }
            case 'cardPicked':
                if (ev.slot === this.state.mySlot && ev.card) {
                    this.toast(`已强化: ${ev.card.nameZh} ${ev.card.nameEn}`);
                }
                break;
            case 'pickup':
                this.fx.playPickup(ev);
                break;
            case 'clashStart':
                this.fx.playClashSpark(new THREE.Vector3(ev.x || 0, 0, ev.z || 0), 1.4);
                this.fx.shake(1.1, 0.12);
                break;
            case 'clashPulse':
                this.fx.playClashSpark(new THREE.Vector3(ev.x || 0, 0, ev.z || 0), 1.0);
                this.clashUI?.pulse();
                this.state.players[ev.slot]?.hero.playAnim('attack');
                break;
            case 'clashEnd':
                this.fx.playClashShove(new THREE.Vector3(ev.x || 0, 0, ev.z || 0), ev.winner === this.state.mySlot);
                this.clashUI?.hide();
                break;
            case 'ko':
                if (p) p.hero.playAnim('ko');
                this.clashUI?.hide();
                if (!this.isMoba() || ev.slot === this.state.mySlot || ev.killer === this.state.mySlot) {
                    this.banner('KO!', 1400);
                }
                break;
            case 'phase':
                if (ev.phase === 'countdown') this.banner(ev.timeLeft || '3');
                if (ev.phase === 'fight') this.banner(t('fight'), 1000);
                if (ev.phase === 'idle') {
                    this.state.players.forEach((ph, i) => {
                        const snapP = this.state.snapshot?.players[i];
                        if (ph && snapP) {
                            ph.group.position.set(snapP.x, 0, snapP.z);
                            ph.group.rotation.y = i === 0 ? Math.PI : 0;
                            ph.buffer = [];
                        }
                    });
                }
                break;
            case 'roundEnd': {
                const win = ev.winner === this.state.mySlot;
                this.clashUI?.hide();
                this.banner(win ? t('win') : (ev.winner === -1 ? t('draw') : t('lose')));
                if (ev.winner !== -1) this.state.players[ev.winner]?.hero.playAnim('victory');
                break;
            }
            case 'matchEnd': {
                this.clashUI?.hide();
                const didWin = this.isMoba() ? (ev.winner === this.state.myTeam) : (ev.winner === this.state.mySlot);
                setTimeout(() => {
                    this.ui['result-title'].innerText = didWin ? t('win') : t('lose');
                    this.ui['result-score'].innerText = `${ev.score[0]} - ${ev.score[1]}`;
                    this.showScreen('result');
                }, 1800);
                break;
            }
        }
    }

    updateHUD(s) {
        if (s.type === 'moba') {
            const mins = String(Math.floor((s.time || 0) / 60)).padStart(2, '0');
            const secs = String((s.time || 0) % 60).padStart(2, '0');
            this._setText(this.ui['hud-timer'], `${mins}:${secs}`);
            this._setText(this.ui['hud-round'], `蓝 ${s.score[0]} : ${s.score[1]} 红`);

            const meSnap = s.players?.[this.state.mySlot];
            const myTeam = meSnap ? meSnap.team : this.state.myTeam;
            this.state.myTeam = myTeam;
            const meObj = this.state.players[this.state.mySlot];

            this.mobaEntities?.syncTowers(s.towers || [], myTeam, meObj?.group.position || null);
            this.mobaEntities?.syncMinions(s.minions || []);
            this.mobaEntities?.syncMonsters(s.monsters || []);
            this.mobaEntities?.syncDrones(s.drones || []);
            this.mobaEntities?.syncTanks(s.tanks || []);

            // Sync all hero cards, visible 3D equipment, status FX, visibility & overhead bars (up to 10 heroes!)
            (s.players || []).forEach((ps, slot) => {
                const ph = this.state.players[slot];
                if (!ps || !ph) return;
                const pct = ps.hp / Math.max(1, ps.maxHp);
                ph.group.visible = ps.visible !== false;
                if (slot !== this.state.mySlot && ps.visible !== false && Math.abs(ps.x) < 1000) {
                    if (ph.buffer.length === 0) {
                        ph.group.position.x += (ps.x - ph.group.position.x) * 0.4;
                        ph.group.position.z += (ps.z - ph.group.position.z) * 0.4;
                        ph.group.rotation.y = this.lerpAngle(ph.group.rotation.y, ps.ry || 0, 0.35);
                        ph.moving = !!ps.moving;
                    }
                }
                this.gear?.syncHero(slot, ph.key, ph.group, ps.items || []);
                ph.hero.setStatusTint(Object.keys(ps.status || {})[0]);
                this.fx.setStatusFx(slot, ps.status || {}, ph.group);
                if (ph.tag?.userData?.redraw && Math.abs(ph.tag.userData.lastPct - pct) > 0.005) {
                    ph.tag.userData.lastPct = pct;
                    ph.tag.userData.redraw(pct, ph.name);
                }

                if (slot === this.state.mySlot) {
                    const hpW = `${Math.round(pct * 1000) / 10}%`;
                    if (this._domCache.get('hpMeW') !== hpW) { this._domCache.set('hpMeW', hpW); this.ui['hp-me-fill'].style.width = hpW; }
                    this._setText(this.ui['hp-me-num'], `${Math.ceil(ps.hp)}/${ps.maxHp}`);
                    this._setText(this.ui['moba-lv'], `Lv.${ps.level || 1}`);
                    this._setText(this.ui['moba-gold'], `💰 ${ps.gold || 0}`);
                    this._setText(this.ui['moba-kda'], `${ps.kills || 0}/${ps.deaths || 0}`);
                    if (this.ui['moba-stealth']) this.ui['moba-stealth'].classList.toggle('hidden', !ps.inBush || !ps.alive);
                    if (this.ui['respawn-banner']) {
                        this.ui['respawn-banner'].classList.toggle('hidden', ps.alive);
                        if (!ps.alive) this._setText(this.ui['respawn-banner'], `复活倒计时 Respawning: ${ps.respawnT}s`);
                    }
                    // Non-blocking 3-card level-up tray
                    this.renderLevelUpOffer(ps.pendingOffer || null);

                    // Home shop & summon points buttons
                    if (this.ui['btn-shop']) this.ui['btn-shop'].classList.toggle('at-base', !!ps.inShop);
                    this._setText(this.ui['summon-pts-txt'], Math.floor(ps.summonPts || 0));
                    if (this.ui['btn-summon']) this.ui['btn-summon'].classList.toggle('can-afford', (ps.summonPts || 0) >= 4);
                    if (this.state.shopOpen) this.renderShop();
                    if (this.state.summonOpen) this.renderSummonShop();

                    // Skill buttons: ATK, Q, R, F (loadout), Flash (D), and Energy Ultimate (E)
                    ['atk', 'q', 'r', 'f', 'flash'].forEach(k => {
                        const btn = this.ui[`btn-${k}`];
                        if (!btn) return;
                        const val = ps.cds?.[k] || 0;
                        let max = 6.0;
                        if (k === 'atk') max = HEROES[ph.key].atkRate;
                        else if (k === 'flash') max = 90;
                        else {
                            const pid = ps.loadout?.[k === 'q' ? 0 : (k === 'r' ? 1 : 2)];
                            max = getHeroPoolSkill(ph.key, pid)?.cd || 6.0;
                            const lvEl = this.ui[`lv-${k}`];
                            const lv = ps.skillLvs?.[pid] || 1;
                            if (lvEl) {
                                lvEl.innerText = lv >= 5 ? '★' : String(lv);
                                lvEl.classList.toggle('evo', lv >= 5);
                            }
                        }
                        btn.querySelector('.cd-mask').style.setProperty('--cd', Math.min(1, val / max));
                        btn.querySelector('.cd-txt').innerText = val > 0 ? val.toFixed(1) : '';
                        btn.disabled = val > 0 || !ps.alive;
                    });

                    // Energy Ultimate button (no CD — 0..100 energy bar!)
                    const eBtn = this.ui['btn-e'];
                    if (eBtn) {
                        const en = Math.min(100, Math.max(0, ps.energy || 0));
                        const ready = en >= 100 && ps.alive;
                        eBtn.querySelector('.cd-mask').style.setProperty('--cd', 1 - en / 100);
                        eBtn.querySelector('.cd-txt').innerText = '';
                        eBtn.classList.toggle('ult-ready', ready);
                        eBtn.disabled = !ready;
                        if (this.ui['ult-energy-txt']) this.ui['ult-energy-txt'].innerText = ready ? '满能!' : `${en}%`;
                    }
                }
            });

            // Top-right HUD card shows Enemy Crystal HP in MOBA mode!
            const enemyCrystal = (s.towers || []).find(tw => tw.tier === 'crystal' && tw.team !== myTeam);
            if (enemyCrystal) {
                const cpct = enemyCrystal.hp / Math.max(1, enemyCrystal.maxHp);
                this.ui['hp-opp-fill'].style.width = (cpct * 100) + '%';
                this.ui['hp-opp-num'].innerText = `${enemyCrystal.hp}/${enemyCrystal.maxHp}`;
                const oppNameEl = this.ui['hud-opp'].querySelector('#name-opp');
                if (oppNameEl) oppNameEl.innerText = '敌水晶 Crystal';
            }
            return;
        }

        // --- Classic 1v1 Duel HUD (100% preserved!) ---
        this.ui['hud-timer'].innerText = s.timeLeft;
        this.ui['hud-round'].innerText = t('round', { n: s.round });
        this.pickups?.sync(s.pickups || []);
        const meName = this.state.players[this.state.mySlot]?.name || 'ME';
        const oppName = this.state.players[1 - this.state.mySlot]?.name || 'OPP';
        this.clashUI?.sync(s.clash || null, this.state.mySlot, meName, oppName);

        [0, 1].forEach(slot => {
            const ps = s.players[slot], ph = this.state.players[slot];
            if (!ps || !ph) return;
            const suffix = slot === this.state.mySlot ? 'me' : 'opp';
            const pct = ps.hp / ps.maxHp;
            this.ui[`hp-${suffix}-fill`].style.width = (pct * 100) + '%';
            const shTxt = ps.shield > 0 ? ` (+${Math.ceil(ps.shield)})` : '';
            this.ui[`hp-${suffix}-num`].innerText = `${Math.ceil(ps.hp)}/${ps.maxHp}${shTxt}`;
            ph.hero.setStatusTint(Object.keys(ps.status)[0]);
            this.fx.setStatusFx(slot, ps.status, ph.group);

            // Sync world-space overhead mini HP bar
            if (ph.tag?.userData?.redraw && Math.abs(ph.tag.userData.lastPct - pct) > 0.005) {
                ph.tag.userData.lastPct = pct;
                ph.tag.userData.redraw(pct, ph.name);
            }

            if (slot === this.state.mySlot) {
                ['atk', 'q', 'e', 'r'].forEach(k => {
                    const btn = this.ui[`btn-${k}`], val = ps.cds[k], max = k === 'atk' ? HEROES[ph.key].atkRate : HEROES[ph.key].skills[k].cd;
                    btn.querySelector('.cd-mask').style.setProperty('--cd', val / max);
                    btn.querySelector('.cd-txt').innerText = val > 0 ? val.toFixed(1) : '';
                    btn.disabled = (k === 'atk' && s.clash) ? false : (val > 0);
                });
            }
        });
        const updatePips = (el, n) => el.querySelectorAll('span').forEach((s, i) => s.classList.toggle('win', i < n));
        updatePips(this.ui['pips-me'], s.score[this.state.mySlot]);
        updatePips(this.ui['pips-opp'], s.score[1 - this.state.mySlot]);
    }

    banner(txt, dur = 2000) {
        this.ui['banner'].innerText = txt;
        this.ui['banner'].classList.remove('hidden');
        if (this.btimer) clearTimeout(this.btimer);
        this.btimer = setTimeout(() => this.ui['banner'].classList.add('hidden'), dur);
    }

    cast(sk, aimed = null) {
        if (this.state.screen !== 'hud' || !this.state.snapshot) return;
        const meSnap = this.state.snapshot.players[this.state.mySlot];
        const me = this.state.players[this.state.mySlot];
        if (!meSnap || !me || meSnap.cds[sk] > 0 || !meSnap.alive) return;

        if (aimed && Number.isFinite(aimed.ry)) {
            me.group.rotation.y = aimed.ry;
            this.net.send({ t: 'cast', slot: sk, ry: aimed.ry, tx: aimed.tx, tz: aimed.tz });
        } else if (this.isMoba()) {
            // Smart-cast: let MobaSim target nearest enemy hero/minion/monster/tower cleanly
            this.net.send({ t: 'cast', slot: sk, ry: me.group.rotation.y });
        } else {
            const opp = this.state.players[1 - this.state.mySlot];
            if (opp) {
                const dx = opp.group.position.x - me.group.position.x;
                const dz = opp.group.position.z - me.group.position.z;
                const ry = Math.atan2(dx, dz);
                me.group.rotation.y = ry;
                this.net.send({ t: 'cast', slot: sk, ry, tx: opp.group.position.x, tz: opp.group.position.z });
            } else {
                this.net.send({ t: 'cast', slot: sk, ry: me.group.rotation.y });
            }
        }
    }

    lerpAngle(a, b, t) {
        const d = b - a;
        const s = ((d % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2) - Math.PI;
        return a + s * t;
    }

    loop() {
        requestAnimationFrame(() => this.loop());
        const dt = Math.min(this.clock.getDelta(), 0.1);
        this.elapsed += dt;
        this.state.fps = Math.round(1 / Math.max(dt, 0.001));

        if (this.state.screen === 'title') {
            this.titleHeroes.forEach(h => h.update(dt, { moving: true, alive: true }));
            this.state.cam.targetYaw += dt * 0.15;
        } else if (this.state.screen === 'select') {
            if (this.previewHero) this.previewHero.update(dt, { moving: false, alive: true });
        } else if (this.state.screen === 'hud') {
            if (this.hitstop > 0) {
                this.hitstop = Math.max(0, this.hitstop - dt);
            } else {
                this.updateMatch(dt);
            }
        }

        const fxDt = this.hitstop > 0 ? dt * 0.25 : dt;
        if (this.mobaMap) {
            const activeUnits = [];
            for (let i = 0; i < this.state.players.length; i++) {
                const ph = this.state.players[i];
                if (!ph || !ph.group.visible) continue;
                const mv = i === this.state.mySlot ? this.state.input.move : ph.moving;
                activeUnits.push({ x: ph.group.position.x, z: ph.group.position.z, moving: mv });
            }
            this.mobaMap.update(fxDt, this.elapsed, this.state.cam.focus.x, this.state.cam.focus.z, activeUnits);
            this.audio.setListener(this.state.cam.focus.x, this.state.cam.focus.z);
            // Throttle minimap redraw to ~10 fps (100ms) for big CPU savings!
            if (this.state.screen === 'hud' && (this.elapsed - this._lastMinimapT >= 0.10 || this._lastMinimapT < 0)) {
                this._lastMinimapT = this.elapsed;
                const meObj = this.state.players[this.state.mySlot];
                const localMe = meObj ? { x: meObj.group.position.x, z: meObj.group.position.z, ry: meObj.group.rotation.y } : null;
                this.minimap?.render(this.state.snapshot, this.state.mySlot, this.state.cam.focus, this.elapsed, localMe, this.state.cam.viewFootprint);
            }
        } else {
            this.arena?.update(fxDt, this.elapsed);
        }
        this.gear?.update(fxDt, this.elapsed);
        this.pickups?.update(fxDt, this.elapsed);
        this.updateCamera(dt);
        if (this.mobaMap) {
            this.mobaEntities?.update(fxDt, this.elapsed, this.camera, this.state.cam.focus.x, this.state.cam.focus.z);
        }
        this.fx.update(fxDt);
        if (this.comicPass) {
            this.comicPass.material.uniforms['uSpeedLines'].value = this.fx.speedLines || 0;
            this.comicPass.material.uniforms['uTime'].value = this.elapsed;
        }

        if (this.composer) this.composer.render();
        else this.renderer.render(this.scene, this.camera);

        // Auto quality tier: drop one tier if rolling FPS < 45 for 3 continuous seconds in gameplay
        if (this.state.screen === 'hud' && this.state.qualityPref === 'auto' && dt > 0.001) {
            this._smoothFps += (Math.min(120, 1 / dt) - this._smoothFps) * 0.08;
            if (this._smoothFps < 45 && this.state.qualityTier !== 'low') {
                this._lowFpsSec += dt;
                if (this._lowFpsSec >= 3.0) {
                    this._lowFpsSec = 0;
                    const nextTier = this.state.qualityTier === 'high' ? 'med' : 'low';
                    this.setQualityTier(nextTier, false);
                }
            } else {
                this._lowFpsSec = Math.max(0, this._lowFpsSec - dt * 0.5);
            }
        }

        // Dirty-checked DOM updates for shake, flash, and RTT badge (zero redundant style writes!)
        const shake = this.fx.getShakeOffset();
        const shakeCss = (shake.x === 0 && shake.y === 0) ? '' : `translate(${shake.x}px, ${shake.y}px)`;
        if (shakeCss !== this._lastShakeCss) {
            this._lastShakeCss = shakeCss;
            this.renderer.domElement.style.transform = shakeCss;
        }
        const flash = this.fx.getFlash();
        if (flash.alpha !== this._lastFlashAlpha) {
            this._lastFlashAlpha = flash.alpha;
            this.ui['flash'].style.opacity = flash.alpha;
            if (flash.alpha > 0) this.ui['flash'].style.backgroundColor = `#${flash.color.getHexString()}`;
        }
        if (this.net.rtt) {
            const rttTxt = `${this.net.rtt}ms`;
            if (rttTxt !== this._lastRttTxt) { this._lastRttTxt = rttTxt; this.ui['net-badge'].innerText = rttTxt; }
        }
    }

    updateMatch(dt) {
        const me = this.state.players[this.state.mySlot], opp = this.state.players[1 - this.state.mySlot];
        if (!me || !this.state.snapshot) return;

        const sm = this.state.snapshot.players && this.state.snapshot.players[this.state.mySlot];
        if (!sm) return;
        const inClash = !!this.state.snapshot.clash;
        const canMove = !inClash && sm.alive && this.state.snapshot.phase === 'fight' && !['stun', 'freeze', 'petrify', 'float', 'root'].some(s => sm.status[s]);

        if (canMove) {
            // Fixed Board-Game Camera Movement: W=-Z (up), S=+Z (down), A=-X (left), D=+X (right)
            let mx = 0, mz = 0;
            if (this.state.input.keys.has('KeyW') || this.state.input.keys.has('ArrowUp')) mz -= 1;
            if (this.state.input.keys.has('KeyS') || this.state.input.keys.has('ArrowDown')) mz += 1;
            if (this.state.input.keys.has('KeyA') || this.state.input.keys.has('ArrowLeft')) mx -= 1;
            if (this.state.input.keys.has('KeyD') || this.state.input.keys.has('ArrowRight')) mx += 1;
            if (this.state.input.joy.active) {
                mx = this.state.input.joy.dx;
                mz = this.state.input.joy.dz;
            }

            let qm = this.state.qaMove;
            if (qm && performance.now() / 1000 < qm.until) {
                mx = qm.dx; mz = qm.dz;
            } else {
                this.state.qaMove = null;
            }

            if (mx !== 0 || mz !== 0) {
                // Screen-relative movement strictly aligned with fixed MOBA camera yaw (W/Up = screen up, D/Right = screen right)
                const camYaw = this.isMoba() ? this.getMobaCamYaw() : 0;
                const moveAng = Math.atan2(mx, mz) + camYaw;
                const spdMul = (sm.status.slow ? 0.55 : 1) * (sm.status.haste ? 1.35 : 1);
                const mobaSpdBonus = this.isMoba() ? 1.3 : 0;
                const speed = (HEROES[me.key].moveSpd + mobaSpdBonus) * spdMul;
                me.group.position.x += Math.sin(moveAng) * speed * dt;
                me.group.position.z += Math.cos(moveAng) * speed * dt;
                if (this.isMoba()) {
                    clampMobaPos(this.state.gameMode, me.group.position);
                } else {
                    const d = Math.hypot(me.group.position.x, me.group.position.z);
                    if (d > ARENA_R) me.group.position.multiplyScalar(ARENA_R / d);
                }
                me.group.rotation.y = moveAng;
                this.state.input.move = true;
                this.state.positionedOnce = true;
            } else {
                this.state.input.move = false;
            }

            this.state.syncCounter += dt;
            if (this.state.syncCounter > 0.05 && this.state.positionedOnce) {
                this.net.send({ t: 'state', x: me.group.position.x, z: me.group.position.z, ry: me.group.rotation.y, moving: this.state.input.move });
                this.state.syncCounter = 0;
            }
            if (this.state.input.atk_key && sm.cds.atk <= 0) this.cast('atk');
        }

        if (this.aimState.active) {
            this.aim.tick(dt, me.group.position);
        }

        // Interpolate other heroes (supports 2 in Duel and up to 10 in MOBA)
        const interpNow = performance.now() - 100;
        this.state.players.forEach((p, i) => {
            if (!p || i === this.state.mySlot) return;
            if (p.buffer.length > 0) {
                while (p.buffer.length > 2 && p.buffer[1].t < interpNow) p.buffer.shift();
                const b0 = p.buffer[0], b1 = p.buffer[1];
                if (b1) {
                    const f = THREE.MathUtils.clamp((interpNow - b0.t) / (b1.t - b0.t), 0, 1);
                    p.group.position.set(THREE.MathUtils.lerp(b0.x, b1.x, f), 0, THREE.MathUtils.lerp(b0.z, b1.z, f));
                    p.group.rotation.y = this.lerpAngle(b0.ry, b1.ry, f);
                    p.moving = f < 0.5 ? b0.moving : b1.moving;
                }
            }
        });

        this.state.players.forEach((p, i) => {
            if (!p) return;
            const sp = this.state.snapshot?.players?.[i];
            const isAlive = sp ? (sp.alive !== false) : true;
            p.hero.update(dt, { moving: i === this.state.mySlot ? this.state.input.move : p.moving, alive: isAlive });
        });
        // In MOBA mode, server-side MobaSim runs all bot AI; keep client bot AI for classic Duel practice only
        if (this.net.mode === 'practice' && !this.isMoba()) this.runBotAI(dt);
    }

    setCamZoom(nextZoom, immediate = false) {
        const maxZ = this.isMoba() ? 2.4 : 1.32;
        const clamped = THREE.MathUtils.clamp(nextZoom, 0.52, maxZ);
        this.state.cam.targetZoom = clamped;
        if (immediate) this.state.cam.zoom = clamped;
        try { localStorage.setItem('ppa-cam-zoom', Math.min(clamped, 1.32).toFixed(3)); } catch {}
        this.syncZoomButtons();
    }

    syncZoomButtons() {
        const z = this.state.cam.targetZoom;
        const maxZ = this.isMoba() ? 2.38 : 1.31;
        if (this.ui['btn-zoom-in']) this.ui['btn-zoom-in'].disabled = z <= 0.53;
        if (this.ui['btn-zoom-out']) this.ui['btn-zoom-out'].disabled = z >= maxZ;
    }

    getMobaCamYaw() {
        // Standard Honor-of-Kings / LoL FIXED camera yaw — NEVER rotates on its own!
        // Team 0 (Blue base SW -> Red base NE): yaw = 0 (own base bottom-left, enemy top-right, 1:1 with minimap).
        // Team 1 (Red base NE -> Blue base SW): yaw = PI (180° mirrored so own base is ALSO bottom-left & enemy top-right).
        return this.state.myTeam === 1 ? Math.PI : 0;
    }

    // --- Standard Fixed-Angle MOBA Camera (53° pitch, FIXED yaw, smooth zero-lag follow) & Duel Oblique Camera ---
    applyBoardCamera() {
        const aspect = window.innerWidth / Math.max(1, window.innerHeight);
        const pitchRad = THREE.MathUtils.degToRad(39);
        const isPortrait = aspect < 1.0;

        if (this.isMoba()) {
            // Standard MOBA camera (Honor of Kings / LoL): 53° pitch, FIXED yaw (0° Blue / 180° Red),
            // zoomed out cleanly so you clearly see lanes, ground wayfinding arrows, nearby towers & camps.
            const fov = isPortrait ? 49 : 42;
            const mobaPitch = THREE.MathUtils.degToRad(53);
            const mobaYaw = this.getMobaCamYaw();
            this.camera.fov = fov;
            this.camera.aspect = aspect;
            this.camera.updateProjectionMatrix();

            const baseDist = isPortrait ? 32.5 : 31.5;
            const dist = baseDist * this.state.cam.zoom;
            const hDist = Math.cos(mobaPitch) * dist;
            const fx = this.state.cam.focus.x;
            const fz = this.state.cam.focus.z;
            this.camera.position.set(
                fx + Math.sin(mobaYaw) * hDist,
                Math.sin(mobaPitch) * dist,
                fz + Math.cos(mobaYaw) * hDist
            );
            this.camera.lookAt(fx, 0.35, fz);

            // Exact ground-plane viewport footprint for the minimap camera box
            const frustumH = 2 * dist * Math.tan(THREE.MathUtils.degToRad(fov * 0.5));
            this.state.cam.viewFootprint = {
                w: frustumH * aspect,
                h: frustumH / Math.sin(mobaPitch)
            };
            return;
        }

        const fov = isPortrait ? 46 : 38;
        this.camera.fov = fov;
        this.camera.aspect = aspect;
        this.camera.updateProjectionMatrix();

        const tanHalfV = Math.tan(THREE.MathUtils.degToRad(fov * 0.5));
        const distV = 16.5;
        const distH = 8.45 / (tanHalfV * Math.max(0.42, aspect)) - (isPortrait ? 1.8 : 0);
        const baseDist = isPortrait ? Math.max(distH, 28.5) : Math.max(distV, distH);
        const zoom = this.state.cam.zoom;
        const dist = baseDist * zoom;

        const lookZ = (isPortrait ? 1.1 : 2.35) * THREE.MathUtils.lerp(0.65, 1.05, (zoom - 0.52) / (1.32 - 0.52));
        this.camera.position.set(0, Math.sin(pitchRad) * dist, Math.cos(pitchRad) * dist + lookZ);
        this.camera.lookAt(0, 0, lookZ);
    }

    updateCamera(dt) {
        if (this.state.screen === 'hud') {
            this.state.cam.zoom += (this.state.cam.targetZoom - this.state.cam.zoom) * (1 - Math.exp(-14 * dt));
            if (this.isMoba()) {
                const target = this.state.cam.freeLook || this.state.players[this.state.mySlot]?.group.position;
                if (target) {
                    const dx = target.x - this.state.cam.focus.x;
                    const dz = target.z - this.state.cam.focus.z;
                    if (!this.state.cam.freeLook && Math.hypot(dx, dz) > 24) {
                        // Snap cleanly on spawn/respawn so the camera never sweeps across the map
                        this.state.cam.focus.x = target.x;
                        this.state.cam.focus.z = target.z;
                    } else {
                        const rate = this.state.cam.freeLook ? 24 : 18;
                        const k = 1 - Math.exp(-rate * dt);
                        this.state.cam.focus.x += dx * k;
                        this.state.cam.focus.z += dz * k;
                    }
                }
            }
            this.applyBoardCamera();
            return;
        }
        // Menu / Title / Select scenic camera
        const aspectM = window.innerWidth / Math.max(1, window.innerHeight);
        this.camera.fov = aspectM < 1 ? 52 : 45;
        this.camera.updateProjectionMatrix();
        const r = aspectM < 1 ? 10.6 : 8.6;
        this.state.cam.targetYaw += dt * 0.1;
        this.camera.position.set(Math.sin(this.state.cam.targetYaw) * r, aspectM < 1 ? 4.2 : 3.4, Math.cos(this.state.cam.targetYaw) * r);
        this.camera.lookAt(0, 0.9, 0);
    }

    runBotAI(dt) {
        if (this.state.botCfg.idle) return;
        const bot = this.state.snapshot.players[1], me = this.state.snapshot.players[0];
        if (!bot.alive || this.state.snapshot.phase !== 'fight') return;

        if (this.state.snapshot.clash) {
            // Bot mashes at fun human pace (~4.5 taps/sec) during Body Clash
            const now = performance.now() / 1000;
            if (now > (this.state.botCfg.nextClashMash || 0)) {
                this.net.botSend({ t: 'cast', slot: 'atk' });
                this.state.botCfg.nextClashMash = now + 0.19 + Math.random() * 0.08;
            }
            return;
        }

        const h = HEROES[bot.hero], dx = me.x - bot.x, dz = me.z - bot.z, d = Math.hypot(dx, dz) || 0.001;
        const now = performance.now() / 1000;

        let mx = 0, mz = 0, ry = Math.atan2(dx, dz);
        const strafe = Math.sin(now * 2) * 0.6;
        if (d > h.range * 0.85) { mx = dx / d + strafe * (dz / d); mz = dz / d - strafe * (dx / d); }
        else if (d < h.range * 0.4) { mx = -dx / d + strafe * (dz / d); mz = -dz / d - strafe * (dx / d); }
        else { mx = strafe * (dz / d); mz = -strafe * (dx / d); }

        this.net.botSend({ t: 'state', x: bot.x + mx * h.moveSpd * 0.05, z: bot.z + mz * h.moveSpd * 0.05, ry, moving: true });

        if (now > this.state.botCfg.nextActionT) {
            const slots = ['q', 'e', 'r'].filter(s => bot.cds[s] <= 0);
            if (d < h.range && bot.cds.atk <= 0) {
                this.net.botSend({ t: 'cast', slot: 'atk', ry });
            } else if (slots.length > 0 && d < 8) {
                const s = slots[Math.floor(Math.random() * slots.length)];
                this.net.botSend({ t: 'cast', slot: s, ry, tx: me.x + (Math.random() - 0.5), tz: me.z + (Math.random() - 0.5) });
                this.state.botCfg.nextActionT = now + 1.4 + Math.random() * 0.8;
            }
        }
    }

    setupQA() {
        window.__ppa = {
            get state() {
                const s = window.__ppa.app.state, snap = s.snapshot || { players: [{}, {}], score: [0, 0], phase: 'idle', round: 1, timeLeft: 90 };
                return {
                    screen: s.screen, mode: window.__ppa.app.net.mode, you: s.mySlot, code: window.__ppa.app.net.code,
                    phase: snap.phase, round: snap.round, timeLeft: snap.timeLeft, score: snap.score,
                    players: (snap.players || []).map((p, i) => p ? ({
                        slot: i, hero: p.hero, name: s.players[i]?.name || '...',
                        hp: p.hp, maxHp: p.maxHp, x: p.x, z: p.z, alive: p.alive, status: p.status
                    }) : null),
                    rtt: window.__ppa.app.net.rtt, fps: s.fps
                };
            },
            teleport: (slot, x, z) => {
                if (window.__ppa.app.net.mode !== 'practice') return;
                const sim = window.__ppa.app.net.localServer.sim;
                sim.players[slot].x = x; sim.players[slot].z = z; sim.lastStateT = 0;
                const ph = window.__ppa.app.state.players[slot];
                if (ph) {
                    ph.group.position.set(x, 0, z);
                    if (slot === window.__ppa.app.state.mySlot) window.__ppa.app.state.positionedOnce = true;
                }
            },
            move: (dx, dz, seconds) => {
                window.__ppa.app.state.qaMove = { dx, dz, until: performance.now() / 1000 + seconds };
            },
            faceOpponent: () => {
                const s = window.__ppa.app.state;
                const me = s.players[s.mySlot], opp = s.players[1 - s.mySlot];
                if (me && opp) {
                    const dx = opp.group.position.x - me.group.position.x;
                    const dz = opp.group.position.z - me.group.position.z;
                    me.group.rotation.y = Math.atan2(dx, dz);
                }
            },
            cast: (slot, aimed) => window.__ppa.app.cast(slot, aimed),
            startAim: (sk, tx, tz) => {
                const app = window.__ppa.app;
                const me = app.state.players[app.state.mySlot];
                if (!me) return false;
                app.beginAim(sk, 'key');
                if (tx !== undefined && tz !== undefined) {
                    app.aimState.moved = true;
                    app.aim.updateAim(me.group.position, tx, tz, ARENA_R);
                }
                return app.aimState.active;
            },
            releaseAim: (cancel = false) => window.__ppa.app.releaseAim(cancel),
            setZoom: (z, imm = true) => { window.__ppa.app.setCamZoom(z, imm); window.__ppa.app.applyBoardCamera(); return window.__ppa.app.state.cam.zoom; },
            getZoom: () => window.__ppa.app.state.cam.zoom,
            spawnPickup: (kind, x, z) => {
                const sim = window.__ppa.app.net.localServer?.sim;
                if (!sim) return null;
                const it = sim.spawnPickup(kind, x, z);
                window.__ppa.app.pickups?.sync(sim.pickups);
                return it;
            },
            startClash: () => {
                const sim = window.__ppa.app.net.localServer?.sim;
                if (!sim) return false;
                return sim.startClash();
            },
            setClashEnabled: (b) => {
                const sim = window.__ppa.app.net.localServer?.sim;
                return window.__ppa.app.clashUI?.setEnabled(b, sim);
            },
            setMode: (modeId) => { window.__ppa.app.selectGameMode(modeId); return window.__ppa.app.state.gameMode; },
            setCamFocus: (x, z, zoom) => {
                const app = window.__ppa.app;
                app.state.cam.freeLook = { x, z };
                app.state.cam.focus = { x, z };
                if (zoom !== undefined) { app.state.cam.zoom = zoom; app.state.cam.targetZoom = zoom; }
                app.applyBoardCamera();
            },
            clearCamFocus: () => { window.__ppa.app.state.cam.freeLook = null; },
            spawnWave: () => window.__ppa.app.net.localServer?.sim?.spawnWaveNow?.(),
            spawnEpic: () => window.__ppa.app.net.localServer?.sim?.spawnEpicNow?.(),
            openShop: (v = true) => window.__ppa.app.toggleShop(v),
            openSummon: (v = true) => window.__ppa.app.toggleSummonShop(v),
            buyItem: (itemId) => window.__ppa.app.net.send({ t: 'buy', itemId }),
            useSummon: (id, tx, tz) => window.__ppa.app.net.send({ t: 'summon', id, tx, tz }),
            castFlash: (ry, tx, tz) => window.__ppa.app.net.send({ t: 'flash', ry, tx, tz }),
            pickCard: (idx = 0) => window.__ppa.app.net.send({ t: 'pickCard', idx }),
            getPerfStats: () => {
                const app = window.__ppa.app;
                return {
                    drawCalls: app.renderer?.info?.render?.calls || 0,
                    triangles: app.renderer?.info?.render?.triangles || 0,
                    minions: app.mobaEntities?.minions?.size || 0,
                    monsters: app.mobaEntities?.monsters?.size || 0,
                    towers: app.mobaEntities?.towers?.size || 0,
                    players: app.state.players.filter(Boolean).length
                };
            },
            showScreen: (name) => window.__ppa.app.showScreen(name),
            app: this
        };
    }

    checkParams() {
        const p = new URLSearchParams(location.search);
        if (p.get('room')) this.startMatch('join', p.get('room'));
        else if (p.get('autostart')) this.startMatch(p.get('autostart'));
    }
}

new App();
