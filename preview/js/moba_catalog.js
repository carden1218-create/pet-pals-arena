/**
 * 萌宠决斗场 · Pet Pals Arena — Phase 2 Shared Catalog (Pure JS, No Imports)
 * Skill pools (6 choices per hero incl. mobility -> pick 3 before match + fixed Energy Ult),
 * 12 gen-2 Behaviour Perks, 18 Equipment Items (home-base shop + visible 3D gear), and 3 Shared Summons.
 */

export const HERO_SKILL_POOLS = {
    chili: {
        defaultLoadout: ['chili_fan', 'chili_storm', 'chili_rocket'],
        ult: { id: 'chili_wall', nameZh: '辣椒火墙', nameEn: 'Fire Wall', ico: '🐉', aim: { type: 'arrow', len: 8.5, width: 2.0, range: 8.5 }, descZh: '召唤炽热火墙与双火龙追击敌人', descEn: 'Summons a blazing fire wall + 2 homing dragons' },
        pool: [
            { id: 'chili_fan',    nameZh: '扇形喷火', nameEn: 'Fan Fire',      cd: 5.0, kind: 'cone',   dmgMul: 3.4, aim: { type: 'cone', range: 5.0, angle: 68 }, descZh: '前方扇形喷火并灼烧敌人', descEn: 'Cone of flames that burns enemies' },
            { id: 'chili_storm',  nameZh: '龙卷风暴', nameEn: 'Fire Storm',    cd: 7.5, kind: 'fanproj',dmgMul: 4.0, aim: { type: 'arrow', len: 9.5, width: 3.0, range: 9.5 }, descZh: '射出四道旋转火焰龙卷风', descEn: 'Fires 4 swirling fire tornadoes' },
            { id: 'chili_bomb',   nameZh: '爆辣炸弹', nameEn: 'Chili Bomb',    cd: 6.5, kind: 'lob',    dmgMul: 4.2, aim: { type: 'circle', radius: 2.4, maxRange: 8.8 }, descZh: '抛掷辣椒炸弹，1秒后炸出火圈', descEn: 'Lobs a chili bomb; erupts into fire ring after 1s' },
            { id: 'chili_oil',    nameZh: '辣油地板', nameEn: 'Chili Oil',     cd: 8.0, kind: 'zone',   dmgMul: 3.6, aim: { type: 'circle', radius: 3.1, maxRange: 8.2 }, descZh: '洒出辣油区域，减速滑倒并持续灼烧', descEn: 'Spills burning chili oil that slows & scorches' },
            { id: 'chili_shield', nameZh: '火焰护盾', nameEn: 'Flame Shield',  cd: 9.5, kind: 'shield', dmgMul: 2.6, aim: { type: 'self', radius: 2.6 }, descZh: '环绕护盾吸收伤害并反烫近身敌人', descEn: 'Orbiting fire shield absorbs dmg & burns nearby foes' },
            { id: 'chili_rocket', nameZh: '火箭冲刺', nameEn: 'Rocket Dash',   cd: 9.0, kind: 'dash',   dmgMul: 2.8, mobility: true, dashDist: 6.2, aim: { type: 'arrow', len: 6.2, width: 1.8, range: 6.2 }, descZh: '【位移】喷火前冲留下一路火痕，起手短暂无敌', descEn: '[Mobility] Rocket dash leaving fire trail + brief i-frame' }
        ]
    },
    lemon: {
        defaultLoadout: ['lemon_zeus', 'lemon_arc', 'lemon_blink'],
        ult: { id: 'lemon_storm', nameZh: '雷暴旋击', nameEn: 'Lightning Storm', ico: '⛈️', aim: { type: 'circle', radius: 3.4, maxRange: 9.5 }, descZh: '天空变暗，6道强力雷击轰炸并晕眩', descEn: 'Darkens sky with 6 heavy lightning strikes + stun' },
        pool: [
            { id: 'lemon_zeus',    nameZh: '闪电之力', nameEn: 'Zeus Power',      cd: 7.0, kind: 'multi_strike', dmgMul: 3.8, aim: { type: 'circle', radius: 2.0, maxRange: 9.2 }, descZh: '召唤雷鸟幻影连劈数道闪电', descEn: 'Summons Zeus-bird to strike with rapid bolts' },
            { id: 'lemon_arc',     nameZh: '雷云轰炸', nameEn: 'Cloud Bomber',    cd: 6.0, kind: 'multi_strike', dmgMul: 4.0, aim: { type: 'circle', radius: 2.6, maxRange: 9.0 }, descZh: '投射三朵雷云依次劈落闪电', descEn: 'Launches 3 thunderclouds striking sequentially' },
            { id: 'lemon_trap',    nameZh: '电磁陷阱', nameEn: 'Shock Trap',      cd: 7.5, kind: 'lob',          dmgMul: 3.5, status: { kind: 'stun', dur: 0.9 }, aim: { type: 'circle', radius: 2.2, maxRange: 8.5 }, descZh: '埋设电磁球，触发造成晕眩', descEn: 'Plants an electric mine that stuns foes' },
            { id: 'lemon_chain',   nameZh: '连锁闪电', nameEn: 'Chain Lightning', cd: 6.0, kind: 'chain',        dmgMul: 3.7, aim: { type: 'arrow', len: 9.0, width: 1.6, range: 9.0 }, descZh: '发射电弧在附近敌人间弹射3次', descEn: 'Lightning arc bouncing up to 3 nearby targets' },
            { id: 'lemon_feather', nameZh: '静电羽毛', nameEn: 'Static Feather',  cd: 5.5, kind: 'pierce',       dmgMul: 3.3, aim: { type: 'arrow', len: 10.0, width: 1.6, range: 10.0 }, descZh: '甩出高速穿透羽毛镖', descEn: 'Throws piercing high-speed static feathers' },
            { id: 'lemon_blink',   nameZh: '闪电跃迁', nameEn: 'Lightning Blink', cd: 9.5, kind: 'blink',        dmgMul: 2.6, mobility: true, dashDist: 6.0, aim: { type: 'arrow', len: 6.0, width: 1.6, range: 6.0 }, descZh: '【位移】化为闪电瞬移至目标点并放电', descEn: '[Mobility] Teleport as a lightning bolt with shock burst' }
        ]
    },
    blueberry: {
        defaultLoadout: ['blue_breath', 'blue_mammoth', 'blue_glide'],
        ult: { id: 'blue_blizz', nameZh: '暴风雪域', nameEn: 'Blizzard', ico: '❄️', aim: { type: 'circle', radius: 5.2, maxRange: 9.0 }, descZh: '降下暴风雪域造成大范围冻结与冰锥轰炸', descEn: 'Unleashes a massive freezing blizzard' },
        pool: [
            { id: 'blue_breath',  nameZh: '极寒吐息', nameEn: 'Frost Breath',   cd: 5.5, kind: 'cone',   dmgMul: 3.4, status: { kind: 'slow', dur: 2.2 }, aim: { type: 'cone', range: 4.8, angle: 64 }, descZh: '喷吐寒气减速并冻结敌人', descEn: 'Frost breath that slows and chills' },
            { id: 'blue_mammoth', nameZh: '猛犸冲锋', nameEn: 'Mammoth Charge', cd: 8.0, kind: 'line',   dmgMul: 4.1, kb: 2.2, aim: { type: 'arrow', len: 10.5, width: 2.4, range: 10.5 }, descZh: '召唤巨型冰猛犸直线冲撞击退', descEn: 'Summons giant frost mammoth to charge & knock back' },
            { id: 'blue_wall',    nameZh: '冰墙',     nameEn: 'Ice Wall',       cd: 9.0, kind: 'zone',   dmgMul: 3.0, status: { kind: 'root', dur: 1.0 }, aim: { type: 'circle', radius: 2.6, maxRange: 8.5 }, descZh: '升起冰墙阻挡并禁锢路径敌人', descEn: 'Raises an ice barrier that roots enemies' },
            { id: 'blue_mirror',  nameZh: '冰镜分身', nameEn: 'Ice Mirror',     cd: 8.5, kind: 'lob',    dmgMul: 3.9, status: { kind: 'freeze', dur: 0.9 }, aim: { type: 'circle', radius: 2.8, maxRange: 7.5 }, descZh: '留下冰分身短暂后爆裂冻结周围', descEn: 'Leaves an icy decoy that explodes & freezes' },
            { id: 'blue_snipe',   nameZh: '冰锥狙击', nameEn: 'Icicle Snipe',   cd: 6.5, kind: 'pierce', dmgMul: 4.4, aim: { type: 'arrow', len: 11.5, width: 1.5, range: 11.5 }, descZh: '远程高速长冰锥，越远越痛', descEn: 'Long-range icicle snipe dealing bonus distance dmg' },
            { id: 'blue_glide',   nameZh: '滑翔俯冲', nameEn: 'Glide Dive',     cd: 9.5, kind: 'dash',   dmgMul: 2.9, mobility: true, dashDist: 6.0, status: { kind: 'freeze', dur: 0.7 }, aim: { type: 'arrow', len: 6.0, width: 2.0, range: 6.0 }, descZh: '【位移】展翅滑翔，落地冰冻周围一圈', descEn: '[Mobility] Wing glide ending in a freezing ring' }
        ]
    },
    coco: {
        defaultLoadout: ['coco_torn', 'coco_bubble', 'coco_surf'],
        ult: { id: 'coco_tsunami', nameZh: '狂澜海啸', nameEn: 'Tsunami', ico: '🌊', aim: { type: 'arrow', len: 13.0, width: 5.5, range: 13.0 }, descZh: '召唤巨浪沉船席卷全场并引发水涡', descEn: 'Giant tidal wave + shipwreck & pulling whirlpool' },
        pool: [
            { id: 'coco_torn',      nameZh: '水龙卷',     nameEn: 'Water Tornado',    cd: 5.5, kind: 'pierce', dmgMul: 3.6, kb: 0.8, aim: { type: 'arrow', len: 8.5, width: 2.2, range: 8.5 }, descZh: '释放移动水龙卷推送路径敌人', descEn: 'Sends a moving waterspout pushing foes' },
            { id: 'coco_bubble',    nameZh: '气泡监牢',   nameEn: 'Bubble Prison',    cd: 7.5, kind: 'proj',   dmgMul: 4.0, status: { kind: 'float', dur: 1.2 }, aim: { type: 'arrow', len: 10.5, width: 2.0, range: 10.5 }, descZh: '射出巨型泡泡浮空囚禁目标', descEn: 'Giant bubble dome trapping target mid-air' },
            { id: 'coco_spring',    nameZh: '治愈泉',     nameEn: 'Healing Spring',   cd: 9.5, kind: 'heal',   dmgMul: 2.2, aim: { type: 'circle', radius: 3.2, maxRange: 7.5 }, descZh: '召唤清泉为自己与附近队友回复生命', descEn: 'Summons a spring healing self & nearby allies' },
            { id: 'coco_jet',       nameZh: '水枪连射',   nameEn: 'Water Jet',        cd: 5.0, kind: 'fanproj',dmgMul: 3.5, aim: { type: 'arrow', len: 9.2, width: 2.0, range: 9.2 }, descZh: '连射高压水柱击退敌人', descEn: 'High-pressure water jet barrage' },
            { id: 'coco_boomerang', nameZh: '椰子回旋镖', nameEn: 'Coco Boomerang',   cd: 6.5, kind: 'pierce', dmgMul: 4.1, aim: { type: 'arrow', len: 9.8, width: 1.8, range: 9.8 }, descZh: '投出椰子回旋镖来回造成两段伤害', descEn: 'Boomerang coconut hitting out and back' },
            { id: 'coco_surf',      nameZh: '冲浪',       nameEn: 'Surf',             cd: 9.0, kind: 'dash',   dmgMul: 2.8, mobility: true, dashDist: 6.5, kb: 1.6, aim: { type: 'arrow', len: 6.5, width: 2.2, range: 6.5 }, descZh: '【位移】踏浪疾滑并推开沿途敌人', descEn: '[Mobility] Surf slide knocking enemies aside' }
        ]
    },
    taro: {
        defaultLoadout: ['taro_spire', 'taro_quake', 'taro_slam'],
        ult: { id: 'taro_volcano', nameZh: '火山爆发', nameEn: 'Volcano', ico: '🌋', aim: { type: 'circle', radius: 4.2, maxRange: 9.0 }, descZh: '唤起火山连续喷发熔岩巨石', descEn: 'Mini-volcano raining flaming boulders' },
        pool: [
            { id: 'taro_spire',   nameZh: '天降石锥', nameEn: 'Stone Spire',   cd: 5.5, kind: 'lob',    dmgMul: 3.6, aim: { type: 'circle', radius: 2.0, maxRange: 8.8 }, descZh: '在目标处召唤巨型岩石尖刺', descEn: 'Erupts a giant stone spire at target' },
            { id: 'taro_quake',   nameZh: '石化震荡', nameEn: 'Petrify Quake', cd: 7.5, kind: 'nova',   dmgMul: 3.9, status: { kind: 'petrify', dur: 1.1 }, aim: { type: 'self', radius: 3.6 }, descZh: '重踏大地发出冲击波石化周围', descEn: 'Ground stomp petrifying nearby foes' },
            { id: 'taro_armor',   nameZh: '岩石护甲', nameEn: 'Rock Armor',    cd: 9.5, kind: 'shield', dmgMul: 2.4, aim: { type: 'self', radius: 2.4 }, descZh: '凝聚厚重岩壳获得高额护盾', descEn: 'Heavy rock shell granting a strong shield' },
            { id: 'taro_boulder', nameZh: '滚石',     nameEn: 'Boulder Roll',  cd: 6.5, kind: 'pierce', dmgMul: 3.8, kb: 1.8, aim: { type: 'arrow', len: 9.5, width: 2.2, range: 9.5 }, descZh: '推出巨大滚石一路碾压击退', descEn: 'Rolls a giant boulder crushing enemies in line' },
            { id: 'taro_cage',    nameZh: '地刺牢笼', nameEn: 'Spike Cage',    cd: 8.5, kind: 'zone',   dmgMul: 3.5, status: { kind: 'root', dur: 1.2 }, aim: { type: 'circle', radius: 2.8, maxRange: 8.0 }, descZh: '召唤一圈地刺困住敌人', descEn: 'Ring of stone spikes trapping enemies inside' },
            { id: 'taro_slam',    nameZh: '泰山压顶', nameEn: 'Mountain Slam', cd: 9.5, kind: 'dash',   dmgMul: 3.3, mobility: true, dashDist: 5.8, status: { kind: 'stun', dur: 0.8 }, aim: { type: 'arrow', len: 5.8, width: 2.5, range: 5.8 }, descZh: '【位移】跃起砸地，落点震晕敌人', descEn: '[Mobility] Leaping smash that stuns on impact' }
        ]
    },
    chestnut: {
        defaultLoadout: ['sword_spin', 'sword_rain', 'chest_step'],
        ult: { id: 'sword_ride', nameZh: '御剑飞仙', nameEn: 'Sword Ride', ico: '✈️', aim: { type: 'arrow', len: 8.5, width: 2.4, range: 8.5 }, descZh: '御剑疾速突刺随后引发剑气风暴', descEn: 'Giant sword dash into sword-qi storm' },
        pool: [
            { id: 'sword_spin',   nameZh: '狂旋剑轮', nameEn: 'Sword Spin',   cd: 5.5, kind: 'orbit',  dmgMul: 3.6, aim: { type: 'self', radius: 2.4 }, descZh: '六把剑轮高速旋转持续切割', descEn: 'Whirling saw-blades slicing around you' },
            { id: 'sword_rain',   nameZh: '万剑齐发', nameEn: 'Sword Rain',   cd: 7.5, kind: 'lob',    dmgMul: 4.1, aim: { type: 'circle', radius: 3.0, maxRange: 9.0 }, descZh: '召唤万剑齐发从天而降爆裂', descEn: 'Rain of giant outlined swords exploding on impact' },
            { id: 'chest_iaido',  nameZh: '拔刀斩',   nameEn: 'Iaido Slash',  cd: 6.5, kind: 'line',   dmgMul: 4.3, aim: { type: 'arrow', len: 9.0, width: 2.2, range: 9.0 }, descZh: '瞬息拔刀向前挥出凌厉居合一斩', descEn: 'High-speed piercing iaido line slash' },
            { id: 'chest_parry',  nameZh: '剑气格挡', nameEn: 'Parry',        cd: 8.5, kind: 'shield', dmgMul: 3.2, aim: { type: 'self', radius: 2.8 }, descZh: '举剑护盾格挡并释放剑气反击', descEn: 'Sword-qi guard shield + counter shockwave' },
            { id: 'chest_homing', nameZh: '飞剑追踪', nameEn: 'Homing Sword', cd: 7.0, kind: 'proj',   dmgMul: 3.8, aim: { type: 'arrow', len: 10.0, width: 1.8, range: 10.0 }, descZh: '掷出追踪飞剑斩击远方目标', descEn: 'Hurls a swift seeking blade at range' },
            { id: 'chest_step',   nameZh: '影步',     nameEn: 'Shadow Step',  cd: 8.5, kind: 'blink',  dmgMul: 2.8, mobility: true, dashDist: 6.2, aim: { type: 'arrow', len: 6.2, width: 1.8, range: 6.2 }, descZh: '【位移】闪现突进并留下剑影斩击', descEn: '[Mobility] Blink dash leaving an afterimage slash' }
        ]
    }
};

