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
    fun confirmsAcrossOneUncertainFrameWithoutShowingAnEarlyLetter() {
        val stabilizer = PredictionStabilizer()
        assertNull(stabilizer.onPrediction("A", 0.9, true, 100L).candidateLabel)
        assertNull(stabilizer.onPrediction("A", 0.4, true, 200L).candidateLabel)
        assertNull(stabilizer.onPrediction("A", 0.9, true, 300L).candidateLabel)
        assertEquals("A", stabilizer.onPrediction("A", 0.9, true, 400L).acceptedToken)
    }

    @Test
    fun ignoresStaleVotes() {
        val stabilizer = PredictionStabilizer()
        stabilizer.onPrediction("A", 0.9, true, 100L)
        stabilizer.onPrediction("A", 0.9, true, 200L)
        assertNull(stabilizer.onPrediction("A", 0.9, true, 2_000L).acceptedToken)
    }

    @Test
    fun heldLetterDoesNotRepeatUntilHandLeavesForThreeFrames() {
        val stabilizer = PredictionStabilizer()
        for (i in 1L..3L) stabilizer.onPrediction("C", 0.9, true, i * 100)
        for (i in 4L..25L) {
            assertNull(stabilizer.onPrediction("C", 0.9, true, i * 100).acceptedToken)
        }
        for (i in 26L..28L) stabilizer.onPrediction(null, 0.0, false, i * 100, handPresent = false)
        for (i in 29L..30L) assertNull(stabilizer.onPrediction("C", 0.9, true, i * 100).acceptedToken)
        assertEquals("C", stabilizer.onPrediction("C", 0.9, true, 3_100L).acceptedToken)
    }

    @Test
    fun doesNotCombineVotesAcrossDifferentSigns() {
        val stabilizer = PredictionStabilizer()
        stabilizer.onPrediction("A", 0.9, true, 100L)
        stabilizer.onPrediction("A", 0.9, true, 200L)
        stabilizer.onPrediction("S", 0.9, true, 300L)
        assertNull(stabilizer.onPrediction("A", 0.9, true, 400L).acceptedToken)
        assertNull(stabilizer.onPrediction("A", 0.9, true, 500L).acceptedToken)
        assertEquals("A", stabilizer.onPrediction("A", 0.9, true, 600L).acceptedToken)
    }

    @Test
    fun losingTheHandDiscardsVotesFromBeforeItLeft() {
        val stabilizer = PredictionStabilizer()
        stabilizer.onPrediction("C", 0.9, true, 100L)
        stabilizer.onPrediction("C", 0.9, true, 200L)
        stabilizer.onPrediction(null, 0.0, false, 300L, handPresent = false)
        assertNull(stabilizer.onPrediction("C", 0.9, true, 400L).acceptedToken)
        assertNull(stabilizer.onPrediction("C", 0.9, true, 500L).acceptedToken)
        assertEquals("C", stabilizer.onPrediction("C", 0.9, true, 600L).acceptedToken)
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
