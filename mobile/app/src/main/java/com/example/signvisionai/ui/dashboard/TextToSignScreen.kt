package com.example.signvisionai.ui.dashboard

import android.content.Intent
import android.os.Bundle
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.widget.Toast
import androidx.compose.foundation.background
import androidx.compose.foundation.border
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
import com.example.signvisionai.theme.BgInk
import com.example.signvisionai.theme.BorderSlate
import com.example.signvisionai.theme.CoralRed
import com.example.signvisionai.theme.CoralSurface
import com.example.signvisionai.theme.MintPrimary
import com.example.signvisionai.theme.OnMintInk
import com.example.signvisionai.theme.SecondaryBlue
import com.example.signvisionai.theme.SurfaceElevated
import com.example.signvisionai.theme.SurfaceSlate
import com.example.signvisionai.theme.TextMuted
import com.example.signvisionai.theme.TextPrimary
import com.example.signvisionai.theme.TextSecondary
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
    val ui = com.example.signvisionai.ui.language.LocalAppStrings.current
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    
    var selectedLanguage by remember { mutableStateOf(TextToSignCatalog.SignLanguage.ISL) }
    var inputText by remember { mutableStateOf("") }
    var isListeningSpeech by remember { mutableStateOf(false) }
    var isPlaying by remember { mutableStateOf(false) }
    var activePlan by remember { mutableStateOf<TextToSignCatalog.TextToSignPlan?>(null) }
    var currentStepIndex by remember { mutableStateOf(0) }
    var playbackJob by remember { mutableStateOf<Job?>(null) }
    var statusNotice by remember { mutableStateOf(ui.text("Choose ISL or ASL, type text or pick a phrase, then tap Translate.")) }
    
    // Accessibility parameters
    val isLargeFont = sessionManager.largeText
    val isHighContrast = sessionManager.highContrast
    
    val textFontSize = if (isLargeFont) 20.sp else 15.sp
    val captionFontSize = if (isLargeFont) 14.sp else 12.sp
    val cardBg = if (isHighContrast) Color.Black else SurfaceSlate
    val neonBlue = MintPrimary
    val neonPurple = SecondaryBlue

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
                        Toast.makeText(context, ui.text("Speech recognition error: {0}", error), Toast.LENGTH_SHORT).show()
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
            statusNotice = ui.text("Cannot play in {0}: unsupported ({1}).", plan.language.code, unsupportedDesc)
            return
        }

        statusNotice = if (plan.missingWordMotionAssets.isNotEmpty()) {
            ui.text("Fingerspelling in {0}. Word signs are unavailable for {1}.", plan.language.code, plan.missingWordMotionAssets.joinToString(", "))
        } else {
            ui.text("Fingerspelling in {0}.", plan.language.code)
        }

        playbackJob = scope.launch {
            isPlaying = true
            for (idx in plan.steps.indices) {
                currentStepIndex = idx
                delay(950L)
            }
            isPlaying = false
        }

        if (logToHistory) {
            scope.launch {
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
        }
    }

    fun startTranslatingSign() {
        val cleaned = inputText.trim()
        if (cleaned.isEmpty()) {
            stopAndClearStalePlayback()
            statusNotice = ui.text("Enter text first (for example: Hello or Thank you).")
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
            .padding(horizontal = 16.dp, vertical = 10.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        // Segmented ISL / ASL language selector
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(12.dp))
                .background(cardBg)
                .border(1.dp, BorderSlate, RoundedCornerShape(12.dp))
                .padding(4.dp),
            horizontalArrangement = Arrangement.spacedBy(4.dp)
        ) {
            TextToSignCatalog.SignLanguage.entries.forEach { lang ->
                val isSelected = selectedLanguage == lang
                Button(
                    onClick = {
                        if (selectedLanguage != lang) {
                            selectedLanguage = lang
                            stopAndClearStalePlayback()
                            statusNotice = ui.text("Switched to {0}. Tap Translate to build {1} sequence.", lang.displayName, lang.code)
                        }
                    },
                    colors = ButtonDefaults.buttonColors(
                        containerColor = if (isSelected) MintPrimary else Color.Transparent,
                        contentColor = if (isSelected) OnMintInk else TextSecondary
                    ),
                    elevation = ButtonDefaults.buttonElevation(0.dp, 0.dp),
                    shape = RoundedCornerShape(9.dp),
                    modifier = Modifier
                        .weight(1f)
                        .height(44.dp)
                ) {
                    Text(lang.code, fontWeight = FontWeight.Bold, fontSize = 14.sp)
                }
            }
        }
        // Text Input panel
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(14.dp))
                .background(cardBg)
                .border(1.dp, BorderSlate, RoundedCornerShape(14.dp))
                .padding(12.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Text(
                text = ui.text("PHRASE TO TRANSLATE"),
                color = TextMuted,
                fontSize = 11.sp,
                fontWeight = FontWeight.Bold,
                letterSpacing = 0.8.sp
            )

            OutlinedTextField(
                value = inputText,
                onValueChange = { next ->
                    inputText = next
                    stopAndClearStalePlayback()
                },
                placeholder = { Text(ui.text("Enter text (e.g., Hello, Thank you)..."), color = TextMuted, fontSize = textFontSize) },
                shape = RoundedCornerShape(12.dp),
                colors = OutlinedTextFieldDefaults.colors(
                    focusedContainerColor = BgInk,
                    unfocusedContainerColor = BgInk,
                    focusedTextColor = TextPrimary,
                    unfocusedTextColor = TextPrimary,
                    focusedBorderColor = MintPrimary,
                    unfocusedBorderColor = BorderSlate,
                    cursorColor = MintPrimary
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
                        colors = AssistChipDefaults.assistChipColors(
                            containerColor = SurfaceElevated,
                            labelColor = TextPrimary
                        ),
                        border = androidx.compose.foundation.BorderStroke(1.dp, BorderSlate),
                        label = { Text(ui.text(preset), fontSize = 12.sp) }
                    )
                }
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                OutlinedButton(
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
                    shape = RoundedCornerShape(12.dp),
                    border = androidx.compose.foundation.BorderStroke(1.dp, if (isListeningSpeech) CoralRed else BorderSlate),
                    colors = ButtonDefaults.outlinedButtonColors(
                        containerColor = if (isListeningSpeech) CoralSurface else SurfaceElevated,
                        contentColor = if (isListeningSpeech) CoralRed else TextPrimary
                    ),
                    modifier = Modifier
                        .weight(1f)
                        .height(48.dp)
                ) {
                    Text(
                        text = if (isListeningSpeech) ui.text("LISTENING...") else ui.text("SPEAK MIC"),
                        fontWeight = FontWeight.SemiBold,
                        fontSize = 13.sp
                    )
                }

                Button(
                    onClick = { startTranslatingSign() },
                    shape = RoundedCornerShape(12.dp),
                    colors = ButtonDefaults.buttonColors(
                        containerColor = MintPrimary,
                        contentColor = OnMintInk
                    ),
                    modifier = Modifier
                        .weight(1f)
                        .height(48.dp)
                ) {
                    Text(text = ui.text("TRANSLATE"), fontWeight = FontWeight.Bold, fontSize = 14.sp)
                }
            }
        }

        val currentStep = activePlan?.steps?.getOrNull(currentStepIndex)

        AvatarStageCard(
            context = context,
            activeLanguage = activePlan?.language ?: selectedLanguage,
            steps = activePlan?.steps.orEmpty(),
            currentStep = currentStep,
            stepIndex = currentStepIndex,
            totalSteps = activePlan?.steps?.size ?: 0,
            isPlaying = isPlaying,
            cardBg = cardBg
        )

        if (activePlan != null && activePlan!!.hasPlayableSteps) {
            OutlinedButton(
                onClick = { replayCurrentPlan() },
                border = androidx.compose.foundation.BorderStroke(1.dp, BorderSlate),
                colors = ButtonDefaults.outlinedButtonColors(containerColor = cardBg, contentColor = TextPrimary),
                shape = RoundedCornerShape(12.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .height(48.dp)
            ) {
                Icon(Icons.Default.Refresh, contentDescription = null, tint = MintPrimary)
                Spacer(modifier = Modifier.width(6.dp))
                Text(ui.text("Replay {0} Sequence", activePlan!!.language.code), fontWeight = FontWeight.SemiBold)
            }
        }

        Text(text = statusNotice, color = TextSecondary, fontSize = captionFontSize)

        if (activePlan != null && activePlan!!.unsupportedCharacters.isNotEmpty()) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(10.dp))
                    .background(CoralSurface)
                    .border(1.dp, CoralRed, RoundedCornerShape(10.dp))
                    .padding(12.dp)
            ) {
                Text(
                    text = ui.text("Unsupported in {0} (skipped): {1}", activePlan!!.language.code, activePlan!!.unsupportedCharacters.joinToString(", ")),
                    color = TextPrimary,
                    fontSize = captionFontSize
                )
            }
        }
    }
}
