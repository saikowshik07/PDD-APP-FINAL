package com.example.signvisionai.ui.auth

import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawWithCache
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.scale
import androidx.compose.ui.graphics.drawscope.translate
import androidx.compose.ui.unit.dp
import com.example.signvisionai.theme.BgInk
import com.example.signvisionai.theme.MintPrimary
import com.example.signvisionai.theme.MintTint

// A stylized landmark diagram. Each finger is a chain of tracked joints.
private val fingers = listOf(
    listOf(Offset(-10f, 15f), Offset(-21f, 6f), Offset(-28f, -3f)),
    listOf(Offset(-13f, 2f), Offset(-19f, -11f), Offset(-22f, -25f)),
    listOf(Offset(-4f, -1f), Offset(-7f, -16f), Offset(-8f, -33f)),
    listOf(Offset(5f, 0f), Offset(6f, -15f), Offset(7f, -29f)),
    listOf(Offset(13f, 5f), Offset(18f, -5f), Offset(21f, -16f))
)

internal fun Modifier.signTrackingBackground(showArtwork: Boolean): Modifier = drawWithCache {
    val base = Brush.verticalGradient(listOf(BgInk, MintTint, BgInk))
    if (!showArtwork || size.minDimension <= 0f) {
        onDrawBehind { drawRect(base) }
    } else {
        val mint = MintPrimary
        val blue = Color(0xFF6DAAFF)
        val top = Offset(size.width * .50f, size.height * .095f)
        val bottom = Offset(size.width * .50f, size.height * .893f)
        val unit = minOf(size.width / 360f, size.height / 690f)
        val halo = Brush.radialGradient(listOf(mint.copy(alpha = .16f), Color.Transparent), top, 118f * unit)
        val lowerHalo = Brush.radialGradient(listOf(blue.copy(alpha = .12f), Color.Transparent), bottom, 150f * unit)
        val signal = Brush.horizontalGradient(
            listOf(Color.Transparent, blue.copy(alpha = .36f), mint.copy(alpha = .62f), Color.Transparent),
            -170f,
            170f
        )
        val trails = List(4) { index ->
            val shift = 6f * index
            Path().apply {
                moveTo(-170f, 5f + shift)
                cubicTo(-109f, -37f + shift, -60f, -23f + shift, -12f, 2f + shift)
                cubicTo(47f, 35f + shift, 109f, 26f + shift, 170f, -13f + shift)
            }
        }
        val wrist = Offset(3f, 26f)
        val stroke = 1.dp.toPx() / unit

        onDrawBehind {
            drawRect(base)
            drawRect(halo)
            drawRect(lowerHalo)
            translate(top.x, top.y) {
                scale(unit, unit, pivot = Offset.Zero) {
                    drawOval(mint.copy(alpha = .22f), Offset(-71f, -30f), Size(142f, 60f), style = Stroke(stroke))
                    drawOval(blue.copy(alpha = .16f), Offset(-96f, -21f), Size(192f, 42f), style = Stroke(stroke))
                    fingers.forEach { finger ->
                        drawLine(mint.copy(alpha = .40f), wrist, finger.first(), stroke, StrokeCap.Round)
                        finger.zipWithNext().forEach { (start, end) ->
                            drawLine(mint.copy(alpha = .66f), start, end, stroke, StrokeCap.Round)
                        }
                        finger.forEach { joint -> drawCircle(mint.copy(alpha = .80f), 1.7f, joint) }
                    }
                    drawCircle(mint, 2.2f, wrist)
                    drawCircle(mint.copy(alpha = .82f), 2.2f, Offset(-69f, 6f))
                    drawCircle(blue.copy(alpha = .86f), 2.3f, Offset(93f, -6f))
                }
            }
            translate(bottom.x, bottom.y) {
                scale(unit, unit, pivot = Offset.Zero) {
                    trails.forEach { drawPath(it, signal, style = Stroke(stroke)) }
                    drawCircle(mint.copy(alpha = .8f), 2.6f, Offset(34f, 20f))
                    drawCircle(blue.copy(alpha = .81f), 2.1f, Offset(-91f, -15f))
                }
            }
        }
    }
}
