package com.example.signvisionai.ui.welcome

import android.net.Uri
import android.widget.VideoView
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.viewinterop.AndroidView
import androidx.compose.ui.unit.dp
import com.example.signvisionai.R
import com.example.signvisionai.theme.BgInk
import com.example.signvisionai.theme.MintPrimary
import kotlinx.coroutines.delay

@Composable
fun AnimatedOpeningScreen(onFinished: () -> Unit, modifier: Modifier = Modifier) {
    val finish by rememberUpdatedState(onFinished)
    var completed by remember { mutableStateOf(false) }
    fun complete() {
        if (completed) return
        completed = true
        finish()
    }
    LaunchedEffect(Unit) {
        delay(4_000L)
        complete()
    }

    Box(modifier.fillMaxSize().background(BgInk)) {
        AndroidView(
            modifier = Modifier.fillMaxSize(),
            factory = { context ->
                VideoView(context).apply {
                    setOnPreparedListener { player ->
                        player.setVolume(0f, 0f)
                        if (!completed) start()
                    }
                    setOnCompletionListener { complete() }
                    setOnErrorListener { _, _, _ ->
                        complete()
                        true
                    }
                    setVideoURI(Uri.parse("android.resource://${context.packageName}/${R.raw.signvision_intro}"))
                }
            },
            onRelease = { it.stopPlayback() }
        )
        TextButton(
            onClick = { complete() },
            modifier = Modifier.align(Alignment.BottomEnd).windowInsetsPadding(WindowInsets.safeDrawing).padding(16.dp)
        ) {
            Text("Skip intro", color = MintPrimary)
        }
    }
}
