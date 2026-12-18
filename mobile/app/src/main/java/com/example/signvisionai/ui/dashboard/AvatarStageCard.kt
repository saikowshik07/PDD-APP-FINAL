package com.example.signvisionai.ui.dashboard

import android.content.Context
import android.graphics.BitmapFactory
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.withTransform
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.imageResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.sp
import com.example.signvisionai.R
import com.example.signvisionai.ml.ArticulatedHandPose
import com.example.signvisionai.ml.AvatarPose
import com.example.signvisionai.ml.AvatarSignPoses
import com.example.signvisionai.ml.FingerPose
import com.example.signvisionai.ml.MotionAxis
import com.example.signvisionai.ml.TextToSignCatalog
import com.example.signvisionai.theme.BgInk
import com.example.signvisionai.theme.BorderSlate
import com.example.signvisionai.theme.MintPrimary
import com.example.signvisionai.theme.MintTint
import com.example.signvisionai.theme.OnMintInk
import com.example.signvisionai.theme.SurfaceElevated
import com.example.signvisionai.theme.TextMuted
import com.example.signvisionai.theme.TextPrimary
import com.example.signvisionai.theme.TextSecondary
import kotlin.math.PI
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.sin
import kotlin.math.sqrt
import kotlin.math.roundToInt
import kotlinx.coroutines.delay

