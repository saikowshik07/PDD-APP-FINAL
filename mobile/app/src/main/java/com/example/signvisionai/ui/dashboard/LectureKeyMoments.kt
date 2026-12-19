package com.example.signvisionai.ui.dashboard

import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Bundle
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.ContextCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import com.example.signvisionai.theme.*
import com.google.gson.Gson
import com.google.gson.reflect.TypeToken
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.Job

private data class LectureMoment(val timestamp: Long, val context: List<String>, val following: Int = 0)

@Composable
internal fun LectureKeyMoments(accountEmail: String?) {
    val ui = com.example.signvisionai.ui.language.LocalAppStrings.current
    val context = LocalContext.current
    val owner = LocalLifecycleOwner.current
    val scope = rememberCoroutineScope()
    val prefs = remember(context) { context.getSharedPreferences("lecture_moments_v1", Context.MODE_PRIVATE) }
    val gson = remember { Gson() }
    val key = accountEmail.orEmpty()
    var moments by remember(key) {
        mutableStateOf(runCatching {
            gson.fromJson<List<LectureMoment>>(prefs.getString(key, "[]"), object : TypeToken<List<LectureMoment>>() {}.type).orEmpty()
        }.getOrDefault(emptyList()))
    }
    var pendingMoments by remember { mutableStateOf(emptySet<Long>()) }
    var captions by remember { mutableStateOf(emptyList<String>()) }
    var partial by remember { mutableStateOf("") }
    var listening by remember { mutableStateOf(false) }
    var status by remember { mutableStateOf("") }
    var retry by remember { mutableStateOf<Job?>(null) }
    var recognizer by remember { mutableStateOf<SpeechRecognizer?>(null) }

    fun save(updated: List<LectureMoment>) {
        moments = updated.take(50)
        prefs.edit().putString(key, gson.toJson(moments)).apply()
    }

    fun stop() {
        listening = false
        retry?.cancel()
        retry = null
        recognizer?.destroy()
        recognizer = null
        pendingMoments = emptySet()
        partial = ""
    }

    fun begin() {
        if (listening) return
        if (!SpeechRecognizer.isRecognitionAvailable(context)) {
            status = "Speech recognition is unavailable on this phone."
            return
        }
        try {
            val service = SpeechRecognizer.createSpeechRecognizer(context)
            recognizer = service
            listening = true
            status = ""
            val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
                putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
            }
            fun listenAgain() {
                retry?.cancel()
                retry = scope.launch {
                    delay(550L)
                    if (recognizer === service && listening) {
                        try {
                            service.startListening(intent)
                        } catch (_: Exception) {
                            stop()
                            status = "Could not restart captions."
                        }
                    }
                }
            }
            service.setRecognitionListener(object : RecognitionListener {
                override fun onReadyForSpeech(params: Bundle?) = Unit
                override fun onBeginningOfSpeech() = Unit
                override fun onRmsChanged(rmsdB: Float) = Unit
                override fun onBufferReceived(buffer: ByteArray?) = Unit
                override fun onEndOfSpeech() = Unit
                override fun onEvent(eventType: Int, params: Bundle?) = Unit

                override fun onPartialResults(results: Bundle?) {
                    if (listening && recognizer === service) partial =
                        results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull().orEmpty()
                }

                override fun onResults(results: Bundle?) {
                    if (!listening || recognizer !== service) return
                    val line = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                        ?.firstOrNull()?.trim().orEmpty()
                    partial = ""
                    if (line.isNotEmpty()) {
                        captions = (captions + line).takeLast(12)
                        if (pendingMoments.isNotEmpty()) {
                            save(moments.map { moment ->
                                if (moment.timestamp in pendingMoments && moment.following < 2) {
                                    val lines = if (moment.context.lastOrNull()?.let {
                                            line.startsWith(it, ignoreCase = true)
                                        } == true) moment.context.dropLast(1) + line else moment.context + line
                                    moment.copy(context = lines, following = moment.following + 1)
                                } else moment
                            })
                            pendingMoments = pendingMoments.intersect(moments.filter { it.following < 2 }.map { it.timestamp }.toSet())
                        }
                    }
                    listenAgain()
                }

                override fun onError(error: Int) {
                    if (!listening || recognizer !== service) return
                    partial = ""
                    if (error == SpeechRecognizer.ERROR_NO_MATCH || error == SpeechRecognizer.ERROR_SPEECH_TIMEOUT) {
                        listenAgain()
                    } else {
                        stop()
                        status = "Captions stopped. Check your speech service and try again."
                    }
                }
            })
            service.startListening(intent)
        } catch (_: Exception) {
            stop()
            status = "Could not start captions on this phone."
        }
    }

    val permission = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        if (granted) begin() else status = "Microphone permission is required for live captions."
    }
    DisposableEffect(owner) {
        val observer = LifecycleEventObserver { _, event -> if (event == Lifecycle.Event.ON_STOP) stop() }
        owner.lifecycle.addObserver(observer)
        onDispose {
            owner.lifecycle.removeObserver(observer)
            stop()
        }
    }

    Column(
        Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(bottom = 16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Text(ui.text("Lecture Key Moments"), fontSize = 24.sp, fontWeight = FontWeight.Bold, color = TextPrimary)
        Text(ui.text("Bookmark a caption with nearby context. Saved moments stay on this phone."), color = TextSecondary)
        if (status.isNotBlank()) Text(status, color = TextSecondary)
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Button(onClick = {
                if (listening) stop()
                else if (ContextCompat.checkSelfPermission(context, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) begin()
                else permission.launch(Manifest.permission.RECORD_AUDIO)
            }) { Text(if (listening) ui.text("Stop captions") else ui.text("Start captions")) }
            OutlinedButton(
                enabled = captions.isNotEmpty() || partial.isNotBlank(),
                onClick = {
                    val lines = captions.takeLast(3) + listOfNotNull(partial.takeIf { it.isNotBlank() })
                    val timestamp = maxOf(System.currentTimeMillis(), (moments.firstOrNull()?.timestamp ?: 0) + 1)
                    save(listOf(LectureMoment(timestamp, lines)) + moments)
                    if (listening) pendingMoments = pendingMoments + timestamp
                    status = "Moment saved."
                }
            ) { Text(ui.text("Bookmark")) }
        }
        Surface(color = SurfaceSlate, shape = androidx.compose.foundation.shape.RoundedCornerShape(12.dp)) {
            Text(
                (captions.takeLast(4) + listOfNotNull(partial.takeIf { it.isNotBlank() })).joinToString("\n")
                    .ifBlank { if (listening) "Listening…" else "Captions appear here." },
                Modifier.fillMaxWidth().padding(15.dp), color = TextPrimary, fontSize = 18.sp
            )
        }
        if (moments.isNotEmpty()) Text(ui.text("Saved moments"), color = MintPrimary, fontWeight = FontWeight.Bold)
        moments.forEach { moment ->
            Surface(color = SurfaceSlate, shape = androidx.compose.foundation.shape.RoundedCornerShape(12.dp)) {
                Column(Modifier.fillMaxWidth().padding(13.dp)) {
                    Text(moment.context.joinToString("\n"), color = TextPrimary)
                    TextButton(onClick = {
                        pendingMoments -= moment.timestamp
                        save(moments.filterNot { it.timestamp == moment.timestamp })
                    }) { Text(ui.text("Remove bookmark")) }
                }
            }
        }
    }
}
