export const HERO_ORDER = ['chili', 'lemon', 'blueberry', 'coco', 'taro', 'chestnut'];

export const HEROES = {
    chili: {
        key: 'chili', nameZh: '椒椒鼠', nameEn: 'Chili', emoji: '🌶️', element: 'fire',
        colors: { main: '#ff4b1f', belly: '#fff3d1', accent: '#4bb842', outline: '#2a1f36', proj: '#ffcd3c', core: '#fff', burst: '#ff9a44', wordOl: '#541c10', mid: '#ff8a2d' },
        moveSpd: 4.4, range: 3.35, atkRate: 0.56, dmg: 26, maxHp: 2300, melee: false,
        words: ['BURN!', 'HOT!', 'Sizzle!', 'SPICY!'],
        skills: {
            atk: { id: 'atk', nameZh: '火焰连珠', nameEn: 'Fire Bolts', descZh: '发射连串的小火球，命中时造成持续燃烧。', descEn: 'Shoots a series of fire bolts that apply burn on hit.' },
            q: { id: 'chili_fan', ico: '🔥', nameZh: '扇形喷火', nameEn: 'Fan Fire', cd: 5.0, descZh: '向前喷射大范围火焰，造成多段伤害并点燃敌人。', descEn: 'Sprays a cone of flames, dealing multiple hits and burning enemies.' },
            e: { id: 'chili_wall', ico: '🐉', nameZh: '辣椒火墙', nameEn: 'Fire Wall', cd: 9.0, descZh: '召唤一道炽热火墙，随后两道火龙将自动追击敌人。', descEn: 'Creates a long fire wall, then summons two fire dragons to chase the enemy.' },
            r: { id: 'chili_storm', ico: '🌪️', nameZh: '龙卷风暴', nameEn: 'Fire Storm', cd: 7.5, descZh: '向目标扇形区域射出四道旋转的火焰龙卷风。', descEn: 'Fires four swirling fire tornadoes in a fanned direction toward the target.' }
        }
    },
    lemon: {
        key: 'lemon', nameZh: '闪电鸡', nameEn: 'Lemon', emoji: '⚡', element: 'lightning',
        colors: { main: '#ffe44a', belly: '#ffffff', accent: '#269ef5', outline: '#2a1f36', proj: '#fff', core: '#269ef5', burst: '#fff', wordOl: '#123154', mid: '#ffd54a' },
        moveSpd: 4.9, range: 3.75, atkRate: 0.92, dmg: 38, maxHp: 2100, melee: false,
        words: ['ZAP!', 'SHOCK!', 'CRACK!', 'VOLT!'],
        skills: {
            atk: { id: 'atk', nameZh: '天雷劈击', nameEn: 'Thunder Strike', descZh: '召唤一道落雷瞬间击中目标。', descEn: 'Calls down a sudden lightning bolt to strike the target.' },
            q: { id: 'lemon_zeus', ico: '🌩️', nameZh: '闪电之力', nameEn: 'Zeus Power', cd: 7.0, descZh: '召唤雷鸟幻影，在数秒内连续轰击敌人。', descEn: 'Summons a Zeus-bird phantom to strike the enemy with 5 bolts.' },
            e: { id: 'lemon_storm', ico: '⛈️', nameZh: '雷暴旋击', nameEn: 'Lightning Storm', cd: 12.0, descZh: '天空变暗，数道强力雷击跟踪轰炸并造成晕眩。', descEn: 'Darkens the sky; thunderclouds follow the enemy with 6 heavy strikes.' },
            r: { id: 'lemon_arc', ico: '☁️', nameZh: '雷云轰炸', nameEn: 'Cloud Bomber', cd: 6.0, descZh: '向目标位置投射三朵积雨云，随后依次降下闪电。', descEn: 'Launches 3 charged clouds that strike the target area sequentially.' }
        }
    },
    blueberry: {
        key: 'blueberry', nameZh: '蓝莓枭', nameEn: 'Blueberry', emoji: '🫐', element: 'frost',
        colors: { main: '#3c7cf5', belly: '#ffffff', accent: '#80d8ff', outline: '#2a1f36', proj: '#80d8ff', core: '#fff', burst: '#80d8ff', wordOl: '#101e54', mid: '#5692ff' },
        moveSpd: 4.2, range: 3.45, atkRate: 0.62, dmg: 25, maxHp: 2200, melee: false,
        words: ['FREEZE!', 'COLD!', 'CHILL!', 'ICE!'],
        skills: {
            atk: { id: 'atk', nameZh: '冰霜溅射', nameEn: 'Ice Shard', descZh: '发射冰锥并在命中时爆炸减速周围敌人。', descEn: 'Fires an ice shard that splashes and slows enemies on hit.' },
            q: { id: 'blue_breath', ico: '🌬️', nameZh: '极寒吐息', nameEn: 'Frost Breath', cd: 5.5, descZh: '喷吐寒气造成持续减速，最后将敌人冻结。', descEn: 'Breathes frosty air to slow enemies, freezing them at the end.' },
            e: { id: 'blue_blizz', ico: '❄️', nameZh: '暴风雪域', nameEn: 'Blizzard', cd: 10.0, descZh: '升空并降下大范围暴风雪，造成高额伤害与冻结。', descEn: 'Flies up and unleashes a massive blizzard that freezes and rains icicles.' },
            r: { id: 'blue_mammoth', ico: '🐘', nameZh: '猛犸冲锋', nameEn: 'Mammoth Charge', cd: 8.0, descZh: '召唤巨大的猛犸象幻影发起直线冲撞。', descEn: 'Summons a giant phantom mammoth to charge forward, knocking back enemies.' }
        }
    },
    coco: {
        key: 'coco', nameZh: '椰椰獭', nameEn: 'Coco', emoji: '💧', element: 'water',
        colors: { main: '#2d9cff', belly: '#fff3d1', accent: '#4bb842', outline: '#2a1f36', proj: '#fff', core: '#2d9cff', burst: '#fff', wordOl: '#103454', mid: '#5cb0ff' },
        moveSpd: 4.7, range: 3.35, atkRate: 0.68, dmg: 24, maxHp: 2300, melee: false,
        words: ['WAVE!', 'CRASH!', 'SPLASH!', 'SOAK!'],
        skills: {
            atk: { id: 'atk', nameZh: '水浪击退', nameEn: 'Water Splash', descZh: '吐出水球造成轻微击退与减速。', descEn: 'Spits a water splash that causes minor knockback and slow.' },
            q: { id: 'coco_torn', ico: '🌪️', nameZh: '水龙卷', nameEn: 'Water Tornado', cd: 5.5, descZh: '释放一个移动的水卷风，持续推送路径上的敌人。', descEn: 'Releases a moving water tornado that pushes enemies along its path.' },
            e: { id: 'coco_tsunami', ico: '🌊', nameZh: '狂澜海啸', nameEn: 'Tsunami', cd: 10.0, descZh: '召唤巨浪席卷全场，附带沉船冲击与强力水涡。', descEn: 'Summons a giant wave with shipwreck, followed by a pulling whirlpool.' },
            r: { id: 'coco_bubble', ico: '🫧', nameZh: '气泡监牢', nameEn: 'Bubble Prison', cd: 7.0, descZh: '射出大气泡，命中后将敌人囚禁并使其浮空。', descEn: 'Fires a bubble projectile that floats the target upon hit.' }
        }
    },
    taro: {
        key: 'taro', nameZh: '芋岩熊', nameEn: 'Taro', emoji: '🪨', element: 'rock',
        colors: { main: '#9c8270', belly: '#f7d8ff', accent: '#a456ff', outline: '#2a1f36', proj: '#8c7464', core: '#fff', burst: '#9c8270', wordOl: '#3a2b1f', mid: '#bfa99b' },
        moveSpd: 4.1, range: 3.40, atkRate: 0.56, dmg: 46, maxHp: 2800, melee: false,
        words: ['SMASH!', 'CRUSH!', 'QUAKE!', 'ROCK!'],
        skills: {
            atk: { id: 'atk', nameZh: '巨岩震击', nameEn: 'Rock Fall', descZh: '投掷岩石在目标处造成震地伤害。', descEn: 'Hurls rocks that fall from above to deal area damage.' },
            q: { id: 'taro_spire', ico: '🌵', nameZh: '天降石锥', nameEn: 'Stone Spire', cd: 5.2, descZh: '在目标脚下召唤巨大的岩石锥刺。', descEn: 'Summons a giant stone spire to erupt at the target point.' },
            e: { id: 'taro_volcano', ico: '🌋', nameZh: '火山爆发', nameEn: 'Volcano', cd: 10.5, descZh: '唤起一座微型火山，连续喷发熔岩巨石。', descEn: 'Creates a mini-volcano that rains down 10 flaming boulders.' },
            r: { id: 'taro_quake', ico: '⚡', nameZh: '石化震荡', nameEn: 'Petrify Quake', cd: 7.5, descZh: '重踏大地发出冲击波，将周围敌人石化。', descEn: 'Stomps the ground with a shockwave that petrifies nearby enemies.' }
        }
    },
    chestnut: {
        key: 'chestnut', nameZh: '刺栗剑圣', nameEn: 'Chestnut', emoji: '⚔️', element: 'slash',
        colors: { main: '#8c7464', belly: '#fff3d1', accent: '#5cf2ff', outline: '#2a1f36', proj: '#5cf2ff', core: '#fff', burst: '#5cf2ff', wordOl: '#1f2e3a', mid: '#a68c7c' },
        moveSpd: 5.0, range: 2.55, atkRate: 0.50, dmg: 34, maxHp: 2600, melee: true,
        words: ['SLASH!', 'SWIFT!', 'CUT!', 'OH!'],
        skills: {
            atk: { id: 'atk', nameZh: '近战剑舞', nameEn: 'Sword Dance', descZh: '快速的近战挥砍，造成扇形伤害。', descEn: 'Quick melee slashes that deal damage in an arc.' },
            q: { id: 'sword_spin', ico: '🪚', nameZh: '狂旋剑轮', nameEn: 'Sword Spin', cd: 5.5, descZh: '三把锯齿剑围绕自身高速旋转，持续切割敌人。', descEn: 'Three saw-swords orbit the hero, dealing continuous damage.' },
            e: { id: 'sword_ride', ico: '✈️', nameZh: '御剑飞仙', nameEn: 'Sword Ride', cd: 11.0, descZh: '踏剑向前疾速突刺，随后引发剑气风暴。', descEn: 'Dashes on a giant sword, then unleashes a sword vortex.' },
            r: { id: 'sword_rain', ico: '🗡️', nameZh: '万剑齐发', nameEn: 'Sword Rain', cd: 7.5, descZh: '召唤剑阵从天而降，随后发生交叉剑气爆炸。', descEn: 'Summons a ring of swords to stab the ground and explode.' }
        }
    }
};

