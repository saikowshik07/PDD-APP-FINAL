package com.example.signvisionai.ui.dashboard

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.Image
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.ui.semantics.Role
import androidx.compose.foundation.layout.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ExitToApp
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.signvisionai.data.local.SessionManager
import com.example.signvisionai.theme.BgInk
import com.example.signvisionai.theme.BorderSlate
import com.example.signvisionai.theme.CoralRed
import com.example.signvisionai.theme.MintPrimary
import com.example.signvisionai.theme.MintTint
import com.example.signvisionai.theme.CoralSurface
import com.example.signvisionai.theme.SurfaceSlate
import com.example.signvisionai.theme.TextMuted
import com.example.signvisionai.theme.TextPrimary
import com.example.signvisionai.R

enum class DashboardTab(val title: String, val icon: ImageVector) {
    HOME("Home", Icons.Default.Home),
    SIGN_TO_TEXT("Sign to Text", Icons.Default.Videocam),
    TEXT_TO_SIGN("Text to Sign", Icons.Default.PanTool),
    SOS("Emergency", Icons.Default.Warning),
    SETTINGS("Settings", Icons.Default.Settings);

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
    val context = LocalContext.current
    val sessionManager = remember { SessionManager(context) }
    var currentTab by remember { mutableStateOf(DashboardTab.fromRouteOrDefault(initialRoute)) }

    BackHandler(enabled = currentTab != DashboardTab.HOME) {
        currentTab = DashboardTab.HOME
    }

    val isHighContrast = sessionManager.highContrast
    val isLargeFont = sessionManager.largeText

    val bgColor = if (isHighContrast) Color.Black else BgInk
    val navBgColor = if (isHighContrast) Color.Black else SurfaceSlate
    val titleFontSize = if (isLargeFont) 22.sp else 18.sp
    val captionFontSize = if (isLargeFont) 13.sp else 11.sp

    Scaffold(
        contentWindowInsets = WindowInsets.safeDrawing,
        topBar = {
            Column {
                TopAppBar(
                    title = {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(2.dp)
                        ) {
                            Image(painterResource(R.drawable.ic_launcher_foreground), contentDescription = null, modifier = Modifier.size(50.dp))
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
                        IconButton(onClick = { currentTab = DashboardTab.SETTINGS }) {
                            Icon(
                                imageVector = Icons.Default.Settings,
                                contentDescription = "Settings",
                                tint = if (currentTab == DashboardTab.SETTINGS) MintPrimary else TextMuted
                            )
                        }
                        IconButton(onClick = onLogout) {
                            Icon(
                                imageVector = Icons.AutoMirrored.Filled.ExitToApp,
                                contentDescription = "Logout",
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
                shape = RoundedCornerShape(topStart = 26.dp, topEnd = 26.dp),
                modifier = Modifier.fillMaxWidth().navigationBarsPadding().padding(horizontal = 8.dp)
            ) {
                Column {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(72.dp),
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
                                    .selectable(selected = isSelected, role = Role.Tab, onClick = { currentTab = tab })
                                    .padding(vertical = 4.dp)
                            ) {
                                Box(
                                    modifier = Modifier.size(width = 52.dp, height = 30.dp).background(
                                        color = when {
                                            !isSelected -> Color.Transparent
                                            tab == DashboardTab.SOS -> CoralSurface
                                            else -> MintTint
                                        },
                                        shape = RoundedCornerShape(14.dp)
                                    ),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Icon(tab.icon, contentDescription = null, tint = tint, modifier = Modifier.size(20.dp))
                                }
                                Spacer(modifier = Modifier.height(3.dp))
                                Text(
                                    text = tab.title,
                                    color = if (isSelected) TextPrimary else TextMuted,
                                    fontSize = captionFontSize,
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
                DashboardTab.SIGN_TO_TEXT -> SignToTextScreen(sessionManager = sessionManager)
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
