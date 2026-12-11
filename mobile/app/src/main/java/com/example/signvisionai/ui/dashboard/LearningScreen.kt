package com.example.signvisionai.ui.dashboard

import android.widget.Toast
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.Star
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.signvisionai.data.api.ApiClient
import com.example.signvisionai.data.api.LearningProgressRequest
import com.example.signvisionai.data.local.SessionManager
import kotlinx.coroutines.launch

data class LessonModule(
    val id: String,
    val name: String,
    val description: String,
    val category: String,
    val xpReward: Int,
    val level: String
)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun LearningScreen(
    sessionManager: SessionManager,
    modifier: Modifier = Modifier
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()

    // Modules list
    val modules = remember {
        listOf(
            LessonModule("1", "Indian Sign Spelling (Alphabets)", "Learn coordinates matching of characters A-Z", "Alphabets", 50, "Beginner"),
            LessonModule("2", "Everyday Conversations (Phrases)", "Master 'Hello', 'Thank You', and greetings", "Phrases", 100, "Intermediate"),
            LessonModule("3", "Emergency Safety Signs (SOS)", "Identify gestures for physical/medical distress", "Emergency", 150, "Advanced")
        )
    }

    var selectedModuleForQuiz by remember { mutableStateOf<LessonModule?>(null) }
    var activeQuestionIndex by remember { mutableStateOf(0) }
    var scoreXpEarned by remember { mutableStateOf(0) }
    var answersCorrectCount by remember { mutableStateOf(0) }
    var isQuizCompleted by remember { mutableStateOf(false) }

    // Read accessibility settings
    val isLargeFont = sessionManager.largeText
    val isHighContrast = sessionManager.highContrast

    val cardBg = if (isHighContrast) Color.Black else Color(0xFF1E293B)
    val neonBlue = Color(0xFF38BDF8)
    val neonPurple = Color(0xFFC084FC)

    val titleFontSize = if (isLargeFont) 22.sp else 18.sp
    val textFontSize = if (isLargeFont) 18.sp else 14.sp
    val captionFontSize = if (isLargeFont) 14.sp else 12.sp

    // Simple fixed interactive quiz database
    val quizQuestions = remember {
        listOf(
            Triple("Which gesture represents physical distress / need help?", listOf("Sign: Hello", "Sign: Thank You", "Sign: Emergency", "Sign: Need Water"), "Sign: Emergency"),
            Triple("What does the palm-base keypoint coordinates cluster represent?", listOf("Wrist root center", "Thumb finger node", "Index finger bone", "Middle finger tip"), "Wrist root center"),
            Triple("How is text synthesized back into animated signs in SignVision?", listOf("3D Avatar render Mesh", "2D SVG skeletal joints kinematics", "Offline GIF video players", "Python Keras framework"), "2D SVG skeletal joints kinematics")
        )
    }

    if (selectedModuleForQuiz != null) {
        // Active Interactive Quiz view modal/dialog
        AlertDialog(
            onDismissRequest = { selectedModuleForQuiz = null },
            title = {
                Text(
                    text = "${selectedModuleForQuiz!!.name} Quiz",
                    color = Color.White,
                    fontSize = titleFontSize,
                    fontWeight = FontWeight.Bold
                )
            },
            text = {
                Column(
                    verticalArrangement = Arrangement.spacedBy(16.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    if (!isQuizCompleted) {
                        val currentQuestion = quizQuestions[activeQuestionIndex]
                        Text(
                            text = "Question ${activeQuestionIndex + 1} of 3:",
                            color = neonBlue,
                            fontSize = captionFontSize,
                            fontWeight = FontWeight.Bold
                        )
                        Text(
                            text = currentQuestion.first,
                            color = Color.White,
                            fontSize = textFontSize,
                            fontWeight = FontWeight.SemiBold
                        )

                        Column(
                            verticalArrangement = Arrangement.spacedBy(8.dp),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            currentQuestion.second.forEach { option ->
                                Button(
                                    onClick = {
                                        if (option == currentQuestion.third) {
                                            answersCorrectCount++
                                            scoreXpEarned += 15
                                        }
                                        if (activeQuestionIndex < quizQuestions.size - 1) {
                                            activeQuestionIndex++
                                        } else {
                                            isQuizCompleted = true
                                            
                                            // Save learning metrics back to REST API databases
                                            scope.launch {
                                                try {
                                                    val acc = (answersCorrectCount.toDouble() / quizQuestions.size) * 100.0
                                                    val api = ApiClient.getApiService(sessionManager)
                                                    api.addLearningProgress(
                                                        LearningProgressRequest(
                                                            category = selectedModuleForQuiz!!.category,
                                                            lessonName = selectedModuleForQuiz!!.name,
                                                            xpEarned = scoreXpEarned,
                                                            accuracyScore = acc
                                                        )
                                                    )
                                                } catch (e: Exception) {
                                                    // fail silently
                                                }
                                                // Sync settings local state
                                                sessionManager.xpPoints = sessionManager.xpPoints + scoreXpEarned
                                                sessionManager.learningStreak = sessionManager.learningStreak + 1
                                            }
                                        }
                                    },
                                    shape = RoundedCornerShape(8.dp),
                                    colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF334155)),
                                    modifier = Modifier.fillMaxWidth()
                                ) {
                                    Text(text = option, color = Color.White, fontSize = 13.sp, textAlign = TextAlign.Center)
                                }
                            }
                        }
                    } else {
                        // Quiz Completed panel
                        Column(
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.Center,
                            modifier = Modifier.fillMaxWidth().padding(vertical = 12.dp)
                        ) {
                            Icon(Icons.Default.Check, contentDescription = "Done", tint = Color(0xFF10B981), modifier = Modifier.size(56.dp))
                            Spacer(modifier = Modifier.height(12.dp))
                            Text(text = "Module Completed Successfully!", color = Color.White, fontSize = textFontSize, fontWeight = FontWeight.Bold)
                            Spacer(modifier = Modifier.height(6.dp))
                            Text(
                                text = "Correct Answers: $answersCorrectCount / 3\nAccuracy: ${String.format("%.1f", (answersCorrectCount.toDouble()/3)*100)}%\nXP Points Reward: +$scoreXpEarned XP",
                                color = Color.Gray,
                                fontSize = captionFontSize,
                                textAlign = TextAlign.Center
                            )
                        }
                    }
                }
            },
            confirmButton = {
                if (isQuizCompleted) {
                    Button(
                        onClick = {
                            selectedModuleForQuiz = null
                            activeQuestionIndex = 0
                            scoreXpEarned = 0
                            answersCorrectCount = 0
                            isQuizCompleted = false
                        },
                        colors = ButtonDefaults.buttonColors(containerColor = neonBlue)
                    ) {
                        Text(text = "FINISH MODULE", color = Color.White)
                    }
                }
            },
            containerColor = Color(0xFF0F172A)
        )
    }

    LazyColumn(
        modifier = modifier
            .fillMaxSize()
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        // Welcome and streak summary
        item {
            ElevatedCard(
                colors = CardDefaults.elevatedCardColors(containerColor = cardBg),
                shape = RoundedCornerShape(12.dp),
                modifier = Modifier.fillMaxWidth()
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(16.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Column {
                        Text(text = "Universal Study Hub", color = Color.White, fontSize = titleFontSize, fontWeight = FontWeight.Bold)
                        Text(text = "Interactive sign language exercises", color = Color.Gray, fontSize = captionFontSize)
                    }
                    Box(
                        contentAlignment = Alignment.Center,
                        modifier = Modifier
                            .background(neonPurple.copy(alpha = 0.15f), RoundedCornerShape(8.dp))
                            .border(1.dp, neonPurple, RoundedCornerShape(8.dp))
                            .padding(horizontal = 8.dp, vertical = 4.dp)
                    ) {
                        Text(
                            text = "Streak: ${sessionManager.learningStreak} Days",
                            color = neonPurple,
                            fontWeight = FontWeight.Bold,
                            fontSize = captionFontSize
                        )
                    }
                }
            }
        }

        item {
            Text(
                text = "Available Training Modules",
                color = Color.White,
                fontSize = titleFontSize,
                fontWeight = FontWeight.Bold
            )
        }

        // Lessons List items
        items(modules) { module ->
            ElevatedCard(
                colors = CardDefaults.elevatedCardColors(containerColor = cardBg),
                shape = RoundedCornerShape(12.dp),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(16.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Box(
                            contentAlignment = Alignment.Center,
                            modifier = Modifier
                                .background(neonBlue.copy(alpha = 0.15f), RoundedCornerShape(8.dp))
                                .border(1.dp, neonBlue, RoundedCornerShape(8.dp))
                                .padding(horizontal = 8.dp, vertical = 4.dp)
                        ) {
                            Text(text = module.level, color = neonBlue, fontSize = 10.sp, fontWeight = FontWeight.Bold)
                        }
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(Icons.Default.Star, contentDescription = "XP", tint = neonPurple, modifier = Modifier.size(16.dp))
                            Spacer(modifier = Modifier.width(4.dp))
                            Text(text = "${module.xpReward} XP", color = Color.White, fontSize = captionFontSize, fontWeight = FontWeight.Bold)
                        }
                    }

                    Spacer(modifier = Modifier.height(10.dp))
                    Text(text = module.name, color = Color.White, fontSize = textFontSize, fontWeight = FontWeight.Bold)
                    Text(text = module.description, color = Color.Gray, fontSize = captionFontSize, modifier = Modifier.padding(top = 2.dp, bottom = 16.dp))

                    Button(
                        onClick = { selectedModuleForQuiz = module },
                        shape = RoundedCornerShape(8.dp),
                        colors = ButtonDefaults.buttonColors(containerColor = Color.Transparent),
                        contentPadding = PaddingValues(),
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(40.dp)
                            .clip(RoundedCornerShape(8.dp))
                            .background(Brush.horizontalGradient(colors = listOf(neonBlue, neonPurple)))
                    ) {
                        Text(text = "START TRAINING", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 12.sp)
                    }
                }
            }
        }
    }
}
