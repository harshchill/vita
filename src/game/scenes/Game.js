import { Geom, Input, Scene } from 'phaser';
import { Fighter } from '../entities/Fighter';
import { getFighter, getFighterAnims } from '../data/fighters';
import { ANNOUNCER, FIGHT_SOUNDS } from './Preloader';
import { peerManager } from '../net/PeerManager';

const FLOOR_Y = 610;
const BAR_WIDTH = 440;
const BAR_HEIGHT = 26;
const FIXED_STEP_MS = 1000 / 60;
const ROUND_SECONDS = 99;
const ROUNDS_TO_WIN = 2;

export class Game extends Scene {
    constructor() {
        super('Game');
    }

    create(data = {}) {
        const { width, height } = this.scale;
        this.sound.stopByKey(ANNOUNCER.CHOOSE_FIGHTER);

        this.accumulator = 0;
        this.roundNumber = 1;
        this.p1Rounds = 0;
        this.p2Rounds = 0;
        this.roundTimer = ROUND_SECONDS;
        this.timerTickCounter = 0;
        this.roundPhase = 'INTRO'; // INTRO | FIGHT | ROUND_OVER | MATCH_OVER
        this.bannerText = null;
        this.isOnline = peerManager.isOnline();
        this.isGuest = this.isOnline && peerManager.role === 'guest';
        this.remoteP2Input = { up: false, down: false, left: false, right: false, attack: false, heavy: false, special: false };
        this.latestNetState = null;
        const p1Fighter = getFighter(data.p1Fighter);
        const p2Fighter = getFighter(data.p2Fighter);

        this.drawArenaBackground(width, height);

        const floorHeight = height - FLOOR_Y;
        const floor = this.add.rectangle(width / 2, FLOOR_Y + floorHeight / 2, width, floorHeight, 0x1b1726, 0);
        this.physics.add.existing(floor, true);

        const p1Controls = this.input.keyboard.addKeys({
            up: Input.Keyboard.KeyCodes.W,
            down: Input.Keyboard.KeyCodes.S,
            left: Input.Keyboard.KeyCodes.A,
            right: Input.Keyboard.KeyCodes.D,
            attack: Input.Keyboard.KeyCodes.F,
            heavy: Input.Keyboard.KeyCodes.G,
            special: Input.Keyboard.KeyCodes.E
        });

        const p2Controls = this.input.keyboard.addKeys({
            up: Input.Keyboard.KeyCodes.UP,
            down: Input.Keyboard.KeyCodes.DOWN,
            left: Input.Keyboard.KeyCodes.LEFT,
            right: Input.Keyboard.KeyCodes.RIGHT,
            attack: Input.Keyboard.KeyCodes.FORWARD_SLASH,
            heavy: Input.Keyboard.KeyCodes.PERIOD,
            special: Input.Keyboard.KeyCodes.SHIFT
        });

        this.player1 = new Fighter(this, width * 0.28, FLOOR_Y, p1Controls, {
            floorY: FLOOR_Y,
            scale: 2.6,
            textureKey: p1Fighter.texture,
            animsMap: getFighterAnims(p1Fighter)
        });

        this.player2 = new Fighter(this, width * 0.72, FLOOR_Y, p2Controls, {
            floorY: FLOOR_Y,
            scale: 2.6,
            textureKey: p2Fighter.texture,
            animsMap: getFighterAnims(p2Fighter),
            tint: 0x88ccff,
            flipX: true
        });

        this.physics.add.collider(this.player1, floor);
        this.physics.add.collider(this.player2, floor);
        this.physics.add.collider(this.player1, this.player2);

        if (this.isGuest) {
            this.player1.body.allowGravity = false;
            this.player1.body.moves = false;
            this.player2.body.allowGravity = false;
            this.player2.body.moves = false;
            this.guestControls = p1Controls;
        }

        this.createHud(width, height);
        this.setupNetworkListeners();
        this.music = this.sound.add('arena-music', { loop: true, volume: 0.22 });
        this.music.play();
        this.events.once('shutdown', () => this.music.stop());

        this.input.keyboard.on('keydown-H', () => {
            const world = this.physics.world;
            world.drawDebug = !world.drawDebug;
            if (!world.drawDebug && world.debugGraphic) {
                world.debugGraphic.clear();
            } else if (world.drawDebug && !world.debugGraphic) {
                world.createDebugGraphic();
            }
        });

        this.input.keyboard.on('keydown-ESC', () => {
            this.scene.start('MainMenu');
        });

        this.startRoundIntro();
    }