export function getHeroPoolSkill(heroKey, skillId) {
    const h = HERO_SKILL_POOLS[heroKey];
    if (!h) return null;
    if (h.ult.id === skillId) return h.ult;
    return h.pool.find(s => s.id === skillId) || h.pool[0];
}

export function sanitizeLoadout(heroKey, picks) {
    const h = HERO_SKILL_POOLS[heroKey] || HERO_SKILL_POOLS.chili;
    const validIds = new Set(h.pool.map(s => s.id));
    const clean = [];
    if (Array.isArray(picks)) {
        for (const id of picks) {
            if (validIds.has(id) && !clean.includes(id)) clean.push(id);
            if (clean.length === 3) break;
        }
    }
    for (const defId of h.defaultLoadout) {
        if (clean.length >= 3) break;
        if (!clean.includes(defId)) clean.push(defId);
    }
    return clean.slice(0, 3);
}

// --- 12 Behaviour-Changing Perks (Ported from Gen-2 Pet Pals Defense & PvP-Balanced) ---

export const PERK_POOL = [
    { id: 'companion', nameZh: '小跟班',   nameEn: 'Mini Pal',    ico: '🐣', descZh: '召唤小宠物协助攻击小兵和野怪',     descEn: 'Mini-pet fires extra shots at minions & camps' },
    { id: 'split',     nameZh: '分裂弹',   nameEn: 'Split Shot',  ico: '✨', descZh: '命中后溅射2枚追踪碎弹',           descEn: 'Hits burst 2 bonus homing shards (0.4x PvP)' },
    { id: 'wake',      nameZh: '元素余波', nameEn: 'Elem Wake',   ico: '🌀', descZh: '技能命中留下小型元素余波',         descEn: 'Skills leave a lingering elemental wake' },
    { id: 'burn',      nameZh: '持续灼烧', nameEn: 'Searing',     ico: '🔥', descZh: '普攻附加额外灼烧伤害',             descEn: 'Attacks apply extra burn damage over time' },
    { id: 'chain',     nameZh: '电弧弹射', nameEn: 'Chain Arc',   ico: '⚡', descZh: '攻击电弧弹射附近额外目标',         descEn: 'Hits arc lightning to 2 nearby enemies' },
    { id: 'multishot', nameZh: '多重齐发', nameEn: 'Multishot',   ico: '🎯', descZh: '普攻额外增加+28%多发伤害',         descEn: 'Basic attacks fire extra echo shot (+28%)' },
    { id: 'pierce',    nameZh: '穿透射程', nameEn: 'Long Reach',  ico: '🏹', descZh: '攻击与技能射程 +15%',             descEn: '+15% attack & skill reach' },
    { id: 'crit',      nameZh: '暴击闪环', nameEn: 'Crit Ring',   ico: '💥', descZh: '暴击率 +14%，暴击触发金环震荡',     descEn: '+14% crit chance with golden shock burst' },
    { id: 'haste',     nameZh: '疾风加速', nameEn: 'Swift Wind',  ico: '💨', descZh: '移速 +14%，攻速 +18%',             descEn: '+14% move speed & +18% attack speed' },
    { id: 'power',     nameZh: '火力全开', nameEn: 'Overpower',   ico: '🌟', descZh: '全技能与普攻伤害 +18%',            descEn: '+18% all damage & larger blasts' },
    { id: 'vitality',  nameZh: '坚韧生命', nameEn: 'Vitality',    ico: '❤️', descZh: '最大生命 +320 并立即回复30%血量',   descEn: '+320 max HP & heal 30% immediately' },
    { id: 'economy',   nameZh: '丰收经济', nameEn: 'Prosperity',  ico: '💰', descZh: '击杀金币 +30%，经验 +25%',         descEn: '+30% gold & +25% XP from kills' }
];

