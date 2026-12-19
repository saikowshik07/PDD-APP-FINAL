package com.example.signvisionai.ui.dashboard

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas as AndroidCanvas
import android.graphics.Matrix
import android.graphics.Paint
import android.net.Uri
import android.text.Layout
import android.text.StaticLayout
import android.text.TextPaint
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import androidx.exifinterface.media.ExifInterface
import com.example.signvisionai.theme.*
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.File
import kotlin.math.min

private data class PhotoMark(val x: Float, val y: Float, val radius: Float)

@Composable
internal fun ShowMeWhere() {
    val ui = com.example.signvisionai.ui.language.LocalAppStrings.current
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var pendingFile by rememberSaveable { mutableStateOf<String?>(null) }
    var photo by remember { mutableStateOf<Bitmap?>(null) }
    var mark by remember { mutableStateOf<PhotoMark?>(null) }
    var note by remember { mutableStateOf("") }
    var status by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var showing by remember { mutableStateOf(false) }

    fun loadPhoto(uri: Uri, temporary: File? = null) {
        busy = true
        status = ""
        scope.launch {
            try {
                photo = withContext(Dispatchers.IO) { readOrientedPhoto(context, uri) }
                mark = null
                note = ""
                showing = false
            } catch (error: CancellationException) {
                throw error
            } catch (_: Exception) {
                status = "Could not open this photo. Try a different image."
            } finally {
                temporary?.delete()
                busy = false
            }
        }
    }

    val takePhoto = rememberLauncherForActivityResult(ActivityResultContracts.TakePicture()) { success ->
        val file = pendingFile?.let(::File)
        pendingFile = null
        if (success && file != null) loadPhoto(Uri.fromFile(file), file)
        else file?.delete()
    }
    fun launchCamera() {
        try {
            val folder = File(context.cacheDir, "guide-photos").apply { mkdirs() }
            val file = File.createTempFile("capture-", ".jpg", folder)
            pendingFile = file.absolutePath
            takePhoto.launch(FileProvider.getUriForFile(context, context.packageName + ".guide-photos", file))
        } catch (_: Exception) {
            pendingFile?.let(::File)?.delete()
            pendingFile = null
            status = "Camera unavailable. Choose an existing photo instead."
        }
    }
    val permission = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        if (granted) launchCamera() else status = "Camera permission denied. You can still choose a photo."
    }
    val pickPhoto = rememberLauncherForActivityResult(ActivityResultContracts.GetContent()) { uri ->
        if (uri != null) loadPhoto(uri)
    }
    val savePhoto = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("image/png")) { uri ->
        val current = photo
        val circle = mark
        val instruction = note
        if (uri != null && current != null && circle != null) {
            busy = true
            scope.launch {
                try {
                    withContext(Dispatchers.IO) { saveGuidePhoto(context, uri, current, circle, instruction.trim()) }
                    status = "Marked photo saved."
                } catch (error: CancellationException) {
                    throw error
                } catch (_: Exception) {
                    status = "Could not save the marked photo."
                } finally {
                    busy = false
                }
            }
        }
    }

    Column(
        Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(bottom = 18.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Text(ui.text("Show Me Where"), fontWeight = FontWeight.Bold, color = TextPrimary, fontSize = 24.sp)
        if (status.isNotBlank()) Text(status, color = TextSecondary)
        if (!showing) {
            Text(ui.text("Take or choose a photo, then ask the other person to mark the spot."), color = TextSecondary)
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Button(enabled = !busy && pendingFile == null, onClick = {
                    if (ContextCompat.checkSelfPermission(context, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
                        launchCamera()
                    } else permission.launch(Manifest.permission.CAMERA)
                }) { Text(ui.text("Take photo")) }
                OutlinedButton(enabled = !busy && pendingFile == null, onClick = { pickPhoto.launch("image/*") }) {
                    Text(ui.text("Choose photo"))
                }
            }
        }

        photo?.let { image ->
            val display = remember(image) { image.asImageBitmap() }
            if (!showing) Text(ui.text("Tap a spot, or drag out from it to resize the circle."), color = TextMuted)
            BoxWithConstraints(Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) {
                val ratio = image.width.toFloat() / image.height
                val width = minOf(maxWidth, 340.dp * ratio)
                val marker = if (showing || busy) Modifier else Modifier
                    .pointerInput(image) {
                        detectTapGestures { point ->
                            mark = PhotoMark(point.x / size.width, point.y / size.height, 0.09f)
                        }
                    }
                    .pointerInput(image) {
                        var origin = Offset.Zero
                        detectDragGestures(
                            onDragStart = { origin = it },
                            onDrag = { change, _ ->
                                change.consume()
                                val radius = ((change.position - origin).getDistance() /
                                    min(size.width, size.height)).coerceIn(0.025f, 0.65f)
                                mark = PhotoMark(
                                    (origin.x / size.width).coerceIn(0f, 1f),
                                    (origin.y / size.height).coerceIn(0f, 1f),
                                    radius
                                )
                            }
                        )
                    }
                Box(
                    Modifier.width(width).height(width / ratio).clip(RoundedCornerShape(12.dp))
                        .background(BgInk).then(marker)
                        .semantics { contentDescription = if (mark == null) "Unmarked photo" else "Photo with a marked spot" }
                ) {
                    Image(display, contentDescription = null, contentScale = ContentScale.FillBounds, modifier = Modifier.matchParentSize())
                    Canvas(Modifier.matchParentSize()) {
                        mark?.let { circle ->
                            val center = Offset(circle.x * size.width, circle.y * size.height)
                            val radius = circle.radius * size.minDimension
                            drawCircle(Color.Black, radius, center, style = Stroke(7.dp.toPx()))
                            drawCircle(MintPrimary, radius, center, style = Stroke(4.dp.toPx()))
                        }
                    }
                }
            }
            if (showing) {
                if (note.isNotBlank()) Text(note.trim(), color = TextPrimary, fontWeight = FontWeight.Bold, fontSize = 23.sp)
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedButton(enabled = !busy, onClick = { showing = false }) { Text(ui.text("Edit marking")) }
                    Button(enabled = !busy, onClick = { savePhoto.launch("signvision-marked-photo.png") }) { Text(ui.text("Save image")) }
                }
            } else {
                OutlinedTextField(
                    value = note, onValueChange = { note = it.take(240) },
                    label = { Text(ui.text("Instruction (optional)")) }, modifier = Modifier.fillMaxWidth()
                )
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedButton(enabled = mark != null && !busy, onClick = { mark = null }) { Text(ui.text("Clear mark")) }
                    Button(enabled = mark != null && !busy, onClick = { showing = true }) { Text(ui.text("Show marked photo")) }
                }
            }
        }
        if (busy) CircularProgressIndicator(Modifier.size(28.dp))
    }
}