    drawArenaBackground(width, height) {
        const tileScale = FLOOR_Y / 272;
        this.backgroundLayers = [
            { sprite: this.add.tileSprite(0, 0, width, FLOOR_Y, 'arena-back').setOrigin(0, 0).setTileScale(tileScale).setDepth(-3), rate: 0.015 },
            { sprite: this.add.tileSprite(0, 0, width, FLOOR_Y, 'arena-middle').setOrigin(0, 0).setTileScale(tileScale).setDepth(-2), rate: 0.04 },
            { sprite: this.add.tileSprite(0, 0, width, FLOOR_Y, 'arena-foreground').setOrigin(0, 0).setTileScale(tileScale).setDepth(-1), rate: 0.09 }
        ];

        const floor = this.add.graphics().setDepth(-0.5);
        floor.fillGradientStyle(0x282136, 0x282136, 0x120f1c, 0x120f1c, 1);
        floor.fillRect(0, FLOOR_Y, width, height - FLOOR_Y);
        floor.lineStyle(3, 0xe63946, 0.75);
        floor.lineBetween(0, FLOOR_Y, width, FLOOR_Y);
        floor.lineStyle(1, 0x5c4d7d, 0.35);
        const centerX = width / 2;
        for (let i = -6; i <= 6; i++) {
            floor.lineBetween(centerX + i * 95, FLOOR_Y, centerX + i * 155, height);
        }
    }

    updateParallax() {
        if (!this.player1 || !this.player2) return;

        const midpoint = (this.player1.x + this.player2.x) / 2;
        const offset = midpoint - this.scale.width / 2;
        this.backgroundLayers.forEach(({ sprite, rate }) => {
            sprite.tilePositionX = -offset * rate;
        });
    }