// --- 18 Equipment Items (Home-Base Fountain Shop ONLY + Visible 3D Crayon Gear on Pet Models!) ---

export const SHOP_ITEMS = [
    // Tier 1 Basic (300g)
    { id: 'iron_helm',   tier: 1, cost: 300,  cat: 'def', anchor: 'head',  vis: 'helmet',    color: '#9aa4b2', nameZh: '铁皮头盔', nameEn: 'Iron Helm',      stats: { hp: 260 } },
    { id: 'leaf_wreath', tier: 1, cost: 300,  cat: 'abi', anchor: 'head',  vis: 'wreath',    color: '#5ad452', nameZh: '嫩叶花环', nameEn: 'Leaf Wreath',    stats: { cdr: 0.08, hp: 120 } },
    { id: 'breeze_boot', tier: 1, cost: 300,  cat: 'mov', anchor: 'feet',  vis: 'boots',     color: '#5ec8ff', nameZh: '轻风短靴', nameEn: 'Breeze Boots',   stats: { spd: 0.45 } },
    { id: 'wooden_glv',  tier: 1, cost: 300,  cat: 'atk', anchor: 'paws',  vis: 'gauntlets', color: '#e69b42', nameZh: '橡木拳套', nameEn: 'Oak Gauntlets',  stats: { dmgPct: 0.10 } },
    { id: 'cloth_cape',  tier: 1, cost: 300,  cat: 'def', anchor: 'back',  vis: 'cape',      color: '#ff6e7a', nameZh: '勇者披风', nameEn: 'Hero Cape',      stats: { hp: 200, spd: 0.2 } },
    { id: 'charm_belt',  tier: 1, cost: 300,  cat: 'abi', anchor: 'chest', vis: 'belt',      color: '#ffd84a', nameZh: '符文腰带', nameEn: 'Rune Belt',      stats: { dmgPct: 0.06, crit: 0.06 } },

    // Tier 2 Mid (900g)
    { id: 'sky_goggles', tier: 2, cost: 900,  cat: 'atk', anchor: 'head',  vis: 'goggles',   color: '#38c8ff', nameZh: '疾空护目镜', nameEn: 'Sky Goggles',   stats: { dmgPct: 0.18, crit: 0.10 } },
    { id: 'steel_plate', tier: 2, cost: 900,  cat: 'def', anchor: 'chest', vis: 'armor',     color: '#b8c4d4', nameZh: '重钢胸甲',   nameEn: 'Steel Plate',   stats: { hp: 620 } },
    { id: 'wind_scarf',  tier: 2, cost: 900,  cat: 'mov', anchor: 'chest', vis: 'scarf',     color: '#ff5268', nameZh: '疾风红围巾', nameEn: 'Wind Scarf',    stats: { spd: 0.75, cdr: 0.10 } },
    { id: 'flame_glv',   tier: 2, cost: 900,  cat: 'atk', anchor: 'paws',  vis: 'gauntlets', color: '#ff5218', nameZh: '烈焰重拳',   nameEn: 'Flame Fists',   stats: { dmgPct: 0.24 } },
    { id: 'feather_wng', tier: 2, cost: 900,  cat: 'mov', anchor: 'back',  vis: 'wings',     color: '#fff6d8', nameZh: '羽翼飞翅',   nameEn: 'Feather Wings', stats: { spd: 0.85, hp: 240 } },
    { id: 'horn_crown',  tier: 2, cost: 900,  cat: 'def', anchor: 'head',  vis: 'horn',      color: '#d99842', nameZh: '角斗头带',   nameEn: 'Horn Band',     stats: { hp: 480, dmgPct: 0.10 } },

    // Tier 3 Legendary (2200g — animated parts + glowing aura!)
    { id: 'king_crown',  tier: 3, cost: 2200, cat: 'atk', anchor: 'head',  vis: 'crown',     color: '#ffd82a', nameZh: '星耀王冠',   nameEn: 'Star Crown',    stats: { dmgPct: 0.38, crit: 0.16 } },
    { id: 'crayon_jet',  tier: 3, cost: 2200, cat: 'mov', anchor: 'back',  vis: 'rocket',    color: '#ff4b28', nameZh: '蜡笔喷射包', nameEn: 'Crayon Rocket', stats: { spd: 1.15, dmgPct: 0.22 } },
    { id: 'crystal_wng', tier: 3, cost: 2200, cat: 'abi', anchor: 'back',  vis: 'wings',     color: '#4ce6ff', nameZh: '水晶圣翼',   nameEn: 'Crystal Wings', stats: { cdr: 0.22, dmgPct: 0.28, spd: 0.5 } },
    { id: 'titan_armor', tier: 3, cost: 2200, cat: 'def', anchor: 'chest', vis: 'armor',     color: '#ffd048', nameZh: '黄金泰坦甲', nameEn: 'Titan Armor',   stats: { hp: 1350, dmgPct: 0.10 } },
    { id: 'orbit_crys',  tier: 3, cost: 2200, cat: 'abi', anchor: 'aura',  vis: 'crystals',  color: '#a864ff', nameZh: '星辰环晶',   nameEn: 'Orbit Crystals',stats: { dmgPct: 0.34, cdr: 0.18 } },
    { id: 'flame_halo',  tier: 3, cost: 2200, cat: 'def', anchor: 'aura',  vis: 'halo',      color: '#ff7c24', nameZh: '炽炎光环',   nameEn: 'Flame Halo',    stats: { hp: 950, dmgPct: 0.20, crit: 0.10 } }
];

