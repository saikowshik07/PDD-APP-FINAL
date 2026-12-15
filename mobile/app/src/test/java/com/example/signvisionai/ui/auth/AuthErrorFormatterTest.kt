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
    fun formats400And409DuplicateSignupIntoLoginPrompt() {
        val body400 = """{"error":"Email address already registered"}"""
            .toResponseBody("application/json".toMediaType())
        val ex400 = HttpException(Response.error<Any>(400, body400))
        val msg400 = AuthErrorFormatter.format(ex400)
        assertTrue(msg400.contains("Email address already registered"))
        assertTrue(msg400.contains("Login"))

        val body409 = """{"error":"Email address already registered","code":"EMAIL_ALREADY_REGISTERED","request_id":"ab12cd34ef56"}"""
            .toResponseBody("application/json".toMediaType())
        val msg409 = AuthErrorFormatter.format(HttpException(Response.error<Any>(409, body409)))
        assertTrue(msg409.contains("Email address already registered"))
        assertTrue(msg409.contains("Login"))
    }

    @Test
    fun formats503DatabaseOutageClearlyWithoutBlamingEmail() {
        val body = """{"error":"Account database is waking up or temporarily unavailable. Please retry.","code":"DB_TEMPORARILY_UNAVAILABLE","request_id":"99aabbccdd11"}"""
            .toResponseBody("application/json".toMediaType())
        val msg = AuthErrorFormatter.format(HttpException(Response.error<Any>(503, body)))

        assertTrue(msg.contains("waking up") || msg.contains("unavailable"))
        assertTrue(msg.contains("Ref: 99aabbccdd11"))
        assertFalse(msg.contains("Invalid email"))
    }

    @Test
    fun formatsTimeoutAndNetworkErrorsConcise() {
        val timeoutMsg = AuthErrorFormatter.format(SocketTimeoutException("timeout"))
        assertTrue(timeoutMsg.contains("Can’t connect"))
        val hostMsg = AuthErrorFormatter.format(java.net.UnknownHostException("offline"))
        assertTrue(hostMsg.contains("Can’t connect. Try again."))
    }
}
