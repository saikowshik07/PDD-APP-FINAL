# Sign Vision AI on Android and Supabase

Open the **mobile** directory in Android Studio. Use JDK 17 and install Android SDK Platform 35. The public Supabase URL is already configured for the project. For a different project, add SUPABASE_URL to mobile/local.properties. Keep all secrets in Supabase.

## Supabase deployment (already live)

For the configured project, skip to step 4. Steps 1–3 describe future deployments.

Use the existing Sign Vision database used by the working Express app. The function uses the same users, contacts, translations, progress_logs, and emergency_logs tables and verifies existing bcrypt password hashes. Accounts previously stored only in the laptop's JSON file need a separate data migration.

1. Optional session key override. By default, the function derives an app-specific signing key from the Supabase runtime credential. Rotating that credential resets sessions. In **Supabase Dashboard → Edge Functions → Secrets**, add **SIGNVISION_SESSION_SECRET**. Generate a random value of at least 32 characters with a password manager. Keep this value stable across deployments. The function uses the service-role key provided by the hosted Supabase runtime.
2. On a computer with Node.js 20 or newer, open a terminal at the extracted repository root and run the following commands. This deploys the function once. The terminal can close afterwards.

   ```sh
   npx supabase login
   npx supabase functions deploy signvision --project-ref opnofribctbxxkthaxwt --use-api
   ```

   The included supabase/config.toml configures the function to validate the app's existing signed session tokens itself. Login, signup, and the health check are public. Data routes check a signed session and scope requests to the authenticated account.

3. Open https://opnofribctbxxkthaxwt.supabase.co/functions/v1/signvision/api/health and check that registration_ready is true.
4. In Android Studio, select **Run** with your Android phone connected, or generate a debug APK using the Build menu. From a Windows terminal inside mobile, the equivalent command is `gradlew.bat :app:assembleDebug`. Find the APK in app/build/outputs/apk/debug. Use the signed APK wizard and your existing app signing key for distribution.

## Phone test

Disconnect USB, switch off the laptop, and use mobile data. Log in with an existing account, add and retrieve a contact, then test live recognition for ASL and ISL. Frames are processed on the device by MediaPipe and the converted trained classifiers. Network access is needed for account and database operations. Use SOS test mode when checking SOS.