export function getShopItem(id) {
    return SHOP_ITEMS.find(i => i.id === id) || null;
}

// --- Phase 2 Summon Points Shop: ALL 7 Shared Summons + 6 Hero-Exclusive Summons (§10) ---

export const SHARED_SUMMONS = [
    {
        id: 'lightning_strike', tier: 1, cost: 4, cd: 12,
        nameZh: '闪电打击', nameEn: 'Lightning Strike', ico: '⚡',
        aim: { type: 'circle', radius: 3.6, maxRange: 28 },
        warnDur: 0.8, dmg: 480, stunDur: 0.75,
        descZh: '0.8秒预警后天降雷击，造成高额伤害与眩晕',
        descEn: 'Aimed sky bolt (0.8s warn), heavy dmg + stun'
    },
    {
        id: 'scout_drone', tier: 1, cost: 4, cd: 16,
        nameZh: '侦察无人机', nameEn: 'Scout Drone', ico: '🛸',
        aim: { type: 'circle', radius: 6.5, maxRange: 38 },
        dur: 20, visionR: 16.0,
        descZh: '派蜡笔无人机照亮区域20秒并啄击小兵',
        descEn: 'Crayon drone reveals area for 20s & pecks minions'
    },
    {
        id: 'minion_wave', tier: 2, cost: 7, cd: 28,
        nameZh: '超级小兵波', nameEn: 'Super Wave', ico: '🚩',
        aim: { type: 'self', radius: 3.0 },
        descZh: '立即在中路召唤一波强化超级小兵推进',
        descEn: 'Deploys a reinforced super-minion wave mid lane'
    },
    {
        id: 'missile_barrage', tier: 2, cost: 8, cd: 22,
        nameZh: '导弹打击', nameEn: 'Missile Barrage', ico: '🚀',
        aim: { type: 'circle', radius: 4.5, maxRange: 34 },
        warnDur: 0.75, dmg: 320, count: 3,
        descZh: '连续轰下3枚蜡笔导弹，红色预警后大范围爆破',
        descEn: '3 sequential crayon missiles with red warning blast'
    },
    {
        id: 'radish_tank', tier: 3, cost: 12, cd: 45,
        nameZh: '萝卜坦克', nameEn: 'Radish Tank', ico: '🥕',
        aim: { type: 'self', radius: 3.0 },
        dur: 30, hp: 3600, dmg: 135,
        descZh: '召唤巨型萝卜坦克陪伴作战30秒，猛轰敌人与防御塔',
        descEn: 'Summons a Radish Tank fighting beside you for 30s'
    },
    {
        id: 'carpet_bomber', tier: 3, cost: 13, cd: 45,
        nameZh: '轰炸机', nameEn: 'Carpet Bomber', ico: '✈️',
        aim: { type: 'arrow', len: 18.0, width: 4.2, range: 28 },
        warnDur: 0.85, dmg: 390, count: 5,
        descZh: '双翼蜡笔轰炸机飞越战线，沿直线连续投弹5次',
        descEn: 'Crayon bomber drops 5 heavy bombs along a line'
    },
    {
        id: 'orbital_cannon', tier: 4, cost: 20, cd: 65,
        nameZh: '轨道炮', nameEn: 'Orbital Cannon', ico: '🛰️',
        aim: { type: 'circle', radius: 5.2, maxRange: 44 },
        warnDur: 1.0, dmg: 260, dur: 3.0,
        descZh: '天降巨型轨道光柱持续灼烧3秒，毁灭范围内敌军',
        descEn: 'Colossal orbital beam scorching target area for 3s'
    }
];

