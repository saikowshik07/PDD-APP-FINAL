package com.example.signvisionai.ml

import kotlin.math.PI

/**
 * Individually articulated finger bend parameters:
 * spread: abduction angle offset (radians),
 * mcp/pip/dip: joint flexion angles in radians (0f = straight, ~1.35f = curled into palm).
 */
data class FingerPose(
    val spread: Float,
    val mcp: Float,
    val pip: Float,
    val dip: Float
)

data class ArticulatedHandPose(
    val thumb: FingerPose,
    val index: FingerPose,
    val middle: FingerPose,
    val ring: FingerPose,
    val pinky: FingerPose,
    val wristAngleDeg: Float = 0f,
    val isBackFacing: Boolean = false
)

enum class MotionAxis {
    NONE, X, Y
}

/**
 * Target normalized upper-body space coordinates for both wrists (0f..1f within torso/head stage)
 * plus independent five-finger hand poses per hand and optional subtle signing cadence motion.
 */
data class AvatarPose(
    val leftWristX: Float,
    val leftWristY: Float,
    val rightWristX: Float,
    val rightWristY: Float,
    val leftHand: ArticulatedHandPose,
    val rightHand: ArticulatedHandPose,
    val headTiltDeg: Float = 0f,
    val headNodFrac: Float = 0f,
    val motionAxis: MotionAxis = MotionAxis.NONE,
    val motionAmpFrac: Float = 0f,
    val usesLeftHandActively: Boolean = false
)

object AvatarSignPoses {

    // Canonical articulated finger postures
    private fun f(spread: Float, mcp: Float, pip: Float, dip: Float) =
        FingerPose(spread, mcp, pip, dip)

    private val REST_HAND = ArticulatedHandPose(
        thumb = f(-0.35f, 0.35f, 0.28f, 0.15f),
        index = f(-0.06f, 0.48f, 0.42f, 0.25f),
        middle = f(0.00f, 0.50f, 0.45f, 0.25f),
        ring = f(0.06f, 0.52f, 0.46f, 0.26f),
        pinky = f(0.12f, 0.55f, 0.48f, 0.28f),
        wristAngleDeg = 0f
    )

    private val FLAT_PALM = ArticulatedHandPose(
        thumb = f(-0.28f, 0.18f, 0.12f, 0.08f),
        index = f(-0.03f, 0.04f, 0.02f, 0.02f),
        middle = f(0.00f, 0.03f, 0.02f, 0.02f),
        ring = f(0.03f, 0.04f, 0.02f, 0.02f),
        pinky = f(0.07f, 0.05f, 0.03f, 0.02f)
    )

    private val OPEN_SPREAD = ArticulatedHandPose(
        thumb = f(-0.62f, 0.08f, 0.06f, 0.04f),
        index = f(-0.18f, 0.02f, 0.02f, 0.02f),
        middle = f(-0.02f, 0.02f, 0.02f, 0.02f),
        ring = f(0.14f, 0.02f, 0.02f, 0.02f),
        pinky = f(0.28f, 0.03f, 0.03f, 0.02f)
    )

    private val CLOSED_FIST = ArticulatedHandPose(
        thumb = f(-0.10f, 1.05f, 0.85f, 0.65f),
        index = f(-0.02f, 1.38f, 1.32f, 0.95f),
        middle = f(0.00f, 1.40f, 1.34f, 0.98f),
        ring = f(0.02f, 1.40f, 1.34f, 0.98f),
        pinky = f(0.06f, 1.38f, 1.30f, 0.95f)
    )

    private val THUMB_SIDE_A = ArticulatedHandPose(
        thumb = f(-0.42f, 0.12f, 0.10f, 0.06f),
        index = f(-0.02f, 1.36f, 1.30f, 0.92f),
        middle = f(0.00f, 1.38f, 1.32f, 0.94f),
        ring = f(0.02f, 1.38f, 1.32f, 0.94f),
        pinky = f(0.05f, 1.36f, 1.28f, 0.92f)
    )

