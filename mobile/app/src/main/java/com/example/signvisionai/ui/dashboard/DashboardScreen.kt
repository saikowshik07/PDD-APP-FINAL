package com.example.signvisionai.ui.dashboard

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ExitToApp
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
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.example.signvisionai.data.api.BackendConnectionMonitor
import com.example.signvisionai.data.api.BackendPhase
import com.example.signvisionai.data.local.SessionManager
import com.example.signvisionai.ui.components.ConnectionStatusBanner

enum class DashboardTab(val title: String, val icon: ImageVector) {
    HOME("Home", Icons.Default.Home),
    SIGN_TO_TEXT("Sign-Text", Icons.Default.PlayArrow),
    TEXT_TO_SIGN("Text-Sign", Icons.Default.Build),
    LEARNING("Learn", Icons.Default.Star),
    SOS("Emergency", Icons.Default.Warning),
    SETTINGS("Settings", Icons.Default.Settings)
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun DashboardScreen(
    onLogout: () -> Unit,
    modifier: Modifier = Modifier
) {
    val context = LocalContext.current
    val sessionManager = remember { SessionManager(context) }
    var currentTab by remember { mutableStateOf(DashboardTab.HOME) }
    val connectionState by BackendConnectionMonitor.state.collectAsStateWithLifecycle()

    // Read accessibility settings dynamically for high contrast or large font sizes
    val isHighContrast = sessionManager.highContrast
    val isLargeFont = sessionManager.largeText

    // Harmonious Colors
    val darkBg = if (isHighContrast) Color.Black else Color(0xFF0F172A)
    val navBarBg = if (isHighContrast) Color.Black else Color(0xFF1E293B)
    val cardBg = if (isHighContrast) Color.Black else Color(0xFF1E293B)
    val textPrimary = Color.White
    val textSecondary = Color.LightGray

    val neonBlue = Color(0xFF38BDF8)
    val neonPurple = Color(0xFFC084FC)
    val neonPink = Color(0xFFF43F5E)

    // Base Typography Scale
    val titleFontSize = if (isLargeFont) 24.sp else 18.sp
    val bodyFontSize = if (isLargeFont) 18.sp else 14.sp
    val captionFontSize = if (isLargeFont) 14.sp else 11.sp

    Scaffold(
        topBar = {
            TopAppBar(
                title = {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text(
                            text = "SignVision ",
                            color = textPrimary,
                            fontSize = titleFontSize,
                            fontWeight = FontWeight.Bold
                        )
                        Text(
                            text = "AI",
                            color = neonBlue,
                            fontSize = titleFontSize,
                            fontWeight = FontWeight.Black
                        )
                    }
                },
                actions = {
                    IconButton(onClick = { currentTab = DashboardTab.SETTINGS }) {
                        Icon(Icons.Default.Settings, contentDescription = "Settings", tint = neonBlue)
                    }
                    IconButton(onClick = onLogout) {
                        Icon(Icons.AutoMirrored.Filled.ExitToApp, contentDescription = "Logout", tint = neonPink)
                    }
                },
                colors = TopAppBarDefaults.topAppBarColors(
                    containerColor = darkBg,
                    titleContentColor = textPrimary
                )
            )
        },
        bottomBar = {
            // Premium custom bottom navigation bar
            Surface(
                color = navBarBg,
                shadowElevation = 8.dp,
                modifier = Modifier
                    .fillMaxWidth()
                    .height(64.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxSize(),
                    horizontalArrangement = Arrangement.SpaceAround,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    val tabsToShow = listOf(
                        DashboardTab.HOME,
                        DashboardTab.SIGN_TO_TEXT,
                        DashboardTab.TEXT_TO_SIGN,
                        DashboardTab.LEARNING,
                        DashboardTab.SOS
                    )

                    tabsToShow.forEach { tab ->
                        val isSelected = currentTab == tab
                        val iconColor = if (isSelected) {
                            if (tab == DashboardTab.SOS) neonPink else neonBlue
                        } else {
                            Color.Gray
                        }

                        Column(
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.Center,
                            modifier = Modifier
                                .weight(1f)
                                .fillMaxHeight()
                                .clickable { currentTab = tab }
                                .padding(vertical = 4.dp)
                        ) {
                            Icon(
                                imageVector = tab.icon,
                                contentDescription = tab.title,
                                tint = iconColor,
                                modifier = Modifier.size(24.dp)
                            )
                            Spacer(modifier = Modifier.height(2.dp))
                            Text(
                                text = tab.title,
                                color = if (isSelected) textPrimary else Color.Gray,
                                fontSize = captionFontSize,
                                fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium
                            )
                        }
                    }
                }
            }
        },
        containerColor = darkBg,
        modifier = modifier
    ) { paddingValues ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(paddingValues)
                .background(darkBg)
        ) {
            if (connectionState.phase != BackendPhase.READY || currentTab == DashboardTab.SETTINGS) {
                ConnectionStatusBanner(
                    state = connectionState,
                    onRetry = { BackendConnectionMonitor.checkNow(force = true) },
                    modifier = Modifier.padding(horizontal = 16.dp, vertical = 6.dp)
                )
            }
            Box(modifier = Modifier.weight(1f).fillMaxWidth()) {
                when (currentTab) {
                    DashboardTab.HOME -> HomeScreen(
                        sessionManager = sessionManager,
                        onNavigateToTab = { tab -> currentTab = tab }
                    )
                    DashboardTab.SIGN_TO_TEXT -> SignToTextScreen(sessionManager = sessionManager)
                    DashboardTab.TEXT_TO_SIGN -> TextToSignScreen(sessionManager = sessionManager)
                    DashboardTab.LEARNING -> LearningScreen(sessionManager = sessionManager)
                    DashboardTab.SOS -> SosScreen(
                        sessionManager = sessionManager,
                        onOpenEmergencySettings = { currentTab = DashboardTab.SETTINGS }
                    )
                    DashboardTab.SETTINGS -> SettingsScreen(sessionManager = sessionManager)
                }
            }
        }
    }
}
