package com.example.signvisionai.data.api

import android.content.Context
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.net.NetworkRequest
import android.util.Log
import com.example.signvisionai.data.local.SessionManager
import com.google.gson.Gson
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import retrofit2.HttpException
import java.io.IOException
import java.net.SocketTimeoutException
import java.net.UnknownHostException

enum class BackendPhase {
    CONNECTING,
    WARMING_UP,
    READY,
    ERROR
}

data class ConnectionUiState(
    val phase: BackendPhase = BackendPhase.CONNECTING,
    val statusLabel: String = "Connecting",
    val detail: String = "Checking backend reachability...",
    val backendReachable: Boolean = false,
    val modelReady: Boolean = false,
    val serverUrl: String = "",
    val coldStartMs: Long? = null,
    val supportedLanguages: List<String> = emptyList(),
    val supportedLabels: Map<String, List<String>> = emptyMap(),
    val unsupportedLabels: Map<String, List<String>> = emptyMap(),
    val registrationReady: Boolean = true,
    val registrationMessage: String? = null,
    val attempt: Int = 1,
    val maxAttempts: Int = 3
)

interface BackendProbe {
    suspend fun checkHealth(): HealthResponse
    suspend fun checkModelStatus(): ModelStatusResponse
}

class RetrofitBackendProbe(
    private val sessionManager: SessionManager
) : BackendProbe {
    private val gson = Gson()

    override suspend fun checkHealth(): HealthResponse {
        return ApiClient.getApiService(sessionManager).checkHealth()
    }

    override suspend fun checkModelStatus(): ModelStatusResponse {
        val response = ApiClient.getApiService(sessionManager).getModelStatus()
        val body = response.body()
        if (body != null) return body

        val errBody = response.errorBody()?.string()
        if (errBody != null) {
            if (errBody.isNotBlank()) {
                try {
                    return gson.fromJson(errBody, ModelStatusResponse::class.java)
                } catch (_: Exception) {
                    // Fall through to generic status
                }
            }
        }
        val isTransientWarmup = response.code() in setOf(502, 503, 504)
        return ModelStatusResponse(
            status = if (isTransientWarmup) "warming_up" else "unavailable",
            ready = false,
            backendReachable = true,
            message = if (isTransientWarmup) {
                "Cloud backend is waking up (HTTP ${response.code()}). Retrying..."
            } else {
                "Model readiness check returned HTTP ${response.code()}"
            }
        )
    }
}

