import { Scene } from 'phaser';
import { FIGHTERS, getFighter, getFighterAnims } from '../data/fighters';
import { ANNOUNCER } from './Preloader';
import { peerManager } from '../net/PeerManager';

const isValidFighter = (id) => FIGHTERS.some((fighter) => fighter.id === id);

export class FighterSelect extends Scene {
    constructor() {
        super('FighterSelect');
    }

    create(data = {}) {
        this.isOnline = data.online ?? peerManager.isOnline();
        this.isGuest = this.isOnline && peerManager.role === 'guest';
        this.localSlot = this.isGuest ? 'p2' : 'p1';
        this.p1Selection = FIGHTERS[0].id;
        this.p2Selection = FIGHTERS[1].id;
        this.remoteSelection = null;
        this.remoteReady = false;
        this.isReady = false;
        this.cameras.main.setBackgroundColor('#0e0b16');
        this.sound.play(ANNOUNCER.CHOOSE_FIGHTER, { volume: 0.9 });

        const { width, height } = this.scale;
        this.add.rectangle(width / 2, height / 2, width, height, 0x100b1b, 0.96);
        this.add.text(width / 2, 48, 'CHOOSE YOUR FIGHTER', {
            fontFamily: 'Arial Black',
            fontSize: 44,
            color: '#ffbe0b',
            stroke: '#e63946',
            strokeThickness: 8
        }).setOrigin(0.5);

        this.statusText = this.add.text(width / 2, 100, this.isOnline
            ? `ONLINE MATCH • YOU ARE ${this.isGuest ? 'PLAYER 2' : 'PLAYER 1'}`
            : 'LOCAL VERSUS • PICK BOTH FIGHTERS', {
            fontFamily: 'Arial Black',
            fontSize: 17,
            color: '#cfc9e6',
            stroke: '#000000',
            strokeThickness: 4
        }).setOrigin(0.5);

        this.panels = {
            p1: this.createPanel('p1', width * 0.27, 'PLAYER 1', '#ffbe0b'),
            p2: this.createPanel('p2', width * 0.73, 'PLAYER 2', '#88ccff')
        };
        this.startButton = this.createButton(width / 2, height - 60, this.isOnline ? 'READY' : 'START MATCH', () => this.confirmSelection());
        this.updateSelections();

        if (this.isOnline) {
            const off = peerManager.onMessage((msg) => {
                if (msg.type === 'fighter_pick' && isValidFighter(msg.fighterId)) {
                    this.remoteSelection = msg.fighterId;
                    this.updateSelections();
                } else if (msg.type === 'fighter_ready' && isValidFighter(msg.fighterId)) {
                    this.remoteSelection = msg.fighterId;
                    this.remoteReady = true;
                    this.updateSelections();
                    if (!this.isGuest) this.startOnlineMatchIfReady();
                } else if (msg.type === 'match_start' && this.isGuest) {
                    this.scene.start('Game', msg.selection);
                } else if (msg.type === 'disconnected') {
                    this.statusText.setColor('#ff4d5a').setText('OPPONENT DISCONNECTED');
                }
            });
            this.events.once('shutdown', off);
        }
    }

    createPanel(slot, x, label, color) {
        const { height } = this.scale;
        this.add.rectangle(x, height / 2, 540, 450, 0x1b1529, 0.94)
            .setStrokeStyle(2, slot === 'p1' ? 0x8e6d21 : 0x44637f);
        this.add.text(x, 158, label, {
            fontFamily: 'Arial Black',
            fontSize: 24,
            color
        }).setOrigin(0.5);

        const preview = this.add.sprite(x, 294, FIGHTERS[0].texture, 0)
            .setScale(2.15)
            .setDepth(2);
        const name = this.add.text(x, 375, '', {
            fontFamily: 'Arial Black',
            fontSize: 22,
            color,
            stroke: '#000000',
            strokeThickness: 5
        }).setOrigin(0.5);
        const opponentStatus = this.add.text(x, 420, '', {
            fontFamily: 'Arial',
            fontSize: 15,
            color: '#cfc9e6'
        }).setOrigin(0.5);
        const buttons = [];

        FIGHTERS.forEach((fighter, index) => {
            const col = index % 2;
            const row = Math.floor(index / 2);
            const buttonX = x + (col === 0 ? -128 : 128);
            const buttonY = 480 + row * 64;
            const selectable = !this.isOnline || slot === this.localSlot;
            const button = this.add.rectangle(buttonX, buttonY, 230, 48, selectable ? 0x302744 : 0x211c2c)
                .setStrokeStyle(2, 0x5c4d7d);
            const text = this.add.text(buttonX, buttonY, fighter.name, {
                fontFamily: 'Arial Black',
                fontSize: 15,
                color: selectable ? '#ffffff' : '#77717f'
            }).setOrigin(0.5);

            if (selectable) {
                button.setInteractive({ useHandCursor: true });
                button.on('pointerdown', () => this.selectFighter(slot, fighter.id));
            }
            buttons.push({ button, text, fighter });
        });

        return { x, label, color, preview, name, opponentStatus, buttons };
    }