// Stylized human avatar palette
private val SkinLight = Color(0xFFF3B88F)
private val SkinBase = Color(0xFFE4A177)
private val SkinShadow = Color(0xFFB5724C)
private val HairDark = Color(0xFF1B1E36)
private val BlazerMain = Color(0xFF1F2F4D)
private val BlazerLapel = Color(0xFF2D4369)
private val BlazerOutline = Color(0xFF0A1222)
private val ShirtCollar = Color(0xFFE2E8F0)
private val EyeSclera = Color(0xFFF8FAFC)
private val EyeIris = Color(0xFF19223B)
private val LipTone = Color(0xFFC26D66)

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun AvatarStageCard(
    context: Context,
    activeLanguage: TextToSignCatalog.SignLanguage,
    steps: List<TextToSignCatalog.SignStep> = emptyList(),
    currentStep: TextToSignCatalog.SignStep?,
    stepIndex: Int,
    totalSteps: Int,
    isPlaying: Boolean,
    cardBg: Color,
    accentMint: Color = MintPrimary
) {
    val referenceBitmap = remember(currentStep?.assetPath) {
        currentStep?.let { step ->
            runCatching {
                context.assets.open(step.assetPath).use { stream ->
                    BitmapFactory.decodeStream(stream)?.asImageBitmap()
                }
            }.getOrNull()
        }
    }

    val targetPose = remember(currentStep) {
        AvatarSignPoses.poseForStep(currentStep)
    }

    var showReference by remember(activeLanguage) { mutableStateOf(false) }

    val stageLabel = when {
        currentStep == null -> "${activeLanguage.code} signing studio"
        currentStep.isVerifiedMotion -> "${activeLanguage.code} • Verified Sign"
        else -> "${activeLanguage.code} • Fingerspelling"
    }

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(24.dp))
            .background(cardBg)
            .border(
                width = if (isPlaying) 1.5.dp else 1.dp,
                color = if (isPlaying) accentMint else BorderSlate,
                shape = RoundedCornerShape(24.dp)
            )
            .padding(12.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Surface(
                color = if (currentStep != null) MintTint else BgInk,
                shape = RoundedCornerShape(8.dp)
            ) {
                Text(
                    text = stageLabel,
                    color = if (currentStep != null) accentMint else TextSecondary,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Bold,
                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp)
                )
            }

            if (currentStep != null && totalSteps > 0) {
                Text(
                    text = "Step ${stepIndex + 1} / $totalSteps",
                    color = TextSecondary,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.SemiBold
                )
            }
        }

        if (currentStep == null) {
            Box(Modifier.fillMaxWidth().height(206.dp).clip(RoundedCornerShape(18.dp)).background(BgInk)) {
                Image(
                    painter = painterResource(R.drawable.sign_presenter),
                    contentDescription = null,
                    contentScale = ContentScale.Crop,
                    alignment = Alignment.TopCenter,
                    modifier = Modifier.align(Alignment.CenterEnd).fillMaxWidth(0.66f).fillMaxHeight()
                )
                Box(
                    Modifier.matchParentSize().background(
                        Brush.horizontalGradient(
                            0f to BgInk, 0.36f to BgInk, 0.67f to BgInk.copy(alpha = 0.06f),
                            1f to Color.Transparent
                        )
                    )
                )
                Column(
                    Modifier.align(Alignment.CenterStart).fillMaxWidth(0.5f).padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Text("Ready to sign", color = TextPrimary, fontSize = 22.sp, fontWeight = FontWeight.Bold)
                    Text("Translate a phrase to play its gestures.", color = TextSecondary, fontSize = 13.sp)
                }
            }
        } else {
            val presenter = ImageBitmap.imageResource(R.drawable.sign_presenter)
            var displayedPose by remember(activeLanguage) { mutableStateOf(AvatarSignPoses.idlePose()) }
            LaunchedEffect(targetPose, stepIndex, isPlaying) {
                if (isPlaying && displayedPose == targetPose) {
                    // Rearticulate repeated letters and single-letter replays.
                    displayedPose = AvatarSignPoses.idlePose()
                    delay(150)
                }
                displayedPose = targetPose
            }
            val animatedPose = rememberSigningMotion(displayedPose, isPlaying)

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                listOf("Human avatar" to presenter, "Animated pose" to null).forEach { (label, portrait) ->
                    Column(
                        modifier = Modifier.weight(1f).clip(RoundedCornerShape(16.dp))
                            .background(BgInk),
                        horizontalAlignment = Alignment.CenterHorizontally
                    ) {
                        HumanSigningAvatarCanvas(
                            pose = animatedPose,
                            isActive = isPlaying,
                            accentMint = accentMint,
                            portrait = portrait,
                            modifier = Modifier.fillMaxWidth().aspectRatio(0.85f)
                        )
                        Text(
                            text = label,
                            color = TextSecondary,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.SemiBold,
                            modifier = Modifier.padding(horizontal = 4.dp, vertical = 8.dp)
                        )
                    }
                }
            }

            if (referenceBitmap != null) {
                TextButton(
                    onClick = { showReference = !showReference },
                    modifier = Modifier.align(Alignment.End)
                ) {
                    Text(if (showReference) "Hide sign reference" else "Show sign reference")
                }
                if (showReference) {
                    Image(
                        bitmap = referenceBitmap,
                        contentDescription = currentStep.caption,
                        contentScale = ContentScale.Fit,
                        modifier = Modifier.fillMaxWidth().height(192.dp).clip(RoundedCornerShape(16.dp))
                            .background(BgInk).padding(8.dp)
                    )
                }
            }
        }

        // Synchronized sequence chips: active step highlights together with avatar & reference
        if (steps.isNotEmpty()) {
            FlowRow(
                horizontalArrangement = Arrangement.spacedBy(6.dp),
                verticalArrangement = Arrangement.spacedBy(6.dp),
                modifier = Modifier.fillMaxWidth()
            ) {
                steps.forEachIndexed { idx, step ->
                    val isCurrent = idx == stepIndex && currentStep != null
                    Box(
                        modifier = Modifier
                            .clip(RoundedCornerShape(8.dp))
                            .background(if (isCurrent) accentMint else SurfaceElevated)
                            .border(
                                width = 1.dp,
                                color = if (isCurrent) accentMint else BorderSlate,
                                shape = RoundedCornerShape(8.dp)
                            )
                            .padding(horizontal = 9.dp, vertical = 4.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            text = step.token,
                            color = if (isCurrent) OnMintInk else TextSecondary,
                            fontSize = 12.sp,
                            fontWeight = if (isCurrent) FontWeight.ExtraBold else FontWeight.SemiBold
                        )
                    }
                }
            }
        }

        if (currentStep != null) {
            Text(
                text = currentStep.caption,
                color = TextPrimary,
                fontSize = 13.sp,
                fontWeight = FontWeight.SemiBold
            )
        }
    }
}

private data class SigningMotion(val pose: AvatarPose, val eyeOpen: Float)

