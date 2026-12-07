import assert from 'node:assert/strict';
import test from 'node:test';
import { FIGHTERS, getFighter, getFighterAnims } from './fighters.js';

test('the fighter roster provides complete, in-bounds animation data', () => {
    const requiredAnimations = [
        'idle', 'run', 'jumpUp', 'jumpDown', 'light', 'heavy', 'special', 'crouch', 'hit', 'death'
    ];

    assert.equal(FIGHTERS.length, 4);
    for (const fighter of FIGHTERS) {
        assert.ok(fighter.sheet);
        assert.ok(fighter.columns > 0);
        assert.ok(fighter.rows > 0);

        for (const animation of requiredAnimations) {
            const [row, count] = fighter.animations[animation];
            assert.ok(Number.isInteger(row) && row >= 0 && row < fighter.rows, `${fighter.id} ${animation} row`);
            assert.ok(Number.isInteger(count) && count > 0 && count <= fighter.columns, `${fighter.id} ${animation} frame count`);
        }
    }
});

test('fighter selection resolves the chosen character and its combat animation aliases', () => {
    for (const fighter of FIGHTERS) {
        assert.equal(getFighter(fighter.id), fighter);

        const anims = getFighterAnims(fighter);
        assert.equal(anims.IDLE, `${fighter.id}-idle`);
        assert.equal(anims.ATTACK1, `${fighter.id}-light`);
        assert.equal(anims.ATTACK2, `${fighter.id}-heavy`);
        assert.equal(anims.SPECIAL, `${fighter.id}-special`);
    }

    assert.equal(getFighter('unknown-fighter'), FIGHTERS[0]);
});
