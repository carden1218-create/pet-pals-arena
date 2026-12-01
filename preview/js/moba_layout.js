/**
 * 萌宠决斗场 · Pet Pals Arena — Shared MOBA Map Layout & Mode Config (300×300 Enlarged Valley)
 * Pure JS (zero browser imports): shared identically between client & Cloudflare Worker.
 */

export const MOBA_SIZE = 300;
export const MOBA_HALF = 150;
export const MOBA_PLAY_HALF = 144;

export const MODES = {
    duel: {
        id: 'duel', type: 'duel', perTeam: 1, maxPlayers: 2,
        labelZh: '1v1 单挑', labelEn: '1v1 Duel',
        descZh: '经典圆台三局两胜', descEn: 'Classic arena Bo3',
        lanes: [], tiers: [], win: 'rounds', botFill: false
    },
    moba1v1: {
        id: 'moba1v1', type: 'moba', perTeam: 1, maxPlayers: 2,
        labelZh: '1v1 峡谷', labelEn: '1v1 Valley',
        descZh: '中路单线推塔破水晶', descEn: 'Mid lane & crystal push',
        lanes: ['mid'], tiers: ['outer', 'high'], win: 'crystal', botFill: true
    },
    moba2v2: {
        id: 'moba2v2', type: 'moba', perTeam: 2, maxPlayers: 4,
        labelZh: '2v2 峡谷', labelEn: '2v2 Valley',
        descZh: '中路+双野区推水晶', descEn: 'Mid lane + 2 jungles',
        lanes: ['mid'], tiers: ['outer', 'high'], win: 'crystal', botFill: true
    },
    moba3v3: {
        id: 'moba3v3', type: 'moba', perTeam: 3, maxPlayers: 6,
        labelZh: '3v3 峡谷', labelEn: '3v3 Valley',
        descZh: '三路轻推2塔破水晶', descEn: '3 lanes, 2 towers/lane',
        lanes: ['top', 'mid', 'bot'], tiers: ['outer', 'high'], win: 'crystal', botFill: true
    },
    moba5v5: {
        id: 'moba5v5', type: 'moba', perTeam: 5, maxPlayers: 10,
        labelZh: '5v5 峡谷', labelEn: '5v5 Valley',
        descZh: '完整三路大地图推水晶', descEn: 'Full 3-lane 300×300 map',
        lanes: ['top', 'mid', 'bot'], tiers: ['outer', 'inner', 'high'], win: 'crystal', botFill: true
    }
};

export const MODE_ORDER = ['duel', 'moba1v1', 'moba2v2', 'moba3v3', 'moba5v5'];

export function getModeCfg(modeId) {
    return MODES[modeId] || MODES.duel;
}

export const TEAM_BASES = {
    0: {
        team: 0, nameZh: '蓝方', nameEn: 'Blue', color: '#38a8ff',
        fountain: { x: -132, z: 132, r: 12.0 },
        crystal: { x: -112, z: 112 },
        spawns: [
            { x: -125, z: 125 },
            { x: -132, z: 119 },
            { x: -119, z: 132 },
            { x: -135, z: 127 },
            { x: -127, z: 135 }
        ]
    },
    1: {
        team: 1, nameZh: '红方', nameEn: 'Red', color: '#ff5a6e',
        fountain: { x: 132, z: -132, r: 12.0 },
        crystal: { x: 112, z: -112 },
        spawns: [
            { x: 125, z: -125 },
            { x: 132, z: -119 },
            { x: 119, z: -132 },
            { x: 135, z: -127 },
            { x: 127, z: -135 }
        ]
    }
};

