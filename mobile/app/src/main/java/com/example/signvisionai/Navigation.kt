package com.example.signvisionai

import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController
import com.example.signvisionai.data.api.BackendConnectionMonitor
import com.example.signvisionai.data.local.SessionManager
import com.example.signvisionai.ui.auth.AuthScreen
import com.example.signvisionai.ui.dashboard.DashboardScreen
import com.example.signvisionai.ui.welcome.WelcomeScreen

@Composable
fun MainNavigation() {
    val context = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current
    val sessionManager = remember { SessionManager(context) }
    val navController = rememberNavController()
    val startDestination = if (sessionManager.isLoggedIn) Dashboard else Welcome

    LaunchedEffect(Unit) {
        BackendConnectionMonitor.initialize(context)
    }

    DisposableEffect(lifecycleOwner) {
        val observer = LifecycleEventObserver { _, event ->
            if (event == Lifecycle.Event.ON_RESUME) {
                BackendConnectionMonitor.onAppResumed()
            }
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose {
            lifecycleOwner.lifecycle.removeObserver(observer)
        }
    }

    NavHost(
        navController = navController,
        startDestination = startDestination,
        modifier = Modifier.fillMaxSize()
    ) {
        composable<Welcome> {
            WelcomeScreen(
                onGetStartedClick = {
                    navController.navigate(Auth) {
                        popUpTo(Welcome) { inclusive = true }
                    }
                },
                modifier = Modifier.fillMaxSize()
            )
        }
        composable<Auth> {
            AuthScreen(
                onAuthSuccess = {
                    navController.navigate(Dashboard) {
                        popUpTo(Auth) { inclusive = true }
                    }
                },
                modifier = Modifier.fillMaxSize()
            )
        }
        composable<Dashboard> {
            DashboardScreen(
                onLogout = {
                    sessionManager.logout()
                    navController.navigate(Auth) {
                        popUpTo(Dashboard) { inclusive = true }
                    }
                },
                modifier = Modifier.fillMaxSize()
            )
        }
    }
}
