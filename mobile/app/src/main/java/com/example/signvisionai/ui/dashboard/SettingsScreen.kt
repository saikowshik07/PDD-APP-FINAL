package com.example.signvisionai.ui.dashboard

import android.widget.Toast
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.signvisionai.BuildConfig
import com.example.signvisionai.data.api.AccessibilitySettings
import com.example.signvisionai.data.api.ApiClient
import com.example.signvisionai.data.api.BackendConnectionMonitor
import com.example.signvisionai.data.api.Contact
import com.example.signvisionai.data.api.SettingsUpdateRequest
import com.example.signvisionai.data.local.SessionManager
import com.example.signvisionai.sos.SosHelper
import com.example.signvisionai.theme.BgInk
import com.example.signvisionai.theme.BorderSlate
import com.example.signvisionai.theme.CoralRed
import com.example.signvisionai.theme.DividerSlate
import com.example.signvisionai.theme.MintPrimary
import com.example.signvisionai.theme.OnMintInk
import com.example.signvisionai.theme.SurfaceElevated
import com.example.signvisionai.theme.SurfaceSlate
import com.example.signvisionai.theme.TextMuted
import com.example.signvisionai.theme.TextPrimary
import com.example.signvisionai.theme.TextSecondary
import kotlinx.coroutines.launch

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SettingsScreen(
    sessionManager: SessionManager,
    modifier: Modifier = Modifier
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()

    // Read initial settings
    var largeTextState by remember { mutableStateOf(sessionManager.largeText) }
    var highContrastState by remember { mutableStateOf(sessionManager.highContrast) }
    var voiceAssistantState by remember { mutableStateOf(sessionManager.voiceAssistant) }
    var serverUrlInput by remember { mutableStateOf(sessionManager.serverUrl) }
    var emergencyNameInput by remember { mutableStateOf(sessionManager.emergencyContactName.orEmpty()) }
    var emergencyPhoneInput by remember { mutableStateOf(sessionManager.emergencyContactPhone.orEmpty()) }
    var includeLocationOptIn by remember { mutableStateOf(sessionManager.sosIncludeLocation) }
    var emergencyError by remember { mutableStateOf<String?>(null) }

    // Colors
    val isHighContrast = sessionManager.highContrast
    val isLargeFont = sessionManager.largeText
    val cardBg = if (isHighContrast) Color.Black else SurfaceSlate
    val neonBlue = MintPrimary

    val titleFontSize = if (isLargeFont) 22.sp else 18.sp
    val textFontSize = if (isLargeFont) 18.sp else 14.sp
    val captionFontSize = if (isLargeFont) 14.sp else 12.sp

    fun syncSettingsWithServer() {
        scope.launch {
            try {
                val api = ApiClient.getApiService(sessionManager)
                api.updateSettings(
                    SettingsUpdateRequest(
                        accessibilitySettings = AccessibilitySettings(
                            largeText = largeTextState,
                            highContrast = highContrastState,
                            voiceAssistant = voiceAssistantState
                        )
                    )
                )
            } catch (_: Exception) {
                // Keep local accessibility preferences even if offline
            }
        }
    }

    Column(
        modifier = modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        Text(
            text = "EMERGENCY SOS CONTACT",
            color = TextSecondary,
            fontSize = 12.sp,
            fontWeight = FontWeight.Bold,
            letterSpacing = 1.sp
        )

        Column(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(16.dp))
                .background(cardBg)
                .border(1.dp, BorderSlate, RoundedCornerShape(16.dp))
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Text(
                text = "Saved contact for WhatsApp SOS (include country code, e.g. +919876543210)",
                color = TextSecondary,
                fontSize = captionFontSize
            )
            OutlinedTextField(
                value = emergencyNameInput,
                onValueChange = {
                    emergencyNameInput = it
                    emergencyError = null
                },
                label = { Text("Contact Name", color = TextMuted) },
                singleLine = true,
                shape = RoundedCornerShape(12.dp),
                modifier = Modifier.fillMaxWidth(),
                colors = OutlinedTextFieldDefaults.colors(
                    focusedTextColor = TextPrimary,
                    unfocusedTextColor = TextPrimary,
                    focusedBorderColor = MintPrimary,
                    unfocusedBorderColor = BorderSlate,
                    focusedContainerColor = BgInk,
                    unfocusedContainerColor = BgInk,
                    cursorColor = MintPrimary
                )
            )
            OutlinedTextField(
                value = emergencyPhoneInput,
                onValueChange = {
                    emergencyPhoneInput = it
                    emergencyError = null
                },
                label = { Text("Phone with Country Code (+...)", color = TextMuted) },
                singleLine = true,
                shape = RoundedCornerShape(12.dp),
                modifier = Modifier.fillMaxWidth(),
                colors = OutlinedTextFieldDefaults.colors(
                    focusedTextColor = TextPrimary,
                    unfocusedTextColor = TextPrimary,
                    focusedBorderColor = MintPrimary,
                    unfocusedBorderColor = BorderSlate,
                    focusedContainerColor = BgInk,
                    unfocusedContainerColor = BgInk,
                    cursorColor = MintPrimary
                )
            )
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = "Include GPS link in SOS (opt-in)",
                    color = TextPrimary,
                    fontSize = captionFontSize,
                    modifier = Modifier.weight(1f)
                )
                Switch(
                    checked = includeLocationOptIn,
                    onCheckedChange = { checked ->
                        includeLocationOptIn = checked
                        sessionManager.sosIncludeLocation = checked
                    },
                    colors = SwitchDefaults.colors(
                        checkedThumbColor = OnMintInk,
                        checkedTrackColor = MintPrimary,
                        uncheckedThumbColor = TextMuted,
                        uncheckedTrackColor = SurfaceElevated
                    )
                )
            }
            if (emergencyError != null) {
                Text(text = emergencyError!!, color = CoralRed, fontSize = captionFontSize)
            }
            Button(
                onClick = {
                    val normalized = SosHelper.normalizeE164Phone(emergencyPhoneInput)
                    if (normalized == null) {
                        emergencyError = "Enter a valid number with country code (e.g. +919876543210)."
                        return@Button
                    }
                    val cleanName = emergencyNameInput.trim()
                    if (cleanName.isEmpty()) {
                        emergencyError = "Enter a contact name."
                        return@Button
                    }
                    sessionManager.emergencyContactName = cleanName
                    sessionManager.emergencyContactPhone = normalized
                    sessionManager.sosIncludeLocation = includeLocationOptIn
                    emergencyPhoneInput = normalized
                    emergencyNameInput = cleanName
                    emergencyError = null
                    scope.launch {
                        try {
                            val api = ApiClient.getApiService(sessionManager)
                            api.addContact(
                                Contact(
                                    id = null,
                                    userId = null,
                                    name = cleanName,
                                    phone = normalized,
                                    category = "Family",
                                    priority = true
                                )
                            )
                        } catch (_: Exception) {
                            // Persisted locally even if offline
                        }
                        Toast.makeText(context, "Emergency contact saved: $normalized", Toast.LENGTH_SHORT).show()
                    }
                },
                colors = ButtonDefaults.buttonColors(containerColor = MintPrimary, contentColor = OnMintInk),
                shape = RoundedCornerShape(12.dp),
                modifier = Modifier.fillMaxWidth().height(48.dp)
            ) {
                Text("SAVE EMERGENCY CONTACT", fontWeight = FontWeight.Bold)
            }
        }

        Text(
            text = "ACCESSIBILITY & DISPLAY",
            color = TextSecondary,
            fontSize = 12.sp,
            fontWeight = FontWeight.Bold,
            letterSpacing = 1.sp
        )

        Column(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(16.dp))
                .background(cardBg)
                .border(1.dp, BorderSlate, RoundedCornerShape(16.dp))
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(modifier = Modifier.weight(1f).padding(end = 12.dp)) {
                    Text(text = "Enlarge Typography Text", color = TextPrimary, fontSize = textFontSize, fontWeight = FontWeight.SemiBold)
                    Text(text = "Enhances font size visibility across screens", color = TextMuted, fontSize = captionFontSize)
                }
                Switch(
                    checked = largeTextState,
                    onCheckedChange = { value ->
                        largeTextState = value
                        sessionManager.largeText = value
                        syncSettingsWithServer()
                        Toast.makeText(context, "Accessibility changes saved.", Toast.LENGTH_SHORT).show()
                    },
                    colors = SwitchDefaults.colors(
                        checkedThumbColor = OnMintInk,
                        checkedTrackColor = MintPrimary,
                        uncheckedThumbColor = TextMuted,
                        uncheckedTrackColor = SurfaceElevated
                    )
                )
            }

            HorizontalDivider(color = DividerSlate, thickness = 1.dp)

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(modifier = Modifier.weight(1f).padding(end = 12.dp)) {
                    Text(text = "High Contrast Mode", color = TextPrimary, fontSize = textFontSize, fontWeight = FontWeight.SemiBold)
                    Text(text = "Maximizes color contrast on cards backplanes", color = TextMuted, fontSize = captionFontSize)
                }
                Switch(
                    checked = highContrastState,
                    onCheckedChange = { value ->
                        highContrastState = value
                        sessionManager.highContrast = value
                        syncSettingsWithServer()
                        Toast.makeText(context, "Accessibility changes saved.", Toast.LENGTH_SHORT).show()
                    },
                    colors = SwitchDefaults.colors(
                        checkedThumbColor = OnMintInk,
                        checkedTrackColor = MintPrimary,
                        uncheckedThumbColor = TextMuted,
                        uncheckedTrackColor = SurfaceElevated
                    )
                )
            }

            HorizontalDivider(color = DividerSlate, thickness = 1.dp)

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(modifier = Modifier.weight(1f).padding(end = 12.dp)) {
                    Text(text = "Voice Assistant (TTS Synthesis)", color = TextPrimary, fontSize = textFontSize, fontWeight = FontWeight.SemiBold)
                    Text(text = "Speaks translated gestures out loud instantly", color = TextMuted, fontSize = captionFontSize)
                }
                Switch(
                    checked = voiceAssistantState,
                    onCheckedChange = { value ->
                        voiceAssistantState = value
                        sessionManager.voiceAssistant = value
                        syncSettingsWithServer()
                        Toast.makeText(context, "Accessibility changes saved.", Toast.LENGTH_SHORT).show()
                    },
                    colors = SwitchDefaults.colors(
                        checkedThumbColor = OnMintInk,
                        checkedTrackColor = MintPrimary,
                        uncheckedThumbColor = TextMuted,
                        uncheckedTrackColor = SurfaceElevated
                    )
                )
            }
        }

        Text(
            text = "BACKEND & CONNECTIVITY",
            color = TextSecondary,
            fontSize = 12.sp,
            fontWeight = FontWeight.Bold,
            letterSpacing = 1.sp
        )

        Column(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(16.dp))
                .background(cardBg)
                .border(1.dp, BorderSlate, RoundedCornerShape(16.dp))
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Text(
                text = if (BuildConfig.DEBUG) "ACTIVE BACKEND URL (DEBUG CONFIGURABLE)" else "PRODUCTION BACKEND URL (AUTOMATIC)",
                color = TextMuted,
                fontSize = 11.sp,
                fontWeight = FontWeight.Bold
            )

            if (BuildConfig.DEBUG) {
                OutlinedTextField(
                    value = serverUrlInput,
                    onValueChange = { serverUrlInput = it },
                    placeholder = { Text(sessionManager.compiledApiBaseUrl, color = TextMuted) },
                    singleLine = true,
                    shape = RoundedCornerShape(12.dp),
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedTextColor = TextPrimary,
                        unfocusedTextColor = TextPrimary,
                        focusedBorderColor = MintPrimary,
                        unfocusedBorderColor = BorderSlate,
                        focusedContainerColor = BgInk,
                        unfocusedContainerColor = BgInk,
                        cursorColor = MintPrimary
                    ),
                    modifier = Modifier.fillMaxWidth()
                )

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Button(
                        onClick = {
                            val cleaned = serverUrlInput.trim().removeSuffix("/")
                            if (cleaned.startsWith("http://") || cleaned.startsWith("https://")) {
                                sessionManager.serverUrl = cleaned
                                ApiClient.clearCache()
                                BackendConnectionMonitor.checkNow(force = true)
                                Toast.makeText(context, "Testing $cleaned", Toast.LENGTH_SHORT).show()
                            } else {
                                Toast.makeText(context, "Enter http:// or https:// URL", Toast.LENGTH_SHORT).show()
                            }
                        },
                        shape = RoundedCornerShape(12.dp),
                        colors = ButtonDefaults.buttonColors(containerColor = MintPrimary, contentColor = OnMintInk),
                        modifier = Modifier.weight(1f).height(46.dp)
                    ) {
                        Text(text = "APPLY & TEST", fontSize = 12.sp, fontWeight = FontWeight.Bold)
                    }

                    OutlinedButton(
                        onClick = {
                            sessionManager.resetServerUrlToDefault()
                            serverUrlInput = sessionManager.compiledApiBaseUrl
                            ApiClient.clearCache()
                            BackendConnectionMonitor.checkNow(force = true)
                        },
                        shape = RoundedCornerShape(12.dp),
                        border = androidx.compose.foundation.BorderStroke(1.dp, BorderSlate),
                        modifier = Modifier.weight(1f).height(46.dp)
                    ) {
                        Text(text = "RESET DEFAULT", fontSize = 12.sp, color = TextPrimary, fontWeight = FontWeight.SemiBold)
                    }
                }
            } else {
                Text(
                    text = sessionManager.serverUrl,
                    color = TextPrimary,
                    fontSize = textFontSize,
                    fontWeight = FontWeight.SemiBold
                )
                Button(
                    onClick = { BackendConnectionMonitor.checkNow(force = true) },
                    shape = RoundedCornerShape(12.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = MintPrimary, contentColor = OnMintInk),
                    modifier = Modifier.fillMaxWidth().height(48.dp)
                ) {
                    Text(text = "RETRY CONNECTION", fontSize = 13.sp, fontWeight = FontWeight.Bold)
                }
            }
        }
    }
}
