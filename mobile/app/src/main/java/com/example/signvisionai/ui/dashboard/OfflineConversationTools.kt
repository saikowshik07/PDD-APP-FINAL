package com.example.signvisionai.ui.dashboard

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.signvisionai.theme.*

private enum class BatonMessage(val label: String, val display: String) {
    SIGNING("Still signing", "I’m still signing"),
    NEXT("Your turn", "Your turn"),
    WAIT("Pause", "Please wait a moment")
}

@Composable
internal fun VisualTalkBaton() {
    val ui = com.example.signvisionai.ui.language.LocalAppStrings.current
    var active by rememberSaveable { mutableStateOf<BatonMessage?>(null) }
    Column(
        Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(bottom = 18.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        Text(ui.text("Visual Talk Baton"), fontSize = 24.sp, fontWeight = FontWeight.Bold, color = TextPrimary)
        Text(ui.text("Tap a cue and turn the screen toward the group."), color = TextSecondary)
        Surface(
            modifier = Modifier.fillMaxWidth().heightIn(min = 210.dp),
            shape = RoundedCornerShape(20.dp),
            color = if (active == BatonMessage.NEXT) MintTint else SurfaceSlate
        ) {
            Box(Modifier.padding(22.dp), contentAlignment = Alignment.Center) {
                Text(
                    ui.text(active?.display ?: "Choose a conversation cue"),
                    color = if (active == BatonMessage.NEXT) MintPrimary else TextPrimary,
                    fontSize = 38.sp, lineHeight = 43.sp, fontWeight = FontWeight.Bold, textAlign = TextAlign.Center
                )
            }
        }
        BatonMessage.entries.forEach { option ->
            if (active == option) {
                Button(onClick = { active = option }, modifier = Modifier.fillMaxWidth()) { Text(ui.text(option.label)) }
            } else {
                OutlinedButton(onClick = { active = option }, modifier = Modifier.fillMaxWidth()) { Text(ui.text(option.label)) }
            }
        }
        if (active != null) TextButton(onClick = { active = null }) { Text(ui.text("Clear cue")) }
    }
}

private enum class StepResponse(val message: String) {
    REPEAT("Please repeat this step."),
    SHOW("Please show me where or how.")
}

@Composable
internal fun MissedInstructionReplay() {
    val ui = com.example.signvisionai.ui.language.LocalAppStrings.current
    var draft by rememberSaveable { mutableStateOf("") }
    var playing by rememberSaveable { mutableStateOf(false) }
    var finished by rememberSaveable { mutableStateOf(false) }
    var stepIndex by rememberSaveable { mutableIntStateOf(0) }
    var response by rememberSaveable { mutableStateOf<StepResponse?>(null) }
    var showingPhotoTool by rememberSaveable { mutableStateOf(false) }
    val steps = remember(draft) { draft.lineSequence().map(String::trim).filter(String::isNotEmpty).toList() }

    if (showingPhotoTool) {
        BackHandler { showingPhotoTool = false }
        Column(Modifier.fillMaxSize()) {
            TextButton(onClick = { showingPhotoTool = false }) { Text(ui.text("Back to this step")) }
            ShowMeWhere()
        }
        return
    }

    BackHandler(playing) {
        playing = false
        response = null
    }
    Column(
        Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(bottom = 18.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        Text(ui.text("Missed Instruction Replay"), fontSize = 24.sp, fontWeight = FontWeight.Bold, color = TextPrimary)
        if (!playing) {
            Text(ui.text("Ask the other person to type one instruction per line."), color = TextSecondary)
            OutlinedTextField(
                value = draft, onValueChange = { draft = it.take(3000) },
                label = { Text(ui.text("Instructions")) }, minLines = 4, maxLines = 10, modifier = Modifier.fillMaxWidth()
            )
            Button(enabled = steps.isNotEmpty(), onClick = {
                stepIndex = 0
                response = null
                finished = false
                playing = true
            }) { Text(ui.text("Show first step")) }
        } else if (finished) {
            Text(ui.text("Instructions complete"), color = MintPrimary, fontSize = 27.sp, fontWeight = FontWeight.Bold)
            Button(onClick = { stepIndex = 0; finished = false }) { Text(ui.text("Review from the start")) }
            TextButton(onClick = { playing = false }) { Text(ui.text("Edit instructions")) }
        } else {
            val step = steps.getOrNull(stepIndex)
            if (step != null) {
                Text(ui.text("Step {0} of {1}", stepIndex + 1, steps.size), color = MintPrimary)
                Surface(shape = RoundedCornerShape(18.dp), color = SurfaceSlate) {
                    Text(step, Modifier.fillMaxWidth().padding(18.dp), color = TextPrimary, fontSize = 27.sp, lineHeight = 34.sp)
                }
                response?.let { request ->
                    Surface(shape = RoundedCornerShape(14.dp), color = MintTint) {
                        Text(ui.text(request.message), Modifier.fillMaxWidth().padding(14.dp),
                            color = MintPrimary, fontWeight = FontWeight.Bold, fontSize = 22.sp)
                    }
                    if (request == StepResponse.SHOW) {
                        OutlinedButton(onClick = { showingPhotoTool = true }) { Text(ui.text("Open photo marking")) }
                    }
                }
                if (response == null) {
                    OutlinedButton(onClick = { response = StepResponse.REPEAT }) { Text(ui.text("Repeat this step")) }
                    OutlinedButton(onClick = { response = StepResponse.SHOW }) { Text(ui.text("Show me")) }
                } else {
                    TextButton(onClick = { response = null }) { Text(ui.text("Clear request")) }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedButton(enabled = stepIndex > 0, onClick = { stepIndex--; response = null }) { Text(ui.text("Previous")) }
                    Button(onClick = {
                        response = null
                        if (stepIndex + 1 < steps.size) stepIndex++ else finished = true
                    }) {
                        Text(if (stepIndex + 1 < steps.size) ui.text("Next step") else ui.text("Finish"))
                    }
                }
                TextButton(onClick = { playing = false; response = null }) { Text(ui.text("Edit instructions")) }
            }
        }
    }
}
