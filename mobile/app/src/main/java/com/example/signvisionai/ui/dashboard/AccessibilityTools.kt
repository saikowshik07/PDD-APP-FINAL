package com.example.signvisionai.ui.dashboard

import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.os.Build
import android.os.VibrationEffect
import android.os.Vibrator
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.automirrored.filled.ArrowForward
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Modifier
import androidx.compose.ui.Alignment
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.repeatOnLifecycle
import com.example.signvisionai.data.api.AccessibilityRoom
import com.example.signvisionai.data.api.AccessibilityRoomRequest
import com.example.signvisionai.data.api.ApiClient
import com.example.signvisionai.data.local.SessionManager
import com.example.signvisionai.theme.*
import com.google.gson.Gson
import com.google.zxing.BarcodeFormat
import com.google.zxing.qrcode.QRCodeWriter
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import retrofit2.HttpException

private enum class AccessibilityTool(val title: String, val description: String) {
    QUEUE("Silent Queue", "Get a visual alert when it’s your turn."),
    BELL("Vibration Doorbell", "Give visitors a QR code they can use to ring."),
    ANNOUNCEMENTS("Visual Announcements", "Host or join a room for written updates."),
    LECTURE("Lecture Key Moments", "Bookmark live captions with nearby context."),
    DRILL("Emergency Drill Mode", "Practice a drill using visual and vibration cues."),
    SHOW_WHERE("Show Me Where", "Mark a spot on a photo and attach an instruction."),
    TALK_BATON("Visual Talk Baton", "Show who has the turn in a conversation."),
    INSTRUCTIONS("Missed Instruction Replay", "Review written instructions one step at a time."),
    SAME_PAGE("Same Page", "Compare what two people understood and save the agreed details.")
}

@Composable
internal fun AccessibilityTools(session: SessionManager, openCameraGuide: () -> Unit, openEmergency: () -> Unit) {
    val ui = com.example.signvisionai.ui.language.LocalAppStrings.current
    var selected by rememberSaveable { mutableStateOf<AccessibilityTool?>(null) }
    androidx.activity.compose.BackHandler(selected != null) { selected = null }
    val tool = selected
    if (tool == null) {
        Column(
            Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(18.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Text(ui.text("Accessibility tools"), fontSize = 25.sp, fontWeight = FontWeight.Bold, color = TextPrimary)
            val groups = listOf(
                "Conversation" to listOf(AccessibilityTool.SAME_PAGE, AccessibilityTool.TALK_BATON,
                    AccessibilityTool.SHOW_WHERE, AccessibilityTool.INSTRUCTIONS),
                "Classroom and camera" to listOf(AccessibilityTool.LECTURE),
                "Everyday alerts" to listOf(AccessibilityTool.QUEUE, AccessibilityTool.BELL, AccessibilityTool.ANNOUNCEMENTS),
                "Emergency" to listOf(AccessibilityTool.DRILL)
            )
            groups.forEach { (heading, entries) ->
                Text(ui.text(heading), color = MintPrimary, fontWeight = FontWeight.SemiBold, modifier = Modifier.padding(top = 8.dp))
                entries.forEach { entry ->
                    ToolEntry(entry.title, entry.description) { selected = entry }
                }
                if (entries.contains(AccessibilityTool.DRILL)) {
                    ToolEntry("Emergency SOS and Relay Card", "Prepare an SOS draft or show your offline emergency card.", openEmergency)
                }
                if (entries.contains(AccessibilityTool.LECTURE)) {
                    ToolEntry("Camera Framing Guide", "Check whether your hands are fully in view.", openCameraGuide)
                }
            }
        }
    } else {
        Column(Modifier.fillMaxSize().padding(horizontal = 18.dp)) {
            TextButton(onClick = { selected = null }) { Text(ui.text("Back to tools")) }
            when (tool) {
                AccessibilityTool.LECTURE -> LectureKeyMoments(session.userEmail)
                AccessibilityTool.DRILL -> EmergencyDrill()
                AccessibilityTool.SHOW_WHERE -> ShowMeWhere()
                AccessibilityTool.TALK_BATON -> VisualTalkBaton()
                AccessibilityTool.INSTRUCTIONS -> MissedInstructionReplay()
                AccessibilityTool.SAME_PAGE -> SamePageScreen(session.userEmail)
                else -> AccessibilityRoomScreen(tool, session)
            }
        }
    }
}

@Composable
private fun ToolEntry(title: String, description: String, onClick: () -> Unit) {
    val ui = com.example.signvisionai.ui.language.LocalAppStrings.current
    OutlinedButton(
        onClick = onClick,
        modifier = Modifier.fillMaxWidth(),
        shape = androidx.compose.foundation.shape.RoundedCornerShape(13.dp),
        contentPadding = PaddingValues(horizontal = 15.dp, vertical = 12.dp)
    ) {
        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
            Text(ui.text(title), color = TextPrimary, fontWeight = FontWeight.SemiBold)
            Text(ui.text(description), color = TextSecondary, style = MaterialTheme.typography.bodySmall)
        }
        Icon(androidx.compose.material.icons.Icons.AutoMirrored.Filled.ArrowForward,
            contentDescription = null, modifier = Modifier.padding(start = 8.dp).size(16.dp))
    }
}