@Composable
private fun rememberSigningMotion(pose: AvatarPose, isPlaying: Boolean): SigningMotion {
    val animSpec = tween<Float>(durationMillis = 320, easing = FastOutSlowInEasing)

    val lwx by animateFloatAsState(pose.leftWristX, animSpec, label = "lwx")
    val lwy by animateFloatAsState(pose.leftWristY, animSpec, label = "lwy")
    val rwx by animateFloatAsState(pose.rightWristX, animSpec, label = "rwx")
    val rwy by animateFloatAsState(pose.rightWristY, animSpec, label = "rwy")
    val lwAng by animateFloatAsState(pose.leftHand.wristAngleDeg, animSpec, label = "lwAng")
    val rwAng by animateFloatAsState(pose.rightHand.wristAngleDeg, animSpec, label = "rwAng")
    val hTilt by animateFloatAsState(pose.headTiltDeg, animSpec, label = "hTilt")
    val hNod by animateFloatAsState(pose.headNodFrac, animSpec, label = "hNod")

    val animLeft = rememberAnimatedHandPose(pose.leftHand, animSpec)
    val animRight = rememberAnimatedHandPose(pose.rightHand, animSpec)

    val infinite = rememberInfiniteTransition(label = "avatar_life")
    val blinkCycle by infinite.animateFloat(
        initialValue = 0f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(tween(3400, easing = LinearEasing), RepeatMode.Restart),
        label = "blink"
    )
    val motionPhase by infinite.animateFloat(
        initialValue = 0f,
        targetValue = (2f * PI).toFloat(),
        animationSpec = infiniteRepeatable(tween(900, easing = LinearEasing), RepeatMode.Restart),
        label = "sign_cadence"
    )

    val eyeOpen = if (blinkCycle > 0.94f) 0.15f else 1f
    val cadShift = if (isPlaying && pose.motionAxis != MotionAxis.NONE) {
        sin(motionPhase) * pose.motionAmpFrac
    } else {
        0f
    }
    val curRwx = if (pose.motionAxis == MotionAxis.X) rwx + cadShift else rwx
    val curRwy = if (pose.motionAxis == MotionAxis.Y) rwy + cadShift else rwy

    return SigningMotion(
        pose.copy(
            leftWristX = lwx,
            leftWristY = lwy,
            rightWristX = curRwx,
            rightWristY = curRwy,
            leftHand = animLeft.copy(wristAngleDeg = lwAng),
            rightHand = animRight.copy(wristAngleDeg = rwAng),
            headTiltDeg = hTilt,
            headNodFrac = hNod
        ),
        eyeOpen
    )
}

