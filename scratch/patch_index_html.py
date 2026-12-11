import re

path = r"c:\Users\USER\Desktop\PDD\index.html"
with open(path, 'r', encoding='utf-8') as f:
    content = f.read()

# 1. Add Firebase scripts
firebase_scripts = """<script src="https://www.gstatic.com/firebasejs/9.23.0/firebase-app-compat.js"></script>
<script src="https://www.gstatic.com/firebasejs/9.23.0/firebase-auth-compat.js"></script>
<script src="js/script.js"></script>"""

if '<script src="https://www.gstatic.com/firebasejs/9.23.0/firebase-app-compat.js"></script>' not in content:
    content = content.replace('<script src="js/script.js"></script>', firebase_scripts)

# 2. Re-enable Logout button display
content = re.sub(
    r'onclick="appRouter\.logout\(\)" title="Logout" style="color: var\(--text-muted\); display: none;"',
    'onclick="appRouter.logout()" title="Logout" style="color: var(--text-muted); display: inline-flex;"',
    content
)

# 3. Locate the auth-view block and replace it
# Regex to match from <div id="auth-view" ...> to the dashboard view start comment
pattern = re.compile(r'<\!--\s*Auth\s*&\s*PWA\s*Views\s*-->\s*<div\s+id="auth-view".*?</div>\s*(?=<\!--\s*===+\s*DASHBOARD\s+VIEW)', re.DOTALL | re.IGNORECASE)

