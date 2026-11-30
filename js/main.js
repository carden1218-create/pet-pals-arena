import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { HEROES, HERO_ORDER, t, setLang, getLang, ARENA_R, SITE_URL } from './config.js';
import { Net } from './net.js';
import { createHero } from './models.js';
import { createArena } from './arena.js';
import { FX } from './fx.js';
import { AimIndicator } from './aim.js';
import { PickupManager } from './pickups.js';
import { ClashController } from './clash.js';
import { getSkillIconSvg, getElementIconSvg, UI_ICONS } from './icons.js';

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
        this.scene = null;
        this.camera = null;
        this.arena = null;
        this.fx = null;
        this.aim = null;
        this.pickups = null;
        this.clashUI = null;
        this.hitstop = 0;
        this.net = new Net();
        this.clock = new THREE.Clock();
        this.elapsed = 0;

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
        this.state = {
            screen: 'title',
            mySlot: 0,
            myHeroKey: params.get('hero') || localStorage.getItem('ppa-hero') || 'chili',
            name: params.get('name') || localStorage.getItem('ppa-name') || `玩家${Math.floor(100 + Math.random() * 899)}`,
            snapshot: null,
            players: [null, null],
            input: { x: 0, z: 0, move: false, keys: new Set(), joy: { dx: 0, dz: 0, active: false }, atk_key: false },
            cam: { targetYaw: Math.PI, zoom: savedZoom, targetZoom: savedZoom, pinchDist: 0, pinchStartZoom: savedZoom },
            syncCounter: 0,
            fps: 60,
            botCfg: { idle: params.get('bot') === 'idle', nextActionT: 0, reactDelay: 0.25 }
        };

        this.ui = {};
        this.init();
    }

    async init() {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        this.renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('game'), antialias: true, powerPreference: 'high-performance' });
        this.renderer.setPixelRatio(dpr);
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.04;

        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.2, 400);

        this.arena = createArena(this.scene, this.renderer);
        this.aim = new AimIndicator(this.scene);
        this.pickups = new PickupManager(this.scene);
        this.clashUI = new ClashController({ enabled: true });
        this.fx = new FX(this.scene, this.camera, {
            getHeroPos: (slot) => this.state.players[slot]?.group.position || new THREE.Vector3(),
            getHeroGroup: (slot) => this.state.players[slot]?.group,
            getHeroKey: (slot) => this.state.players[slot]?.key,
            heroColors: Object.fromEntries(Object.entries(HEROES).map(([k, v]) => [k, v.colors])),
            heroWords: Object.fromEntries(Object.entries(HEROES).map(([k, v]) => [k, v.words]))
        });
        this.fx.localSlot = this.state.mySlot;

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
            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            this.composer = new EffectComposer(this.renderer);
            this.composer.setPixelRatio(dpr);
            this.composer.setSize(w, h);

            this.composer.addPass(new RenderPass(this.scene, this.camera));

            // Cheap high-threshold bloom: only bright additive FX glow, keeping crayon ink outlines razor sharp
            this.bloomPass = new UnrealBloomPass(
                new THREE.Vector2(Math.max(128, Math.floor(w * 0.5)), Math.max(128, Math.floor(h * 0.5))),
                0.28,  // strength
                0.42,  // radius
                0.92   // high threshold -> FX glow only!
            );
            this.composer.addPass(this.bloomPass);

            this.composer.addPass(new OutputPass());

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
            'hp-me-fill', 'hp-me-num', 'hp-opp-fill', 'hp-opp-num', 'name-me', 'name-opp',
            'hud-timer', 'hud-round', 'pips-me', 'pips-opp', 'btn-atk', 'btn-q', 'btn-e', 'btn-r',
            'joy-base', 'joy-knob', 'banner', 'net-badge', 'btn-menu', 'btn-zoom-in', 'btn-zoom-out', 'result-title', 'result-score',
            'btn-rematch', 'btn-home', 'flash', 'toast-area', 'hud-me', 'hud-opp'
        ];
        ids.forEach(id => this.ui[id] = document.getElementById(id));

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
        this.ui['btn-menu'].onclick = () => { if (confirm('Exit?')) location.reload(); };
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
        this.showPreviewHero(key);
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

    async startMatch(type, code) {
        this.state.name = this.ui['name-input'].value || this.state.name;
        localStorage.setItem('ppa-name', this.state.name);
        const profile = { name: this.state.name, hero: this.state.myHeroKey, lang: getLang() };

        try {
            if (type === 'practice') {
                const botHeros = HERO_ORDER.filter(h => h !== this.state.myHeroKey);
                const botHero = botHeros[Math.floor(Math.random() * botHeros.length)];
                this.net.startPractice(profile, botHero);
                this.showScreen('hud');
            } else {
                this.showScreen('wait');
                if (type === 'create') {
                    await this.net.createRoom(profile);
                    this.ui['room-code'].innerText = this.net.code;
                } else if (type === 'quick') {
                    this.ui['room-code'].innerText = '...';
                    await this.net.quickMatch(profile);
                } else if (type === 'join') {
                    await this.net.connectRoom(code, profile);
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
        }
    }

    toast(msg) {
        const div = document.createElement('div');
        div.className = 'toast';
        div.innerText = msg;
        this.ui['toast-area'].appendChild(div);
        setTimeout(() => div.remove(), 3000);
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

    beginAim(sk, source, clientX = 0, clientY = 0, pointerId = null) {
        if (this.state.screen !== 'hud' || !this.state.snapshot) return;
        const sm = this.state.snapshot.players[this.state.mySlot];
        const me = this.state.players[this.state.mySlot];
        const opp = this.state.players[1 - this.state.mySlot];
        if (!sm || !me || sm.cds[sk] > 0 || !sm.alive) return;

        const heroColor = HEROES[me.key]?.colors.main || '#ff6d28';
        const defaultTgt = (source === 'key' && this._lastMouseGround)
            ? this._lastMouseGround
            : (opp ? opp.group.position : me.group.position.clone().add(new THREE.Vector3(0, 0, -4)));

        if (this.aim.start(me.key, sk, heroColor, me.group.position, defaultTgt)) {
            this.aimState = {
                active: true,
                skill: sk,
                source,
                startTime: performance.now(),
                startX: clientX,
                startY: clientY,
                moved: false,
                pointerId
            };
            this.ui[`btn-${sk}`]?.classList.add('aiming');
        }
    }

    releaseAim(cancel = false) {
        if (!this.aimState.active) return;
        const st = { ...this.aimState };
        this.aimState.active = false;
        this.aimState.skill = null;
        this.aimState.pointerId = null;
        this.ui[`btn-${st.skill}`]?.classList.remove('aiming');

        const result = this.aim.stop();
        if (cancel || !result.active) return;

        const heldMs = performance.now() - st.startTime;
        const isQuickTap = heldMs < 170 && !st.moved;
        if (isQuickTap) {
            this.cast(st.skill); // quick-cast at nearest enemy
        } else {
            this.cast(st.skill, { ry: result.ry, tx: result.tx, tz: result.tz });
        }
    }

    bindEvents() {
        window.addEventListener('resize', () => {
            const w = window.innerWidth, h = window.innerHeight;
            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            this.renderer.setPixelRatio(dpr);
            this.renderer.setSize(w, h);
            this.camera.aspect = w / h;
            this.camera.updateProjectionMatrix();
            if (this.composer) {
                this.composer.setPixelRatio(dpr);
                this.composer.setSize(w, h);
                if (this.fxaaPass) this.fxaaPass.material.uniforms['resolution'].value.set(1 / (w * dpr), 1 / (h * dpr));
                if (this.bloomPass) this.bloomPass.resolution.set(Math.max(128, Math.floor(w * 0.5)), Math.max(128, Math.floor(h * 0.5)));
            }
            if (this.state.screen === 'hud') this.applyBoardCamera();
            this.updateOverheadScales();
        });

        // Desktop Keyboard: Hold Q/E/R to aim, release to cast (tap = quick-cast!)
        window.addEventListener('keydown', e => {
            if (this.state.screen !== 'hud') return;
            this.state.input.keys.add(e.code);
            if (e.repeat) return;
            if (e.code === 'KeyQ') this.beginAim('q', 'key');
            if (e.code === 'KeyE') this.beginAim('e', 'key');
            if (e.code === 'KeyR') this.beginAim('r', 'key');
            if (e.code === 'Escape' && this.aimState.active) this.releaseAim(true);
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
                        this.aim.updateAim(me.group.position, gPt.x, gPt.z, ARENA_R);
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
            const d = Math.hypot(dx, dy), r = Math.min(d, 50);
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

        // Action Skill Buttons: Atk taps immediately (or mashes during Body Clash!); Q/E/R support tap OR drag aim!
        this.ui['btn-atk'].addEventListener('pointerdown', (e) => {
            e.preventDefault();
            if (this.state.snapshot?.clash) {
                this.net.send({ t: 'cast', slot: 'atk' });
            } else {
                this.cast('atk');
            }
        });

        ['q', 'e', 'r'].forEach(sk => {
            const btn = this.ui[`btn-${sk}`];
            btn.addEventListener('pointerdown', (e) => {
                e.preventDefault();
                btn.setPointerCapture?.(e.pointerId);
                this.beginAim(sk, 'pointer', e.clientX, e.clientY, e.pointerId);
            });
            btn.addEventListener('pointermove', (e) => {
                if (!this.aimState.active || this.aimState.source !== 'pointer' || this.aimState.pointerId !== e.pointerId) return;
                const dx = e.clientX - this.aimState.startX;
                const dy = e.clientY - this.aimState.startY;
                const dist = Math.hypot(dx, dy);
                if (dist > 12) {
                    this.aimState.moved = true;
                    const me = this.state.players[this.state.mySlot];
                    if (me) {
                        const maxDrag = 72;
                        const norm = Math.min(dist, maxDrag) / maxDrag;
                        const ang = Math.atan2(dx, dy); // screen +X -> world +X, screen +Y -> world +Z!
                        const worldDist = norm * 9.0;
                        const wx = me.group.position.x + Math.sin(ang) * worldDist;
                        const wz = me.group.position.z + Math.cos(ang) * worldDist;
                        this.aim.updateAim(me.group.position, wx, wz, ARENA_R);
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
            this.fx.localSlot = m.you;
            this.ui['room-code'].innerText = this.net.code || '...';
        });
        this.net.on('lobby', (m) => {
            m.players.forEach(p => this.spawnHero(p.slot, p.hero, p.name));
            if (m.players.length === 2 && this.state.screen === 'wait') this.showScreen('hud');
        });
        this.net.on('snap', (m) => {
            const prevPhase = this.state.snapshot?.phase;
            const firstBoth = !this.state.snapshot && m.s.players.filter(Boolean).length === 2;
            this.state.snapshot = m.s;
            this.updateHUD(m.s);
            if (m.players && m.players.length === 2 && this.state.screen === 'wait') this.showScreen('hud');

            const phaseChangedToCountdown = prevPhase && prevPhase !== 'countdown' && m.s.phase === 'countdown';
            if (firstBoth || phaseChangedToCountdown) {
                m.s.players.forEach((p, i) => {
                    const ph = this.state.players[i];
                    if (ph && p) {
                        ph.group.position.set(p.x, 0, p.z);
                        ph.group.rotation.set(0, p.ry !== undefined ? p.ry : (i === 0 ? Math.PI : 0), 0);
                        ph.hero.playAnim('reset');
                        ph.buffer = [];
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
        const inv = 1 / 1.70; // compensate for 1.70x battle hero scale
        return isPhone ? [0.102 * inv, 0.033 * inv] : [0.125 * inv, 0.041 * inv];
    }

    updateOverheadScales() {
        const [sx, sy] = this.getOverheadScale();
        this.state.players.forEach(p => {
            if (p?.tag) p.tag.scale.set(sx, sy, 1);
        });
    }

    createOverheadBar(name, isMine) {
        const canvas = document.createElement('canvas');
        canvas.width = 320;
        canvas.height = 104;
        const tex = new THREE.CanvasTexture(canvas);
        tex.colorSpace = THREE.SRGBColorSpace;

        const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
            map: tex, depthTest: false, sizeAttenuation: false, transparent: true
        }));
        sprite.name = 'name_tag';
        sprite.renderOrder = 999;
        sprite.position.y = 1.56;

        const [sx, sy] = this.getOverheadScale();
        sprite.scale.set(sx, sy, 1);

        const redraw = (hpPct, label) => {
            const pct = THREE.MathUtils.clamp(hpPct, 0, 1);
            const ctx = canvas.getContext('2d');
            ctx.clearRect(0, 0, 320, 104);

            // Name pill
            ctx.fillStyle = '#2a1f36';
            ctx.beginPath(); ctx.roundRect(22, 4, 276, 48, 20); ctx.fill();
            ctx.fillStyle = isMine ? '#fff4c2' : '#ffe2e8';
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
                ctx.fillStyle = isMine ? '#5cd438' : '#ff546e';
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

    spawnHero(slot, heroKey, name) {
        const isMine = slot === this.state.mySlot;
        let p = this.state.players[slot];
        if (p && p.key === heroKey) {
            p.name = name;
            this.updateHudIdentity(slot, heroKey, name);
            if (isMine) this.setupActionButtons(heroKey);
            return;
        }
        if (p) { this.scene.remove(p.group); }
        const h = createHero(heroKey);

        // H1 + J1 + J2: Scale pets to 1.70x in compact R=8.2 arena so each pet is ~180-220px tall at 1280x720 with faces/sides clearly visible!
        h.group.scale.setScalar(1.70);

        // Add crisp ground ring & compact overhead HP+name plate for board-game readability
        h.group.add(this.createGroundRing(isMine));
        const tag = this.createOverheadBar(name, isMine);
        h.group.add(tag);

        const snapP = this.state.snapshot?.players[slot];
        if (snapP) {
            h.group.position.set(snapP.x, 0, snapP.z);
            h.group.rotation.y = snapP.ry !== undefined ? snapP.ry : (slot === 0 ? Math.PI : 0);
        } else {
            h.group.position.set(0, 0, slot === 0 ? 4.6 : -4.6);
            h.group.rotation.y = slot === 0 ? Math.PI : 0;
        }

        this.scene.add(h.group);
        this.state.players[slot] = { group: h.group, hero: h, key: heroKey, name, buffer: [], moving: false, tag };

        this.updateHudIdentity(slot, heroKey, name);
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
        ['atk', 'q', 'e', 'r'].forEach(id => {
            const btn = this.ui[`btn-${id}`], sk = h.skills[id];
            btn.querySelector('.ico').innerHTML = getSkillIconSvg(heroKey, id);
            btn.dataset.elem = h.element;
            let slotEl = btn.parentElement;
            let lbl = slotEl.querySelector('.btn-label');
            if (!lbl) { lbl = document.createElement('span'); lbl.className = 'btn-label'; slotEl.appendChild(lbl); }
            if (l === 'bi') {
                lbl.innerHTML = `<span class="lbl-zh">${sk.nameZh}</span><span class="lbl-en">${sk.nameEn}</span>`;
            } else {
                lbl.innerText = l === 'zh' ? sk.nameZh : sk.nameEn;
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
                this.fx.playHit(ev, this.state.players[ev.src]?.key);
                this.state.players[ev.target]?.hero.playAnim('hit');
                // M1: Brief anime impact freeze (hitstop ~45-65ms) for snappy hit feel!
                if (ev.dmg > 0) {
                    const isHeavy = !!ev.crit || ev.dmg >= 65 || (ev.id && !ev.id.endsWith('_atk'));
                    this.hitstop = Math.max(this.hitstop, ev.crit ? 0.065 : (isHeavy ? 0.055 : 0.042));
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
                this.banner('KO!', 1500);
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
            case 'matchEnd':
                this.clashUI?.hide();
                setTimeout(() => {
                    this.ui['result-title'].innerText = ev.winner === this.state.mySlot ? t('win') : t('lose');
                    this.ui['result-score'].innerText = `${ev.score[0]} - ${ev.score[1]}`;
                    this.showScreen('result');
                }, 2000);
                break;
        }
    }

    updateHUD(s) {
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
                    // Allow ATK button mashing during Body Clash regardless of atk CD!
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
        const opp = this.state.players[1 - this.state.mySlot];
        if (!meSnap || !me || meSnap.cds[sk] > 0 || !meSnap.alive) return;

        if (aimed && Number.isFinite(aimed.ry)) {
            me.group.rotation.y = aimed.ry;
            this.net.send({ t: 'cast', slot: sk, ry: aimed.ry, tx: aimed.tx, tz: aimed.tz });
        } else if (opp) {
            const dx = opp.group.position.x - me.group.position.x;
            const dz = opp.group.position.z - me.group.position.z;
            const ry = Math.atan2(dx, dz);
            me.group.rotation.y = ry;
            this.net.send({ t: 'cast', slot: sk, ry, tx: opp.group.position.x, tz: opp.group.position.z });
        } else {
            this.net.send({ t: 'cast', slot: sk, ry: me.group.rotation.y });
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
        this.arena?.update(fxDt, this.elapsed);
        this.pickups?.update(fxDt, this.elapsed);
        this.updateCamera(dt);
        this.fx.update(fxDt);

        if (this.composer) this.composer.render();
        else this.renderer.render(this.scene, this.camera);

        const shake = this.fx.getShakeOffset();
        this.renderer.domElement.style.transform = `translate(${shake.x}px, ${shake.y}px)`;
        const flash = this.fx.getFlash();
        this.ui['flash'].style.opacity = flash.alpha;
        this.ui['flash'].style.backgroundColor = `#${flash.color.getHexString()}`;
        if (this.net.rtt) this.ui['net-badge'].innerText = `${this.net.rtt}ms`;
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
                const moveAng = Math.atan2(mx, mz);
                const spdMul = (sm.status.slow ? 0.55 : 1) * (sm.status.haste ? 1.35 : 1);
                const speed = HEROES[me.key].moveSpd * spdMul;
                me.group.position.x += Math.sin(moveAng) * speed * dt;
                me.group.position.z += Math.cos(moveAng) * speed * dt;
                const d = Math.hypot(me.group.position.x, me.group.position.z);
                if (d > ARENA_R) me.group.position.multiplyScalar(ARENA_R / d);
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

        if (opp && opp.buffer.length > 0) {
            const now = performance.now() - 100;
            while (opp.buffer.length > 2 && opp.buffer[1].t < now) opp.buffer.shift();
            const b0 = opp.buffer[0], b1 = opp.buffer[1];
            if (b1) {
                const f = THREE.MathUtils.clamp((now - b0.t) / (b1.t - b0.t), 0, 1);
                opp.group.position.set(THREE.MathUtils.lerp(b0.x, b1.x, f), 0, THREE.MathUtils.lerp(b0.z, b1.z, f));
                opp.group.rotation.y = this.lerpAngle(b0.ry, b1.ry, f);
                opp.moving = f < 0.5 ? b0.moving : b1.moving;
            }
        }

        this.state.players.forEach((p, i) => {
            if (!p) return;
            const sp = this.state.snapshot?.players?.[i];
            const isAlive = sp ? (sp.alive !== false) : true;
            p.hero.update(dt, { moving: i === this.state.mySlot ? this.state.input.move : p.moving, alive: isAlive });
        });
        if (this.net.mode === 'practice') this.runBotAI(dt);
    }

    setCamZoom(nextZoom, immediate = false) {
        const clamped = THREE.MathUtils.clamp(nextZoom, 0.52, 1.32);
        this.state.cam.targetZoom = clamped;
        if (immediate) this.state.cam.zoom = clamped;
        try { localStorage.setItem('ppa-cam-zoom', clamped.toFixed(3)); } catch {}
        this.syncZoomButtons();
    }

    syncZoomButtons() {
        const z = this.state.cam.targetZoom;
        if (this.ui['btn-zoom-in']) this.ui['btn-zoom-in'].disabled = z <= 0.53;
        if (this.ui['btn-zoom-out']) this.ui['btn-zoom-out'].disabled = z >= 1.31;
    }

    // --- Item A + H1 + I + J1 + J2 + L1: Fixed 39° Oblique Camera with Player-Adjustable Distance Zoom ---
    applyBoardCamera() {
        const aspect = window.innerWidth / Math.max(1, window.innerHeight);
        const pitchRad = THREE.MathUtils.degToRad(39); // fixed 39° oblique pitch (same view angle for both players)
        const isPortrait = aspect < 1.0;
        const fov = isPortrait ? 50 : 38;
        this.camera.fov = fov;
        this.camera.aspect = aspect;
        this.camera.updateProjectionMatrix();

        // Base distance fits the entire compact R=8.2 arena edge-to-edge; player zoom adjusts distance only [0.52..1.32]!
        const tanHalfV = Math.tan(THREE.MathUtils.degToRad(fov * 0.5));
        const distV = 16.5;
        const distH = 8.65 / (tanHalfV * Math.max(0.42, aspect)) - (isPortrait ? 0.9 : 0);
        const baseDist = isPortrait ? Math.max(distH, 32) : Math.max(distV, distH);
        const zoom = this.state.cam.zoom;
        const dist = baseDist * zoom;

        // Balance 39° foreshortening gently with zoom so arena center stays framed
        const lookZ = (isPortrait ? 1.2 : 2.35) * THREE.MathUtils.lerp(0.65, 1.05, (zoom - 0.52) / (1.32 - 0.52));
        this.camera.position.set(0, Math.sin(pitchRad) * dist, Math.cos(pitchRad) * dist + lookZ);
        this.camera.lookAt(0, 0, lookZ);
    }

    updateCamera(dt) {
        if (this.state.screen === 'hud') {
            // Smoothly approach player's chosen zoom distance while keeping the fixed 39° oblique angle!
            this.state.cam.zoom += (this.state.cam.targetZoom - this.state.cam.zoom) * Math.min(1, dt * 12);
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
                    players: snap.players.map((p, i) => ({
                        slot: i, hero: p.hero, name: s.players[i]?.name || '...',
                        hp: p.hp, maxHp: p.maxHp, x: p.x, z: p.z, alive: p.alive, status: p.status
                    })),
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
