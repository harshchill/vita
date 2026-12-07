import { Geom, Math as PhaserMath, Physics } from 'phaser';
import { FIGHT_SOUNDS } from '../scenes/Preloader';
import { FIGHTERS, getFighterAnims } from '../data/fighters';

const STAND_HITBOX = { width: 32, height: 54 };
const CROUCH_HITBOX = { width: 36, height: 38 };

const ATTACK_CONFIGS = {
    LIGHT: {
        animKey: 'ATTACK1',
        damage: 10,
        activeStart: 3,
        activeEnd: 7,
        reach: 82,
        knockbackX: 240,
        knockbackY: -150
    },
    HEAVY: {
        animKey: 'ATTACK2',
        damage: 18,
        activeStart: 2,
        activeEnd: 4,
        reach: 86,
        knockbackX: 340,
        knockbackY: -230
    },
    SPECIAL: {
        animKey: 'SPECIAL',
        damage: 28,
        activeStart: 10,
        activeEnd: 16,
        reach: 130,
        knockbackX: 520,
        knockbackY: -340
    }
};

export class Fighter extends Physics.Arcade.Sprite {
    /**
     * @param {Phaser.Scene} scene
     * @param {number} x
     * @param {number} y - Ground contact Y coordinate (origin is bottom-center)
     * @param {object} controls - Keyboard key map { up, down, left, right, attack, heavy, special }
     * @param {object} [options]
     */
    constructor(scene, x, y, controls, options = {}) {
        const defaultFighter = FIGHTERS[0];
        const textureKey = options.textureKey ?? defaultFighter.texture;
        super(scene, x, y, textureKey, 0);

        scene.add.existing(this);
        scene.physics.add.existing(this);

        this.controls = controls;
        this.animsMap = options.animsMap ?? getFighterAnims(defaultFighter);

        this.moveSpeed = options.moveSpeed ?? 390;
        this.jumpVelocity = options.jumpVelocity ?? -860;
        this.floorY = options.floorY ?? y;

        this.maxHp = options.maxHp ?? 100;
        this.hp = this.maxHp;
        this.maxSpecial = 100;
        this.specialMeter = 100;
        this.baseTint = options.tint ?? 0xffffff;

        this.stateName = 'IDLE';
        this.isCrouching = false;
        this.isBlocking = false;
        this.isAttacking = false;
        this.currentAttackType = null;
        this.isHit = false;
        this.isDead = false;
        this.hasHitCurrentAttack = false;
        this.specialBurstDone = false;
        this.afterimageTick = 0;
        this.prevEdge = { up: false, attack: false, heavy: false, special: false };

        this.setOrigin(0.5, 1);
        this.setScale(options.scale ?? 2.6);
        this.setCollideWorldBounds(true);
        if (this.baseTint !== 0xffffff) {
            this.setTint(this.baseTint);
        }
        if (options.flipX) {
            this.setFlipX(true);
        }

        this.shadow = scene.add.ellipse(x, this.floorY + 2, 76, 16, 0x000000, 0.45);
        this.shadow.setDepth(1);
        this.setDepth(2);

        this.applyHitbox(false);
        this.play(this.animsMap.IDLE);

        this.on('animationcomplete', (anim) => {
            if (
                anim.key === this.animsMap.ATTACK1 ||
                anim.key === this.animsMap.ATTACK2 ||
                anim.key === this.animsMap.SPECIAL
            ) {
                this.isAttacking = false;
                this.currentAttackType = null;
                this.hasHitCurrentAttack = false;
                this.specialBurstDone = false;
                if (!this.isDead && !this.isHit) {
                    this.stateName = 'IDLE';
                    this.play(this.animsMap.IDLE, true);
                }
            } else if (anim.key === this.animsMap.HIT) {
                this.isHit = false;
                if (!this.isDead) {
                    this.stateName = 'IDLE';
                    this.play(this.animsMap.IDLE, true);
                }
            }
        });
    }

