const FRAME_WIDTH = 64;
const FRAME_HEIGHT = 96;
const FRAME_COUNT = 10;

export const PLACEHOLDER_TEXTURE_KEY = 'fighter-placeholder';

export const FIGHTER_ANIMS = {
    IDLE: 'fighter-idle',
    RUN: 'fighter-run',
    JUMP_UP: 'fighter-jump-up',
    JUMP_DOWN: 'fighter-jump-down',
    CROUCH: 'fighter-crouch'
};

/**
 * Draw a stylized pixel-fighter pose into a 64x96 frame slot.
 * Character always faces right; Phaser's flipX handles left-facing.
 */
function drawPose(ctx, frameIndex, pose) {
    const ox = frameIndex * FRAME_WIDTH;
    const cx = ox + FRAME_WIDTH / 2;
    const groundY = FRAME_HEIGHT;

    const {
        bodyDrop = 0,
        lean = 0,
        frontLeg = [8, 0],
        backLeg = [-8, 0],
        frontArm = [12, -46],
        backArm = [-10, -48],
        scarfLift = 0
    } = pose;

    const hipY = groundY - 34 + bodyDrop;
    const shoulderY = hipY - 24;
    const headY = shoulderY - 12;
    const torsoX = cx + lean;

    // Flowing crimson headband tails (behind head)
    ctx.fillStyle = '#e63946';
    ctx.fillRect(torsoX - 18, headY - 4 + scarfLift, 14, 4);
    ctx.fillRect(torsoX - 24, headY - 1 + scarfLift * 1.3, 10, 3);

    // Back leg
    ctx.fillStyle = '#1e2749';
    drawLimb(ctx, torsoX - 3, hipY, torsoX + backLeg[0], groundY - backLeg[1], 7);

    // Back arm
    ctx.fillStyle = '#d9a066';
    drawLimb(ctx, torsoX - 4, shoulderY + 2, torsoX + backArm[0], groundY + backArm[1], 5);

    // Gi torso
    ctx.fillStyle = '#2b2d42';
    ctx.fillRect(torsoX - 9, shoulderY, 18, 25);

    // Gi lapel accent & belt
    ctx.fillStyle = '#edf2f4';
    ctx.fillRect(torsoX - 3, shoulderY + 2, 7, 15);
    ctx.fillStyle = '#e63946';
    ctx.fillRect(torsoX - 10, hipY - 5, 20, 4);

    // Front leg
    ctx.fillStyle = '#2b3a67';
    drawLimb(ctx, torsoX + 3, hipY, torsoX + frontLeg[0], groundY - frontLeg[1], 7);

    // Wraps / boots
    ctx.fillStyle = '#edf2f4';
    ctx.fillRect(torsoX + backLeg[0] - 4, groundY - backLeg[1] - 5, 8, 5);
    ctx.fillRect(torsoX + frontLeg[0] - 4, groundY - frontLeg[1] - 5, 8, 5);

    // Head
    ctx.fillStyle = '#e0ac69';
    ctx.fillRect(torsoX - 7, headY - 8, 14, 15);

    // Hair & headband
    ctx.fillStyle = '#14141f';
    ctx.fillRect(torsoX - 8, headY - 11, 16, 5);
    ctx.fillStyle = '#e63946';
    ctx.fillRect(torsoX - 8, headY - 6, 16, 3);

    // Focused eye
    ctx.fillStyle = '#14141f';
    ctx.fillRect(torsoX + 2, headY - 2, 3, 2);

    // Front arm & fist wrap
    ctx.fillStyle = '#e0ac69';
    drawLimb(ctx, torsoX + 4, shoulderY + 3, torsoX + frontArm[0], groundY + frontArm[1], 5);
    ctx.fillStyle = '#e63946';
    ctx.fillRect(torsoX + frontArm[0] - 3, groundY + frontArm[1] - 3, 6, 6);
}

function drawLimb(ctx, x1, y1, x2, y2, thickness) {
    const steps = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1), 1);
    const half = Math.floor(thickness / 2);

    for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const x = Math.round(x1 + (x2 - x1) * t) - half;
        const y = Math.round(y1 + (y2 - y1) * t) - half;
        ctx.fillRect(x, y, thickness, thickness);
    }
}