class BackendConnectionChecker(
    private val probe: BackendProbe,
    private val serverUrlProvider: () -> String,
    private val delayFn: suspend (Long) -> Unit = { delay(it) },
    private val maxAttempts: Int = 3,
    private val baseBackoffMs: Long = 1000L
) {
    suspend fun runCheck(onState: (ConnectionUiState) -> Unit): ConnectionUiState {
        val serverUrl = serverUrlProvider()
        val startMs = System.currentTimeMillis()
        var lastError = "Unable to reach backend"
        var backendReachable = false
        var regReady = true
        var regMessage: String? = null

        for (attempt in 1..maxAttempts) {
            onState(
                ConnectionUiState(
                    phase = if (attempt == 1) BackendPhase.CONNECTING else BackendPhase.WARMING_UP,
                    statusLabel = if (attempt == 1) "Connecting" else "Warming up",
                    detail = if (attempt == 1) {
                        "Checking backend at $serverUrl..."
                    } else {
                        "Backend waking up or retrying ($attempt/$maxAttempts)..."
                    },
                    backendReachable = false,
                    modelReady = false,
                    serverUrl = serverUrl,
                    attempt = attempt,
                    maxAttempts = maxAttempts
                )
            )

            try {
                val health = probe.checkHealth()
                if (!health.status.equals("ok", ignoreCase = true)) {
                    throw IllegalStateException("Unexpected health status: ${health.status}")
                }
                regReady = health.registrationReady ?: true
                regMessage = health.registrationMessage
                backendReachable = true
                break
            } catch (e: Exception) {
                lastError = formatExceptionMessage(e)
                if (attempt < maxAttempts) {
                    val waitMs = baseBackoffMs * (1L shl (attempt - 1))
                    delayFn(waitMs)
                }
            }
        }

        if (!backendReachable) {
            val errorState = ConnectionUiState(
                phase = BackendPhase.ERROR,
                statusLabel = "Offline",
                detail = lastError,
                backendReachable = false,
                modelReady = false,
                serverUrl = serverUrl,
                attempt = maxAttempts,
                maxAttempts = maxAttempts
            )
            onState(errorState)
            return errorState
        }

        // Step 2: Check model readiness separately
        for (attempt in 1..maxAttempts) {
            onState(
                ConnectionUiState(
                    phase = BackendPhase.WARMING_UP,
                    statusLabel = "Warming up",
                    detail = "Backend connected. Verifying sign recognition models ($attempt/$maxAttempts)...",
                    backendReachable = true,
                    modelReady = false,
                    serverUrl = serverUrl,
                    attempt = attempt,
                    maxAttempts = maxAttempts
                )
            )

            try {
                val modelStatus = probe.checkModelStatus()
                val elapsed = System.currentTimeMillis() - startMs
                val supported = modelStatus.models.mapValues { it.value.supportedLabels }
                val unsupported = modelStatus.models.mapValues { it.value.unsupportedLabels }

                if (modelStatus.ready) {
                    val readyState = ConnectionUiState(
                        phase = BackendPhase.READY,
                        statusLabel = if (regReady) "Ready" else "Models ready • Signup unavailable",
                        detail = if (regReady) {
                            "Backend & models ready (${elapsed} ms)"
                        } else {
                            regMessage ?: "Recognition models ready, but account database is temporarily unavailable."
                        },
                        backendReachable = true,
                        modelReady = true,
                        serverUrl = serverUrl,
                        coldStartMs = modelStatus.coldStartMs ?: elapsed,
                        supportedLanguages = modelStatus.supportedLanguages,
                        supportedLabels = supported,
                        unsupportedLabels = unsupported,
                        registrationReady = regReady,
                        registrationMessage = regMessage,
                        attempt = attempt,
                        maxAttempts = maxAttempts
                    )
                    onState(readyState)
                    return readyState
                }

                if (modelStatus.status.equals("warming_up", ignoreCase = true) && attempt < maxAttempts) {
                    val waitMs = baseBackoffMs * (1L shl (attempt - 1))
                    delayFn(waitMs)
                    continue
                }

                val modelError = ConnectionUiState(
                    phase = BackendPhase.ERROR,
                    statusLabel = "Models unavailable",
                    detail = modelStatus.message
                        ?: "Backend is reachable, but ISL/ASL inference models are not loaded.",
                    backendReachable = true,
                    modelReady = false,
                    serverUrl = serverUrl,
                    coldStartMs = modelStatus.coldStartMs ?: elapsed,
                    supportedLanguages = modelStatus.supportedLanguages,
                    supportedLabels = supported,
                    unsupportedLabels = unsupported,
                    registrationReady = regReady,
                    registrationMessage = regMessage,
                    attempt = attempt,
                    maxAttempts = maxAttempts
                )
                onState(modelError)
                return modelError
            } catch (e: Exception) {
                lastError = formatExceptionMessage(e)
                if (attempt < maxAttempts) {
                    val waitMs = baseBackoffMs * (1L shl (attempt - 1))
                    delayFn(waitMs)
                }
            }
        }

        val fallbackError = ConnectionUiState(
            phase = BackendPhase.ERROR,
            statusLabel = "Model check failed",
            detail = "Backend reachable, but model readiness failed: $lastError",
            backendReachable = true,
            modelReady = false,
            serverUrl = serverUrl,
            attempt = maxAttempts,
            maxAttempts = maxAttempts
        )
        onState(fallbackError)
        return fallbackError
    }

    private fun formatExceptionMessage(e: Exception): String {
        return when (e) {
            is SocketTimeoutException -> "Connection timed out (server may be cold-starting or unreachable)."
            is UnknownHostException -> "Cannot resolve server hostname. Check internet connection."
            is HttpException -> "Server returned HTTP ${e.code()}."
            is IOException -> e.message ?: "Network I/O error."
            else -> e.message ?: "Unexpected connection error."
        }
    }
}

object BackendConnectionMonitor {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private val _state = MutableStateFlow(ConnectionUiState())
    val state: StateFlow<ConnectionUiState> = _state.asStateFlow()

    @Volatile
    private var initialized = false
    private var activeJob: Job? = null
    private var sessionManagerRef: SessionManager? = null
    private var networkCallbackRegistered = false

    fun initialize(context: Context) {
        val appContext = context.applicationContext
        if (sessionManagerRef == null) {
            sessionManagerRef = SessionManager(appContext)
        }
        if (!networkCallbackRegistered) {
            registerNetworkCallback(appContext)
        }
        if (!initialized) {
            initialized = true
            checkNow(force = true)
        }
    }

    fun onAppResumed() {
        val current = _state.value
        if (current.phase != BackendPhase.READY && activeJob?.isActive != true) {
            checkNow(force = true)
        }
    }

    fun checkNow(force: Boolean = false) {
        val sm = sessionManagerRef ?: return
        if (!force && activeJob?.isActive == true) return
        activeJob?.cancel()
        activeJob = scope.launch {
            val checker = BackendConnectionChecker(
                probe = RetrofitBackendProbe(sm),
                serverUrlProvider = { sm.serverUrl },
                maxAttempts = 4,
                baseBackoffMs = 2000L
            )
            checker.runCheck { next ->
                _state.value = next
                Log.d("SignVisionDiag", "Connection phase=${next.phase} label=${next.statusLabel} regReady=${next.registrationReady} detail=${next.detail}")
            }
        }
    }

    private fun registerNetworkCallback(appContext: Context) {
        try {
            val cm = appContext.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager
                ?: return
            val request = NetworkRequest.Builder()
                .addCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
                .build()
            cm.registerNetworkCallback(request, object : ConnectivityManager.NetworkCallback() {
                override fun onAvailable(network: Network) {
                    val current = _state.value
                    if (current.phase == BackendPhase.ERROR || !current.backendReachable) {
                        checkNow(force = true)
                    }
                }
            })
            networkCallbackRegistered = true
        } catch (_: Exception) {
            // Ignore if network callback registration fails on restricted devices
        }
    }
}
