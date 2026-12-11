package com.example.signvisionai.ui.dashboard

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.signvisionai.data.api.AccessibilitySettings
import com.example.signvisionai.data.api.ApiClient
import com.example.signvisionai.data.api.Translation
import com.example.signvisionai.data.local.SessionManager
import kotlinx.coroutines.launch

@Composable
fun HomeScreen(
    sessionManager: SessionManager,
    onNavigateToTab: (DashboardTab) -> Unit,
    modifier: Modifier = Modifier
) {
    val scope = rememberCoroutineScope()
    var translationHistory by remember { mutableStateOf<List<Translation>>(emptyList()) }
    var isLoadingHistory by remember { mutableStateOf(true) }

    // Read settings configurations
    val isHighContrast = sessionManager.highContrast
    val isLargeFont = sessionManager.largeText

    val neonBlue = Color(0xFF38BDF8)
    val neonPurple = Color(0xFFC084FC)
    val neonPink = Color(0xFFF43F5E)
    
    val cardBg = if (isHighContrast) Color.Black else Color(0xFF1E293B)
    val dividerColor = if (isHighContrast) Color.White else Color.DarkGray
    
    val headerFontSize = if (isLargeFont) 26.sp else 20.sp
    val sectionFontSize = if (isLargeFont) 20.sp else 16.sp
    val textFontSize = if (isLargeFont) 18.sp else 14.sp
    val captionFontSize = if (isLargeFont) 14.sp else 12.sp

    // Load authenticated profile and translation history on mount
    LaunchedEffect(Unit) {
        scope.launch {
            try {
                val api = ApiClient.getApiService(sessionManager)
                try {
                    val profile = api.getProfile()
                    val settings = profile.accessibilitySettings ?: AccessibilitySettings()
                    sessionManager.userName = profile.name
                    sessionManager.userEmail = profile.email
                    sessionManager.userType = profile.userType ?: "public_user"
                    sessionManager.xpPoints = profile.xpPoints
                    sessionManager.learningStreak = profile.learningStreak
                    sessionManager.largeText = settings.largeText
                    sessionManager.highContrast = settings.highContrast
                    sessionManager.voiceAssistant = settings.voiceAssistant
                } catch (_: Exception) {
                    // Keep cached profile details if profile sync fails temporarily
                }
                val history = api.getTranslationHistory()
                translationHistory = history.take(5) // show top 5
            } catch (e: Exception) {
                // Fallback to local mock data if server offline
                translationHistory = listOf(
                    Translation("1", "user", "sign_to_text", "Sign: Hello", "Hello", 98.7, "Today"),
                    Translation("2", "user", "text_to_sign", "Thank you", "Skeletal Bones", 100.0, "Yesterday"),
                    Translation("3", "user", "sign_to_text", "Sign: Emergency", "Need Help", 99.1, "2 days ago")
                )
            } finally {
                isLoadingHistory = false
            }
        }
    }

    LazyColumn(
        modifier = modifier
            .fillMaxSize()
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        // Welcome and user avatar header
        item {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(vertical = 8.dp)
            ) {
                Box(
                    contentAlignment = Alignment.Center,
                    modifier = Modifier
                        .size(54.dp)
                        .clip(CircleShape)
                        .background(Brush.linearGradient(colors = listOf(neonBlue, neonPurple)))
                ) {
                    Text(
                        text = (sessionManager.userName ?: "U").take(1).uppercase(),
                        color = Color.White,
                        fontSize = 22.sp,
                        fontWeight = FontWeight.Bold
                    )
                }
                Spacer(modifier = Modifier.width(16.dp))
                Column {
                    Text(
                        text = "Hello, ${sessionManager.userName ?: "User"}!",
                        color = Color.White,
                        fontSize = headerFontSize,
                        fontWeight = FontWeight.Bold
                    )
                    Text(
                        text = "Role: ${sessionManager.userType?.replace("_", " ")?.replaceFirstChar { it.uppercase() }}",
                        color = Color.Gray,
                        fontSize = captionFontSize
                    )
                }
            }
        }

        // Gamified Metrics Card Grid
        item {
            Row(
                horizontalArrangement = Arrangement.spacedBy(12.dp),
                modifier = Modifier.fillMaxWidth()
            ) {
                // XP Card
                ElevatedCard(
                    colors = CardDefaults.elevatedCardColors(containerColor = cardBg),
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.weight(1f)
                ) {
                    Column(
                        modifier = Modifier.padding(16.dp),
                        horizontalAlignment = Alignment.CenterHorizontally
                    ) {
                        Icon(Icons.Default.Star, contentDescription = "XP Points", tint = neonBlue, modifier = Modifier.size(28.dp))
                        Spacer(modifier = Modifier.height(4.dp))
                        Text(text = "XP Points", color = Color.Gray, fontSize = captionFontSize)
                        Text(
                            text = "${sessionManager.xpPoints} XP",
                            color = Color.White,
                            fontSize = sectionFontSize,
                            fontWeight = FontWeight.Bold
                        )
                    }
                }

                // Streaks Card
                ElevatedCard(
                    colors = CardDefaults.elevatedCardColors(containerColor = cardBg),
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.weight(1f)
                ) {
                    Column(
                        modifier = Modifier.padding(16.dp),
                        horizontalAlignment = Alignment.CenterHorizontally
                    ) {
                        Icon(Icons.Default.Favorite, contentDescription = "Streak", tint = neonPurple, modifier = Modifier.size(28.dp))
                        Spacer(modifier = Modifier.height(4.dp))
                        Text(text = "Streak Days", color = Color.Gray, fontSize = captionFontSize)
                        Text(
                            text = "${sessionManager.learningStreak} Days",
                            color = Color.White,
                            fontSize = sectionFontSize,
                            fontWeight = FontWeight.Bold
                        )
                    }
                }
            }
        }

        // Feature Actions Shortcuts
        item {
            Text(
                text = "Quick Accessibility Operations",
                color = Color.White,
                fontSize = sectionFontSize,
                fontWeight = FontWeight.Bold,
                modifier = Modifier.padding(vertical = 4.dp)
            )
        }

        item {
            Column(
                verticalArrangement = Arrangement.spacedBy(10.dp),
                modifier = Modifier.fillMaxWidth()
            ) {
                HomeActionRow(
                    title = "Sign to Text (Camera Translator)",
                    subtitle = "Capture hand gestures via camera feed",
                    icon = Icons.Default.PlayArrow,
                    color = neonBlue,
                    cardBg = cardBg,
                    onClick = { onNavigateToTab(DashboardTab.SIGN_TO_TEXT) }
                )
                HomeActionRow(
                    title = "Text to Sign (Animations)",
                    subtitle = "Type or speak to render skeletal actions",
                    icon = Icons.Default.Build,
                    color = neonPurple,
                    cardBg = cardBg,
                    onClick = { onNavigateToTab(DashboardTab.TEXT_TO_SIGN) }
                )
                HomeActionRow(
                    title = "Interactive Study Quizzes",
                    subtitle = "Learn signs spelling and gain XP points",
                    icon = Icons.Default.Star,
                    color = neonBlue,
                    cardBg = cardBg,
                    onClick = { onNavigateToTab(DashboardTab.LEARNING) }
                )
                HomeActionRow(
                    title = "Emergency SOS Panel",
                    subtitle = "Emit alarm signals and trace locations",
                    icon = Icons.Default.Warning,
                    color = neonPink,
                    cardBg = cardBg,
                    onClick = { onNavigateToTab(DashboardTab.SOS) }
                )
            }
        }

        // Translation Logs Header
        item {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = 10.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = "Recent Translation History",
                    color = Color.White,
                    fontSize = sectionFontSize,
                    fontWeight = FontWeight.Bold
                )
                if (isLoadingHistory) {
                    CircularProgressIndicator(color = neonBlue, modifier = Modifier.size(16.dp))
                }
            }
        }

        // History Log Items list
        if (translationHistory.isEmpty() && !isLoadingHistory) {
            item {
                Text(
                    text = "No translation records logged yet.",
                    color = Color.Gray,
                    fontSize = textFontSize,
                    modifier = Modifier.padding(vertical = 12.dp)
                )
            }
        } else {
            items(translationHistory) { item ->
                ElevatedCard(
                    colors = CardDefaults.elevatedCardColors(containerColor = cardBg),
                    shape = RoundedCornerShape(10.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(12.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Box(
                                contentAlignment = Alignment.Center,
                                modifier = Modifier
                                    .size(36.dp)
                                    .clip(CircleShape)
                                    .background(
                                        if (item.sourceType == "sign_to_text") neonBlue.copy(alpha = 0.15f)
                                        else neonPurple.copy(alpha = 0.15f)
                                    )
                            ) {
                                Icon(
                                    imageVector = if (item.sourceType == "sign_to_text") Icons.Default.PlayArrow else Icons.Default.Build,
                                    contentDescription = null,
                                    tint = if (item.sourceType == "sign_to_text") neonBlue else neonPurple,
                                    modifier = Modifier.size(18.dp)
                                )
                            }
                            Spacer(modifier = Modifier.width(12.dp))
                            Column {
                                Text(text = item.sourceContent, color = Color.White, fontSize = textFontSize, fontWeight = FontWeight.SemiBold)
                                Text(text = "Translated: ${item.translatedContent}", color = Color.LightGray, fontSize = captionFontSize)
                            }
                        }
                        Column(horizontalAlignment = Alignment.End) {
                            Text(
                                text = "${String.format("%.1f", item.confidence)}% Acc",
                                color = if (item.confidence >= 90.0) Color(0xFF10B981) else Color(0xFFFBBF24),
                                fontSize = captionFontSize,
                                fontWeight = FontWeight.Bold
                            )
                            Text(text = item.createdAt ?: "", color = Color.Gray, fontSize = 10.sp)
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun HomeActionRow(
    title: String,
    subtitle: String,
    icon: ImageVector,
    color: Color,
    cardBg: Color,
    onClick: () -> Unit
) {
    ElevatedCard(
        colors = CardDefaults.elevatedCardColors(containerColor = cardBg),
        shape = RoundedCornerShape(12.dp),
        modifier = Modifier
            .fillMaxWidth()
            .clickable { onClick() }
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(14.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Box(
                contentAlignment = Alignment.Center,
                modifier = Modifier
                    .size(44.dp)
                    .clip(RoundedCornerShape(10.dp))
                    .background(color.copy(alpha = 0.15f))
            ) {
                Icon(imageVector = icon, contentDescription = null, tint = color, modifier = Modifier.size(24.dp))
            }
            Spacer(modifier = Modifier.width(16.dp))
            Column(modifier = Modifier.weight(1f)) {
                Text(text = title, color = Color.White, fontSize = 15.sp, fontWeight = FontWeight.Bold)
                Text(text = subtitle, color = Color.Gray, fontSize = 12.sp)
            }
            Icon(Icons.Default.PlayArrow, contentDescription = "Open", tint = Color.DarkGray, modifier = Modifier.size(20.dp))
        }
    }
}