    createHud(width, height) {
        const topY = 30;
        const p1X = 60;
        const p2X = width - 60 - BAR_WIDTH;

        // P1 Health Bar
        this.add.rectangle(p1X, topY, BAR_WIDTH, BAR_HEIGHT, 0x1a1423).setOrigin(0, 0).setStrokeStyle(3, 0xffffff);
        this.p1TrailBar = this.add.rectangle(p1X + 2, topY + 2, BAR_WIDTH - 4, BAR_HEIGHT - 4, 0xffbe0b).setOrigin(0, 0);
        this.p1FillBar = this.add.rectangle(p1X + 2, topY + 2, BAR_WIDTH - 4, BAR_HEIGHT - 4, 0xe63946).setOrigin(0, 0);

        // P1 Special Meter
        this.add.rectangle(p1X, topY + BAR_HEIGHT + 6, 220, 10, 0x1a1423).setOrigin(0, 0).setStrokeStyle(1, 0xffffff);
        this.p1SpecialBar = this.add.rectangle(p1X + 1, topY + BAR_HEIGHT + 7, 218, 8, 0xffbe0b).setOrigin(0, 0);

        this.add.text(p1X, topY + BAR_HEIGHT + 22, 'PLAYER 1', {
            fontFamily: 'Arial Black',
            fontSize: 15,
            color: '#ffffff',
            stroke: '#000000',
            strokeThickness: 4
        });

        // P1 Round Pips
        this.p1Pips = [
            this.add.circle(p1X + 120, topY + BAR_HEIGHT + 31, 7, 0x2b2440).setStrokeStyle(2, 0xffffff),
            this.add.circle(p1X + 142, topY + BAR_HEIGHT + 31, 7, 0x2b2440).setStrokeStyle(2, 0xffffff)
        ];

        // P2 Health Bar
        this.add.rectangle(p2X, topY, BAR_WIDTH, BAR_HEIGHT, 0x1a1423).setOrigin(0, 0).setStrokeStyle(3, 0xffffff);
        this.p2TrailBar = this.add.rectangle(p2X + 2, topY + 2, BAR_WIDTH - 4, BAR_HEIGHT - 4, 0xffbe0b).setOrigin(0, 0);
        this.p2FillBar = this.add.rectangle(p2X + 2, topY + 2, BAR_WIDTH - 4, BAR_HEIGHT - 4, 0x3a86ff).setOrigin(0, 0);

        // P2 Special Meter
        this.add.rectangle(width - 60 - 220, topY + BAR_HEIGHT + 6, 220, 10, 0x1a1423).setOrigin(0, 0).setStrokeStyle(1, 0xffffff);
        this.p2SpecialBar = this.add.rectangle(width - 60 - 219, topY + BAR_HEIGHT + 7, 218, 8, 0x00f5d4).setOrigin(0, 0);

        this.add.text(width - 60, topY + BAR_HEIGHT + 22, 'PLAYER 2', {
            fontFamily: 'Arial Black',
            fontSize: 15,
            color: '#88ccff',
            stroke: '#000000',
            strokeThickness: 4
        }).setOrigin(1, 0);

        // P2 Round Pips
        this.p2Pips = [
            this.add.circle(width - 60 - 120, topY + BAR_HEIGHT + 31, 7, 0x2b2440).setStrokeStyle(2, 0xffffff),
            this.add.circle(width - 60 - 142, topY + BAR_HEIGHT + 31, 7, 0x2b2440).setStrokeStyle(2, 0xffffff)
        ];

        // Center Timer
        this.timerText = this.add.text(width / 2, topY + 14, String(ROUND_SECONDS), {
            fontFamily: 'Arial Black',
            fontSize: 42,
            color: '#ffbe0b',
            stroke: '#000000',
            strokeThickness: 7
        }).setOrigin(0.5);

        this.pingText = this.add.text(width / 2, topY + 46, this.isOnline ? 'ONLINE • PING: -- ms' : '', {
            fontFamily: 'monospace',
            fontSize: 13,
            color: '#00f5d4',
            stroke: '#000000',
            strokeThickness: 3
        }).setOrigin(0.5);

        this.add.text(
            width / 2,
            height - 20,
            'P1: A/D Move • W Jump • S Defend • F/G Attack • E Special  |  P2: Arrows + / . + Shift  |  ESC: Menu',
            {
                fontFamily: 'Arial',
                fontSize: 13,
                color: '#cfc9e6',
                stroke: '#000000',
                strokeThickness: 3
            }
        ).setOrigin(0.5);
    }

    showCenterBanner(text, color = '#ffbe0b', stroke = '#e63946', size = 84) {
        if (this.bannerText) {
            this.bannerText.destroy();
        }
        const { width, height } = this.scale;
        this.bannerText = this.add.text(width / 2, height * 0.4, text, {
            fontFamily: 'Arial Black',
            fontSize: size,
            color,
            stroke,
            strokeThickness: 10
        }).setOrigin(0.5).setDepth(12).setScale(0.5);

        this.tweens.add({
            targets: this.bannerText,
            scale: 1,
            duration: 220,
            ease: 'Back.easeOut'
        });
    }

