package com.example.signvisionai.ml

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Matrix
import com.example.signvisionai.data.api.*
import com.google.mediapipe.framework.image.BitmapImageBuilder
import com.google.mediapipe.tasks.core.BaseOptions
import com.google.mediapipe.tasks.vision.handlandmarker.HandLandmarker
import com.google.mediapipe.tasks.vision.core.RunningMode
import kotlin.math.sqrt

internal data class HandFraming(val hands: Int, val nearEdge: Boolean, val clipped: Boolean = false)

internal fun alphabetFramingIssue(language: String, framing: HandFraming): String? = when {
    framing.clipped -> "hand_clipped"
    language.equals("ASL", ignoreCase = true) && framing.hands > 1 -> "extra_hand"
    else -> null
}

internal class PhoneRecognizer(context: Context) {
    private val models = listOf("asl", "isl").associateWith { language ->
        SignClassifier.load(context.assets.open("$language.bin"), language == "asl")
    }
    private val appContext = context.applicationContext
    private val photoDetector by lazy { createDetector(RunningMode.IMAGE) }
    private var videoDetector: HandLandmarker? = null
    private var videoStream: Long? = null
    private var lastVideoTimestamp = 0L

    private fun createDetector(mode: RunningMode) = HandLandmarker.createFromOptions(
        appContext,
        HandLandmarker.HandLandmarkerOptions.builder()
            .setNumHands(2)
            .setRunningMode(mode)
            .setBaseOptions(BaseOptions.builder().setModelAssetPath("hand_landmarker.task").build())
            .build()
    )

    fun status(): ModelStatusResponse {
        val info = models.mapValues { (lang, model) ->
            ModelLanguageInfo(true, "on-device", model.labels, if (lang == "asl") listOf("J","Z") else emptyList())
        }
        return ModelStatusResponse("ready", true, supportedLanguages = listOf("ISL","ASL"), models = info)
    }

    @Synchronized
    fun predict(
        language: String, frame: Bitmap, rotationDegrees: Int, stream: Long? = null,
        reportFraming: (HandFraming) -> Unit = {}
    ): PredictResponse {
        val start = android.os.SystemClock.elapsedRealtime()
        val model = models[language.lowercase()] ?: return PredictResponse("unsupported")
        var framing = HandFraming(0, false)
        val vector = handFeatures(frame, rotationDegrees, stream) {
            framing = it
            reportFraming(it)
        } ?: return PredictResponse("no_hand")
        alphabetFramingIssue(language, framing)?.let { return PredictResponse(it) }
        val scores = model.scores(vector)
        val best = scores.indices.maxBy { scores[it] }
        val accepted = scores[best] >= 0.65
        return PredictResponse(if (accepted) "predicted" else "low_confidence",
            model.labels[best].takeIf { accepted }, scores[best], accepted, language,
            android.os.SystemClock.elapsedRealtime()-start)
    }

    @Synchronized
    fun handFeatures(
        frame: Bitmap, rotationDegrees: Int, stream: Long? = null,
        reportFraming: (HandFraming) -> Unit = {}
    ): DoubleArray? {
        val start = android.os.SystemClock.elapsedRealtime()
        val scale = minOf(1f, 640f / maxOf(frame.width, frame.height))
        val matrix = Matrix().apply {
            postRotate(rotationDegrees.toFloat())
            postScale(scale, scale)
        }
        val bitmap = Bitmap.createBitmap(frame, 0, 0, frame.width, frame.height, matrix, true)
        try {
            val image = BitmapImageBuilder(bitmap).build()
            val hands = try {
                val result = if (stream == null) {
                    photoDetector.detect(image)
                } else {
                    if (videoDetector == null || videoStream != stream) {
                        videoDetector?.close()
                        videoDetector = null
                        videoDetector = createDetector(RunningMode.VIDEO)
                        videoStream = stream
                    }
                    lastVideoTimestamp = maxOf(start, lastVideoTimestamp + 1L)
                    checkNotNull(videoDetector).detectForVideo(image, lastVideoTimestamp)
                }
                result.landmarks().sortedBy { it.first().x() }
            } finally {
                image.close()
            }
            reportFraming(HandFraming(
                hands = hands.size,
                nearEdge = hands.any { hand -> hand.any { it.x() !in 0.035f..0.965f || it.y() !in 0.035f..0.965f } },
                clipped = hands.any { hand -> hand.any { it.x() !in 0f..1f || it.y() !in 0f..1f } }
            ))
            if (hands.isEmpty()) return null
            val ratio = bitmap.height.toDouble()/bitmap.width
            val vector = DoubleArray(129)
            var maxScale = 1e-5
            for ((index, hand) in hands.withIndex()) {
                val wrist = hand.first()
                var scale = 1e-5
                for ((j,p) in hand.withIndex()) {
                    val k = index*63+j*3
                    vector[k] = (p.x()-wrist.x()).toDouble()
                    vector[k+1] = (p.y()-wrist.y())*ratio
                    vector[k+2] = (p.z()-wrist.z()).toDouble()
                    scale = maxOf(scale,sqrt(vector[k]*vector[k]+vector[k+1]*vector[k+1]+vector[k+2]*vector[k+2]))
                }
                for (k in index*63 until (index+1)*63) vector[k] /= scale
                maxScale = maxOf(maxScale,scale)
            }
            if (hands.size == 2) {
                vector[126] = (hands[1][0].x()-hands[0][0].x())/maxScale
                vector[127] = (hands[1][0].y()-hands[0][0].y())*ratio/maxScale
            }
            vector[128] = hands.size.toDouble()
            return vector
        } finally {
            if (frame !== bitmap) bitmap.recycle()
        }
    }
}