    private val FLAT_B = ArticulatedHandPose(
        thumb = f(0.32f, 0.95f, 0.82f, 0.52f),
        index = f(-0.02f, 0.04f, 0.02f, 0.02f),
        middle = f(0.00f, 0.03f, 0.02f, 0.02f),
        ring = f(0.02f, 0.04f, 0.02f, 0.02f),
        pinky = f(0.05f, 0.05f, 0.03f, 0.02f)
    )

    private val CURVED_C = ArticulatedHandPose(
        thumb = f(-0.45f, 0.42f, 0.55f, 0.40f),
        index = f(-0.06f, 0.58f, 0.68f, 0.48f),
        middle = f(0.00f, 0.58f, 0.68f, 0.48f),
        ring = f(0.06f, 0.60f, 0.70f, 0.48f),
        pinky = f(0.12f, 0.64f, 0.72f, 0.50f),
        wristAngleDeg = -18f
    )

    private val INDEX_POINT = ArticulatedHandPose(
        thumb = f(-0.08f, 1.05f, 0.88f, 0.62f),
        index = f(-0.04f, 0.03f, 0.02f, 0.02f),
        middle = f(0.02f, 1.36f, 1.32f, 0.95f),
        ring = f(0.05f, 1.38f, 1.34f, 0.96f),
        pinky = f(0.08f, 1.36f, 1.30f, 0.94f)
    )

    private val BENT_CLAW_E = ArticulatedHandPose(
        thumb = f(0.25f, 1.02f, 0.88f, 0.55f),
        index = f(-0.04f, 1.08f, 1.15f, 0.82f),
        middle = f(0.00f, 1.10f, 1.16f, 0.84f),
        ring = f(0.04f, 1.10f, 1.16f, 0.84f),
        pinky = f(0.08f, 1.08f, 1.12f, 0.82f)
    )

    private val PINCH_F = ArticulatedHandPose(
        thumb = f(-0.18f, 0.68f, 0.56f, 0.34f),
        index = f(-0.06f, 0.90f, 0.92f, 0.64f),
        middle = f(0.04f, 0.05f, 0.04f, 0.02f),
        ring = f(0.14f, 0.05f, 0.04f, 0.02f),
        pinky = f(0.24f, 0.06f, 0.04f, 0.02f)
    )

    private val TWO_FINGERS_U = ArticulatedHandPose(
        thumb = f(0.12f, 1.12f, 0.94f, 0.68f),
        index = f(-0.03f, 0.03f, 0.02f, 0.02f),
        middle = f(0.03f, 0.03f, 0.02f, 0.02f),
        ring = f(0.06f, 1.38f, 1.32f, 0.94f),
        pinky = f(0.10f, 1.36f, 1.30f, 0.92f)
    )

    private val V_SPREAD = ArticulatedHandPose(
        thumb = f(0.10f, 1.12f, 0.94f, 0.68f),
        index = f(-0.18f, 0.03f, 0.02f, 0.02f),
        middle = f(0.16f, 0.03f, 0.02f, 0.02f),
        ring = f(0.08f, 1.38f, 1.32f, 0.94f),
        pinky = f(0.12f, 1.36f, 1.30f, 0.92f)
    )

    private val THREE_W = ArticulatedHandPose(
        thumb = f(0.12f, 1.12f, 0.94f, 0.68f),
        index = f(-0.18f, 0.03f, 0.02f, 0.02f),
        middle = f(0.00f, 0.02f, 0.02f, 0.02f),
        ring = f(0.18f, 0.03f, 0.02f, 0.02f),
        pinky = f(0.12f, 1.36f, 1.30f, 0.92f)
    )

    private val L_SHAPE = ArticulatedHandPose(
        thumb = f(-0.78f, 0.04f, 0.03f, 0.02f),
        index = f(-0.04f, 0.03f, 0.02f, 0.02f),
        middle = f(0.04f, 1.36f, 1.32f, 0.94f),
        ring = f(0.08f, 1.38f, 1.34f, 0.96f),
        pinky = f(0.12f, 1.36f, 1.30f, 0.92f)
    )

