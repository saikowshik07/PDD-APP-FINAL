package com.example.signvisionai.ml

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class PredictionStabilizerTest {

    @Test
    fun requiresConsistentFramesBeforeAcceptingLetter() {
        val stabilizer = PredictionStabilizer(requiredConsistentFrames = 3, minConfidence = 0.65)

        assertNull(stabilizer.onPrediction("A", 0.90, supported = true, nowMs = 100L).acceptedToken)
        assertNull(stabilizer.onPrediction("A", 0.91, supported = true, nowMs = 200L).acceptedToken)
        val third = stabilizer.onPrediction("A", 0.92, supported = true, nowMs = 300L)
        assertEquals("A", third.acceptedToken)
    }

    @Test
    fun resetsStreakOnLowConfidenceOrUnsupportedFrame() {
        val stabilizer = PredictionStabilizer(requiredConsistentFrames = 3, minConfidence = 0.65)

        stabilizer.onPrediction("B", 0.85, supported = true, nowMs = 100L)
        stabilizer.onPrediction("B", 0.88, supported = true, nowMs = 200L)
        // Low confidence frame breaks streak — no forced guess
        val low = stabilizer.onPrediction("B", 0.40, supported = true, nowMs = 300L)
        assertNull(low.acceptedToken)
        assertEquals(0, low.streakCount)

        // Unsupported sign breaks streak
        stabilizer.onPrediction("J", 0.95, supported = false, nowMs = 400L)
        assertNull(stabilizer.onPrediction("B", 0.90, supported = true, nowMs = 500L).acceptedToken)
    }

    @Test
    fun suppressesImmediateDuplicateWithinCooldown() {
        val stabilizer = PredictionStabilizer(
            requiredConsistentFrames = 2,
            minConfidence = 0.65,
            duplicateCooldownMs = 1500L
        )

        stabilizer.onPrediction("C", 0.9, supported = true, nowMs = 100L)
        assertEquals("C", stabilizer.onPrediction("C", 0.9, supported = true, nowMs = 200L).acceptedToken)

        stabilizer.onPrediction("C", 0.9, supported = true, nowMs = 400L)
        assertNull(stabilizer.onPrediction("C", 0.9, supported = true, nowMs = 600L).acceptedToken)

        stabilizer.onPrediction("C", 0.9, supported = true, nowMs = 1800L)
        assertEquals("C", stabilizer.onPrediction("C", 0.9, supported = true, nowMs = 1900L).acceptedToken)
    }

    @Test
    fun appendTokenFormatsLettersAndWordsCleanly() {
        var text = ""
        text = PredictionStabilizer.appendTokenToTranscript(text, "H")
        text = PredictionStabilizer.appendTokenToTranscript(text, "I")
        assertEquals("HI", text)

        text = PredictionStabilizer.appendTokenToTranscript(text, "Hello")
        assertEquals("HI Hello", text)
    }
}
