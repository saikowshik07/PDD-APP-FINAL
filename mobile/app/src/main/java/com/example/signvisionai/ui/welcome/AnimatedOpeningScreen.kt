package com.example.signvisionai.ui.welcome

import android.graphics.Matrix
import android.graphics.SurfaceTexture
import android.media.MediaPlayer
import android.net.Uri
import android.provider.Settings
import android.view.Surface
import android.view.TextureView
import android.view.ViewGroup
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import com.example.signvisionai.R
import com.example.signvisionai.theme.BgInk
import com.example.signvisionai.theme.MintPrimary
import com.example.signvisionai.theme.TextMuted
import com.example.signvisionai.theme.TextPrimary
import com.example.signvisionai.ui.components.SignVisionMark
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/**
 * Animates the matching SignVision logo on cold launch and plays the offline bundled
 * silent intro video (`res/raw/signvision_intro.mp4`). Uses deep-navy #0B1020 across
 * splash, Compose reveal, and TextureView cover so there is no white flash or black gap.
 * Falls back cleanly to a static branded frame when reduced motion is enabled or decode fails.
 */
@Composable
fun AnimatedOpeningScreen(
    onFinished: () -> Unit,
    modifier: Modifier = Modifier
) {
    val context = LocalContext.current
    val latestOnFinished by rememberUpdatedState(onFinished)

    val animationsDisabled = remember(context) {
        Settings.Global.getFloat(
            context.contentResolver,
            Settings.Global.ANIMATOR_DURATION_SCALE,
            1f
        ) == 0f
    }

    var videoFailed by remember { mutableStateOf(animationsDisabled) }
    var firstFrameRendered by remember { mutableStateOf(false) }
    var finished by remember { mutableStateOf(false) }

    val fallbackCornerProgress = remember { Animatable(if (animationsDisabled) 1f else 0f) }
    val fallbackHandProgress = remember { Animatable(if (animationsDisabled) 1f else 0f) }
    val fallbackWordAlpha = remember { Animatable(if (animationsDisabled) 1f else 0f) }

    fun completeIntro() {
        if (!finished) {
            finished = true
            latestOnFinished()
        }
    }

    // Immediate logo reveal while TextureView/MediaPlayer prepares, plus bounded completion guard
    LaunchedEffect(animationsDisabled) {
        if (animationsDisabled) {
            delay(360L)
            completeIntro()
            return@LaunchedEffect
        }

        val animJob = launch {
            fallbackCornerProgress.animateTo(1f, tween(340, easing = FastOutSlowInEasing))
            fallbackHandProgress.animateTo(1f, tween(420, easing = FastOutSlowInEasing))
            fallbackWordAlpha.animateTo(1f, tween(320, easing = FastOutSlowInEasing))
        }

        // Wait briefly for video playback to start; if codec stalls or errors, complete cleanly after Compose reveal
        delay(1250L)
        if (!firstFrameRendered || videoFailed) {
            animJob.join()
            delay(250L)
            completeIntro()
        } else {
            // Hard ceiling after video playback begins
            delay(1850L)
            completeIntro()
        }
    }

    var activePlayer by remember { mutableStateOf<MediaPlayer?>(null) }
    var activeSurface by remember { mutableStateOf<Surface?>(null) }

    DisposableEffect(Unit) {
        onDispose {
            runCatching { activePlayer?.stop() }
            runCatching { activePlayer?.release() }
            activePlayer = null
            runCatching { activeSurface?.release() }
            activeSurface = null
        }
    }

    Box(
        modifier = modifier
            .fillMaxSize()
            .background(BgInk),
        contentAlignment = Alignment.Center
    ) {
        // Branded Compose layer underneath (visible immediately at 0ms & acts as reduced-motion / fallback frame)
        if (!firstFrameRendered || videoFailed || animationsDisabled) {
            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.Center,
                modifier = Modifier
                    .fillMaxSize()
                    .windowInsetsPadding(WindowInsets.safeDrawing)
            ) {
                SignVisionMark(
                    modifier = Modifier.size(144.dp),
                    handProgress = fallbackHandProgress.value,
                    bracketProgress = fallbackCornerProgress.value
                )
                Spacer(modifier = Modifier.height(14.dp))
                Row(modifier = Modifier.alpha(fallbackWordAlpha.value)) {
                    Text(
                        text = "SignVision ",
                        color = TextPrimary,
                        fontSize = 26.sp,
                        fontWeight = FontWeight.Bold
                    )
                    Text(
                        text = "AI",
                        color = MintPrimary,
                        fontSize = 26.sp,
                        fontWeight = FontWeight.Bold
                    )
                }
                Spacer(modifier = Modifier.height(6.dp))
                Text(
                    text = "ISL & ASL Real-Time Sign Recognition",
                    color = TextMuted,
                    fontSize = 12.sp,
                    modifier = Modifier.alpha(fallbackWordAlpha.value)
                )
            }
        }

        if (!animationsDisabled && !videoFailed) {
            AndroidView(
                factory = { ctx ->
                    TextureView(ctx).apply {
                        isOpaque = false
                        layoutParams = ViewGroup.LayoutParams(
                            ViewGroup.LayoutParams.MATCH_PARENT,
                            ViewGroup.LayoutParams.MATCH_PARENT
                        )
                        surfaceTextureListener = object : TextureView.SurfaceTextureListener {
                            override fun onSurfaceTextureAvailable(
                                surfaceTexture: SurfaceTexture,
                                viewWidth: Int,
                                viewHeight: Int
                            ) {
                                runCatching {
                                    val surface = Surface(surfaceTexture)
                                    activeSurface = surface
                                    val player = MediaPlayer().apply {
                                        val uri = Uri.parse("android.resource://${ctx.packageName}/${R.raw.signvision_intro}")
                                        setDataSource(ctx, uri)
                                        setSurface(surface)
                                        setVolume(0f, 0f)
                                        isLooping = false
                                        setOnPreparedListener { mp ->
                                            if (viewWidth > 0 && viewHeight > 0 && mp.videoWidth > 0 && mp.videoHeight > 0) {
                                                val sx = viewWidth.toFloat() / mp.videoWidth.toFloat()
                                                val sy = viewHeight.toFloat() / mp.videoHeight.toFloat()
                                                val scale = maxOf(sx, sy)
                                                val matrix = Matrix().apply {
                                                    setScale(
                                                        (scale * mp.videoWidth) / viewWidth,
                                                        (scale * mp.videoHeight) / viewHeight,
                                                        viewWidth / 2f,
                                                        viewHeight / 2f
                                                    )
                                                }
                                                setTransform(matrix)
                                            }
                                            mp.start()
                                        }
                                        setOnInfoListener { _, what, _ ->
                                            if (what == MediaPlayer.MEDIA_INFO_VIDEO_RENDERING_START) {
                                                firstFrameRendered = true
                                            }
                                            false
                                        }
                                        setOnCompletionListener {
                                            completeIntro()
                                        }
                                        setOnErrorListener { _, _, _ ->
                                            videoFailed = true
                                            true
                                        }
                                        prepareAsync()
                                    }
                                    activePlayer = player
                                }.onFailure {
                                    videoFailed = true
                                }
                            }

                            override fun onSurfaceTextureSizeChanged(st: SurfaceTexture, w: Int, h: Int) {}
                            override fun onSurfaceTextureDestroyed(st: SurfaceTexture): Boolean {
                                runCatching { activePlayer?.stop() }
                                runCatching { activePlayer?.release() }
                                activePlayer = null
                                runCatching { activeSurface?.release() }
                                activeSurface = null
                                return true
                            }
                            override fun onSurfaceTextureUpdated(st: SurfaceTexture) {
                                if (!firstFrameRendered) {
                                    firstFrameRendered = true
                                }
                            }
                        }
                    }
                },
                modifier = Modifier
                    .fillMaxSize()
                    .alpha(if (firstFrameRendered) 1f else 0f)
            )
        }
    }
}
