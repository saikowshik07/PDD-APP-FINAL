# SignVision AI — Supabase Security Audit

## Current Status

Supabase is **NOT currently integrated** into the running application. The backend uses a flat JSON file. However, `database/schema.sql` defines a complete PostgreSQL schema intended for Supabase. This audit reviews the schema for security correctness AND documents the integration requirements.

---

## Schema Review

### ✅ RLS Enabled Tables
| Table | RLS Enabled | Policies |
|-------|-------------|----------|
| `public.users` | Yes | SELECT + UPDATE by owner (`auth.uid() = id`) |
| `public.translations` | Yes | SELECT + INSERT by owner (`auth.uid() = user_id`) |
| `public.learning_progress` | Yes | SELECT + INSERT by owner |
| `public.notifications` | Yes | SELECT by owner |

### ❌ Tables Missing RLS
| Table | Issue |
|-------|-------|
| `public.gestures` | No RLS, no policies defined — any anon user can read all gesture data (acceptable if public) but requires explicit decision |
| `public.emergency_logs` | RLS is NOT enabled. Emergency logs contain GPS coordinates and should be private. This is a **HIGH** security issue. |

### ❌ Missing DELETE Policy on Contacts
The `contacts` table (if added to Supabase) needs RLS with DELETE policy. The current schema has no contacts table — contacts are stored only in the flat JSON / localStorage.

---

## Issues Found

### SUPABASE-CRIT-001 — Service Role Key Must Never Reach Frontend
**Risk**: CRITICAL  
**Detail**: The service role key has unrestricted database access and bypasses all RLS. It must:
- Only be used in the **backend server** (Node.js)
- Never appear in frontend code or `VITE_*` environment variables
- Never be sent to clients in any response

**Current State**: There is no Supabase client anywhere in the codebase yet — this is a pre-integration warning.

### SUPABASE-HIGH-001 — emergency_logs Table Missing RLS
**Risk**: HIGH  
**Detail**: `emergency_logs` stores GPS coordinates, user ID, and phrases used. Without RLS, any authenticated user can query all emergency logs from all users.  
**Fix**:
```sql
ALTER TABLE public.emergency_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own emergency logs"
ON public.emergency_logs FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own emergency logs"
ON public.emergency_logs FOR INSERT WITH CHECK (auth.uid() = user_id);
```

### SUPABASE-HIGH-002 — gestures Table Needs Explicit Public Policy
**Risk**: HIGH  
**Detail**: `public.gestures` has no policies. In Supabase, a table with RLS disabled is accessible to all (including anon). If this is intentional (public gesture data), it should be made explicit. If it is not intentional, RLS + READ-ONLY policy should be added.  
**Fix (if public read-only)**:
```sql
ALTER TABLE public.gestures ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Gestures are publicly readable"
ON public.gestures FOR SELECT TO anon, authenticated USING (true);
```

### SUPABASE-MEDIUM-001 — Missing DELETE Policies on translations and learning_progress
**Risk**: MEDIUM  
**Detail**: Users can SELECT and INSERT their own data but cannot DELETE it. If users request data deletion (GDPR compliance), there is no policy to allow it.  
**Fix**:
```sql
CREATE POLICY "Users can delete their own translations"
ON public.translations FOR DELETE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own progress"
ON public.learning_progress FOR DELETE USING (auth.uid() = user_id);
```

### SUPABASE-MEDIUM-002 — Missing Contacts Table
**Risk**: MEDIUM  
**Detail**: The schema has no `contacts` table. Emergency contacts are stored in `localStorage` and the JSON file backend. When migrating to Supabase, contacts must be added:
```sql
CREATE TABLE IF NOT EXISTS public.contacts (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    phone VARCHAR(50) NOT NULL,
    category VARCHAR(50) NOT NULL CHECK (category IN ('Police', 'Ambulance', 'Doctor', 'Family')),
    priority BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc', NOW())
);

ALTER TABLE public.contacts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own contacts"
ON public.contacts FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own contacts"
ON public.contacts FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own contacts"
ON public.contacts FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own contacts"
ON public.contacts FOR DELETE USING (auth.uid() = user_id);
```

### SUPABASE-MEDIUM-003 — Missing UPDATE Policy on notifications
**Risk**: MEDIUM  
**Detail**: Users can SELECT notifications but cannot mark them as `is_read = true`.  
**Fix**:
```sql
CREATE POLICY "Users can update their own notifications"
ON public.notifications FOR UPDATE USING (auth.uid() = user_id);
```

### SUPABASE-LOW-001 — users Table Missing INSERT Policy
**Risk**: LOW  
**Detail**: Users can update their own profile but cannot insert it. New user creation via Supabase Auth trigger needs explicit handling.  
**Fix**: Create a PostgreSQL trigger that auto-creates the user row on `auth.users` insertion:
```sql
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
BEGIN
  INSERT INTO public.users (id, name, email)
  VALUES (new.id, new.raw_user_meta_data->>'name', new.email);
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
```

---

## Supabase Auth Flow (Target)

```
Current (broken):
  Frontend → /api/auth/google (fake email) → Backend creates user → JWT

Target with Supabase Auth:
  Frontend → Supabase Auth (Google/Email/Phone) → Supabase JWT → Frontend
  Frontend → Backend API (Supabase JWT in Authorization header) → Backend verifies with Supabase admin client
```

Benefits:
- Real Google OAuth
- Real phone OTP via Supabase (Twilio integration built-in)
- Real email magic link / OTP
- No custom JWT implementation
- No secret management for JWT on backend (Supabase handles it)

---

## API Access Pattern (Target)

### Frontend (Anon Key)
```js
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,      // Public — safe in frontend
  import.meta.env.VITE_SUPABASE_ANON_KEY  // Public — safe in frontend (RLS enforces access)
);
```

The anon key combined with RLS is the correct security model. The anon key alone cannot bypass RLS.

### Backend (Service Role Key)
```js
import { createClient } from '@supabase/supabase-js';

const supabaseAdmin = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY   // SERVER SIDE ONLY — bypasses RLS
);
```

The service role key must **never** appear in frontend code or `VITE_*` variables.

---

## Storage Policies (Future: Avatar/Voice Upload)

If implementing user avatar uploads or voice recording storage:
```sql
-- Allow authenticated users to manage their own files
CREATE POLICY "Users can upload their own avatars"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::text);
```

---

## Summary Findings

| Severity | Count | Issues |
|----------|-------|--------|
| CRITICAL | 1 | Service role key exposure risk (pre-integration) |
| HIGH | 2 | Missing RLS on emergency_logs, gestures has no explicit policy |
| MEDIUM | 3 | Missing DELETE policies, missing contacts table, missing notification UPDATE |
| LOW | 1 | Missing user INSERT trigger |