internal fun readOrientedPhoto(context: Context, uri: Uri): Bitmap {
    val resolver = context.contentResolver
    val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    resolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, bounds) }
    require(bounds.outWidth > 0 && bounds.outHeight > 0)
    var sample = 1
    while (maxOf(bounds.outWidth, bounds.outHeight) / sample > 2048) sample *= 2
    val options = BitmapFactory.Options().apply { inSampleSize = sample }
    val bitmap = requireNotNull(resolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, options) })
    val exif = runCatching { resolver.openInputStream(uri)?.use(::ExifInterface) }.getOrNull()
    if (exif == null || (!exif.isFlipped && exif.rotationDegrees == 0)) return bitmap
    val transform = Matrix().apply {
        if (exif.isFlipped) postScale(-1f, 1f)
        postRotate(exif.rotationDegrees.toFloat())
    }
    return Bitmap.createBitmap(bitmap, 0, 0, bitmap.width, bitmap.height, transform, true).also {
        if (it !== bitmap) bitmap.recycle()
    }
}

private fun saveGuidePhoto(context: Context, output: Uri, photo: Bitmap, mark: PhotoMark, instruction: String) {
    val width = maxOf(360, photo.width)
    val height = photo.height
    val left = (width - photo.width) / 2
    val padding = (width * 0.05f).toInt()
    val paint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
        color = android.graphics.Color.WHITE
        textSize = maxOf(18f, width * 0.044f)
    }
    val caption = if (instruction.isBlank()) null else StaticLayout.Builder
        .obtain(instruction, 0, instruction.length, paint, width - 2 * padding)
        .setAlignment(Layout.Alignment.ALIGN_NORMAL).build()
    val result = Bitmap.createBitmap(width, height + (caption?.let { it.height + 2 * padding } ?: 0), Bitmap.Config.ARGB_8888)
    try {
        val canvas = AndroidCanvas(result)
        canvas.drawColor(android.graphics.Color.rgb(11, 16, 32))
        canvas.drawBitmap(photo, null, android.graphics.Rect(left, 0, left + photo.width, height), Paint(Paint.FILTER_BITMAP_FLAG))
        val circlePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            strokeWidth = maxOf(4f, width * 0.012f)
        }
        val radius = mark.radius * min(photo.width, height)
        circlePaint.color = android.graphics.Color.BLACK
        canvas.drawCircle(left + mark.x * photo.width, mark.y * height, radius, circlePaint)
        circlePaint.strokeWidth *= 0.58f
        circlePaint.color = android.graphics.Color.rgb(89, 242, 191)
        canvas.drawCircle(left + mark.x * photo.width, mark.y * height, radius, circlePaint)
        if (caption != null) {
            canvas.translate(padding.toFloat(), (height + padding).toFloat())
            caption.draw(canvas)
        }
        requireNotNull(context.contentResolver.openOutputStream(output)).use { stream ->
            check(result.compress(Bitmap.CompressFormat.PNG, 100, stream))
        }
    } finally {
        result.recycle()
    }
}
