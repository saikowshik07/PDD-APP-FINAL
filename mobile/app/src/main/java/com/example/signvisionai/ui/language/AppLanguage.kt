package com.example.signvisionai.ui.language

import android.content.Context
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import org.json.JSONObject
import java.util.Locale

private val languages = linkedMapOf(
    "en" to "English",
    "te" to "తెలుగు",
    "ta" to "தமிழ்",
    "kn" to "ಕನ್ನಡ",
    "ml" to "മലയാളം",
    "hi" to "हिन्दी"
)
private val placeholder = Regex("\\{([0-9]+)\\}")

internal class AppStrings(private val entries: JSONObject = JSONObject()) {
    fun text(source: String, vararg values: Any?): String {
        val display = entries.optString(source, source)
        if (values.isEmpty()) return display
        return placeholder.replace(display) { match ->
            val index = match.groupValues[1].toInt()
            if (index in values.indices) values[index]?.toString().orEmpty() else match.value
        }
    }
}

internal val LocalAppStrings = staticCompositionLocalOf { AppStrings() }
private val LocalLanguage = compositionLocalOf { "en" }
private val LocalSetLanguage = staticCompositionLocalOf<(String) -> Unit> { {} }

@Composable
internal fun AppLanguageProvider(content: @Composable () -> Unit) {
    val context = LocalContext.current
    val prefs = remember(context) { context.getSharedPreferences("app_language_v1", Context.MODE_PRIVATE) }
    var selected by remember(prefs) {
        mutableStateOf(prefs.getString("language", null)?.takeIf(languages::containsKey)
            ?: Locale.getDefault().language.takeIf(languages::containsKey) ?: "en")
    }
    val strings = remember(selected) {
        if (selected == "en") AppStrings()
        else AppStrings(runCatching {
            context.assets.open("locales/$selected.json").bufferedReader().use { JSONObject(it.readText()) }
        }.getOrDefault(JSONObject()))
    }
    val change: (String) -> Unit = { code ->
        if (languages.containsKey(code)) {
            prefs.edit().putString("language", code).apply()
            selected = code
        }
    }
    CompositionLocalProvider(
        LocalAppStrings provides strings,
        LocalLanguage provides selected,
        LocalSetLanguage provides change,
        content = content
    )
}

@Composable
internal fun AppLanguageMenu(modifier: Modifier = Modifier) {
    val ui = LocalAppStrings.current
    val selected = LocalLanguage.current
    val change = LocalSetLanguage.current
    var open by remember { mutableStateOf(false) }
    Box(modifier) {
        TextButton(onClick = { open = true }) {
            Text(ui.text("App language") + "  ·  " + languages.getValue(selected))
        }
        DropdownMenu(expanded = open, onDismissRequest = { open = false }) {
            languages.forEach { (code, name) ->
                DropdownMenuItem(
                    text = { Text(name) },
                    trailingIcon = if (code == selected) ({ Text("✓") }) else null,
                    onClick = {
                        change(code)
                        open = false
                    },
                    contentPadding = PaddingValues(horizontal = 16.dp, vertical = 6.dp)
                )
            }
        }
    }
}
