package com.example.signvisionai.ml

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class AlphabetFramingTest {
    @Test
    fun ignoresClippedHandsAndRejectsAdditionalHandsOnlyInAsl() {
        assertEquals("hand_clipped", alphabetFramingIssue("ASL", HandFraming(1, true, true)))
        assertEquals("extra_hand", alphabetFramingIssue("ASL", HandFraming(2, false)))
        assertNull(alphabetFramingIssue("ISL", HandFraming(2, false)))
        assertNull(alphabetFramingIssue("ASL", HandFraming(1, true)))
    }
}
