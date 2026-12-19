package com.example.signvisionai.ui.dashboard

import android.content.Context
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.signvisionai.theme.*
import com.google.gson.Gson
import com.google.gson.reflect.TypeToken
import java.text.DateFormat
import java.util.Date

private val detailLabels = listOf("Date", "Time", "Place", "Instruction")
private const val MAX_CARDS = 50
private data class AgreementCard(val title: String, val details: List<String>, val savedAt: Long)
private enum class AgreementStage { CARDS, FIRST, SECOND, REVIEW }

internal fun samePageDetailsMatch(first: String, second: String): Boolean =
    first.trim().replace(Regex("\\s+"), " ").equals(second.trim().replace(Regex("\\s+"), " "), ignoreCase = true)

@Composable
internal fun SamePageScreen(accountEmail: String?) {
    val ui = com.example.signvisionai.ui.language.LocalAppStrings.current
    val context = LocalContext.current
    val account = accountEmail.orEmpty().trim().lowercase()
    val prefs = remember(context) { context.getSharedPreferences("same_page_v1", Context.MODE_PRIVATE) }
    val gson = remember { Gson() }
    var cards by remember(account) {
        mutableStateOf(runCatching {
            val type = object : TypeToken<List<AgreementCard>>() {}.type
            gson.fromJson<List<AgreementCard>>(prefs.getString(account, "[]"), type).orEmpty()
                .filter { it.details.size == detailLabels.size }
        }.getOrDefault(emptyList()))
    }
    var stage by rememberSaveable { mutableStateOf(AgreementStage.CARDS) }
    var title by rememberSaveable { mutableStateOf("") }
    var first by rememberSaveable { mutableStateOf(ArrayList(detailLabels.map { "" })) }
    var second by rememberSaveable { mutableStateOf(ArrayList(detailLabels.map { "" })) }
    var agreed by rememberSaveable { mutableStateOf(ArrayList(detailLabels.map { "" })) }
    var confirmedByFirst by rememberSaveable { mutableStateOf(false) }
    var savedMessage by rememberSaveable { mutableStateOf("") }
    var deleteCard by remember { mutableStateOf<AgreementCard?>(null) }

    fun store(newCards: List<AgreementCard>): Boolean {
        val saved = prefs.edit().putString(account, gson.toJson(newCards)).commit()
        if (saved) cards = newCards
        return saved
    }

    fun cancelDraft() {
        stage = AgreementStage.CARDS
        confirmedByFirst = false
    }

    BackHandler(stage != AgreementStage.CARDS) {
        when (stage) {
            AgreementStage.REVIEW -> {
                confirmedByFirst = false
                stage = AgreementStage.SECOND
            }
            AgreementStage.SECOND -> stage = AgreementStage.FIRST
            else -> cancelDraft()
        }
    }

    deleteCard?.let { card ->
        AlertDialog(
            onDismissRequest = { deleteCard = null },
            title = { Text(ui.text("Delete this agreement?")) },
            text = { Text(card.title) },
            confirmButton = { TextButton(onClick = {
                if (!store(cards.filterNot { it.savedAt == card.savedAt })) savedMessage = "Could not delete the agreement. Try again."
                deleteCard = null
            }) { Text(ui.text("Delete")) } },
            dismissButton = { TextButton(onClick = { deleteCard = null }) { Text(ui.text("Keep")) } }
        )
    }

    key(stage) {
        Column(
            Modifier.fillMaxSize().imePadding().verticalScroll(rememberScrollState()).padding(bottom = 18.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Text(ui.text("Same Page"), fontSize = 25.sp, fontWeight = FontWeight.Bold, color = TextPrimary)

            when (stage) {
                AgreementStage.CARDS -> {
                    Text(ui.text("Compare what each person understood, then save the details you both confirm."), color = TextSecondary)
                    if (savedMessage.isNotBlank()) Text(savedMessage, color = TextSecondary)
                    Button(
                        enabled = cards.size < MAX_CARDS,
                        onClick = {
                            title = ""
                            first = ArrayList(detailLabels.map { "" })
                            second = ArrayList(detailLabels.map { "" })
                            agreed = ArrayList(detailLabels.map { "" })
                            confirmedByFirst = false
                            savedMessage = ""
                            stage = AgreementStage.FIRST
                        }
                    ) { Text(ui.text("New agreement")) }
                    if (cards.size >= MAX_CARDS) Text(ui.text("Remove a saved agreement to add another."), color = TextMuted)
                    cards.forEach { card ->
                        Surface(color = SurfaceSlate, shape = RoundedCornerShape(14.dp)) {
                            Column(Modifier.fillMaxWidth().padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                Text(card.title, fontSize = 19.sp, fontWeight = FontWeight.Bold, color = TextPrimary)
                                Text(ui.text("Confirmed • {0}", DateFormat.getDateTimeInstance().format(Date(card.savedAt))), color = MintPrimary)
                                card.details.forEachIndexed { i, value ->
                                    if (value.isNotBlank()) Text("${ui.text(detailLabels[i])}: $value", color = TextPrimary)
                                }
                                TextButton(onClick = { deleteCard = card }) { Text(ui.text("Delete agreement")) }
                            }
                        }
                    }
                }

                AgreementStage.FIRST, AgreementStage.SECOND -> {
                    val isFirst = stage == AgreementStage.FIRST
                    Text(if (isFirst) ui.text("Person 1") else ui.text("Person 2"), color = MintPrimary, fontSize = 20.sp)
                    Text(
                        if (isFirst) ui.text("Enter what you understood. Leave unused fields blank.")
                        else ui.text("Hand the phone to the other person. Enter what you understood."),
                        color = TextSecondary
                    )
                    if (isFirst) {
                        OutlinedTextField(
                            title, { title = it.take(70) }, label = { Text(ui.text("Title (optional)")) },
                            modifier = Modifier.fillMaxWidth(), singleLine = true
                        )
                    }
                    val entries = if (isFirst) first else second
                    detailLabels.forEachIndexed { i, label ->
                        OutlinedTextField(
                            entries[i],
                            { value ->
                                val updated = ArrayList(entries)
                                updated[i] = value.take(200)
                                if (isFirst) first = updated else second = updated
                            },
                            label = { Text(ui.text(label)) },
                            modifier = Modifier.fillMaxWidth(),
                            singleLine = i < 3
                        )
                    }
                    Button(
                        enabled = if (isFirst) first.any { it.isNotBlank() } else true,
                        onClick = {
                            if (isFirst) stage = AgreementStage.SECOND
                            else {
                                agreed = ArrayList(first.indices.map { i ->
                                    if (samePageDetailsMatch(first[i], second[i])) first[i].trim() else ""
                                })
                                confirmedByFirst = false
                                savedMessage = ""
                                stage = AgreementStage.REVIEW
                            }
                        }
                    ) { Text(if (isFirst) ui.text("Pass to person 2") else ui.text("Compare details")) }
                    TextButton(onClick = { cancelDraft() }) { Text(ui.text("Cancel agreement")) }
                }

                AgreementStage.REVIEW -> {
                    val used = detailLabels.indices.filter { first[it].isNotBlank() || second[it].isNotBlank() }
                    val ready = used.isNotEmpty() && used.all { agreed[it].isNotBlank() }
                    Text(
                        if (confirmedByFirst) ui.text("Person 1 confirmed. Hand the phone to person 2.")
                        else ui.text("Review the details together. Fill in the agreed value for each difference."),
                        color = TextSecondary
                    )
                    used.forEach { i ->
                        val mismatch = !samePageDetailsMatch(first[i], second[i])
                        Surface(color = if (mismatch) CoralSurface else MintTint, shape = RoundedCornerShape(14.dp)) {
                            Column(
                                Modifier.fillMaxWidth().padding(14.dp),
                                verticalArrangement = Arrangement.spacedBy(7.dp)
                            ) {
                                Text(ui.text(detailLabels[i]), color = TextPrimary, fontWeight = FontWeight.Bold)
                                if (mismatch) {
                                    Text(ui.text("Different answers"), color = CoralRed, fontWeight = FontWeight.SemiBold)
                                    Text(ui.text("Person 1: {0}", first[i].ifBlank { "Blank" }), color = TextPrimary)
                                    Text(ui.text("Person 2: {0}", second[i].ifBlank { "Blank" }), color = TextPrimary)
                                    OutlinedTextField(
                                        agreed[i], { value ->
                                            val updated = ArrayList(agreed)
                                            updated[i] = value.take(200)
                                            agreed = updated
                                            confirmedByFirst = false
                                        },
                                        label = { Text(ui.text("Agreed {0}", ui.text(detailLabels[i]).lowercase())) },
                                        modifier = Modifier.fillMaxWidth(),
                                        enabled = !confirmedByFirst
                                    )
                                } else {
                                    Text(agreed[i], color = TextPrimary, fontSize = 19.sp)
                                }
                            }
                        }
                    }
                    if (savedMessage.isNotBlank()) Text(savedMessage, color = TextSecondary)
                    Button(enabled = ready, onClick = {
                        if (!confirmedByFirst) {
                            confirmedByFirst = true
                        } else {
                            val timestamp = maxOf(System.currentTimeMillis(), (cards.firstOrNull()?.savedAt ?: 0L) + 1L)
                            val card = AgreementCard(title.trim().ifBlank { "Agreement" }, agreed.map(String::trim), timestamp)
                            if (store(listOf(card) + cards)) {
                                savedMessage = "Agreement saved."
                                cancelDraft()
                            } else savedMessage = "Could not save the agreement. Try again."
                        }
                    }) { Text(if (confirmedByFirst) ui.text("Person 2 confirms and saves") else ui.text("Person 1 confirms")) }
                    TextButton(onClick = {
                        if (confirmedByFirst) confirmedByFirst = false else stage = AgreementStage.SECOND
                    }) { Text(if (confirmedByFirst) ui.text("Change details") else ui.text("Edit person 2’s answers")) }
                    TextButton(onClick = { cancelDraft() }) { Text(ui.text("Cancel agreement")) }
                }
            }
        }
    }
}