@Suppress("DEPRECATION")
internal fun accessibilityVibration(context: Context, pattern: LongArray = longArrayOf(0, 130, 100, 190)) {
    val vibrator = context.getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator ?: return
    if (!vibrator.hasVibrator()) return
    if (Build.VERSION.SDK_INT >= 26) {
        vibrator.vibrate(VibrationEffect.createWaveform(pattern, -1))
    } else {
        vibrator.vibrate(pattern, -1)
    }
}

@Composable
private fun AccessibilityRoomScreen(tool: AccessibilityTool, session: SessionManager) {
    val ui = com.example.signvisionai.ui.language.LocalAppStrings.current
    val context = LocalContext.current
    val owner = LocalLifecycleOwner.current
    val scope = rememberCoroutineScope()
    val api = remember(session) { ApiClient.getApiService(session) }
    val kind = tool.name.lowercase()
    val prefs = remember(context) { context.getSharedPreferences("accessibility_rooms_v1", Context.MODE_PRIVATE) }
    val key = "${session.userEmail.orEmpty()}:$kind"
    val gson = remember { Gson() }
    var room by remember(key) {
        mutableStateOf(runCatching { gson.fromJson(prefs.getString(key, null), AccessibilityRoom::class.java) }.getOrNull())
    }
    var title by rememberSaveable(kind) { mutableStateOf(if (tool == AccessibilityTool.BELL) "My doorbell" else "") }
    var joinCode by rememberSaveable { mutableStateOf("") }
    var status by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }

    fun setRoom(next: AccessibilityRoom?) {
        room = next
        val editor = prefs.edit()
        if (next == null) editor.remove(key) else editor.putString(key, gson.toJson(next))
        editor.apply()
    }

    fun attempt(onFailure: String, action: suspend () -> Unit) {
        if (busy) return
        busy = true
        status = ""
        scope.launch {
            try {
                action()
            } catch (error: CancellationException) {
                throw error
            } catch (_: Exception) {
                status = onFailure
            } finally {
                busy = false
            }
        }
    }

    val active = room
    LaunchedEffect(active?.id, owner) {
        if (active == null) return@LaunchedEffect
        owner.lifecycle.repeatOnLifecycle(Lifecycle.State.RESUMED) {
            while (room?.id == active.id) {
                try {
                    val refreshed = api.getAccessibilityRoom(active.id)
                    val current = room?.takeIf { it.id == refreshed.id } ?: break
                    val lastSeen = current.events.lastOrNull()?.sequence ?: 0
                    if (refreshed.events.any { it.sequence > lastSeen }) accessibilityVibration(context)
                    if (refreshed.events != current.events) setRoom(refreshed.copy(writer = current.writer, shareUrl = current.shareUrl))
                    status = ""
                } catch (error: CancellationException) {
                    throw error
                } catch (error: HttpException) {
                    if (error.code() in listOf(401, 404)) {
                        if (error.code() == 404) setRoom(null)
                        status = if (error.code() == 404) "The room has closed or expired." else "Sign in again to receive updates."
                        break
                    }
                    status = "Connection unavailable. Retrying…"
                } catch (_: Exception) {
                    status = "Connection unavailable. Retrying…"
                }
                delay(2_000L)
            }
        }
    }

    Column(
        Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(bottom = 16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Text(ui.text(tool.title), color = TextPrimary, fontSize = 24.sp, fontWeight = FontWeight.Bold)
        if (status.isNotEmpty()) Text(status, color = TextSecondary)
        if (active == null) {
            val label = if (tool == AccessibilityTool.QUEUE) "Queue ticket number" else "Name"
            OutlinedTextField(title, { title = it.take(60) }, label = { Text(ui.text(label)) }, singleLine = true, modifier = Modifier.fillMaxWidth())
            Button(
                onClick = {
                    attempt("Could not create the room. Check your connection and try again.") {
                        setRoom(api.createAccessibilityRoom(AccessibilityRoomRequest(kind, title.trim())))
                    }
                },
                enabled = !busy && title.isNotBlank()
            ) {
                Text(when (tool) {
                    AccessibilityTool.QUEUE -> ui.text("Create ticket")
                    AccessibilityTool.BELL -> ui.text("Create doorbell")
                    else -> ui.text("Host announcements")
                })
            }
            if (tool == AccessibilityTool.ANNOUNCEMENTS) {
                HorizontalDivider()
                OutlinedTextField(joinCode, { joinCode = it.filterNot(Char::isWhitespace).take(16) },
                    label = { Text(ui.text("Join code")) }, singleLine = true, modifier = Modifier.fillMaxWidth())
                Button(
                    onClick = {
                        attempt("Could not join. Check the room code and your connection.") {
                            val joined = api.getAccessibilityRoom(joinCode.lowercase())
                            if (joined.kind == kind) setRoom(joined) else status = "This is not an announcements code."
                        }
                    },
                    enabled = !busy && joinCode.length == 16
                ) { Text(ui.text("Join announcements")) }
            }
        } else {
            Text(active.title, color = TextPrimary, fontSize = 20.sp, fontWeight = FontWeight.Bold)
            Text(ui.text("Keep this screen open for live alerts."), color = TextSecondary)
            val events = active.events.takeLast(if (tool == AccessibilityTool.ANNOUNCEMENTS) 10 else 1)
            if (events.isEmpty()) Text(ui.text("Waiting for an update…"), color = TextMuted)
            events.asReversed().forEach { event ->
                Surface(shape = androidx.compose.foundation.shape.RoundedCornerShape(12.dp), color = MintTint) {
                    Text(event.message, Modifier.fillMaxWidth().padding(14.dp), color = TextPrimary, fontSize = 20.sp, fontWeight = FontWeight.SemiBold)
                }
            }

            if (tool == AccessibilityTool.ANNOUNCEMENTS && active.writer != null) {
                Text(ui.text("Join code: {0}", active.id.uppercase()), color = MintPrimary, fontWeight = FontWeight.Bold)
                OutlinedButton(onClick = { shareText(context, "SignVision announcements code: ${active.id.uppercase()}") }) {
                    Text(ui.text("Share join code"))
                }
            }
            active.shareUrl?.let { url ->
                Text(when (tool) {
                    AccessibilityTool.QUEUE -> ui.text("Ask staff to scan the QR and call your ticket.")
                    AccessibilityTool.BELL -> ui.text("Visitors scan this QR to ring the doorbell.")
                    else -> ui.text("Scan on the host’s device to send announcements.")
                }, color = TextSecondary)
                val qr = remember(url) {
                    val matrix = QRCodeWriter().encode(url, BarcodeFormat.QR_CODE, 416, 416)
                    val pixels = IntArray(matrix.width * matrix.height) { index ->
                        if (matrix[index % matrix.width, index / matrix.width]) android.graphics.Color.BLACK
                        else android.graphics.Color.WHITE
                    }
                    Bitmap.createBitmap(pixels, matrix.width, matrix.height, Bitmap.Config.ARGB_8888).asImageBitmap()
                }
                Image(qr, "QR code for ${tool.title}", Modifier.size(196.dp).align(Alignment.CenterHorizontally))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedButton(onClick = { shareText(context, url) }) { Text(ui.text("Share QR link")) }
                    if (tool == AccessibilityTool.ANNOUNCEMENTS) {
                        TextButton(onClick = {
                            runCatching { context.startActivity(Intent(Intent.ACTION_VIEW, android.net.Uri.parse(url))) }
                                .onFailure { status = "No browser available. Share the link to another device." }
                        }) { Text(ui.text("Open host page")) }
                    }
                }
                Text(ui.text("The sharing link expires automatically."), color = TextMuted)
            }
            if (active.writer != null && active.shareUrl == null) {
                Text(ui.text("Close this room and create a new one to get its sharing link."), color = TextSecondary)
            }
            TextButton(
                enabled = !busy,
                onClick = {
                    if (active.writer == null) setRoom(null)
                    else attempt("Could not close the room. Check your connection and try again.") {
                        api.closeAccessibilityRoom(active.id)
                        setRoom(null)
                    }
                }
            ) { Text(if (active.writer == null) ui.text("Leave room") else ui.text("Close room")) }
        }
        if (busy) CircularProgressIndicator(Modifier.size(28.dp))
    }
}

