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
import com.example.signvisionai.data.api.PredictRequest
import com.example.signvisionai.data.api.PredictResponse
import com.example.signvisionai.data.api.TranslationRequest
import com.example.signvisionai.data.local.SessionManager
import com.example.signvisionai.ml.PredictionStabilizer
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

    var isCameraRunning by remember { mutableStateOf(false) }
    var useFrontCamera by remember { mutableStateOf(true) }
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
    var confidenceScore by remember { mutableStateOf(0.0) }
    var latencyMs by remember { mutableStateOf(0L) }
    var transcript by remember { mutableStateOf("") }
    var consistencyText by remember { mutableStateOf("0/3") }
    var showDemoSimulator by remember { mutableStateOf(false) }

    val stabilizer = remember { PredictionStabilizer(requiredConsistentFrames = 3, minConfidence = 0.65) }
    val isRequestInFlight = remember { AtomicBoolean(false) }
    val analysisExecutor = remember { Executors.newSingleThreadExecutor() }
    val gson = remember { Gson() }

    var previewViewRef by remember { mutableStateOf<PreviewView?>(null) }

    val isLargeFont = sessionManager.largeText
    val isHighContrast = sessionManager.highContrast
    val textFontSize = if (isLargeFont) 20.sp else 15.sp
    val scoreFontSize = if (isLargeFont) 16.sp else 13.sp
    val captionFontSize = if (isLargeFont) 14.sp else 12.sp
    val cardBg = if (isHighContrast) Color.Black else Color(0xFF1E293B)
    val neonBlue = Color(0xFF38BDF8)
    val neonPurple = Color(0xFFC084FC)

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

    // Re-sync camera permission whenever returning from system Settings or background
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
            statusMessage = "Starting camera..."
        } else {
            isCameraRunning = false
            previewStatus = "Permission denied"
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
                        statusMessage = payload.message ?: "No hand detected in frame."
                    }
                    "low_confidence" -> {
                        stabilizer.onPrediction(null, payload.confidence, false)
                        consistencyText = "0/3"
                        currentPrediction = "Uncertain"
                        confidenceScore = if (payload.confidence <= 1.0) payload.confidence * 100.0 else payload.confidence
                        statusMessage = payload.message ?: "Low confidence — hold sign steady."
                    }
                    "model_unavailable" -> {
                        stabilizer.reset()
                        consistencyText = "0/3"
                        currentPrediction = "Unavailable"
                        confidenceScore = 0.0
                        statusMessage = payload.error ?: "Backend inference models not loaded."
                    }
                    else -> {
                        stabilizer.reset()
                        consistencyText = "0/3"
                        currentPrediction = "--"
                        confidenceScore = 0.0
                        statusMessage = payload.error ?: payload.message ?: "Unsupported or invalid input."
                    }
                }
            }
        } catch (e: Exception) {
            withContext(Dispatchers.Main) {
                if (requestEpoch != languageEpoch.get()) return@withContext
                latencyMs = System.currentTimeMillis() - started
                statusMessage = "Request failed: ${e.message ?: "unable to reach backend"}"
            }
        }
    }

    // Bind & unbind CameraX cleanly whenever camera toggle, permission, lens, or screen lifecycle changes.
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
                        if (useFrontCamera) "Live (Front)" else "Live (Back)"
                    PreviewView.StreamState.IDLE -> "Starting surface..."
                    null -> previewStatus
                }
            }
            pv.previewStreamState.observe(lifecycleOwner, streamObserver)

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
                    val selector = when {
                        cameraProvider.hasCamera(preferredSelector) -> preferredSelector
                        cameraProvider.hasCamera(CameraSelector.DEFAULT_BACK_CAMERA) -> {
                            useFrontCamera = false
                            CameraSelector.DEFAULT_BACK_CAMERA
                        }
                        cameraProvider.hasCamera(CameraSelector.DEFAULT_FRONT_CAMERA) -> {
                            useFrontCamera = true
                            CameraSelector.DEFAULT_FRONT_CAMERA
                        }
                        else -> {
                            previewStatus = "Unavailable"
                            statusMessage = "No camera hardware available on this device."
                            isCameraRunning = false
                            return@addListener
                        }
                    }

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
                                    scope.launch(Dispatchers.IO) {
                                        try {
                                            withContext(Dispatchers.Main) {
                                                framesReceivedCount = received
                                                framesAnalyzedCount = analyzed
                                            }
                                            // ImageAnalysis delivers unmirrored frames and encodeImageProxyToJpegBase64 applies rotation.
                                            runPredictionRequest(
                                                requestLanguage = reqLang,
                                                requestEpoch = reqEpoch,
                                                imageBase64 = encoded,
                                                source = "camera",
                                                mirrored = false,
                                                rotationDegrees = 0
                                            )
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
        statusMessage = "Uploading image to $reqLang pipeline..."
        scope.launch(Dispatchers.IO) {
            try {
                val b64 = encodeUriToJpegBase64(context, uri)
                if (b64 == null) {
                    withContext(Dispatchers.Main) {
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
        // Language selector + model availability summary
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            verticalAlignment = Alignment.CenterVertically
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
                            statusMessage = "Switched to $lang recognition"
                        }
                    },
                    colors = ButtonDefaults.buttonColors(
                        containerColor = if (selected) neonBlue else cardBg
                    ),
                    shape = RoundedCornerShape(10.dp),
                    modifier = Modifier.weight(1f)
                ) {
                    Text(
                        text = lang,
                        color = Color.White,
                        fontWeight = FontWeight.Bold
                    )
                }
            }
        }

        val supportedForLang = connectionState.supportedLabels[selectedLanguage.lowercase()].orEmpty()
        val unsupportedForLang = connectionState.unsupportedLabels[selectedLanguage.lowercase()].orEmpty()
        Text(
            text = if (connectionState.modelReady && supportedForLang.isNotEmpty()) {
                "$selectedLanguage labels ready (${supportedForLang.size})" +
                    if (unsupportedForLang.isNotEmpty()) " • Unsupported: ${unsupportedForLang.joinToString(", ")}" else ""
            } else {
                "$selectedLanguage model status: ${connectionState.statusLabel} (no forced guesses; ASL J/Z require motion recordings)"
            },
            color = if (connectionState.modelReady) Color(0xFF10B981) else Color(0xFFFBBF24),
            fontSize = 11.sp
        )

        // Camera preview box — TextureView COMPATIBLE mode works reliably inside scrollable Compose containers
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(260.dp)
                .clip(RoundedCornerShape(16.dp))
                .border(2.dp, neonBlue, RoundedCornerShape(16.dp))
                .background(Color.Black),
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

                Text(
                    text = previewStatus,
                    color = Color.White,
                    fontSize = 11.sp,
                    modifier = Modifier
                        .align(Alignment.TopStart)
                        .padding(8.dp)
                        .background(Color.Black.copy(alpha = 0.65f), RoundedCornerShape(6.dp))
                        .padding(horizontal = 8.dp, vertical = 4.dp)
                )

                IconButton(
                    onClick = { useFrontCamera = !useFrontCamera },
                    modifier = Modifier
                        .align(Alignment.TopEnd)
                        .padding(8.dp)
                        .background(Color.Black.copy(alpha = 0.65f), RoundedCornerShape(8.dp))
                ) {
                    Icon(Icons.Default.Cameraswitch, contentDescription = "Switch camera", tint = Color.White)
                }
            } else {
                previewViewRef = null
                Column(
                    horizontalAlignment = Alignment.CenterHorizontally,
                    modifier = Modifier.padding(16.dp)
                ) {
                    Icon(
                        imageVector = Icons.Default.VideocamOff,
                        contentDescription = "Camera idle",
                        tint = Color.Gray,
                        modifier = Modifier.size(48.dp)
                    )
                    Spacer(modifier = Modifier.height(8.dp))
                    Text(
                        text = if (!hasCameraPermission) {
                            "Camera permission required — tap Start Camera or Upload Image"
                        } else {
                            "Camera idle — tap Start Camera or Upload Image"
                        },
                        color = Color.Gray,
                        textAlign = TextAlign.Center,
                        fontSize = captionFontSize
                    )
                }
            }
        }

        // Camera + Upload controls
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
                        isCameraRunning = true
                        previewStatus = "Starting..."
                        statusMessage = "Camera starting for $selectedLanguage..."
                    } else {
                        permissionLauncher.launch(Manifest.permission.CAMERA)
                    }
                },
                colors = ButtonDefaults.buttonColors(
                    containerColor = if (isCameraRunning) Color(0xFFEF4444) else neonBlue
                ),
                shape = RoundedCornerShape(10.dp),
                modifier = Modifier.weight(1f)
            ) {
                Icon(
                    imageVector = if (isCameraRunning) Icons.Default.VideocamOff else Icons.Default.Videocam,
                    contentDescription = null,
                    modifier = Modifier.size(18.dp)
                )
                Spacer(modifier = Modifier.width(6.dp))
                Text(text = if (isCameraRunning) "Stop Camera" else "Start Camera", fontSize = 13.sp)
            }

            OutlinedButton(
                onClick = { imagePickerLauncher.launch("image/*") },
                shape = RoundedCornerShape(10.dp),
                modifier = Modifier.weight(1f)
            ) {
                Icon(Icons.Default.Upload, contentDescription = null, tint = neonPurple, modifier = Modifier.size(18.dp))
                Spacer(modifier = Modifier.width(6.dp))
                Text(text = "Upload Image", color = Color.White, fontSize = 13.sp)
            }
        }

        // Preview vs Analysis vs Inference diagnostic summary
        Text(
            text = "Preview: $previewStatus • Frames seen: $framesReceivedCount • Sent to model: $framesAnalyzedCount",
            color = Color(0xFF94A3B8),
            fontSize = 11.sp
        )

        // Metrics card
        ElevatedCard(
            colors = CardDefaults.elevatedCardColors(containerColor = cardBg),
            shape = RoundedCornerShape(12.dp),
            modifier = Modifier.fillMaxWidth()
        ) {
            Row(
                horizontalArrangement = Arrangement.SpaceAround,
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(12.dp)
            ) {
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    Text(text = "SIGN", color = Color.Gray, fontSize = 11.sp)
                    Text(text = currentPrediction, color = neonBlue, fontWeight = FontWeight.Bold, fontSize = scoreFontSize)
                }
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    Text(text = "CONFIDENCE", color = Color.Gray, fontSize = 11.sp)
                    Text(
                        text = if (confidenceScore > 0.0) "${String.format(Locale.US, "%.1f", confidenceScore)}%" else "--",
                        color = Color.White,
                        fontWeight = FontWeight.Bold,
                        fontSize = scoreFontSize
                    )
                }
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    Text(text = "LATENCY", color = Color.Gray, fontSize = 11.sp)
                    Text(
                        text = if (latencyMs > 0) "${latencyMs} ms" else "--",
                        color = neonPurple,
                        fontWeight = FontWeight.Bold,
                        fontSize = scoreFontSize
                    )
                }
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    Text(text = "STABLE", color = Color.Gray, fontSize = 11.sp)
                    Text(text = consistencyText, color = Color.LightGray, fontWeight = FontWeight.Bold, fontSize = scoreFontSize)
                }
            }
        }

        Text(text = statusMessage, color = Color.LightGray, fontSize = captionFontSize)

        // Stabilized Transcript box
        ElevatedCard(
            colors = CardDefaults.elevatedCardColors(containerColor = cardBg),
            shape = RoundedCornerShape(12.dp),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(text = "STABILIZED TRANSCRIPT", color = Color.Gray, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = if (transcript.isEmpty()) "Waiting for consistent predictions..." else transcript,
                        color = if (transcript.isEmpty()) Color.Gray else Color.White,
                        fontSize = textFontSize,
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
                        Icon(Icons.Default.PlayArrow, contentDescription = "Speak transcript", tint = neonBlue)
                    }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedButton(onClick = { transcript += " " }, modifier = Modifier.weight(1f)) {
                        Text("Space", color = Color.White, fontSize = 12.sp)
                    }
                    OutlinedButton(
                        onClick = { if (transcript.isNotEmpty()) transcript = transcript.dropLast(1) },
                        modifier = Modifier.weight(1f)
                    ) {
                        Text("Backspace", color = Color.White, fontSize = 12.sp)
                    }
                    OutlinedButton(
                        onClick = {
                            transcript = ""
                            stabilizer.reset()
                            consistencyText = "0/3"
                        },
                        modifier = Modifier.weight(1f)
                    ) {
                        Text("Clear", color = Color(0xFFEF4444), fontSize = 12.sp)
                    }
                }
            }
        }

        if (BuildConfig.DEBUG) {
            TextButton(onClick = { showDemoSimulator = !showDemoSimulator }) {
                Text(
                    text = if (showDemoSimulator) "Hide Offline Demo Simulator" else "Show Offline Demo Simulator (Debug Only)",
                    color = Color.Gray,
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
                                statusMessage = "Simulated demo output (not model inference)"
                                transcript = PredictionStabilizer.appendTokenToTranscript(transcript, demo)
                            },
                            colors = ButtonDefaults.buttonColors(containerColor = cardBg),
                            modifier = Modifier.weight(1f)
                        ) {
                            Text(demo, fontSize = 11.sp, color = Color.White)
                        }
                    }
                }
            }
        }
    }
}

private fun encodeUriToJpegBase64(context: android.content.Context, uri: Uri): String? {
    return try {
        val bitmap = context.contentResolver.openInputStream(uri)?.use { stream ->
            BitmapFactory.decodeStream(stream)
        } ?: return null
        encodeBitmapScaled(bitmap)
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
            // CameraX 1.3+ ImageProxy.toBitmap() supports RGBA_8888 and YUV_420_888 cleanly with stride handling.
            imageProxy.toBitmap()
        }

        val rot = imageProxy.imageInfo.rotationDegrees
        val oriented = if (rot != 0) {
            val matrix = Matrix().apply { postRotate(rot.toFloat()) }
            Bitmap.createBitmap(bitmap, 0, 0, bitmap.width, bitmap.height, matrix, true)
        } else {
            bitmap
        }
        encodeBitmapScaled(oriented)
    } catch (_: Exception) {
        null
    }
}

private fun encodeBitmapScaled(bitmap: Bitmap, maxDim: Int = 320): String {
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
    scaled.compress(Bitmap.CompressFormat.JPEG, 75, out)
    return Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP)
}