// Waypoints from Team 0 base -> Team 1 base (Team 1 walks reversed)
export const LANE_WAYPOINTS = {
    mid: [
        [-106, 106], [-74, 74], [-38, 38], [0, 0], [38, -38], [74, -74], [106, -106]
    ],
    top: [
        [-114, 106], [-124, 64], [-124, 16], [-124, -44], [-118, -100], [-100, -118], [-44, -124], [16, -124], [64, -124], [106, -114]
    ],
    bot: [
        [-106, 114], [-64, 124], [-16, 124], [44, 124], [100, 118], [118, 100], [124, 44], [124, -16], [124, -64], [114, -106]
    ]
};

// Stealth grass patches (草丛): enemy loses vision unless ally inside bush or within 2.5u
export const BUSHES = [
    // Mid lane river flanks
    { id: 0,  x: -20, z: -4,  r: 5.4, lane: 'mid' },
    { id: 1,  x: 20,  z: 4,   r: 5.4, lane: 'mid' },
    { id: 2,  x: -4,  z: 20,  r: 5.4, lane: 'mid' },
    { id: 3,  x: 4,   z: -20, r: 5.4, lane: 'mid' },
    // River epic pit & south river brushes
    { id: 4,  x: -36, z: -56, r: 5.6, lane: 'river' },
    { id: 5,  x: -56, z: -36, r: 5.6, lane: 'river' },
    { id: 6,  x: 36,  z: 56,  r: 5.6, lane: 'river' },
    { id: 7,  x: 56,  z: 36,  r: 5.6, lane: 'river' },
    // Jungle buff guard bushes & mid-jungle crossings
    { id: 8,  x: -40, z: 70,  r: 5.2, lane: 'jungle' },
    { id: 9,  x: -70, z: 40,  r: 5.2, lane: 'jungle' },
    { id: 10, x: 40,  z: -70, r: 5.2, lane: 'jungle' },
    { id: 11, x: 70,  z: -40, r: 5.2, lane: 'jungle' },
    { id: 12, x: -64, z: 6,   r: 5.0, lane: 'jungle' },
    { id: 13, x: -6,  z: 64,  r: 5.0, lane: 'jungle' },
    { id: 14, x: 64,  z: -6,  r: 5.0, lane: 'jungle' },
    { id: 15, x: 6,   z: -64, r: 5.0, lane: 'jungle' },
    // Top lane edge bushes
    { id: 16, x: -134, z: -68, r: 5.6, lane: 'top' },
    { id: 17, x: -68,  z: -134, r: 5.6, lane: 'top' },
    { id: 18, x: -108, z: -92, r: 5.4, lane: 'top' },
    { id: 19, x: -92,  z: -108, r: 5.4, lane: 'top' },
    // Bot lane edge bushes
    { id: 20, x: 134, z: 68,  r: 5.6, lane: 'bot' },
    { id: 21, x: 68,  z: 134, r: 5.6, lane: 'bot' },
    { id: 22, x: 108, z: 92,  r: 5.4, lane: 'bot' },
    { id: 23, x: 92,  z: 108, r: 5.4, lane: 'bot' }
];

export function getBushAt(x, z) {
    for (let i = 0; i < BUSHES.length; i++) {
        const b = BUSHES[i];
        const dx = x - b.x, dz = z - b.z;
        if (dx * dx + dz * dz <= b.r * b.r) return i;
    }
    return -1;
}

export function getBiomeAt(x, z) {
    // Wide turquoise river crosses along x ≈ z diagonal in the center band
    if (Math.abs(x - z) < 11.5 && Math.abs(x + z) < 204) return 'river';
    if (x <= 0 && z >= 0) return 'orchard';
    if (x < 0 && z < 0) return 'snow';
    if (x >= 0 && z <= 0) return 'candy';
    return 'lava';
}

