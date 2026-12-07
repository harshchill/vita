import { Scene } from 'phaser';
import { peerManager } from '../net/PeerManager';

export class MainMenu extends Scene {
    constructor() {
        super('MainMenu');
    }

    create() {
        peerManager.disconnect();

        const { width, height } = this.scale;

        this.cameras.main.setBackgroundColor('#0e0b16');
        this.add.image(width / 2, height / 2, 'background').setDisplaySize(width, height).setAlpha(0.28);

        this.add.text(width / 2, 105, 'VITA FIGHTER', {
            fontFamily: 'Arial Black',
            fontSize: 68,
            color: '#ffbe0b',
            stroke: '#e63946',
            strokeThickness: 12
        }).setOrigin(0.5);

        this.add.text(width / 2, 165, '2D ARCADE ARENA  •  BEST OF 3  •  60Hz', {
            fontFamily: 'Arial Black',
            fontSize: 18,
            color: '#cfc9e6',
            stroke: '#000000',
            strokeThickness: 5
        }).setOrigin(0.5);

        this.statusText = this.add.text(width / 2, 345, '', {
            fontFamily: 'Arial Black',
            fontSize: 20,
            color: '#00f5d4',
            stroke: '#000000',
            strokeThickness: 5
        }).setOrigin(0.5);

        const makeButton = (x, y, w, label, color, hoverColor, onClick) => {
            const bg = this.add.rectangle(x, y, w, 56, color)
                .setStrokeStyle(3, 0xffffff)
                .setInteractive({ useHandCursor: true });

            const txt = this.add.text(x, y, label, {
                fontFamily: 'Arial Black',
                fontSize: 20,
                color: '#ffffff',
                stroke: '#000000',
                strokeThickness: 4
            }).setOrigin(0.5);

            bg.on('pointerover', () => {
                bg.setFillStyle(hoverColor);
                txt.setScale(1.04);
            });
            bg.on('pointerout', () => {
                bg.setFillStyle(color);
                txt.setScale(1);
            });
            bg.on('pointerdown', onClick);
            return { bg, txt };
        };

        // Local Versus
        makeButton(width / 2, 235, 340, 'LOCAL VERSUS (2P)', 0xe63946, 0xff4d5a, () => {
            this.scene.start('FighterSelect', { online: false });
        });

        // Online Create Room
        makeButton(width / 2 - 185, 302, 330, 'CREATE ONLINE ROOM', 0x3a86ff, 0x5c9bff, async () => {
            this.statusText.setColor('#ffbe0b').setText('Creating room...');
            try {
                const code = await peerManager.createRoom();
                this.statusText.setColor('#00f5d4').setText(`ROOM CODE: ${code}  (Waiting for friend...)`);
                if (navigator.clipboard) {
                    navigator.clipboard.writeText(code).catch(() => {});
                }
            } catch (error) {
                this.statusText.setColor('#ff4d5a').setText(error.message || 'Failed to create room. Try again.');
            }
        });

        // Online Join Room
        makeButton(width / 2 + 185, 302, 330, 'JOIN ONLINE ROOM', 0x2ec4b6, 0x48dfd0, async () => {
            const code = window.prompt('Enter 6-digit Room Code:');
            if (!code || !code.trim()) return;

            this.statusText.setColor('#ffbe0b').setText(`Connecting to room ${code.trim()}...`);
            try {
                await peerManager.joinRoom(code);
            } catch (error) {
                this.statusText.setColor('#ff4d5a').setText(error.message || 'Could not connect to room. Check code & retry.');
            }
        });

        const off = peerManager.onMessage((msg) => {
            if (msg.type === 'connected') {
                off();
                this.scene.start('FighterSelect', { online: true });
            } else if (msg.type === 'net_error') {
                this.statusText.setColor('#ff4d5a').setText(msg.message);
            }
        });

        this.events.once('shutdown', off);

        // Controls card
        this.add.rectangle(width / 2, 520, 880, 220, 0x161124, 0.88)
            .setStrokeStyle(2, 0x5c4d7d);

        this.add.text(width / 2, 438, 'CONTROLS  (Online: both players use P1 keys!)', {
            fontFamily: 'Arial Black',
            fontSize: 18,
            color: '#ffbe0b'
        }).setOrigin(0.5);

        this.add.text(width / 2 - 210, 530,
            'PLAYER 1 (or Online)\n' +
            'Move:  A / D\n' +
            'Jump:  W\n' +
            'Defend:  S\n' +
            'Light / Heavy:  F  /  G\n' +
            'Special Move:  E',
            {
                fontFamily: 'monospace',
                fontSize: 16,
                color: '#f8f9fa',
                lineSpacing: 8,
                align: 'center'
            }
        ).setOrigin(0.5);

        this.add.text(width / 2 + 210, 530,
            'PLAYER 2 (Local)\n' +
            'Move:  Left / Right\n' +
            'Jump:  Up\n' +
            'Defend:  Down\n' +
            'Light / Heavy:  /  /  .\n' +
            'Special Move:  Shift',
            {
                fontFamily: 'monospace',
                fontSize: 16,
                color: '#88ccff',
                lineSpacing: 8,
                align: 'center'
            }
        ).setOrigin(0.5);
    }
}