upgraded_auth_view = """<!-- Auth & PWA Views -->
    <div id="auth-view" class="view-section">
        <div class="auth-container">
            <div class="floating-orbs">
                <div class="orb orb-1" style="width:200px; height:200px; left:30%;"></div>
            </div>
            <div class="glass-card auth-card" style="max-width: 420px; width: 100%;">
                <div class="logo-container" style="justify-content: center; margin-bottom: 25px;">
                    <div class="logo-icon"><i class="fa-solid fa-eye-low-vision" style="color: #fff;"></i></div>
                    <span>SignVision <span class="gradient-text">AI</span></span>
                </div>
                
                <!-- Login form -->
                <div id="login-form-panel">
                    <h2 class="auth-title">Welcome Back</h2>
                    <p class="auth-subtitle">Log in to enter the AI translation dashboard</p>
                    
                    <div class="form-group">
                        <label for="login-email">Email Address</label>
                        <input type="email" id="login-email" class="form-input" placeholder="name@email.com">
                    </div>
                    <div class="form-group">
                        <label for="login-password">Password</label>
                        <input type="password" id="login-password" class="form-input" placeholder="Enter password">
                    </div>
                    
                    <button id="btn-login-submit" class="btn-primary" style="width: 100%; justify-content: center; margin-top: 10px;">Login</button>
                    
                    <div class="auth-divider">OR</div>
                    <button class="google-btn" id="btn-google-login" style="width:100%;"><i class="fa-brands fa-google"></i> Continue with Google</button>
                    
                    <div style="display: flex; gap: 10px; margin-top: 12px;">
                        <button class="btn-secondary" id="btn-show-phone-login" style="flex: 1; font-size: 11px; padding: 8px;"><i class="fa-solid fa-phone"></i> Mobile OTP</button>
                        <button class="btn-secondary" id="btn-show-email-login" style="flex: 1; font-size: 11px; padding: 8px;"><i class="fa-solid fa-envelope"></i> Email OTP</button>
                    </div>
                    
                    <p class="auth-footer">Don't have an account? <a href="#" id="link-to-register">Sign Up</a></p>
                </div>

                <!-- Phone OTP Panel -->
                <div id="phone-otp-panel" style="display: none;">
                    <h2 class="auth-title">Mobile Login</h2>
                    <p class="auth-subtitle">Enter your mobile number to receive a 4-digit OTP</p>
                    
                    <div class="form-group">
                        <label for="phone-number-input">Mobile Number</label>
                        <input type="tel" id="phone-number-input" class="form-input" placeholder="+91 9876543210">
                    </div>
                    
                    <div id="recaptcha-container" style="margin: 10px 0;"></div>
                    
                    <button id="btn-send-phone-otp" class="btn-primary" style="width: 100%; justify-content: center;">Send OTP</button>
                    
                    <!-- OTP Digit Row -->
                    <div id="phone-otp-digits-container" style="display: none; margin-top: 15px;">
                        <label>Enter 4-Digit Verification Code</label>
                        <div style="display: flex; gap: 10px; justify-content: center; margin: 10px 0;">
                            <input type="text" maxlength="1" class="form-input phone-otp-digit" style="width: 50px; text-align: center; font-size: 20px; background:#0a0a14;">
                            <input type="text" maxlength="1" class="form-input phone-otp-digit" style="width: 50px; text-align: center; font-size: 20px; background:#0a0a14;">
                            <input type="text" maxlength="1" class="form-input phone-otp-digit" style="width: 50px; text-align: center; font-size: 20px; background:#0a0a14;">
                            <input type="text" maxlength="1" class="form-input phone-otp-digit" style="width: 50px; text-align: center; font-size: 20px; background:#0a0a14;">
                        </div>
                        <button id="btn-verify-phone-otp" class="btn-primary" style="width: 100%; justify-content: center;">Verify & Login</button>
                    </div>
                    
                    <p class="auth-footer"><a href="#" id="btn-back-phone-login">Back to Sign In</a></p>
                </div>

                <!-- Email OTP Panel -->
                <div id="email-otp-panel" style="display: none;">
                    <h2 class="auth-title">Email OTP Login</h2>
                    <p class="auth-subtitle">Verify your email with a secure 4-digit code</p>
                    
                    <div class="form-group">
                        <label for="email-otp-input">Email Address</label>
                        <input type="email" id="email-otp-input" class="form-input" placeholder="name@email.com">
                    </div>
                    
                    <button id="btn-send-email-otp" class="btn-primary" style="width: 100%; justify-content: center;">Request Code</button>
                    
                    <!-- OTP Digit Row -->
                    <div id="email-otp-digits-container" style="display: none; margin-top: 15px;">
                        <label>Enter 4-Digit OTP Code</label>
                        <div style="display: flex; gap: 10px; justify-content: center; margin: 10px 0;">
                            <input type="text" maxlength="1" class="form-input email-otp-digit" style="width: 50px; text-align: center; font-size: 20px; background:#0a0a14;">
                            <input type="text" maxlength="1" class="form-input email-otp-digit" style="width: 50px; text-align: center; font-size: 20px; background:#0a0a14;">
                            <input type="text" maxlength="1" class="form-input email-otp-digit" style="width: 50px; text-align: center; font-size: 20px; background:#0a0a14;">
                            <input type="text" maxlength="1" class="form-input email-otp-digit" style="width: 50px; text-align: center; font-size: 20px; background:#0a0a14;">
                        </div>
                        <button id="btn-verify-email-otp" class="btn-primary" style="width: 100%; justify-content: center;">Verify & Sign In</button>
                    </div>
                    
                    <p class="auth-footer"><a href="#" id="btn-back-email-login">Back to Sign In</a></p>
                </div>

                <!-- Registration Form -->
                <div id="register-form-panel" style="display: none;">
                    <h2 class="auth-title">Create Account</h2>
                    <p class="auth-subtitle">Join the SignVision accessibility ecosystem</p>
                    
                    <div class="form-group">
                        <label for="reg-name">Full Name</label>
                        <input type="text" id="reg-name" class="form-input" placeholder="e.g. Ramesh Babu">
                    </div>
                    <div class="form-group">
                        <label for="reg-email">Email Address</label>
                        <input type="email" id="reg-email" class="form-input" placeholder="name@email.com">
                    </div>
                    <div class="form-group">
                        <label for="reg-usertype">User Category</label>
                        <select id="reg-usertype" class="form-input" style="background:#0a0a14;">
                            <option value="public_user">Public / Hearing User</option>
                            <option value="deaf_user">Deaf / Hard of Hearing User</option>
                            <option value="student">Student / Language Learner</option>
                            <option value="teacher">Teacher / Special Educator</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="reg-password">Password (Complexity Required)</label>
                        <input type="password" id="reg-password" class="form-input" placeholder="Min 8 chars, 1 Upper, 1 Lower, 1 Num">
                    </div>
                    
                    <button id="btn-register-submit" class="btn-primary" style="width: 100%; justify-content: center; margin-top: 10px;">Create Profile</button>
                    
                    <p class="auth-footer">Already registered? <a href="#" id="link-to-login">Sign In</a></p>
                </div>
            </div>
        </div>
    </div>
    
    """

if pattern.search(content):
    content = pattern.sub(upgraded_auth_view, content)
    print("Found and replaced auth-view block with regex.")
else:
    # Alternative less strict regex match
    pattern2 = re.compile(r'<div\s+id="auth-view".*?</div>\s*(?=\s*<\!--\s*===+\s*DASHBOARD)', re.DOTALL | re.IGNORECASE)
    if pattern2.search(content):
        content = pattern2.sub(upgraded_auth_view, content)
        print("Found and replaced auth-view block with pattern2.")
    else:
        # Fallback simple search
        print("Could not match auth-view block with regex, attempting raw string index replace...")
        idx1 = content.find('<div id="auth-view"')
        idx2 = content.find('<!-- ==========================================\n         DASHBOARD VIEW')
        if idx1 != -1 and idx2 != -1:
            content = content[:idx1] + upgraded_auth_view + content[idx2:]
            print("Successfully patched index.html raw slices.")
        else:
            print("Failed index.html raw slice mapping.")

# Make dashboard-view not active on load (only active on session authentication)
content = content.replace('<div id="dashboard-view" class="view-section active">', '<div id="dashboard-view" class="view-section">')

with open(path, 'w', encoding='utf-8') as f:
    f.write(content)
print("SUCCESS: index.html updated successfully.")
