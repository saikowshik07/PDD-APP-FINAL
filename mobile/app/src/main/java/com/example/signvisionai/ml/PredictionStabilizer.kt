package com.example.signvisionai.ml

data class StabilizerResult(
    val candidateLabel: String?,
    val streakCount: Int,
    val requiredFrames: Int,
    val acceptedToken: String?
)

/** Confirms a letter only when it agrees with recent, confident observations. */
class PredictionStabilizer(
    private val requiredConsistentFrames: Int = 3,
    private val minConfidence: Double = 0.65,
    private val maxObservationAgeMs: Long = 1_500L
) {
    private data class Observation(val label: String?, val timeMs: Long)

    private val observations = ArrayDeque<Observation>()
    private var lastAcceptedLabel: String? = null
    private var framesWithoutHand = 0

    fun onPrediction(
        label: String?,
        confidence: Double,
        supported: Boolean,
        nowMs: Long = System.nanoTime() / 1_000_000L,
        handPresent: Boolean = true
    ): StabilizerResult {
        if (!handPresent) {
            observations.clear()
            framesWithoutHand++
            if (framesWithoutHand >= requiredConsistentFrames) reset()
        } else {
            framesWithoutHand = 0
        }

        val candidate = label?.trim()?.takeIf {
            handPresent && supported && it.isNotEmpty() && confidence.isFinite() && confidence >= minConfidence
        }
        val windowSize = if (requiredConsistentFrames >= 3) requiredConsistentFrames + 1 else requiredConsistentFrames
        while (observations.isNotEmpty() &&
            (observations.size >= windowSize || nowMs - observations.first().timeMs > maxObservationAgeMs)
        ) {
            observations.removeFirst()
        }
        if (candidate != null && observations.any { it.label != null && it.label != candidate }) {
            observations.clear()
        }
        observations.addLast(Observation(candidate, nowMs))
        val matches = candidate?.let { letter -> observations.count { it.label == letter } } ?: 0
        val confirmed = candidate?.takeIf { matches >= requiredConsistentFrames }
        val accepted = confirmed?.takeUnless { it == lastAcceptedLabel }
        if (accepted != null) lastAcceptedLabel = accepted

        return StabilizerResult(confirmed, matches, requiredConsistentFrames, accepted)
    }

    fun reset() {
        observations.clear()
        lastAcceptedLabel = null
        framesWithoutHand = 0
    }

    companion object {
        fun appendTokenToTranscript(current: String, token: String): String {
            val cleanToken = token.trim()
            if (cleanToken.isEmpty()) return current
            return if (cleanToken.length == 1) {
                current + cleanToken
            } else {
                if (current.isEmpty() || current.endsWith(" ")) current + cleanToken else "$current $cleanToken"
            }
        }
    }
}