    setupNetworkListeners() {
        if (!this.isOnline) return;

        const off = peerManager.onMessage((msg) => {
            if (msg.type === 'input' && !this.isGuest) {
                this.remoteP2Input = msg.keys;
            } else if (msg.type === 'state' && this.isGuest) {
                this.latestNetState = msg;
            } else if (msg.type === 'banner' && this.isGuest) {
                this.showCenterBanner(msg.text, msg.color, msg.stroke, msg.size);
                if (msg.soundKey) this.playAnnouncer(msg.soundKey);
                if (msg.clearAfter) {
                    this.time.delayedCall(msg.clearAfter, () => {
                        if (this.bannerText) {
                            this.bannerText.destroy();
                            this.bannerText = null;
                        }
                    });
                }
            } else if (msg.type === 'match_over' && this.isGuest) {
                this.showMatchWinner(msg.winnerName);
            } else if (msg.type === 'rematch') {
                this.scene.start('FighterSelect', { online: true });
            } else if (msg.type === 'sfx' && this.isGuest) {
                this.playFightSoundLocal(msg.key);
            } else if (msg.type === 'disconnected') {
                this.showCenterBanner('OPPONENT LEFT', '#ff4d5a', '#000000', 54);
            }
        });

        this.events.once('shutdown', off);
    }

    startRoundIntro() {
        if (this.isGuest) return;
        const { width } = this.scale;
        this.roundPhase = 'INTRO';
        this.roundTimer = ROUND_SECONDS;
        this.timerTickCounter = 0;
        this.timerText.setText(String(this.roundTimer));

        this.player1.resetForRound(width * 0.28, false);
        this.player2.resetForRound(width * 0.72, true);

        const isFinalRound = this.roundNumber === 3;
        const label = isFinalRound ? 'FINAL ROUND' : `ROUND ${this.roundNumber}`;
        const roundSound = isFinalRound
            ? ANNOUNCER.FINAL_ROUND
            : this.roundNumber === 2
                ? ANNOUNCER.ROUND_2
                : ANNOUNCER.ROUND_1;

        this.showCenterBanner(label, '#ffffff', '#000000', 76);
        this.playAnnouncer(roundSound);
        if (this.isOnline) {
            peerManager.send({ type: 'banner', text: label, color: '#ffffff', stroke: '#000000', size: 76, soundKey: roundSound });
        }

        const introDelay = isFinalRound ? 3700 : this.roundNumber === 2 ? 3300 : 3000;
        this.time.delayedCall(introDelay, () => {
            if (!this.scene.isActive()) return;
            this.showCenterBanner('FIGHT!', '#ffbe0b', '#e63946', 96);
            this.playAnnouncer(ANNOUNCER.FIGHT);
            this.roundPhase = 'FIGHT';
            if (this.isOnline) {
                peerManager.send({ type: 'banner', text: 'FIGHT!', color: '#ffbe0b', stroke: '#e63946', size: 96, clearAfter: 650, soundKey: ANNOUNCER.FIGHT });
            }

            this.time.delayedCall(650, () => {
                if (this.bannerText && this.roundPhase === 'FIGHT') {
                    this.bannerText.destroy();
                    this.bannerText = null;
                }
            });
        });
    }

    checkAttackHit(attacker, defender) {
        const atkBox = attacker.getAttackBox();
        const atkData = attacker.getCurrentAttackData();
        if (!atkBox || !atkData || defender.isDead) {
            return;
        }

        const defBody = defender.body;
        const defRect = new Geom.Rectangle(defBody.x, defBody.y, defBody.width, defBody.height);

        if (Geom.Intersects.RectangleToRectangle(atkBox, defRect)) {
            attacker.hasHitCurrentAttack = true;
            attacker.specialMeter = Math.min(attacker.maxSpecial, attacker.specialMeter + 18);

            const knockbackDir = attacker.x <= defender.x ? 1 : -1;
            const isSpecial = attacker.currentAttackType === 'SPECIAL';
            const wasBlocking = defender.isBlocking;
            const hitLanded = defender.takeHit(atkData.damage, knockbackDir, isSpecial);

            if (hitLanded) {
                const sound = defender.isDead
                    ? FIGHT_SOUNDS.FINISHER
                    : wasBlocking
                        ? FIGHT_SOUNDS.BLOCK
                        : isSpecial || attacker.currentAttackType === 'HEAVY'
                            ? FIGHT_SOUNDS.HEAVY_HIT
                            : FIGHT_SOUNDS.LIGHT_HIT;
                this.playFightSound(sound);
                this.cameras.main.shake(isSpecial ? 160 : 85, isSpecial ? 0.012 : 0.005);
                if (defender.isDead) {
                    const winner = attacker === this.player1 ? 'P1' : 'P2';
                    this.endRound(winner, 'K.O.!');
                }
            }
        }
    }