/**
 * Generate the placeholder fighter spritesheet and register Phaser animations.
 */
export function createPlaceholderFighterAssets(scene) {
    if (!scene.textures.exists(PLACEHOLDER_TEXTURE_KEY)) {
        const canvas = document.createElement('canvas');
        canvas.width = FRAME_WIDTH * FRAME_COUNT;
        canvas.height = FRAME_HEIGHT;

        const ctx = canvas.getContext('2d');
        ctx.imageSmoothingEnabled = false;

        const poses = [
            // 0-1: Idle breathing fighting stance
            { bodyDrop: 0, lean: 1, frontLeg: [10, 0], backLeg: [-10, 0], frontArm: [15, -52], backArm: [2, -46], scarfLift: 0 },
            { bodyDrop: 2, lean: 2, frontLeg: [10, 0], backLeg: [-10, 0], frontArm: [15, -50], backArm: [3, -44], scarfLift: 2 },

            // 2-5: Run cycle
            { bodyDrop: 3, lean: 6, frontLeg: [15, 4], backLeg: [-14, 8], frontArm: [18, -46], backArm: [-13, -44], scarfLift: -3 },
            { bodyDrop: 1, lean: 6, frontLeg: [4, 10], backLeg: [-4, 2], frontArm: [6, -44], backArm: [10, -48], scarfLift: -1 },
            { bodyDrop: 3, lean: 6, frontLeg: [-14, 8], backLeg: [15, 4], frontArm: [-12, -44], backArm: [17, -46], scarfLift: -4 },
            { bodyDrop: 1, lean: 6, frontLeg: [-4, 2], backLeg: [4, 10], frontArm: [10, -48], backArm: [4, -44], scarfLift: -1 },

            // 6: Jump up (tucked rising knee)
            { bodyDrop: -4, lean: 3, frontLeg: [10, 18], backLeg: [-8, 8], frontArm: [13, -66], backArm: [-10, -54], scarfLift: 6 },

            // 7: Jump down / fall
            { bodyDrop: -2, lean: -2, frontLeg: [8, 6], backLeg: [-10, 12], frontArm: [14, -58], backArm: [-14, -62], scarfLift: -8 },

            // 8-9: Crouch guard
            { bodyDrop: 22, lean: 4, frontLeg: [13, 0], backLeg: [-12, 0], frontArm: [16, -34], backArm: [4, -30], scarfLift: 1 },
            { bodyDrop: 23, lean: 5, frontLeg: [13, 0], backLeg: [-12, 0], frontArm: [17, -33], backArm: [5, -29], scarfLift: 2 }
        ];

        poses.forEach((pose, idx) => drawPose(ctx, idx, pose));

        scene.textures.addSpriteSheet(PLACEHOLDER_TEXTURE_KEY, canvas, {
            frameWidth: FRAME_WIDTH,
            frameHeight: FRAME_HEIGHT
        });
    }

    const animConfigs = [
        { key: FIGHTER_ANIMS.IDLE, start: 0, end: 1, frameRate: 5, repeat: -1 },
        { key: FIGHTER_ANIMS.RUN, start: 2, end: 5, frameRate: 12, repeat: -1 },
        { key: FIGHTER_ANIMS.JUMP_UP, start: 6, end: 6, frameRate: 8, repeat: -1 },
        { key: FIGHTER_ANIMS.JUMP_DOWN, start: 7, end: 7, frameRate: 8, repeat: -1 },
        { key: FIGHTER_ANIMS.CROUCH, start: 8, end: 9, frameRate: 6, repeat: -1 }
    ];

    animConfigs.forEach(({ key, start, end, frameRate, repeat }) => {
        if (!scene.anims.exists(key)) {
            scene.anims.create({
                key,
                frames: scene.anims.generateFrameNumbers(PLACEHOLDER_TEXTURE_KEY, { start, end }),
                frameRate,
                repeat
            });
        }
    });
}