export const I18N = {
    bi: {
        'start': '开始游戏 PLAY',
        'play': '开始游戏 PLAY',
        'quick': '快速匹配 Quick Match',
        'create': '创建房间 Create',
        'join': '加入 Join',
        'practice': '单人练习 Practice',
        'back': '返回 Back',
        'rematch': '再来一局 Rematch',
        'home': '返回主页 Home',
        'wait_friend': '等待好友加入… Waiting...',
        'matching': '正在匹配对手… Matching...',
        'win': '胜利! VICTORY!',
        'lose': '失败... DEFEAT',
        'round': '第{n}局 · R{n}',
        'fight': '开打! FIGHT!',
        'ko': 'KO!',
        'draw': '平局! DRAW!',
        'copied': '已复制! Copied!',
        'full': '房间已满! Full!',
        'connecting': '连接中… Connecting...',
        'hp': '生命 HP',
        'atk': '攻击 ATK',
        'spd': '速度 SPD',
        'rng': '射程 RNG',
        'elem_fire': '火 FIRE',
        'elem_lightning': '雷 VOLT',
        'elem_frost': '冰 FROST',
        'elem_water': '水 WATER',
        'elem_rock': '岩 ROCK',
        'elem_slash': '剑 SLASH',
    },
    zh: {
        'start': '开始游戏',
        'play': '开始游戏',
        'quick': '快速匹配',
        'create': '创建房间',
        'join': '加入房间',
        'practice': '单人练习',
        'back': '返回',
        'rematch': '再来一局',
        'home': '返回主页',
        'wait_friend': '等待好友加入...',
        'matching': '正在匹配对手...',
        'win': '胜利!',
        'lose': '失败...',
        'round': '第 {n} 回合',
        'fight': '开打!',
        'ko': 'KO!',
        'draw': '平局!',
        'copied': '已复制!',
        'full': '房间已满!',
        'connecting': '连接中...',
        'hp': '生命',
        'atk': '攻击',
        'spd': '速度',
        'rng': '射程',
        'elem_fire': '火',
        'elem_lightning': '雷',
        'elem_frost': '冰',
        'elem_water': '水',
        'elem_rock': '岩',
        'elem_slash': '剑',
    },
    en: {
        'start': 'PLAY',
        'play': 'PLAY',
        'quick': 'Quick Match',
        'create': 'Create Room',
        'join': 'Join Room',
        'practice': 'Practice vs Bot',
        'back': 'Back',
        'rematch': 'Rematch',
        'home': 'Home',
        'wait_friend': 'Waiting for friend...',
        'matching': 'Matching opponent...',
        'win': 'Victory!',
        'lose': 'Defeat...',
        'round': 'Round {n}',
        'fight': 'FIGHT!',
        'ko': 'KO!',
        'draw': 'Draw!',
        'copied': 'Copied!',
        'full': 'Room is full!',
        'connecting': 'Connecting...',
        'hp': 'HP',
        'atk': 'Atk',
        'spd': 'Spd',
        'rng': 'Rng',
        'elem_fire': 'FIRE',
        'elem_lightning': 'VOLT',
        'elem_frost': 'FROST',
        'elem_water': 'WATER',
        'elem_rock': 'ROCK',
        'elem_slash': 'SLASH',
    }
};

let currentLang = localStorage.getItem('ppa-lang') || 'bi';
if (!I18N[currentLang]) currentLang = 'bi';
export function getLang() { return currentLang; }
export function setLang(l) { currentLang = I18N[l] ? l : 'bi'; localStorage.setItem('ppa-lang', currentLang); }
export function t(key, vars = {}) {
    let s = (I18N[currentLang] && I18N[currentLang][key]) || I18N.bi[key] || key;
    for (let k in vars) s = s.replaceAll(`{${k}}`, vars[k]);
    return s;
}

const params = new URLSearchParams(location.search);
export const SERVER_URL = params.get('server') || 'wss://pet-pals-arena-preview.carden1218.workers.dev';
export const HTTP_URL = SERVER_URL.replace('ws', 'http');
export const SITE_URL = 'https://carden1218-create.github.io/pet-pals-arena/preview/';

export const ROUND_TIME = 90;
export const ROUNDS_TO_WIN = 2;
export const ARENA_R = 8.2;
export { MODES, MODE_ORDER, getModeCfg } from './moba_layout.js';
