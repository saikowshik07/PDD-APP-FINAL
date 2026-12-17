package com.example.signvisionai.data.local

import android.content.Context
import android.content.SharedPreferences
import com.example.signvisionai.BuildConfig
import com.example.signvisionai.R

class SessionManager(context: Context) {
    private val appContext: Context = context.applicationContext
    private val prefs: SharedPreferences =
        appContext.getSharedPreferences("signvision_prefs", Context.MODE_PRIVATE)

    companion object {
        private const val KEY_TOKEN = "jwt_token"
        private const val KEY_LEGACY_SERVER_URL = "server_url"
        private const val KEY_DEBUG_SERVER_OVERRIDE = "debug_server_url_override"
        private const val KEY_COMPILED_URL_SNAPSHOT = "compiled_api_base_url_snapshot"
        private const val KEY_USER_NAME = "user_name"
        private const val KEY_USER_EMAIL = "user_email"
        private const val KEY_USER_TYPE = "user_type"
        private const val KEY_XP = "xp_points"
        private const val KEY_STREAK = "learning_streak"
        private const val KEY_LARGE_TEXT = "large_text"
        private const val KEY_HIGH_CONTRAST = "high_contrast"
        private const val KEY_VOICE_ASSISTANT = "voice_assistant"
        private const val KEY_EMERGENCY_NAME = "emergency_contact_name"
        private const val KEY_EMERGENCY_PHONE = "emergency_contact_phone"
        private const val KEY_SOS_INCLUDE_LOCATION = "sos_include_location"
        private const val KEY_SOS_TEST_MODE = "sos_test_mode"
    }

    // Read from generated Android string resource so kotlinc can never inline a stale Java static final constant.
    val compiledApiBaseUrl: String
        get() = appContext.getString(R.string.api_base_url).trim().removeSuffix("/")

    init {
        val currentCompiled = compiledApiBaseUrl
        val previousSnapshot = prefs.getString(KEY_COMPILED_URL_SNAPSHOT, null)
        if (previousSnapshot != currentCompiled) {
            prefs.edit()
                .putString(KEY_COMPILED_URL_SNAPSHOT, currentCompiled)
                .remove(KEY_DEBUG_SERVER_OVERRIDE)
                .remove(KEY_LEGACY_SERVER_URL)
                .apply()
        } else if (prefs.contains(KEY_LEGACY_SERVER_URL)) {
            prefs.edit().remove(KEY_LEGACY_SERVER_URL).apply()
        }
    }

    var token: String?
        get() = prefs.getString(KEY_TOKEN, null)
        set(value) = prefs.edit().putString(KEY_TOKEN, value).apply()

    /**
     * Single source of truth for the backend URL:
     * - Production builds always use compiledApiBaseUrl (no manual entry required on install/reinstall).
     * - Debug builds default to compiledApiBaseUrl (from local.properties / Gradle config) and allow a developer override.
     */
    var serverUrl: String
        get() {
            if (!BuildConfig.DEBUG) {
                return compiledApiBaseUrl
            }
            val overrideUrl = prefs.getString(KEY_DEBUG_SERVER_OVERRIDE, null)?.trim()?.removeSuffix("/")
            return if (!overrideUrl.isNullOrEmpty()) overrideUrl else compiledApiBaseUrl
        }
        set(value) {
            if (!BuildConfig.DEBUG) return
            val cleaned = value.trim().removeSuffix("/")
            if (cleaned.isEmpty() || cleaned == compiledApiBaseUrl) {
                prefs.edit().remove(KEY_DEBUG_SERVER_OVERRIDE).apply()
            } else {
                prefs.edit().putString(KEY_DEBUG_SERVER_OVERRIDE, cleaned).apply()
            }
        }

    fun resetServerUrlToDefault() {
        prefs.edit().remove(KEY_DEBUG_SERVER_OVERRIDE).apply()
    }

    var userName: String?
        get() = prefs.getString(KEY_USER_NAME, null)
        set(value) = prefs.edit().putString(KEY_USER_NAME, value).apply()

    var userEmail: String?
        get() = prefs.getString(KEY_USER_EMAIL, null)
        set(value) = prefs.edit().putString(KEY_USER_EMAIL, value).apply()

    var userType: String?
        get() = prefs.getString(KEY_USER_TYPE, "public_user")
        set(value) = prefs.edit().putString(KEY_USER_TYPE, value).apply()

    var xpPoints: Int
        get() = prefs.getInt(KEY_XP, 0)
        set(value) = prefs.edit().putInt(KEY_XP, value).apply()

    var learningStreak: Int
        get() = prefs.getInt(KEY_STREAK, 0)
        set(value) = prefs.edit().putInt(KEY_STREAK, value).apply()

    var largeText: Boolean
        get() = prefs.getBoolean(KEY_LARGE_TEXT, false)
        set(value) = prefs.edit().putBoolean(KEY_LARGE_TEXT, value).apply()

    var highContrast: Boolean
        get() = prefs.getBoolean(KEY_HIGH_CONTRAST, false)
        set(value) = prefs.edit().putBoolean(KEY_HIGH_CONTRAST, value).apply()

    var voiceAssistant: Boolean
        get() = prefs.getBoolean(KEY_VOICE_ASSISTANT, false)
        set(value) = prefs.edit().putBoolean(KEY_VOICE_ASSISTANT, value).apply()

    // Keep local SOS recipients private to the signed-in account across logouts.
    private fun accountKey(key: String) = "$key:${userEmail?.trim()?.lowercase()}"

    var emergencyContactName: String?
        get() = prefs.getString(accountKey(KEY_EMERGENCY_NAME), null)
        set(value) = prefs.edit().putString(accountKey(KEY_EMERGENCY_NAME), value?.trim()).apply()

    var emergencyContactPhone: String?
        get() = prefs.getString(accountKey(KEY_EMERGENCY_PHONE), null)
        set(value) = prefs.edit().putString(accountKey(KEY_EMERGENCY_PHONE), value?.trim()).apply()

    var sosIncludeLocation: Boolean
        get() = prefs.getBoolean(KEY_SOS_INCLUDE_LOCATION, false)
        set(value) = prefs.edit().putBoolean(KEY_SOS_INCLUDE_LOCATION, value).apply()

    var sosTestMode: Boolean
        get() = prefs.getBoolean(KEY_SOS_TEST_MODE, true)
        set(value) = prefs.edit().putBoolean(KEY_SOS_TEST_MODE, value).apply()

    fun logout() {
        prefs.edit().apply {
            remove(KEY_TOKEN)
            remove(KEY_USER_NAME)
            remove(KEY_USER_EMAIL)
            remove(KEY_USER_TYPE)
            remove(KEY_XP)
            remove(KEY_STREAK)
        }.apply()
    }

    val isLoggedIn: Boolean
        get() = !token.isNullOrBlank()
}
