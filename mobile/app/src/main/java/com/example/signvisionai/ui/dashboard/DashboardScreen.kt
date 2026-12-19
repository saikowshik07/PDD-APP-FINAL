package com.example.signvisionai.ui.dashboard

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ExitToApp
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.signvisionai.data.local.SessionManager
import com.example.signvisionai.theme.BgInk
import com.example.signvisionai.theme.BorderSlate
import com.example.signvisionai.theme.CoralRed
import com.example.signvisionai.theme.MintPrimary
import com.example.signvisionai.theme.SurfaceSlate
import com.example.signvisionai.theme.TextMuted
import com.example.signvisionai.theme.TextPrimary
import com.example.signvisionai.ui.components.SignVisionMark

enum class DashboardTab(val title: String, val icon: ImageVector) {
    HOME("Home", Icons.Default.Home),
    SIGN_TO_TEXT("Sign-Text", Icons.Default.Videocam),
    TEXT_TO_SIGN("Text-Sign", Icons.Default.PanTool),
    SOS("Emergency", Icons.Default.Warning),
    SETTINGS("Settings", Icons.Default.Settings),
    TOOLS("Accessibility tools", Icons.Default.Apps);

    companion object {
        fun fromRouteOrDefault(route: String?): DashboardTab {
            val normalized = route?.trim()?.uppercase().orEmpty()
            return entries.firstOrNull { it.name == normalized } ?: HOME
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun DashboardScreen(
    onLogout: () -> Unit,
    initialRoute: String? = null,
    modifier: Modifier = Modifier
) {
    val ui = com.example.signvisionai.ui.language.LocalAppStrings.current
    val context = LocalContext.current
    val sessionManager = remember { SessionManager(context) }
    var currentTab by remember { mutableStateOf(DashboardTab.fromRouteOrDefault(initialRoute)) }

    var launchFramingGuide by remember { mutableStateOf(false) }

    BackHandler(enabled = currentTab != DashboardTab.HOME) {
        currentTab = DashboardTab.HOME
    }

    val isHighContrast = sessionManager.highContrast
    val isLargeFont = sessionManager.largeText

    val bgColor = if (isHighContrast) Color.Black else BgInk
    val navBgColor = if (isHighContrast) Color.Black else SurfaceSlate
    val titleFontSize = if (isLargeFont) 22.sp else 18.sp
    val captionFontSize = if (isLargeFont) 13.sp else 11.sp

    var confirmLogout by rememberSaveable { mutableStateOf(false) }
    if (confirmLogout) {
        AlertDialog(
            onDismissRequest = { confirmLogout = false },
            title = { Text(ui.text("Log out")) },
            text = { Text(ui.text("Are you sure you want to log out?")) },
            confirmButton = {
                TextButton(onClick = {
                    confirmLogout = false
                    onLogout()
                }) { Text(ui.text("Log out"), color = CoralRed) }
            },
            dismissButton = {
                TextButton(onClick = { confirmLogout = false }) { Text(ui.text("Stay signed in")) }
            }
        )
    }

    Scaffold(
        contentWindowInsets = WindowInsets.safeDrawing,
        topBar = {
            Column {
                TopAppBar(
                    title = {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            SignVisionMark(modifier = Modifier.size(26.dp))
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Text(
                                    text = "SignVision ",
                                    color = TextPrimary,
                                    fontSize = titleFontSize,
                                    fontWeight = FontWeight.Bold
                                )
                                Text(
                                    text = "AI",
                                    color = MintPrimary,
                                    fontSize = titleFontSize,
                                    fontWeight = FontWeight.ExtraBold
                                )
                            }
                        }
                    },
                    actions = {
                        IconButton(onClick = { currentTab = if (currentTab == DashboardTab.TOOLS) DashboardTab.HOME else DashboardTab.TOOLS }) {
                            Icon(Icons.Default.Apps, contentDescription = ui.text("Accessibility tools"), tint = TextMuted)
                        }
                        IconButton(onClick = { currentTab = DashboardTab.SETTINGS }) {
                            Icon(
                                imageVector = Icons.Default.Settings,
                                contentDescription = ui.text("Settings"),
                                tint = if (currentTab == DashboardTab.SETTINGS) MintPrimary else TextMuted
                            )
                        }
                        IconButton(onClick = { confirmLogout = true }) {
                            Icon(
                                imageVector = Icons.AutoMirrored.Filled.ExitToApp,
                                contentDescription = ui.text("Logout"),
                                tint = CoralRed
                            )
                        }
                    },
                    colors = TopAppBarDefaults.topAppBarColors(
                        containerColor = bgColor,
                        titleContentColor = TextPrimary
                    )
                )
                HorizontalDivider(thickness = 1.dp, color = BorderSlate)
            }
        },
        bottomBar = {
            Surface(
                color = navBgColor,
                modifier = Modifier
                    .fillMaxWidth()
                    .navigationBarsPadding()
            ) {
                Column {
                    HorizontalDivider(thickness = 1.dp, color = BorderSlate)
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(if (isLargeFont) 76.dp else 68.dp),
                        horizontalArrangement = Arrangement.SpaceAround,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        val tabsToShow = listOf(
                            DashboardTab.HOME,
                            DashboardTab.SIGN_TO_TEXT,
                            DashboardTab.TEXT_TO_SIGN,
                            DashboardTab.SOS
                        )

                        tabsToShow.forEach { tab ->
                            val isSelected = currentTab == tab
                            val activeColor = if (tab == DashboardTab.SOS) CoralRed else MintPrimary
                            val tint = if (isSelected) activeColor else TextMuted

                            Column(
                                horizontalAlignment = Alignment.CenterHorizontally,
                                verticalArrangement = Arrangement.Center,
                                modifier = Modifier
                                    .weight(1f)
                                    .fillMaxHeight()
                                    .clickable { currentTab = tab }
                                    .padding(horizontal = 3.dp, vertical = 4.dp)
                            ) {
                                Icon(
                                    imageVector = tab.icon,
                                    contentDescription = ui.text(tab.title),
                                    tint = tint,
                                    modifier = Modifier.size(22.dp)
                                )
                                Spacer(modifier = Modifier.height(3.dp))
                                Text(
                                    text = ui.text(tab.title),
                                    color = if (isSelected) TextPrimary else TextMuted,
                                    fontSize = captionFontSize,
                                    lineHeight = if (isLargeFont) 17.sp else 14.sp,
                                    textAlign = androidx.compose.ui.text.style.TextAlign.Center,
                                    maxLines = 2,
                                    fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium
                                )
                            }
                        }
                    }
                }
            }
        },
        containerColor = bgColor,
        modifier = modifier
    ) { paddingValues ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(paddingValues)
                .background(bgColor)
        ) {
            when (currentTab) {
                DashboardTab.HOME -> HomeScreen(
                    sessionManager = sessionManager,
                    onNavigateToTab = { tab -> currentTab = tab }
                )
                DashboardTab.SIGN_TO_TEXT -> SignToTextScreen(
                    sessionManager = sessionManager,
                    initialFramingGuide = launchFramingGuide
                )
                DashboardTab.TOOLS -> AccessibilityTools(
                    session = sessionManager,
                    openCameraGuide = {
                        launchFramingGuide = true
                        currentTab = DashboardTab.SIGN_TO_TEXT
                    },
                    openEmergency = { currentTab = DashboardTab.SOS }
                )
                DashboardTab.TEXT_TO_SIGN -> TextToSignScreen(sessionManager = sessionManager)
                DashboardTab.SOS -> SosScreen(
                    sessionManager = sessionManager,
                    onOpenEmergencySettings = { currentTab = DashboardTab.SETTINGS }
                )
                DashboardTab.SETTINGS -> SettingsScreen(sessionManager = sessionManager)
            }
        }
    }
}