@Composable
private fun HumanSigningAvatarCanvas(
    pose: SigningMotion,
    isActive: Boolean,
    accentMint: Color,
    portrait: ImageBitmap?,
    modifier: Modifier = Modifier
) {
    val joints = pose.pose
    Canvas(modifier = modifier) {
        val w = size.width
        val h = size.height
        val u = minOf(w * 1.2f, h) / 220f
        val cx = w * 0.50f

        // Shoulder & hip landmarks scaled to fit panel cleanly
        val neckY = h * 0.345f
        val shoulderL = Offset(cx - 42f * u, neckY + 14f * u)
        val shoulderR = Offset(cx + 42f * u, neckY + 14f * u)
        val torsoBottomY = h * 0.96f

        if (portrait != null) {
            // Align the portrait's shoulder line with the animated arm anchors.
            val height = (244f * u).roundToInt().coerceAtLeast(1)
            val width = (height * portrait.width.toFloat() / portrait.height).roundToInt().coerceAtLeast(1)
            val top = (shoulderL.y - height * 0.59f).roundToInt()
            drawRect(Color(0xFF082532))
            drawImage(portrait, dstOffset = IntOffset((cx - width / 2f).roundToInt(), top), dstSize = IntSize(width, height))
        } else {
            // Torso & blazer coat
            val torsoPath = Path().apply {
                moveTo(shoulderL.x - 10f * u, shoulderL.y + 4f * u)
                quadraticTo(cx, neckY - 2f * u, shoulderR.x + 10f * u, shoulderR.y + 4f * u)
                lineTo(cx + 48f * u, torsoBottomY)
                lineTo(cx - 48f * u, torsoBottomY)
                close()
            }
            drawPath(torsoPath, color = BlazerMain)
            drawPath(torsoPath, color = BlazerOutline, style = Stroke(width = 1.6f * u))

            // Crisp shirt V-neck & tie/pin accent
            val shirtPath = Path().apply {
                moveTo(cx - 17f * u, neckY + 2f * u)
                lineTo(cx, neckY + 46f * u)
                lineTo(cx + 17f * u, neckY + 2f * u)
                close()
            }
            drawPath(shirtPath, color = ShirtCollar)

            val lapelL = Path().apply {
                moveTo(cx - 17f * u, neckY + 2f * u)
                lineTo(cx - 29f * u, neckY + 28f * u)
                lineTo(cx, neckY + 50f * u)
                close()
            }
            val lapelR = Path().apply {
                moveTo(cx + 17f * u, neckY + 2f * u)
                lineTo(cx + 29f * u, neckY + 28f * u)
                lineTo(cx, neckY + 50f * u)
                close()
            }
            drawPath(lapelL, color = BlazerLapel)
            drawPath(lapelR, color = BlazerLapel)

            // Subtle SignVision mint lapel pin on jacket
            drawCircle(
                color = accentMint,
                radius = 2.8f * u,
                center = Offset(cx - 19f * u, neckY + 34f * u)
            )

            // Neck
            val headCy = h * (0.21f + joints.headNodFrac)
            val neckTopY = headCy + 20f * u
            val neckRect = Path().apply {
                moveTo(cx - 11f * u, neckTopY)
                lineTo(cx + 11f * u, neckTopY)
                lineTo(cx + 13f * u, neckY + 12f * u)
                lineTo(cx, neckY + 18f * u)
                lineTo(cx - 13f * u, neckY + 12f * u)
                close()
            }
            drawPath(neckRect, color = SkinBase)
            drawPath(neckRect, color = SkinShadow, style = Stroke(width = 1.2f * u))

            // Head & stylized face
            withTransform({
                rotate(degrees = joints.headTiltDeg, pivot = Offset(cx, headCy))
            }) {
                // Ears
                drawOval(SkinShadow, Offset(cx - 26f * u, headCy - 4f * u), Size(7f * u, 13f * u))
                drawOval(SkinShadow, Offset(cx + 19f * u, headCy - 4f * u), Size(7f * u, 13f * u))

                // Back hair
                drawOval(HairDark, Offset(cx - 25f * u, headCy - 31f * u), Size(50f * u, 42f * u))

                // Face oval
                drawOval(SkinBase, Offset(cx - 22f * u, headCy - 24f * u), Size(44f * u, 50f * u))
                drawOval(SkinShadow, Offset(cx - 22f * u, headCy - 24f * u), Size(44f * u, 50f * u), style = Stroke(width = 1.3f * u))

                // Hair fringe / crown
                val hairTop = Path().apply {
                    moveTo(cx - 23f * u, headCy - 8f * u)
                    cubicTo(cx - 24f * u, headCy - 30f * u, cx - 10f * u, headCy - 35f * u, cx, headCy - 34f * u)
                    cubicTo(cx + 12f * u, headCy - 35f * u, cx + 24f * u, headCy - 28f * u, cx + 23f * u, headCy - 8f * u)
                    cubicTo(cx + 15f * u, headCy - 20f * u, cx + 2f * u, headCy - 20f * u, cx - 8f * u, headCy - 17f * u)
                    cubicTo(cx - 16f * u, headCy - 15f * u, cx - 20f * u, headCy - 12f * u, cx - 23f * u, headCy - 8f * u)
                    close()
                }
                drawPath(hairTop, color = HairDark)

                // Eyebrows
                val browStroke = Stroke(width = 2.0f * u, cap = StrokeCap.Round)
                drawLine(HairDark, Offset(cx - 14f * u, headCy - 8f * u), Offset(cx - 5f * u, headCy - 9f * u), strokeWidth = browStroke.width, cap = StrokeCap.Round)
                drawLine(HairDark, Offset(cx + 5f * u, headCy - 9f * u), Offset(cx + 14f * u, headCy - 8f * u), strokeWidth = browStroke.width, cap = StrokeCap.Round)

                // Eyes with subtle blink
                val eyeH = (5.2f * pose.eyeOpen).coerceAtLeast(1.2f) * u
                val eyeY = headCy - 2f * u - eyeH * 0.5f
                listOf(cx - 9.5f * u, cx + 9.5f * u).forEach { ex ->
                    drawOval(EyeSclera, Offset(ex - 4.4f * u, eyeY), Size(8.8f * u, eyeH))
                    if (pose.eyeOpen > 0.4f) {
                        drawCircle(EyeIris, radius = 2.3f * u, center = Offset(ex, headCy - 2f * u))
                        drawCircle(Color.White, radius = 0.8f * u, center = Offset(ex - 0.7f * u, headCy - 2.8f * u))
                    }
                }

                // Nose contour
                drawLine(
                    color = SkinShadow,
                    start = Offset(cx, headCy - 1f * u),
                    end = Offset(cx - 1.5f * u, headCy + 7f * u),
                    strokeWidth = 1.4f * u,
                    cap = StrokeCap.Round
                )

                // Warm smile
                val mouth = Path().apply {
                    moveTo(cx - 6.5f * u, headCy + 13.5f * u)
                    quadraticTo(cx, headCy + 17.5f * u, cx + 6.5f * u, headCy + 13.5f * u)
                }
                drawPath(mouth, color = LipTone, style = Stroke(width = 2.0f * u, cap = StrokeCap.Round))
            }

        }

        // IK upper-limb segment lengths
        val upperLen = 52f * u
        val foreLen = 48f * u

        val targetL = clampReach(shoulderL, Offset(w * joints.leftWristX, h * joints.leftWristY), upperLen, foreLen)
        val targetR = clampReach(shoulderR, Offset(w * joints.rightWristX, h * joints.rightWristY), upperLen, foreLen)

        val elbowL = solveArmElbow(shoulderL, targetL, upperLen, foreLen, isLeft = true)
        val elbowR = solveArmElbow(shoulderR, targetR, upperLen, foreLen, isLeft = false)

        // Draw Left arm + Left 5-finger articulated hand
        drawHumanArmAndHand(
            shoulder = shoulderL,
            elbow = elbowL,
            wrist = targetL,
            handPose = joints.leftHand,
            wristAngleDeg = joints.leftHand.wristAngleDeg,
            mirrorSign = -1f,
            u = u,
            portraitStyle = portrait != null,
            highlightAccent = if (portrait == null && isActive && joints.usesLeftHandActively) accentMint else null
        )

        // Draw Right arm + Right 5-finger articulated hand
        drawHumanArmAndHand(
            shoulder = shoulderR,
            elbow = elbowR,
            wrist = targetR,
            handPose = joints.rightHand,
            wristAngleDeg = joints.rightHand.wristAngleDeg,
            mirrorSign = 1f,
            u = u,
            portraitStyle = portrait != null,
            highlightAccent = if (portrait == null && isActive) accentMint else null
        )
    }
}

