package com.example.signvisionai.ui.dashboard

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Matrix
import android.net.Uri
import android.speech.tts.TextToSpeech
import android.os.Build
import android.os.SystemClock
import android.os.VibrationEffect
import android.os.Vibrator
import android.view.ViewGroup
import android.widget.Toast
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.camera.core.CameraSelector
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.Preview
import androidx.camera.core.UseCaseGroup
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Cameraswitch
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Upload
import androidx.compose.material.icons.filled.Videocam
import androidx.compose.material.icons.filled.VideocamOff
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import androidx.exifinterface.media.ExifInterface
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.Observer
import androidx.lifecycle.compose.LocalLifecycleOwner
import com.example.signvisionai.BuildConfig
import com.example.signvisionai.data.api.ApiClient
import com.example.signvisionai.data.api.TranslationRequest
import com.example.signvisionai.data.local.SessionManager
import com.example.signvisionai.ml.PredictionStabilizer
import com.example.signvisionai.ml.HandFraming
import com.example.signvisionai.ml.PersonalSign
import com.example.signvisionai.ml.PersonalSigns
import com.example.signvisionai.ml.PersonalSignStore
import com.example.signvisionai.theme.BgInk
import com.example.signvisionai.theme.BorderSlate
import com.example.signvisionai.theme.CoralRed
import com.example.signvisionai.theme.CoralSurface
import com.example.signvisionai.theme.MintMuted
import com.example.signvisionai.theme.MintPrimary
import com.example.signvisionai.theme.OnMintInk
import com.example.signvisionai.theme.SecondaryBlue
import com.example.signvisionai.theme.SurfaceElevated
import com.example.signvisionai.theme.SurfaceSlate
import com.example.signvisionai.theme.TextMuted
import com.example.signvisionai.theme.TextPrimary
import com.example.signvisionai.theme.TextSecondary
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.util.Locale
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicInteger
import java.util.concurrent.atomic.AtomicLong

private val cameraStreamIds = AtomicLong()

