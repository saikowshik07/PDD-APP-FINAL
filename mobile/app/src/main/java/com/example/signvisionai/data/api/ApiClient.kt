package com.example.signvisionai.data.api

import com.example.signvisionai.BuildConfig
import com.example.signvisionai.data.local.SessionManager
import okhttp3.OkHttpClient
import okhttp3.logging.HttpLoggingInterceptor
import retrofit2.Retrofit
import retrofit2.converter.gson.GsonConverterFactory
import java.util.concurrent.TimeUnit

object ApiClient {
    private var phoneModel: com.example.signvisionai.ml.PhoneRecognizer? = null

    @Synchronized private fun model(session: SessionManager) =
        phoneModel ?: com.example.signvisionai.ml.PhoneRecognizer(session.appContext).also { phoneModel = it }

    private var retrofit: Retrofit? = null
    private var currentBaseUrl: String = ""

    @Synchronized
    fun getApiService(sessionManager: SessionManager): ApiService {
        val rawUrl = sessionManager.serverUrl.trim().removeSuffix("/")
        require(rawUrl.startsWith("http://") || rawUrl.startsWith("https://")) {
            "Invalid API base URL: '$rawUrl'"
        }
        val serverUrl = "$rawUrl/"

        if (retrofit == null || currentBaseUrl != serverUrl) {
            currentBaseUrl = serverUrl

            val loggingInterceptor = HttpLoggingInterceptor().apply {
                level = if (BuildConfig.DEBUG) {
                    HttpLoggingInterceptor.Level.BASIC
                } else {
                    HttpLoggingInterceptor.Level.NONE
                }
            }

            val client = OkHttpClient.Builder()
                .connectTimeout(15, TimeUnit.SECONDS)
                .readTimeout(35, TimeUnit.SECONDS)
                .writeTimeout(25, TimeUnit.SECONDS)
                .callTimeout(45, TimeUnit.SECONDS)
                .addInterceptor(loggingInterceptor)
                .addInterceptor { chain ->
                    val original = chain.request()
                    val requestBuilder = original.newBuilder()

                    sessionManager.token?.let { jwtToken ->
                        if (jwtToken.isNotEmpty()) {
                            requestBuilder.header("Authorization", "Bearer $jwtToken")
                        }
                    }

                    val request = requestBuilder
                        .header("Content-Type", "application/json")
                        .method(original.method, original.body)
                        .build()

                    chain.proceed(request)
                }
                .build()

            retrofit = Retrofit.Builder()
                .baseUrl(serverUrl)
                .client(client)
                .addConverterFactory(GsonConverterFactory.create())
                .build()
        }

        val remote = retrofit!!.create(ApiService::class.java)
        return object : ApiService by remote {
            override suspend fun getModelStatus() = kotlinx.coroutines.withContext(kotlinx.coroutines.Dispatchers.Default) {
                retrofit2.Response.success(model(sessionManager).status())
            }
            override suspend fun predictSign(request: PredictRequest) = kotlinx.coroutines.withContext(kotlinx.coroutines.Dispatchers.Default) {
                retrofit2.Response.success(model(sessionManager).predict(request))
            }
        }
    }

    @Synchronized
    fun clearCache() {
        retrofit = null
        currentBaseUrl = ""
    }
}
