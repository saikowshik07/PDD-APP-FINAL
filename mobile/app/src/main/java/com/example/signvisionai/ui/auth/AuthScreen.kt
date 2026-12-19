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
import android.app.Activity
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalView
import androidx.core.view.WindowCompat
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
import com.example.signvisionai.ui.components.SignVisionMark
import com.example.signvisionai.ui.language.AppLanguageMenu
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

private val AuthCard = Color(0xFFFCFAFF)
private val AuthField = Color(0xFFF4F0FA)
private val AuthInk = Color(0xFF201633)
private val AuthMuted = Color(0xFF635675)
private val AuthAccent = Color(0xFF5735A5)
private val AuthOutline = Color(0xFFD9CFE8)
private val AuthHighlight = Color(0xFFE9DFFF)
private val AuthError = Color(0xFF982B42)
private val AuthErrorSurface = Color(0xFFFCE8ED)
private val AuthColorScheme = lightColorScheme(
    primary = AuthAccent,
    onPrimary = Color.White,
    surface = AuthCard,
    onSurface = AuthInk,
    onSurfaceVariant = AuthMuted,
    surfaceVariant = AuthField,
    outline = AuthOutline,
    error = AuthError
)

@Composable
fun AuthScreen(
    onAuthSuccess: () -> Unit,
    modifier: Modifier = Modifier
) {
    val view = LocalView.current
    val window = (LocalContext.current as? Activity)?.window
    DisposableEffect(window, view) {
        val controller = window?.let { WindowCompat.getInsetsController(it, view) }
        val previousStatus = controller?.isAppearanceLightStatusBars ?: false
        val previousNavigation = controller?.isAppearanceLightNavigationBars ?: false
        controller?.isAppearanceLightStatusBars = true
        controller?.isAppearanceLightNavigationBars = true
        onDispose {
            controller?.isAppearanceLightStatusBars = previousStatus
            controller?.isAppearanceLightNavigationBars = previousNavigation
        }
    }
    MaterialTheme(colorScheme = AuthColorScheme) {
        AuthForm(onAuthSuccess, modifier)
    }
}