@Composable
fun SignToTextScreen(
    sessionManager: SessionManager,
    modifier: Modifier = Modifier
) {
    val ui = com.example.signvisionai.ui.language.LocalAppStrings.current
    val context = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current
    val scope = rememberCoroutineScope()

    var selectedLanguage by remember { mutableStateOf("ISL") }
    val languageEpoch = remember { AtomicLong(0L) }
    val cameraEpoch = remember { AtomicLong(0L) }

    var isCameraRunning by remember { mutableStateOf(false) }
    var useFrontCamera by remember { mutableStateOf(false) }
    var hasCameraPermission by remember {
        mutableStateOf(
            ContextCompat.checkSelfPermission(context, Manifest.permission.CAMERA) ==
                PackageManager.PERMISSION_GRANTED
        )
    }

    var previewStatus by remember { mutableStateOf(ui.text("Idle")) }
    var framesReceivedCount by remember { mutableStateOf(0) }
    var framesAnalyzedCount by remember { mutableStateOf(0) }
    val frameCounter = remember { AtomicInteger(0) }
    val analyzedCounter = remember { AtomicInteger(0) }

    var currentPrediction by remember { mutableStateOf("--") }
    var statusMessage by remember { mutableStateOf(ui.text("Start camera or upload a sign image.")) }
    var isErrorStatus by remember { mutableStateOf(false) }
    var confidenceScore by remember { mutableStateOf(0.0) }
    var latencyMs by remember { mutableStateOf(0L) }
    var transcript by rememberSaveable { mutableStateOf("") }
    var consistencyText by remember { mutableStateOf("0/3") }
    var showDemoSimulator by remember { mutableStateOf(false) }

    val stabilizer = remember { PredictionStabilizer(requiredConsistentFrames = 3, minConfidence = 0.65) }
    val isRequestInFlight = remember { AtomicBoolean(false) }
    val analysisExecutor = remember { Executors.newSingleThreadExecutor() }
    val photoStabilizer = remember { PredictionStabilizer(requiredConsistentFrames = 1, minConfidence = 0.65) }

    val personalSignStore = remember(context) { PersonalSignStore(context) }
    var personalSigns by remember(personalSignStore) { mutableStateOf(personalSignStore.load()) }
    var personalMode by remember { mutableStateOf(false) }
    var teaching by remember { mutableStateOf(false) }
    var phrase by remember { mutableStateOf("") }
    var samples by remember { mutableStateOf(emptyList<DoubleArray>()) }
    var captureAt by remember { mutableLongStateOf(0L) }
    var matchedPhrase by remember { mutableStateOf("") }
    var deletePhrase by remember { mutableStateOf<String?>(null) }
    val personalStabilizer = remember { PredictionStabilizer() }

    LaunchedEffect(captureAt) {
        if (captureAt != 0L) {
            val scheduled = captureAt
            delay((scheduled + 2_500L - SystemClock.elapsedRealtime()).coerceAtLeast(0L))
            if (captureAt == scheduled) {
                captureAt = 0L
                statusMessage = ui.text("No sample captured. Keep your hand fully in view and try again.")
            }
        }
    }
    LaunchedEffect(isCameraRunning, useFrontCamera, personalMode) {
        captureAt = 0L
        personalStabilizer.reset()
    }

    DisposableEffect(Unit) {
        onDispose {
            analysisExecutor.shutdown()
        }
    }

    var showFramingGuide by remember { mutableStateOf(false) }
    var expectedHands by remember { mutableIntStateOf(1) }
    var framingLabel by remember { mutableStateOf(ui.text("Start the camera to check framing.")) }
    var goodFrames by remember { mutableIntStateOf(0) }
    var badFrames by remember { mutableIntStateOf(0) }
    var framingReady by remember { mutableStateOf(false) }

    LaunchedEffect(showFramingGuide, expectedHands, useFrontCamera, isCameraRunning) {
        goodFrames = 0
        badFrames = 0
        framingReady = false
        framingLabel = if (isCameraRunning) ui.text("Place your hands in the camera view.") else ui.text("Start the camera to check framing.")
    }

    fun updateFraming(framing: HandFraming?) {
        if (!showFramingGuide || framing == null) return
        val ready = framing.hands == expectedHands && !framing.nearEdge
        framingLabel = when {
            framing.hands == 0 -> ui.text("No hands visible. Raise your hand inside the preview.")
            framing.hands < expectedHands -> ui.text("Only one hand visible. Bring your other hand into view.")
            framing.hands > expectedHands -> ui.text("Two hands visible. Lower the extra hand.")
            framing.nearEdge -> ui.text("Move your fingers away from the edge.")
            else -> if (expectedHands == 2) ui.text("Both hands are in view.") else ui.text("Your hand is in view.")
        }
        if (ready) {
            badFrames = 0
            goodFrames = (goodFrames + 1).coerceAtMost(3)
            if (goodFrames >= 3 && !framingReady) {
                framingReady = true
                vibrateForFraming(context, longArrayOf(0, 100))
            }
        } else {
            goodFrames = 0
            badFrames = (badFrames + 1).coerceAtMost(3)
            if (badFrames >= 3) framingReady = false
        }
    }

    var previewViewRef by remember { mutableStateOf<PreviewView?>(null) }

    val isLargeFont = sessionManager.largeText
    val isHighContrast = sessionManager.highContrast
    val transcriptFontSize = if (isLargeFont) 24.sp else 20.sp
    val scoreFontSize = if (isLargeFont) 18.sp else 16.sp
    val captionFontSize = if (isLargeFont) 14.sp else 12.sp
    val cardBg = if (isHighContrast) Color.Black else SurfaceSlate

    var tts: TextToSpeech? by remember { mutableStateOf(null) }
    var isTtsReady by remember { mutableStateOf(false) }

    DisposableEffect(Unit) {
        tts = TextToSpeech(context) { status ->
            if (status == TextToSpeech.SUCCESS) {
                tts?.language = Locale.US
                isTtsReady = true
            }
        }
        onDispose {
            analysisExecutor.shutdownNow()
            tts?.stop()
            tts?.shutdown()
        }
    }

    DisposableEffect(lifecycleOwner) {
        val observer = LifecycleEventObserver { _, event ->
            if (event == Lifecycle.Event.ON_RESUME) {
                val granted = ContextCompat.checkSelfPermission(context, Manifest.permission.CAMERA) ==
                    PackageManager.PERMISSION_GRANTED
                hasCameraPermission = granted
                if (!granted && isCameraRunning) {
                    isCameraRunning = false
                    previewStatus = ui.text("Permission required")
                    statusMessage = ui.text("Camera permission is required to preview and analyze signs.")
                    isErrorStatus = true
                }
            }
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose {
            lifecycleOwner.lifecycle.removeObserver(observer)
        }
    }

    val permissionLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        hasCameraPermission = granted
        if (granted) {
            isCameraRunning = true
            isErrorStatus = false
            statusMessage = ui.text("Starting camera...")
        } else {
            isCameraRunning = false
            previewStatus = ui.text("Permission denied")
            isErrorStatus = true
            statusMessage = ui.text("Camera permission denied. Allow camera access or use Upload Image.")
            Toast.makeText(context, ui.text("Camera permission is required for live sign detection."), Toast.LENGTH_SHORT).show()
        }
    }

    suspend fun runPredictionRequest(
        requestLanguage: String,
        requestEpoch: Long,
        frame: Bitmap,
        source: String,
        rotationDegrees: Int,
        requestCameraEpoch: Long? = null
    ) {
        var handFraming: HandFraming? = null
        val started = SystemClock.elapsedRealtime()
        val activeStabilizer = if (source == "upload") photoStabilizer else stabilizer
        val emptyConsistency = if (source == "upload") "0/1" else "0/3"
        fun isCurrent() = requestEpoch == languageEpoch.get() &&
            (requestCameraEpoch == null || requestCameraEpoch == cameraEpoch.get())
        if (!isCurrent()) return
        if (personalMode) {
            if (source != "camera" || (teaching && captureAt == 0L && !showFramingGuide)) return
            val scheduled = captureAt
            if (scheduled > SystemClock.elapsedRealtime() && !showFramingGuide) return
            try {
                val features = withContext(Dispatchers.Default) {
                    ApiClient.phoneRecognizer(sessionManager).handFeatures(frame, rotationDegrees, requestCameraEpoch) { handFraming = it }
                }
                if (!isCurrent() || !personalMode || captureAt != scheduled) return
                updateFraming(handFraming)
                if (teaching) {
                    if (features == null || scheduled == 0L || scheduled > SystemClock.elapsedRealtime()) return
                    captureAt = 0L
                    statusMessage = when {
                        !PersonalSigns.consistent(samples, features) ->
                            ui.text("That looked different. Repeat the same handshape.")
                        PersonalSigns.tooSimilar(personalSigns, features) ->
                            ui.text("This is too similar to a saved sign. Try a different handshape.")
                        else -> {
                            samples = samples + listOf(features)
                            if (samples.size == PersonalSigns.SAMPLE_COUNT) "Samples ready. Save your sign."
                            else "Sample saved. Relax your hand, then make the same sign again."
                        }
                    }
                } else {
                    val match = features?.let { PersonalSigns.match(personalSigns, it) }
                    val confirmed = personalStabilizer.onPrediction(
                        match, if (match == null) 0.0 else 1.0, match != null, handPresent = features != null
                    )
                    confirmed.acceptedToken?.let { matchedPhrase = it }
                    statusMessage = when {
                        personalSigns.isEmpty() -> ui.text("Teach your first personal sign.")
                        features == null -> ui.text("Show a saved handshape.")
                        confirmed.candidateLabel != null -> ui.text("Personal sign recognized.")
                        match != null -> ui.text("Hold the gesture steady.")
                        else -> ui.text("No saved sign matches this handshape.")
                    }
                }
            } catch (error: CancellationException) {
                throw error
            } catch (error: Exception) {
                android.util.Log.e("SignToText", "Personal sign tracking failed", error)
                if (isCurrent()) {
                    captureAt = 0L
                    statusMessage = ui.text("Could not track your hand. Restart the camera and try again.")
                }
            }
            return
        }
        try {
            val payload = withContext(Dispatchers.Default) {
                ApiClient.phoneRecognizer(sessionManager).predict(requestLanguage, frame, rotationDegrees, requestCameraEpoch) { handFraming = it }
            }
            val roundTripMs = SystemClock.elapsedRealtime() - started

            withContext(Dispatchers.Main) {
                if (!isCurrent()) {
                    return@withContext
                }
                if (source == "camera") updateFraming(handFraming)
                latencyMs = if (payload.latencyMs > 0) payload.latencyMs else roundTripMs
                when (payload.status) {
                    "predicted" -> {
                        val confPct = if (payload.confidence <= 1.0) payload.confidence * 100.0 else payload.confidence
                        confidenceScore = confPct
                        isErrorStatus = false
                        if (source == "upload") photoStabilizer.reset()
                        val stab = activeStabilizer.onPrediction(
                            label = payload.prediction,
                            confidence = if (payload.confidence > 1.0) payload.confidence / 100.0 else payload.confidence,
                            supported = payload.supported
                        )
                        consistencyText = "${stab.streakCount}/${stab.requiredFrames}"
                        currentPrediction = stab.candidateLabel ?: "--"
                        statusMessage = when {
                            stab.candidateLabel == null -> ui.text("Hold the sign steady to confirm the letter.")
                            stab.acceptedToken == null -> ui.text("Letter already added. Change signs or lower your hand to repeat it.")
                            else -> ui.text("Confirmed {0} letter.", requestLanguage)
                        }
                        if (stab.acceptedToken != null) {
                            transcript = PredictionStabilizer.appendTokenToTranscript(transcript, stab.acceptedToken)
                            if (isTtsReady && sessionManager.voiceAssistant) {
                                tts?.speak(stab.acceptedToken, TextToSpeech.QUEUE_FLUSH, null, null)
                            }
                            scope.launch {
                                try {
                                    ApiClient.getApiService(sessionManager).addTranslation(
                                        TranslationRequest(
                                            sourceType = "sign_to_text",
                                            sourceContent = "$requestLanguage ($source): ${stab.acceptedToken}",
                                            translatedContent = stab.acceptedToken,
                                            confidence = confPct
                                        )
                                    )
                                } catch (_: Exception) {
                                    // Non-blocking history sync
                                }
                            }
                        }
                    }
                    "no_hand" -> {
                        activeStabilizer.onPrediction(null, 0.0, false, handPresent = false)
                        consistencyText = emptyConsistency
                        currentPrediction = "--"
                        confidenceScore = 0.0
                        isErrorStatus = false
                        statusMessage = if (source == "upload") ui.text("No hand found. Choose a well-lit photo with the whole hand visible.")
                            else ui.text("No hand found. Move into the preview and make sure your fingers are visible.")
                    }
                    "low_confidence" -> {
                        activeStabilizer.onPrediction(null, payload.confidence, false)
                        consistencyText = emptyConsistency
                        currentPrediction = "Uncertain"
                        confidenceScore = if (payload.confidence <= 1.0) payload.confidence * 100.0 else payload.confidence
                        isErrorStatus = false
                        statusMessage = when {
                            handFraming?.nearEdge == true -> ui.text("Move your hand away from the edge of the frame.")
                            source == "upload" -> ui.text("The letter is unclear. Try a closer photo with the hand in focus.")
                            else -> ui.text("The letter is unclear. Hold the shape steady in even light and check the ISL or ASL setting.")
                        }
                    }
                    "hand_clipped", "extra_hand" -> {
                        activeStabilizer.onPrediction(null, 0.0, false)
                        consistencyText = emptyConsistency
                        currentPrediction = "--"
                        confidenceScore = 0.0
                        isErrorStatus = false
                        statusMessage = if (payload.status == "extra_hand") {
                            "For ASL fingerspelling, keep only your signing hand in view."
                        } else {
                            "Part of your hand is out of frame. Move it toward the center."
                        }
                    }
                    "model_unavailable" -> {
                        activeStabilizer.reset()
                        consistencyText = emptyConsistency
                        currentPrediction = "Unavailable"
                        confidenceScore = 0.0
                        isErrorStatus = true
                        statusMessage = ui.text("Sign recognition is temporarily unavailable.")
                    }
                    else -> {
                        activeStabilizer.reset()
                        consistencyText = emptyConsistency
                        currentPrediction = "--"
                        confidenceScore = 0.0
                        isErrorStatus = true
                        statusMessage = payload.error ?: payload.message ?: "Unsupported or invalid input."
                    }
                }
            }
        } catch (error: CancellationException) {
            throw error
        } catch (error: Exception) {
            android.util.Log.e("SignToText", "On-device recognition failed", error)
            withContext(Dispatchers.Main) {
                if (!isCurrent()) return@withContext
                latencyMs = SystemClock.elapsedRealtime() - started
                isErrorStatus = true
                statusMessage = ui.text("On-device recognition failed. Restart the app and try again.")
            }
        }
    }

    DisposableEffect(previewViewRef, isCameraRunning, hasCameraPermission, useFrontCamera, lifecycleOwner) {
        val pv = previewViewRef
        if (!isCameraRunning || !hasCameraPermission || pv == null) {
            previewStatus = if (!hasCameraPermission) ui.text("Permission needed") else ui.text("Idle")
            onDispose { }
        } else {
            val mainExecutor = ContextCompat.getMainExecutor(context)
            val cameraProviderFuture = ProcessCameraProvider.getInstance(context)
            var boundProvider: ProcessCameraProvider? = null
            var cancelled = false

            val streamObserver = Observer<PreviewView.StreamState> { state ->
                previewStatus = when (state) {
                    PreviewView.StreamState.STREAMING ->
                        if (useFrontCamera) ui.text("Live (Front)") else ui.text("Live (Rear)")
                    PreviewView.StreamState.IDLE -> ui.text("Starting...")
                }
            }
            pv.previewStreamState.observe(lifecycleOwner, streamObserver)

            stabilizer.reset()
            val activeCamEpoch = cameraStreamIds.incrementAndGet()
            cameraEpoch.set(activeCamEpoch)
            cameraProviderFuture.addListener({
                if (cancelled) return@addListener
                try {
                    val cameraProvider = cameraProviderFuture.get()
                    boundProvider = cameraProvider

                    val preferredSelector = if (useFrontCamera) {
                        CameraSelector.DEFAULT_FRONT_CAMERA
                    } else {
                        CameraSelector.DEFAULT_BACK_CAMERA
                    }
                    if (!cameraProvider.hasCamera(preferredSelector)) {
                        val altExists = if (useFrontCamera) {
                            cameraProvider.hasCamera(CameraSelector.DEFAULT_BACK_CAMERA)
                        } else {
                            cameraProvider.hasCamera(CameraSelector.DEFAULT_FRONT_CAMERA)
                        }
                        val missingLabel = if (useFrontCamera) "Front" else "Rear"
                        val altLabel = if (useFrontCamera) "rear" else "front"
                        previewStatus = ui.text("{0} unavailable", missingLabel)
                        isErrorStatus = true
                        statusMessage = if (altExists) {
                            "$missingLabel camera is unavailable on this device. Tap Switch camera for $altLabel or Upload Image."
                        } else {
                            "$missingLabel camera is unavailable on this device."
                        }
                        isCameraRunning = false
                        return@addListener
                    }
                    val selector = preferredSelector

                    val rotation = pv.display?.rotation ?: android.view.Surface.ROTATION_0
                    val preview = Preview.Builder().setTargetRotation(rotation).build().also {
                        it.setSurfaceProvider(pv.surfaceProvider)
                    }

                    val analyzer = ImageAnalysis.Builder()
                        .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
                        .setTargetRotation(rotation)
                        .build()
                        .also { imageAnalysis ->
                            imageAnalysis.setAnalyzer(analysisExecutor) { imageProxy ->
                                try {
                                    val received = frameCounter.incrementAndGet()
                                    if (!isRequestInFlight.compareAndSet(false, true)) {
                                        return@setAnalyzer
                                    }
                                    val reqEpoch = languageEpoch.get()
                                    val rotationDegrees = imageProxy.imageInfo.rotationDegrees
                                    val frame = try {
                                        val fullFrame = imageProxy.toBitmap()
                                        val crop = imageProxy.cropRect
                                        Bitmap.createBitmap(fullFrame, crop.left, crop.top, crop.width(), crop.height()).also {
                                            if (it !== fullFrame) fullFrame.recycle()
                                        }
                                    } catch (error: Exception) {
                                        android.util.Log.e("SignToText", "Could not read camera frame", error)
                                        isRequestInFlight.set(false)
                                        scope.launch {
                                            if (activeCamEpoch == cameraEpoch.get()) {
                                                isErrorStatus = true
                                                statusMessage = ui.text("Could not read the camera frame. Try switching cameras.")
                                            }
                                        }
                                        return@setAnalyzer
                                    }
                                    val analyzed = analyzedCounter.incrementAndGet()
                                    val reqCamEpoch = activeCamEpoch
                                    scope.launch {
                                        if (reqCamEpoch != cameraEpoch.get() || reqEpoch != languageEpoch.get()) return@launch
                                        framesReceivedCount = received
                                        framesAnalyzedCount = analyzed
                                        runPredictionRequest(
                                            requestLanguage = selectedLanguage,
                                            requestEpoch = reqEpoch,
                                            frame = frame,
                                            source = "camera",
                                            rotationDegrees = rotationDegrees,
                                            requestCameraEpoch = reqCamEpoch
                                        )
                                    }.invokeOnCompletion {
                                        frame.recycle()
                                        isRequestInFlight.set(false)
                                    }
                                } finally {
                                    imageProxy.close()
                                }
                            }
                        }

                    cameraProvider.unbindAll()
                    val viewPort = pv.viewPort
                    if (viewPort != null) {
                        val useCases = UseCaseGroup.Builder().setViewPort(viewPort)
                            .addUseCase(preview).addUseCase(analyzer).build()
                        cameraProvider.bindToLifecycle(lifecycleOwner, selector, useCases)
                    } else {
                        cameraProvider.bindToLifecycle(lifecycleOwner, selector, preview, analyzer)
                    }
                    previewStatus = ui.text("Bound")
                } catch (e: Exception) {
                    previewStatus = ui.text("Bind failed")
                    isErrorStatus = true
                    statusMessage = ui.text("Camera bind failed: {0}", e.message ?: "unknown error")
                }
            }, mainExecutor)

            onDispose {
                cancelled = true
                cameraEpoch.incrementAndGet()
                pv.previewStreamState.removeObserver(streamObserver)
                try {
                    boundProvider?.unbindAll()
                } catch (_: Exception) {
                    // Best-effort cleanup when leaving screen or switching lens
                }
            }
        }
    }

    val imagePickerLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.GetContent()
    ) { uri: Uri? ->
        if (uri == null) return@rememberLauncherForActivityResult
        if (!isRequestInFlight.compareAndSet(false, true)) {
            Toast.makeText(context, ui.text("Inference request already in flight."), Toast.LENGTH_SHORT).show()
            return@rememberLauncherForActivityResult
        }
        val reqLang = selectedLanguage
        val reqEpoch = languageEpoch.get()
        isErrorStatus = false
        statusMessage = ui.text("Analyzing uploaded {0} image...", reqLang)
        scope.launch(Dispatchers.IO) {
            try {
                val frame = try {
                    readOrientedPhoto(context, uri)
                } catch (_: Exception) {
                    null
                }
                if (frame == null) {
                    withContext(Dispatchers.Main) {
                        if (reqEpoch != languageEpoch.get()) return@withContext
                        isErrorStatus = true
                        statusMessage = ui.text("Invalid or unreadable image file.")
                    }
                } else {
                    try {
                        withContext(Dispatchers.Main) {
                            runPredictionRequest(reqLang, reqEpoch, frame, "upload", rotationDegrees = 0)
                        }
                    } finally {
                        frame.recycle()
                    }
                }
            } finally {
                isRequestInFlight.set(false)
            }
        }
    }

    deletePhrase?.let { savedPhrase ->
        AlertDialog(
            onDismissRequest = { deletePhrase = null },
            title = { Text(ui.text("Delete personal sign?")) },
            text = { Text(savedPhrase) },
            confirmButton = {
                TextButton(onClick = {
                    personalSigns = personalSigns.filterNot { it.phrase == savedPhrase }
                    personalSignStore.save(personalSigns)
                    personalStabilizer.reset()
                    if (matchedPhrase == savedPhrase) matchedPhrase = ""
                    deletePhrase = null
                }) { Text(ui.text("Delete")) }
            },
            dismissButton = { TextButton(onClick = { deletePhrase = null }) { Text(ui.text("Keep")) } }
        )
    }

    Column(
        modifier = modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        OutlinedButton(
            onClick = {
                languageEpoch.incrementAndGet()
                personalMode = !personalMode
                teaching = false
                samples = emptyList()
                captureAt = 0L
                matchedPhrase = ""
                isErrorStatus = false
                stabilizer.reset()
                statusMessage = if (personalMode) ui.text("Start the camera to use Personal Signs.") else ui.text("Show an alphabet handshape.")
            },
            modifier = Modifier.fillMaxWidth()
        ) {
            Text(if (personalMode) ui.text("Back to alphabet recognition") else ui.text("Personal Signs"))
        }

        if (!personalMode) {
            // Segmented ISL / ASL language selector with strong active fill
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(12.dp))
                    .background(cardBg)
                    .border(1.dp, BorderSlate, RoundedCornerShape(12.dp))
                    .padding(4.dp),
                horizontalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                listOf("ISL", "ASL").forEach { lang ->
                    val selected = selectedLanguage == lang
                    Button(
                        onClick = {
                            if (selectedLanguage != lang) {
                                languageEpoch.incrementAndGet()
                                selectedLanguage = lang
                                stabilizer.reset()
                                photoStabilizer.reset()
                                consistencyText = "0/3"
                                currentPrediction = "--"
                                confidenceScore = 0.0
                                isErrorStatus = false
                                statusMessage = ui.text("Switched to {0} recognition", lang)
                            }
                        },
                        colors = ButtonDefaults.buttonColors(
                            containerColor = if (selected) MintPrimary else Color.Transparent,
                            contentColor = if (selected) OnMintInk else TextSecondary
                        ),
                        elevation = ButtonDefaults.buttonElevation(0.dp, 0.dp),
                        shape = RoundedCornerShape(9.dp),
                        modifier = Modifier
                            .weight(1f)
                            .height(44.dp)
                    ) {
                        Text(
                            text = lang,
                            fontWeight = FontWeight.Bold,
                            fontSize = 14.sp
                        )
                    }
                }
            }

            Text(
                text = if (selectedLanguage == "ASL") {
                    ui.text("Show an ASL alphabet handshape. The current model supports A–I and K–Y.")
                } else {
                    ui.text("Show an ISL alphabet handshape. Keep both hands in view for two-handed letters.")
                },
                color = TextMuted,
                fontSize = 12.sp
            )

        }

        if (personalMode) {
            if (teaching) {
                OutlinedTextField(
                    value = phrase,
                    onValueChange = { phrase = it.take(PersonalSigns.MAX_PHRASE_LENGTH) },
                    singleLine = true,
                    label = { Text(ui.text("Phrase to display")) },
                    modifier = Modifier.fillMaxWidth()
                )
                Text(ui.text("Teach one handshape with three samples. Use the same hand or hands each time."), color = TextSecondary)
            } else {
                Text(
                    text = matchedPhrase.ifBlank { "Your recognized phrase appears here." },
                    color = if (matchedPhrase.isBlank()) TextSecondary else MintPrimary,
                    fontSize = if (matchedPhrase.isBlank()) 15.sp else 29.sp,
                    fontWeight = FontWeight.SemiBold
                )
            }
        }

        Row(
            Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Text(ui.text("Camera Framing Guide"), color = TextPrimary, modifier = Modifier.weight(1f))
            Switch(checked = showFramingGuide, onCheckedChange = { showFramingGuide = it })
        }
        if (showFramingGuide) {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                FilterChip(selected = expectedHands == 1, onClick = { expectedHands = 1 }, label = { Text(ui.text("One hand")) })
                FilterChip(selected = expectedHands == 2, onClick = { expectedHands = 2 }, label = { Text(ui.text("Two hands")) })
            }
            Text(framingLabel, color = if (framingReady) MintPrimary else TextSecondary, fontSize = 14.sp)
        }

        // Primary Camera Hero Viewport with subtle wide corner focus frame (room for both hands)
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(300.dp)
                .clip(RoundedCornerShape(16.dp))
                .background(Color(0xFF070B16))
                .border(
                    width = if (isCameraRunning) 1.5.dp else 1.dp,
                    color = if (isCameraRunning) MintPrimary.copy(alpha = 0.7f) else BorderSlate,
                    shape = RoundedCornerShape(16.dp)
                ),
            contentAlignment = Alignment.Center
        ) {
            if (isCameraRunning && hasCameraPermission) {
                AndroidView(
                    factory = { ctx ->
                        PreviewView(ctx).apply {
                            layoutParams = ViewGroup.LayoutParams(
                                ViewGroup.LayoutParams.MATCH_PARENT,
                                ViewGroup.LayoutParams.MATCH_PARENT
                            )
                            implementationMode = PreviewView.ImplementationMode.COMPATIBLE
                            scaleType = PreviewView.ScaleType.FIT_CENTER
                        }.also { pv ->
                            previewViewRef = pv
                        }
                    },
                    update = { pv ->
                        if (previewViewRef !== pv) {
                            previewViewRef = pv
                        }
                    },
                    modifier = Modifier.fillMaxSize()
                )

                // Subtle outer focus corners leaving >85% center unobstructed for both hands
                Canvas(
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(14.dp)
                ) {
                    val arm = 22.dp.toPx()
                    val stroke = Stroke(width = 2.dp.toPx(), cap = StrokeCap.Round, join = StrokeJoin.Round)
                    val cornerColor = MintMuted.copy(alpha = 0.55f)
                    val p = Path().apply {
                        moveTo(arm, 0f); lineTo(0f, 0f); lineTo(0f, arm)
                        moveTo(size.width - arm, 0f); lineTo(size.width, 0f); lineTo(size.width, arm)
                        moveTo(arm, size.height); lineTo(0f, size.height); lineTo(0f, size.height - arm)
                        moveTo(size.width - arm, size.height); lineTo(size.width, size.height); lineTo(size.width, size.height - arm)
                    }
                    drawPath(p, color = cornerColor, style = stroke)
                }

                Text(
                    text = previewStatus,
                    color = TextPrimary,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.SemiBold,
                    modifier = Modifier
                        .align(Alignment.TopStart)
                        .padding(12.dp)
                        .background(BgInk.copy(alpha = 0.78f), RoundedCornerShape(6.dp))
                        .padding(horizontal = 8.dp, vertical = 4.dp)
                )

                IconButton(
                    onClick = {
                        cameraEpoch.incrementAndGet()
                        useFrontCamera = !useFrontCamera
                    },
                    modifier = Modifier
                        .align(Alignment.TopEnd)
                        .padding(8.dp)
                        .background(BgInk.copy(alpha = 0.78f), RoundedCornerShape(8.dp))
                ) {
                    Icon(Icons.Default.Cameraswitch, contentDescription = ui.text("Switch camera"), tint = TextPrimary)
                }
            } else {
                previewViewRef = null
                // Clean subtle focus brackets inside idle viewfinder
                Canvas(
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(18.dp)
                ) {
                    val arm = 20.dp.toPx()
                    val stroke = Stroke(width = 2.dp.toPx(), cap = StrokeCap.Round, join = StrokeJoin.Round)
                    val cornerColor = BorderSlate
                    val p = Path().apply {
                        moveTo(arm, 0f); lineTo(0f, 0f); lineTo(0f, arm)
                        moveTo(size.width - arm, 0f); lineTo(size.width, 0f); lineTo(size.width, arm)
                        moveTo(arm, size.height); lineTo(0f, size.height); lineTo(0f, size.height - arm)
                        moveTo(size.width - arm, size.height); lineTo(size.width, size.height); lineTo(size.width, size.height - arm)
                    }
                    drawPath(p, color = cornerColor, style = stroke)
                }

                Text(
                    text = if (useFrontCamera) ui.text("Front • {0}", previewStatus) else ui.text("Rear • {0}", previewStatus),
                    color = TextSecondary,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.SemiBold,
                    modifier = Modifier
                        .align(Alignment.TopStart)
                        .padding(12.dp)
                        .background(BgInk.copy(alpha = 0.78f), RoundedCornerShape(6.dp))
                        .padding(horizontal = 8.dp, vertical = 4.dp)
                )

                IconButton(
                    onClick = {
                        cameraEpoch.incrementAndGet()
                        useFrontCamera = !useFrontCamera
                    },
                    modifier = Modifier
                        .align(Alignment.TopEnd)
                        .padding(8.dp)
                        .background(BgInk.copy(alpha = 0.78f), RoundedCornerShape(8.dp))
                ) {
                    Icon(Icons.Default.Cameraswitch, contentDescription = ui.text("Switch camera"), tint = TextPrimary)
                }

                Column(
                    horizontalAlignment = Alignment.CenterHorizontally,
                    modifier = Modifier.padding(20.dp)
                ) {
                    Icon(
                        imageVector = Icons.Default.VideocamOff,
                        contentDescription = ui.text("Camera idle"),
                        tint = TextMuted,
                        modifier = Modifier.size(44.dp)
                    )
                    Spacer(modifier = Modifier.height(10.dp))
                    Text(
                        text = if (!hasCameraPermission) {
                            ui.text("Camera access required — tap Start Camera or Upload Image")
                        } else {
                            ui.text("Position one or both hands inside the frame")
                        },
                        color = TextSecondary,
                        textAlign = TextAlign.Center,
                        fontSize = captionFontSize
                    )
                }
            }
        }

        // Camera + Upload actions
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Button(
                onClick = {
                    if (isCameraRunning) {
                        isCameraRunning = false
                        previewStatus = ui.text("Stopped")
                    } else if (hasCameraPermission) {
                        frameCounter.set(0)
                        analyzedCounter.set(0)
                        framesReceivedCount = 0
                        framesAnalyzedCount = 0
                        isErrorStatus = false
                        isCameraRunning = true
                        previewStatus = ui.text("Starting...")
                        statusMessage = if (personalMode) ui.text("Starting camera for Personal Signs…") else ui.text("Camera starting for {0}...", selectedLanguage)
                    } else {
                        permissionLauncher.launch(Manifest.permission.CAMERA)
                    }
                },
                colors = ButtonDefaults.buttonColors(
                    containerColor = if (isCameraRunning) CoralRed else MintPrimary,
                    contentColor = if (isCameraRunning) TextPrimary else OnMintInk
                ),
                shape = RoundedCornerShape(12.dp),
                modifier = Modifier
                    .weight(1f)
                    .height(48.dp)
            ) {
                Icon(
                    imageVector = if (isCameraRunning) Icons.Default.VideocamOff else Icons.Default.Videocam,
                    contentDescription = null,
                    modifier = Modifier.size(18.dp)
                )
                Spacer(modifier = Modifier.width(6.dp))
                Text(
                    text = if (isCameraRunning) ui.text("Stop Camera") else ui.text("Start Camera"),
                    fontWeight = FontWeight.Bold,
                    fontSize = 14.sp
                )
            }

            OutlinedButton(
                onClick = { imagePickerLauncher.launch("image/*") },
                enabled = !personalMode,
                border = androidx.compose.foundation.BorderStroke(1.dp, BorderSlate),
                colors = ButtonDefaults.outlinedButtonColors(
                    containerColor = cardBg,
                    contentColor = TextPrimary
                ),
                shape = RoundedCornerShape(12.dp),
                modifier = Modifier
                    .weight(1f)
                    .height(48.dp)
            ) {
                Icon(Icons.Default.Upload, contentDescription = null, tint = MintPrimary, modifier = Modifier.size(18.dp))
                Spacer(modifier = Modifier.width(6.dp))
                Text(text = ui.text("Upload Image"), fontWeight = FontWeight.SemiBold, fontSize = 14.sp)
            }
        }

        // Live status message (clean slate or coral on error)
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(10.dp))
                .background(if (isErrorStatus) CoralSurface else cardBg)
                .border(1.dp, if (isErrorStatus) CoralRed else BorderSlate, RoundedCornerShape(10.dp))
                .padding(horizontal = 12.dp, vertical = 10.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = statusMessage,
                color = if (isErrorStatus) TextPrimary else TextSecondary,
                fontSize = captionFontSize,
                modifier = Modifier.weight(1f)
            )
            if (framesReceivedCount > 0) {
                Spacer(modifier = Modifier.width(8.dp))
                Text(
                    text = ui.text("{0}/{1} frames", framesAnalyzedCount, framesReceivedCount),
                    color = TextMuted,
                    fontSize = 11.sp
                )
            }
        }

        if (personalMode) {
            if (teaching) {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Button(
                        onClick = {
                            captureAt = SystemClock.elapsedRealtime() + 2_000L
                            statusMessage = ui.text("Hold your sign in view. Capturing in two seconds…")
                        },
                        enabled = isCameraRunning && captureAt == 0L && samples.size < PersonalSigns.SAMPLE_COUNT
                    ) { Text(ui.text("Capture {0} of {1}", (samples.size + 1).coerceAtMost(PersonalSigns.SAMPLE_COUNT), PersonalSigns.SAMPLE_COUNT)) }
                    TextButton(onClick = {
                        languageEpoch.incrementAndGet()
                        captureAt = 0L
                        teaching = false
                        statusMessage = ui.text("Show a saved handshape.")
                    }) { Text(ui.text("Cancel")) }
                }
                if (samples.size == PersonalSigns.SAMPLE_COUNT) {
                    Button(
                        onClick = {
                            val clean = phrase.trim()
                            if (personalSigns.any { it.phrase.equals(clean, ignoreCase = true) }) {
                                statusMessage = ui.text("That phrase already exists. Choose a different phrase.")
                            } else {
                                personalSigns = personalSigns + PersonalSign(clean, samples.toList())
                                personalSignStore.save(personalSigns)
                                languageEpoch.incrementAndGet()
                                personalStabilizer.reset()
                                teaching = false
                                statusMessage = ui.text("Sign saved. Show it again to display your phrase.")
                            }
                        },
                        enabled = phrase.isNotBlank()
                    ) { Text(ui.text("Save personal sign")) }
                }
            } else {
                Button(
                    onClick = {
                        languageEpoch.incrementAndGet()
                        samples = emptyList()
                        phrase = ""
                        matchedPhrase = ""
                        teaching = true
                        statusMessage = ui.text("Start the camera, enter a phrase, and capture your handshape.")
                    },
                    enabled = personalSigns.size < PersonalSigns.MAX_SIGNS
                ) { Text(ui.text("Teach a sign")) }
                personalSigns.forEach { sign ->
                    Row(
                        Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(sign.phrase, color = TextPrimary, modifier = Modifier.weight(1f))
                        TextButton(onClick = { deletePhrase = sign.phrase }) { Text(ui.text("Delete")) }
                    }
                }
            }
        } else {
            // High-contrast prediction readout strip
            Row(
                horizontalArrangement = Arrangement.SpaceBetween,
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(12.dp))
                    .background(cardBg)
                    .border(1.dp, BorderSlate, RoundedCornerShape(12.dp))
                    .padding(horizontal = 16.dp, vertical = 12.dp)
            ) {
                MetricColumn(ui.text("SIGN"), currentPrediction, MintPrimary, scoreFontSize)
                MetricColumn(
                    ui.text("CONFIDENCE"),
                    if (confidenceScore > 0.0) "${String.format(Locale.US, "%.0f", confidenceScore)}%" else "--",
                    TextPrimary,
                    scoreFontSize
                )
                MetricColumn(
                    ui.text("LATENCY"),
                    if (latencyMs > 0) "${latencyMs} ms" else "--",
                    SecondaryBlue,
                    scoreFontSize
                )
                MetricColumn(ui.text("STABLE"), consistencyText, TextSecondary, scoreFontSize)
            }

            // Legible at-a-glance Transcript card
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(14.dp))
                    .background(cardBg)
                    .border(1.dp, BorderSlate, RoundedCornerShape(14.dp))
                    .padding(14.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Text(
                    text = ui.text("TRANSCRIPT"),
                    color = TextMuted,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Bold,
                    letterSpacing = 1.sp
                )
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(10.dp))
                        .background(BgInk)
                        .border(1.dp, BorderSlate, RoundedCornerShape(10.dp))
                        .padding(horizontal = 14.dp, vertical = 12.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = if (transcript.isEmpty()) ui.text("Waiting for consistent signs...") else transcript,
                        color = if (transcript.isEmpty()) TextMuted else TextPrimary,
                        fontSize = transcriptFontSize,
                        fontWeight = FontWeight.Bold,
                        modifier = Modifier.weight(1f)
                    )
                    IconButton(
                        onClick = {
                            if (isTtsReady && transcript.isNotBlank()) {
                                tts?.speak(transcript, TextToSpeech.QUEUE_FLUSH, null, null)
                            }
                        },
                        enabled = transcript.isNotBlank()
                    ) {
                        Icon(
                            Icons.Default.PlayArrow,
                            contentDescription = ui.text("Speak transcript"),
                            tint = if (transcript.isNotBlank()) MintPrimary else TextMuted
                        )
                    }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedButton(
                        onClick = { transcript += " " },
                        border = androidx.compose.foundation.BorderStroke(1.dp, BorderSlate),
                        colors = ButtonDefaults.outlinedButtonColors(containerColor = SurfaceElevated, contentColor = TextPrimary),
                        modifier = Modifier.weight(1f).height(44.dp)
                    ) {
                        Text(ui.text("Space"), fontSize = 12.sp)
                    }
                    OutlinedButton(
                        onClick = { if (transcript.isNotEmpty()) transcript = transcript.dropLast(1) },
                        border = androidx.compose.foundation.BorderStroke(1.dp, BorderSlate),
                        colors = ButtonDefaults.outlinedButtonColors(containerColor = SurfaceElevated, contentColor = TextPrimary),
                        modifier = Modifier.weight(1f).height(44.dp)
                    ) {
                        Text(ui.text("Backspace"), fontSize = 12.sp)
                    }
                    OutlinedButton(
                        onClick = {
                            languageEpoch.incrementAndGet()
                            transcript = ""
                            currentPrediction = "--"
                            confidenceScore = 0.0
                            statusMessage = ui.text("Show an alphabet handshape.")
                            stabilizer.reset()
                            photoStabilizer.reset()
                            consistencyText = "0/3"
                        },
                        border = androidx.compose.foundation.BorderStroke(1.dp, CoralRed.copy(alpha = 0.6f)),
                        colors = ButtonDefaults.outlinedButtonColors(containerColor = CoralSurface, contentColor = CoralRed),
                        modifier = Modifier.weight(1f).height(44.dp)
                    ) {
                        Text(ui.text("Clear"), fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                    }
                }
            }

            if (BuildConfig.DEBUG) {
                TextButton(onClick = { showDemoSimulator = !showDemoSimulator }) {
                    Text(
                        text = if (showDemoSimulator) ui.text("Hide Offline Demo Simulator") else ui.text("Show Offline Demo Simulator (Debug Only)"),
                        color = TextMuted,
                        fontSize = 12.sp
                    )
                }
                if (showDemoSimulator) {
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        listOf("Hello", "Thank You", "Help").forEach { demo ->
                            Button(
                                onClick = {
                                    currentPrediction = demo
                                    confidenceScore = 96.5
                                    isErrorStatus = false
                                    statusMessage = ui.text("Simulated demo output (not model inference)")
                                    transcript = PredictionStabilizer.appendTokenToTranscript(transcript, demo)
                                },
                                colors = ButtonDefaults.buttonColors(containerColor = cardBg, contentColor = TextPrimary),
                                modifier = Modifier.weight(1f)
                            ) {
                                Text(demo, fontSize = 11.sp)
                            }
                        }
                    }
                }
            }
        }

    }
}

