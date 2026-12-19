package com.example.signvisionai.ui.welcome

import android.net.Uri
import android.provider.Settings
import android.widget.VideoView
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import com.example.signvisionai.R
import com.example.signvisionai.theme.BgInk
import com.example.signvisionai.theme.MintPrimary
import com.example.signvisionai.theme.TextPrimary
import com.example.signvisionai.theme.TextSecondary
import com.example.signvisionai.ui.components.SignVisionMark
import com.example.signvisionai.ui.language.LocalAppStrings
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

@Composable
fun AnimatedOpeningScreen(onFinished: () -> Unit, modifier: Modifier = Modifier) {
    val context = LocalContext.current
    val ui = LocalAppStrings.current
    val finish by rememberUpdatedState(onFinished)
    val reducedMotion = remember(context) {
        Settings.Global.getFloat(context.contentResolver, Settings.Global.ANIMATOR_DURATION_SCALE, 1f) == 0f
    }
    val reveal = remember { Animatable(if (reducedMotion) 1f else 0f) }
    var done by remember { mutableStateOf(false) }
    var videoUnavailable by remember { mutableStateOf(false) }

    fun finishOnce() {
        if (done) return
        done = true
        finish()
    }

    LaunchedEffect(reducedMotion) {
        if (!reducedMotion) launch { reveal.animateTo(1f, tween(720)) }
        delay(if (reducedMotion) 330L else 2_650L)
        finishOnce()
    }

    Box(modifier.fillMaxSize().background(BgInk), contentAlignment = Alignment.Center) {
        if (!reducedMotion && !videoUnavailable) {
            AndroidView(
                modifier = Modifier.fillMaxSize(),
                factory = { videoContext ->
                    VideoView(videoContext).apply {
                        setOnPreparedListener { player ->
                            player.setVolume(0f, 0f)
                            if (!done) start()
                        }
                        setOnCompletionListener { finishOnce() }
                        setOnErrorListener { _, _, _ ->
                            videoUnavailable = true
                            true
                        }
                        setVideoURI(Uri.parse("android.resource://${videoContext.packageName}/${R.raw.signvision_intro}"))
                    }
                },
                onRelease = { it.stopPlayback() }
            )
        }

        Column(
            modifier = Modifier.windowInsetsPadding(WindowInsets.safeDrawing).padding(horizontal = 20.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            SignVisionMark(
                modifier = Modifier.size(218.dp),
                handProgress = (reveal.value * 1.5f).coerceAtMost(1f),
                bracketProgress = (reveal.value * 2f).coerceAtMost(1f),
                bracketAlpha = 1f
            )
            Row(Modifier.alpha(reveal.value)) {
                Text("SignVision", color = TextPrimary, fontSize = 34.sp, fontWeight = FontWeight.Bold)
                Text(" AI", color = MintPrimary, fontSize = 34.sp, fontWeight = FontWeight.Bold)
            }
            Spacer(Modifier.height(10.dp))
            Text(
                ui.text("ISL & ASL Real-Time Sign Recognition"),
                color = TextSecondary,
                fontSize = 15.sp,
                fontWeight = FontWeight.Medium,
                textAlign = TextAlign.Center,
                modifier = Modifier.alpha(reveal.value)
            )
        }
    }
}
