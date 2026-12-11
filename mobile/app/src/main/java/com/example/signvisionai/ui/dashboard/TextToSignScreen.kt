package com.example.signvisionai.ui.dashboard

import android.content.Intent
import android.os.Bundle
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.widget.Toast
import androidx.compose.foundation.background
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.signvisionai.data.api.ApiClient
import com.example.signvisionai.data.api.TranslationRequest
import com.example.signvisionai.data.local.SessionManager
import com.example.signvisionai.ml.TextToSignCatalog
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import java.util.*

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun TextToSignScreen(
    sessionManager: SessionManager,
    modifier: Modifier = Modifier
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    
    var selectedLanguage by remember { mutableStateOf(TextToSignCatalog.SignLanguage.ISL) }
    var inputText by remember { mutableStateOf("") }
    var isListeningSpeech by remember { mutableStateOf(false) }
    var isPlaying by remember { mutableStateOf(false) }
    var activePlan by remember { mutableStateOf<TextToSignCatalog.TextToSignPlan?>(null) }
    var currentStepIndex by remember { mutableStateOf(0) }
    var playbackJob by remember { mutableStateOf<Job?>(null) }
    var statusNotice by remember { mutableStateOf("Choose ISL or ASL, type text or pick a phrase, then tap Translate.") }
    
    // Accessibility parameters
    val isLargeFont = sessionManager.largeText
    val isHighContrast = sessionManager.highContrast
    
    val textFontSize = if (isLargeFont) 20.sp else 15.sp
    val captionFontSize = if (isLargeFont) 14.sp else 12.sp
    val cardBg = if (isHighContrast) Color.Black else Color(0xFF1E293B)
    val neonBlue = Color(0xFF38BDF8)
    val neonPurple = Color(0xFFC084FC)

    // Setup speech recognizer
    var speechRecognizer: SpeechRecognizer? by remember { mutableStateOf(null) }
    
    DisposableEffect(Unit) {
        if (SpeechRecognizer.isRecognitionAvailable(context)) {
            speechRecognizer = SpeechRecognizer.createSpeechRecognizer(context).apply {
                setRecognitionListener(object : RecognitionListener {
                    override fun onReadyForSpeech(params: Bundle?) {}
                    override fun onBeginningOfSpeech() {
                        isListeningSpeech = true
                    }
                    override fun onRmsChanged(rmsdB: Float) {}
                    override fun onBufferReceived(buffer: ByteArray?) {}
                    override fun onEndOfSpeech() {
                        isListeningSpeech = false
                    }
                    override fun onError(error: Int) {
                        isListeningSpeech = false
                        Toast.makeText(context, "Speech recognition error: $error", Toast.LENGTH_SHORT).show()
                    }
                    override fun onResults(results: Bundle?) {
                        val matches = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                        if (!matches.isNullOrEmpty()) {
                            inputText = matches[0]
                        }
                    }
                    override fun onPartialResults(partialResults: Bundle?) {}
                    override fun onEvent(eventType: Int, params: Bundle?) {}
                })
            }
        }
        onDispose {
            speechRecognizer?.destroy()
        }
    }

    fun stopAndClearStalePlayback() {
        playbackJob?.cancel()
        playbackJob = null
        isPlaying = false
        currentStepIndex = 0
        activePlan = null
    }

    fun playPlan(plan: TextToSignCatalog.TextToSignPlan, logToHistory: Boolean) {
        playbackJob?.cancel()
        activePlan = plan
        currentStepIndex = 0

        if (!plan.hasPlayableSteps) {
            isPlaying = false
            val unsupportedDesc = if (plan.unsupportedCharacters.isNotEmpty()) {
                plan.unsupportedCharacters.joinToString(", ")
            } else {
                plan.inputText
            }
            statusNotice = "Cannot play in ${plan.language.code}: unsupported ($unsupportedDesc)."
            return
        }

        statusNotice = if (plan.missingWordMotionAssets.isNotEmpty()) {
            "Word motion asset missing for ${plan.language.code} (${plan.missingWordMotionAssets.joinToString(", ")}); playing ${plan.language.code} fingerspelling Sign references."
        } else {
            "Playing ${plan.language.code} Sign references."
        }

        playbackJob = scope.launch {
            isPlaying = true
            if (logToHistory) {
                try {
                    val api = ApiClient.getApiService(sessionManager)
                    api.addTranslation(
                        TranslationRequest(
                            sourceType = "text_to_sign",
                            sourceContent = "${plan.language.code}: ${plan.inputText}",
                            translatedContent = "Fingerspelling: ${plan.steps.joinToString(" ") { it.token }}",
                            confidence = 100.0
                        )
                    )
                } catch (_: Exception) {
                    // Keep playback smooth even offline
                }
            }

            for (idx in plan.steps.indices) {
                currentStepIndex = idx
                delay(950L)
            }
            isPlaying = false
        }
    }

    fun startTranslatingSign() {
        val cleaned = inputText.trim()
        if (cleaned.isEmpty()) {
            stopAndClearStalePlayback()
            statusNotice = "Enter text first (for example: Hello or Thank you)."
            return
        }
        val plan = TextToSignCatalog.buildPlaybackPlan(cleaned, selectedLanguage)
        playPlan(plan, logToHistory = true)
    }

    fun replayCurrentPlan() {
        val existing = activePlan
        if (existing != null) {
            playPlan(existing, logToHistory = false)
        } else {
            startTranslatingSign()
        }
    }

    Column(
        modifier = modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        // ISL / ASL language selector
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            TextToSignCatalog.SignLanguage.entries.forEach { lang ->
                val isSelected = selectedLanguage == lang
                Button(
                    onClick = {
                        if (selectedLanguage != lang) {
                            selectedLanguage = lang
                            stopAndClearStalePlayback()
                            statusNotice = "Switched to ${lang.displayName}. Tap Translate to build ${lang.code} sequence."
                        }
                    },
                    colors = ButtonDefaults.buttonColors(
                        containerColor = if (isSelected) neonBlue else cardBg
                    ),
                    shape = RoundedCornerShape(10.dp),
                    modifier = Modifier.weight(1f)
                ) {
                    Text(lang.code, color = Color.White, fontWeight = FontWeight.Bold)
                }
            }
        }
        // Text Input Form panel
        ElevatedCard(
            colors = CardDefaults.elevatedCardColors(containerColor = cardBg),
            shape = RoundedCornerShape(14.dp),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(
                modifier = Modifier.padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Text(
                    text = "TYPE TEXT OR USE MICROPHONE VOICE INPUT",
                    color = Color.Gray,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Bold
                )

                OutlinedTextField(
                    value = inputText,
                    onValueChange = { next ->
                        inputText = next
                        stopAndClearStalePlayback()
                    },
                    placeholder = { Text("Enter text (e.g., Hello, Thank you)...", color = Color.Gray, fontSize = textFontSize) },
                    shape = RoundedCornerShape(10.dp),
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedTextColor = Color.White,
                        unfocusedTextColor = Color.White,
                        focusedBorderColor = neonBlue,
                        unfocusedBorderColor = Color.DarkGray
                    ),
                    modifier = Modifier.fillMaxWidth()
                )

                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    listOf("Hello", "Thank you", "Help").forEach { preset ->
                        AssistChip(
                            onClick = {
                                inputText = preset
                                startTranslatingSign()
                            },
                            label = { Text(preset, fontSize = 12.sp, color = Color.White) }
                        )
                    }
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    // Speak / Listen mic button
                    Button(
                        onClick = {
                            if (isListeningSpeech) {
                                speechRecognizer?.stopListening()
                                isListeningSpeech = false
                            } else {
                                val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
                                    putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                                    putExtra(RecognizerIntent.EXTRA_LANGUAGE, Locale.getDefault())
                                }
                                speechRecognizer?.startListening(intent)
                                isListeningSpeech = true
                            }
                        },
                        shape = RoundedCornerShape(10.dp),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = if (isListeningSpeech) Color(0xFFEF4444) else neonBlue
                        ),
                        modifier = Modifier.weight(1f)
                    ) {
                        Text(
                            text = if (isListeningSpeech) "LISTENING..." else "SPEAK MIC",
                            color = Color.White,
                            fontWeight = FontWeight.Bold
                        )
                    }

                    // Translate button
                    Button(
                        onClick = { startTranslatingSign() },
                        shape = RoundedCornerShape(10.dp),
                        colors = ButtonDefaults.buttonColors(containerColor = Color.Transparent),
                        contentPadding = PaddingValues(),
                        modifier = Modifier
                            .weight(1f)
                            .clip(RoundedCornerShape(10.dp))
                            .background(Brush.horizontalGradient(colors = listOf(neonBlue, neonPurple)))
                    ) {
                        Text(text = "TRANSLATE", color = Color.White, fontWeight = FontWeight.Bold)
                    }
                }
            }
        }

        val currentStep = activePlan?.steps?.getOrNull(currentStepIndex)

        AvatarStageCard(
            context = context,
            activeLanguage = activePlan?.language ?: selectedLanguage,
            currentStep = currentStep,
            stepIndex = currentStepIndex,
            totalSteps = activePlan?.steps?.size ?: 0,
            isPlaying = isPlaying,
            cardBg = cardBg,
            accentBlue = neonBlue,
            accentPurple = neonPurple
        )

        if (activePlan != null && activePlan!!.hasPlayableSteps) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                OutlinedButton(
                    onClick = { replayCurrentPlan() },
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Icon(Icons.Default.Refresh, contentDescription = null, tint = neonBlue)
                    Spacer(modifier = Modifier.width(6.dp))
                    Text("Replay ${activePlan!!.language.code} Sequence", color = Color.White)
                }
            }
        }

        Text(text = statusNotice, color = Color(0xFFCBD5E1), fontSize = captionFontSize)

        if (activePlan != null && activePlan!!.unsupportedCharacters.isNotEmpty()) {
            ElevatedCard(
                colors = CardDefaults.elevatedCardColors(containerColor = Color(0xFF3F1D2B)),
                shape = RoundedCornerShape(10.dp),
                modifier = Modifier.fillMaxWidth()
            ) {
                Text(
                    text = "Unsupported in ${activePlan!!.language.code} (skipped): ${activePlan!!.unsupportedCharacters.joinToString(", ")}",
                    color = Color(0xFFFCA5A5),
                    fontSize = captionFontSize,
                    modifier = Modifier.padding(12.dp)
                )
            }
        }
    }
}