@Composable
private fun rememberAnimatedHandPose(
    target: ArticulatedHandPose,
    spec: androidx.compose.animation.core.AnimationSpec<Float>
): ArticulatedHandPose {
    val t = rememberAnimatedFinger(target.thumb, spec, "thumb")
    val i = rememberAnimatedFinger(target.index, spec, "index")
    val m = rememberAnimatedFinger(target.middle, spec, "middle")
    val r = rememberAnimatedFinger(target.ring, spec, "ring")
    val p = rememberAnimatedFinger(target.pinky, spec, "pinky")
    return ArticulatedHandPose(t, i, m, r, p, target.wristAngleDeg, target.isBackFacing)
}

@Composable
private fun rememberAnimatedFinger(
    target: FingerPose,
    spec: androidx.compose.animation.core.AnimationSpec<Float>,
    tag: String
): FingerPose {
    val s by animateFloatAsState(target.spread, spec, label = "${tag}_s")
    val m by animateFloatAsState(target.mcp, spec, label = "${tag}_m")
    val p by animateFloatAsState(target.pip, spec, label = "${tag}_p")
    val d by animateFloatAsState(target.dip, spec, label = "${tag}_d")
    return FingerPose(s, m, p, d)
}

private fun clampReach(shoulder: Offset, wrist: Offset, l1: Float, l2: Float): Offset {
    val dx = wrist.x - shoulder.x
    val dy = wrist.y - shoulder.y
    val dist = sqrt(dx * dx + dy * dy).coerceAtLeast(0.01f)
    val maxReach = l1 + l2 - 2f
    return if (dist > maxReach) {
        val k = maxReach / dist
        Offset(shoulder.x + dx * k, shoulder.y + dy * k)
    } else {
        wrist
    }
}

