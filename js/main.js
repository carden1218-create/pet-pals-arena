import * as THREE from 'three';
import { HEROES, HERO_ORDER, t, setLang, getLang, ARENA_R, SITE_URL } from './config.js';
import { Net } from './net.js';
import { createHero } from './models.js';
import { createArena } from './arena.js';
import { FX } from './fx.js';

/**
 * 萌宠决斗场 · Pet Pals Arena — Main Controller
 * Fixed & Optimized by 哈基米
 */

class App {
    constructor() {
        this.renderer = null;
        this.scene = null;
        this.camera = null;
        this.arena = null;
        this.fx = null;
        this.net = new Net();
        this.clock = new THREE.Clock();
        
        const params = new URLSearchParams(location.search);
        this.state = {
            screen: 'title',
            mySlot: 0,
            myHeroKey: params.get('hero') || localStorage.getItem('ppa-hero') || 'chili',
            name: params.get('name') || localStorage.getItem('ppa-name') || `玩家${Math.floor(100 + Math.random() * 899)}`,
            snapshot: null,
            players: [null, null], 
            input: { x: 0, z: 0, move: false, keys: new Set(), joy: { dx: 0, dz: 0, active: false }, manualInputT: 0, atk_key: false },
            cam: { yaw: Math.PI, pitch: 0.45, dist: 7.5, manualYaw: 0, manualPitch: 0, targetYaw: Math.PI },
            syncCounter: 0,
            fps: 60,
            botCfg: { idle: params.get('bot') === 'idle', nextActionT: 0, reactDelay: 0.25 }
        };

        this.ui = {};
        this.init();
    }