    endRound(winner, reasonText) {
        if (this.roundPhase !== 'FIGHT') {
            return;
        }
        this.roundPhase = 'ROUND_OVER';
        this.cameras.main.shake(220, 0.014);
        this.showCenterBanner(reasonText, '#ffbe0b', '#e63946', 98);
        if (this.isOnline && !this.isGuest) {
            peerManager.send({ type: 'banner', text: reasonText, color: '#ffbe0b', stroke: '#e63946', size: 98, clearAfter: 1400 });
        }

        if (winner === 'P1') {
            this.p1Rounds++;
            this.p1Pips[this.p1Rounds - 1]?.setFillStyle(0xffbe0b);
        } else if (winner === 'P2') {
            this.p2Rounds++;
            this.p2Pips[this.p2Rounds - 1]?.setFillStyle(0x00f5d4);
        }

        this.time.delayedCall(1500, () => {
            if (!this.scene.isActive()) return;

            if (this.p1Rounds >= ROUNDS_TO_WIN || this.p2Rounds >= ROUNDS_TO_WIN) {
                this.showMatchWinner(this.p1Rounds >= ROUNDS_TO_WIN ? 'PLAYER 1' : 'PLAYER 2');
            } else {
                this.roundNumber++;
                this.startRoundIntro();
            }
        });
    }

    showMatchWinner(winnerName) {
        this.roundPhase = 'MATCH_OVER';
        const localPlayerWon = !this.isOnline || (this.isGuest
            ? winnerName === 'PLAYER 2'
            : winnerName === 'PLAYER 1');
        if (localPlayerWon) this.playAnnouncer(ANNOUNCER.YOU_WIN);
        if (this.isOnline && !this.isGuest) {
            peerManager.send({ type: 'match_over', winnerName });
        }
        const { width, height } = this.scale;

        this.add.rectangle(width / 2, height / 2, width, height, 0x000000, 0.55).setDepth(11);

        this.add.text(width / 2, height * 0.48, `${winnerName} WINS THE MATCH!`, {
            fontFamily: 'Arial Black',
            fontSize: 46,
            color: '#ffffff',
            stroke: '#000000',
            strokeThickness: 8
        }).setOrigin(0.5).setDepth(12);

        this.add.text(width / 2, height * 0.6, 'PRESS R OR CLICK TO REMATCH   •   ESC FOR MENU', {
            fontFamily: 'Arial Black',
            fontSize: 20,
            color: '#88ccff',
            stroke: '#000000',
            strokeThickness: 5
        }).setOrigin(0.5).setDepth(12);

        const restartMatch = () => {
            if (this.isOnline) {
                peerManager.send({ type: 'rematch' });
            }
            this.scene.start('FighterSelect', { online: this.isOnline });
        };

        this.input.once('pointerdown', restartMatch);
        this.input.keyboard.once('keydown-R', restartMatch);
    }

    playAnnouncer(key) {
        if (key && this.cache.audio.exists(key)) {
            this.sound.play(key, { volume: 0.9 });
        }
    }

    playFightSound(sound) {
        if (this.isGuest) return;
        const key = Array.isArray(sound)
            ? sound[Math.floor(Math.random() * sound.length)]
            : sound;
        this.playFightSoundLocal(key);
        if (this.isOnline) {
            peerManager.send({ type: 'sfx', key });
        }
    }

