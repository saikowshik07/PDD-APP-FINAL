import java.io.FileInputStream
import java.net.URI
import java.util.Properties

plugins {
  alias(libs.plugins.android.application)
  alias(libs.plugins.kotlin.android)
  alias(libs.plugins.kotlin.compose)
  alias(libs.plugins.kotlin.serialization)
}

val localProperties = Properties().apply {
    val file = project.rootProject.file("local.properties")
    if (file.exists()) {
        FileInputStream(file).use { load(it) }
    }
}

fun resolveBuildSetting(key: String): String? {
    val gradleProp = providers.gradleProperty(key).orNull?.trim()
    if (!gradleProp.isNullOrEmpty()) return gradleProp
    val envVar = System.getenv(key)?.trim()
    if (!envVar.isNullOrEmpty()) return envVar
    val localProp = localProperties.getProperty(key)?.trim()
    if (!localProp.isNullOrEmpty()) return localProp
    return null
}

fun isDisallowedProductionHost(rawHost: String): Boolean {
    val host = rawHost.lowercase().trim().trim('[', ']')
    if (host.isEmpty()) return true
    if (host in setOf("localhost", "127.0.0.1", "::1", "0.0.0.0", "10.0.2.2", "10.0.3.2")) {
        return true
    }
    if (host.endsWith(".local") || host.endsWith(".localhost") || host.endsWith(".internal")) {
        return true
    }
    val ipv4Parts = host.split(".")
    if (ipv4Parts.size == 4 && ipv4Parts.all { it.toIntOrNull() in 0..255 }) {
        val o1 = ipv4Parts[0].toInt()
        val o2 = ipv4Parts[1].toInt()
        if (o1 == 10) return true
        if (o1 == 127) return true
        if (o1 == 169 && o2 == 254) return true
        if (o1 == 192 && o2 == 168) return true
        if (o1 == 172 && o2 in 16..31) return true
    }
    return false
}

fun validateProductionApiUrl(url: String): String? {
    if (url.isBlank()) {
        return "PROD_API_BASE_URL is required for release builds (e.g. -PPROD_API_BASE_URL=https://api.yourdomain.com or in local.properties)."
    }
    val uri = try {
        URI(url)
    } catch (e: Exception) {
        return "PROD_API_BASE_URL ('$url') is not a valid URI: ${e.message}"
    }
    if (!uri.scheme.equals("https", ignoreCase = true)) {
        return "PROD_API_BASE_URL ('$url') must use https:// in production builds."
    }
    val host = uri.host ?: return "PROD_API_BASE_URL ('$url') must include a valid hostname."
    if (isDisallowedProductionHost(host)) {
        return "PROD_API_BASE_URL ('$url') cannot point to localhost, an emulator loopback (10.0.2.2), or a private LAN address."
    }
    return null
}

val debugApiBaseUrl = (
    resolveBuildSetting("API_BASE_URL_DEBUG")
        ?: resolveBuildSetting("API_BASE_URL")
        ?: "http://10.0.2.2:5000"
).trim().removeSuffix("/")

val releaseApiBaseUrl = (
    resolveBuildSetting("PROD_API_BASE_URL")
        ?: resolveBuildSetting("API_BASE_URL_RELEASE")
        ?: ""
).trim().removeSuffix("/")

val supabaseUrl = resolveBuildSetting("SUPABASE_URL") ?: ""
val supabaseAnonKey = resolveBuildSetting("SUPABASE_ANON_KEY") ?: ""

android {
    namespace = "com.example.signvisionai"
    compileSdk = 35
    defaultConfig {
        applicationId = "com.example.signvisionai"
        minSdk = 24
        targetSdk = 35
        versionCode = 1
        versionName = "1.0"

        buildConfigField("String", "SUPABASE_URL", "\"$supabaseUrl\"")
        buildConfigField("String", "SUPABASE_ANON_KEY", "\"$supabaseAnonKey\"")
    }

    buildTypes {
        debug {
            buildConfigField("String", "API_BASE_URL", "\"$debugApiBaseUrl\"")
            resValue("string", "api_base_url", debugApiBaseUrl)
            manifestPlaceholders["usesCleartextTraffic"] = "true"
        }
        release {
            isMinifyEnabled = false
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            buildConfigField("String", "API_BASE_URL", "\"$releaseApiBaseUrl\"")
            resValue("string", "api_base_url", releaseApiBaseUrl)
            manifestPlaceholders["usesCleartextTraffic"] = "false"
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    buildFeatures {
      compose = true
      aidl = false
      buildConfig = true
      shaders = false
    }

    packaging {
      resources {
        excludes += "/META-INF/{AL2.0,LGPL2.1}"
      }
    }
}

gradle.taskGraph.whenReady {
    val runningReleaseTask = allTasks.any { task ->
        task.project.path == project.path && task.name.contains("Release")
    }
    if (runningReleaseTask) {
        val error = validateProductionApiUrl(releaseApiBaseUrl)
        if (error != null) {
            throw GradleException(error)
        }
    }
}

kotlin {
    jvmToolchain(17)
}

dependencies {
  val composeBom = platform(libs.androidx.compose.bom)
  implementation(composeBom)
  androidTestImplementation(composeBom)

  // Core Android dependencies
  implementation(libs.androidx.core.ktx)
  implementation(libs.androidx.lifecycle.runtime.ktx)
  implementation(libs.androidx.activity.compose)

  // Arch Components
  implementation(libs.androidx.lifecycle.runtime.compose)
  implementation(libs.androidx.lifecycle.viewmodel.compose)

  // Compose
  implementation(libs.androidx.compose.ui)
  implementation(libs.androidx.compose.ui.tooling.preview)
  implementation(libs.androidx.compose.material3)
  implementation("androidx.compose.material:material-icons-extended")
  // Tooling
  debugImplementation(libs.androidx.compose.ui.tooling)
  // Instrumented tests
  androidTestImplementation(libs.androidx.compose.ui.test.junit4)
  debugImplementation(libs.androidx.compose.ui.test.manifest)

  // Local tests: jUnit, coroutines, Android runner
  testImplementation(libs.junit)
  testImplementation(libs.kotlinx.coroutines.test)

  // Instrumented tests: jUnit rules and runners
  androidTestImplementation(libs.androidx.test.core)
  androidTestImplementation(libs.androidx.test.ext.junit)
  androidTestImplementation(libs.androidx.test.runner)
  androidTestImplementation(libs.androidx.test.espresso.core)

  // Navigation
  implementation(libs.androidx.navigation.compose)

  // Retrofit
  implementation(libs.retrofit)
  implementation(libs.retrofit.converter.gson)
  implementation("com.squareup.okhttp3:logging-interceptor:4.12.0")

  // Coil
  implementation(libs.coil.compose)

  // CameraX
  implementation(libs.camera.core)
  implementation(libs.camera.camera2)
  implementation(libs.camera.lifecycle)
  implementation(libs.camera.view)

  // MediaPipe & TFLite
  implementation(libs.mediapipe.tasks.vision)

  // Supabase
  implementation(libs.supabase.postgrest)
  implementation(libs.supabase.gotrue)
}
