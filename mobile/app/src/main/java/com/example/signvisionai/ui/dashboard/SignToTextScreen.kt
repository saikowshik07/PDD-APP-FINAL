package com.example.signvisionai.ui.dashboard

import android.Manifest
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.ImageFormat
import android.graphics.Matrix
import android.net.Uri
import android.speech.tts.TextToSpeech
import android.util.Base64
import android.view.ViewGroup
import android.widget.Toast
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.camera.core.CameraSelector
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.ImageProxy
import androidx.camera.core.Preview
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
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.Observer
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.example.signvisionai.BuildConfig
import com.example.signvisionai.data.api.ApiClient
import com.example.signvisionai.data.api.BackendConnectionMonitor
import com.example.signvisionai.data.api.BackendPhase
import com.example.signvisionai.data.api.PredictRequest
import com.example.signvisionai.data.api.PredictResponse
import com.example.signvisionai.data.api.TranslationRequest
import com.example.signvisionai.data.local.SessionManager
import com.example.signvisionai.ml.PredictionStabilizer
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
import com.google.gson.Gson
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.ByteArrayOutputStream
import java.util.Locale
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicInteger
import java.util.concurrent.atomic.AtomicLong

@Composable
fun SignToTextScreen(
    sessionManager: SessionManager,
    modifier: Modifier = Modifier
) {
    val context = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current
    val scope = rememberCoroutineScope()
    val connectionState by BackendConnectionMonitor.state.collectAsStateWithLifecycle()

    var selectedLanguage by remember { mutableStateOf("ISL") }
    val activeLanguageState = rememberUpdatedState(selectedLanguage)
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

    var previewStatus by remember { mutableStateOf("Idle") }
    var framesReceivedCount by remember { mutableStateOf(0) }
    var framesAnalyzedCount by remember { mutableStateOf(0) }
    val frameCounter = remember { AtomicInteger(0) }
    val analyzedCounter = remember { AtomicInteger(0) }

    var currentPrediction by remember { mutableStateOf("--") }
    var statusMessage by remember { mutableStateOf("Start camera or upload a sign image.") }
    var isErrorStatus by remember { mutableStateOf(false) }
    var confidenceScore by remember { mutableStateOf(0.0) }
    var latencyMs by remember { mutableStateOf(0L) }
    var transcript by remember { mutableStateOf("") }
    var consistencyText by remember { mutableStateOf("0/3") }
    var showDemoSimulator by remember { mutableStateOf(false) }

    val stabilizer = remember { PredictionStabilizer(requiredConsistentFrames = 3, minConfidence = 0.65) }
    val isRequestInFlight = remember { AtomicBoolean(false) }
    val analysisExecutor = remember { Executors.newSingleThreadExecutor() }
    val gson = remember { Gson() }

    DisposableEffect(Unit) {
        onDispose {
            analysisExecutor.shutdown()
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
                    previewStatus = "Permission required"
                    statusMessage = "Camera permission is required to preview and analyze signs."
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
            statusMessage = "Starting camera..."
        } else {
            isCameraRunning = false
            previewStatus = "Permission denied"
            isErrorStatus = true
            statusMessage = "Camera permission denied. Allow camera access or use Upload Image."
            Toast.makeText(context, "Camera permission is required for live sign detection.", Toast.LENGTH_SHORT).show()
        }
    }

    suspend fun runPredictionRequest(
        requestLanguage: String,
        requestEpoch: Long,
        imageBase64: String,
        source: String,
        mirrored: Boolean,
        rotationDegrees: Int
    ) {
        val started = System.currentTimeMillis()
        try {
            val api = ApiClient.getApiService(sessionManager)
            val response = api.predictSign(
                PredictRequest(
                    language = requestLanguage,
                    imageBase64 = imageBase64,
                    source = source,
                    mirrored = mirrored,
                    rotationDegrees = rotationDegrees
                )
            )
            val roundTripMs = System.currentTimeMillis() - started
            val payload: PredictResponse = response.body() ?: run {
                val rawErr = response.errorBody()?.string()
                try {
                    gson.fromJson(rawErr, PredictResponse::class.java)
                } catch (_: Exception) {
                    PredictResponse(
                        status = if (response.code() == 503) "model_unavailable" else "error",
                        error = "Server returned HTTP ${response.code()}"
                    )
                }
            }

            withContext(Dispatchers.Main) {
                if (requestEpoch != languageEpoch.get() || requestLanguage != activeLanguageState.value) {
                    return@withContext
                }
                latencyMs = if (payload.latencyMs > 0) payload.latencyMs else roundTripMs
                when (payload.status) {
                    "predicted" -> {
                        val label = payload.prediction ?: "--"
                        val confPct = if (payload.confidence <= 1.0) payload.confidence * 100.0 else payload.confidence
                        currentPrediction = label
                        confidenceScore = confPct
                        isErrorStatus = false
                        val stab = stabilizer.onPrediction(
                            label = payload.prediction,
                            confidence = if (payload.confidence > 1.0) payload.confidence / 100.0 else payload.confidence,
                            supported = payload.supported
                        )
                        consistencyText = "${stab.streakCount}/${stab.requiredFrames}"
                        statusMessage = "Detected $requestLanguage sign ($source)"
                        if (stab.acceptedToken != null) {
                            transcript = PredictionStabilizer.appendTokenToTranscript(transcript, stab.acceptedToken)
                            if (isTtsReady && sessionManager.voiceAssistant) {
                                tts?.speak(stab.acceptedToken, TextToSpeech.QUEUE_FLUSH, null, null)
                            }
                            scope.launch {
                                try {
                                    api.addTranslation(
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
                        stabilizer.onPrediction(null, 0.0, false)
                        consistencyText = "0/3"
                        currentPrediction = "--"
                        confidenceScore = 0.0
                        isErrorStatus = false
                        statusMessage = payload.message ?: "No hand detected in frame."
                    }
                    "low_confidence" -> {
                        stabilizer.onPrediction(null, payload.confidence, false)
                        consistencyText = "0/3"
                        currentPrediction = "Uncertain"
                        confidenceScore = if (payload.confidence <= 1.0) payload.confidence * 100.0 else payload.confidence
                        isErrorStatus = false
                        statusMessage = payload.message ?: "Low confidence — hold sign steady."
                    }
                    "model_unavailable" -> {
                        stabilizer.reset()
                        consistencyText = "0/3"
                        currentPrediction = "Unavailable"
                        confidenceScore = 0.0
                        isErrorStatus = true
                        statusMessage = "Sign recognition is temporarily unavailable."
                    }
                    else -> {
                        stabilizer.reset()
                        consistencyText = "0/3"
                        currentPrediction = "--"
                        confidenceScore = 0.0
                        isErrorStatus = true
                        statusMessage = payload.error ?: payload.message ?: "Unsupported or invalid input."
                    }
                }
            }
        } catch (_: Exception) {
            withContext(Dispatchers.Main) {
                if (requestEpoch != languageEpoch.get()) return@withContext
                latencyMs = System.currentTimeMillis() - started
                isErrorStatus = true
                statusMessage = "Can’t connect. Try again."
            }
        }
    }

    DisposableEffect(previewViewRef, isCameraRunning, hasCameraPermission, useFrontCamera, lifecycleOwner) {
        val pv = previewViewRef
        if (!isCameraRunning || !hasCameraPermission || pv == null) {
            previewStatus = if (!hasCameraPermission) "Permission needed" else "Idle"
            onDispose { }
        } else {
            val mainExecutor = ContextCompat.getMainExecutor(context)
            val cameraProviderFuture = ProcessCameraProvider.getInstance(context)
            var boundProvider: ProcessCameraProvider? = null
            var cancelled = false

            val streamObserver = Observer<PreviewView.StreamState> { state ->
                previewStatus = when (state) {
                    PreviewView.StreamState.STREAMING ->
                        if (useFrontCamera) "Live (Front)" else "Live (Rear)"
                    PreviewView.StreamState.IDLE -> "Starting..."
                }
            }
            pv.previewStreamState.observe(lifecycleOwner, streamObserver)

            val activeCamEpoch = cameraEpoch.incrementAndGet()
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
                        previewStatus = "$missingLabel unavailable"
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

                    val preview = Preview.Builder().build().also {
                        it.setSurfaceProvider(pv.surfaceProvider)
                    }

                    val analyzer = ImageAnalysis.Builder()
                        .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
                        .setOutputImageFormat(ImageAnalysis.OUTPUT_IMAGE_FORMAT_RGBA_8888)
                        .build()
                        .also { imageAnalysis ->
                            imageAnalysis.setAnalyzer(analysisExecutor) { imageProxy ->
                                try {
                                    val received = frameCounter.incrementAndGet()
                                    if (!isRequestInFlight.compareAndSet(false, true)) {
                                        return@setAnalyzer
                                    }
                                    val encoded = encodeImageProxyToJpegBase64(imageProxy)
                                    if (encoded == null) {
                                        isRequestInFlight.set(false)
                                        return@setAnalyzer
                                    }
                                    val analyzed = analyzedCounter.incrementAndGet()
                                    val reqLang = activeLanguageState.value
                                    val reqEpoch = languageEpoch.get()
                                    val reqCamEpoch = activeCamEpoch
                                    scope.launch(Dispatchers.IO) {
                                        try {
                                            withContext(Dispatchers.Main) {
                                                if (reqCamEpoch == cameraEpoch.get()) {
                                                    framesReceivedCount = received
                                                    framesAnalyzedCount = analyzed
                                                }
                                            }
                                            if (reqCamEpoch == cameraEpoch.get()) {
                                                runPredictionRequest(
                                                    requestLanguage = reqLang,
                                                    requestEpoch = reqEpoch,
                                                    imageBase64 = encoded,
                                                    source = "camera",
                                                    mirrored = false,
                                                    rotationDegrees = 0
                                                )
                                            }
                                        } finally {
                                            isRequestInFlight.set(false)
                                        }
                                    }
                                } finally {
                                    imageProxy.close()
                                }
                            }
                        }

                    cameraProvider.unbindAll()
                    cameraProvider.bindToLifecycle(
                        lifecycleOwner,
                        selector,
                        preview,
                        analyzer
                    )
                    previewStatus = "Bound"
                } catch (e: Exception) {
                    previewStatus = "Bind failed"
                    isErrorStatus = true
                    statusMessage = "Camera bind failed: ${e.message ?: "unknown error"}"
                }
            }, mainExecutor)

            onDispose {
                cancelled = true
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
            Toast.makeText(context, "Inference request already in flight.", Toast.LENGTH_SHORT).show()
            return@rememberLauncherForActivityResult
        }
        val reqLang = activeLanguageState.value
        val reqEpoch = languageEpoch.get()
        isErrorStatus = false
        statusMessage = "Analyzing uploaded $reqLang image..."
        scope.launch(Dispatchers.IO) {
            try {
                val b64 = encodeUriToJpegBase64(context, uri)
                if (b64 == null) {
                    withContext(Dispatchers.Main) {
                        isErrorStatus = true
                        statusMessage = "Invalid or unreadable image file."
                    }
                } else {
                    runPredictionRequest(
                        requestLanguage = reqLang,
                        requestEpoch = reqEpoch,
                        imageBase64 = b64,
                        source = "upload",
                        mirrored = false,
                        rotationDegrees = 0
                    )
                }
            } finally {
                isRequestInFlight.set(false)
            }
        }
    }

    Column(
        modifier = modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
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
                            consistencyText = "0/3"
                            currentPrediction = "--"
                            confidenceScore = 0.0
                            isErrorStatus = false
                            statusMessage = "Switched to $lang recognition"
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

        val modelBlocked = !connectionState.modelReady && connectionState.phase == BackendPhase.ERROR
        if (modelBlocked) {
            Text(
                text = if (connectionState.backendReachable) {
                    "Sign recognition is temporarily unavailable."
                } else {
                    "Can’t connect. Try again."
                },
                color = CoralRed,
                fontSize = 12.sp,
                fontWeight = FontWeight.Medium
            )
        } else if (selectedLanguage == "ASL") {
            Text(
                text = "ASL supports letters A–I and K–Y (J and Z require motion recordings).",
                color = TextMuted,
                fontSize = 12.sp
            )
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
                            scaleType = PreviewView.ScaleType.FILL_CENTER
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
                    Icon(Icons.Default.Cameraswitch, contentDescription = "Switch camera", tint = TextPrimary)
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
                    text = if (useFrontCamera) "Front • $previewStatus" else "Rear • $previewStatus",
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
                    Icon(Icons.Default.Cameraswitch, contentDescription = "Switch camera", tint = TextPrimary)
                }

                Column(
                    horizontalAlignment = Alignment.CenterHorizontally,
                    modifier = Modifier.padding(20.dp)
                ) {
                    Icon(
                        imageVector = Icons.Default.VideocamOff,
                        contentDescription = "Camera idle",
                        tint = TextMuted,
                        modifier = Modifier.size(44.dp)
                    )
                    Spacer(modifier = Modifier.height(10.dp))
                    Text(
                        text = if (!hasCameraPermission) {
                            "Camera access required — tap Start Camera or Upload Image"
                        } else {
                            "Position one or both hands inside the frame"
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
                        previewStatus = "Stopped"
                    } else if (hasCameraPermission) {
                        frameCounter.set(0)
                        analyzedCounter.set(0)
                        framesReceivedCount = 0
                        framesAnalyzedCount = 0
                        isErrorStatus = false
                        isCameraRunning = true
                        previewStatus = "Starting..."
                        statusMessage = "Camera starting for $selectedLanguage..."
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
                    text = if (isCameraRunning) "Stop Camera" else "Start Camera",
                    fontWeight = FontWeight.Bold,
                    fontSize = 14.sp
                )
            }

            OutlinedButton(
                onClick = { imagePickerLauncher.launch("image/*") },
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
                Text(text = "Upload Image", fontWeight = FontWeight.SemiBold, fontSize = 14.sp)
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
                    text = "$framesAnalyzedCount/$framesReceivedCount frames",
                    color = TextMuted,
                    fontSize = 11.sp
                )
            }
        }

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
            MetricColumn("SIGN", currentPrediction, MintPrimary, scoreFontSize)
            MetricColumn(
                "CONFIDENCE",
                if (confidenceScore > 0.0) "${String.format(Locale.US, "%.0f", confidenceScore)}%" else "--",
                TextPrimary,
                scoreFontSize
            )
            MetricColumn(
                "LATENCY",
                if (latencyMs > 0) "${latencyMs} ms" else "--",
                SecondaryBlue,
                scoreFontSize
            )
            MetricColumn("STABLE", consistencyText, TextSecondary, scoreFontSize)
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
                text = "TRANSCRIPT",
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
                    text = if (transcript.isEmpty()) "Waiting for consistent signs..." else transcript,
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
                        contentDescription = "Speak transcript",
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
                    Text("Space", fontSize = 12.sp)
                }
                OutlinedButton(
                    onClick = { if (transcript.isNotEmpty()) transcript = transcript.dropLast(1) },
                    border = androidx.compose.foundation.BorderStroke(1.dp, BorderSlate),
                    colors = ButtonDefaults.outlinedButtonColors(containerColor = SurfaceElevated, contentColor = TextPrimary),
                    modifier = Modifier.weight(1f).height(44.dp)
                ) {
                    Text("Backspace", fontSize = 12.sp)
                }
                OutlinedButton(
                    onClick = {
                        transcript = ""
                        stabilizer.reset()
                        consistencyText = "0/3"
                    },
                    border = androidx.compose.foundation.BorderStroke(1.dp, CoralRed.copy(alpha = 0.6f)),
                    colors = ButtonDefaults.outlinedButtonColors(containerColor = CoralSurface, contentColor = CoralRed),
                    modifier = Modifier.weight(1f).height(44.dp)
                ) {
                    Text("Clear", fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                }
            }
        }

        if (BuildConfig.DEBUG) {
            TextButton(onClick = { showDemoSimulator = !showDemoSimulator }) {
                Text(
                    text = if (showDemoSimulator) "Hide Offline Demo Simulator" else "Show Offline Demo Simulator (Debug Only)",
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
                                statusMessage = "Simulated demo output (not model inference)"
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

private fun encodeUriToJpegBase64(context: android.content.Context, uri: Uri): String? {
    return try {
        val bitmap = context.contentResolver.openInputStream(uri)?.use { stream ->
            BitmapFactory.decodeStream(stream)
        } ?: return null
        encodeBitmapScaled(bitmap, quality = 80)
    } catch (_: Exception) {
        null
    }
}

private fun encodeImageProxyToJpegBase64(imageProxy: ImageProxy): String? {
    return try {
        val bitmap = if (imageProxy.format == ImageFormat.JPEG) {
            val buffer = imageProxy.planes[0].buffer
            val bytes = ByteArray(buffer.remaining())
            buffer.get(bytes)
            BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
        } else {
            imageProxy.toBitmap()
        }

        val rot = imageProxy.imageInfo.rotationDegrees
        val oriented = if (rot != 0) {
            val matrix = Matrix().apply { postRotate(rot.toFloat()) }
            Bitmap.createBitmap(bitmap, 0, 0, bitmap.width, bitmap.height, matrix, true).also {
                if (it !== bitmap) bitmap.recycle()
            }
        } else {
            bitmap
        }
        encodeBitmapScaled(oriented).also {
            if (oriented !== bitmap) oriented.recycle()
        }
    } catch (_: Exception) {
        null
    }
}

private fun encodeBitmapScaled(bitmap: Bitmap, maxDim: Int = 320, quality: Int = 75): String {
    val scale = minOf(maxDim.toFloat() / bitmap.width, maxDim.toFloat() / bitmap.height, 1f)
    val scaled = if (scale < 1f) {
        Bitmap.createScaledBitmap(
            bitmap,
            (bitmap.width * scale).toInt().coerceAtLeast(1),
            (bitmap.height * scale).toInt().coerceAtLeast(1),
            true
        )
    } else {
        bitmap
    }
    val out = ByteArrayOutputStream()
    scaled.compress(Bitmap.CompressFormat.JPEG, quality, out)
    return Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP)
}
