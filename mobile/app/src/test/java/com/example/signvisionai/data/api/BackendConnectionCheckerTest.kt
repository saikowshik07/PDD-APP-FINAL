package com.example.signvisionai.data.api

import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import java.net.SocketTimeoutException

class BackendConnectionCheckerTest {

    @Test
    fun check_transitionsConnectingToWarmingUpToReady() = runTest {
        val observedPhases = mutableListOf<BackendPhase>()
        val probe = object : BackendProbe {
            override suspend fun checkHealth() = HealthResponse("ok", "supabase", 12.0)
            override suspend fun checkModelStatus() = ModelStatusResponse(
                status = "ready",
                ready = true,
                backendReachable = true,
                supportedLanguages = listOf("ISL", "ASL")
            )
        }
        val checker = BackendConnectionChecker(
            probe = probe,
            serverUrlProvider = { "https://api.signvision.test" },
            delayFn = {}
        )

        val finalState = checker.runCheck { observedPhases.add(it.phase) }

        assertEquals(listOf(BackendPhase.CONNECTING, BackendPhase.WARMING_UP, BackendPhase.READY), observedPhases)
        assertTrue(finalState.backendReachable)
        assertTrue(finalState.modelReady)
        assertEquals("Ready", finalState.statusLabel)
    }

    @Test
    fun check_retriesWithExponentialBackoffOnTimeoutThenRecovers() = runTest {
        val recordedDelays = mutableListOf<Long>()
        var healthCalls = 0
        val probe = object : BackendProbe {
            override suspend fun checkHealth(): HealthResponse {
                healthCalls++
                if (healthCalls < 3) throw SocketTimeoutException("cold start")
                return HealthResponse("ok", "flatfile", 1.0)
            }

            override suspend fun checkModelStatus() = ModelStatusResponse(
                status = "ready",
                ready = true,
                supportedLanguages = listOf("ISL")
            )
        }
        val checker = BackendConnectionChecker(
            probe = probe,
            serverUrlProvider = { "https://api.signvision.test" },
            delayFn = { recordedDelays.add(it) },
            maxAttempts = 3,
            baseBackoffMs = 500L
        )

        val finalState = checker.runCheck {}

        assertEquals(listOf(500L, 1000L), recordedDelays)
        assertEquals(BackendPhase.READY, finalState.phase)
    }

    @Test
    fun check_reportsBackendReachableWhenModelsUnavailable() = runTest {
        val probe = object : BackendProbe {
            override suspend fun checkHealth() = HealthResponse("ok", "flatfile", 4.0)
            override suspend fun checkModelStatus() = ModelStatusResponse(
                status = "unavailable",
                ready = false,
                message = "No ISL/ASL model artifacts found"
            )
        }
        val checker = BackendConnectionChecker(
            probe = probe,
            serverUrlProvider = { "http://10.0.2.2:5000" },
            delayFn = {}
        )

        val finalState = checker.runCheck {}

        assertEquals(BackendPhase.ERROR, finalState.phase)
        assertTrue(finalState.backendReachable)
        assertFalse(finalState.modelReady)
        assertEquals("Models unavailable", finalState.statusLabel)
    }

    @Test
    fun check_distinguishesModelsReadyFromSignupDatabaseOutage() = runTest {
        val probe = object : BackendProbe {
            override suspend fun checkHealth() = HealthResponse(
                status = "ok",
                db = "supabase",
                uptime = 5.0,
                dbReachable = false,
                registrationReady = false,
                registrationStatus = "unavailable",
                registrationMessage = "Account database is waking up"
            )

            override suspend fun checkModelStatus() = ModelStatusResponse(
                status = "ready",
                ready = true,
                supportedLanguages = listOf("ISL", "ASL")
            )
        }
        val checker = BackendConnectionChecker(
            probe = probe,
            serverUrlProvider = { "https://api.signvision.test" },
            delayFn = {}
        )

        val finalState = checker.runCheck {}

        assertTrue(finalState.modelReady)
        assertFalse(finalState.registrationReady)
        assertEquals("Models ready • Signup unavailable", finalState.statusLabel)
    }
}
