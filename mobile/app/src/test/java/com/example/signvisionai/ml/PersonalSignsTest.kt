package com.example.signvisionai.ml

import org.junit.Assert.*
import org.junit.Test

class PersonalSignsTest {
    private fun sample(offset: Double, hands: Int = 1) =
        DoubleArray(129) { if (it == 128) hands.toDouble() else offset }

    private fun saved(phrase: String, offset: Double) =
        PersonalSign(phrase, listOf(sample(offset), sample(offset + 0.01), sample(offset - 0.01)))

    @Test
    fun matchesNearbySamplesAndRejectsUnknownGestures() {
        val signs = listOf(saved("Please type your reply", 0.1), saved("One moment", 0.6))
        assertEquals("Please type your reply", PersonalSigns.match(signs, sample(0.14)))
        assertNull(PersonalSigns.match(signs, sample(0.32)))
        assertNull(PersonalSigns.match(signs, sample(0.1, hands = 2)))
    }

    @Test
    fun suppressesAmbiguousMatchesAndRejectsConflictingTrainingSamples() {
        val signs = listOf(saved("One moment", 0.1), saved("Please repeat", 0.16))
        assertNull(PersonalSigns.match(signs, sample(0.13)))
        assertTrue(PersonalSigns.tooSimilar(signs, sample(0.13)))
        assertFalse(PersonalSigns.consistent(listOf(sample(0.1)), sample(0.5)))
        assertTrue(PersonalSigns.consistent(listOf(sample(0.1)), sample(0.13)))
    }
}
