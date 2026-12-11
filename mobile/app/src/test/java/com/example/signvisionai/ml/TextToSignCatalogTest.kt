package com.example.signvisionai.ml

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class TextToSignCatalogTest {

    @Test
    fun buildsDistinctIslAndAslFingerspellingPlansForHello() {
        val isl = TextToSignCatalog.buildPlaybackPlan("Hello", TextToSignCatalog.SignLanguage.ISL)
        val asl = TextToSignCatalog.buildPlaybackPlan("Hello", TextToSignCatalog.SignLanguage.ASL)

        assertEquals(listOf("Hello"), isl.missingWordMotionAssets)
        assertEquals(listOf("Hello"), asl.missingWordMotionAssets)
        assertEquals(listOf("H", "E", "L", "L", "O"), isl.steps.map { it.token })
        assertEquals(listOf("H", "E", "L", "L", "O"), asl.steps.map { it.token })
        assertTrue(isl.steps.all { it.assetPath.startsWith("sign_media/isl/") && !it.isVerifiedMotion })
        assertTrue(asl.steps.all { it.assetPath.startsWith("sign_media/asl/") && !it.isVerifiedMotion })
    }

    @Test
    fun marksAslJAndZUnsupportedWhileSupportingIslJAndZ() {
        val asl = TextToSignCatalog.buildPlaybackPlan("Jazz", TextToSignCatalog.SignLanguage.ASL)
        val isl = TextToSignCatalog.buildPlaybackPlan("Jazz", TextToSignCatalog.SignLanguage.ISL)

        assertEquals(listOf("A"), asl.steps.map { it.token })
        assertEquals(listOf('J', 'Z'), asl.unsupportedCharacters)

        assertEquals(listOf("J", "A", "Z", "Z"), isl.steps.map { it.token })
        assertTrue(isl.unsupportedCharacters.isEmpty())
    }

    @Test
    fun reportsUnsupportedWhenOnlyUnsupportedTokensAreEntered() {
        val plan = TextToSignCatalog.buildPlaybackPlan("J Z 9", TextToSignCatalog.SignLanguage.ASL)
        assertFalse(plan.hasPlayableSteps)
        assertEquals(listOf('J', 'Z', '9'), plan.unsupportedCharacters)
    }
}