    createButton(x, y, label, onClick) {
        const background = this.add.rectangle(x, y, 300, 52, 0x3a86ff)
            .setStrokeStyle(3, 0xffffff)
            .setInteractive({ useHandCursor: true });
        const text = this.add.text(x, y, label, {
            fontFamily: 'Arial Black',
            fontSize: 21,
            color: '#ffffff',
            stroke: '#000000',
            strokeThickness: 4
        }).setOrigin(0.5);
        background.on('pointerover', () => background.setFillStyle(0x5c9bff));
        background.on('pointerout', () => background.setFillStyle(0x3a86ff));
        background.on('pointerdown', onClick);
        return { background, text };
    }

    selectFighter(slot, fighterId) {
        if (this.isReady) return;
        this[this.selectionProperty(slot)] = fighterId;
        if (this.isOnline) {
            peerManager.send({ type: 'fighter_pick', fighterId });
        }
        this.updateSelections();
    }

    selectionProperty(slot) {
        return slot === 'p1' ? 'p1Selection' : 'p2Selection';
    }

    updateSelections() {
        ['p1', 'p2'].forEach((slot) => {
            const panel = this.panels[slot];
            const isLocal = !this.isOnline || slot === this.localSlot;
            const fighterId = isLocal
                ? this[this.selectionProperty(slot)]
                : this.remoteSelection;

            panel.buttons.forEach(({ button, text, fighter }) => {
                const selected = fighter.id === fighterId;
                button.setStrokeStyle(selected ? 3 : 2, selected ? 0xffbe0b : 0x5c4d7d);
                if (isLocal && this.isReady) {
                    button.disableInteractive();
                }
            });

            if (fighterId) {
                const fighter = getFighter(fighterId);
                panel.name.setText(fighter.name);
                panel.opponentStatus.setText(!isLocal && this.remoteReady ? 'READY' : '');
                panel.preview.setAlpha(1).setTexture(fighter.texture, 0);
                panel.preview.play(getFighterAnims(fighter).IDLE);
                panel.preview.setFlipX(slot === 'p2');
            } else {
                panel.name.setText('WAITING FOR OPPONENT');
                panel.opponentStatus.setText('');
                panel.preview.setAlpha(0.2);
            }
        });
    }

    confirmSelection() {
        if (this.isReady) return;
        if (!this.isOnline) {
            this.scene.start('Game', {
                p1Fighter: this.p1Selection,
                p2Fighter: this.p2Selection
            });
            return;
        }

        const fighterId = this[this.selectionProperty(this.localSlot)];
        this.isReady = true;
        this.startButton.text.setText('READY — WAITING');
        this.startButton.background.disableInteractive().setFillStyle(0x454052);
        this.statusText.setColor('#ffbe0b').setText('WAITING FOR YOUR OPPONENT TO READY UP...');
        peerManager.send({ type: 'fighter_ready', fighterId });
        this.updateSelections();
        this.startOnlineMatchIfReady();
    }

    startOnlineMatchIfReady() {
        if (this.isGuest || !this.isReady || !this.remoteReady) return;
        const selection = {
            p1Fighter: this.p1Selection,
            p2Fighter: this.remoteSelection
        };
        peerManager.send({ type: 'match_start', selection });
        this.scene.start('Game', selection);
    }
}