    async init() {
        this.renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('game'), antialias: true });
        this.renderer.setPixelRatio(window.devicePixelRatio);
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.shadowMap.enabled = true;
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;

        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 1000);
        
        this.arena = createArena(this.scene, this.renderer);
        this.fx = new FX(this.scene, this.camera, {
            getHeroPos: (slot) => this.state.players[slot]?.group.position || new THREE.Vector3(),
            getHeroGroup: (slot) => this.state.players[slot]?.group,
            getHeroKey: (slot) => this.state.players[slot]?.key,
            heroColors: Object.fromEntries(Object.entries(HEROES).map(([k,v]) => [k, v.colors])),
            heroWords: Object.fromEntries(Object.entries(HEROES).map(([k,v]) => [k, v.words]))
        });
        this.fx.localSlot = this.state.mySlot;

        this.bindUI();
        this.bindEvents();
        this.setupTitleLineup();
        this.setupQA();
        this.checkParams();
        this.loop();
    }

    bindUI() {
        const ids = [
            'screen-title', 'screen-select', 'screen-wait', 'screen-result', 'hud',
            'name-input', 'btn-play', 'btn-lang', 'hero-cards', 'hero-detail',
            'btn-quick', 'btn-create', 'btn-join', 'join-code', 'btn-practice', 'btn-back',
            'room-code', 'btn-copy-link', 'btn-copy-code', 'wait-status', 'btn-cancel',
            'hp-me-fill', 'hp-me-num', 'hp-opp-fill', 'hp-opp-num', 'name-me', 'name-opp',
            'hud-timer', 'hud-round', 'pips-me', 'pips-opp', 'btn-atk', 'btn-q', 'btn-e', 'btn-r',
            'joy-base', 'joy-knob', 'banner', 'net-badge', 'btn-menu', 'result-title', 'result-score',
            'btn-rematch', 'btn-home', 'flash', 'toast-area', 'hud-me', 'hud-opp'
        ];
        ids.forEach(id => this.ui[id] = document.getElementById(id));

        this.ui['name-input'].value = this.state.name;
        this.applyLang();

        this.ui['btn-play'].onclick = () => this.showScreen('select');
        this.ui['btn-lang'].onclick = () => { setLang(getLang() === 'zh' ? 'en' : 'zh'); this.applyLang(); };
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
        this.ui['btn-menu'].onclick = () => { if(confirm('Exit?')) location.reload(); };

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
            const l = getLang();
            card.innerHTML = `
                <span class="card-elem">${h.emoji}</span>
                <div class="portrait-wrap"><span class="fallback-emoji">${h.emoji}</span></div>
                <span class="name">${l === 'zh' ? h.nameZh : h.nameEn}</span>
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

        const w = 128, h = 128;
        const tempScene = new THREE.Scene(); tempScene.background = new THREE.Color('#fff7e6');
        const tempCam = new THREE.PerspectiveCamera(40, 1, 0.1, 50);
        tempCam.position.set(0, 1.2, 2.8);
        tempCam.lookAt(0, 0.8, 0);

        const amb = new THREE.AmbientLight(0xffffff, 1.2);
        tempScene.add(amb);
        const dir = new THREE.DirectionalLight(0xffffff, 1.5);
        dir.position.set(2, 4, 3);
        tempScene.add(dir);

        const prevRt = this.renderer.getRenderTarget();
        const prevSize = new THREE.Vector2();
        this.renderer.getSize(prevSize);
        const prevPixelRatio = this.renderer.getPixelRatio();
        const prevAutoClear = this.renderer.autoClear;

        this.renderer.setPixelRatio(1);
        this.renderer.setSize(w, h, false);
        this.renderer.autoClear = true;

        HERO_ORDER.forEach(key => {
            try {
                const heroObj = createHero(key);
                heroObj.group.position.set(0, 0, 0);
                heroObj.group.rotation.y = 0.5;
                tempScene.add(heroObj.group);
                if (heroObj.playAnim) heroObj.playAnim('victory');

                this.renderer.render(tempScene, tempCam);
                const dataUrl = this.renderer.domElement.toDataURL('image/png');

                tempScene.remove(heroObj.group);
                if (heroObj.dispose) heroObj.dispose();

                const card = this.ui['hero-cards'].querySelector(`[data-hero="${key}"]`);
                if (card) {
                    const wrap = card.querySelector('.portrait-wrap');
                    if (wrap) {
                        wrap.innerHTML = `<img class="portrait" src="${dataUrl}" alt="${key}">`;
                    }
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

    applyLang() {
        const l = getLang();
        ['btn-play','btn-quick','btn-create','btn-join','btn-practice','btn-back','btn-home','btn-rematch'].forEach(k => {
            const btn = this.ui[k];
            if (btn) btn.innerText = t(k.replace('btn-',''));
        });
        const joinInput = this.ui['join-code'];
        if (joinInput) joinInput.placeholder = l === 'zh' ? '房间码 / Room code' : 'Room Code';
        this.ui['wait-status'].innerText = this.net.mode === 'online' ? t('wait_friend') : t('matching');
        document.querySelectorAll('.hero-card').forEach(c => {
            const h = HEROES[c.dataset.hero];
            c.querySelector('.name').innerText = l === 'zh' ? h.nameZh : h.nameEn;
        });
        this.selectHero(this.state.myHeroKey);
        if (this.state.players[this.state.mySlot]) this.setupActionButtons(this.state.players[this.state.mySlot].key);
    }

    selectHero(key) {
        if (!HEROES[key]) key = 'chili';
        this.state.myHeroKey = key;
        localStorage.setItem('ppa-hero', key);
        document.querySelectorAll('.hero-card').forEach(c => c.classList.toggle('selected', c.dataset.hero === key));
        
        const h = HEROES[key], l = getLang();
        this.ui['hero-detail'].querySelector('#det-emoji').innerText = h.emoji;
        this.ui['hero-detail'].querySelector('#det-name-zh').innerText = h.nameZh;
        this.ui['hero-detail'].querySelector('#det-name-en').innerText = h.nameEn;
        const tag = this.ui['hero-detail'].querySelector('#det-element');
        tag.className = `tag ${h.element}`; tag.innerText = h.element.toUpperCase();
        
        const setBar = (id, val, max) => this.ui['hero-detail'].querySelector(id).style.width = (val / max * 100) + '%';
        setBar('#bar-hp', h.maxHp, 1500); setBar('#bar-atk', h.dmg, 60); setBar('#bar-spd', h.moveSpd, 6); setBar('#bar-rng', h.range, 5);

        this.ui['hero-detail'].querySelector('#det-atk-desc').innerText = l === 'zh' ? h.skills.atk.descZh : h.skills.atk.descEn;
        ['q', 'e', 'r'].forEach(sk => {
            const s = h.skills[sk];
            this.ui['hero-detail'].querySelector(`#det-${sk}-name`).innerText = l === 'zh' ? s.nameZh : s.nameEn;
            this.ui['hero-detail'].querySelector(`#det-${sk}-cd`).innerText = s.cd + 's';
            this.ui['hero-detail'].querySelector(`#det-${sk}-desc`).innerText = l === 'zh' ? s.descZh : s.descEn;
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
            h.group.position.set(Math.cos(ang) * 6, 0, Math.sin(ang) * 6);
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
        }
    }

    toast(msg) {
        const div = document.createElement('div');
        div.className = 'toast'; div.innerText = msg;
        this.ui['toast-area'].appendChild(div);
        setTimeout(() => div.remove(), 3000);
    }

    copyToClipboard(text, msg) {
        navigator.clipboard.writeText(text).then(() => this.toast(msg)).catch(() => this.toast('Copy failed'));
    }

    bindEvents() {
        window.addEventListener('resize', () => {
            this.renderer.setSize(window.innerWidth, window.innerHeight);
            this.camera.aspect = window.innerWidth / window.innerHeight;
            this.camera.updateProjectionMatrix();
        });

        window.addEventListener('keydown', e => {
            if (this.state.screen !== 'hud') return;
            this.state.input.keys.add(e.code);
            if (e.code === 'KeyQ') this.cast('q');
            if (e.code === 'KeyE') this.cast('e');
            if (e.code === 'KeyR') this.cast('r');
            if (e.code === 'KeyJ' || e.code === 'Space') this.state.input.atk_key = true;
        });
        window.addEventListener('keyup', e => {
            this.state.input.keys.delete(e.code);
            if (e.code === 'KeyJ' || e.code === 'Space') this.state.input.atk_key = false;
        });

        let isDragging = false, lastX = 0, lastY = 0;
        const onDown = (e) => { 
            if (e.target.closest('button, .joystick, .action-bar')) return;
            const cx = e.clientX || (e.touches ? e.touches[0].clientX : 0);
            const cy = e.clientY || (e.touches ? e.touches[0].clientY : 0);
            if (cx < window.innerWidth * 0.4 && e.touches) return;
            isDragging = true; lastX = cx; lastY = cy;
        };
        const onMove = (e) => {
            if (!isDragging) return;
            const cx = e.clientX || (e.touches ? e.touches[0].clientX : 0);
            const cy = e.clientY || (e.touches ? e.touches[0].clientY : 0);
            this.state.cam.manualYaw -= (cx - lastX) * 0.008;
            this.state.cam.manualPitch = THREE.MathUtils.clamp(this.state.cam.manualPitch + (cy - lastY) * 0.005, -0.4, 0.4);
            lastX = cx; lastY = cy; this.state.input.manualInputT = performance.now();
        };
        const onUp = () => { isDragging = false; };
        this.renderer.domElement.addEventListener('mousedown', onDown);
        this.renderer.domElement.addEventListener('touchstart', onDown);
        window.addEventListener('mousemove', onMove);
        window.addEventListener('touchmove', onMove);
        window.addEventListener('mouseup', onUp);
        window.addEventListener('touchend', onUp);
        
        this.ui['joy-base'].addEventListener('touchstart', e => {
            this.state.input.joy.active = true;
            this.state.input.joy.baseX = e.touches[0].clientX;
            this.state.input.joy.baseY = e.touches[0].clientY;
        });
        window.addEventListener('touchmove', e => {
            if (!this.state.input.joy.active) return;
            const dx = e.touches[0].clientX - this.state.input.joy.baseX;
            const dy = e.touches[0].clientY - this.state.input.joy.baseY;
            const d = Math.sqrt(dx*dx + dy*dy), r = Math.min(d, 50);
            const a = Math.atan2(dy, dx);
            this.ui['joy-knob'].style.transform = `translate(${Math.cos(a)*r}px, ${Math.sin(a)*r}px)`;
            this.state.input.joy.dx = Math.cos(a) * (r / 50);
            this.state.input.joy.dz = Math.sin(a) * (r / 50);
        });
        window.addEventListener('touchend', () => {
            this.state.input.joy.active = false;
            this.ui['joy-knob'].style.transform = 'translate(0,0)';
            this.state.input.joy.dx = 0; this.state.input.joy.dz = 0;
        });

        ['atk', 'q', 'e', 'r'].forEach(sk => this.ui[`btn-${sk}`].onpointerdown = () => this.cast(sk));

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
            this.state.snapshot = m.s; this.updateHUD(m.s);
            if (m.players && m.players.length === 2 && this.state.screen === 'wait') this.showScreen('hud');
            
            const phaseChangedToCountdown = prevPhase && prevPhase !== 'countdown' && m.s.phase === 'countdown';
            if (firstBoth || phaseChangedToCountdown) {
                m.s.players.forEach((p, i) => {
                    const ph = this.state.players[i];
                    if (ph && p) {
                        ph.group.position.set(p.x, 0, p.z);
                        ph.group.rotation.y = p.ry !== undefined ? p.ry : (i === 0 ? Math.PI : 0);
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

    spawnHero(slot, heroKey, name) {
        let p = this.state.players[slot];
        if (p && p.key === heroKey) {
            p.name = name;
            const card = this.ui[slot === this.state.mySlot ? 'hud-me' : 'hud-opp'];
            card.querySelector(slot === this.state.mySlot ? '#name-me' : '#name-opp').innerText = `${HEROES[heroKey].emoji} ${name}`;
            if (slot === this.state.mySlot) this.setupActionButtons(heroKey);
            let existingTag = p.group.getObjectByName('name_tag');
            if (slot === this.state.mySlot && existingTag) p.group.remove(existingTag);
            else if (slot !== this.state.mySlot && !existingTag) p.group.add(this.createNameTag(name, slot));
            return;
        }
        if (p) { this.scene.remove(p.group); }
        const h = createHero(heroKey);
        if (slot !== this.state.mySlot) {
            h.group.add(this.createNameTag(name, slot));
        }
        
        const snapP = this.state.snapshot?.players[slot];
        if (snapP) {
            h.group.position.set(snapP.x, 0, snapP.z);
            h.group.rotation.y = snapP.ry !== undefined ? snapP.ry : (slot === 0 ? Math.PI : 0);
        } else {
            h.group.position.set(0, 0, slot === 0 ? 8 : -8);
            h.group.rotation.y = slot === 0 ? Math.PI : 0;
        }
        
        this.scene.add(h.group);
        this.state.players[slot] = { group: h.group, hero: h, key: heroKey, name: name, buffer: [], moving: false };
        
        const card = this.ui[slot === this.state.mySlot ? 'hud-me' : 'hud-opp'];
        card.querySelector(slot === this.state.mySlot ? '#name-me' : '#name-opp').innerText = `${HEROES[heroKey].emoji} ${name}`;
        if (slot === this.state.mySlot) this.setupActionButtons(heroKey);
    }

    setupActionButtons(heroKey) {
        const h = HEROES[heroKey], l = getLang();
        ['atk', 'q', 'e', 'r'].forEach(id => {
            const btn = this.ui[`btn-${id}`], sk = h.skills[id];
            btn.querySelector('.ico').innerText = sk.ico || '⚔️';
            let slotEl = btn.parentElement;
            let lbl = slotEl.querySelector('.btn-label');
            if (!lbl) { lbl = document.createElement('span'); lbl.className = 'btn-label'; slotEl.appendChild(lbl); }
            lbl.innerText = l === 'zh' ? sk.nameZh : sk.nameEn;
        });
    }

    createNameTag(name, slot) {
        const canvas = document.createElement('canvas');
        canvas.width = 384; canvas.height = 112;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#2a1f36'; ctx.beginPath(); ctx.roundRect(0, 0, 384, 112, 28); ctx.fill();
        ctx.fillStyle = '#ffe3e3'; ctx.beginPath(); ctx.roundRect(3, 3, 378, 106, 25); ctx.fill();
        ctx.font = 'bold 50px "Noto Sans SC", sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#2a1f36';
        ctx.fillText(name, 192, 73);
        const tex = new THREE.CanvasTexture(canvas);
        tex.colorSpace = THREE.SRGBColorSpace;
        const isPortrait = window.innerWidth < window.innerHeight;
        const scaleX = isPortrait ? 0.24 : 0.15;
        const scaleY = isPortrait ? 0.07 : 0.044;
        const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, sizeAttenuation: false, transparent: true }));
        sprite.name = 'name_tag';
        sprite.renderOrder = 999; sprite.position.y = 1.65; sprite.scale.set(scaleX, scaleY, 1);
        return sprite;
    }

    handleEvent(ev) {
        const p = this.state.players[ev.slot];
        if (!p) return;
        switch (ev.e) {
            case 'cast':
                this.fx.playCast(ev, new THREE.Vector3(ev.x, 0, ev.z), new THREE.Vector3(ev.tx, 0, ev.tz), p.key);
                p.hero.playAnim(ev.skill === 'e' ? 'ult' : 'attack');
                break;
            case 'hit':
                this.fx.playHit(ev, this.state.players[ev.src]?.key);
                this.state.players[ev.target]?.hero.playAnim('hit');
                break;
            case 'ko': p.hero.playAnim('ko'); this.banner('KO!', 1500); break;
            case 'phase':
                if (ev.phase === 'countdown') this.banner(ev.timeLeft || '3');
                if (ev.phase === 'fight') this.banner(t('fight'), 1000);
                if (ev.phase === 'idle') {
                    this.state.players.forEach((ph, i) => {
                        const snapP = this.state.snapshot?.players[i];
                        if (ph && snapP) { ph.group.position.set(snapP.x, 0, snapP.z); ph.group.rotation.y = i === 0 ? Math.PI : 0; ph.buffer = []; }
                    });
                }
                break;
            case 'roundEnd':
                const win = ev.winner === this.state.mySlot;
                this.banner(win ? t('win') : (ev.winner === -1 ? t('draw') : t('lose')));
                if (ev.winner !== -1) this.state.players[ev.winner]?.hero.playAnim('victory');
                break;
            case 'matchEnd':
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
        [0, 1].forEach(slot => {
            const ps = s.players[slot], ph = this.state.players[slot];
            if (!ps || !ph) return;
            const suffix = slot === this.state.mySlot ? 'me' : 'opp';
            this.ui[`hp-${suffix}-fill`].style.width = (ps.hp / ps.maxHp * 100) + '%';
            this.ui[`hp-${suffix}-num`].innerText = `${Math.ceil(ps.hp)}/${ps.maxHp}`;
            ph.hero.setStatusTint(Object.keys(ps.status)[0]);
            this.fx.setStatusFx(slot, ps.status, ph.group);
            if (slot === this.state.mySlot) {
                ['atk', 'q', 'e', 'r'].forEach(k => {
                    const btn = this.ui[`btn-${k}`], val = ps.cds[k], max = k === 'atk' ? HEROES[ph.key].atkRate : HEROES[ph.key].skills[k].cd;
                    btn.querySelector('.cd-mask').style.setProperty('--cd', val / max);
                    btn.querySelector('.cd-txt').innerText = val > 0 ? val.toFixed(1) : '';
                    btn.disabled = val > 0;
                });
            }
        });
        const updatePips = (el, n) => el.querySelectorAll('span').forEach((s, i) => s.classList.toggle('win', i < n));
        updatePips(this.ui['pips-me'], s.score[this.state.mySlot]);
        updatePips(this.ui['pips-opp'], s.score[1 - this.state.mySlot]);
    }

    banner(txt, dur = 2000) {
        this.ui['banner'].innerText = txt; this.ui['banner'].classList.remove('hidden');
        if (this.btimer) clearTimeout(this.btimer);
        this.btimer = setTimeout(() => this.ui['banner'].classList.add('hidden'), dur);
    }

    cast(sk) {
        if (this.state.screen !== 'hud' || !this.state.snapshot) return;
        const me = this.state.snapshot.players[this.state.mySlot], opp = this.state.players[1 - this.state.mySlot];
        if (!me || me.cds[sk] > 0 || !me.alive) return;
        if (opp) {
            const dx = opp.group.position.x - me.x, dz = opp.group.position.z - me.z;
            const ry = Math.atan2(dx, dz);
            this.state.players[this.state.mySlot].group.rotation.y = ry;
            this.net.send({ t: 'cast', slot: sk, ry, tx: opp.group.position.x, tz: opp.group.position.z });
        } else {
            this.net.send({ t: 'cast', slot: sk, ry: this.state.players[this.state.mySlot].group.rotation.y });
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
        this.state.fps = Math.round(1 / dt);

        if (this.state.screen === 'title') {
            this.titleHeroes.forEach(h => h.update(dt, { moving: true, alive: true }));
            this.state.cam.targetYaw += dt * 0.15;
        } else if (this.state.screen === 'select') {
            if (this.previewHero) this.previewHero.update(dt, { moving: false, alive: true });
        } else if (this.state.screen === 'hud') {
            this.updateMatch(dt);
        }

        this.updateCamera(dt);
        this.fx.update(dt);
        this.renderer.render(this.scene, this.camera);
        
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
        const canMove = sm.alive && this.state.snapshot.phase === 'fight' && !['stun', 'freeze', 'petrify', 'float', 'root'].some(s => sm.status[s]);

        if (canMove) {
            let dx = 0, dz = 0;
            if (this.state.input.keys.has('KeyW')) dz += 1;
            if (this.state.input.keys.has('KeyS')) dz -= 1;
            if (this.state.input.keys.has('KeyA')) dx += 1;
            if (this.state.input.keys.has('KeyD')) dx -= 1;
            if (this.state.input.joy.active) { dx = -this.state.input.joy.dx; dz = -this.state.input.joy.dz; }

            let qm = this.state.qaMove;
            if (qm && performance.now() / 1000 < qm.until) {
                dx = qm.dx; dz = qm.dz;
            } else {
                this.state.qaMove = null;
            }

            if (dx !== 0 || dz !== 0) {
                const moveAng = qm ? Math.atan2(dx, dz) : (Math.atan2(dx, dz) + this.state.cam.yaw);
                const speed = HEROES[me.key].moveSpd * (sm.status.slow ? 0.55 : 1);
                me.group.position.x += Math.sin(moveAng) * speed * dt;
                me.group.position.z += Math.cos(moveAng) * speed * dt;
                const d = Math.sqrt(me.group.position.x**2 + me.group.position.z**2);
                if (d > ARENA_R) me.group.position.multiplyScalar(ARENA_R / d);
                me.group.rotation.y = moveAng; this.state.input.move = true;
                this.state.positionedOnce = true;
            } else this.state.input.move = false;

            this.state.syncCounter += dt;
            if (this.state.syncCounter > 0.05 && this.state.positionedOnce) {
                this.net.send({ t: 'state', x: me.group.position.x, z: me.group.position.z, ry: me.group.rotation.y, moving: this.state.input.move });
                this.state.syncCounter = 0;
            }
            if (this.state.input.atk_key && sm.cds.atk <= 0) this.cast('atk');
        }

        if (opp && opp.buffer.length > 0) {
            const now = performance.now() - 100;
            while (opp.buffer.length > 2 && opp.buffer[1].t < now) opp.buffer.shift();
            const b0 = opp.buffer[0], b1 = opp.buffer[1];
            if (b1) {
                const t = THREE.MathUtils.clamp((now - b0.t) / (b1.t - b0.t), 0, 1);
                opp.group.position.set(THREE.MathUtils.lerp(b0.x, b1.x, t), 0, THREE.MathUtils.lerp(b0.z, b1.z, t));
                opp.group.rotation.y = this.lerpAngle(b0.ry, b1.ry, t);
                opp.moving = t < 0.5 ? b0.moving : b1.moving;
            }
        }

        this.state.players.forEach((p, i) => {
            if (p) p.hero.update(dt, { moving: i === this.state.mySlot ? this.state.input.move : p.moving, alive: !!(this.state.snapshot.players[i] && this.state.snapshot.players[i].alive) });
        });
        if (this.net.mode === 'practice') this.runBotAI(dt);
    }

    updateCamera(dt) {
        const me = this.state.players[this.state.mySlot], opp = this.state.players[1 - this.state.mySlot];
        if (!me) {
            // menu camera: slow orbit outside the title lineup so no pet clips into the lens
            const aspectM = window.innerWidth / window.innerHeight;
            const r = aspectM < 1 ? 15 : 12.5;
            this.state.cam.targetYaw += dt * 0.1;
            this.camera.position.set(Math.sin(this.state.cam.targetYaw) * r, aspectM < 1 ? 5.5 : 4.5, Math.cos(this.state.cam.targetYaw) * r);
            this.camera.lookAt(0, 1.0, 0);
            return;
        }
        const lookTarget = me.group.position.clone().add(new THREE.Vector3(0, 1.0, 0));
        const aspect = window.innerWidth / window.innerHeight;
        this.camera.fov = aspect < 1 ? 55 : 50;
        this.camera.updateProjectionMatrix();

        if (this.state.screen === 'hud') {
            const yaw = me.group.rotation.y + Math.PI;
            const dist = aspect < 1 ? 9.0 : 6.5;
            const height = aspect < 1 ? 4.2 : 3.2;
            const idealPos = me.group.position.clone().add(new THREE.Vector3(Math.sin(yaw)*dist, height, Math.cos(yaw)*dist));
            this.camera.position.lerp(idealPos, 0.1);
            if (this.camera.position.distanceTo(me.group.position) < 4.5) {
                const dir = this.camera.position.clone().sub(me.group.position).normalize();
                this.camera.position.copy(me.group.position).add(dir.multiplyScalar(4.5));
            }
        } else {
            this.state.cam.targetYaw += dt * 0.1;
            const offset = new THREE.Vector3(Math.sin(this.state.cam.targetYaw)*7.5, 3.2, Math.cos(this.state.cam.targetYaw)*7.5);
            this.camera.position.copy(me.group.position).add(offset);
        }

        if (this.camera.position.y < 1.2) this.camera.position.y = 1.2;
        this.camera.lookAt(lookTarget);
    }

    runBotAI(dt) {
        if (this.state.botCfg.idle) return;
        const bot = this.state.snapshot.players[1], me = this.state.snapshot.players[0];
        if (!bot.alive || this.state.snapshot.phase !== 'fight') return;
        
        const h = HEROES[bot.hero], dx = me.x - bot.x, dz = me.z - bot.z, d = Math.sqrt(dx*dx + dz*dz);
        const now = performance.now() / 1000;
        
        let mx = 0, mz = 0, ry = Math.atan2(dx, dz);
        const strafe = Math.sin(now * 2) * 0.6;
        if (d > h.range * 0.85) { mx = dx/d + strafe * (dz/d); mz = dz/d - strafe * (dx/d); }
        else if (d < h.range * 0.4) { mx = -dx/d + strafe * (dz/d); mz = -dz/d - strafe * (dx/d); }
        else { mx = strafe * (dz/d); mz = -strafe * (dx/d); }

        this.net.botSend({ t: 'state', x: bot.x + mx * h.moveSpd * 0.05, z: bot.z + mz * h.moveSpd * 0.05, ry, moving: true });
        
        if (now > this.state.botCfg.nextActionT) {
            const slots = ['q', 'e', 'r'].filter(s => bot.cds[s] <= 0);
            if (d < h.range && bot.cds.atk <= 0) {
                this.net.botSend({ t: 'cast', slot: 'atk', ry });
            } else if (slots.length > 0 && d < 8) {
                const s = slots[Math.floor(Math.random() * slots.length)];
                this.net.botSend({ t: 'cast', slot: s, ry, tx: me.x + (Math.random()-0.5), tz: me.z + (Math.random()-0.5) });
                this.state.botCfg.nextActionT = now + 1.4 + Math.random() * 0.8;
            }
        }
    }

    setupQA() {
        window.__ppa = {
            get state() {
                const s = window.__ppa.app.state, snap = s.snapshot || { players: [{}, {}], score: [0,0], phase: 'idle', round: 1, timeLeft: 90 };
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
            cast: (slot) => window.__ppa.app.cast(slot),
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

