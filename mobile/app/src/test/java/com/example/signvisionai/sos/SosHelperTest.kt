package com.example.signvisionai.sos

import com.example.signvisionai.data.api.Contact
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class SosHelperTest {

    @Test
    fun validatesInternationalCountryCodeNumbers() {
        assertEquals("+919876543210", SosHelper.normalizeE164Phone("+91 98765-43210"))
        assertEquals("+14155550123", SosHelper.normalizeE164Phone("+1 (415) 555-0123"))
        assertNull(SosHelper.normalizeE164Phone("9876543210"))
        assertNull(SosHelper.normalizeE164Phone("100"))
        assertNull(SosHelper.normalizeE164Phone("+012345678"))
        assertNull(SosHelper.normalizeE164Phone("   "))
    }

    @Test
    fun prioritizesValidPriorityContactOverFallbackNumbers() {
        val contacts = listOf(
            Contact("1", "u", "LocalPolice", "100", "Official", priority = true),
            Contact("2", "u", "Mom", "+91 99887 76655", "Family", priority = false),
            Contact("3", "u", "Sibling", "+91 91234 56789", "Family", priority = true)
        )
        val picked = SosHelper.selectPrimaryEmergencyContact(contacts)
        assertEquals("Sibling", picked?.name)
        assertEquals("+91 91234 56789", picked?.phone)
    }

    @Test
    fun buildsTestModeAndOptInLocationMessageAndWhatsAppUrl() {
        val withoutLoc = SosHelper.buildSosMessage(
            isTestMode = true,
            includeLocationLink = false,
            locationUrl = "https://maps.google.com/?q=12.971600,77.594600"
        )
        assertTrue(withoutLoc.startsWith("[TEST] I need help."))
        assertFalse(withoutLoc.contains("maps.google.com"))

        val withLoc = SosHelper.buildSosMessage(
            isTestMode = true,
            includeLocationLink = true,
            locationUrl = "https://maps.google.com/?q=12.971600,77.594600"
        )
        assertTrue(withLoc.contains("My location: https://maps.google.com/?q=12.971600,77.594600"))

        val waUrl = SosHelper.buildWhatsAppUrl("+91 98765 43210", withoutLoc)
        assertTrue(waUrl.startsWith("https://wa.me/919876543210?text="))
        assertTrue(waUrl.contains("%5BTEST%5D"))
    }
}