@Composable
private fun MetricColumn(
    label: String,
    value: String,
    valueColor: Color,
    valueSize: androidx.compose.ui.unit.TextUnit
) {
    Column(horizontalAlignment = Alignment.CenterHorizontally) {
        Text(text = label, color = TextMuted, fontSize = 10.sp, fontWeight = FontWeight.Bold)
        Spacer(modifier = Modifier.height(2.dp))
        Text(text = value, color = valueColor, fontWeight = FontWeight.Bold, fontSize = valueSize)
    }
}

@Suppress("DEPRECATION")
private fun vibrateForFraming(context: Context, pattern: LongArray) {
    val vibrator = context.getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator ?: return
    if (!vibrator.hasVibrator()) return
    if (Build.VERSION.SDK_INT >= 26) {
        vibrator.vibrate(VibrationEffect.createWaveform(pattern, -1))
    } else {
        vibrator.vibrate(pattern, -1)
    }
}

private fun readOrientedPhoto(context: Context, uri: Uri): Bitmap {
    val resolver = context.contentResolver
    val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    resolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, bounds) }
    require(bounds.outWidth > 0 && bounds.outHeight > 0)
    var sample = 1
    while (maxOf(bounds.outWidth, bounds.outHeight) / sample > 2048) sample *= 2
    val options = BitmapFactory.Options().apply { inSampleSize = sample }
    val bitmap = requireNotNull(resolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, options) })
    val exif = runCatching { resolver.openInputStream(uri)?.use(::ExifInterface) }.getOrNull()
    if (exif == null || (!exif.isFlipped && exif.rotationDegrees == 0)) return bitmap
    val transform = Matrix().apply {
        if (exif.isFlipped) postScale(-1f, 1f)
        postRotate(exif.rotationDegrees.toFloat())
    }
    return Bitmap.createBitmap(bitmap, 0, 0, bitmap.width, bitmap.height, transform, true).also {
        if (it !== bitmap) bitmap.recycle()
    }
}
