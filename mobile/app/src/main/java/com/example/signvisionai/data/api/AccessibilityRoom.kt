package com.example.signvisionai.data.api

import com.google.gson.annotations.SerializedName

data class AccessibilityRoomRequest(val kind: String, val title: String)

data class AccessibilityRoom(
    val id: String,
    val kind: String,
    val title: String,
    @SerializedName("expires_at") val expiresAt: String,
    val events: List<AccessibilityEvent>,
    val writer: String?,
    @SerializedName("share_url") val shareUrl: String?
)

data class AccessibilityEvent(val sequence: Int, val message: String)