    private val O_CIRCLE = ArticulatedHandPose(
        thumb = f(-0.26f, 0.56f, 0.62f, 0.45f),
        index = f(-0.06f, 0.78f, 0.84f, 0.66f),
        middle = f(0.00f, 0.80f, 0.86f, 0.66f),
        ring = f(0.06f, 0.82f, 0.88f, 0.68f),
        pinky = f(0.12f, 0.84f, 0.90f, 0.68f)
    )

    private val PINKY_I = ArticulatedHandPose(
        thumb = f(0.08f, 1.10f, 0.90f, 0.65f),
        index = f(-0.02f, 1.36f, 1.30f, 0.92f),
        middle = f(0.00f, 1.38f, 1.32f, 0.94f),
        ring = f(0.03f, 1.36f, 1.30f, 0.92f),
        pinky = f(0.18f, 0.04f, 0.03f, 0.02f)
    )

    private val SHAKA_Y = ArticulatedHandPose(
        thumb = f(-0.74f, 0.05f, 0.04f, 0.02f),
        index = f(0.00f, 1.36f, 1.30f, 0.92f),
        middle = f(0.03f, 1.38f, 1.32f, 0.94f),
        ring = f(0.06f, 1.36f, 1.30f, 0.92f),
        pinky = f(0.26f, 0.04f, 0.03f, 0.02f)
    )

    private val HORNS_U = ArticulatedHandPose(
        thumb = f(0.08f, 1.05f, 0.88f, 0.62f),
        index = f(-0.16f, 0.04f, 0.02f, 0.02f),
        middle = f(0.02f, 1.36f, 1.32f, 0.94f),
        ring = f(0.06f, 1.36f, 1.32f, 0.94f),
        pinky = f(0.22f, 0.05f, 0.03f, 0.02f)
    )

    private val HOOK_X = ArticulatedHandPose(
        thumb = f(0.08f, 1.10f, 0.90f, 0.62f),
        index = f(-0.04f, 0.35f, 1.05f, 0.85f),
        middle = f(0.02f, 1.38f, 1.32f, 0.94f),
        ring = f(0.06f, 1.38f, 1.32f, 0.94f),
        pinky = f(0.10f, 1.36f, 1.30f, 0.92f)
    )

    private val IDLE_POSE = AvatarPose(
        leftWristX = 0.25f,
        leftWristY = 0.86f,
        rightWristX = 0.75f,
        rightWristY = 0.86f,
        leftHand = REST_HAND.copy(wristAngleDeg = 8f),
        rightHand = REST_HAND.copy(wristAngleDeg = -8f),
        headTiltDeg = 0f,
        headNodFrac = 0f,
        usesLeftHandActively = false
    )

    fun idlePose(): AvatarPose = IDLE_POSE

    fun poseForStep(step: TextToSignCatalog.SignStep?): AvatarPose {
        if (step == null) return IDLE_POSE
        return poseForToken(step.language, step.token)
    }

    fun poseForToken(language: TextToSignCatalog.SignLanguage, token: String): AvatarPose {
        val clean = token.trim().uppercase()
        if (clean.isEmpty()) return IDLE_POSE
        return when (language) {
            TextToSignCatalog.SignLanguage.ISL -> islLetterPose(clean.first())
            TextToSignCatalog.SignLanguage.ASL -> aslLetterPose(clean.first())
        }
    }

