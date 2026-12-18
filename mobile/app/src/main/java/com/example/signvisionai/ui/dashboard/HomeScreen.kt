package com.example.signvisionai.ui.dashboard

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowForward
import androidx.compose.material.icons.filled.PanTool
import androidx.compose.material.icons.filled.Videocam
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.signvisionai.data.api.AccessibilitySettings
import com.example.signvisionai.data.api.ApiClient
import com.example.signvisionai.data.api.Translation
import com.example.signvisionai.data.local.SessionManager
import com.example.signvisionai.theme.BgInk
import com.example.signvisionai.theme.BorderSlate
import com.example.signvisionai.theme.CoralRed
import com.example.signvisionai.theme.CoralSurface
import com.example.signvisionai.theme.MintPrimary
import com.example.signvisionai.theme.MintTint
import com.example.signvisionai.theme.OnMintInk
import com.example.signvisionai.theme.SecondaryBlue
import com.example.signvisionai.theme.SurfaceSlate
import com.example.signvisionai.theme.TextMuted
import com.example.signvisionai.theme.TextPrimary
import com.example.signvisionai.theme.TextSecondary
import kotlinx.coroutines.launch
import java.util.Locale

@Composable
fun HomeScreen(
    sessionManager: SessionManager,
    onNavigateToTab: (DashboardTab) -> Unit,
    modifier: Modifier = Modifier
) {
    val scope = rememberCoroutineScope()
    var translationHistory by remember { mutableStateOf<List<Translation>>(emptyList()) }
    var isLoadingHistory by remember { mutableStateOf(true) }

    val isHighContrast = sessionManager.highContrast
    val isLargeFont = sessionManager.largeText

    val cardBg = if (isHighContrast) Color.Black else SurfaceSlate
    val headerFontSize = if (isLargeFont) 25.sp else 21.sp
    val sectionFontSize = if (isLargeFont) 19.sp else 16.sp
    val textFontSize = if (isLargeFont) 17.sp else 14.sp
    val captionFontSize = if (isLargeFont) 14.sp else 12.sp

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
                translationHistory = history.take(5)
            } catch (_: Exception) {
                translationHistory = emptyList()
            } finally {
                isLoadingHistory = false
            }
        }
    }

    LazyColumn(
        modifier = modifier
            .fillMaxSize()
            .padding(horizontal = 16.dp, vertical = 14.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        item {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(14.dp),
                modifier = Modifier.fillMaxWidth()
                    .clip(RoundedCornerShape(26.dp))
                    .background(
                        Brush.horizontalGradient(
                            if (isHighContrast) listOf(Color.Black, Color.Black) else listOf(MintTint, BgInk)
                        )
                    )
                    .border(1.dp, BorderSlate, RoundedCornerShape(26.dp))
                    .padding(horizontal = 18.dp, vertical = 22.dp)
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = formatRoleLabel(sessionManager.userType),
                        color = MintPrimary,
                        fontSize = captionFontSize,
                        fontWeight = FontWeight.SemiBold
                    )
                    Spacer(Modifier.height(5.dp))
                    Text(
                        text = "Hello, ${sessionManager.userName ?: "User"}",
                        color = TextPrimary,
                        fontSize = headerFontSize,
                        fontWeight = FontWeight.Bold
                    )
                }
                Box(
                    contentAlignment = Alignment.Center,
                    modifier = Modifier.size(48.dp).clip(CircleShape).background(MintPrimary)
                ) {
                    Text(
                        text = (sessionManager.userName ?: "U").take(1).uppercase(),
                        color = OnMintInk,
                        fontSize = 20.sp,
                        fontWeight = FontWeight.ExtraBold
                    )
                }
            }
        }

        // Prominent translation actions
        item {
            Text(
                text = "Translate",
                color = TextPrimary,
                fontSize = sectionFontSize,
                fontWeight = FontWeight.SemiBold
            )
        }

        item {
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                PrimaryActionCard(
                    title = "Sign to Text",
                    subtitle = "Live ISL & ASL camera recognition",
                    actionLabel = "Open Camera",
                    icon = Icons.Default.Videocam,
                    accentColor = MintPrimary,
                    iconBg = MintTint,
                    cardBg = cardBg,
                    titleSize = sectionFontSize,
                    subtitleSize = captionFontSize,
                    onClick = { onNavigateToTab(DashboardTab.SIGN_TO_TEXT) }
                )

                PrimaryActionCard(
                    title = "Text to Sign",
                    subtitle = "ISL & ASL sign reference player",
                    actionLabel = "Open Translator",
                    icon = Icons.Default.PanTool,
                    accentColor = SecondaryBlue,
                    iconBg = SurfaceSlate,
                    cardBg = cardBg,
                    titleSize = sectionFontSize,
                    subtitleSize = captionFontSize,
                    onClick = { onNavigateToTab(DashboardTab.TEXT_TO_SIGN) }
                )
            }
        }

        // Emergency SOS card
        item {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(min = 64.dp)
                    .clip(RoundedCornerShape(14.dp))
                    .background(CoralSurface)
                    .border(1.dp, CoralRed, RoundedCornerShape(14.dp))
                    .clickable { onNavigateToTab(DashboardTab.SOS) }
                    .padding(horizontal = 16.dp, vertical = 14.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Box(
                    contentAlignment = Alignment.Center,
                    modifier = Modifier
                        .size(40.dp)
                        .clip(RoundedCornerShape(10.dp))
                        .background(CoralRed.copy(alpha = 0.18f))
                ) {
                    Icon(
                        imageVector = Icons.Default.Warning,
                        contentDescription = null,
                        tint = CoralRed,
                        modifier = Modifier.size(22.dp)
                    )
                }
                Spacer(modifier = Modifier.width(14.dp))
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "Emergency SOS",
                        color = TextPrimary,
                        fontSize = 15.sp,
                        fontWeight = FontWeight.Bold
                    )
                    Text(
                        text = "Open emergency draft in WhatsApp",
                        color = TextSecondary,
                        fontSize = captionFontSize
                    )
                }
                Icon(
                    imageVector = Icons.AutoMirrored.Filled.ArrowForward,
                    contentDescription = "Open SOS",
                    tint = CoralRed,
                    modifier = Modifier.size(20.dp)
                )
            }
        }

        // Recent Translation History
        item {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = 6.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = "Recent translations",
                    color = TextPrimary,
                    fontSize = sectionFontSize,
                    fontWeight = FontWeight.SemiBold
                )
                if (isLoadingHistory) {
                    CircularProgressIndicator(
                        color = MintPrimary,
                        strokeWidth = 2.dp,
                        modifier = Modifier.size(16.dp)
                    )
                }
            }
        }

        if (translationHistory.isEmpty() && !isLoadingHistory) {
            item {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(12.dp))
                        .background(cardBg)
                        .border(1.dp, BorderSlate, RoundedCornerShape(12.dp))
                        .padding(16.dp)
                ) {
                    Text(
                        text = "No translation records yet. Try Sign to Text or Text to Sign above.",
                        color = TextMuted,
                        fontSize = textFontSize
                    )
                }
            }
        } else {
            items(translationHistory) { item ->
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(12.dp))
                        .background(cardBg)
                        .border(1.dp, BorderSlate, RoundedCornerShape(12.dp))
                        .padding(14.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        modifier = Modifier.weight(1f)
                    ) {
                        Box(
                            contentAlignment = Alignment.Center,
                            modifier = Modifier
                                .size(38.dp)
                                .clip(RoundedCornerShape(10.dp))
                                .background(
                                    if (item.sourceType == "sign_to_text") MintTint else Color(0xFF1C263D)
                                )
                        ) {
                            Icon(
                                imageVector = if (item.sourceType == "sign_to_text") Icons.Default.Videocam else Icons.Default.PanTool,
                                contentDescription = null,
                                tint = if (item.sourceType == "sign_to_text") MintPrimary else SecondaryBlue,
                                modifier = Modifier.size(20.dp)
                            )
                        }
                        Spacer(modifier = Modifier.width(12.dp))
                        Column {
                            Text(
                                text = item.translatedContent,
                                color = TextPrimary,
                                fontSize = textFontSize,
                                fontWeight = FontWeight.SemiBold
                            )
                            Text(
                                text = item.sourceContent,
                                color = TextMuted,
                                fontSize = captionFontSize
                            )
                        }
                    }
                    Text(
                        text = "${String.format(Locale.US, "%.0f", item.confidence)}%",
                        color = MintPrimary,
                        fontSize = captionFontSize,
                        fontWeight = FontWeight.Bold
                    )
                }
            }
        }
    }
}

