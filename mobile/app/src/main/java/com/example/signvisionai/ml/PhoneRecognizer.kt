package com.example.signvisionai.ml

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Matrix
import android.util.Base64
import com.example.signvisionai.data.api.*
import com.google.mediapipe.framework.image.BitmapImageBuilder
import com.google.mediapipe.tasks.core.BaseOptions
import com.google.mediapipe.tasks.vision.handlandmarker.HandLandmarker
import kotlin.math.sqrt

internal class PhoneRecognizer(context: Context) {
    private val models = listOf("asl", "isl").associateWith { language ->
        SignClassifier.load(context.assets.open("$language.bin"), language == "asl")
    }
    private val detector = HandLandmarker.createFromOptions(context,
        HandLandmarker.HandLandmarkerOptions.builder().setNumHands(2)
            .setBaseOptions(BaseOptions.builder().setModelAssetPath("hand_landmarker.task").build()).build())

    fun status(): ModelStatusResponse {
        val info = models.mapValues { (lang, model) ->
            ModelLanguageInfo(true, "on-device", model.labels, if (lang == "asl") listOf("J","Z") else emptyList())
        }
        return ModelStatusResponse("ready", true, supportedLanguages = listOf("ISL","ASL"), models = info)
    }

    @Synchronized fun predict(request: PredictRequest): PredictResponse {
        val start = android.os.SystemClock.elapsedRealtime()
        val model = models[request.language.lowercase()] ?: return PredictResponse("unsupported")
        val bytes = Base64.decode(requireNotNull(request.imageBase64).substringAfter(','), Base64.DEFAULT)
        val decoded = requireNotNull(BitmapFactory.decodeByteArray(bytes,0,bytes.size))
        val matrix = Matrix().apply {
            postRotate(request.rotationDegrees.toFloat())
            if (request.mirrored) postScale(-1f,1f)
        }
        val bitmap = Bitmap.createBitmap(decoded,0,0,decoded.width,decoded.height,matrix,true)
        try {
            val image = BitmapImageBuilder(bitmap).build()
            val hands = try { detector.detect(image).landmarks().sortedBy { it.first().x() } }
                        finally { image.close() }
            if (hands.isEmpty()) return PredictResponse("no_hand")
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
            val scores = model.scores(vector)
            val best = scores.indices.maxBy { scores[it] }
            val accepted = scores[best] >= 0.65
            return PredictResponse(if (accepted) "predicted" else "low_confidence",
                model.labels[best].takeIf { accepted }, scores[best], accepted, request.language,
                android.os.SystemClock.elapsedRealtime()-start)
        } finally {
            bitmap.recycle()
            if (decoded !== bitmap) decoded.recycle()
        }
    }
}