private fun solveArmElbow(
    shoulder: Offset,
    wrist: Offset,
    l1: Float,
    l2: Float,
    isLeft: Boolean
): Offset {
    val dx = wrist.x - shoulder.x
    val dy = wrist.y - shoulder.y
    val d = sqrt(dx * dx + dy * dy).coerceIn(kotlin.math.abs(l1 - l2) + 1f, l1 + l2 - 0.5f)
    val ux = dx / d
    val uy = dy / d
    val a = (l1 * l1 - l2 * l2 + d * d) / (2f * d)
    val h = sqrt((l1 * l1 - a * a).coerceAtLeast(0f))
    val vx = if (isLeft) -uy else uy
    val vy = if (isLeft) ux else -ux
    return Offset(shoulder.x + ux * a + vx * h, shoulder.y + uy * a + vy * h)
}

private fun DrawScope.drawSleeveSegment(p1: Offset, p2: Offset, w1: Float, w2: Float, fill: Brush) {
    val dx = p2.x - p1.x
    val dy = p2.y - p1.y
    val len = sqrt(dx * dx + dy * dy)
    if (len < 0.5f) return
    val angle = (atan2(dy, dx) * 180f / PI).toFloat()

    withTransform({
        translate(p1.x, p1.y)
        rotate(degrees = angle, pivot = Offset.Zero)
    }) {
        val sleeve = Path().apply {
            moveTo(0f, -w1 * 0.5f)
            lineTo(len, -w2 * 0.5f)
            lineTo(len, w2 * 0.5f)
            lineTo(0f, w1 * 0.5f)
            close()
        }
        drawPath(sleeve, brush = fill)
        drawPath(sleeve, color = BlazerOutline, style = Stroke(width = 1.4f))
    }
}

