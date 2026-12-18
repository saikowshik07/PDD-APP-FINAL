package com.example.signvisionai.ui.auth

import androidx.compose.foundation.background
import androidx.compose.foundation.border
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
import androidx.compose.material.icons.filled.Visibility
import androidx.compose.material.icons.filled.VisibilityOff
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.signvisionai.data.api.AccessibilitySettings
import com.example.signvisionai.data.api.ApiClient
import com.example.signvisionai.data.api.LoginRequest
import com.example.signvisionai.data.api.RegisterRequest
import com.example.signvisionai.data.api.UserResponse
import com.example.signvisionai.data.local.SessionManager
import com.example.signvisionai.theme.BgInk
import com.example.signvisionai.theme.BorderSlate
import com.example.signvisionai.theme.CoralRed
import com.example.signvisionai.theme.CoralSurface
import com.example.signvisionai.theme.MintPrimary
import com.example.signvisionai.theme.MintTint
import com.example.signvisionai.theme.OnMintInk
import com.example.signvisionai.theme.SurfaceSlate
import com.example.signvisionai.theme.TextMuted
import com.example.signvisionai.theme.TextPrimary
import com.example.signvisionai.theme.TextSecondary
import com.example.signvisionai.ui.components.SignVisionMark
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

@Composable
fun AuthScreen(
    onAuthSuccess: () -> Unit,
    modifier: Modifier = Modifier
) {
    val context = LocalContext.current
    val sessionManager = remember { SessionManager(context) }
    val scope = rememberCoroutineScope()
    val focusManager = LocalFocusManager.current
    val passwordFocus = remember { FocusRequester() }
    val keyboardOpen = WindowInsets.ime.getBottom(LocalDensity.current) > 0

    var isLoginMode by remember { mutableStateOf(true) }
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var passwordVisible by remember { mutableStateOf(false) }
    var name by remember { mutableStateOf("") }
    var selectedUserType by remember { mutableStateOf("public_user") }

    var isLoading by remember { mutableStateOf(false) }
    var errorMessage by remember { mutableStateOf<String?>(null) }

    val fieldColors = OutlinedTextFieldDefaults.colors(
        focusedContainerColor = SurfaceSlate,
        unfocusedContainerColor = SurfaceSlate,
        focusedTextColor = TextPrimary,
        unfocusedTextColor = TextPrimary,
        focusedBorderColor = MintPrimary,
        unfocusedBorderColor = BorderSlate,
        cursorColor = MintPrimary
    )

    BoxWithConstraints(
        modifier = modifier.fillMaxSize()
            .background(Brush.verticalGradient(listOf(BgInk, MintTint, BgInk)))
            .windowInsetsPadding(WindowInsets.safeDrawing)
            .imePadding()
            .padding(horizontal = 20.dp)
    ) {
        val availableHeight = maxHeight
        Column(
            modifier = Modifier.fillMaxWidth().verticalScroll(rememberScrollState())
                .heightIn(min = availableHeight).padding(vertical = if (keyboardOpen) 10.dp else 24.dp),
            verticalArrangement = Arrangement.Center,
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Column(
                modifier = Modifier.widthIn(max = 420.dp).fillMaxWidth()
                    .clip(RoundedCornerShape(32.dp))
                    .background(BgInk)
                    .border(1.dp, BorderSlate, RoundedCornerShape(32.dp))
                    .padding(horizontal = 22.dp, vertical = if (keyboardOpen) 14.dp else 26.dp)
            ) {
                Column(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    if (!keyboardOpen) {
                        Box(
                            modifier = Modifier.size(72.dp)
                                .clip(RoundedCornerShape(26.dp))
                                .background(Brush.verticalGradient(listOf(MintTint, SurfaceSlate)))
                                .border(1.dp, MintPrimary.copy(alpha = 0.30f), RoundedCornerShape(26.dp)),
                            contentAlignment = Alignment.Center
                        ) {
                            SignVisionMark(modifier = Modifier.size(84.dp))
                        }
                        Spacer(Modifier.height(12.dp))
                        Text("SignVision AI", color = MintPrimary, fontWeight = FontWeight.SemiBold, fontSize = 14.sp)
                    }
                    Spacer(Modifier.height(6.dp))
                    Text(
                        text = if (isLoginMode) "Welcome back" else "Create your account",
                        color = TextPrimary,
                        fontSize = if (keyboardOpen) 21.sp else 30.sp,
                        fontWeight = FontWeight.Bold,
                        textAlign = TextAlign.Center
                    )
                }
                Spacer(Modifier.height(if (keyboardOpen) 12.dp else 22.dp))

                if (errorMessage != null) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(10.dp))
                            .background(CoralSurface)
                            .border(1.dp, CoralRed, RoundedCornerShape(10.dp))
                            .padding(horizontal = 14.dp, vertical = 12.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = errorMessage!!,
                            color = TextPrimary,
                            fontSize = 13.sp,
                            fontWeight = FontWeight.Medium
                        )
                    }
                    Spacer(modifier = Modifier.height(18.dp))
                }

                if (!isLoginMode) {
                    AuthFieldLabel("Full Name")
                    OutlinedTextField(
                        value = name,
                        onValueChange = { name = it },
                        placeholder = { Text("Enter your full name", color = TextMuted) },
                        leadingIcon = { Icon(Icons.Default.Person, contentDescription = null, tint = TextMuted) },
                        shape = RoundedCornerShape(16.dp),
                        singleLine = true,
                        colors = fieldColors,
                        modifier = Modifier.fillMaxWidth()
                    )
                    Spacer(modifier = Modifier.height(16.dp))
                }

                AuthFieldLabel("Email Address")
                OutlinedTextField(
                    value = email,
                    onValueChange = { email = it },
                    placeholder = { Text("you@example.com", color = TextMuted) },
                    leadingIcon = { Icon(Icons.Default.Email, contentDescription = null, tint = TextMuted) },
                    shape = RoundedCornerShape(16.dp),
                    singleLine = true,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email, imeAction = ImeAction.Next),
                    keyboardActions = KeyboardActions(onNext = { passwordFocus.requestFocus() }),
                    colors = fieldColors,
                    modifier = Modifier.fillMaxWidth()
                )

                Spacer(modifier = Modifier.height(16.dp))

                AuthFieldLabel("Password")
                OutlinedTextField(
                    value = password,
                    onValueChange = { password = it },
                    placeholder = {
                        Text(
                            text = if (isLoginMode) "Enter your password" else "8+ chars, upper, lower, and number",
                            color = TextMuted
                        )
                    },
                    leadingIcon = { Icon(Icons.Default.Lock, contentDescription = null, tint = TextMuted) },
                    shape = RoundedCornerShape(16.dp),
                    singleLine = true,
                    trailingIcon = {
                        IconButton(onClick = { passwordVisible = !passwordVisible }) {
                            Icon(
                                imageVector = if (passwordVisible) Icons.Default.VisibilityOff else Icons.Default.Visibility,
                                contentDescription = if (passwordVisible) "Hide password" else "Show password",
                                tint = if (passwordVisible) MintPrimary else TextMuted
                            )
                        }
                    },
                    visualTransformation = if (passwordVisible) VisualTransformation.None else PasswordVisualTransformation(),
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password, imeAction = ImeAction.Done),
                    keyboardActions = KeyboardActions(onDone = { focusManager.clearFocus() }),
                    colors = fieldColors,
                    modifier = Modifier.fillMaxWidth().focusRequester(passwordFocus)
                )

                if (!isLoginMode) {
                    Spacer(modifier = Modifier.height(20.dp))
                    AuthFieldLabel("Account Profile Type")
                    val types = listOf(
                        "deaf_user" to "Deaf/Mute User",
                        "student" to "Student/Learner",
                        "teacher" to "Instructor/Teacher",
                        "public_user" to "General Public"
                    )
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        types.forEach { (typeVal, typeLabel) ->
                            val selected = selectedUserType == typeVal
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .heightIn(min = 48.dp)
                                    .clip(RoundedCornerShape(16.dp))
                                    .background(if (selected) MintTint else SurfaceSlate)
                                    .border(
                                        width = if (selected) 1.5.dp else 1.dp,
                                        color = if (selected) MintPrimary else BorderSlate,
                                        shape = RoundedCornerShape(16.dp)
                                    )
                                    .clickable { selectedUserType = typeVal }
                                    .padding(horizontal = 12.dp, vertical = 6.dp)
                            ) {
                                RadioButton(
                                    selected = selected,
                                    onClick = { selectedUserType = typeVal },
                                    colors = RadioButtonDefaults.colors(
                                        selectedColor = MintPrimary,
                                        unselectedColor = TextMuted
                                    )
                                )
                                Text(
                                    text = typeLabel,
                                    color = if (selected) TextPrimary else TextSecondary,
                                    fontSize = 14.sp,
                                    fontWeight = if (selected) FontWeight.SemiBold else FontWeight.Normal
                                )
                            }
                        }
                    }
                }

                Spacer(modifier = Modifier.height(24.dp))

                // Single prominent primary action
                Button(
                    onClick = {
                        if (isLoading) return@Button
                        errorMessage = null
                        val trimmedEmail = email.trim().lowercase()
                        val trimmedName = name.trim()
                        if (trimmedEmail.isEmpty() || password.isEmpty() || (!isLoginMode && trimmedName.isEmpty())) {
                            errorMessage = "Please fill in all details."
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

                        focusManager.clearFocus()
                        passwordVisible = false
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
                    enabled = !isLoading,
                    shape = RoundedCornerShape(16.dp),
                    colors = ButtonDefaults.buttonColors(
                        containerColor = MintPrimary,
                        contentColor = OnMintInk,
                        disabledContainerColor = MintPrimary.copy(alpha = 0.55f),
                        disabledContentColor = OnMintInk
                    ),
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(52.dp)
                ) {
                    if (isLoading) {
                        CircularProgressIndicator(
                            color = OnMintInk,
                            strokeWidth = 2.5.dp,
                            modifier = Modifier.size(22.dp)
                        )
                    } else {
                        Text(
                            text = if (isLoginMode) "Sign in" else "Create account",
                            fontWeight = FontWeight.Bold,
                            fontSize = 15.sp,
                            letterSpacing = 0.5.sp
                        )
                    }
                }

                Spacer(modifier = Modifier.height(16.dp))

                TextButton(
                    onClick = {
                        isLoginMode = !isLoginMode
                        passwordVisible = false
                        errorMessage = null
                    },
                    modifier = Modifier
                        .align(Alignment.CenterHorizontally)
                        .heightIn(min = 48.dp)
                ) {
                    Text(
                        text = if (isLoginMode) "Don't have an account? Sign Up" else "Already have an account? Login",
                        color = MintPrimary,
                        fontSize = 14.sp,
                        fontWeight = FontWeight.SemiBold
                    )
                }
            }
        }
    }
}

@Composable
private fun AuthFieldLabel(label: String) {
    Text(
        text = label,
        color = TextSecondary,
        fontSize = 13.sp,
        fontWeight = FontWeight.SemiBold,
        modifier = Modifier.padding(bottom = 6.dp)
    )
}
