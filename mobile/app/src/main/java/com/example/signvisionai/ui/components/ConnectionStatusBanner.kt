package com.example.signvisionai.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.signvisionai.data.api.BackendPhase
import com.example.signvisionai.data.api.ConnectionUiState

@Composable
fun ConnectionStatusBanner(
    state: ConnectionUiState,
    onRetry: () -> Unit,
    modifier: Modifier = Modifier
) {
    val ui = com.example.signvisionai.ui.language.LocalAppStrings.current
    val accentColor = when (state.phase) {
        BackendPhase.CONNECTING -> Color(0xFF38BDF8)
        BackendPhase.WARMING_UP -> Color(0xFFFBBF24)
        BackendPhase.READY -> if (state.registrationReady) Color(0xFF10B981) else Color(0xFFF59E0B)
        BackendPhase.ERROR -> if (state.backendReachable) Color(0xFFF59E0B) else Color(0xFFEF4444)
    }

    Row(
        modifier = modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(10.dp))
            .background(Color(0xFF1E293B))
            .border(1.dp, accentColor.copy(alpha = 0.5f), RoundedCornerShape(10.dp))
            .padding(horizontal = 12.dp, vertical = 8.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            modifier = Modifier.weight(1f)
        ) {
            if (state.phase == BackendPhase.CONNECTING || state.phase == BackendPhase.WARMING_UP) {
                CircularProgressIndicator(
                    color = accentColor,
                    strokeWidth = 2.dp,
                    modifier = Modifier.size(14.dp)
                )
            } else {
                Box(
                    modifier = Modifier
                        .size(10.dp)
                        .clip(CircleShape)
                        .background(accentColor)
                )
            }
            Spacer(modifier = Modifier.width(10.dp))
            Column {
                Text(
                    text = state.statusLabel,
                    color = accentColor,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Bold
                )
                Text(
                    text = state.detail,
                    color = Color.LightGray,
                    fontSize = 11.sp,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis
                )
            }
        }

        if (state.phase == BackendPhase.ERROR || (state.phase == BackendPhase.READY && !state.registrationReady)) {
            Spacer(modifier = Modifier.width(8.dp))
            TextButton(
                onClick = onRetry,
                contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp)
            ) {
                Text(
                    text = ui.text("Retry"),
                    color = Color(0xFF38BDF8),
                    fontWeight = FontWeight.Bold,
                    fontSize = 12.sp
                )
            }
        }
    }
}