@Composable
private fun PrimaryActionCard(
    title: String,
    subtitle: String,
    actionLabel: String,
    icon: ImageVector,
    accentColor: Color,
    iconBg: Color,
    cardBg: Color,
    titleSize: androidx.compose.ui.unit.TextUnit,
    subtitleSize: androidx.compose.ui.unit.TextUnit,
    onClick: () -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .heightIn(min = 96.dp)
            .clip(RoundedCornerShape(22.dp))
            .background(cardBg)
            .border(1.dp, BorderSlate, RoundedCornerShape(22.dp))
            .clickable { onClick() }
            .padding(16.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Box(
            contentAlignment = Alignment.Center,
            modifier = Modifier
                .size(52.dp)
                .clip(RoundedCornerShape(12.dp))
                .background(iconBg)
                .border(1.dp, accentColor.copy(alpha = 0.45f), RoundedCornerShape(12.dp))
        ) {
            Icon(
                imageVector = icon,
                contentDescription = null,
                tint = accentColor,
                modifier = Modifier.size(26.dp)
            )
        }
        Spacer(modifier = Modifier.width(16.dp))
        Column(modifier = Modifier.weight(1f)) {
            Text(
                text = title,
                color = TextPrimary,
                fontSize = titleSize,
                fontWeight = FontWeight.Bold
            )
            Spacer(modifier = Modifier.height(2.dp))
            Text(
                text = subtitle,
                color = TextMuted,
                fontSize = subtitleSize
            )
            Spacer(modifier = Modifier.height(6.dp))
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(
                    text = actionLabel,
                    color = accentColor,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Bold
                )
                Spacer(modifier = Modifier.width(4.dp))
                Icon(
                    imageVector = Icons.AutoMirrored.Filled.ArrowForward,
                    contentDescription = null,
                    tint = accentColor,
                    modifier = Modifier.size(14.dp)
                )
            }
        }
    }
}

private fun formatRoleLabel(rawType: String?): String = when (rawType?.lowercase()) {
    "deaf_user" -> "Deaf/Mute User"
    "student" -> "Student/Learner"
    "teacher" -> "Instructor/Teacher"
    else -> "General Public"
}