    resetForRound(x, flipX) {
        this.setPosition(x, this.floorY);
        this.setVelocity(0, 0);
        this.hp = this.maxHp;
        this.isDead = false;
        this.isHit = false;
        this.isAttacking = false;
        this.currentAttackType = null;
        this.hasHitCurrentAttack = false;
        this.specialBurstDone = false;
        this.setCrouching(false);
        this.isBlocking = false;
        this.setFlipX(flipX);
        if (this.baseTint !== 0xffffff) {
            this.setTint(this.baseTint);
        } else {
            this.clearTint();
        }
        this.stateName = 'IDLE';
        this.play(this.animsMap.IDLE, true);
        this.updateShadow();
    }

    applyHitbox(crouching) {
        const { width, height } = crouching ? CROUCH_HITBOX : STAND_HITBOX;
        const frameW = this.frame.realWidth || 288;
        const frameH = this.frame.realHeight || 128;

        this.body.setSize(width, height, false);
        this.body.setOffset((frameW - width) / 2, frameH - height);
    }

    getCurrentAttackData() {
        if (!this.isAttacking || !this.currentAttackType) {
            return null;
        }
        return ATTACK_CONFIGS[this.currentAttackType];
    }

    getAttackBox() {
        const atk = this.getCurrentAttackData();
        if (!atk || this.hasHitCurrentAttack || this.isDead) {
            return null;
        }
        const frameIndex = this.anims.currentFrame ? this.anims.currentFrame.index : 0;
        if (frameIndex < atk.activeStart || frameIndex > atk.activeEnd) {
            return null;
        }

        const dir = this.flipX ? -1 : 1;
        const boxWidth = atk.reach;
        const boxHeight = this.currentAttackType === 'SPECIAL' ? 88 : 54;
        const boxX = dir === 1 ? this.x + 10 : this.x - 10 - boxWidth;
        const boxY = this.y - (this.currentAttackType === 'SPECIAL' ? 120 : 105);

        return new Geom.Rectangle(boxX, boxY, boxWidth, boxHeight);
    }

    spawnAfterimage() {
        const ghost = this.scene.add.sprite(this.x, this.y, this.texture.key, this.frame.name);
        ghost.setOrigin(0.5, 1);
        ghost.setScale(this.scaleX, this.scaleY);
        ghost.setFlipX(this.flipX);
        ghost.setTint(0xffbe0b);
        ghost.setAlpha(0.55);
        ghost.setDepth(1);

        this.scene.tweens.add({
            targets: ghost,
            alpha: 0,
            duration: 200,
            onComplete: () => ghost.destroy()
        });
    }

    spawnSpecialBurst() {
        const dir = this.flipX ? -1 : 1;
        const burstX = this.x + dir * 56;
        const burstY = this.floorY - 24;

        const ring = this.scene.add.circle(burstX, burstY, 18, 0xffbe0b, 0.35);
        ring.setStrokeStyle(4, 0xe63946);
        ring.setDepth(4);

        this.scene.tweens.add({
            targets: ring,
            scale: 4.5,
            alpha: 0,
            duration: 320,
            ease: 'Cubic.easeOut',
            onComplete: () => ring.destroy()
        });

        for (let i = 0; i < 10; i++) {
            const angle = (Math.PI * 2 * i) / 10;
            const spark = this.scene.add.rectangle(burstX, burstY, 8, 8, i % 2 === 0 ? 0xffbe0b : 0xe63946);
            spark.setDepth(4);
            this.scene.tweens.add({
                targets: spark,
                x: burstX + Math.cos(angle) * 95,
                y: burstY + Math.sin(angle) * 65 - 15,
                alpha: 0,
                scale: 0.2,
                duration: 280,
                onComplete: () => spark.destroy()
            });
        }

        this.scene.cameras.main.shake(150, 0.01);
    }

