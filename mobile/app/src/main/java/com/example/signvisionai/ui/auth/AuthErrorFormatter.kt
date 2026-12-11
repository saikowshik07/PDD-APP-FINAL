package com.example.signvisionai.ui.auth

import com.google.gson.JsonParser
import retrofit2.HttpException
import java.io.IOException
import java.net.SocketTimeoutException
import java.net.UnknownHostException

object AuthErrorFormatter {
    fun format(throwable: Throwable): String {
        return when (throwable) {
            is HttpException -> formatHttpError(throwable.code(), throwable.response()?.errorBody()?.string())
            is SocketTimeoutException -> "Sign-in timed out. The server may be waking up — please retry."
            is UnknownHostException -> "Cannot reach server hostname. Check your internet connection."
            is IOException -> "Network error while signing in. Check your connection and try again."
            else -> throwable.message ?: "Authentication failed. Please try again."
        }
    }

    fun formatHttpError(code: Int, rawErrorBody: String?): String {
        val serverMessage = extractServerMessage(rawErrorBody)
        return when (code) {
            401 -> if (!serverMessage.isNullOrBlank()) {
                "$serverMessage. If you have not created an account on this server yet, tap Sign Up below."
            } else {
                "Incorrect email or password, or account not registered on this server. Tap Sign Up to create an account."
            }
            400 -> when {
                serverMessage != null && serverMessage.contains("already registered", ignoreCase = true) ->
                    "$serverMessage. Tap 'Already have an account? Login' below to sign in."
                !serverMessage.isNullOrBlank() -> serverMessage
                else -> "Please check your email and password and try again."
            }
            429 -> "Too many sign-in attempts. Please wait a minute and try again."
            in 500..599 -> serverMessage?.let { "Server error: $it" }
                ?: "Server temporarily unavailable (HTTP $code). Please retry."
            else -> serverMessage ?: "Authentication failed (HTTP $code)."
        }
    }

    private fun extractServerMessage(rawErrorBody: String?): String? {
        if (rawErrorBody.isNullOrBlank()) return null
        return try {
            val obj = JsonParser.parseString(rawErrorBody).asJsonObject
            obj.get("error")?.asString?.trim()?.takeIf { it.isNotEmpty() }
        } catch (_: Exception) {
            null
        }
    }
}
