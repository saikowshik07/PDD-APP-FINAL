package com.example.signvisionai.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.Shapes
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.ui.unit.dp
import androidx.compose.runtime.Composable

private val SignVisionColorScheme = darkColorScheme(
    primary = MintPrimary,
    onPrimary = OnMintInk,
    primaryContainer = MintTint,
    onPrimaryContainer = MintPrimary,
    secondary = SecondaryBlue,
    onSecondary = OnMintInk,
    background = BgInk,
    onBackground = TextPrimary,
    surface = SurfaceSlate,
    onSurface = TextPrimary,
    surfaceVariant = SurfaceElevated,
    onSurfaceVariant = TextSecondary,
    outline = BorderSlate,
    error = CoralRed,
    onError = TextPrimary,
    errorContainer = CoralSurface,
    onErrorContainer = CoralRed
)

@Composable
fun SignVisionAITheme(
    darkTheme: Boolean = true,
    dynamicColor: Boolean = false,
    content: @Composable () -> Unit,
) {
    MaterialTheme(
        colorScheme = SignVisionColorScheme,
        typography = Typography,
        shapes = SignVisionShapes,
        content = content
    )
}


private val SignVisionShapes = Shapes(
    small = RoundedCornerShape(12.dp),
    medium = RoundedCornerShape(20.dp),
    large = RoundedCornerShape(28.dp)
)