    takeHit(damage, knockbackDir, isSpecialHit = false) {
        if (this.isDead) {
            return false;
        }

        const guarded = this.isBlocking;
        const finalDamage = guarded ? Math.max(2, Math.round(damage * 0.25)) : damage;
        this.hp = Math.max(0, this.hp - finalDamage);
        this.specialMeter = Math.min(this.maxSpecial, this.specialMeter + 12);

        if (this.hp <= 0) {
            this.die(knockbackDir);
            return true;
        }

        this.isAttacking = false;
        this.currentAttackType = null;
        this.hasHitCurrentAttack = false;
        this.isHit = !guarded;

        this.setVelocityX(knockbackDir * (guarded ? 150 : isSpecialHit ? 420 : 280));
        if (!guarded) {
            this.setVelocityY(isSpecialHit ? -280 : -180);
            this.stateName = 'HIT';
            this.play(this.animsMap.HIT, true);
        }

        this.setTintFill(guarded ? 0x88ccff : 0xffffff);
        this.scene.time.delayedCall(90, () => {
            if (!this.scene) return;
            if (this.baseTint !== 0xffffff) {
                this.setTint(this.baseTint);
            } else {
                this.clearTint();
            }
        });

        return true;
    }

    die(knockbackDir) {
        this.isDead = true;
        this.isAttacking = false;
        this.currentAttackType = null;
        this.isHit = false;
        this.isBlocking = false;
        this.setCrouching(false);
        this.setVelocityX(knockbackDir * 240);
        this.stateName = 'K.O.';
        this.play(this.animsMap.DEATH, true);
    }

    startAttack(type) {
        const cfg = ATTACK_CONFIGS[type];
        this.setCrouching(false);
        this.isBlocking = false;
        this.isAttacking = true;
        this.currentAttackType = type;
        this.hasHitCurrentAttack = false;
        this.specialBurstDone = false;
        this.setVelocityX(0);
        this.stateName = type;
        this.play(this.animsMap[cfg.animKey], true);
        const sound = type === 'LIGHT'
            ? FIGHT_SOUNDS.LIGHT_SWING
            : type === 'HEAVY'
                ? FIGHT_SOUNDS.HEAVY_SWING
                : FIGHT_SOUNDS.SPECIAL;
        this.scene.playFightSound(sound);
    }

    exportState() {
        return [
            Math.round(this.x),
            Math.round(this.y),
            this.flipX ? 1 : 0,
            this.hp,
            Math.round(this.specialMeter),
            this.anims.currentAnim ? this.anims.currentAnim.key : this.animsMap.IDLE
        ];
    }

    applyRemoteState(s) {
        if (!s) return;
        const [rx, ry, rFlip, rHp, rSp, rAnim] = s;
        if (Math.abs(this.x - rx) > 90 || Math.abs(this.y - ry) > 90) {
            this.setPosition(rx, ry);
        } else {
            this.x += (rx - this.x) * 0.55;
            this.y += (ry - this.y) * 0.55;
        }
        this.setFlipX(rFlip === 1);
        this.hp = rHp;
        this.specialMeter = rSp;
        if (rAnim && (!this.anims.currentAnim || this.anims.currentAnim.key !== rAnim)) {
            this.play(rAnim, true);
        }
        this.updateShadow();
    }