export function getTowersForMode(modeId) {
    const cfg = getModeCfg(modeId);
    if (cfg.type !== 'moba') return [];
    const tiers = cfg.tiers || ['outer', 'high'];
    const lanes = cfg.lanes || ['mid'];
    const list = [];

    const laneCoords = {
        mid: {
            0: { outer: [-34, 34], inner: [-60, 60], high: [-86, 86] },
            1: { outer: [34, -34], inner: [60, -60], high: [86, -86] }
        },
        top: {
            0: { outer: [-124, -32], inner: [-124, 24], high: [-122, 78] },
            1: { outer: [-32, -124], inner: [24, -124], high: [78, -122] }
        },
        bot: {
            0: { outer: [32, 124], inner: [-24, 124], high: [-78, 122] },
            1: { outer: [124, 32], inner: [124, -24], high: [122, -78] }
        }
    };

    for (const team of [0, 1]) {
        const base = TEAM_BASES[team];
        const s = team === 0 ? -1 : 1;

        // Main Crystal 水晶
        list.push({
            id: `crystal_${team}`, team, lane: 'base', tier: 'crystal',
            x: base.crystal.x, z: base.crystal.z,
            hp: 14000, maxHp: 14000, r: 3.8, range: 11.5, dmg: 225, gold: 0,
            reqAny: [`guardA_${team}`, `guardB_${team}`]
        });

        // Two Crystal Guard Towers
        const highIds = lanes.map(ln => `t_${team}_${ln}_high`);
        list.push({
            id: `guardA_${team}`, team, lane: 'base', tier: 'guard',
            x: base.crystal.x - s * 11.5, z: base.crystal.z + s * 4.8,
            hp: 9000, maxHp: 9000, r: 2.5, range: 10.6, dmg: 195, gold: 220,
            reqAny: highIds
        });
        list.push({
            id: `guardB_${team}`, team, lane: 'base', tier: 'guard',
            x: base.crystal.x - s * 4.8, z: base.crystal.z + s * 11.5,
            hp: 9000, maxHp: 9000, r: 2.5, range: 10.6, dmg: 195, gold: 220,
            reqAny: highIds
        });

        // Lane Towers
        for (const lane of lanes) {
            const cMap = laneCoords[lane][team];
            let prevId = null;
            for (const tier of tiers) {
                const [tx, tz] = cMap[tier];
                const id = `t_${team}_${lane}_${tier}`;
                const hp = tier === 'high' ? 9500 : (tier === 'inner' ? 9000 : 8500);
                list.push({
                    id, team, lane, tier,
                    x: tx, z: tz,
                    hp, maxHp: hp, r: 2.55, range: 10.6, dmg: tier === 'high' ? 190 : 170,
                    gold: tier === 'high' ? 250 : 180,
                    req: prevId
                });
                prevId = id;
            }
        }
    }
    return list;
}

