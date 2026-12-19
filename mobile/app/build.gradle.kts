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

val supabaseUrl = resolveBuildSetting("SUPABASE_URL")?.trimEnd('/')
    ?: "https://opnofribctbxxkthaxwt.supabase.co"
require(URI(supabaseUrl).let { it.scheme == "https" && it.host != null && it.rawAuthority == it.host && it.path.isEmpty() && it.query == null && it.fragment == null }) {
    "SUPABASE_URL must be your project's HTTPS origin"
}
val functionsUrl = "$supabaseUrl/functions/v1/signvision"

android {
    namespace = "com.example.signvisionai"
    compileSdk = 35
    defaultConfig {
        applicationId = "com.example.signvisionai"
        minSdk = 24
        targetSdk = 35
        versionCode = 1
        versionName = "1.0"

        resValue("string","api_base_url",functionsUrl)
        manifestPlaceholders["usesCleartextTraffic"] = "false"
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

    androidResources {
        noCompress += "task"
    }

    packaging {
      resources {
        excludes += "/META-INF/{AL2.0,LGPL2.1}"
      }
    }
}

kotlin {
    jvmToolchain(17)
}

dependencies {
  implementation("com.google.zxing:core:3.5.3")
  implementation("androidx.exifinterface:exifinterface:1.3.7")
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