    /**
     * Runs one fixed 60Hz logic tick.
     */
    stepFixed(opponent, canAct = true, inputOverride = null) {
        const onGround = this.body.blocked.down || this.body.touching.down;

        if (!this.isDead && !this.isAttacking) {
            this.specialMeter = Math.min(this.maxSpecial, this.specialMeter + 0.08);
        }

        if (this.isDead || this.isHit) {
            if (onGround) {
                this.setVelocityX(this.body.velocity.x * 0.85);
            }
            this.updateShadow();
            return;
        }

        if (!canAct) {
            this.setVelocityX(0);
            this.setCrouching(false);
            this.isBlocking = false;
            this.stateName = 'IDLE';
            this.play(this.animsMap.IDLE, true);
            this.updateShadow();
            return;
        }

        if (this.isAttacking) {
            if (onGround) {
                this.setVelocityX(0);
            }
            if (this.currentAttackType === 'SPECIAL') {
                this.afterimageTick++;
                if (this.afterimageTick % 3 === 0) {
                    this.spawnAfterimage();
                }
                const frameIdx = this.anims.currentFrame ? this.anims.currentFrame.index : 0;
                if (!this.specialBurstDone && frameIdx >= 11) {
                    this.specialBurstDone = true;
                    this.spawnSpecialBurst();
                }
            }
            this.updateShadow();
            return;
        }

        const rawUp = inputOverride ? !!inputOverride.up : this.controls.up.isDown;
        const rawAttack = inputOverride ? !!inputOverride.attack : !!(this.controls.attack && this.controls.attack.isDown);
        const rawHeavy = inputOverride ? !!inputOverride.heavy : !!(this.controls.heavy && this.controls.heavy.isDown);
        const rawSpecial = inputOverride ? !!inputOverride.special : !!(this.controls.special && this.controls.special.isDown);

        const lightPressed = rawAttack && !this.prevEdge.attack;
        const heavyPressed = rawHeavy && !this.prevEdge.heavy;
        const specialPressed = rawSpecial && !this.prevEdge.special;
        const upJustPressed = rawUp && !this.prevEdge.up;

        this.prevEdge.up = rawUp;
        this.prevEdge.attack = rawAttack;
        this.prevEdge.heavy = rawHeavy;
        this.prevEdge.special = rawSpecial;

        if (onGround && specialPressed && this.specialMeter >= this.maxSpecial) {
            this.specialMeter = 0;
            this.startAttack('SPECIAL');
            this.updateShadow();
            return;
        }
        if (onGround && heavyPressed) {
            this.startAttack('HEAVY');
            this.updateShadow();
            return;
        }
        if (onGround && lightPressed) {
            this.startAttack('LIGHT');
            this.updateShadow();
            return;
        }

        const leftDown = inputOverride ? !!inputOverride.left : this.controls.left.isDown;
        const rightDown = inputOverride ? !!inputOverride.right : this.controls.right.isDown;
        const downDown = inputOverride ? !!inputOverride.down : this.controls.down.isDown;

        const moveDir = (rightDown ? 1 : 0) - (leftDown ? 1 : 0);

        if (opponent && onGround) {
            this.setFlipX(opponent.x < this.x);
        } else if (moveDir !== 0) {
            this.setFlipX(moveDir < 0);
        }

        if (onGround) {
            if (upJustPressed) {
                this.setCrouching(false);
                this.isBlocking = false;
                this.setVelocityY(this.jumpVelocity);
                this.setVelocityX(moveDir * this.moveSpeed);
                this.scene.playFightSound(FIGHT_SOUNDS.JUMP);
            } else if (downDown) {
                this.setCrouching(true);
                this.isBlocking = true;
                this.setVelocityX(0);
            } else {
                this.setCrouching(false);
                this.isBlocking = false;
                this.setVelocityX(moveDir * this.moveSpeed);
            }
        } else {
            this.setCrouching(false);
            this.isBlocking = false;
            this.setVelocityX(moveDir * this.moveSpeed);

        }

        this.updateAnimation(onGround, moveDir);
        this.updateShadow();
    }

    setCrouching(crouching) {
        if (this.isCrouching === crouching) {
            return;
        }
        this.isCrouching = crouching;
        this.applyHitbox(crouching);
    }

    updateAnimation(onGround, moveDir) {
        if (!onGround) {
            if (this.body.velocity.y < 0) {
                this.stateName = 'JUMP_UP';
                this.play(this.animsMap.JUMP_UP, true);
            } else {
                this.stateName = 'JUMP_DOWN';
                this.play(this.animsMap.JUMP_DOWN, true);
            }
            return;
        }

        if (this.isCrouching) {
            this.stateName = 'BLOCK';
            this.play(this.animsMap.CROUCH, true);
            return;
        }

        if (moveDir !== 0) {
            this.stateName = 'RUN';
            this.play(this.animsMap.RUN, true);
            return;
        }

        this.stateName = 'IDLE';
        this.play(this.animsMap.IDLE, true);
    }

    updateShadow() {
        const heightAboveFloor = Math.max(0, this.floorY - this.y);
        const factor = PhaserMath.Clamp(1 - heightAboveFloor / 260, 0.35, 1);
        this.shadow.setPosition(this.x, this.floorY + 2);
        this.shadow.setScale(factor, factor);
        this.shadow.setAlpha(0.45 * factor);
    }

    destroy(fromScene) {
        if (this.shadow) {
            this.shadow.destroy();
        }
        super.destroy(fromScene);
    }
}
