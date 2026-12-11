package com.example.signvisionai.ui.dashboard

import android.content.Context
import android.graphics.BitmapFactory
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.signvisionai.ml.TextToSignCatalog

@Composable
fun AvatarStageCard(
    context: Context,
    activeLanguage: TextToSignCatalog.SignLanguage,
    currentStep: TextToSignCatalog.SignStep?,
    stepIndex: Int,
    totalSteps: Int,
    isPlaying: Boolean,
    cardBg: Color,
    accentBlue: Color,
    accentPurple: Color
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

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(16.dp))
            .background(cardBg)
            .border(1.5.dp, if (isPlaying) accentBlue else Color(0xFF334155), RoundedCornerShape(16.dp))
            .padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Surface(
                color = accentBlue.copy(alpha = 0.16f),
                shape = RoundedCornerShape(8.dp)
            ) {
                Text(
                    text = if (currentStep != null) {
                        "${activeLanguage.code} • ${if (currentStep.isVerifiedMotion) "Verified Sign" else "Sign reference"}"
                    } else {
                        "${activeLanguage.code} • Ready"
                    },
                    color = accentBlue,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Bold,
                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                )
            }

            if (currentStep != null && totalSteps > 0) {
                Text(
                    text = "Step ${stepIndex + 1}/$totalSteps",
                    color = Color(0xFFCBD5E1),
                    fontSize = 12.sp,
                    fontWeight = FontWeight.SemiBold
                )
            }
        }

        Row(
            modifier = Modifier
                .fillMaxWidth()
                .height(210.dp),
            horizontalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            // Presenter figure panel
            Box(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxHeight()
                    .clip(RoundedCornerShape(12.dp))
                    .background(Color(0xFF0F172A)),
                contentAlignment = Alignment.Center
            ) {
                PresenterFigureCanvas(
                    isActive = currentStep != null,
                    accentBlue = accentBlue,
                    accentPurple = accentPurple,
                    modifier = Modifier.fillMaxSize()
                )
                Text(
                    text = if (currentStep != null) {
                        "${currentStep.language.code} Presenter"
                    } else {
                        "Presenter Idle"
                    },
                    color = Color(0xFF94A3B8),
                    fontSize = 10.sp,
                    modifier = Modifier
                        .align(Alignment.BottomCenter)
                        .padding(bottom = 8.dp)
                )
            }

            // Verified sign reference card
            Box(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxHeight()
                    .clip(RoundedCornerShape(12.dp))
                    .background(Color(0xFF0F172A))
                    .border(1.dp, Color(0xFF334155), RoundedCornerShape(12.dp)),
                contentAlignment = Alignment.Center
            ) {
                if (currentStep != null && referenceBitmap != null) {
                    Image(
                        bitmap = referenceBitmap,
                        contentDescription = currentStep.caption,
                        contentScale = ContentScale.Fit,
                        modifier = Modifier
                            .fillMaxSize()
                            .padding(6.dp)
                    )
                    Surface(
                        color = Color.Black.copy(alpha = 0.72f),
                        shape = RoundedCornerShape(6.dp),
                        modifier = Modifier
                            .align(Alignment.TopStart)
                            .padding(6.dp)
                    ) {
                        Text(
                            text = "Sign reference: ${currentStep.language.code} '${currentStep.token}'",
                            color = Color.White,
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Bold,
                            modifier = Modifier.padding(horizontal = 6.dp, vertical = 3.dp)
                        )
                    }
                } else {
                    Text(
                        text = "Enter text and tap Translate\nto view verified ${activeLanguage.code} Sign references.",
                        color = Color.Gray,
                        fontSize = 11.sp,
                        textAlign = TextAlign.Center,
                        modifier = Modifier.padding(10.dp)
                    )
                }
            }
        }

        if (currentStep != null) {
            Text(
                text = currentStep.caption,
                color = Color.White,
                fontSize = 13.sp,
                fontWeight = FontWeight.SemiBold
            )
        }
    }
}

@Composable
private fun PresenterFigureCanvas(
    isActive: Boolean,
    accentBlue: Color,
    accentPurple: Color,
    modifier: Modifier = Modifier
) {
    Canvas(modifier = modifier) {
        val cx = size.width * 0.5f
        val topY = size.height * 0.14f

        // Head
        drawCircle(
            color = accentBlue,
            radius = 18.dp.toPx(),
            center = Offset(cx, topY + 18.dp.toPx())
        )

        // Shoulders & Torso
        val neckY = topY + 42.dp.toPx()
        val shoulderWidth = 34.dp.toPx()
        val hipY = neckY + 64.dp.toPx()

        drawLine(
            color = accentBlue,
            start = Offset(cx - shoulderWidth, neckY + 10.dp.toPx()),
            end = Offset(cx + shoulderWidth, neckY + 10.dp.toPx()),
            strokeWidth = 7.dp.toPx(),
            cap = StrokeCap.Round
        )
        drawLine(
            color = accentBlue,
            start = Offset(cx, neckY),
            end = Offset(cx, hipY),
            strokeWidth = 10.dp.toPx(),
            cap = StrokeCap.Round
        )

        // Neutral signing presentation posture when showing a Sign reference; relaxed at sides when idle
        val leftShoulder = Offset(cx - shoulderWidth, neckY + 10.dp.toPx())
        val rightShoulder = Offset(cx + shoulderWidth, neckY + 10.dp.toPx())

        val leftElbow = if (isActive) Offset(cx - 46.dp.toPx(), neckY + 42.dp.toPx()) else Offset(cx - 42.dp.toPx(), neckY + 46.dp.toPx())
        val rightElbow = if (isActive) Offset(cx + 46.dp.toPx(), neckY + 34.dp.toPx()) else Offset(cx + 42.dp.toPx(), neckY + 46.dp.toPx())

        val leftHand = if (isActive) Offset(cx - 24.dp.toPx(), neckY + 28.dp.toPx()) else Offset(cx - 38.dp.toPx(), hipY)
        val rightHand = if (isActive) Offset(cx + 24.dp.toPx(), neckY + 14.dp.toPx()) else Offset(cx + 38.dp.toPx(), hipY)

        drawLine(accentPurple, leftShoulder, leftElbow, strokeWidth = 6.dp.toPx(), cap = StrokeCap.Round)
        drawLine(accentPurple, leftElbow, leftHand, strokeWidth = 5.dp.toPx(), cap = StrokeCap.Round)
        drawLine(accentPurple, rightShoulder, rightElbow, strokeWidth = 6.dp.toPx(), cap = StrokeCap.Round)
        drawLine(accentPurple, rightElbow, rightHand, strokeWidth = 5.dp.toPx(), cap = StrokeCap.Round)

        drawCircle(
            color = if (isActive) Color(0xFF10B981) else Color(0xFF64748B),
            radius = 7.dp.toPx(),
            center = rightHand
        )
        drawCircle(
            color = if (isActive) Color(0xFF38BDF8) else Color(0xFF64748B),
            radius = 6.dp.toPx(),
            center = leftHand
        )
    }
}
