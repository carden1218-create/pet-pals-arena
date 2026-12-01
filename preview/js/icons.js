/**
 * Pet Pals Arena — Bespoke Hand-Drawn Crayon SVG Icons
 * Unique per-skill icon for every hero (24 skills) + 6 element badges + UI icons.
 * Style: thick #0b0a0d ink strokes, rounded caps/joins, saturated crayon fills, glossy highlights.
 */

const S = (body) =>
    `<svg class="crayon-svg" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;

export const ELEMENT_ICONS = {
    fire: S(`
        <path d="M33 7C33 7 49 19 49 36C49 47 41 56 32 56C22 56 15 48 15 38C15 28 22 22 22 22C22 22 21 29 25 31C24 21 33 7 33 7Z" fill="#ff4b1f" stroke="#0b0a0d" stroke-width="4.5" stroke-linejoin="round"/>
        <path d="M33 24C33 24 41 31 41 40C41 46 37 51 32 51C27 51 23 47 23 41C23 35 28 31 28 31C28 31 28 35 30 36C30 30 33 24 33 24Z" fill="#ffe24a" stroke="#0b0a0d" stroke-width="3" stroke-linejoin="round"/>
    `),
    lightning: S(`
        <path d="M37 6L15 35H30L25 58L49 28H34L37 6Z" fill="#ffe44a" stroke="#0b0a0d" stroke-width="4.5" stroke-linejoin="round"/>
        <path d="M34 15L22 32H32L29 47" stroke="#ffffff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
    `),
    frost: S(`
        <g stroke="#0b0a0d" stroke-width="8" stroke-linecap="round">
            <line x1="32" y1="8" x2="32" y2="56"/><line x1="11" y1="20" x2="53" y2="44"/><line x1="53" y1="20" x2="11" y2="44"/>
        </g>
        <g stroke="#7ee8ff" stroke-width="4.2" stroke-linecap="round">
            <line x1="32" y1="8" x2="32" y2="56"/><line x1="11" y1="20" x2="53" y2="44"/><line x1="53" y1="20" x2="11" y2="44"/>
        </g>
        <circle cx="32" cy="32" r="8" fill="#ffffff" stroke="#0b0a0d" stroke-width="3.5"/>
    `),
    water: S(`
        <path d="M32 8C32 8 50 28 50 40C50 50 42 57 32 57C22 57 14 50 14 40C14 28 32 8 32 8Z" fill="#2d9cff" stroke="#0b0a0d" stroke-width="4.5" stroke-linejoin="round"/>
        <path d="M24 38C24 44 27 48 32 49" stroke="#d8f8ff" stroke-width="4" stroke-linecap="round"/>
        <circle cx="25" cy="31" r="3" fill="#ffffff"/>
    `),
    rock: S(`
        <path d="M12 48L18 22L34 12L50 24L54 46L34 55L12 48Z" fill="#9c7e6a" stroke="#0b0a0d" stroke-width="4.5" stroke-linejoin="round"/>
        <path d="M18 22L34 32L50 24M34 32L34 55" stroke="#0b0a0d" stroke-width="3.5" stroke-linecap="round"/>
        <path d="M34 12L40 25L34 32L27 24Z" fill="#c385ff" stroke="#0b0a0d" stroke-width="2.5" stroke-linejoin="round"/>
    `),
    slash: S(`
        <path d="M12 52L22 42M16 36L28 48" stroke="#0b0a0d" stroke-width="5" stroke-linecap="round"/>
        <path d="M23 41L50 10L54 14L27 45Z" fill="#5cf2ff" stroke="#0b0a0d" stroke-width="4" stroke-linejoin="round"/>
        <path d="M14 46L18 50L12 54L10 52Z" fill="#ffe24a" stroke="#0b0a0d" stroke-width="3"/>
        <path d="M18 36L28 46" stroke="#ffe24a" stroke-width="4.5" stroke-linecap="round"/>
    `)
};

export const SKILL_ICONS = {
    // --- CHILI (Fire) ---
    chili_atk: S(`
        <path d="M10 44C18 42 22 36 28 32" stroke="#ff8a2d" stroke-width="6" stroke-linecap="round"/>
        <circle cx="40" cy="26" r="14" fill="#ff4b1f" stroke="#0b0a0d" stroke-width="4.5"/>
        <circle cx="43" cy="23" r="7" fill="#ffe44a"/>
        <path d="M26 24L14 18M24 34L12 36M30 40L20 49" stroke="#0b0a0d" stroke-width="3.5" stroke-linecap="round"/>
    `),
    chili_q: S(`
        <path d="M10 34L50 12C56 24 56 42 50 54L10 34Z" fill="#ff6a1a" stroke="#0b0a0d" stroke-width="4.2" stroke-linejoin="round"/>
        <path d="M18 34L45 21C49 28 49 39 45 46L18 34Z" fill="#ffe24a" stroke="#0b0a0d" stroke-width="3" stroke-linejoin="round"/>
        <circle cx="12" cy="34" r="6" fill="#ff2e00" stroke="#0b0a0d" stroke-width="3.5"/>
    `),
    chili_e: S(`
        <rect x="8" y="46" width="48" height="10" rx="5" fill="#ff3b14" stroke="#0b0a0d" stroke-width="3.5"/>
        <path d="M14 46C12 32 20 24 22 14C26 24 29 30 32 10C37 22 41 26 44 16C48 26 52 34 50 46Z" fill="#ff5a14" stroke="#0b0a0d" stroke-width="4" stroke-linejoin="round"/>
        <path d="M22 46C22 36 28 30 32 22C36 30 42 36 42 46Z" fill="#ffe94a" stroke="#0b0a0d" stroke-width="3" stroke-linejoin="round"/>
    `),
    chili_r: S(`
        <path d="M14 14C26 10 42 10 52 15C44 21 22 22 18 27C28 24 44 25 48 31C38 36 24 37 22 42C30 41 40 42 42 47C36 51 30 53 32 57" stroke="#0b0a0d" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M14 14C26 10 42 10 52 15C44 21 22 22 18 27C28 24 44 25 48 31C38 36 24 37 22 42C30 41 40 42 42 47C36 51 30 53 32 57" stroke="#ff5214" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="33" cy="29" r="5" fill="#ffe94a" stroke="#0b0a0d" stroke-width="2.5"/>
    `),

    // --- LEMON (Lightning) ---
    lemon_atk: S(`
        <path d="M36 6L16 33H31L24 58L48 27H34L36 6Z" fill="#ffe93b" stroke="#0b0a0d" stroke-width="4.5" stroke-linejoin="round"/>
        <path d="M44 14L53 10M48 44L56 48M16 18L9 14" stroke="#29b6ff" stroke-width="4" stroke-linecap="round"/>
    `),
    lemon_q: S(`
        <path d="M14 48C10 48 8 44 10 40C12 36 18 36 20 38C24 32 38 32 42 38C46 36 54 38 54 44C54 49 48 51 44 51H18C15 51 14 48 14 48Z" fill="#ffffff" stroke="#0b0a0d" stroke-width="3.8" stroke-linejoin="round"/>
        <circle cx="32" cy="26" r="11" fill="#ffe44a" stroke="#0b0a0d" stroke-width="4"/>
        <path d="M32 7L27 16H37L32 7Z" fill="#29b6ff" stroke="#0b0a0d" stroke-width="3" stroke-linejoin="round"/>
        <path d="M16 24L22 27M48 24L42 27" stroke="#ffe44a" stroke-width="5" stroke-linecap="round"/>
    `),
    lemon_e: S(`
        <path d="M12 31C8 31 7 24 12 20C14 12 25 9 32 14C39 8 51 12 52 21C57 23 57 32 50 33H14Z" fill="#3a4a78" stroke="#0b0a0d" stroke-width="4" stroke-linejoin="round"/>
        <circle cx="24" cy="23" r="3.2" fill="#ffe93b"/><circle cx="40" cy="23" r="3.2" fill="#ffe93b"/>
        <path d="M27 33L19 46H28L23 58L38 42H29L33 33" fill="#ffe93b" stroke="#0b0a0d" stroke-width="3.2" stroke-linejoin="round"/>
        <path d="M44 33L39 43H45L42 54" stroke="#29b6ff" stroke-width="3.8" stroke-linecap="round" stroke-linejoin="round"/>
    `),
    lemon_r: S(`
        <circle cx="20" cy="22" r="9" fill="#ffe93b" stroke="#0b0a0d" stroke-width="3.5"/>
        <circle cx="34" cy="18" r="10" fill="#fff6a8" stroke="#0b0a0d" stroke-width="3.5"/>
        <circle cx="47" cy="23" r="8" fill="#ffe93b" stroke="#0b0a0d" stroke-width="3.5"/>
        <path d="M20 34L17 48M34 32L31 54M47 34L44 48" stroke="#29b6ff" stroke-width="4.5" stroke-linecap="round"/>
        <path d="M20 34L17 48M34 32L31 54M47 34L44 48" stroke="#ffffff" stroke-width="2" stroke-linecap="round"/>
    `),

    // --- BLUEBERRY (Frost) ---
    blueberry_atk: S(`
        <polygon points="32,7 44,24 38,56 26,56 20,24" fill="#7ee8ff" stroke="#0b0a0d" stroke-width="4.2" stroke-linejoin="round"/>
        <polygon points="32,12 38,26 32,48 26,26" fill="#ffffff"/>
        <path d="M12 30L20 32M52 30L44 32" stroke="#3c7cf5" stroke-width="4" stroke-linecap="round"/>
    `),
    blueberry_q: S(`
        <path d="M10 34C18 22 34 14 52 16C44 26 46 38 54 48C36 52 18 46 10 34Z" fill="#9eeeff" stroke="#0b0a0d" stroke-width="4" stroke-linejoin="round"/>
        <path d="M20 34C28 28 38 26 46 28M22 40C30 40 38 41 46 43" stroke="#3c7cf5" stroke-width="3.5" stroke-linecap="round"/>
        <circle cx="48" cy="24" r="3" fill="#ffffff"/>
    `),
    blueberry_e: S(`
        <circle cx="32" cy="32" r="24" fill="#d8f7ff" stroke="#0b0a0d" stroke-width="4"/>
        <g stroke="#0b0a0d" stroke-width="7" stroke-linecap="round">
            <line x1="32" y1="13" x2="32" y2="51"/><line x1="15" y1="22" x2="49" y2="42"/><line x1="49" y1="22" x2="15" y2="42"/>
        </g>
        <g stroke="#3c7cf5" stroke-width="3.8" stroke-linecap="round">
            <line x1="32" y1="13" x2="32" y2="51"/><line x1="15" y1="22" x2="49" y2="42"/><line x1="49" y1="22" x2="15" y2="42"/>
        </g>
        <circle cx="32" cy="32" r="6" fill="#ffffff" stroke="#0b0a0d" stroke-width="3"/>
    `),
    blueberry_r: S(`
        <ellipse cx="30" cy="34" rx="18" ry="15" fill="#3c7cf5" stroke="#0b0a0d" stroke-width="4.2"/>
        <path d="M40 30C48 30 55 24 56 16" stroke="#0b0a0d" stroke-width="9" stroke-linecap="round"/>
        <path d="M40 30C48 30 55 24 56 16" stroke="#fff8e6" stroke-width="4.5" stroke-linecap="round"/>
        <path d="M42 38C48 42 50 48 46 52" stroke="#0b0a0d" stroke-width="7" stroke-linecap="round"/>
        <path d="M42 38C48 42 50 48 46 52" stroke="#5692ff" stroke-width="3.5" stroke-linecap="round"/>
        <circle cx="38" cy="27" r="3" fill="#ffffff"/>
    `),

    // --- COCO (Water) ---
    coco_atk: S(`
        <circle cx="34" cy="34" r="15" fill="#2d9cff" stroke="#0b0a0d" stroke-width="4.2"/>
        <path d="M26 30C27 25 32 23 36 24" stroke="#ffffff" stroke-width="4" stroke-linecap="round"/>
        <circle cx="15" cy="22" r="5" fill="#8ce8ff" stroke="#0b0a0d" stroke-width="3"/>
        <circle cx="18" cy="46" r="4" fill="#8ce8ff" stroke="#0b0a0d" stroke-width="3"/>
    `),
    coco_q: S(`
        <path d="M12 16C26 11 46 11 54 17C42 23 20 24 18 30C30 27 46 29 48 35C36 40 24 41 24 46C32 45 40 47 40 52C34 55 30 56 32 58" stroke="#0b0a0d" stroke-width="9" stroke-linecap="round"/>
        <path d="M12 16C26 11 46 11 54 17C42 23 20 24 18 30C30 27 46 29 48 35C36 40 24 41 24 46C32 45 40 47 40 52C34 55 30 56 32 58" stroke="#2d9cff" stroke-width="4.5" stroke-linecap="round"/>
        <path d="M18 16C28 13 40 13 48 16" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round"/>
    `),
    coco_e: S(`
        <path d="M8 50C10 26 24 12 42 12C52 12 56 20 50 26C44 30 36 25 38 20C28 24 28 38 38 42C44 44 52 44 56 50H8Z" fill="#1e90ff" stroke="#0b0a0d" stroke-width="4.2" stroke-linejoin="round"/>
        <path d="M28 16C36 13 45 14 50 20" stroke="#ffffff" stroke-width="4.5" stroke-linecap="round"/>
        <circle cx="48" cy="36" r="5" fill="#ff68a8" stroke="#0b0a0d" stroke-width="2.8"/>
    `),
    coco_r: S(`
        <circle cx="32" cy="32" r="20" fill="#8ce8ff" fill-opacity="0.7" stroke="#0b0a0d" stroke-width="4.2"/>
        <path d="M21 24C23 19 28 16 34 17" stroke="#ffffff" stroke-width="4.5" stroke-linecap="round"/>
        <circle cx="48" cy="16" r="6" fill="#ff98d8" stroke="#0b0a0d" stroke-width="3"/>
        <circle cx="14" cy="48" r="5" fill="#b8f4ff" stroke="#0b0a0d" stroke-width="3"/>
    `),

    // --- TARO (Rock / Volcano) ---
    taro_atk: S(`
        <path d="M16 40L22 18L38 12L50 26L46 46L26 52L16 40Z" fill="#8c6d56" stroke="#0b0a0d" stroke-width="4.2" stroke-linejoin="round"/>
        <path d="M32 18L40 28L32 36L26 27Z" fill="#b468ff" stroke="#0b0a0d" stroke-width="2.8" stroke-linejoin="round"/>
        <path d="M12 14L20 22M52 12L44 18" stroke="#ffe44a" stroke-width="3.5" stroke-linecap="round"/>
    `),
    taro_q: S(`
        <polygon points="32,8 44,54 20,54" fill="#8a6d59" stroke="#0b0a0d" stroke-width="4.2" stroke-linejoin="round"/>
        <polygon points="18,26 26,54 10,54" fill="#9c7e6a" stroke="#0b0a0d" stroke-width="3.8" stroke-linejoin="round"/>
        <polygon points="46,24 54,54 38,54" fill="#9c7e6a" stroke="#0b0a0d" stroke-width="3.8" stroke-linejoin="round"/>
        <path d="M32 18L30 34L35 44" stroke="#c87cff" stroke-width="3.2" stroke-linecap="round"/>
    `),
    taro_e: S(`
        <polygon points="22,24 42,24 56,54 8,54" fill="#6c4b3b" stroke="#0b0a0d" stroke-width="4.2" stroke-linejoin="round"/>
        <path d="M25 24C22 14 28 8 32 12C36 6 44 12 40 24Z" fill="#ff5a14" stroke="#0b0a0d" stroke-width="3.5" stroke-linejoin="round"/>
        <path d="M28 24L24 42M36 24L42 46" stroke="#ff8a1f" stroke-width="4.5" stroke-linecap="round"/>
        <circle cx="32" cy="18" r="4" fill="#ffe44a"/>
    `),
    taro_r: S(`
        <ellipse cx="32" cy="44" rx="22" ry="10" fill="#c87cff" fill-opacity="0.5" stroke="#0b0a0d" stroke-width="3.8"/>
        <path d="M32 10V36M22 28L32 38L42 28" stroke="#0b0a0d" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M32 10V36M22 28L32 38L42 28" stroke="#d49e6a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
    `),

    // --- CHESTNUT (Sword Qi) ---
    chestnut_atk: S(`
        <path d="M12 48C14 22 34 12 54 14C44 26 42 42 48 52C36 42 22 42 12 48Z" fill="#5cf2ff" stroke="#0b0a0d" stroke-width="4" stroke-linejoin="round"/>
        <path d="M18 42C22 26 36 18 49 18" stroke="#ffffff" stroke-width="4" stroke-linecap="round"/>
    `),
    chestnut_q: S(`
        <circle cx="32" cy="32" r="20" fill="none" stroke="#0b0a0d" stroke-width="8" stroke-dasharray="10 6"/>
        <circle cx="32" cy="32" r="20" fill="none" stroke="#5cf2ff" stroke-width="4" stroke-dasharray="10 6"/>
        <path d="M18 18L46 46M46 18L18 46" stroke="#0b0a0d" stroke-width="8" stroke-linecap="round"/>
        <path d="M18 18L46 46M46 18L18 46" stroke="#ffe24a" stroke-width="4" stroke-linecap="round"/>
        <circle cx="32" cy="32" r="6" fill="#ffffff" stroke="#0b0a0d" stroke-width="3"/>
    `),
    chestnut_e: S(`
        <path d="M10 46L44 12L54 10L52 20L18 54Z" fill="#5cf2ff" stroke="#0b0a0d" stroke-width="4.2" stroke-linejoin="round"/>
        <path d="M22 42L48 16" stroke="#ffffff" stroke-width="3.5" stroke-linecap="round"/>
        <path d="M12 36L28 52" stroke="#ffe24a" stroke-width="6.5" stroke-linecap="round"/>
        <path d="M12 36L28 52" stroke="#0b0a0d" stroke-width="2" stroke-linecap="round"/>
        <path d="M10 24L22 14M40 54L52 44" stroke="#ffe24a" stroke-width="3.8" stroke-linecap="round"/>
    `),
    chestnut_r: S(`
        <path d="M18 10V44M32 8V48M46 10V44" stroke="#0b0a0d" stroke-width="8" stroke-linecap="round"/>
        <path d="M18 10V44M32 8V48M46 10V44" stroke="#5cf2ff" stroke-width="4" stroke-linecap="round"/>
        <path d="M12 20H24M26 18H38M40 20H52" stroke="#ffe24a" stroke-width="4.5" stroke-linecap="round"/>
        <ellipse cx="32" cy="52" rx="22" ry="6" fill="#ffe24a" fill-opacity="0.55" stroke="#0b0a0d" stroke-width="3"/>
    `)
};

export const UI_ICONS = {
    settings: S(`
        <circle cx="32" cy="32" r="10" fill="#fff8e7" stroke="#0b0a0d" stroke-width="4.5"/>
        <path d="M32 9V16M32 48V55M9 32H16M48 32H55M16 16L21 21M43 43L48 48M48 16L43 21M21 43L16 48" stroke="#0b0a0d" stroke-width="6.5" stroke-linecap="round"/>
        <circle cx="32" cy="32" r="15" fill="none" stroke="#ffd54a" stroke-width="5"/>
        <circle cx="32" cy="32" r="10" fill="#fff8e7" stroke="#0b0a0d" stroke-width="4"/>
    `),
    swords: S(`
        <path d="M14 50L48 16M50 50L16 16" stroke="#0b0a0d" stroke-width="9" stroke-linecap="round"/>
        <path d="M14 50L48 16M50 50L16 16" stroke="#5cf2ff" stroke-width="4.5" stroke-linecap="round"/>
        <path d="M16 38L26 48M48 38L38 48" stroke="#ffe24a" stroke-width="5" stroke-linecap="round"/>
    `)
};

// Unique bespoke crayon SVG icons for ALL 42 MOBA pool skills & Energy Ults (ZERO duplicates across all 6 heroes!)
export const POOL_SKILL_ICONS = {
    // --- CHILI (Fire) ---
    chili_fan: SKILL_ICONS.chili_q,
    chili_wall: SKILL_ICONS.chili_e,
    chili_storm: SKILL_ICONS.chili_r,
    chili_bomb: S(`
        <circle cx="30" cy="37" r="17" fill="#ff3b1f" stroke="#0b0a0d" stroke-width="4.5"/>
        <path d="M24 31C26 27 31 25 35 27" stroke="#ff9e68" stroke-width="3.5" stroke-linecap="round"/>
        <path d="M36 21C40 15 47 13 51 16" stroke="#0b0a0d" stroke-width="4.5" stroke-linecap="round"/>
        <polygon points="52,8 55,15 62,16 56,21 58,28 52,24 46,28 48,21 42,16 49,15" fill="#ffe44a" stroke="#0b0a0d" stroke-width="2.5" stroke-linejoin="round"/>
    `),
    chili_oil: S(`
        <path d="M10 42C8 34 17 30 25 32C30 26 42 26 46 33C54 33 56 42 50 47C44 53 16 53 10 42Z" fill="#ff5414" stroke="#0b0a0d" stroke-width="4.2" stroke-linejoin="round"/>
        <circle cx="24" cy="40" r="4.5" fill="#ffe44a" stroke="#0b0a0d" stroke-width="2.5"/>
        <circle cx="40" cy="42" r="3.5" fill="#ffe44a" stroke="#0b0a0d" stroke-width="2.5"/>
        <path d="M24 22C24 16 28 13 28 10M38 24C38 18 42 15 42 12" stroke="#ff7a28" stroke-width="4" stroke-linecap="round"/>
    `),
    chili_shield: S(`
        <path d="M32 8L52 16V33C52 46 42 54 32 58C22 54 12 46 12 33V16L32 8Z" fill="#ff6a1a" stroke="#0b0a0d" stroke-width="4.2" stroke-linejoin="round"/>
        <path d="M32 18C32 18 41 25 41 34C41 41 37 46 32 46C27 46 23 41 23 34C23 25 32 18 32 18Z" fill="#ffe44a" stroke="#0b0a0d" stroke-width="3" stroke-linejoin="round"/>
    `),
    chili_rocket: S(`
        <path d="M16 48C12 44 10 52 10 54C12 54 20 52 16 48Z" fill="#ffe44a" stroke="#0b0a0d" stroke-width="3"/>
        <path d="M18 46L42 14C48 10 54 10 54 10C54 10 54 16 50 22L26 48L18 46Z" fill="#ff4222" stroke="#0b0a0d" stroke-width="4.2" stroke-linejoin="round"/>
        <circle cx="38" cy="26" r="5" fill="#fff4a8" stroke="#0b0a0d" stroke-width="3"/>
        <path d="M14 34L22 36M28 48L30 56" stroke="#ff9828" stroke-width="4.5" stroke-linecap="round"/>
    `),

    // --- LEMON (Lightning) ---
    lemon_zeus: SKILL_ICONS.lemon_q,
    lemon_storm: SKILL_ICONS.lemon_e,
    lemon_arc: SKILL_ICONS.lemon_r,
    lemon_trap: S(`
        <ellipse cx="32" cy="46" rx="22" ry="9" fill="#52d8ff" fill-opacity="0.45" stroke="#0b0a0d" stroke-width="3.5"/>
        <circle cx="32" cy="36" r="12" fill="#ffe44a" stroke="#0b0a0d" stroke-width="4"/>
        <path d="M32 10V19M14 22L20 27M50 22L44 27" stroke="#29b6ff" stroke-width="4.5" stroke-linecap="round"/>
        <circle cx="32" cy="36" r="4.5" fill="#ffffff"/>
    `),
    lemon_chain: S(`
        <circle cx="14" cy="48" r="7" fill="#ffe44a" stroke="#0b0a0d" stroke-width="3.5"/>
        <circle cx="34" cy="16" r="7" fill="#ffe44a" stroke="#0b0a0d" stroke-width="3.5"/>
        <circle cx="52" cy="42" r="7" fill="#ffe44a" stroke="#0b0a0d" stroke-width="3.5"/>
        <path d="M18 42L24 30L29 33L33 22M38 22L41 33L46 31L49 36" stroke="#29b6ff" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M18 42L24 30L29 33L33 22M38 22L41 33L46 31L49 36" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
    `),
    lemon_feather: S(`
        <path d="M12 52C14 34 28 16 52 10C48 30 34 46 12 52Z" fill="#ffe44a" stroke="#0b0a0d" stroke-width="4.2" stroke-linejoin="round"/>
        <path d="M14 50L44 18" stroke="#0b0a0d" stroke-width="3.5" stroke-linecap="round"/>
        <path d="M22 20L12 16M48 44L56 48" stroke="#29b6ff" stroke-width="4" stroke-linecap="round"/>
    `),
    lemon_blink: S(`
        <path d="M10 38H28L24 28L54 32L28 46L31 38" fill="#ffe44a" stroke="#0b0a0d" stroke-width="4" stroke-linejoin="round"/>
        <path d="M8 24H20M12 48H24" stroke="#29b6ff" stroke-width="4.5" stroke-linecap="round"/>
        <circle cx="48" cy="18" r="4.5" fill="#ffffff" stroke="#0b0a0d" stroke-width="2.8"/>
    `),

    // --- BLUEBERRY (Frost) ---
    blue_breath: SKILL_ICONS.blueberry_q,
    blue_blizz: SKILL_ICONS.blueberry_e,
    blue_mammoth: SKILL_ICONS.blueberry_r,
    blue_wall: S(`
        <polygon points="10,52 14,22 24,14 30,52" fill="#8ceeff" stroke="#0b0a0d" stroke-width="4" stroke-linejoin="round"/>
        <polygon points="24,52 28,16 38,10 44,52" fill="#52c8ff" stroke="#0b0a0d" stroke-width="4" stroke-linejoin="round"/>
        <polygon points="38,52 44,24 52,18 56,52" fill="#b8f6ff" stroke="#0b0a0d" stroke-width="4" stroke-linejoin="round"/>
    `),
    blue_mirror: S(`
        <ellipse cx="26" cy="34" rx="14" ry="20" fill="#b8f6ff" stroke="#0b0a0d" stroke-width="4"/>
        <ellipse cx="42" cy="34" rx="12" ry="18" fill="#52c8ff" fill-opacity="0.7" stroke="#0b0a0d" stroke-width="3.5" stroke-dasharray="6 4"/>
        <path d="M20 24L30 34M22 36L28 42" stroke="#ffffff" stroke-width="3.5" stroke-linecap="round"/>
    `),
    blue_snipe: S(`
        <circle cx="32" cy="32" r="19" fill="none" stroke="#0b0a0d" stroke-width="4"/>
        <path d="M32 7V17M32 47V57M7 32H17M47 32H57" stroke="#0b0a0d" stroke-width="4" stroke-linecap="round"/>
        <polygon points="16,48 48,16 44,28 36,36" fill="#64e8ff" stroke="#0b0a0d" stroke-width="3.5" stroke-linejoin="round"/>
    `),
    blue_glide: S(`
        <path d="M8 22C18 16 26 22 32 30C38 22 46 16 56 22C50 34 42 40 32 44C22 40 14 34 8 22Z" fill="#7ee8ff" stroke="#0b0a0d" stroke-width="4.2" stroke-linejoin="round"/>
        <path d="M32 44V56M24 50L32 56L40 50" stroke="#3c7cf5" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
    `),

    // --- COCO (Water) ---
    coco_torn: SKILL_ICONS.coco_q,
    coco_tsunami: SKILL_ICONS.coco_e,
    coco_bubble: SKILL_ICONS.coco_r,
    coco_spring: S(`
        <ellipse cx="32" cy="46" rx="22" ry="10" fill="#52e8ff" stroke="#0b0a0d" stroke-width="4"/>
        <path d="M32 44C32 30 22 20 14 24M32 44C32 28 42 18 50 24" stroke="#2d9cff" stroke-width="5" stroke-linecap="round"/>
        <path d="M26 17H38M32 11V23" stroke="#38d868" stroke-width="5.5" stroke-linecap="round"/>
    `),
    coco_jet: S(`
        <path d="M10 22H46M10 34H54M10 46H42" stroke="#0b0a0d" stroke-width="9" stroke-linecap="round"/>
        <path d="M10 22H46M10 34H54M10 46H42" stroke="#48d4ff" stroke-width="4.5" stroke-linecap="round"/>
        <circle cx="52" cy="22" r="4" fill="#ffffff" stroke="#0b0a0d" stroke-width="2.5"/>
        <circle cx="48" cy="46" r="4" fill="#ffffff" stroke="#0b0a0d" stroke-width="2.5"/>
    `),
    coco_boomerang: S(`
        <path d="M14 44C14 22 26 12 50 14C46 24 38 26 30 30C26 38 24 46 14 44Z" fill="#b4703c" stroke="#0b0a0d" stroke-width="4.2" stroke-linejoin="round"/>
        <path d="M22 26C28 20 38 18 44 18" stroke="#68e8ff" stroke-width="4" stroke-linecap="round"/>
        <path d="M38 48C48 48 54 40 54 30" stroke="#2d9cff" stroke-width="4" stroke-linecap="round" stroke-dasharray="6 6"/>
    `),
    coco_surf: S(`
        <path d="M10 48C20 40 34 40 54 48" stroke="#1e90ff" stroke-width="7" stroke-linecap="round"/>
        <ellipse cx="32" cy="34" rx="22" ry="9" transform="rotate(-18 32 34)" fill="#ffe44a" stroke="#0b0a0d" stroke-width="4"/>
        <path d="M18 38L46 28" stroke="#ff5268" stroke-width="3.5" stroke-linecap="round"/>
    `),

    // --- TARO (Rock / Volcano) ---
    taro_spire: SKILL_ICONS.taro_q,
    taro_volcano: SKILL_ICONS.taro_e,
    taro_quake: SKILL_ICONS.taro_r,
    taro_armor: S(`
        <path d="M16 14L32 8L48 14L52 36L32 56L12 36L16 14Z" fill="#9e8878" stroke="#0b0a0d" stroke-width="4.5" stroke-linejoin="round"/>
        <path d="M16 14L32 28L48 14M32 28V56" stroke="#0b0a0d" stroke-width="3.5"/>
        <polygon points="32,20 39,30 32,39 25,30" fill="#c87cff" stroke="#0b0a0d" stroke-width="3"/>
    `),
    taro_boulder: S(`
        <path d="M18 36L24 16L42 12L54 26L48 46L28 50L18 36Z" fill="#a4846c" stroke="#0b0a0d" stroke-width="4.5" stroke-linejoin="round"/>
        <path d="M8 24H16M6 34H14M10 44H18" stroke="#ffe44a" stroke-width="4.5" stroke-linecap="round"/>
        <path d="M28 24L40 28L34 40" stroke="#0b0a0d" stroke-width="3.2" stroke-linecap="round"/>
    `),
    taro_cage: S(`
        <polygon points="12,50 18,16 24,50" fill="#9c7e6a" stroke="#0b0a0d" stroke-width="3.8" stroke-linejoin="round"/>
        <polygon points="26,52 32,12 38,52" fill="#b468ff" stroke="#0b0a0d" stroke-width="3.8" stroke-linejoin="round"/>
        <polygon points="40,50 46,16 52,50" fill="#9c7e6a" stroke="#0b0a0d" stroke-width="3.8" stroke-linejoin="round"/>
        <ellipse cx="32" cy="50" rx="22" ry="6" fill="none" stroke="#0b0a0d" stroke-width="3.5"/>
    `),
    taro_slam: S(`
        <path d="M12 46C18 38 46 38 52 46" stroke="#0b0a0d" stroke-width="5" stroke-linecap="round"/>
        <path d="M18 32L24 12H40L46 32L32 42L18 32Z" fill="#b468ff" stroke="#0b0a0d" stroke-width="4.2" stroke-linejoin="round"/>
        <path d="M12 52L20 46M52 52L44 46M32 56V48" stroke="#ff7a28" stroke-width="4.5" stroke-linecap="round"/>
    `),

    // --- CHESTNUT (Sword Qi) ---
    sword_spin: SKILL_ICONS.chestnut_q,
    sword_ride: SKILL_ICONS.chestnut_e,
    sword_rain: SKILL_ICONS.chestnut_r,
    chest_iaido: S(`
        <path d="M8 46C22 36 38 22 56 12C48 28 32 42 12 52Z" fill="#ffe44a" stroke="#0b0a0d" stroke-width="4.2" stroke-linejoin="round"/>
        <path d="M14 46L50 16" stroke="#ffffff" stroke-width="4" stroke-linecap="round"/>
        <path d="M38 46L54 46" stroke="#5cf2ff" stroke-width="4.5" stroke-linecap="round"/>
    `),
    chest_parry: S(`
        <path d="M18 52L46 12" stroke="#0b0a0d" stroke-width="9" stroke-linecap="round"/>
        <path d="M18 52L46 12" stroke="#5cf2ff" stroke-width="4.5" stroke-linecap="round"/>
        <polygon points="32,16 37,27 49,28 39,36 42,48 32,41 22,48 25,36 15,28 27,27" fill="#ffe44a" stroke="#0b0a0d" stroke-width="3" stroke-linejoin="round"/>
    `),
    chest_homing: S(`
        <path d="M12 50C14 30 28 20 48 16" stroke="#ffe44a" stroke-width="5" stroke-linecap="round" stroke-dasharray="6 5"/>
        <polygon points="54,10 46,30 38,24 32,16" fill="#5cf2ff" stroke="#0b0a0d" stroke-width="4" stroke-linejoin="round"/>
        <circle cx="46" cy="18" r="10" fill="none" stroke="#ff5268" stroke-width="3.2"/>
    `),
    chest_step: S(`
        <path d="M12 46L26 20L34 32L24 48Z" fill="#90e8ff" fill-opacity="0.55" stroke="#0b0a0d" stroke-width="3" stroke-dasharray="5 3"/>
        <path d="M30 46L44 14L54 28L42 48Z" fill="#5cf2ff" stroke="#0b0a0d" stroke-width="4.2" stroke-linejoin="round"/>
        <path d="M10 34H22M12 24H20" stroke="#ffe44a" stroke-width="4" stroke-linecap="round"/>
    `)
};

export function getSkillIconSvg(heroKey, slot) {
    return SKILL_ICONS[`${heroKey}_${slot}`] || UI_ICONS.swords;
}

export function getPoolSkillIconSvg(skillId, heroKey = 'chili', fallbackSlot = 'q') {
    return POOL_SKILL_ICONS[skillId] || SKILL_ICONS[`${heroKey}_${fallbackSlot}`] || UI_ICONS.swords;
}

export function getElementIconSvg(element) {
    return ELEMENT_ICONS[element] || ELEMENT_ICONS.fire;
}
