package com.example.signvisionai.ui.dashboard

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Test

class DashboardNavigationTest {

    @Test
    fun legacyOrRemovedLearningRoutesFallbackSafelyToHome() {
        assertEquals(DashboardTab.HOME, DashboardTab.fromRouteOrDefault("LEARNING"))
        assertEquals(DashboardTab.HOME, DashboardTab.fromRouteOrDefault("learning"))
        assertEquals(DashboardTab.HOME, DashboardTab.fromRouteOrDefault("study_hub"))
        assertEquals(DashboardTab.HOME, DashboardTab.fromRouteOrDefault("TOOLS"))
        assertEquals(DashboardTab.HOME, DashboardTab.fromRouteOrDefault(null))
        assertEquals(DashboardTab.SIGN_TO_TEXT, DashboardTab.fromRouteOrDefault("SIGN_TO_TEXT"))
        assertEquals(DashboardTab.TEXT_TO_SIGN, DashboardTab.fromRouteOrDefault("TEXT_TO_SIGN"))
        assertEquals(DashboardTab.SOS, DashboardTab.fromRouteOrDefault("SOS"))
        assertEquals(DashboardTab.SETTINGS, DashboardTab.fromRouteOrDefault("SETTINGS"))
    }

    @Test
    fun learningTabIsRemovedFromDashboardTabs() {
        assertFalse(DashboardTab.entries.any { it.name.contains("LEARNING", ignoreCase = true) })
        assertFalse(DashboardTab.entries.any { it.title.contains("Study", ignoreCase = true) })
        assertFalse(DashboardTab.entries.any { it.title.contains("Learn", ignoreCase = true) })
    }
}
