export const FIGHTERS = [
    {
        id: 'ground-monk',
        name: 'Ground Monk',
        texture: 'ground-monk',
        columns: 25,
        rows: 14,
        sheet: 'fighters/ground-monk/ground_monk_FREE_v1.3-SpriteSheet_288x128.png',
        animations: { idle: [0, 6], run: [1, 8], jumpUp: [2, 3], jumpDown: [3, 3], light: [5, 6], heavy: [6, 12], special: [8, 25], crouch: [11, 13], hit: [12, 6], death: [13, 18] }
    },
    {
        id: 'fire-knight',
        name: 'Fire Knight',
        texture: 'fire-knight',
        columns: 28,
        rows: 14,
        sheet: 'fighters/fire-knight/spritesheets/fire_FREE_SpriteSheet_288x128.png',
        animations: { idle: [0, 8], run: [1, 8], jumpUp: [2, 3], jumpDown: [3, 3], light: [7, 11], heavy: [8, 19], special: [10, 18], crouch: [11, 10], hit: [12, 6], death: [13, 13] }
    },
    {
        id: 'leaf-ranger',
        name: 'Leaf Ranger',
        texture: 'leaf-ranger',
        columns: 22,
        rows: 17,
        sheet: 'fighters/leaf-ranger/animations/spritesheets/Elementals_leaf_ranger_288x128_SpriteSheet.png',
        animations: { idle: [0, 12], run: [1, 10], jumpUp: [3, 3], jumpDown: [5, 3], light: [10, 10], heavy: [11, 15], special: [13, 17], crouch: [14, 19], hit: [15, 6], death: [16, 19] }
    },
    {
        id: 'water-priestress',
        name: 'Water Priestess',
        texture: 'water-priestress',
        columns: 32,
        rows: 15,
        sheet: 'fighters/water-priestress/water_FREE_SpriteSheet_288x128.png',
        animations: { idle: [0, 8], run: [1, 10], jumpUp: [3, 3], jumpDown: [4, 3], light: [7, 7], heavy: [8, 21], special: [10, 32], crouch: [12, 12], hit: [13, 7], death: [14, 16] }
    }
];

export function getFighter(id) {
    return FIGHTERS.find((fighter) => fighter.id === id) || FIGHTERS[0];
}

export function getFighterAnims(fighter) {
    const anims = Object.fromEntries(
        Object.entries(fighter.animations).map(([name]) => [name, `${fighter.id}-${name}`])
    );
    return {
        ...anims,
        IDLE: anims.idle,
        RUN: anims.run,
        JUMP_UP: anims.jumpUp,
        JUMP_DOWN: anims.jumpDown,
        CROUCH: anims.crouch,
        ATTACK1: anims.light,
        ATTACK2: anims.heavy,
        SPECIAL: anims.special,
        HIT: anims.hit,
        DEATH: anims.death
    };
}
