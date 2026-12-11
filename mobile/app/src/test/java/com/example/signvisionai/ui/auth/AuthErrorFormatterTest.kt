package com.example.signvisionai.ui.auth

import okhttp3.MediaType.Companion.toMediaType
import okhttp3.ResponseBody.Companion.toResponseBody
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import retrofit2.HttpException
import retrofit2.Response
import java.net.SocketTimeoutException

class AuthErrorFormatterTest {

    @Test
    fun formats401IntoClearSignInMessageInsteadOfRawHttpCode() {
        val msg = AuthErrorFormatter.formatHttpError(401, """{"error":"Invalid email or password"}""")
        assertTrue(msg.contains("Invalid email or password"))
        assertTrue(msg.contains("Sign Up"))
        assertFalse(msg.contains("HTTP 401"))
    }

    @Test
    fun formats400HttpExceptionFromRetrofitWithServerValidationMessage() {
        val body = """{"error":"Email address already registered"}"""
            .toResponseBody("application/json".toMediaType())
        val ex = HttpException(Response.error<Any>(400, body))

        val msg = AuthErrorFormatter.format(ex)

        assertTrue(msg.contains("Email address already registered"))
        assertTrue(msg.contains("Login"))
        assertFalse(msg.contains("HTTP 400"))
    }

    @Test
    fun formatsTimeoutWithHelpfulRetryMessage() {
        val msg = AuthErrorFormatter.format(SocketTimeoutException("timeout"))
        assertTrue(msg.contains("timed out"))
    }
}