private fun shareText(context: Context, value: String) {
    val intent = Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, value)
    context.startActivity(Intent.createChooser(intent, null))
}

@Composable
private fun EmergencyDrill() {
    val ui = com.example.signvisionai.ui.language.LocalAppStrings.current
    val context = LocalContext.current
    var step by rememberSaveable { mutableIntStateOf(-1) }
    val steps = listOf(
        "Look at the drill leader for instructions.",
        "Follow the marked route or directions from staff.",
        "Check in with the drill leader at the assembly point."
    )
    Column(
        Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(bottom = 16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        Text(ui.text("Emergency Drill Mode"), color = TextPrimary, fontWeight = FontWeight.Bold, fontSize = 24.sp)
        Text(ui.text("Practice only. Follow your school or workplace’s drill procedure."), color = TextSecondary)
        when {
            step < 0 -> Button(onClick = { step = 0; accessibilityVibration(context) }) { Text(ui.text("Start practice drill")) }
            step == steps.size -> {
                Text(ui.text("Drill complete"), color = MintPrimary, fontSize = 26.sp)
                Button(onClick = { step = -1 }) { Text(ui.text("Reset")) }
            }
            else -> {
                Text(ui.text("Step {0} of {1}", step + 1, steps.size), color = MintPrimary)
                Icon(
                    imageVector = when (step) {
                        0 -> androidx.compose.material.icons.Icons.Default.Info
                        1 -> androidx.compose.material.icons.Icons.AutoMirrored.Filled.ArrowForward
                        else -> androidx.compose.material.icons.Icons.Default.CheckCircle
                    },
                    contentDescription = null, modifier = Modifier.size(52.dp), tint = MintPrimary
                )
                Text(ui.text(steps[step]), color = TextPrimary, fontSize = 26.sp, fontWeight = FontWeight.Bold)
                Button(onClick = { step++; accessibilityVibration(context) }) {
                    Text(if (step + 1 == steps.size) ui.text("Finish drill") else ui.text("Next step"))
                }
                TextButton(onClick = { step = -1 }) { Text(ui.text("End practice")) }
            }
        }
    }
}
