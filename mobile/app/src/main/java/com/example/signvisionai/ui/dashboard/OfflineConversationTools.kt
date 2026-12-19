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
    var active by rememberSaveable { mutableStateOf<BatonMessage?>(null) }
    Column(
        Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(bottom = 18.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        Text("Visual Talk Baton", fontSize = 24.sp, fontWeight = FontWeight.Bold, color = TextPrimary)
        Text("Tap a cue and turn the screen toward the group.", color = TextSecondary)
        Surface(
            modifier = Modifier.fillMaxWidth().heightIn(min = 210.dp),
            shape = RoundedCornerShape(20.dp),
            color = if (active == BatonMessage.NEXT) MintTint else SurfaceSlate
        ) {
            Box(Modifier.padding(22.dp), contentAlignment = Alignment.Center) {
                Text(
                    active?.display ?: "Choose a conversation cue",
                    color = if (active == BatonMessage.NEXT) MintPrimary else TextPrimary,
                    fontSize = 38.sp, lineHeight = 43.sp, fontWeight = FontWeight.Bold, textAlign = TextAlign.Center
                )
            }
        }
        BatonMessage.entries.forEach { option ->
            if (active == option) {
                Button(onClick = { active = option }, modifier = Modifier.fillMaxWidth()) { Text(option.label) }
            } else {
                OutlinedButton(onClick = { active = option }, modifier = Modifier.fillMaxWidth()) { Text(option.label) }
            }
        }
        if (active != null) TextButton(onClick = { active = null }) { Text("Clear cue") }
    }
}

private enum class StepResponse(val message: String) {
    REPEAT("Please repeat this step."),
    SHOW("Please show me where or how.")
}

@Composable
internal fun MissedInstructionReplay() {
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
            TextButton(onClick = { showingPhotoTool = false }) { Text("Back to this step") }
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
        Text("Missed Instruction Replay", fontSize = 24.sp, fontWeight = FontWeight.Bold, color = TextPrimary)
        if (!playing) {
            Text("Ask the other person to type one instruction per line.", color = TextSecondary)
            OutlinedTextField(
                value = draft, onValueChange = { draft = it.take(3000) },
                label = { Text("Instructions") }, minLines = 4, maxLines = 10, modifier = Modifier.fillMaxWidth()
            )
            Button(enabled = steps.isNotEmpty(), onClick = {
                stepIndex = 0
                response = null
                finished = false
                playing = true
            }) { Text("Show first step") }
        } else if (finished) {
            Text("Instructions complete", color = MintPrimary, fontSize = 27.sp, fontWeight = FontWeight.Bold)
            Button(onClick = { stepIndex = 0; finished = false }) { Text("Review from the start") }
            TextButton(onClick = { playing = false }) { Text("Edit instructions") }
        } else {
            val step = steps.getOrNull(stepIndex)
            if (step != null) {
                Text("Step ${stepIndex + 1} of ${steps.size}", color = MintPrimary)
                Surface(shape = RoundedCornerShape(18.dp), color = SurfaceSlate) {
                    Text(step, Modifier.fillMaxWidth().padding(18.dp), color = TextPrimary, fontSize = 27.sp, lineHeight = 34.sp)
                }
                response?.let { request ->
                    Surface(shape = RoundedCornerShape(14.dp), color = MintTint) {
                        Text(request.message, Modifier.fillMaxWidth().padding(14.dp),
                            color = MintPrimary, fontWeight = FontWeight.Bold, fontSize = 22.sp)
                    }
                    if (request == StepResponse.SHOW) {
                        OutlinedButton(onClick = { showingPhotoTool = true }) { Text("Open photo marking") }
                    }
                }
                if (response == null) {
                    OutlinedButton(onClick = { response = StepResponse.REPEAT }) { Text("Repeat this step") }
                    OutlinedButton(onClick = { response = StepResponse.SHOW }) { Text("Show me") }
                } else {
                    TextButton(onClick = { response = null }) { Text("Clear request") }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedButton(enabled = stepIndex > 0, onClick = { stepIndex--; response = null }) { Text("Previous") }
                    Button(onClick = {
                        response = null
                        if (stepIndex + 1 < steps.size) stepIndex++ else finished = true
                    }) {
                        Text(if (stepIndex + 1 < steps.size) "Next step" else "Finish")
                    }
                }
                TextButton(onClick = { playing = false; response = null }) { Text("Edit instructions") }
            }
        }
    }
}
