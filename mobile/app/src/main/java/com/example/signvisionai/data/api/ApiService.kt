package com.example.signvisionai.data.api

import retrofit2.Response
import retrofit2.http.*

interface ApiService {
    @GET("api/health")
    suspend fun checkHealth(): HealthResponse

    suspend fun getModelStatus(): Response<ModelStatusResponse>

    @POST("api/auth/register")
    suspend fun register(@Body request: RegisterRequest): AuthResponse

    @POST("api/auth/login")
    suspend fun login(@Body request: LoginRequest): AuthResponse

    @GET("api/users/profile")
    suspend fun getProfile(): UserResponse

    @PUT("api/users/settings")
    suspend fun updateSettings(@Body request: SettingsUpdateRequest): AuthResponse

    @GET("api/contacts")
    suspend fun getContacts(): List<Contact>

    @POST("api/contacts")
    suspend fun addContact(@Body contact: Contact): Contact

    @PUT("api/contacts/{id}")
    suspend fun updateContact(@Path("id") id: String, @Body contact: Contact): Contact

    @DELETE("api/contacts/{id}")
    suspend fun deleteContact(@Path("id") id: String): Map<String, String>

    @POST("api/translations")
    suspend fun addTranslation(@Body request: TranslationRequest): Translation

    @GET("api/translations/history")
    suspend fun getTranslationHistory(): List<Translation>

    @POST("api/learning/progress")
    suspend fun addLearningProgress(@Body request: LearningProgressRequest): LearningProgressResponse

    @POST("api/emergency/sos")
    suspend fun sendEmergencySos(@Body request: SosRequest): SosResponse

    @POST("api/accessibility/rooms")
    suspend fun createAccessibilityRoom(@Body request: AccessibilityRoomRequest): AccessibilityRoom

    @GET("api/accessibility/rooms/{id}")
    suspend fun getAccessibilityRoom(@Path("id") id: String): AccessibilityRoom

    @DELETE("api/accessibility/rooms/{id}")
    suspend fun closeAccessibilityRoom(@Path("id") id: String): Map<String, Boolean>
}