    /**
     * Indian Sign Language (ISL) alphabet poses calibrated to assets/sign_media/isl references.
     * Distinguishes two-handed ISL signs (H, E, T, A, B, D, F, G, K, M, N, P, Q, R, S, W, X, Y, Z)
     * from single-handed ISL signs (C, I, L, O, U, V).
     */
    private fun islLetterPose(letter: Char): AvatarPose = when (letter) {
        'A' -> AvatarPose(
            leftWristX = 0.43f, leftWristY = 0.65f,
            rightWristX = 0.57f, rightWristY = 0.65f,
            leftHand = L_SHAPE.copy(wristAngleDeg = 42f),
            rightHand = L_SHAPE.copy(wristAngleDeg = -42f),
            headNodFrac = 0.01f, usesLeftHandActively = true
        )
        'B' -> AvatarPose(
            leftWristX = 0.44f, leftWristY = 0.64f,
            rightWristX = 0.56f, rightWristY = 0.64f,
            leftHand = OPEN_SPREAD.copy(wristAngleDeg = 18f),
            rightHand = OPEN_SPREAD.copy(wristAngleDeg = -18f),
            usesLeftHandActively = true
        )
        'C' -> AvatarPose(
            leftWristX = 0.26f, leftWristY = 0.86f,
            rightWristX = 0.64f, rightWristY = 0.58f,
            leftHand = REST_HAND,
            rightHand = CURVED_C.copy(wristAngleDeg = -15f),
            usesLeftHandActively = false
        )
        'D' -> AvatarPose(
            leftWristX = 0.46f, leftWristY = 0.66f,
            rightWristX = 0.56f, rightWristY = 0.60f,
            leftHand = INDEX_POINT.copy(wristAngleDeg = 10f),
            rightHand = CURVED_C.copy(wristAngleDeg = -32f),
            usesLeftHandActively = true
        )
        'E' -> AvatarPose(
            leftWristX = 0.42f, leftWristY = 0.64f,
            rightWristX = 0.57f, rightWristY = 0.64f,
            leftHand = L_SHAPE.copy(wristAngleDeg = 35f),
            rightHand = INDEX_POINT.copy(wristAngleDeg = -48f),
            motionAxis = MotionAxis.X, motionAmpFrac = 0.012f,
            usesLeftHandActively = true
        )
        'F' -> AvatarPose(
            leftWristX = 0.46f, leftWristY = 0.64f,
            rightWristX = 0.55f, rightWristY = 0.62f,
            leftHand = TWO_FINGERS_U.copy(wristAngleDeg = 72f),
            rightHand = TWO_FINGERS_U.copy(wristAngleDeg = -18f),
            usesLeftHandActively = true
        )
        'G' -> AvatarPose(
            leftWristX = 0.47f, leftWristY = 0.67f,
            rightWristX = 0.53f, rightWristY = 0.57f,
            leftHand = CLOSED_FIST.copy(wristAngleDeg = 12f),
            rightHand = CLOSED_FIST.copy(wristAngleDeg = -12f),
            usesLeftHandActively = true
        )
        'H' -> AvatarPose(
            leftWristX = 0.46f, leftWristY = 0.67f,
            rightWristX = 0.55f, rightWristY = 0.62f,
            leftHand = FLAT_PALM.copy(wristAngleDeg = 68f),
            rightHand = FLAT_PALM.copy(wristAngleDeg = -16f),
            motionAxis = MotionAxis.X, motionAmpFrac = 0.025f,
            usesLeftHandActively = true
        )
        'I' -> AvatarPose(
            leftWristX = 0.25f, leftWristY = 0.86f,
            rightWristX = 0.64f, rightWristY = 0.58f,
            leftHand = REST_HAND,
            rightHand = PINKY_I.copy(wristAngleDeg = -8f),
            usesLeftHandActively = false
        )
        'J' -> AvatarPose(
            leftWristX = 0.46f, leftWristY = 0.67f,
            rightWristX = 0.56f, rightWristY = 0.61f,
            leftHand = FLAT_PALM.copy(wristAngleDeg = 55f),
            rightHand = INDEX_POINT.copy(wristAngleDeg = -25f),
            motionAxis = MotionAxis.Y, motionAmpFrac = 0.018f,
            usesLeftHandActively = true
        )
        'K' -> AvatarPose(
            leftWristX = 0.44f, leftWristY = 0.58f,
            rightWristX = 0.58f, rightWristY = 0.64f,
            leftHand = HOOK_X.copy(wristAngleDeg = 48f),
            rightHand = L_SHAPE.copy(wristAngleDeg = -12f),
            usesLeftHandActively = true
        )
        'L' -> AvatarPose(
            leftWristX = 0.25f, leftWristY = 0.86f,
            rightWristX = 0.62f, rightWristY = 0.59f,
            leftHand = REST_HAND,
            rightHand = L_SHAPE.copy(wristAngleDeg = -4f),
            usesLeftHandActively = false
        )
        'M' -> AvatarPose(
            leftWristX = 0.45f, leftWristY = 0.67f,
            rightWristX = 0.55f, rightWristY = 0.61f,
            leftHand = FLAT_PALM.copy(wristAngleDeg = 60f),
            rightHand = THREE_W.copy(wristAngleDeg = -22f),
            usesLeftHandActively = true
        )
        'N' -> AvatarPose(
            leftWristX = 0.45f, leftWristY = 0.67f,
            rightWristX = 0.55f, rightWristY = 0.61f,
            leftHand = FLAT_PALM.copy(wristAngleDeg = 60f),
            rightHand = TWO_FINGERS_U.copy(wristAngleDeg = -22f),
            usesLeftHandActively = true
        )
        'O' -> AvatarPose(
            leftWristX = 0.25f, leftWristY = 0.86f,
            rightWristX = 0.62f, rightWristY = 0.59f,
            leftHand = REST_HAND,
            rightHand = O_CIRCLE.copy(wristAngleDeg = -10f),
            usesLeftHandActively = false
        )
        'P' -> AvatarPose(
            leftWristX = 0.45f, leftWristY = 0.63f,
            rightWristX = 0.56f, rightWristY = 0.60f,
            leftHand = INDEX_POINT.copy(wristAngleDeg = 12f),
            rightHand = PINCH_F.copy(wristAngleDeg = -32f),
            usesLeftHandActively = true
        )
        'Q' -> AvatarPose(
            leftWristX = 0.45f, leftWristY = 0.64f,
            rightWristX = 0.56f, rightWristY = 0.61f,
            leftHand = O_CIRCLE.copy(wristAngleDeg = 35f),
            rightHand = HOOK_X.copy(wristAngleDeg = -35f),
            usesLeftHandActively = true
        )
        'R' -> AvatarPose(
            leftWristX = 0.45f, leftWristY = 0.66f,
            rightWristX = 0.55f, rightWristY = 0.60f,
            leftHand = FLAT_PALM.copy(wristAngleDeg = 55f),
            rightHand = HOOK_X.copy(wristAngleDeg = -30f),
            usesLeftHandActively = true
        )
        'S' -> AvatarPose(
            leftWristX = 0.44f, leftWristY = 0.64f,
            rightWristX = 0.56f, rightWristY = 0.64f,
            leftHand = PINKY_I.copy(wristAngleDeg = 42f),
            rightHand = PINKY_I.copy(wristAngleDeg = -42f),
            usesLeftHandActively = true
        )
        'T' -> AvatarPose(
            leftWristX = 0.45f, leftWristY = 0.62f,
            rightWristX = 0.56f, rightWristY = 0.65f,
            leftHand = INDEX_POINT.copy(wristAngleDeg = 82f),
            rightHand = INDEX_POINT.copy(wristAngleDeg = -4f),
            usesLeftHandActively = true
        )
        'U' -> AvatarPose(
            leftWristX = 0.25f, leftWristY = 0.86f,
            rightWristX = 0.62f, rightWristY = 0.58f,
            leftHand = REST_HAND,
            rightHand = HORNS_U.copy(wristAngleDeg = -6f),
            usesLeftHandActively = false
        )
        'V' -> AvatarPose(
            leftWristX = 0.25f, leftWristY = 0.86f,
            rightWristX = 0.62f, rightWristY = 0.58f,
            leftHand = REST_HAND,
            rightHand = V_SPREAD.copy(wristAngleDeg = -6f),
            usesLeftHandActively = false
        )
        'W' -> AvatarPose(
            leftWristX = 0.44f, leftWristY = 0.63f,
            rightWristX = 0.56f, rightWristY = 0.63f,
            leftHand = OPEN_SPREAD.copy(wristAngleDeg = 28f),
            rightHand = OPEN_SPREAD.copy(wristAngleDeg = -28f),
            usesLeftHandActively = true
        )
        'X' -> AvatarPose(
            leftWristX = 0.46f, leftWristY = 0.63f,
            rightWristX = 0.54f, rightWristY = 0.63f,
            leftHand = INDEX_POINT.copy(wristAngleDeg = 40f),
            rightHand = INDEX_POINT.copy(wristAngleDeg = -40f),
            usesLeftHandActively = true
        )
        'Y' -> AvatarPose(
            leftWristX = 0.44f, leftWristY = 0.59f,
            rightWristX = 0.56f, rightWristY = 0.64f,
            leftHand = L_SHAPE.copy(wristAngleDeg = 32f),
            rightHand = INDEX_POINT.copy(wristAngleDeg = -22f),
            usesLeftHandActively = true
        )
        'Z' -> AvatarPose(
            leftWristX = 0.46f, leftWristY = 0.66f,
            rightWristX = 0.56f, rightWristY = 0.60f,
            leftHand = FLAT_PALM.copy(wristAngleDeg = 60f),
            rightHand = FLAT_PALM.copy(wristAngleDeg = -32f),
            usesLeftHandActively = true
        )
        else -> IDLE_POSE
    }

