package com.example.signvisionai.ui.dashboard

import android.Manifest
import android.speech.tts.TextToSpeech
import android.widget.Toast
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.signvisionai.data.api.ApiClient
import com.example.signvisionai.data.api.Contact
import com.example.signvisionai.data.api.SosRequest
import com.example.signvisionai.data.local.SessionManager
import com.example.signvisionai.sos.SosHelper
import kotlinx.coroutines.launch
import java.util.*

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SosScreen(
    sessionManager: SessionManager,
    onOpenEmergencySettings: () -> Unit = {},
    modifier: Modifier = Modifier
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    
    // SOS state
    var sosStatusMessage by remember { mutableStateOf("Tap SOS to prepare WhatsApp alert for your emergency contact.") }
    var lastDraftMessage by remember { mutableStateOf<String?>(null) }
    var lastRecipientPhone by remember { mutableStateOf<String?>(null) }
    var lastRecipientName by remember { mutableStateOf<String?>(null) }
    var showFallbackActions by remember { mutableStateOf(false) }
    var includeLocationOptIn by remember { mutableStateOf(sessionManager.sosIncludeLocation) }
    var isTestMode by remember { mutableStateOf(sessionManager.sosTestMode) }

    // Contacts state
    var contactList by remember { mutableStateOf<List<Contact>>(emptyList()) }
    var isLoadingContacts by remember { mutableStateOf(true) }

    // Contact form state
    var showAddDialog by remember { mutableStateOf(false) }
    var contactName by remember { mutableStateOf("") }
    var contactPhone by remember { mutableStateOf("") }
    var contactCategory by remember { mutableStateOf("Family") }
    var isPriorityContact by remember { mutableStateOf(true) }
    var contactFormError by remember { mutableStateOf<String?>(null) }

    // TTS Setup
    var tts: TextToSpeech? by remember { mutableStateOf(null) }
    var isTtsReady by remember { mutableStateOf(false) }

    DisposableEffect(Unit) {
        tts = TextToSpeech(context) { status ->
            if (status == TextToSpeech.SUCCESS) {
                tts?.language = Locale.US
                isTtsReady = true
            }
        }
        onDispose {
            tts?.stop()
            tts?.shutdown()
        }
    }

    // Colors & layout settings
    val isLargeFont = sessionManager.largeText
    val isHighContrast = sessionManager.highContrast

    val cardBg = if (isHighContrast) Color.Black else Color(0xFF1E293B)
    val neonBlue = Color(0xFF38BDF8)
    val neonPurple = Color(0xFFC084FC)
    val neonPink = Color(0xFFF43F5E)

    val titleFontSize = if (isLargeFont) 22.sp else 18.sp
    val textFontSize = if (isLargeFont) 18.sp else 14.sp
    val captionFontSize = if (isLargeFont) 14.sp else 12.sp

    fun localSettingsContactIfValid(): Contact? {
        val validPhone = SosHelper.normalizeE164Phone(sessionManager.emergencyContactPhone) ?: return null
        val savedName = sessionManager.emergencyContactName?.takeIf { it.isNotBlank() } ?: "Emergency Contact"
        return Contact(
            id = "local_settings",
            userId = null,
            name = savedName,
            phone = validPhone,
            category = "Primary",
            priority = true
        )
    }

    // Load contacts from profile/backend + emergency contact setting (never fabricate dummy numbers)
    fun loadContacts() {
        scope.launch {
            isLoadingContacts = true
            val combined = mutableListOf<Contact>()
            localSettingsContactIfValid()?.let { combined.add(it) }
            try {
                val api = ApiClient.getApiService(sessionManager)
                val remote = api.getContacts()
                remote.forEach { c ->
                    val normalizedRemote = SosHelper.normalizeE164Phone(c.phone)
                    if (combined.none { SosHelper.normalizeE164Phone(it.phone) == normalizedRemote && normalizedRemote != null }) {
                        combined.add(c)
                    }
                }
                val primary = SosHelper.selectPrimaryEmergencyContact(combined)
                if (primary != null && sessionManager.emergencyContactPhone.isNullOrBlank()) {
                    sessionManager.emergencyContactName = primary.name
                    sessionManager.emergencyContactPhone = SosHelper.normalizeE164Phone(primary.phone)
                }
            } catch (_: Exception) {
                // Keep locally saved emergency contact when backend is unreachable
            } finally {
                contactList = combined
                isLoadingContacts = false
            }
        }
    }

    LaunchedEffect(Unit) {
        loadContacts()
    }

    fun launchWhatsAppSos() {
        val primary = SosHelper.selectPrimaryEmergencyContact(contactList) ?: localSettingsContactIfValid()
        val validPhone = SosHelper.normalizeE164Phone(primary?.phone)
        if (primary == null || validPhone == null) {
            Toast.makeText(
                context,
                "No valid emergency contact found. Add a number with country code (e.g. +919876543210).",
                Toast.LENGTH_LONG
            ).show()
            onOpenEmergencySettings()
            return
        }

        val locationUrl = if (includeLocationOptIn) SosHelper.resolveOptInLocationUrl(context) else null
        val locationNote = if (includeLocationOptIn && locationUrl == null) {
            " Location unavailable — WhatsApp opened without location link."
        } else {
            ""
        }

        val draft = SosHelper.buildSosMessage(
            isTestMode = isTestMode,
            includeLocationLink = includeLocationOptIn,
            locationUrl = locationUrl
        )
        lastRecipientName = primary.name
        lastRecipientPhone = validPhone
        lastDraftMessage = draft

        when (val result = SosHelper.openWhatsAppChat(context, validPhone, draft)) {
            is SosHelper.WhatsAppLaunchResult.Opened -> {
                showFallbackActions = false
                sosStatusMessage = "${SosHelper.WHATSAPP_OPENED_STATUS}$locationNote"
                if (isTtsReady && sessionManager.voiceAssistant && !isTestMode) {
                    tts?.speak("WhatsApp opened for emergency contact.", TextToSpeech.QUEUE_FLUSH, null, null)
                }
                scope.launch {
                    try {
                        val api = ApiClient.getApiService(sessionManager)
                        api.sendEmergencySos(
                            SosRequest(
                                phraseUsed = draft,
                                location = locationUrl
                            )
                        )
                    } catch (_: Exception) {
                        // Best-effort log; never blocks WhatsApp handoff
                    }
                }
            }
            is SosHelper.WhatsAppLaunchResult.Failed -> {
                showFallbackActions = true
                sosStatusMessage = "Could not open WhatsApp (${result.reason}). Use Copy Message or Open Dialer below."
            }
        }
    }

    val locationPermissionLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) { _ ->
        // Location failure or denial still lets WhatsApp SOS open safely.
        launchWhatsAppSos()
    }

    fun triggerSosFlow() {
        val primary = SosHelper.selectPrimaryEmergencyContact(contactList) ?: localSettingsContactIfValid()
        if (primary == null || SosHelper.normalizeE164Phone(primary.phone) == null) {
            Toast.makeText(
                context,
                "Please configure a valid emergency contact with country code first.",
                Toast.LENGTH_LONG
            ).show()
            onOpenEmergencySettings()
            return
        }
        if (includeLocationOptIn && SosHelper.resolveOptInLocationUrl(context) == null) {
            locationPermissionLauncher.launch(
                arrayOf(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION)
            )
        } else {
            launchWhatsAppSos()
        }
    }

    if (showAddDialog) {
        AlertDialog(
            onDismissRequest = { showAddDialog = false },
            title = { Text("Add Emergency Contact", color = Color.White, fontSize = titleFontSize) },
            text = {
                Column(
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    OutlinedTextField(
                        value = contactName,
                        onValueChange = { contactName = it },
                        label = { Text("Name", color = Color.Gray) },
                        shape = RoundedCornerShape(8.dp),
                        colors = OutlinedTextFieldDefaults.colors(focusedTextColor = Color.White, unfocusedTextColor = Color.White)
                    )
                    OutlinedTextField(
                        value = contactPhone,
                        onValueChange = {
                            contactPhone = it
                            contactFormError = null
                        },
                        label = { Text("Phone with Country Code (+91...)", color = Color.Gray) },
                        shape = RoundedCornerShape(8.dp),
                        colors = OutlinedTextFieldDefaults.colors(focusedTextColor = Color.White, unfocusedTextColor = Color.White)
                    )
                    if (contactFormError != null) {
                        Text(text = contactFormError!!, color = Color(0xFFEF4444), fontSize = captionFontSize)
                    }

                    Text("Category:", color = Color.White, fontSize = captionFontSize)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        listOf("Family", "Medical", "Official").forEach { cat ->
                            Button(
                                onClick = { contactCategory = cat },
                                shape = RoundedCornerShape(8.dp),
                                colors = ButtonDefaults.buttonColors(
                                    containerColor = if (contactCategory == cat) neonBlue else Color.DarkGray
                                )
                            ) {
                                Text(text = cat, fontSize = 11.sp)
                            }
                        }
                    }

                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        modifier = Modifier.fillMaxWidth().clickable { isPriorityContact = !isPriorityContact }
                    ) {
                        Checkbox(
                            checked = isPriorityContact,
                            onCheckedChange = { isPriorityContact = it },
                            colors = CheckboxDefaults.colors(checkedColor = neonPurple)
                        )
                        Text(text = "Priority SOS Recipient", color = Color.White, fontSize = captionFontSize)
                    }
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        val normalized = SosHelper.normalizeE164Phone(contactPhone)
                        if (contactName.isBlank() || normalized == null) {
                            contactFormError = "Enter name and phone with country code (e.g. +919876543210)."
                            return@Button
                        }
                        if (isPriorityContact) {
                            sessionManager.emergencyContactName = contactName.trim()
                            sessionManager.emergencyContactPhone = normalized
                        }
                        contactFormError = null
                        showAddDialog = false
                        scope.launch {
                            try {
                                val api = ApiClient.getApiService(sessionManager)
                                api.addContact(
                                    Contact(
                                        id = null,
                                        userId = null,
                                        name = contactName.trim(),
                                        phone = normalized,
                                        category = contactCategory,
                                        priority = isPriorityContact
                                    )
                                )
                            } catch (_: Exception) {
                                // Local Emergency Contact Setting still preserved
                            }
                            loadContacts()
                            contactName = ""
                            contactPhone = ""
                            contactCategory = "Family"
                            isPriorityContact = true
                        }
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = neonBlue)
                ) {
                    Text("SAVE")
                }
            },
            dismissButton = {
                TextButton(onClick = { showAddDialog = false }) { Text("CANCEL", color = Color.Gray) }
            },
            containerColor = Color(0xFF0F172A)
        )
    }

    LazyColumn(
        modifier = modifier
            .fillMaxSize()
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        // SOS Activation & WhatsApp handoff card
        item {
            val activeContact = SosHelper.selectPrimaryEmergencyContact(contactList) ?: localSettingsContactIfValid()
            val activePhone = SosHelper.normalizeE164Phone(activeContact?.phone)

            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(16.dp))
                    .background(cardBg)
                    .border(
                        width = 2.dp,
                        color = if (activePhone != null) neonPink else Color(0xFFFBBF24),
                        shape = RoundedCornerShape(16.dp)
                    )
                    .padding(20.dp),
                contentAlignment = Alignment.Center
            ) {
                Column(
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text(
                        text = "WHATSAPP EMERGENCY SOS",
                        color = neonPink,
                        fontWeight = FontWeight.Bold,
                        fontSize = captionFontSize,
                        letterSpacing = 1.sp
                    )

                    Text(
                        text = if (activeContact != null && activePhone != null) {
                            "Recipient: ${activeContact.name} ($activePhone)"
                        } else {
                            "No valid emergency contact with country code configured"
                        },
                        color = if (activePhone != null) Color.White else Color(0xFFFBBF24),
                        fontSize = textFontSize,
                        fontWeight = FontWeight.SemiBold,
                        textAlign = TextAlign.Center
                    )

                    Box(
                        contentAlignment = Alignment.Center,
                        modifier = Modifier
                            .size(110.dp)
                            .clip(CircleShape)
                            .background(Brush.radialGradient(colors = listOf(neonPink, Color(0xFF991B1B))))
                            .clickable { triggerSosFlow() }
                    ) {
                        Text(text = "SOS", color = Color.White, fontWeight = FontWeight.Black, fontSize = 24.sp)
                    }

                    Text(
                        text = sosStatusMessage,
                        color = Color(0xFFE2E8F0),
                        fontSize = captionFontSize,
                        textAlign = TextAlign.Center
                    )

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text("TEST mode prefix ([TEST])", color = Color.LightGray, fontSize = captionFontSize)
                        Switch(
                            checked = isTestMode,
                            onCheckedChange = {
                                isTestMode = it
                                sessionManager.sosTestMode = it
                            }
                        )
                    }

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text("Include GPS location link (opt-in)", color = Color.LightGray, fontSize = captionFontSize)
                        Switch(
                            checked = includeLocationOptIn,
                            onCheckedChange = {
                                includeLocationOptIn = it
                                sessionManager.sosIncludeLocation = it
                            }
                        )
                    }

                    if (activePhone == null) {
                        Button(
                            onClick = onOpenEmergencySettings,
                            colors = ButtonDefaults.buttonColors(containerColor = Color(0xFFF59E0B)),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text("SET EMERGENCY CONTACT IN SETTINGS", color = Color.Black, fontWeight = FontWeight.Bold)
                        }
                    }

                    if (lastDraftMessage != null) {
                        ElevatedCard(
                            colors = CardDefaults.elevatedCardColors(containerColor = Color(0xFF0F172A)),
                            shape = RoundedCornerShape(10.dp),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Column(modifier = Modifier.padding(10.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                Text(
                                    text = "DRAFT FOR ${lastRecipientName ?: ""} (${lastRecipientPhone ?: ""})",
                                    color = neonBlue,
                                    fontSize = 10.sp,
                                    fontWeight = FontWeight.Bold
                                )
                                Text(text = lastDraftMessage!!, color = Color.White, fontSize = captionFontSize)
                            }
                        }
                    }

                    if (showFallbackActions || lastDraftMessage != null) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            OutlinedButton(
                                onClick = {
                                    val msg = lastDraftMessage ?: SosHelper.buildSosMessage(isTestMode, false, null)
                                    SosHelper.copyMessageToClipboard(context, msg)
                                    Toast.makeText(context, "SOS message copied to clipboard.", Toast.LENGTH_SHORT).show()
                                },
                                modifier = Modifier.weight(1f)
                            ) {
                                Text("Copy Message", color = Color.White, fontSize = 12.sp)
                            }
                            if (activePhone != null || lastRecipientPhone != null) {
                                OutlinedButton(
                                    onClick = {
                                        val phone = lastRecipientPhone ?: activePhone!!
                                        if (!SosHelper.openDialer(context, phone)) {
                                            Toast.makeText(context, "No phone dialer app available.", Toast.LENGTH_SHORT).show()
                                        }
                                    },
                                    modifier = Modifier.weight(1f)
                                ) {
                                    Text("Open Dialer", color = neonPink, fontSize = 12.sp)
                                }
                            }
                        }
                    }
                }
            }
        }

        // Contact Section Header
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(text = "SOS Recipient Contacts", color = Color.White, fontSize = titleFontSize, fontWeight = FontWeight.Bold)
                IconButton(onClick = { showAddDialog = true }) {
                    Icon(Icons.Default.Add, contentDescription = "Add Contact", tint = neonBlue)
                }
            }
        }

        // Contacts list
        if (isLoadingContacts) {
            item {
                Box(modifier = Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) {
                    CircularProgressIndicator(color = neonBlue)
                }
            }
        } else if (contactList.isEmpty()) {
            item {
                Text(text = "No safety contacts added yet.", color = Color.Gray, fontSize = textFontSize)
            }
        } else {
            items(contactList) { contact ->
                ElevatedCard(
                    colors = CardDefaults.elevatedCardColors(containerColor = cardBg),
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth().padding(14.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Box(
                                contentAlignment = Alignment.Center,
                                modifier = Modifier
                                    .size(36.dp)
                                    .clip(CircleShape)
                                    .background(
                                        if (contact.priority) neonPink.copy(alpha = 0.2f) else neonBlue.copy(alpha = 0.15f)
                                    )
                            ) {
                                Icon(
                                    imageVector = if (contact.category == "Medical") Icons.Default.Info else Icons.Default.Person,
                                    contentDescription = null,
                                    tint = if (contact.priority) neonPink else neonBlue,
                                    modifier = Modifier.size(18.dp)
                                )
                            }
                            Spacer(modifier = Modifier.width(12.dp))
                            Column {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Text(text = contact.name, color = Color.White, fontSize = textFontSize, fontWeight = FontWeight.Bold)
                                    if (contact.priority) {
                                        Spacer(modifier = Modifier.width(6.dp))
                                        Box(
                                            modifier = Modifier
                                                .background(neonPink.copy(alpha = 0.15f), RoundedCornerShape(4.dp))
                                                .padding(horizontal = 4.dp, vertical = 2.dp)
                                        ) {
                                            Text(text = "PRIORITY", color = neonPink, fontSize = 8.sp, fontWeight = FontWeight.Bold)
                                        }
                                    }
                                }
                                Text(text = "${contact.category} • ${contact.phone}", color = Color.Gray, fontSize = captionFontSize)
                            }
                        }

                        // Remove contact button
                        IconButton(
                            onClick = {
                                contact.id?.let { cid ->
                                    scope.launch {
                                        try {
                                            val api = ApiClient.getApiService(sessionManager)
                                            api.deleteContact(cid)
                                        } catch (e: Exception) {
                                            // local fallback
                                        }
                                        loadContacts()
                                    }
                                }
                            }
                        ) {
                            Icon(Icons.Default.Delete, contentDescription = "Delete", tint = Color.Gray, modifier = Modifier.size(20.dp))
                        }
                    }
                }
            }
        }
    }
}
