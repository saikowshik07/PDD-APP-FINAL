package com.example.signvisionai.ml

import android.content.Context
import com.google.gson.Gson
import com.google.gson.reflect.TypeToken
import kotlin.math.sqrt

internal data class PersonalSign(val phrase: String, val samples: List<DoubleArray>)

internal object PersonalSigns {
    const val SAMPLE_COUNT = 3
    const val MAX_SIGNS = 20
    const val MAX_PHRASE_LENGTH = 100
    private const val MATCH_DISTANCE = 0.12
    private const val MIN_SEPARATION = 0.025

    fun consistent(samples: List<DoubleArray>, next: DoubleArray): Boolean =
        samples.all { distance(it, next) <= MATCH_DISTANCE }

    fun tooSimilar(signs: List<PersonalSign>, sample: DoubleArray): Boolean =
        signs.any { sign -> sign.samples.any { distance(it, sample) <= MATCH_DISTANCE } }

    fun match(signs: List<PersonalSign>, features: DoubleArray): String? {
        val ranked = signs.map { sign -> sign to sign.samples.minOf { distance(it, features) } }
            .sortedBy { it.second }
        val best = ranked.firstOrNull() ?: return null
        if (best.second > MATCH_DISTANCE) return null
        val runnerUp = ranked.getOrNull(1)
        return best.first.phrase.takeIf { runnerUp == null || runnerUp.second - best.second >= MIN_SEPARATION }
    }

    private fun distance(a: DoubleArray, b: DoubleArray): Double {
        if (a[128] != b[128]) return Double.POSITIVE_INFINITY
        // Compare only the detected hands. For two hands include the distance between wrists.
        val length = if (a[128] == 1.0) 63 else 128
        var squared = 0.0
        for (i in 0 until length) {
            val difference = a[i] - b[i]
            squared += difference * difference
        }
        return sqrt(squared / length)
    }
}

internal class PersonalSignStore(context: Context) {
    private val prefs = context.getSharedPreferences("personal_signs_v1", Context.MODE_PRIVATE)
    private val gson = Gson()

    fun load(): List<PersonalSign> = runCatching {
        val type = object : TypeToken<List<PersonalSign>>() {}.type
        val signs = gson.fromJson<List<PersonalSign>>(prefs.getString("signs", "[]"), type).orEmpty()
        signs.filter { sign ->
            sign.phrase.isNotBlank() && sign.phrase.length <= PersonalSigns.MAX_PHRASE_LENGTH &&
                sign.samples.size == PersonalSigns.SAMPLE_COUNT && sign.samples.all { sample ->
                    sample.size == 129 && sample.all(Double::isFinite) && sample[128] in listOf(1.0, 2.0)
                }
        }.take(PersonalSigns.MAX_SIGNS)
    }.getOrDefault(emptyList())

    fun save(signs: List<PersonalSign>) {
        prefs.edit().putString("signs", gson.toJson(signs)).apply()
    }
}
