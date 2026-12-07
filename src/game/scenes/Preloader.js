import { Scene } from 'phaser';

export const GROUND_MONK_KEY = 'ground-monk';
export const GROUND_MONK_ANIMS = {
    IDLE: 'ground-monk-idle',
    RUN: 'ground-monk-run',
    JUMP_UP: 'ground-monk-jump-up',
    JUMP_DOWN: 'ground-monk-jump-down',
    CROUCH: 'ground-monk-crouch',
    ATTACK1: 'ground-monk-attack1',
    ATTACK2: 'ground-monk-attack2',
    SPECIAL: 'ground-monk-special',
    HIT: 'ground-monk-hit',
    DEATH: 'ground-monk-death'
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
        this.load.spritesheet(
            GROUND_MONK_KEY,
            'fighters/ground-monk/ground_monk_FREE_v1.3-SpriteSheet_288x128.png',
            { frameWidth: 288, frameHeight: 128 }
        );
    }

    create ()
    {
        const cols = 25;
        const animDefs = [
            { key: GROUND_MONK_ANIMS.IDLE, row: 0, count: 6, frameRate: 8, repeat: -1 },
            { key: GROUND_MONK_ANIMS.RUN, row: 1, count: 8, frameRate: 14, repeat: -1 },
            { key: GROUND_MONK_ANIMS.JUMP_UP, row: 2, count: 3, frameRate: 10, repeat: -1 },
            { key: GROUND_MONK_ANIMS.JUMP_DOWN, row: 3, count: 3, frameRate: 10, repeat: -1 },
            { key: GROUND_MONK_ANIMS.CROUCH, row: 10, count: 6, frameRate: 10, repeat: 0 },
            { key: GROUND_MONK_ANIMS.ATTACK1, row: 4, count: 6, frameRate: 16, repeat: 0 },
            { key: GROUND_MONK_ANIMS.ATTACK2, row: 5, count: 12, frameRate: 18, repeat: 0 },
            { key: GROUND_MONK_ANIMS.SPECIAL, row: 7, count: 25, frameRate: 20, repeat: 0 },
            { key: GROUND_MONK_ANIMS.HIT, row: 11, count: 6, frameRate: 14, repeat: 0 },
            { key: GROUND_MONK_ANIMS.DEATH, row: 13, count: 18, frameRate: 14, repeat: 0 }
        ];

        animDefs.forEach(({ key, row, count, frameRate, repeat }) => {
            if (!this.anims.exists(key)) {
                const start = row * cols;
                this.anims.create({
                    key,
                    frames: this.anims.generateFrameNumbers(GROUND_MONK_KEY, {
                        start,
                        end: start + count - 1
                    }),
                    frameRate,
                    repeat
                });
            }
        });

        //  Move to the MainMenu. You could also swap this for a Scene Transition, such as a camera fade.
        this.scene.start('MainMenu');
    }
}
