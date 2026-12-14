package com.example.signvisionai.ui.auth

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Email
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Person
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.example.signvisionai.data.api.AccessibilitySettings
import com.example.signvisionai.data.api.ApiClient
import com.example.signvisionai.data.api.BackendConnectionMonitor
import com.example.signvisionai.data.api.LoginRequest
import com.example.signvisionai.data.api.RegisterRequest
import com.example.signvisionai.data.api.UserResponse
import com.example.signvisionai.data.local.SessionManager
import com.example.signvisionai.ui.components.ConnectionStatusBanner
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AuthScreen(
    onAuthSuccess: () -> Unit,
    modifier: Modifier = Modifier
) {
    val context = LocalContext.current
    val sessionManager = remember { SessionManager(context) }
    val scope = rememberCoroutineScope()

    var isLoginMode by remember { mutableStateOf(true) }
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var name by remember { mutableStateOf("") }
    var selectedUserType by remember { mutableStateOf("public_user") }

    var isLoading by remember { mutableStateOf(false) }
    var errorMessage by remember { mutableStateOf<String?>(null) }

    // Color definitions
    val darkBg = Color(0xFF0F172A)
    val cardBg = Color(0xFF1E293B)
    val neonBlue = Color(0xFF38BDF8)
    val neonPurple = Color(0xFFC084FC)
    val connectionState by BackendConnectionMonitor.state.collectAsStateWithLifecycle()

    Box(
        modifier = modifier
            .fillMaxSize()
            .background(darkBg)
            .verticalScroll(rememberScrollState())
            .padding(24.dp),
        contentAlignment = Alignment.Center
    ) {
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.Center,
            modifier = Modifier.fillMaxWidth()
        ) {
            // Heading Label
            Text(
                text = if (isLoginMode) "Welcome Back" else "Create Account",
                color = Color.White,
                fontSize = 28.sp,
                fontWeight = FontWeight.Bold,
                textAlign = TextAlign.Center
            )
            Text(
                text = if (isLoginMode) "Sign in to synchronize your streaks" else "Join SignVision AI universal portal",
                color = Color.Gray,
                fontSize = 14.sp,
                textAlign = TextAlign.Center,
                modifier = Modifier.padding(top = 8.dp, bottom = 16.dp)
            )

            ConnectionStatusBanner(
                state = connectionState,
                onRetry = { BackendConnectionMonitor.checkNow(force = true) },
                modifier = Modifier.padding(bottom = 16.dp)
            )

            // Input panel container card
            ElevatedCard(
                shape = RoundedCornerShape(16.dp),
                colors = CardDefaults.elevatedCardColors(
                    containerColor = cardBg
                ),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(
                    modifier = Modifier.padding(20.dp),
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    if (errorMessage != null) {
                        Text(
                            text = errorMessage!!,
                            color = Color(0xFFEF4444),
                            fontSize = 13.sp,
                            fontWeight = FontWeight.SemiBold,
                            textAlign = TextAlign.Center,
                            modifier = Modifier
                                .fillMaxWidth()
                                .background(Color(0xFFEF4444).copy(alpha = 0.1f), RoundedCornerShape(8.dp))
                                .padding(10.dp)
                        )
                        Spacer(modifier = Modifier.height(16.dp))
                    }

                    // Register: Name Input
                    if (!isLoginMode) {
                        OutlinedTextField(
                            value = name,
                            onValueChange = { name = it },
                            label = { Text("Full Name", color = Color.Gray) },
                            leadingIcon = { Icon(Icons.Default.Person, contentDescription = "Name", tint = Color.Gray) },
                            shape = RoundedCornerShape(12.dp),
                            singleLine = true,
                            colors = OutlinedTextFieldDefaults.colors(
                                focusedTextColor = Color.White,
                                unfocusedTextColor = Color.White,
                                focusedBorderColor = neonBlue,
                                unfocusedBorderColor = Color.DarkGray
                            ),
                            modifier = Modifier.fillMaxWidth()
                        )
                        Spacer(modifier = Modifier.height(16.dp))
                    }

                    // Email Input
                    OutlinedTextField(
                        value = email,
                        onValueChange = { email = it },
                        label = { Text("Email Address", color = Color.Gray) },
                        leadingIcon = { Icon(Icons.Default.Email, contentDescription = "Email", tint = Color.Gray) },
                        shape = RoundedCornerShape(12.dp),
                        singleLine = true,
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedTextColor = Color.White,
                            unfocusedTextColor = Color.White,
                            focusedBorderColor = neonBlue,
                            unfocusedBorderColor = Color.DarkGray
                        ),
                        modifier = Modifier.fillMaxWidth()
                    )
                    Spacer(modifier = Modifier.height(16.dp))

                    // Password Input
                    OutlinedTextField(
                        value = password,
                        onValueChange = { password = it },
                        label = { Text("Password", color = Color.Gray) },
                        leadingIcon = { Icon(Icons.Default.Lock, contentDescription = "Password", tint = Color.Gray) },
                        shape = RoundedCornerShape(12.dp),
                        singleLine = true,
                        visualTransformation = PasswordVisualTransformation(),
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password),
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedTextColor = Color.White,
                            unfocusedTextColor = Color.White,
                            focusedBorderColor = neonBlue,
                            unfocusedBorderColor = Color.DarkGray
                        ),
                        modifier = Modifier.fillMaxWidth()
                    )
                    Spacer(modifier = Modifier.height(16.dp))

                    // User Type Radio Options (Register only)
                    if (!isLoginMode) {
                        Text(
                            text = "Account Profile Type:",
                            color = Color.White,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Bold,
                            modifier = Modifier.align(Alignment.Start).padding(bottom = 6.dp)
                        )
                        val types = listOf(
                            "deaf_user" to "Deaf/Mute User",
                            "student" to "Student/Learner",
                            "teacher" to "Instructor/Teacher",
                            "public_user" to "General Public"
                        )
                        
                        types.forEach { (typeVal, typeLabel) ->
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clickable { selectedUserType = typeVal }
                                    .padding(vertical = 4.dp)
                            ) {
                                RadioButton(
                                    selected = (selectedUserType == typeVal),
                                    onClick = { selectedUserType = typeVal },
                                    colors = RadioButtonDefaults.colors(selectedColor = neonPurple)
                                )
                                Text(text = typeLabel, color = Color.White, fontSize = 14.sp)
                            }
                        }
                        Spacer(modifier = Modifier.height(16.dp))
                    }

                    // Submission trigger button
                    Button(
                        onClick = {
                            if (isLoading) return@Button
                            errorMessage = null
                            val trimmedEmail = email.trim().lowercase()
                            val trimmedName = name.trim()
                            // Input checks
                            if (trimmedEmail.isEmpty() || password.isEmpty() || (!isLoginMode && trimmedName.isEmpty())) {
                                errorMessage = "Please fill in all details."
                                return@Button
                            }
                            if (!isLoginMode && !connectionState.registrationReady && connectionState.backendReachable) {
                                errorMessage = connectionState.registrationMessage
                                    ?: "Account database is temporarily unavailable. Tap Retry on the banner above."
                                return@Button
                            }
                            if (!trimmedEmail.contains("@") || !trimmedEmail.contains(".")) {
                                errorMessage = "Please enter a valid email address."
                                return@Button
                            }
                            if (!isLoginMode) {
                                if (password.length < 8) {
                                    errorMessage = "Password must be at least 8 characters."
                                    return@Button
                                }
                                if (!password.any { it.isUpperCase() } || !password.any { it.isLowerCase() } || !password.any { it.isDigit() }) {
                                    errorMessage = "Password needs uppercase, lowercase, and numeric digits."
                                    return@Button
                                }
                            }

                            isLoading = true
                            scope.launch {
                                try {
                                    val syncedUser: UserResponse = withContext(Dispatchers.IO) {
                                        val api = ApiClient.getApiService(sessionManager)
                                        val response = if (isLoginMode) {
                                            api.login(LoginRequest(trimmedEmail, password))
                                        } else {
                                            api.register(RegisterRequest(trimmedName, trimmedEmail, password, selectedUserType))
                                        }
                                        sessionManager.token = response.token
                                        ApiClient.clearCache()
                                        try {
                                            ApiClient.getApiService(sessionManager).getProfile()
                                        } catch (_: Exception) {
                                            response.user
                                        }
                                    }

                                    // Store verified profile in session
                                    val settings = syncedUser.accessibilitySettings ?: AccessibilitySettings()
                                    sessionManager.userName = syncedUser.name
                                    sessionManager.userEmail = syncedUser.email
                                    sessionManager.userType = syncedUser.userType ?: "public_user"
                                    sessionManager.xpPoints = syncedUser.xpPoints
                                    sessionManager.learningStreak = syncedUser.learningStreak
                                    sessionManager.largeText = settings.largeText
                                    sessionManager.highContrast = settings.highContrast
                                    sessionManager.voiceAssistant = settings.voiceAssistant

                                    withContext(Dispatchers.Main) {
                                        isLoading = false
                                        onAuthSuccess()
                                    }
                                } catch (e: Exception) {
                                    withContext(Dispatchers.Main) {
                                        isLoading = false
                                        errorMessage = AuthErrorFormatter.format(e)
                                    }
                                }
                            }
                        },
                        shape = RoundedCornerShape(12.dp),
                        colors = ButtonDefaults.buttonColors(containerColor = Color.Transparent),
                        contentPadding = PaddingValues(),
                        enabled = !isLoading,
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(48.dp)
                            .clip(RoundedCornerShape(12.dp))
                            .background(
                                Brush.horizontalGradient(
                                    colors = listOf(neonBlue, neonPurple)
                                )
                            )
                    ) {
                        if (isLoading) {
                            CircularProgressIndicator(color = Color.White, modifier = Modifier.size(24.dp))
                        } else {
                            Text(
                                text = if (isLoginMode) "LOGIN" else "CREATE ACCOUNT",
                                color = Color.White,
                                fontWeight = FontWeight.Bold,
                                fontSize = 14.sp
                            )
                        }
                    }
                }
            }

            Spacer(modifier = Modifier.height(24.dp))

            // Switch mode trigger
            Text(
                text = if (isLoginMode) "Don't have an account? Sign Up" else "Already have an account? Login",
                color = neonBlue,
                fontSize = 14.sp,
                fontWeight = FontWeight.Bold,
                modifier = Modifier
                    .clickable { 
                        isLoginMode = !isLoginMode
                        errorMessage = null
                    }
                    .padding(8.dp)
            )
        }
    }
}