    /**
     * American Sign Language (ASL) fingerspelling poses calibrated to assets/sign_media/asl references.
     * ASL fingerspelling is strictly single-handed on the active right hand (left rests comfortably).
     */
    private fun aslLetterPose(letter: Char): AvatarPose {
        val rightShape: ArticulatedHandPose = when (letter) {
            'A' -> THUMB_SIDE_A
            'B' -> FLAT_B
            'C' -> CURVED_C
            'D' -> INDEX_POINT
            'E' -> BENT_CLAW_E
            'F' -> PINCH_F
            'G' -> L_SHAPE.copy(wristAngleDeg = -70f)
            'H' -> TWO_FINGERS_U.copy(wristAngleDeg = -64f)
            'I' -> PINKY_I
            'K' -> V_SPREAD.copy(thumb = f(-0.22f, 0.22f, 0.14f, 0.08f))
            'L' -> L_SHAPE
            'M' -> BENT_CLAW_E.copy(pinky = f(0.08f, 1.36f, 1.30f, 0.92f))
            'N' -> TWO_FINGERS_U.copy(
                index = f(-0.02f, 1.05f, 1.00f, 0.72f),
                middle = f(0.02f, 1.05f, 1.00f, 0.72f)
            )
            'O' -> O_CIRCLE
            'P' -> V_SPREAD.copy(wristAngleDeg = 128f)
            'Q' -> L_SHAPE.copy(wristAngleDeg = 148f)
            'R' -> TWO_FINGERS_U.copy(index = f(0.06f, 0.06f, 0.04f, 0.02f), middle = f(-0.06f, 0.04f, 0.04f, 0.02f))
            'S' -> CLOSED_FIST
            'T' -> THUMB_SIDE_A.copy(index = f(-0.04f, 1.24f, 1.22f, 0.85f))
            'U' -> TWO_FINGERS_U
            'V' -> V_SPREAD
            'W' -> THREE_W
            'X' -> HOOK_X
            'Y' -> SHAKA_Y
            else -> return IDLE_POSE
        }
        return AvatarPose(
            leftWristX = 0.24f,
            leftWristY = 0.86f,
            rightWristX = 0.68f,
            rightWristY = 0.56f,
            leftHand = REST_HAND.copy(wristAngleDeg = 8f),
            rightHand = rightShape,
            headTiltDeg = -2.2f,
            usesLeftHandActively = false
        )
    }
}
