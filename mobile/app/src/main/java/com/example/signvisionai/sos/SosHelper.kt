package com.example.signvisionai.sos

import android.Manifest
import android.annotation.SuppressLint
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.location.Location
import android.location.LocationManager
import android.location.LocationListener
import android.os.Looper
import android.os.SystemClock
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withTimeoutOrNull
import kotlin.coroutines.resume
import android.net.Uri
import androidx.core.content.ContextCompat
import com.example.signvisionai.data.api.Contact
import java.net.URLEncoder
import java.nio.charset.StandardCharsets
import java.util.Locale

object SosHelper {

    const val DEFAULT_SOS_MESSAGE = "I need help. Please contact me as soon as possible."
    const val WHATSAPP_OPENED_STATUS = "WhatsApp opened. Tap Send to share your SOS."

    sealed class WhatsAppLaunchResult {
        data class Opened(val targetApp: String, val url: String) : WhatsAppLaunchResult()
        data class Failed(val reason: String, val url: String) : WhatsAppLaunchResult()
    }

    /**
     * Validates and normalizes an international phone number with explicit country code (E.164).
     * Rejects local numbers without '+' or invalid short/malformed numbers.
     */
    fun normalizeE164Phone(raw: String?): String? {
        if (raw.isNullOrBlank()) return null
        val trimmed = raw.trim()
        val compact = trimmed.replace(Regex("[\\s\\-().]"), "")
        if (!compact.startsWith("+")) return null
        val digits = compact.substring(1)
        if (!digits.matches(Regex("^[1-9][0-9]{7,14}$"))) return null
        return "+$digits"
    }

    /**
     * Picks the primary SOS recipient: first priority contact with valid E.164 phone,
     * otherwise the first contact with valid E.164 phone, otherwise null.
     */
    fun selectPrimaryEmergencyContact(contacts: List<Contact>): Contact? {
        val validContacts = contacts.filter { normalizeE164Phone(it.phone) != null }
        return validContacts.firstOrNull { it.priority } ?: validContacts.firstOrNull()
    }

    fun buildSosMessage(
        isTestMode: Boolean,
        includeLocationLink: Boolean,
        locationUrl: String?
    ): String {
        val prefix = if (isTestMode) "[TEST] " else ""
        val base = "$prefix$DEFAULT_SOS_MESSAGE"
        return if (includeLocationLink && !locationUrl.isNullOrBlank()) {
            "$base\nMy location: $locationUrl"
        } else {
            base
        }
    }

    fun buildWhatsAppUrl(validE164Phone: String, message: String): String {
        val normalized = normalizeE164Phone(validE164Phone)
            ?: throw IllegalArgumentException("Phone number must include country code (e.g. +919876543210)")
        val digitsOnly = normalized.removePrefix("+")
        val encodedText = URLEncoder.encode(message, StandardCharsets.UTF_8.name()).replace("+", "%20")
        return "https://wa.me/$digitsOnly?text=$encodedText"
    }

    data class SosLocation(val url: String, val accuracyMeters: Int)

    @SuppressLint("MissingPermission")
    suspend fun resolveOptInLocation(context: Context): SosLocation? {
        val fine = ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_FINE_LOCATION) ==
            PackageManager.PERMISSION_GRANTED
        if (!fine && ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_COARSE_LOCATION) !=
            PackageManager.PERMISSION_GRANTED) return null

        val manager = context.getSystemService(Context.LOCATION_SERVICE) as? LocationManager ?: return null
        var best: Location? = null
        val requestedAt = SystemClock.elapsedRealtimeNanos()
        val precise = withTimeoutOrNull(8_000L) {
            suspendCancellableCoroutine<Location?> { result ->
                val listener = object : LocationListener {
                    override fun onLocationChanged(location: Location) {
                        if (location.elapsedRealtimeNanos < requestedAt || !location.hasAccuracy() || !result.isActive) return
                        if (best == null || location.accuracy < best!!.accuracy) best = location
                        if (fine && location.accuracy <= 25f) {
                            manager.removeUpdates(this)
                            result.resume(location)
                        }
                    }
                    override fun onProviderEnabled(provider: String) = Unit
                    override fun onProviderDisabled(provider: String) = Unit
                    override fun onStatusChanged(provider: String?, status: Int, extras: android.os.Bundle?) = Unit
                }
                result.invokeOnCancellation { manager.removeUpdates(listener) }
                val providers = listOf(LocationManager.GPS_PROVIDER, LocationManager.NETWORK_PROVIDER)
                val started = providers.count { provider ->
                    runCatching {
                        if (!manager.isProviderEnabled(provider) || (provider == LocationManager.GPS_PROVIDER && !fine)) {
                            false
                        } else {
                            manager.requestLocationUpdates(provider, 0L, 0f, listener, Looper.getMainLooper())
                            true
                        }
                    }.getOrDefault(false)
                }
                if (started == 0) result.resume(null)
            }
        }
        return (precise ?: best)?.let {
            SosLocation(
                String.format(Locale.US, "https://www.google.com/maps/search/?api=1&query=%.6f%%2C%.6f", it.latitude, it.longitude),
                kotlin.math.ceil(it.accuracy).toInt()
            )
        }
    }

    fun openWhatsAppChat(context: Context, validE164Phone: String, message: String): WhatsAppLaunchResult {
        val url = buildWhatsAppUrl(validE164Phone, message)
        val uri = Uri.parse(url)
        val pm = context.packageManager

        val whatsappPackages = listOf("com.whatsapp", "com.whatsapp.w4b")
        for (pkg in whatsappPackages) {
            val targeted = Intent(Intent.ACTION_VIEW, uri).apply {
                setPackage(pkg)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            if (targeted.resolveActivity(pm) != null) {
                return try {
                    context.startActivity(targeted)
                    WhatsAppLaunchResult.Opened(pkg, url)
                } catch (_: Exception) {
                    continue
                }
            }
        }

        val fallbackView = Intent(Intent.ACTION_VIEW, uri).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        return if (fallbackView.resolveActivity(pm) != null) {
            try {
                context.startActivity(fallbackView)
                WhatsAppLaunchResult.Opened("browser/wa.me", url)
            } catch (e: Exception) {
                WhatsAppLaunchResult.Failed(e.message ?: "Unable to launch WhatsApp or browser.", url)
            }
        } else {
            WhatsAppLaunchResult.Failed("WhatsApp is not installed or no handler is available.", url)
        }
    }

    fun copyMessageToClipboard(context: Context, message: String) {
        val clipboard = context.getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager ?: return
        clipboard.setPrimaryClip(ClipData.newPlainText("SignVision SOS Message", message))
    }

    fun openDialer(context: Context, validE164Phone: String): Boolean {
        return try {
            val intent = Intent(Intent.ACTION_DIAL, Uri.parse("tel:$validE164Phone")).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(intent)
            true
        } catch (_: Exception) {
            false
        }
    }
}