@Composable
private fun AuthForm(
    onAuthSuccess: () -> Unit,
    modifier: Modifier = Modifier
) {
    val ui = com.example.signvisionai.ui.language.LocalAppStrings.current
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
        focusedContainerColor = AuthField,
        unfocusedContainerColor = AuthField,
        focusedTextColor = AuthInk,
        unfocusedTextColor = AuthInk,
        focusedBorderColor = AuthAccent,
        unfocusedBorderColor = AuthOutline,
        cursorColor = AuthAccent
    )

    BoxWithConstraints(
        modifier = modifier.fillMaxSize()
            .signTrackingBackground(showArtwork = !keyboardOpen)
            .windowInsetsPadding(WindowInsets.safeDrawing)
            .imePadding()
            .padding(horizontal = 20.dp)
    ) {
        val availableHeight = maxHeight
        Column(
            modifier = Modifier.fillMaxWidth().padding(top = if (keyboardOpen) 54.dp else 0.dp)
                .verticalScroll(rememberScrollState())
                .heightIn(min = (availableHeight - if (keyboardOpen) 54.dp else 0.dp).coerceAtLeast(0.dp)).padding(vertical = if (keyboardOpen) 10.dp else 24.dp),
            verticalArrangement = Arrangement.Center,
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Column(
                modifier = Modifier.widthIn(max = 420.dp).fillMaxWidth()
                    .clip(RoundedCornerShape(32.dp))
                    .background(AuthCard.copy(alpha = 0.97f))
                    .border(1.dp, AuthOutline, RoundedCornerShape(32.dp))
                    .padding(horizontal = 22.dp, vertical = if (keyboardOpen) 14.dp else 26.dp)
            ) {
                Column(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    if (!keyboardOpen) {
                        AuthBrandMark(size = 72.dp, corner = 26.dp)
                        Spacer(Modifier.height(10.dp))
                        Text("SignVision AI", color = AuthAccent, fontWeight = FontWeight.SemiBold, fontSize = 14.sp)
                    }
                    Spacer(Modifier.height(6.dp))
                    Text(
                        text = if (isLoginMode) ui.text("Welcome back") else ui.text("Create your account"),
                        color = AuthInk,
                        fontSize = if (keyboardOpen) 21.sp else 30.sp,
                        fontWeight = FontWeight.Bold,
                        textAlign = TextAlign.Center
                    )
                }
                if (!keyboardOpen) {
                    AppLanguageMenu(Modifier.align(Alignment.CenterHorizontally))
                }
                Spacer(Modifier.height(if (keyboardOpen) 12.dp else 22.dp))

                if (errorMessage != null) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(10.dp))
                            .background(AuthErrorSurface)
                            .border(1.dp, AuthError, RoundedCornerShape(10.dp))
                            .padding(horizontal = 14.dp, vertical = 12.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = ui.text(errorMessage!!),
                            color = AuthInk,
                            fontSize = 13.sp,
                            fontWeight = FontWeight.Medium
                        )
                    }
                    Spacer(modifier = Modifier.height(18.dp))
                }

                if (!isLoginMode) {
                    AuthFieldLabel(ui.text("Full Name"))
                    OutlinedTextField(
                        value = name,
                        onValueChange = { name = it },
                        placeholder = { Text(ui.text("Enter your full name"), color = AuthMuted) },
                        leadingIcon = { Icon(Icons.Default.Person, contentDescription = null, tint = AuthMuted) },
                        shape = RoundedCornerShape(16.dp),
                        singleLine = true,
                        colors = fieldColors,
                        modifier = Modifier.fillMaxWidth()
                    )
                    Spacer(modifier = Modifier.height(16.dp))
                }

                AuthFieldLabel(ui.text("Email Address"))
                OutlinedTextField(
                    value = email,
                    onValueChange = { email = it },
                    placeholder = { Text("you@example.com", color = AuthMuted) },
                    leadingIcon = { Icon(Icons.Default.Email, contentDescription = null, tint = AuthMuted) },
                    shape = RoundedCornerShape(16.dp),
                    singleLine = true,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email, imeAction = ImeAction.Next),
                    keyboardActions = KeyboardActions(onNext = { passwordFocus.requestFocus() }),
                    colors = fieldColors,
                    modifier = Modifier.fillMaxWidth()
                )

                Spacer(modifier = Modifier.height(16.dp))

                AuthFieldLabel(ui.text("Password"))
                OutlinedTextField(
                    value = password,
                    onValueChange = { password = it },
                    placeholder = {
                        Text(
                            text = if (isLoginMode) ui.text("Enter your password") else ui.text("8+ chars, upper, lower, and number"),
                            color = AuthMuted
                        )
                    },
                    leadingIcon = { Icon(Icons.Default.Lock, contentDescription = null, tint = AuthMuted) },
                    shape = RoundedCornerShape(16.dp),
                    singleLine = true,
                    trailingIcon = {
                        IconButton(onClick = { passwordVisible = !passwordVisible }) {
                            Icon(
                                imageVector = if (passwordVisible) Icons.Default.VisibilityOff else Icons.Default.Visibility,
                                contentDescription = if (passwordVisible) ui.text("Hide password") else ui.text("Show password"),
                                tint = if (passwordVisible) AuthAccent else AuthMuted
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
                    AuthFieldLabel(ui.text("Account Profile Type"))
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
                                    .background(if (selected) AuthHighlight else AuthField)
                                    .border(
                                        width = if (selected) 1.5.dp else 1.dp,
                                        color = if (selected) AuthAccent else AuthOutline,
                                        shape = RoundedCornerShape(16.dp)
                                    )
                                    .clickable { selectedUserType = typeVal }
                                    .padding(horizontal = 12.dp, vertical = 6.dp)
                            ) {
                                RadioButton(
                                    selected = selected,
                                    onClick = { selectedUserType = typeVal },
                                    colors = RadioButtonDefaults.colors(
                                        selectedColor = AuthAccent,
                                        unselectedColor = AuthMuted
                                    )
                                )
                                Text(
                                    text = ui.text(typeLabel),
                                    color = if (selected) AuthInk else AuthMuted,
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
                            errorMessage = ui.text("Please fill in all details.")
                            return@Button
                        }
                        if (!trimmedEmail.contains("@") || !trimmedEmail.contains(".")) {
                            errorMessage = ui.text("Please enter a valid email address.")
                            return@Button
                        }
                        if (!isLoginMode) {
                            if (password.length < 8) {
                                errorMessage = ui.text("Password must be at least 8 characters.")
                                return@Button
                            }
                            if (!password.any { it.isUpperCase() } || !password.any { it.isLowerCase() } || !password.any { it.isDigit() }) {
                                errorMessage = ui.text("Password needs uppercase, lowercase, and numeric digits.")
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
                    shape = RoundedCornerShape(28.dp),
                    colors = ButtonDefaults.buttonColors(
                        containerColor = AuthAccent,
                        contentColor = Color.White,
                        disabledContainerColor = AuthAccent.copy(alpha = 0.55f),
                        disabledContentColor = Color.White
                    ),
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(52.dp)
                ) {
                    if (isLoading) {
                        CircularProgressIndicator(
                            color = Color.White,
                            strokeWidth = 2.5.dp,
                            modifier = Modifier.size(22.dp)
                        )
                    } else {
                        Text(
                            text = if (isLoginMode) ui.text("Sign in") else ui.text("Create account"),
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
                        text = if (isLoginMode) ui.text("Don't have an account? Sign Up") else ui.text("Already have an account? Login"),
                        color = AuthAccent,
                        fontSize = 14.sp,
                        fontWeight = FontWeight.SemiBold
                    )
                }
            }
        }
        if (keyboardOpen) {
            AuthBrandMark(
                size = 44.dp,
                corner = 14.dp,
                modifier = Modifier.align(Alignment.TopCenter).padding(top = 4.dp)
            )
        }
    }
}

@Composable
private fun AuthBrandMark(
    size: androidx.compose.ui.unit.Dp,
    corner: androidx.compose.ui.unit.Dp,
    modifier: Modifier = Modifier
) {
    val shape = RoundedCornerShape(corner)
    Box(
        modifier = modifier.size(size)
            .clip(shape)
            .background(Brush.verticalGradient(listOf(Color(0xFF292047), Color(0xFF3C2C66))))
            .border(1.dp, AuthAccent.copy(alpha = 0.30f), shape),
        contentAlignment = Alignment.Center
    ) {
        SignVisionMark(modifier = Modifier.size(size))
    }
}

@Composable
private fun AuthFieldLabel(label: String) {
    Text(
        text = label,
        color = AuthMuted,
        fontSize = 13.sp,
        fontWeight = FontWeight.SemiBold,
        modifier = Modifier.padding(bottom = 6.dp)
    )
}
