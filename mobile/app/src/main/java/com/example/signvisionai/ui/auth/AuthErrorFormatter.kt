package com.example.signvisionai.ui.auth

import com.google.gson.JsonParser
import retrofit2.HttpException
import java.io.IOException
import java.net.SocketTimeoutException
import java.net.UnknownHostException

object AuthErrorFormatter {
    private data class ParsedServerError(
        val message: String?,
        val code: String?,
        val requestId: String?
    )

    fun format(throwable: Throwable): String {
        return when (throwable) {
            is HttpException -> formatHttpError(throwable.code(), throwable.response()?.errorBody()?.string())
            is SocketTimeoutException -> "Sign-in timed out. The server may be waking up — please retry."
            is UnknownHostException -> "Cannot reach server hostname. Check your internet connection."
            is IOException -> "Network error while contacting server. Check your connection and try again."
            else -> throwable.message ?: "Authentication failed. Please try again."
        }
    }

    fun formatHttpError(code: Int, rawErrorBody: String?): String {
        val parsed = parseServerError(rawErrorBody)
        val serverMessage = parsed.message
        val refSuffix = parsed.requestId?.let { " (Ref: $it)" } ?: ""
        return when (code) {
            401 -> if (!serverMessage.isNullOrBlank()) {
                "$serverMessage. If you have not created an account on this server yet, tap Sign Up below."
            } else {
                "Incorrect email or password, or account not registered on this server. Tap Sign Up to create an account."
            }
            409 -> "${serverMessage ?: "Email address already registered"}. Tap 'Already have an account? Login' below to sign in."
            400 -> when {
                serverMessage != null && serverMessage.contains("already registered", ignoreCase = true) ->
                    "$serverMessage. Tap 'Already have an account? Login' below to sign in."
                !serverMessage.isNullOrBlank() -> serverMessage
                else -> "Please check your name, email, and password and try again."
            }
            429 -> "Too many sign-in attempts. Please wait a minute and try again."
            503 -> "${serverMessage ?: "Account database temporarily unavailable"}$refSuffix. Please tap Retry in a few seconds."
            in 500..599 -> "${serverMessage ?: "Server error (HTTP $code)"}$refSuffix. Please retry shortly."
            else -> serverMessage ?: "Authentication failed (HTTP $code)."
        }
    }

    private fun parseServerError(rawErrorBody: String?): ParsedServerError {
        if (rawErrorBody.isNullOrBlank()) return ParsedServerError(null, null, null)
        return try {
            val obj = JsonParser.parseString(rawErrorBody).asJsonObject
            val msg = obj.get("error")?.asString?.trim()?.takeIf { it.isNotEmpty() }
            val code = obj.get("code")?.asString?.trim()?.takeIf { it.isNotEmpty() }
            val reqId = obj.get("request_id")?.asString?.trim()?.takeIf { it.isNotEmpty() }
            ParsedServerError(msg, code, reqId)
        } catch (_: Exception) {
            ParsedServerError(null, null, null)
        }
    }
}
