-- ==========================================
-- SignVision AI — Database Schema
-- Optimized for Supabase / PostgreSQL
-- ==========================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Users Profile Table
CREATE TABLE IF NOT EXISTS public.users (
    id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    user_type VARCHAR(50) DEFAULT 'public_user' CHECK (user_type IN ('student', 'deaf_user', 'teacher', 'public_user')),
    avatar_url TEXT,
    xp_points INTEGER DEFAULT 0,
    learning_streak INTEGER DEFAULT 0,
    last_active_date DATE DEFAULT CURRENT_DATE,
    accessibility_settings JSONB DEFAULT '{"large_text": false, "high_contrast": false, "voice_assistant": false}'::jsonb,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Enable RLS on users
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own profile" 
ON public.users FOR SELECT USING (auth.uid() = id);

CREATE POLICY "Users can update their own profile" 
ON public.users FOR UPDATE USING (auth.uid() = id);


-- 2. Gestures dataset mapping for AI training
CREATE TABLE IF NOT EXISTS public.gestures (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    label VARCHAR(100) UNIQUE NOT NULL, -- e.g., 'Hello', 'Thank You'
    description TEXT,
    language VARCHAR(50) DEFAULT 'English', -- 'English', 'Hindi', 'Telugu'
    keypoints_vector JSONB, -- Coordinates representing standard 21-hand points skeleton
    sample_video_url TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- 3. Real-time Translations History log
CREATE TABLE IF NOT EXISTS public.translations (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
    source_type VARCHAR(50) NOT NULL CHECK (source_type IN ('sign_to_text', 'text_to_sign', 'voice_to_sign')),
    source_content TEXT NOT NULL, -- Inputs: sign video hash, text query, or audio transcription
    translated_content TEXT NOT NULL, -- Output text, voice link, or sign animation keys
    confidence NUMERIC(5,2) DEFAULT 0.00, -- Confidence score percentage e.g., 98.50
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

ALTER TABLE public.translations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own translations"
ON public.translations FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own translations"
ON public.translations FOR INSERT WITH CHECK (auth.uid() = user_id);


-- 4. Gamified Learning Progress
CREATE TABLE IF NOT EXISTS public.learning_progress (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
    category VARCHAR(100) NOT NULL, -- 'Alphabets', 'Phrases', 'Emergency'
    lesson_name VARCHAR(100) NOT NULL,
    xp_earned INTEGER DEFAULT 0,
    accuracy_score NUMERIC(5,2) DEFAULT 0.00,
    completed_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

ALTER TABLE public.learning_progress ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can track their progress"
ON public.learning_progress FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can update their progress"
ON public.learning_progress FOR INSERT WITH CHECK (auth.uid() = user_id);


-- 5. Emergency SOS Communication Logs
CREATE TABLE IF NOT EXISTS public.emergency_logs (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
    phrase_used VARCHAR(255) NOT NULL, -- e.g., 'Need Help', 'Call Doctor'
    location_coordinates JSONB, -- latitude and longitude JSON
    audio_played BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);


-- 6. Notifications Table
CREATE TABLE IF NOT EXISTS public.notifications (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage notifications"
ON public.notifications FOR SELECT USING (auth.uid() = user_id);


-- ==========================================
-- FIREBASE FIRESTORE COLLECTIONS STRUCTURE (NoSQL reference)
-- ==========================================
/*
1. collections / users / {userId}
   - name: string
   - email: string
   - userType: string ('student', 'deaf_user', 'teacher', 'public_user')
   - xpPoints: number
   - learningStreak: number
   - accessibilitySettings: { largeText: boolean, highContrast: boolean, voiceAssistant: boolean }
   - createdAt: timestamp

2. collections / translations / {translationId}
   - userId: string
   - sourceType: string
   - sourceContent: string
   - translatedContent: string
   - confidence: number
   - createdAt: timestamp

3. collections / gestures / {gestureId}
   - label: string
   - description: string
   - language: string
   - keypointsVector: map (hand coordinates)
   - sampleVideoUrl: string

4. collections / learningProgress / {progressId}
   - userId: string
   - category: string
   - lessonName: string
   - xpEarned: number
   - accuracyScore: number
   - completedAt: timestamp

5. collections / emergencyLogs / {logId}
   - userId: string
   - phraseUsed: string
   - location: geopoint
   - audioPlayed: boolean
   - createdAt: timestamp
*/
