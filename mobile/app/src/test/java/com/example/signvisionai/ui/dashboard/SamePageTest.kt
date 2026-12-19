package com.example.signvisionai.ui.dashboard

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class SamePageTest {
    @Test
    fun highlightsMeaningfulDifferencesWithoutFlaggingFormatting() {
        assertTrue(samePageDetailsMatch(" Room  B204 ", "room B204"))
        assertTrue(samePageDetailsMatch("Friday", "FRIDAY"))
        assertFalse(samePageDetailsMatch("3:30 PM", "2:30 PM"))
        assertFalse(samePageDetailsMatch("", "Room B204"))
    }
}
