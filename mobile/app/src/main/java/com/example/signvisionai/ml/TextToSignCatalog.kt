package com.example.signvisionai.ml

/**
 * Resolves ISL vs ASL Text-to-Sign playback using verified repository assets only.
 * Word-level motion animations are tracked separately per language and are NOT simulated
 * from static images or generic waving gestures when absent.
 */
object TextToSignCatalog {

    enum class SignLanguage(val code: String, val displayName: String) {
        ISL("ISL", "Indian Sign Language (ISL)"),
        ASL("ASL", "American Sign Language (ASL)");

        companion object {
            fun fromCode(raw: String): SignLanguage =
                if (raw.trim().equals("ASL", ignoreCase = true)) ASL else ISL
        }
    }

    enum class StepKind {
        WORD_MOTION,
        FINGERSPELL_REFERENCE
    }

    data class SignStep(
        val id: String,
        val token: String,
        val wordContext: String,
        val language: SignLanguage,
        val kind: StepKind,
        val assetPath: String,
        val isVerifiedMotion: Boolean,
        val caption: String
    )

    data class TextToSignPlan(
        val inputText: String,
        val language: SignLanguage,
        val steps: List<SignStep>,
        val missingWordMotionAssets: List<String>,
        val unsupportedCharacters: List<Char>
    ) {
        val hasPlayableSteps: Boolean get() = steps.isNotEmpty()
    }

    // Verified static alphabet reference photos bundled under mobile/app/src/main/assets/sign_media/
    private val islLetters: Set<Char> = ('A'..'Z').toSet()
    private val aslLetters: Set<Char> = ('A'..'Z').filterNot { it == 'J' || it == 'Z' }.toSet()

    // Verified word-level motion assets per language (currently none verified in repository:
    // male.glb/female.glb have 0 animation tracks and avatar_hello.png/avatar_thank_you.png are static PNGs).
    private val verifiedWordMotionAssets: Map<SignLanguage, Map<String, String>> = mapOf(
        SignLanguage.ISL to emptyMap(),
        SignLanguage.ASL to emptyMap()
    )

    fun supportedLettersFor(language: SignLanguage): Set<Char> = when (language) {
        SignLanguage.ISL -> islLetters
        SignLanguage.ASL -> aslLetters
    }

    fun unsupportedLettersFor(language: SignLanguage): List<Char> = when (language) {
        SignLanguage.ISL -> emptyList()
        SignLanguage.ASL -> listOf('J', 'Z')
    }

    fun buildPlaybackPlan(rawText: String, language: SignLanguage): TextToSignPlan {
        val trimmed = rawText.trim()
        if (trimmed.isEmpty()) {
            return TextToSignPlan(
                inputText = "",
                language = language,
                steps = emptyList(),
                missingWordMotionAssets = emptyList(),
                unsupportedCharacters = emptyList()
            )
        }

        val supported = supportedLettersFor(language)
        val wordMotions = verifiedWordMotionAssets[language].orEmpty()
        val steps = mutableListOf<SignStep>()
        val missingWords = mutableListOf<String>()
        val unsupportedChars = linkedSetOf<Char>()
        var stepIdx = 0

        val words = trimmed.split(Regex("\\s+")).filter { it.isNotEmpty() }
        for (word in words) {
            val normalizedWord = word.lowercase().replace(Regex("[^a-z0-9]"), "")
            val verifiedAsset = wordMotions[normalizedWord]
            if (verifiedAsset != null) {
                steps.add(
                    SignStep(
                        id = "${language.code}_word_${stepIdx++}_$normalizedWord",
                        token = word,
                        wordContext = word,
                        language = language,
                        kind = StepKind.WORD_MOTION,
                        assetPath = verifiedAsset,
                        isVerifiedMotion = true,
                        caption = "${language.code} verified word sign: $word"
                    )
                )
                continue
            }

            if (normalizedWord.length > 1 && word !in missingWords) {
                missingWords.add(word)
            }

            for (ch in word.uppercase()) {
                if (ch in supported) {
                    val folder = language.code.lowercase()
                    steps.add(
                        SignStep(
                            id = "${language.code}_char_${stepIdx++}_$ch",
                            token = ch.toString(),
                            wordContext = word,
                            language = language,
                            kind = StepKind.FINGERSPELL_REFERENCE,
                            assetPath = "sign_media/$folder/$ch.jpg",
                            isVerifiedMotion = false,
                            caption = "${language.code} fingerspelling Sign reference: '$ch' (for \"$word\")"
                        )
                    )
                } else if (ch.isLetterOrDigit()) {
                    unsupportedChars.add(ch)
                }
            }
        }

        return TextToSignPlan(
            inputText = trimmed,
            language = language,
            steps = steps,
            missingWordMotionAssets = missingWords,
            unsupportedCharacters = unsupportedChars.toList()
        )
    }
}
