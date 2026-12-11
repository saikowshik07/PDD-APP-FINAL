package com.example.signvisionai.ml

data class StabilizerResult(
    val candidateLabel: String?,
    val streakCount: Int,
    val requiredFrames: Int,
    val acceptedToken: String?
)

/**
 * Requires N consistent high-confidence predictions before committing a letter/sign
 * to the transcript, preventing jitter and forced guesses on uncertain frames.
 */
class PredictionStabilizer(
    private val requiredConsistentFrames: Int = 3,
    private val minConfidence: Double = 0.65,
    private val duplicateCooldownMs: Long = 1500L
) {
    private var streakLabel: String? = null
    private var streakCount: Int = 0
    private var lastAcceptedLabel: String? = null
    private var lastAcceptedAtMs: Long = 0L

    fun onPrediction(
        label: String?,
        confidence: Double,
        supported: Boolean,
        nowMs: Long = System.currentTimeMillis()
    ): StabilizerResult {
        val clean = label?.trim().orEmpty()
        if (!supported || clean.isEmpty() || confidence < minConfidence) {
            streakLabel = null
            streakCount = 0
            return StabilizerResult(
                candidateLabel = null,
                streakCount = 0,
                requiredFrames = requiredConsistentFrames,
                acceptedToken = null
            )
        }

        if (clean == streakLabel) {
            streakCount++
        } else {
            streakLabel = clean
            streakCount = 1
        }

        var accepted: String? = null
        if (streakCount >= requiredConsistentFrames) {
            val cooldownElapsed = (nowMs - lastAcceptedAtMs) >= duplicateCooldownMs
            if (clean != lastAcceptedLabel || cooldownElapsed) {
                accepted = clean
                lastAcceptedLabel = clean
                lastAcceptedAtMs = nowMs
            }
            streakCount = 0
            streakLabel = null
        }

        return StabilizerResult(
            candidateLabel = clean,
            streakCount = streakCount,
            requiredFrames = requiredConsistentFrames,
            acceptedToken = accepted
        )
    }

    fun reset() {
        streakLabel = null
        streakCount = 0
        lastAcceptedLabel = null
        lastAcceptedAtMs = 0L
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
