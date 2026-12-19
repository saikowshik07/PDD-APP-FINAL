package com.example.signvisionai.ui.dashboard

import android.content.Context
import android.view.WindowManager
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.compose.ui.window.DialogWindowProvider
import com.example.signvisionai.data.api.Contact
import com.example.signvisionai.sos.SosHelper
import com.example.signvisionai.theme.BgInk
import com.example.signvisionai.theme.MintPrimary
import com.example.signvisionai.theme.MintTint
import com.example.signvisionai.theme.TextPrimary
import com.example.signvisionai.theme.TextSecondary

private const val DEFAULT_MESSAGE = "Please communicate with me in writing. Type your questions or show me what you need me to do."

@Composable
internal fun EmergencyRelayCard(
    accountEmail: String?,
    suggestedContact: Contact?,
    onClose: () -> Unit
) {
    val ui = com.example.signvisionai.ui.language.LocalAppStrings.current
    val context = LocalContext.current
    val prefs = remember(context) { context.getSharedPreferences("emergency_relay_v1", Context.MODE_PRIVATE) }
    val account = accountEmail.orEmpty().trim().lowercase()
    // The active signed-in account owns the saved card on this phone.
    val prefix = "$account:"
    var message by remember(prefix) { mutableStateOf(prefs.getString(prefix + "message", DEFAULT_MESSAGE).orEmpty()) }
    var name by remember(prefix) { mutableStateOf(prefs.getString(prefix + "contact_name", "").orEmpty()) }
    var phone by remember(prefix) { mutableStateOf(prefs.getString(prefix + "phone", "").orEmpty()) }
    var notes by remember(prefix) { mutableStateOf(prefs.getString(prefix + "notes", "").orEmpty()) }
    var editing by remember { mutableStateOf(false) }

    Dialog(
        onDismissRequest = { if (editing) editing = false else onClose() },
        properties = DialogProperties(usePlatformDefaultWidth = false)
    ) {
        val dialogWindow = (LocalView.current.parent as? DialogWindowProvider)?.window
        DisposableEffect(dialogWindow, editing) {
            if (!editing) dialogWindow?.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
            onDispose { dialogWindow?.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON) }
        }

        Surface(Modifier.fillMaxSize(), color = BgInk, contentColor = TextPrimary) {
            if (editing) {
                RelayCardEditor(
                    message = message,
                    name = name,
                    phone = phone,
                    notes = notes,
                    suggestedContact = suggestedContact,
                    onCancel = { editing = false },
                    onSave = { newMessage, newName, newPhone, newNotes ->
                        prefs.edit()
                            .putString(prefix + "message", newMessage)
                            .putString(prefix + "contact_name", newName)
                            .putString(prefix + "phone", newPhone)
                            .putString(prefix + "notes", newNotes)
                            .apply()
                        message = newMessage
                        name = newName
                        phone = newPhone
                        notes = newNotes
                        editing = false
                    }
                )
            } else {
                Column(Modifier.fillMaxSize().windowInsetsPadding(WindowInsets.safeDrawing).padding(20.dp)) {
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        TextButton(onClick = onClose) { Text(ui.text("Close")) }
                        TextButton(onClick = { editing = true }) { Text(ui.text("Edit card")) }
                    }

                    Column(
                        Modifier.weight(1f).fillMaxWidth().verticalScroll(rememberScrollState())
                            .padding(top = 14.dp, bottom = 20.dp),
                        verticalArrangement = Arrangement.spacedBy(18.dp)
                    ) {
                        HorizontalDivider(color = MintPrimary)
                        Text(ui.text("Emergency Relay Card"), fontSize = 16.sp, fontWeight = FontWeight.Bold, color = MintPrimary)
                        Text(message.ifBlank { DEFAULT_MESSAGE }, fontSize = 32.sp, lineHeight = 40.sp, fontWeight = FontWeight.Bold)

                        if (phone.isNotBlank()) {
                            Card(colors = CardDefaults.cardColors(containerColor = MintTint)) {
                                Column(Modifier.fillMaxWidth().padding(16.dp), verticalArrangement = Arrangement.spacedBy(5.dp)) {
                                    Text(ui.text("Emergency contact"), color = MintPrimary, fontWeight = FontWeight.Bold)
                                    if (name.isNotBlank()) Text(name, color = TextPrimary, fontSize = 20.sp)
                                    Text(phone, color = TextPrimary, fontSize = 23.sp, fontWeight = FontWeight.SemiBold)
                                }
                            }
                        }

                        if (notes.isNotBlank()) {
                            HorizontalDivider(color = MintPrimary)
                            Text(ui.text("Medical notes"), color = MintPrimary, fontWeight = FontWeight.Bold)
                            Text(notes, color = TextPrimary, fontSize = 20.sp, lineHeight = 28.sp)
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun RelayCardEditor(
    message: String,
    name: String,
    phone: String,
    notes: String,
    suggestedContact: Contact?,
    onCancel: () -> Unit,
    onSave: (String, String, String, String) -> Unit
) {
    val ui = com.example.signvisionai.ui.language.LocalAppStrings.current
    var draftMessage by remember { mutableStateOf(message) }
    var draftName by remember { mutableStateOf(name) }
    var draftPhone by remember { mutableStateOf(phone) }
    var draftNotes by remember { mutableStateOf(notes) }
    var showPhoneError by remember { mutableStateOf(false) }

    Column(
        modifier = Modifier.fillMaxSize().windowInsetsPadding(WindowInsets.safeDrawing).imePadding()
            .verticalScroll(rememberScrollState()).padding(20.dp),
        verticalArrangement = Arrangement.spacedBy(13.dp)
    ) {
        Text(ui.text("Edit Emergency Relay Card"), fontSize = 24.sp, fontWeight = FontWeight.Bold)
        Text(ui.text("Enter only the details you want someone reading your card to see."), color = TextSecondary)
        OutlinedTextField(
            value = draftMessage,
            onValueChange = { draftMessage = it.take(240) },
            modifier = Modifier.fillMaxWidth(),
            label = { Text(ui.text("Message")) },
            maxLines = 4
        )
        if (suggestedContact != null) {
            TextButton(onClick = {
                draftName = suggestedContact.name.take(80)
                draftPhone = suggestedContact.phone.take(32)
                showPhoneError = false
            }) { Text(ui.text("Use saved SOS contact")) }
        }
        OutlinedTextField(
            value = draftName,
            onValueChange = { draftName = it.take(80); showPhoneError = false },
            modifier = Modifier.fillMaxWidth(),
            label = { Text(ui.text("Contact name (optional)")) },
            singleLine = true
        )
        OutlinedTextField(
            value = draftPhone,
            onValueChange = { draftPhone = it.take(32); showPhoneError = false },
            modifier = Modifier.fillMaxWidth(),
            label = { Text(ui.text("Contact number (optional)")) },
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone),
            isError = showPhoneError,
            supportingText = if (showPhoneError) {
                { Text(ui.text("Enter a phone number with its country code, such as +919876543210.")) }
            } else null,
            singleLine = true
        )
        OutlinedTextField(
            value = draftNotes,
            onValueChange = { draftNotes = it.take(500) },
            modifier = Modifier.fillMaxWidth(),
            label = { Text(ui.text("Medical notes (optional)")) },
            maxLines = 6
        )
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.End, verticalAlignment = Alignment.CenterVertically) {
            TextButton(onClick = onCancel) { Text(ui.text("Cancel")) }
            Button(onClick = {
                val normalized = SosHelper.normalizeE164Phone(draftPhone)
                if (normalized == null && (draftPhone.isNotBlank() || draftName.isNotBlank())) {
                    showPhoneError = true
                } else {
                    onSave(draftMessage.trim().ifBlank { DEFAULT_MESSAGE }, draftName.trim(), normalized.orEmpty(), draftNotes.trim())
                }
            }) { Text(ui.text("Save card")) }
        }
    }
}