    playFightSoundLocal(key) {
        if (key && this.cache.audio.exists(key)) {
            this.sound.play(key, { volume: 0.55 });
        }
    }

    updateHudBars() {
        const innerMax = BAR_WIDTH - 4;
        const p1Target = innerMax * (this.player1.hp / this.player1.maxHp);
        const p2Target = innerMax * (this.player2.hp / this.player2.maxHp);

        this.p1FillBar.width = p1Target;
        this.p2FillBar.width = p2Target;

        this.p1TrailBar.width += (p1Target - this.p1TrailBar.width) * 0.1;
        this.p2TrailBar.width += (p2Target - this.p2TrailBar.width) * 0.1;

        this.p1SpecialBar.width = 218 * (this.player1.specialMeter / this.player1.maxSpecial);
        this.p2SpecialBar.width = 218 * (this.player2.specialMeter / this.player2.maxSpecial);
    }

    /**
     * Fixed 60Hz simulation step.
     */
    fixedUpdate() {
        if (this.isOnline) {
            this.pingText.setText(`ONLINE (${this.isGuest ? 'P2' : 'P1'}) • PING: ${peerManager.pingMs} ms`);
        }

        if (this.isGuest) {
            if (this.guestControls) {
                peerManager.send({
                    type: 'input',
                    keys: {
                        up: this.guestControls.up.isDown,
                        down: this.guestControls.down.isDown,
                        left: this.guestControls.left.isDown,
                        right: this.guestControls.right.isDown,
                        attack: this.guestControls.attack.isDown,
                        heavy: this.guestControls.heavy.isDown,
                        special: this.guestControls.special.isDown
                    }
                });
            }

            if (this.latestNetState) {
                const s = this.latestNetState;
                this.player1.applyRemoteState(s.p1);
                this.player2.applyRemoteState(s.p2);
                this.timerText.setText(String(s.t));
                for (let i = 0; i < s.p1R; i++) this.p1Pips[i]?.setFillStyle(0xffbe0b);
                for (let i = 0; i < s.p2R; i++) this.p2Pips[i]?.setFillStyle(0x00f5d4);
            }

            this.updateHudBars();
            return;
        }

        const canAct = this.roundPhase === 'FIGHT';

        this.player1.stepFixed(this.player2, canAct);
        this.player2.stepFixed(this.player1, canAct, this.isOnline ? this.remoteP2Input : null);

        if (canAct) {
            this.checkAttackHit(this.player1, this.player2);
            this.checkAttackHit(this.player2, this.player1);

            this.timerTickCounter++;
            if (this.timerTickCounter >= 60) {
                this.timerTickCounter = 0;
                this.roundTimer = Math.max(0, this.roundTimer - 1);
                this.timerText.setText(String(this.roundTimer));

                if (this.roundTimer <= 0) {
                    const winner =
                        this.player1.hp > this.player2.hp
                            ? 'P1'
                            : this.player2.hp > this.player1.hp
                                ? 'P2'
                                : 'DRAW';
                    this.endRound(winner, 'TIME OVER!');
                }
            }
        }

        if (this.isOnline) {
            peerManager.send({
                type: 'state',
                p1: this.player1.exportState(),
                p2: this.player2.exportState(),
                t: this.roundTimer,
                p1R: this.p1Rounds,
                p2R: this.p2Rounds
            });
        }

        this.updateHudBars();
    }

    update(time, delta) {
        // Clamp delta to avoid spiral-of-death after tab switches
        const clampedDelta = Math.min(delta, 100);
        this.accumulator += clampedDelta;

        while (this.accumulator >= FIXED_STEP_MS) {
            this.fixedUpdate();
            this.accumulator -= FIXED_STEP_MS;
        }
        this.updateParallax();
    }
}
