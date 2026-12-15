package com.example.signvisionai.ml

import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class AvatarSignPosesTest {

    @Test
    fun islAndAslUseDistinctPosesAndHandArticulationForHelloAndThankYou() {
        for (phrase in listOf("Hello", "Thank you")) {
            val islPlan = TextToSignCatalog.buildPlaybackPlan(phrase, TextToSignCatalog.SignLanguage.ISL)
            val aslPlan = TextToSignCatalog.buildPlaybackPlan(phrase, TextToSignCatalog.SignLanguage.ASL)

            assertTrue(islPlan.hasPlayableSteps)
            assertTrue(aslPlan.hasPlayableSteps)

            for ((islStep, aslStep) in islPlan.steps.zip(aslPlan.steps)) {
                val islPose = AvatarSignPoses.poseForStep(islStep)
                val aslPose = AvatarSignPoses.poseForStep(aslStep)

                // Every active sign deviates from the idle rest posture
                assertNotEquals(AvatarSignPoses.idlePose(), islPose)
                assertNotEquals(AvatarSignPoses.idlePose(), aslPose)

                // ISL and ASL mappings stay strictly separate for the same token
                assertNotEquals(islPose, aslPose)
            }
        }
    }

    @Test
    fun islUsesTwoHandedConfigurationWhileAslStaysSingleHandedForH() {
        val islH = AvatarSignPoses.poseForToken(TextToSignCatalog.SignLanguage.ISL, "H")
        val aslH = AvatarSignPoses.poseForToken(TextToSignCatalog.SignLanguage.ASL, "H")

        assertTrue(islH.usesLeftHandActively)
        assertFalse(aslH.usesLeftHandActively)
        // ASL 'H' extends index + middle while curling ring + pinky individually
        assertTrue(aslH.rightHand.index.mcp < 0.2f)
        assertTrue(aslH.rightHand.middle.mcp < 0.2f)
        assertTrue(aslH.rightHand.ring.mcp > 1.0f)
        assertTrue(aslH.rightHand.pinky.mcp > 1.0f)
    }

    @Test
    fun everySupportedLetterInIslAndAslHasDistinctActivePose() {
        for (ch in TextToSignCatalog.supportedLettersFor(TextToSignCatalog.SignLanguage.ISL)) {
            assertNotEquals(
                AvatarSignPoses.idlePose(),
                AvatarSignPoses.poseForToken(TextToSignCatalog.SignLanguage.ISL, ch.toString())
            )
        }
        for (ch in TextToSignCatalog.supportedLettersFor(TextToSignCatalog.SignLanguage.ASL)) {
            assertNotEquals(
                AvatarSignPoses.idlePose(),
                AvatarSignPoses.poseForToken(TextToSignCatalog.SignLanguage.ASL, ch.toString())
            )
        }
    }
}
