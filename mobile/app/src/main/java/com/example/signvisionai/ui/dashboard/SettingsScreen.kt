package com.example.signvisionai.ui.dashboard

import android.widget.Toast
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Info
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.example.signvisionai.BuildConfig
import com.example.signvisionai.data.api.AccessibilitySettings
import com.example.signvisionai.data.api.ApiClient
import com.example.signvisionai.data.api.BackendConnectionMonitor
import com.example.signvisionai.data.api.Contact
import com.example.signvisionai.data.api.SettingsUpdateRequest
import com.example.signvisionai.data.local.SessionManager
import com.example.signvisionai.sos.SosHelper
import kotlinx.coroutines.launch

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SettingsScreen(
    sessionManager: SessionManager,
    modifier: Modifier = Modifier
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val connectionState by BackendConnectionMonitor.state.collectAsStateWithLifecycle()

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
    val cardBg = if (isHighContrast) Color.Black else Color(0xFF1E293B)
    val neonBlue = Color(0xFF38BDF8)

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
            text = "Emergency SOS Contact Setting",
            color = Color.White,
            fontSize = titleFontSize,
            fontWeight = FontWeight.Bold
        )

        ElevatedCard(
            colors = CardDefaults.elevatedCardColors(containerColor = cardBg),
            shape = RoundedCornerShape(12.dp),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(
                modifier = Modifier.padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Text(
                    text = "Saved contact for WhatsApp SOS (include country code, e.g. +919876543210)",
                    color = Color.LightGray,
                    fontSize = captionFontSize
                )
                OutlinedTextField(
                    value = emergencyNameInput,
                    onValueChange = {
                        emergencyNameInput = it
                        emergencyError = null
                    },
                    label = { Text("Contact Name", color = Color.Gray) },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedTextColor = Color.White,
                        unfocusedTextColor = Color.White,
                        focusedBorderColor = neonBlue,
                        unfocusedBorderColor = Color.DarkGray
                    )
                )
                OutlinedTextField(
                    value = emergencyPhoneInput,
                    onValueChange = {
                        emergencyPhoneInput = it
                        emergencyError = null
                    },
                    label = { Text("Phone with Country Code (+...)", color = Color.Gray) },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedTextColor = Color.White,
                        unfocusedTextColor = Color.White,
                        focusedBorderColor = neonBlue,
                        unfocusedBorderColor = Color.DarkGray
                    )
                )
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "Include GPS link in SOS (opt-in)",
                        color = Color.White,
                        fontSize = captionFontSize,
                        modifier = Modifier.weight(1f)
                    )
                    Switch(
                        checked = includeLocationOptIn,
                        onCheckedChange = { checked ->
                            includeLocationOptIn = checked
                            sessionManager.sosIncludeLocation = checked
                        }
                    )
                }
                if (emergencyError != null) {
                    Text(text = emergencyError!!, color = Color(0xFFEF4444), fontSize = captionFontSize)
                }
                Button(
                    onClick = {
                        val normalized = SosHelper.normalizeE164Phone(emergencyPhoneInput)
                        if (normalized == null) {
                            emergencyError = "Enter a valid number with country code (e.g. +919876543210)."
                            return@Button
                        }
                        val cleanName = emergencyNameInput.trim().ifEmpty { "Emergency Contact" }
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
                    colors = ButtonDefaults.buttonColors(containerColor = neonBlue),
                    shape = RoundedCornerShape(10.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text("SAVE EMERGENCY CONTACT", color = Color.White, fontWeight = FontWeight.Bold)
                }
            }
        }

        Text(
            text = "System Accessibility Profile",
            color = Color.White,
            fontSize = titleFontSize,
            fontWeight = FontWeight.Bold
        )

        ElevatedCard(
            colors = CardDefaults.elevatedCardColors(containerColor = cardBg),
            shape = RoundedCornerShape(12.dp),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(
                modifier = Modifier.padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(16.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(text = "Enlarge Typography Text", color = Color.White, fontSize = textFontSize, fontWeight = FontWeight.Bold)
                        Text(text = "Enhances font size visibility across screens", color = Color.Gray, fontSize = captionFontSize)
                    }
                    Switch(
                        checked = largeTextState,
                        onCheckedChange = { value ->
                            largeTextState = value
                            sessionManager.largeText = value
                            syncSettingsWithServer()
                            Toast.makeText(context, "Accessibility changes saved.", Toast.LENGTH_SHORT).show()
                        },
                        colors = SwitchDefaults.colors(checkedThumbColor = neonBlue)
                    )
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(text = "High Contrast Mode", color = Color.White, fontSize = textFontSize, fontWeight = FontWeight.Bold)
                        Text(text = "Maximizes color contrast on cards backplanes", color = Color.Gray, fontSize = captionFontSize)
                    }
                    Switch(
                        checked = highContrastState,
                        onCheckedChange = { value ->
                            highContrastState = value
                            sessionManager.highContrast = value
                            syncSettingsWithServer()
                            Toast.makeText(context, "Accessibility changes saved.", Toast.LENGTH_SHORT).show()
                        },
                        colors = SwitchDefaults.colors(checkedThumbColor = neonBlue)
                    )
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(text = "Voice Assistant (TTS Synthesis)", color = Color.White, fontSize = textFontSize, fontWeight = FontWeight.Bold)
                        Text(text = "Speaks translated gestures out loud instantly", color = Color.Gray, fontSize = captionFontSize)
                    }
                    Switch(
                        checked = voiceAssistantState,
                        onCheckedChange = { value ->
                            voiceAssistantState = value
                            sessionManager.voiceAssistant = value
                            syncSettingsWithServer()
                            Toast.makeText(context, "Accessibility changes saved.", Toast.LENGTH_SHORT).show()
                        },
                        colors = SwitchDefaults.colors(checkedThumbColor = neonBlue)
                    )
                }
            }
        }

        Text(
            text = "Backend & Model Connectivity",
            color = Color.White,
            fontSize = titleFontSize,
            fontWeight = FontWeight.Bold
        )

        ElevatedCard(
            colors = CardDefaults.elevatedCardColors(containerColor = cardBg),
            shape = RoundedCornerShape(12.dp),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(
                modifier = Modifier.padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Text(
                    text = if (BuildConfig.DEBUG) "ACTIVE BACKEND URL (DEBUG CONFIGURABLE)" else "PRODUCTION BACKEND URL (AUTOMATIC)",
                    color = Color.Gray,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Bold
                )

                if (BuildConfig.DEBUG) {
                    OutlinedTextField(
                        value = serverUrlInput,
                        onValueChange = { serverUrlInput = it },
                        placeholder = { Text(sessionManager.compiledApiBaseUrl, color = Color.Gray) },
                        singleLine = true,
                        shape = RoundedCornerShape(10.dp),
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedTextColor = Color.White,
                            unfocusedTextColor = Color.White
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
                            shape = RoundedCornerShape(10.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = neonBlue),
                            modifier = Modifier.weight(1f)
                        ) {
                            Text(text = "APPLY & TEST", fontSize = 12.sp, color = Color.White)
                        }

                        OutlinedButton(
                            onClick = {
                                sessionManager.resetServerUrlToDefault()
                                serverUrlInput = sessionManager.compiledApiBaseUrl
                                ApiClient.clearCache()
                                BackendConnectionMonitor.checkNow(force = true)
                            },
                            shape = RoundedCornerShape(10.dp),
                            modifier = Modifier.weight(1f)
                        ) {
                            Text(text = "RESET DEFAULT", fontSize = 12.sp, color = Color.White)
                        }
                    }
                } else {
                    Text(
                        text = sessionManager.serverUrl,
                        color = Color.White,
                        fontSize = textFontSize,
                        fontWeight = FontWeight.SemiBold
                    )
                    Button(
                        onClick = { BackendConnectionMonitor.checkNow(force = true) },
                        shape = RoundedCornerShape(10.dp),
                        colors = ButtonDefaults.buttonColors(containerColor = neonBlue),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text(text = "RETRY CONNECTION", fontSize = 12.sp, color = Color.White)
                    }
                }

                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Icon(
                        imageVector = if (connectionState.backendReachable) Icons.Default.Check else Icons.Default.Info,
                        contentDescription = null,
                        tint = if (connectionState.backendReachable) Color(0xFF10B981) else Color(0xFFEF4444),
                        modifier = Modifier.size(16.dp)
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(
                        text = "Backend: ${if (connectionState.backendReachable) "Reachable" else "Unreachable"} • Models: ${if (connectionState.modelReady) "Ready" else connectionState.statusLabel}",
                        color = Color.LightGray,
                        fontSize = captionFontSize
                    )
                }

                Text(
                    text = connectionState.detail,
                    color = Color.Gray,
                    fontSize = captionFontSize
                )
            }
        }
    }
}