private fun DrawScope.drawHumanArmAndHand(
    shoulder: Offset,
    elbow: Offset,
    wrist: Offset,
    handPose: ArticulatedHandPose,
    wristAngleDeg: Float,
    mirrorSign: Float,
    u: Float,
    portraitStyle: Boolean,
    highlightAccent: Color?
) {
    // Upper arm + forearm sleeves
    val sleeveColor = if (portraitStyle) Color(0xFF103844) else BlazerMain
    val sleeveFill = Brush.verticalGradient(
        listOf(sleeveColor, if (portraitStyle) Color(0xFF071F29) else sleeveColor),
        startY = -9f * u,
        endY = 9f * u
    )
    drawSleeveSegment(shoulder, elbow, 18f * u, 14f * u, sleeveFill)
    drawSleeveSegment(elbow, wrist, 14f * u, 11f * u, sleeveFill)

    // Elbow cap
    drawCircle(sleeveColor, radius = 7.2f * u, center = elbow)
    drawCircle(BlazerOutline, radius = 7.2f * u, center = elbow, style = Stroke(width = 1.2f * u))

    // White shirt cuff angled with forearm
    val foreAngleDeg = (atan2(wrist.y - elbow.y, wrist.x - elbow.x) * 180f / PI).toFloat()
    withTransform({
        translate(wrist.x, wrist.y)
        rotate(degrees = foreAngleDeg, pivot = Offset.Zero)
    }) {
        drawRoundRect(
            color = if (portraitStyle) sleeveColor else ShirtCollar,
            topLeft = Offset(-5f * u, -6.2f * u),
            size = Size(8f * u, 12.4f * u),
            cornerRadius = CornerRadius(2f * u, 2f * u)
        )
    }

    // Articulated Hand (palm + 5 individual jointed fingers)
    withTransform({
        translate(wrist.x, wrist.y)
        rotate(degrees = wristAngleDeg, pivot = Offset.Zero)
        scale(scaleX = mirrorSign * 0.92f, scaleY = 0.92f, pivot = Offset.Zero)
    }) {
        if (highlightAccent != null) {
            drawCircle(
                color = highlightAccent.copy(alpha = 0.16f),
                radius = 23f * u,
                center = Offset(-1f * u, -16f * u)
            )
        }

        val palm = Path().apply {
            moveTo(-7.5f * u, 0f)
            quadraticTo(-11.5f * u, -7.5f * u, -9.8f * u, -17.5f * u)
            lineTo(8.5f * u, -17.0f * u)
            quadraticTo(10.0f * u, -8.0f * u, 7.2f * u, 0f)
            close()
        }
        if (portraitStyle) {
            drawPath(
                palm,
                brush = Brush.linearGradient(
                    listOf(SkinLight, SkinBase, SkinShadow),
                    start = Offset(-11f * u, -17f * u),
                    end = Offset(11f * u, 0f)
                )
            )
        } else {
            drawPath(palm, color = SkinBase)
        }
        drawPath(palm, color = SkinShadow, style = Stroke(width = 1.1f * u))

        // Anatomical palm crease line
        drawLine(
            color = SkinShadow.copy(alpha = 0.45f),
            start = Offset(-6.5f * u, -12.5f * u),
            end = Offset(6.5f * u, -9.5f * u),
            strokeWidth = 1.0f * u,
            cap = StrokeCap.Round
        )

        // Pinky -> Ring -> Middle -> Index -> Thumb
        drawArticulatedFinger(Offset(7.2f * u, -16.8f * u), 0.14f, handPose.pinky, 7.6f * u, 5.8f * u, 4.4f * u, u, false)
        drawArticulatedFinger(Offset(2.8f * u, -18.2f * u), 0.04f, handPose.ring, 9.4f * u, 6.8f * u, 5.2f * u, u, false)
        drawArticulatedFinger(Offset(-1.6f * u, -18.8f * u), -0.02f, handPose.middle, 10.2f * u, 7.4f * u, 5.6f * u, u, false)
        drawArticulatedFinger(Offset(-6.2f * u, -17.8f * u), -0.08f, handPose.index, 9.2f * u, 6.8f * u, 5.0f * u, u, false)
        drawArticulatedFinger(Offset(-9.2f * u, -5.8f * u), -0.62f, handPose.thumb, 8.6f * u, 6.6f * u, 0f, u, true)
    }
}

private fun DrawScope.drawArticulatedFinger(
    knuckle: Offset,
    baseSpread: Float,
    finger: FingerPose,
    l1: Float,
    l2: Float,
    l3: Float,
    u: Float,
    isThumb: Boolean
) {
    val dir = (-PI.toFloat() / 2f) + baseSpread + finger.spread
    val a1 = dir + finger.mcp
    val a2 = a1 + finger.pip
    val a3 = a2 + finger.dip

    val j1 = Offset(knuckle.x + cos(a1) * l1, knuckle.y + sin(a1) * l1)
    val j2 = Offset(j1.x + cos(a2) * l2, j1.y + sin(a2) * l2)
    val j3 = if (l3 > 0f) Offset(j2.x + cos(a3) * l3, j2.y + sin(a3) * l3) else j2

    val w1 = (if (isThumb) 5.2f else 4.2f) * u
    val w2 = (if (isThumb) 4.4f else 3.6f) * u
    val w3 = (if (isThumb) 3.8f else 3.0f) * u

    // Outline depth
    drawLine(SkinShadow, knuckle, j1, strokeWidth = w1 + 1.2f * u, cap = StrokeCap.Round)
    drawLine(SkinShadow, j1, j2, strokeWidth = w2 + 1.2f * u, cap = StrokeCap.Round)
    if (l3 > 0f) {
        drawLine(SkinShadow, j2, j3, strokeWidth = w3 + 1.1f * u, cap = StrokeCap.Round)
    }

    // Phalanx skin fill
    drawLine(SkinLight, knuckle, j1, strokeWidth = w1, cap = StrokeCap.Round)
    drawLine(SkinBase, j1, j2, strokeWidth = w2, cap = StrokeCap.Round)
    if (l3 > 0f) {
        drawLine(SkinLight, j2, j3, strokeWidth = w3, cap = StrokeCap.Round)
    }
}
