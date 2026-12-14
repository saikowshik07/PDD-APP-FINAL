package com.example.signvisionai.data.api

import com.google.gson.annotations.SerializedName

// Authentication DTOs
data class RegisterRequest(
    val name: String,
    val email: String,
    val password: String,
    @SerializedName("user_type") val userType: String = "public_user"
)

data class LoginRequest(
    val email: String,
    val password: String
)

data class AuthResponse(
    val message: String,
    val token: String,
    val user: UserResponse
)

data class UserResponse(
    val id: String,
    val name: String,
    val email: String,
    @SerializedName("user_type") val userType: String? = "public_user",
    @SerializedName("xp_points") val xpPoints: Int = 0,
    @SerializedName("learning_streak") val learningStreak: Int = 0,
    @SerializedName("accessibility_settings") val accessibilitySettings: AccessibilitySettings? = AccessibilitySettings()
)

data class AccessibilitySettings(
    @SerializedName("large_text") val largeText: Boolean = false,
    @SerializedName("high_contrast") val highContrast: Boolean = false,
    @SerializedName("voice_assistant") val voiceAssistant: Boolean = false
)

data class SettingsUpdateRequest(
    val name: String? = null,
    @SerializedName("user_type") val userType: String? = null,
    @SerializedName("xp_points") val xpPoints: Int? = null,
    @SerializedName("learning_streak") val learningStreak: Int? = null,
    @SerializedName("accessibility_settings") val accessibilitySettings: AccessibilitySettings? = null
)

// Contacts DTOs
data class Contact(
    val id: String?,
    @SerializedName("user_id") val userId: String?,
    val name: String,
    val phone: String,
    val category: String,
    val priority: Boolean = false
)

// Translations DTOs
data class Translation(
    val id: String?,
    @SerializedName("user_id") val userId: String?,
    @SerializedName("source_type") val sourceType: String,
    @SerializedName("source_content") val sourceContent: String,
    @SerializedName("translated_content") val translatedContent: String,
    val confidence: Double = 100.0,
    @SerializedName("created_at") val createdAt: String? = null
)

data class TranslationRequest(
    @SerializedName("source_type") val sourceType: String,
    @SerializedName("source_content") val sourceContent: String,
    @SerializedName("translated_content") val translatedContent: String,
    val confidence: Double = 100.0
)

// Learning DTOs
data class LearningProgressRequest(
    val category: String,
    @SerializedName("lesson_name") val lessonName: String,
    @SerializedName("xp_earned") val xpEarned: Int,
    @SerializedName("accuracy_score") val accuracyScore: Double
)

data class LearningProgressResponse(
    val progress: LearningProgressDetail
)

data class LearningProgressDetail(
    val id: String,
    @SerializedName("user_id") val userId: String,
    val category: String,
    @SerializedName("lesson_name") val lessonName: String,
    @SerializedName("xp_earned") val xpEarned: Int,
    @SerializedName("accuracy_score") val accuracyScore: Double,
    @SerializedName("completed_at") val completedAt: String
)

// SOS DTOs
data class SosRequest(
    @SerializedName("phrase_used") val phraseUsed: String,
    val location: String? = null
)

data class SosResponse(
    val status: String,
    val data: SosDetail
)

data class SosDetail(
    val id: String,
    @SerializedName("user_id") val userId: String,
    @SerializedName("phrase_used") val phraseUsed: String,
    val location: String?,
    @SerializedName("audio_played") val audioPlayed: Boolean,
    @SerializedName("created_at") val createdAt: String
)

// Health & Model Readiness DTOs
data class HealthResponse(
    val status: String,
    val db: String,
    val uptime: Double,
    val timestamp: String? = null,
    @SerializedName("db_reachable") val dbReachable: Boolean? = null,
    @SerializedName("registration_ready") val registrationReady: Boolean? = null,
    @SerializedName("registration_status") val registrationStatus: String? = null,
    @SerializedName("registration_message") val registrationMessage: String? = null
)

data class ModelLanguageInfo(
    val ready: Boolean = false,
    val format: String? = null,
    @SerializedName("supported_labels") val supportedLabels: List<String> = emptyList(),
    @SerializedName("unsupported_labels") val unsupportedLabels: List<String> = emptyList(),
    val reason: String? = null
)

data class ModelStatusResponse(
    val status: String, // "ready", "warming_up", "unavailable"
    val ready: Boolean,
    @SerializedName("backend_reachable") val backendReachable: Boolean = true,
    val message: String? = null,
    @SerializedName("cold_start_ms") val coldStartMs: Long? = null,
    @SerializedName("supported_languages") val supportedLanguages: List<String> = emptyList(),
    val models: Map<String, ModelLanguageInfo> = emptyMap()
)

// Prediction DTOs
data class PredictRequest(
    val language: String,
    val landmarks: List<List<Float>>? = null,
    @SerializedName("image_base64") val imageBase64: String? = null,
    val source: String = "camera",
    val mirrored: Boolean = false,
    @SerializedName("rotation_degrees") val rotationDegrees: Int = 0
)

data class PredictResponse(
    val status: String, // "predicted", "no_hand", "low_confidence", "unsupported", "model_unavailable"
    val prediction: String? = null,
    val confidence: Double = 0.0,
    val supported: Boolean = false,
    val language: String? = null,
    @SerializedName("latency_ms") val latencyMs: Long = 0,
    val message: String? = null,
    val error: String? = null
)
