import { Scene } from 'phaser';
import { FIGHTERS, getFighterAnims } from '../data/fighters';

export const ANNOUNCER = {
    CHOOSE_FIGHTER: 'announcer-choose-fighter',
    ROUND_1: 'announcer-round-1',
    ROUND_2: 'announcer-round-2',
    FINAL_ROUND: 'announcer-final-round',
    YOU_WIN: 'announcer-you-win',
    FIGHT: 'announcer-fight'
};

export const FIGHT_SOUNDS = {
    LIGHT_SWING: ['sfx-punch-short-1', 'sfx-punch-short-2'],
    HEAVY_SWING: ['sfx-kick-short-1', 'sfx-kick-short-2'],
    SPECIAL: ['sfx-fire-punch', 'sfx-somersault'],
    JUMP: 'sfx-somersault',
    LIGHT_HIT: ['sfx-body-hit-small', 'sfx-face-hit-small'],
    HEAVY_HIT: ['sfx-body-hit-large', 'sfx-face-hit-large'],
    BLOCK: ['sfx-block-small', 'sfx-block-medium'],
    FINISHER: ['sfx-body-finisher', 'sfx-face-finisher']
};

const AUDIO_ASSETS = {
    [ANNOUNCER.CHOOSE_FIGHTER]: 'sounds/announcer/01. Choose Your Fighter.wav',
    [ANNOUNCER.ROUND_1]: 'sounds/announcer/09. Round 1.wav',
    [ANNOUNCER.ROUND_2]: 'sounds/announcer/10. Round 2.wav',
    [ANNOUNCER.FINAL_ROUND]: 'sounds/announcer/13. Final Round.wav',
    [ANNOUNCER.YOU_WIN]: 'sounds/announcer/23. You Win.wav',
    [ANNOUNCER.FIGHT]: 'sounds/announcer/24. Fight.wav',
    'sfx-punch-short-1': 'sounds/effects/punch_short_whoosh_16.wav',
    'sfx-punch-short-2': 'sounds/effects/punch_short_whoosh_30.wav',
    'sfx-kick-short-1': 'sounds/effects/kick_short_whoosh_12.wav',
    'sfx-kick-short-2': 'sounds/effects/kick_short_whoosh_23.wav',
    'sfx-fire-punch': 'sounds/effects/fire_punch_02.wav',
    'sfx-somersault': 'sounds/effects/somersault_01.wav',
    'sfx-body-hit-small': 'sounds/effects/body_hit_small_11.wav',
    'sfx-face-hit-small': 'sounds/effects/face_hit_small_01.wav',
    'sfx-body-hit-large': 'sounds/effects/body_hit_large_32.wav',
    'sfx-face-hit-large': 'sounds/effects/face_hit_Large_20.wav',
    'sfx-block-small': 'sounds/effects/block_small_69.wav',
    'sfx-block-medium': 'sounds/effects/block_medium_09.wav',
    'sfx-body-finisher': 'sounds/effects/body_hit_finisher_23.wav',
    'sfx-face-finisher': 'sounds/effects/face_hit_finisher_19.wav',
    'arena-music': 'background/music/cyberpunk-street.ogg'
};

export class Preloader extends Scene
{
    constructor ()
    {
        super('Preloader');
    }

    init ()
    {
        const { width, height } = this.scale;

        //  We loaded this image in our Boot Scene, so we can display it here
        this.add.image(width / 2, height / 2, 'background').setDisplaySize(width, height);

        //  A simple progress bar. This is the outline of the bar.
        this.add.rectangle(width / 2, height / 2, 468, 32).setStrokeStyle(1, 0xffffff);

        //  This is the progress bar itself. It will increase in size from the left based on the % of progress.
        const bar = this.add.rectangle(width / 2 - 230, height / 2, 4, 28, 0xffffff);

        //  Use the 'progress' event emitted by the LoaderPlugin to update the loading bar
        this.load.on('progress', (progress) => {

            //  Update the progress bar (our bar is 464px wide, so 100% = 464px)
            bar.width = 4 + (460 * progress);

        });
    }

    preload ()
    {
        //  Load the assets for the game - Replace with your own assets
        this.load.setPath('assets');

        this.load.image('logo', 'logo.png');
        this.load.image('arena-back', 'background/Version 2/Layers/back.png');
        this.load.image('arena-middle', 'background/Version 2/Layers/middle.png');
        this.load.image('arena-foreground', 'background/Version 2/Layers/foreground-empty.png');
        FIGHTERS.forEach((fighter) => {
            this.load.spritesheet(fighter.texture, fighter.sheet, { frameWidth: 288, frameHeight: 128 });
        });
        Object.entries(AUDIO_ASSETS).forEach(([key, path]) => this.load.audio(key, path));
    }

    create ()
    {
        const frameRates = {
            idle: 8,
            run: 14,
            jumpUp: 10,
            jumpDown: 10,
            light: 18,
            heavy: 16,
            special: 20,
            crouch: 10,
            hit: 14,
            death: 14
        };

        FIGHTERS.forEach((fighter) => {
            const anims = getFighterAnims(fighter);
            Object.entries(fighter.animations).forEach(([name, [row, count]]) => {
                const key = anims[name];
                if (!this.anims.exists(key)) {
                    const start = row * fighter.columns;
                    this.anims.create({
                        key,
                        frames: this.anims.generateFrameNumbers(fighter.texture, {
                            start,
                            end: start + count - 1
                        }),
                        frameRate: frameRates[name],
                        repeat: name === 'idle' || name === 'run' ? -1 : 0
                    });
                }
            });
        });

        //  Move to the MainMenu. You could also swap this for a Scene Transition, such as a camera fade.
        this.scene.start('MainMenu');
    }
}
