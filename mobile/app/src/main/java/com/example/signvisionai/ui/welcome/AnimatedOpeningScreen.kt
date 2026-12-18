package com.example.signvisionai.ui.welcome

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.signvisionai.theme.BgInk
import com.example.signvisionai.theme.MintPrimary
import com.example.signvisionai.theme.MintTint
import com.example.signvisionai.theme.TextPrimary
import com.example.signvisionai.ui.components.SignVisionMark

@Composable
fun AnimatedOpeningScreen(onFinished: () -> Unit, modifier: Modifier = Modifier) {
    val progress = remember { Animatable(0f) }
    val finish by rememberUpdatedState(onFinished)
    LaunchedEffect(Unit) {
        progress.animateTo(1f, tween(1080, easing = LinearEasing))
        finish()
    }

    Box(
        modifier.fillMaxSize().background(Brush.radialGradient(listOf(MintTint, BgInk), radius = 700f)),
        contentAlignment = Alignment.Center
    ) {
        Column(horizontalAlignment = Alignment.CenterHorizontally) {
            Box(Modifier.size(184.dp), contentAlignment = Alignment.Center) {
                Canvas(Modifier.matchParentSize()) {
                    val ringWidth = 2.dp.toPx()
                    drawCircle(MintPrimary.copy(alpha = 0.15f), size.minDimension / 2 - ringWidth, style = Stroke(ringWidth))
                    val inset = 10.dp.toPx()
                    drawArc(
                        brush = Brush.sweepGradient(listOf(MintPrimary.copy(alpha = 0.10f), MintPrimary, Color.Transparent)),
                        startAngle = -95f,
                        sweepAngle = 310f * progress.value,
                        useCenter = false,
                        topLeft = Offset(inset, inset),
                        size = Size(size.width - 2 * inset, size.height - 2 * inset),
                        style = Stroke(ringWidth, cap = StrokeCap.Round)
                    )
                }
                SignVisionMark(
                    modifier = Modifier.size(178.dp).graphicsLayer {
                        scaleX = 0.84f + 0.16f * progress.value
                        scaleY = scaleX
                    },
                    bracketProgress = (progress.value * 2f).coerceAtMost(1f),
                    handProgress = (progress.value * 1.7f).coerceAtMost(1f)
                )
            }
            Spacer(Modifier.height(24.dp))
            Row(Modifier.graphicsLayer {
                alpha = ((progress.value - 0.15f) * 2.5f).coerceIn(0f, 1f)
                translationY = (1f - alpha) * 14.dp.toPx()
            }) {
                Text("SignVision", color = TextPrimary, fontSize = 34.sp, fontWeight = FontWeight.Bold)
                Text(" AI", color = MintPrimary, fontSize = 34.sp, fontWeight = FontWeight.Bold)
            }
        }
    }
}
