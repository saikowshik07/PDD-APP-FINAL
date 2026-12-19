package com.example.signvisionai.ui.dashboard

import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.location.LocationManager
import android.net.Uri
import android.provider.Settings
import androidx.core.content.ContextCompat
import androidx.core.location.LocationManagerCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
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
import androidx.compose.runtime.saveable.rememberSaveable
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
import com.example.signvisionai.theme.BgInk
import com.example.signvisionai.theme.BorderSlate
import com.example.signvisionai.theme.CoralRed
import com.example.signvisionai.theme.CoralSurface
import com.example.signvisionai.theme.MintPrimary
import com.example.signvisionai.theme.OnMintInk
import com.example.signvisionai.theme.SecondaryBlue
import com.example.signvisionai.theme.SurfaceElevated
import com.example.signvisionai.theme.SurfaceSlate
import com.example.signvisionai.theme.TextMuted
import com.example.signvisionai.theme.TextPrimary
import com.example.signvisionai.theme.TextSecondary
import kotlinx.coroutines.launch
import java.util.*

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SosScreen(
    sessionManager: SessionManager,
    onOpenEmergencySettings: () -> Unit = {},
    modifier: Modifier = Modifier
) {
    val ui = com.example.signvisionai.ui.language.LocalAppStrings.current
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    
    var showRelayCard by rememberSaveable { mutableStateOf(false) }

    // SOS state
    var sosStatusMessage by remember { mutableStateOf(ui.text("Tap SOS to prepare WhatsApp alert for your emergency contact.")) }
    var lastDraftMessage by remember { mutableStateOf<String?>(null) }
    var lastRecipientPhone by remember { mutableStateOf<String?>(null) }
    var lastRecipientName by remember { mutableStateOf<String?>(null) }
    var showFallbackActions by remember { mutableStateOf(false) }
    val lifecycleOwner = LocalLifecycleOwner.current
    val locationManager = remember(context) { context.getSystemService(Context.LOCATION_SERVICE) as? LocationManager }
    fun precisePermission() = ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_FINE_LOCATION) ==
        PackageManager.PERMISSION_GRANTED
    fun locationEnabled() = locationManager?.let { LocationManagerCompat.isLocationEnabled(it) } == true
    var preciseLocationGranted by remember { mutableStateOf(precisePermission()) }
    var deviceLocationEnabled by remember { mutableStateOf(locationEnabled()) }
    DisposableEffect(lifecycleOwner) {
        val observer = LifecycleEventObserver { _, event ->
            if (event == Lifecycle.Event.ON_RESUME) {
                preciseLocationGranted = precisePermission()
                deviceLocationEnabled = locationEnabled()
            }
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose { lifecycleOwner.lifecycle.removeObserver(observer) }
    }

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

    val cardBg = if (isHighContrast) Color.Black else SurfaceSlate
    val neonBlue = MintPrimary
    val neonPurple = SecondaryBlue
    val neonPink = CoralRed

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

    var gettingLocation by remember { mutableStateOf(false) }

    fun launchWhatsAppSos() {
        if (gettingLocation) return
        val primary = SosHelper.selectPrimaryEmergencyContact(contactList) ?: localSettingsContactIfValid()
        val validPhone = SosHelper.normalizeE164Phone(primary?.phone)
        if (primary == null || validPhone == null) {
            Toast.makeText(
                context,
                ui.text("No valid emergency contact found. Add a number with country code (e.g. +919876543210)."),
                Toast.LENGTH_LONG
            ).show()
            onOpenEmergencySettings()
            return
        }

        val includeLocation = includeLocationOptIn
        val testMode = isTestMode
        gettingLocation = true
        if (includeLocation) sosStatusMessage = ui.text("Getting your current location…")
        scope.launch {
            try {
                val location = if (includeLocation) SosHelper.resolveOptInLocation(context) else null
                val locationUrl = location?.url
                val locationNote = when {
                    location != null -> " Location estimate: ±${location.accuracyMeters} m."
                    includeLocation -> " No fresh location fix. The draft has no map link. For the next attempt, enable location and move near a window or outdoors."
                    else -> ""
                }

                val draft = SosHelper.buildSosMessage(
                    isTestMode = testMode,
                    includeLocationLink = includeLocation,
                    locationUrl = locationUrl
                ) + if (location != null) "\nLocation accuracy: about ${location.accuracyMeters} m" else ""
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
                        sosStatusMessage = ui.text("Could not open WhatsApp ({0}). Use Copy Message or Open Dialer below.", result.reason)
                    }
                }
            } finally {
                gettingLocation = false
            }
        }
    }

    val locationPermissionLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) { _ ->
        preciseLocationGranted = precisePermission()
        deviceLocationEnabled = locationEnabled()
        // Location failure or denial still lets WhatsApp SOS open safely.
        launchWhatsAppSos()
    }

    fun triggerSosFlow() {
        val primary = SosHelper.selectPrimaryEmergencyContact(contactList) ?: localSettingsContactIfValid()
        if (primary == null || SosHelper.normalizeE164Phone(primary.phone) == null) {
            Toast.makeText(
                context,
                ui.text("Please configure a valid emergency contact with country code first."),
                Toast.LENGTH_LONG
            ).show()
            onOpenEmergencySettings()
            return
        }
        val coarseGranted = androidx.core.content.ContextCompat.checkSelfPermission(
            context, Manifest.permission.ACCESS_COARSE_LOCATION
        ) == android.content.pm.PackageManager.PERMISSION_GRANTED
        if (includeLocationOptIn && !coarseGranted) {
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
            title = { Text(ui.text("Add Emergency Contact"), color = Color.White, fontSize = titleFontSize) },
            text = {
                Column(
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    OutlinedTextField(
                        value = contactName,
                        onValueChange = { contactName = it },
                        label = { Text(ui.text("Name"), color = Color.Gray) },
                        shape = RoundedCornerShape(8.dp),
                        colors = OutlinedTextFieldDefaults.colors(focusedTextColor = Color.White, unfocusedTextColor = Color.White)
                    )
                    OutlinedTextField(
                        value = contactPhone,
                        onValueChange = {
                            contactPhone = it
                            contactFormError = null
                        },
                        label = { Text(ui.text("Phone with Country Code (+91...)"), color = Color.Gray) },
                        shape = RoundedCornerShape(8.dp),
                        colors = OutlinedTextFieldDefaults.colors(focusedTextColor = Color.White, unfocusedTextColor = Color.White)
                    )
                    if (contactFormError != null) {
                        Text(text = contactFormError!!, color = Color(0xFFEF4444), fontSize = captionFontSize)
                    }

                    Text(ui.text("Category:"), color = TextPrimary, fontSize = captionFontSize, fontWeight = FontWeight.SemiBold)
                    listOf("Family", "Doctor", "Police", "Ambulance").chunked(2).forEach { pair ->
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            pair.forEach { cat ->
                                val selected = contactCategory == cat
                                Button(
                                    modifier = Modifier.weight(1f),
                                    contentPadding = PaddingValues(horizontal = 4.dp),
                                    onClick = { contactCategory = cat },
                                    shape = RoundedCornerShape(8.dp),
                                    colors = ButtonDefaults.buttonColors(
                                        containerColor = if (selected) MintPrimary else SurfaceElevated,
                                        contentColor = if (selected) OnMintInk else TextSecondary
                                    )
                                ) {
                                    Text(text = ui.text(cat), fontSize = 11.sp, fontWeight = FontWeight.Bold)
                                }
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
                            colors = CheckboxDefaults.colors(checkedColor = CoralRed, checkmarkColor = Color.White)
                        )
                        Text(text = ui.text("Priority SOS Recipient"), color = TextPrimary, fontSize = captionFontSize)
                    }
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        val normalized = SosHelper.normalizeE164Phone(contactPhone)
                        if (contactName.isBlank() || normalized == null) {
                            contactFormError = ui.text("Enter name and phone with country code (e.g. +919876543210).")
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
                    colors = ButtonDefaults.buttonColors(containerColor = MintPrimary, contentColor = OnMintInk)
                ) {
                    Text(ui.text("SAVE"), fontWeight = FontWeight.Bold)
                }
            },
            dismissButton = {
                TextButton(onClick = { showAddDialog = false }) { Text(ui.text("CANCEL"), color = TextMuted) }
            },
            containerColor = SurfaceSlate
        )
    }

    if (showRelayCard) {
        EmergencyRelayCard(
            accountEmail = sessionManager.userEmail,
            suggestedContact = SosHelper.selectPrimaryEmergencyContact(contactList) ?: localSettingsContactIfValid(),
            onClose = { showRelayCard = false }
        )
    }

    LazyColumn(
        modifier = modifier
            .fillMaxSize()
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        item {
            OutlinedButton(
                onClick = { showRelayCard = true },
                modifier = Modifier.fillMaxWidth(),
                contentPadding = PaddingValues(vertical = 14.dp, horizontal = 16.dp)
            ) {
                Icon(Icons.Default.Info, contentDescription = null)
                Spacer(Modifier.width(8.dp))
                Text(ui.text("Show Emergency Relay Card"), fontWeight = FontWeight.SemiBold)
            }
        }

        // SOS Activation & WhatsApp handoff card
        item {
            val activeContact = SosHelper.selectPrimaryEmergencyContact(contactList) ?: localSettingsContactIfValid()
            val activePhone = SosHelper.normalizeE164Phone(activeContact?.phone)

            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(16.dp))
                    .background(CoralSurface)
                    .border(
                        width = 1.5.dp,
                        color = CoralRed,
                        shape = RoundedCornerShape(16.dp)
                    )
                    .padding(20.dp),
                contentAlignment = Alignment.Center
            ) {
                Column(
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text(
                        text = ui.text("WHATSAPP EMERGENCY SOS"),
                        color = CoralRed,
                        fontWeight = FontWeight.Bold,
                        fontSize = captionFontSize,
                        letterSpacing = 1.sp
                    )

                    Text(
                        text = if (activeContact != null && activePhone != null) {
                            ui.text("Recipient: {0} ({1})", activeContact.name, activePhone)
                        } else {
                            ui.text("No valid emergency contact with country code configured")
                        },
                        color = if (activePhone != null) TextPrimary else Color(0xFFFBBF24),
                        fontSize = textFontSize,
                        fontWeight = FontWeight.SemiBold,
                        textAlign = TextAlign.Center
                    )

                    Box(
                        contentAlignment = Alignment.Center,
                        modifier = Modifier
                            .size(116.dp)
                            .clip(CircleShape)
                            .background(CoralRed)
                            .border(3.dp, Color.White.copy(alpha = 0.25f), CircleShape)
                            .clickable(enabled = !gettingLocation) { triggerSosFlow() }
                    ) {
                        if (gettingLocation) {
                            CircularProgressIndicator(color = Color.White, modifier = Modifier.size(28.dp))
                        } else {
                            Text("SOS", color = Color.White, fontWeight = FontWeight.Black, fontSize = 26.sp)
                        }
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
                        Text(ui.text("TEST mode prefix ([TEST])"), color = TextSecondary, fontSize = captionFontSize)
                        Switch(
                            checked = isTestMode,
                            onCheckedChange = {
                                isTestMode = it
                                sessionManager.sosTestMode = it
                            },
                            colors = SwitchDefaults.colors(
                                checkedThumbColor = OnMintInk,
                                checkedTrackColor = MintPrimary,
                                uncheckedThumbColor = TextMuted,
                                uncheckedTrackColor = SurfaceElevated
                            )
                        )
                    }

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(ui.text("Include GPS location link (opt-in)"), color = TextSecondary, fontSize = captionFontSize, modifier = Modifier.weight(1f).padding(end = 10.dp))
                        Switch(
                            checked = includeLocationOptIn,
                            onCheckedChange = {
                                includeLocationOptIn = it
                                sessionManager.sosIncludeLocation = it
                            },
                            colors = SwitchDefaults.colors(
                                checkedThumbColor = OnMintInk,
                                checkedTrackColor = MintPrimary,
                                uncheckedThumbColor = TextMuted,
                                uncheckedTrackColor = SurfaceElevated
                            )
                        )
                    }

                    if (includeLocationOptIn && (!deviceLocationEnabled || !preciseLocationGranted)) {
                        Text(
                            if (!deviceLocationEnabled) ui.text("Device location is off. Turn it on to include a map pin.")
                            else ui.text("Allow Precise location for a more accurate pin."),
                            color = TextSecondary, fontSize = captionFontSize
                        )
                        TextButton(onClick = {
                            val intent = if (!deviceLocationEnabled) Intent(Settings.ACTION_LOCATION_SOURCE_SETTINGS)
                            else Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:${context.packageName}"))
                            runCatching { context.startActivity(intent) }.onFailure {
                                sosStatusMessage = ui.text("Open Android Settings to change location access.")
                            }
                        }) {
                            Text(if (!deviceLocationEnabled) ui.text("Open location settings") else ui.text("Open app permissions"))
                        }
                    }

                    if (activePhone == null) {
                        Button(
                            onClick = onOpenEmergencySettings,
                            colors = ButtonDefaults.buttonColors(containerColor = MintPrimary, contentColor = OnMintInk),
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.fillMaxWidth().height(48.dp)
                        ) {
                            Text(ui.text("SET EMERGENCY CONTACT IN SETTINGS"), fontWeight = FontWeight.Bold)
                        }
                    }

                    if (lastDraftMessage != null) {
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(12.dp))
                                .background(BgInk)
                                .border(1.dp, BorderSlate, RoundedCornerShape(12.dp))
                                .padding(12.dp),
                            verticalArrangement = Arrangement.spacedBy(4.dp)
                        ) {
                            Text(
                                text = ui.text("DRAFT FOR {0} ({1})", lastRecipientName ?: "", lastRecipientPhone ?: ""),
                                color = MintPrimary,
                                fontSize = 10.sp,
                                fontWeight = FontWeight.Bold
                            )
                            Text(text = lastDraftMessage!!, color = TextPrimary, fontSize = captionFontSize)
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
                                    Toast.makeText(context, ui.text("SOS message copied to clipboard."), Toast.LENGTH_SHORT).show()
                                },
                                border = androidx.compose.foundation.BorderStroke(1.dp, BorderSlate),
                                modifier = Modifier.weight(1f)
                            ) {
                                Text(ui.text("Copy Message"), color = TextPrimary, fontSize = 12.sp)
                            }
                            if (activePhone != null || lastRecipientPhone != null) {
                                OutlinedButton(
                                    onClick = {
                                        val phone = lastRecipientPhone ?: activePhone!!
                                        if (!SosHelper.openDialer(context, phone)) {
                                            Toast.makeText(context, ui.text("No phone dialer app available."), Toast.LENGTH_SHORT).show()
                                        }
                                    },
                                    border = androidx.compose.foundation.BorderStroke(1.dp, CoralRed.copy(alpha = 0.6f)),
                                    modifier = Modifier.weight(1f)
                                ) {
                                    Text(ui.text("Open Dialer"), color = CoralRed, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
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
                Text(
                    text = ui.text("SOS RECIPIENT CONTACTS"),
                    color = TextSecondary,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Bold,
                    letterSpacing = 1.sp
                )
                IconButton(onClick = { showAddDialog = true }) {
                    Icon(Icons.Default.Add, contentDescription = ui.text("Add Contact"), tint = MintPrimary)
                }
            }
        }

        // Contacts list
        if (isLoadingContacts) {
            item {
                Box(modifier = Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) {
                    CircularProgressIndicator(color = MintPrimary)
                }
            }
        } else if (contactList.isEmpty()) {
            item {
                Text(text = ui.text("No safety contacts added yet."), color = TextMuted, fontSize = textFontSize)
            }
        } else {
            items(contactList) { contact ->
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(SurfaceSlate)
                        .border(1.dp, BorderSlate, RoundedCornerShape(14.dp))
                        .padding(14.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
                        Box(
                            contentAlignment = Alignment.Center,
                            modifier = Modifier
                                .size(38.dp)
                                .clip(RoundedCornerShape(10.dp))
                                .background(
                                    if (contact.priority) CoralSurface else SurfaceElevated
                                )
                        ) {
                            Icon(
                                imageVector = if (contact.category in listOf("Doctor", "Ambulance")) Icons.Default.Info else Icons.Default.Person,
                                contentDescription = null,
                                tint = if (contact.priority) CoralRed else SecondaryBlue,
                                modifier = Modifier.size(18.dp)
                            )
                        }
                        Spacer(modifier = Modifier.width(12.dp))
                        Column {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Text(text = contact.name, color = TextPrimary, fontSize = textFontSize, fontWeight = FontWeight.Bold)
                                if (contact.priority) {
                                    Spacer(modifier = Modifier.width(6.dp))
                                    Box(
                                        modifier = Modifier
                                            .background(CoralSurface, RoundedCornerShape(4.dp))
                                            .border(1.dp, CoralRed.copy(alpha = 0.5f), RoundedCornerShape(4.dp))
                                            .padding(horizontal = 5.dp, vertical = 2.dp)
                                    ) {
                                        Text(text = ui.text("PRIORITY"), color = CoralRed, fontSize = 9.sp, fontWeight = FontWeight.Bold)
                                    }
                                }
                            }
                            Text(text = "${contact.category} • ${contact.phone}", color = TextMuted, fontSize = captionFontSize)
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
                        Icon(Icons.Default.Delete, contentDescription = ui.text("Delete"), tint = TextMuted, modifier = Modifier.size(20.dp))
                    }
                }
            }
        }
    }
}