export function getJungleCampsForMode(modeId) {
    const cfg = getModeCfg(modeId);
    if (cfg.type !== 'moba') return [];
    const midOnly = cfg.lanes.length === 1;

    // 6 distinct jungle creature species (red bull, blue stag, shadow wolf, moss golem, suncrest raptor, treasure crab) + River Boss Turtle!
    const allCamps = [
        // Team 0 (Blue) Jungle — 6 distinct species
        { id: 'red_0',    kind: 'red',    teamSide: 0, x: -28, z: 76,  count: 1, hp: 2900, dmg: 76, gold: 125, xp: 135, respawn: 70, inner: true },
        { id: 'blue_0',   kind: 'blue',   teamSide: 0, x: -76, z: 28,  count: 1, hp: 2700, dmg: 70, gold: 125, xp: 135, respawn: 70, inner: true },
        { id: 'wolf_0',   kind: 'wolf',   teamSide: 0, x: -58, z: 92,  count: 2, hp: 1150, dmg: 44, gold: 70,  xp: 80,  respawn: 70, inner: true },
        { id: 'golem_0',  kind: 'golem',  teamSide: 0, x: -92, z: 58,  count: 1, hp: 2200, dmg: 64, gold: 95,  xp: 105, respawn: 70, inner: true },
        { id: 'raptor_0', kind: 'raptor', teamSide: 0, x: -88, z: -12, count: 2, hp: 980,  dmg: 40, gold: 65,  xp: 75,  respawn: 70, inner: false },
        { id: 'crab_0',   kind: 'crab',   teamSide: 0, x: 14,  z: 88,  count: 1, hp: 1600, dmg: 38, gold: 110, xp: 90,  respawn: 70, inner: false },

        // Team 1 (Red) Jungle — mirrored 6 distinct species
        { id: 'red_1',    kind: 'red',    teamSide: 1, x: 28,  z: -76, count: 1, hp: 2900, dmg: 76, gold: 125, xp: 135, respawn: 70, inner: true },
        { id: 'blue_1',   kind: 'blue',   teamSide: 1, x: 76,  z: -28, count: 1, hp: 2700, dmg: 70, gold: 125, xp: 135, respawn: 70, inner: true },
        { id: 'wolf_1',   kind: 'wolf',   teamSide: 1, x: 58,  z: -92, count: 2, hp: 1150, dmg: 44, gold: 70,  xp: 80,  respawn: 70, inner: true },
        { id: 'golem_1',  kind: 'golem',  teamSide: 1, x: 92,  z: -58, count: 1, hp: 2200, dmg: 64, gold: 95,  xp: 105, respawn: 70, inner: true },
        { id: 'raptor_1', kind: 'raptor', teamSide: 1, x: 88,  z: 12,  count: 2, hp: 980,  dmg: 40, gold: 65,  xp: 75,  respawn: 70, inner: false },
        { id: 'crab_1',   kind: 'crab',   teamSide: 1, x: -14, z: -88, count: 1, hp: 1600, dmg: 38, gold: 110, xp: 90,  respawn: 70, inner: false },

        // River Treasure Scuttler (SE river pit, spawns early at 30s)
        { id: 'river_crab', kind: 'crab', teamSide: -1, x: 42, z: 42, count: 1, hp: 1900, dmg: 42, gold: 140, xp: 110, firstSpawn: 20, respawn: 90, inner: true },

        // River Epic Boss: Giant Crayon River Tortoise (NW river pit, spawns at 4:00 = 240s, respawns 3:00 = 180s)
        { id: 'epic_river', kind: 'epic', teamSide: -1, x: -46, z: -46, count: 1, hp: 10500, dmg: 150, gold: 280, xp: 260, firstSpawn: 240, respawn: 180, inner: true }
    ];

    return midOnly ? allCamps.filter(c => c.inner) : allCamps;
}

/** Clamp a MOBA entity position cleanly inside playable map bounds (and mid+jungle corridor in 1v1/2v2). */
export function clampMobaPos(modeId, p) {
    const cfg = getModeCfg(modeId);
    if (p.x < -MOBA_PLAY_HALF) p.x = -MOBA_PLAY_HALF;
    if (p.x > MOBA_PLAY_HALF) p.x = MOBA_PLAY_HALF;
    if (p.z < -MOBA_PLAY_HALF) p.z = -MOBA_PLAY_HALF;
    if (p.z > MOBA_PLAY_HALF) p.z = MOBA_PLAY_HALF;

    // For mid-only variants (1v1/2v2 MOBA), wall off the far NW/SE side lanes smoothly along |x + z| <= 96
    if (cfg.lanes.length === 1) {
        const diagOff = p.x + p.z;
        const limit = 96;
        if (Math.abs(diagOff) > limit) {
            const excess = (Math.abs(diagOff) - limit) * 0.5 * Math.sign(diagOff);
            p.x -= excess;
            p.z -= excess;
        }
    }
}

export function getHeroRoleLane(slotInTeam, modeId) {
    const cfg = getModeCfg(modeId);
    if (cfg.lanes.length === 1) return slotInTeam === 1 ? 'jungle' : 'mid';
    if (cfg.perTeam === 3) return ['mid', 'top', 'bot'][slotInTeam % 3];
    // 5v5: mid, top, bot, jungle, bot-support
    return ['mid', 'top', 'bot', 'jungle', 'bot'][slotInTeam % 5];
}