export const HERO_SUMMONS = {
    chili: {
        id: 'chili_nuke', heroKey: 'chili', tier: 4, exclusive: true, cost: 20, cd: 60,
        nameZh: '巨型辣椒导弹', nameEn: 'Mega Chili Nuke', ico: '🌶️',
        aim: { type: 'circle', radius: 6.2, maxRange: 40 },
        warnDur: 1.0, dmg: 760,
        descZh: '【专属】天降超大红椒核弹，炸出蘑菇火云与炽热火海',
        descEn: '[Exclusive] Giant chili nuke erupting in a fire mushroom cloud'
    },
    lemon: {
        id: 'lemon_thundergod', heroKey: 'lemon', tier: 4, exclusive: true, cost: 20, cd: 60,
        nameZh: '雷神风暴', nameEn: 'Thunder God Storm', ico: '🌩️',
        aim: { type: 'circle', radius: 6.5, maxRange: 38 },
        warnDur: 0.75, dmg: 210, count: 8,
        descZh: '【专属】召唤巨型雷神风暴云，连续追踪劈落8道天雷',
        descEn: '[Exclusive] Giant stormcloud firing 8 tracking thunderbolts'
    },
    blueberry: {
        id: 'blue_ice_titan', heroKey: 'blueberry', tier: 4, exclusive: true, cost: 20, cd: 60,
        nameZh: '冰河巨兽', nameEn: 'Glacial Mammoth', ico: '🦣',
        aim: { type: 'circle', radius: 6.4, maxRange: 36 },
        warnDur: 0.9, dmg: 680, stunDur: 1.3,
        descZh: '【专属】冰河猛犸王破土而出，重踏大地冰冻全场敌人',
        descEn: '[Exclusive] Giant frost mammoth erupts & freezes wide area'
    },
    coco: {
        id: 'coco_shipwreck', heroKey: 'coco', tier: 4, exclusive: true, cost: 20, cd: 60,
        nameZh: '海盗沉船', nameEn: 'Pirate Shipwreck', ico: '🏴‍☠️',
        aim: { type: 'circle', radius: 6.5, maxRange: 38 },
        warnDur: 0.95, dmg: 720,
        descZh: '【专属】海盗大船从天砸下，激起惊涛漩涡卷飞敌人',
        descEn: '[Exclusive] Pirate galleon crashes down creating a vortex'
    },
    taro: {
        id: 'taro_meteor', heroKey: 'taro', tier: 4, exclusive: true, cost: 22, cd: 65,
        nameZh: '陨石雨', nameEn: 'Meteor Shower', ico: '☄️',
        aim: { type: 'circle', radius: 6.8, maxRange: 40 },
        warnDur: 0.95, dmg: 420, count: 6,
        descZh: '【专属】巨型烈焰陨石携漫天星火砸落并石化目标',
        descEn: '[Exclusive] Giant magma meteor + 6 smaller meteors rain down'
    },
    chestnut: {
        id: 'chest_sword_array', heroKey: 'chestnut', tier: 4, exclusive: true, cost: 22, cd: 65,
        nameZh: '天穹剑阵', nameEn: 'Sky Sword Array', ico: '⚔️',
        aim: { type: 'circle', radius: 6.8, maxRange: 38 },
        warnDur: 0.9, dmg: 780,
        descZh: '【专属】百剑结阵从天而降，最终合成巨剑劈裂战场',
        descEn: '[Exclusive] Celestial sword array culminating in a giant blade'
    }
};

export const ALL_SUMMONS = [...SHARED_SUMMONS, ...Object.values(HERO_SUMMONS)];

export function getSummonsForHero(heroKey) {
    const ex = HERO_SUMMONS[heroKey];
    return ex ? [ex, ...SHARED_SUMMONS] : [...SHARED_SUMMONS];
}

export function getSummonDef(id) {
    return ALL_SUMMONS.find(s => s.id === id) || null;
}
