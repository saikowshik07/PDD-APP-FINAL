package com.example.signvisionai.ui.components

import androidx.compose.foundation.Canvas
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import com.example.signvisionai.theme.MintMuted
import com.example.signvisionai.theme.MintPrimary

private val MintThumbDefault = Color(0xFF2DD4BF)

/**
 * Reusable SignVision AI emblem matching the launcher icon and bundled intro video:
 * two bold mint shapes forming a signing hand, framed by offset camera-focus corners.
 */
@Composable
fun SignVisionMark(
    modifier: Modifier = Modifier,
    handColor: Color = MintPrimary,
    thumbColor: Color = MintThumbDefault,
    bracketColor: Color = MintMuted,
    bracketAlpha: Float = 0.84f,
    bracketProgress: Float = 1f,
    handProgress: Float = 1f
) {
    Canvas(modifier = modifier) {
        val u = size.minDimension / 108f

        val hp = handProgress.coerceIn(0f, 1f)
        if (hp > 0.01f) {
            // Shape 1: Extended thumb + lower heel crescent
            val shape1 = Path().apply {
                moveTo(35.5f * u, 53.0f * u)
                cubicTo(34.0f * u, 50.0f * u, 36.8f * u, 46.8f * u, 40.2f * u, 48.2f * u)
                cubicTo(43.5f * u, 49.6f * u, 45.2f * u, 52.8f * u, 46.2f * u, 56.6f * u)
                cubicTo(47.4f * u, 61.5f * u, 50.5f * u, 65.4f * u, 56.2f * u, 67.2f * u)
                cubicTo(60.6f * u, 68.6f * u, 60.2f * u, 74.2f * u, 54.2f * u, 74.8f * u)
                cubicTo(45.2f * u, 75.6f * u, 39.6f * u, 69.2f * u, 38.0f * u, 61.2f * u)
                cubicTo(37.2f * u, 57.2f * u, 36.6f * u, 55.2f * u, 35.5f * u, 53.0f * u)
                close()
            }
            drawPath(path = shape1, color = thumbColor.copy(alpha = hp))

            // Shape 2: Four-finger upper palm silhouette
            val shape2 = Path().apply {
                moveTo(46.4f * u, 50.0f * u)
                cubicTo(45.8f * u, 43.0f * u, 45.4f * u, 37.6f * u, 47.6f * u, 35.8f * u)
                cubicTo(49.6f * u, 34.4f * u, 50.8f * u, 37.2f * u, 51.0f * u, 44.2f * u)
                cubicTo(51.4f * u, 36.2f * u, 52.4f * u, 32.8f * u, 54.6f * u, 32.8f * u)
                cubicTo(56.8f * u, 32.8f * u, 57.2f * u, 37.4f * u, 57.0f * u, 44.4f * u)
                cubicTo(57.6f * u, 37.6f * u, 58.8f * u, 34.6f * u, 61.0f * u, 35.0f * u)
                cubicTo(63.0f * u, 35.4f * u, 62.8f * u, 40.6f * u, 62.4f * u, 46.8f * u)
                cubicTo(63.4f * u, 41.2f * u, 65.0f * u, 39.2f * u, 66.8f * u, 40.2f * u)
                cubicTo(68.8f * u, 41.4f * u, 69.0f * u, 52.8f * u, 67.6f * u, 58.6f * u)
                cubicTo(65.6f * u, 65.2f * u, 59.2f * u, 65.8f * u, 53.2f * u, 62.6f * u)
                cubicTo(49.2f * u, 60.4f * u, 47.0f * u, 56.2f * u, 46.4f * u, 50.0f * u)
                close()
            }
            drawPath(path = shape2, color = handColor.copy(alpha = hp))
        }

        // Four offset camera-focus corners
        val cp = bracketProgress.coerceIn(0f, 1f)
        if (cp > 0.01f) {
            val stroke = Stroke(width = 2.5f * u, cap = StrokeCap.Round, join = StrokeJoin.Round)
            val corners = Path().apply {
                val tlArm = 8.5f * u * cp
                moveTo(30.5f * u + tlArm, 30.5f * u); lineTo(30.5f * u, 30.5f * u); lineTo(30.5f * u, 30.5f * u + tlArm)

                val trArm = 8.3f * u * cp
                moveTo(74.8f * u - trArm, 33.2f * u); lineTo(74.8f * u, 33.2f * u); lineTo(74.8f * u, 33.2f * u + trArm)

                val blArm = 8.3f * u * cp
                moveTo(33.2f * u + blArm, 74.8f * u); lineTo(33.2f * u, 74.8f * u); lineTo(33.2f * u, 74.8f * u - blArm)

                val brArm = 8.5f * u * cp
                moveTo(77.5f * u - brArm, 77.5f * u); lineTo(77.5f * u, 77.5f * u); lineTo(77.5f * u, 77.5f * u - brArm)
            }
            drawPath(
                path = corners,
                color = bracketColor.copy(alpha = bracketAlpha * cp),
                style = stroke
            )
        }
    }
}
