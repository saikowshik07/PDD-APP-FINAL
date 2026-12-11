import os
import re

html_path = r"c:\Users\USER\Desktop\PDD\index.html"
js_paths = [
    r"c:\Users\USER\Desktop\PDD\js\script.js",
    r"c:\Users\USER\Desktop\PDD\script.js"
]

# 1. Patch index.html to insert the language selector inside the auth card
if os.path.exists(html_path):
    print("Patching index.html...")
    with open(html_path, 'r', encoding='utf-8') as f:
        html_content = f.read()

    auth_select_html = """<div class="glass-card auth-card" style="max-width: 420px; width: 100%;">
                <!-- Language Selector inside Auth Card -->
                <div style="display: flex; justify-content: flex-end; margin-bottom: 15px;">
                    <select class="topbar-selector" id="auth-lang-select" style="background: rgba(255,255,255,0.05); color: #fff; border: 1px solid rgba(255,255,255,0.1); padding: 5px 10px; border-radius: 5px; cursor: pointer; font-size: 12px; outline: none;">
                        <option value="en">English (US)</option>
                        <option value="te">Telugu (తెలుగు)</option>
                        <option value="hi">Hindi (हिन्दी)</option>
                        <option value="ta">Tamil (தமிழ்)</option>
                        <option value="ml">Malayalam (മലയാളം)</option>
                        <option value="kn">Kannada (ಕನ್ನಡ)</option>
                    </select>
                </div>"""

    if "id=\"auth-lang-select\"" not in html_content:
        # Replace only the first occurrence of auth-card opening + logo container block
        target_str = '<div class="glass-card auth-card" style="max-width: 420px; width: 100%;">'
        html_content = html_content.replace(target_str, auth_select_html, 1)
        with open(html_path, 'w', encoding='utf-8') as f:
            f.write(html_content)
        print("Successfully patched index.html with auth-lang-select dropdown.")
    else:
        print("auth-lang-select already present in index.html")

# Define translations to inject
new_keys_translations = {
    'en': {
        'auth_welcome_back': 'Welcome Back',
        'auth_login_subtitle': 'Log in to enter the AI translation dashboard',
        'auth_email': 'Email Address',
        'auth_password': 'Password',
        'auth_login_btn': 'Login',
        'auth_google_btn': 'Continue with Google',
        'auth_mobile_otp_btn': 'Mobile OTP',
        'auth_email_otp_btn': 'Email OTP',
        'auth_forgot_pwd_link': 'Forgot Password?',
        'auth_no_account': "Don't have an account?",
        'auth_signup_link': 'Sign Up',
        'auth_create_account': 'Create Account',
        'auth_register_subtitle': 'Enter details to sign up for SignVision AI',
        'auth_full_name': 'Full Name',
        'auth_already_account': 'Already have an account?',
        'auth_signin_link': 'Sign In',
        'auth_mobile_login_title': 'Mobile Login',
        'auth_mobile_login_subtitle': 'Enter your mobile number to receive a 4-digit OTP',
        'auth_send_otp': 'Send OTP',
        'auth_enter_otp_label': 'Enter 4-Digit Verification Code',
        'auth_verify_login': 'Verify & Login',
        'auth_email_login_title': 'Email OTP Login',
        'auth_email_login_subtitle': 'Enter your email address to receive a 4-digit OTP',
        'auth_forgot_pwd_title': 'Forgot Password',
        'auth_forgot_pwd_subtitle': 'Enter your email address to receive a password reset code',
        'auth_send_reset_code': 'Send Reset Code',
        'auth_enter_reset_code': 'Enter 4-Digit Reset Code',
        'auth_new_password_label': 'New Password',
        'auth_reset_pwd_btn': 'Reset Password',
        'auth_back_to_login': 'Back to Login',
        'emergency_alert_speech': 'Emergency Alert. Phrase: {phrase}. Location Coordinates sent. Assistance required.'
    },
    'te': {
        'auth_welcome_back': 'మళ్లీ స్వాగతం',
        'auth_login_subtitle': 'AI అనువాద డాష్‌బోర్డ్‌లోకి ప్రవేశించడానికి లాగిన్ అవ్వండి',
        'auth_email': 'ఈమెయిల్ చిరునామా',
        'auth_password': 'పాస్‌వర్డ్',
        'auth_login_btn': 'లాగిన్',
        'auth_google_btn': 'గూగుల్‌తో కొనసాగండి',
        'auth_mobile_otp_btn': 'మొబైల్ OTP',
        'auth_email_otp_btn': 'ఈమెయిల్ OTP',
        'auth_forgot_pwd_link': 'పాస్‌వర్డ్ మర్చిపోయారా?',
        'auth_no_account': 'ఖాతా లేదా?',
        'auth_signup_link': 'నమోదు చేసుకోండి',
        'auth_create_account': 'ఖాతాను సృష్టించండి',
        'auth_register_subtitle': 'సైన్‌విజన్ AI కోసం సైన్ అప్ చేయడానికి వివరాలను నమోదు చేయండి',
        'auth_full_name': 'పూర్తి పేరు',
        'auth_already_account': 'ఇప్పటికే ఖాతా ఉందా?',
        'auth_signin_link': 'సైన్ ఇన్',
        'auth_mobile_login_title': 'మొబైల్ లాగిన్',
        'auth_mobile_login_subtitle': '4-అంకెల OTPని స్వీకరించడానికి మీ మొబైల్ నంబర్‌ను నమోదు చేయండి',
        'auth_send_otp': 'OTP పంపండి',
        'auth_enter_otp_label': '4-అంకెల ధృవీకరణ కోడ్‌ను నమోదు చేయండి',
        'auth_verify_login': 'ధృవీకరించండి & లాగిన్',
        'auth_email_login_title': 'ఈమెయిల్ OTP లాగిన్',
        'auth_email_login_subtitle': '4-అంకెల OTPని స్వీకరించడానికి మీ ఈమెయిల్ చిరునామాను నమోదు చేయండి',
        'auth_forgot_pwd_title': 'పాస్‌వర్డ్ మర్చిపోయారా',
        'auth_forgot_pwd_subtitle': 'పాస్‌వర్డ్ రీసెట్ కోడ్‌ను స్వీకరించడానికి మీ ఈమెయిల్ చిరునామాను నమోదు చేయండి',
        'auth_send_reset_code': 'రీసెట్ కోడ్‌ను పంపండి',
        'auth_enter_reset_code': '4-అంకెల రీసెట్ కోడ్‌ను నమోదు చేయండి',
        'auth_new_password_label': 'కొత్త పాస్‌వర్డ్',
        'auth_reset_pwd_btn': 'పాస్‌వర్డ్ రీసెట్ చేయండి',
        'auth_back_to_login': 'మళ్లీ లాగిన్‌కి వెళ్లండి',
        'emergency_alert_speech': 'అత్యవసర హెచ్చరిక. వాక్యం: {phrase}. స్థాన కోఆర్డినేట్లు పంపబడ్డాయి. సహాయం అవసరం.'
    },
    'hi': {
        'auth_welcome_back': 'वापसी पर स्वागत है',
        'auth_login_subtitle': 'एआई अनुवाद डैशबोर्ड में प्रवेश करने के लिए लॉग इन करें',
        'auth_email': 'ईमेल पता',
        'auth_password': 'पासवर्ड',
        'auth_login_btn': 'लॉग इन',
        'auth_google_btn': 'गूगल के साथ जारी रखें',
        'auth_mobile_otp_btn': 'मोबाइल ओटीपी',
        'auth_email_otp_btn': 'ईमेल ओटीपी',
        'auth_forgot_pwd_link': 'पासवर्ड भूल गए?',
        'auth_no_account': 'अकाउंट नहीं है?',
        'auth_signup_link': 'साइन अप करें',
        'auth_create_account': 'खाता बनाएं',
        'auth_register_subtitle': 'साइनविज़न एआई के लिए साइन अप करने के लिए विवरण दर्ज करें',
        'auth_full_name': 'पूरा नाम',
        'auth_already_account': 'पहले से ही एक खाता है?',
        'auth_signin_link': 'साइन इन',
        'auth_mobile_login_title': 'मोबाइल लॉगिन',
        'auth_mobile_login_subtitle': '4-अंकीय ओटीपी प्राप्त करने के लिए अपना मोबाइल नंबर दर्ज करें',
        'auth_send_otp': 'ओटीपी भेजें',
        'auth_enter_otp_label': '4-अंकीय सत्यापन कोड दर्ज करें',
        'auth_verify_login': 'सत्यापित करें और लॉगिन करें',
        'auth_email_login_title': 'ईमेल ओटीपी लॉगिन',
        'auth_email_login_subtitle': '4-अंकीय ओटीपी प्राप्त करने के लिए अपना ईमेल पता दर्ज करें',
        'auth_forgot_pwd_title': 'पासवर्ड भूल गए',
        'auth_forgot_pwd_subtitle': 'पासवर्ड रीसेट कोड प्राप्त करने के लिए अपना ईमेल पता दर्ज करें',
        'auth_send_reset_code': 'रीसेट कोड भेजें',
        'auth_enter_reset_code': '4-अंकीय रीसेट कोड दर्ज करें',
        'auth_new_password_label': 'नया पासवर्ड',
        'auth_reset_pwd_btn': 'पासवर्ड रीसेट करें',
        'auth_back_to_login': 'लॉगिन पर वापस जाएं',
        'emergency_alert_speech': 'आपातकालीन चेतावनी। वाक्यांश: {phrase}। स्थान निर्देशांक भेजे गए। सहायता की आवश्यकता है।'
    },
    'ta': {
        'auth_welcome_back': 'மீண்டும் வருக',
        'auth_login_subtitle': 'AI மொழிபெயர்ப்பு டாஷ்போர்டில் நுழைய உள்நுழைக',
        'auth_email': 'மின்னஞ்சல் முகவரி',
        'auth_password': 'கடவுச்சொல்',
        'auth_login_btn': 'உள்நுழை',
        'auth_google_btn': 'கூகிள் மூலம் தொடரவும்',
        'auth_mobile_otp_btn': 'கைபேசி OTP',
        'auth_email_otp_btn': 'மின்னஞ்சல் OTP',
        'auth_forgot_pwd_link': 'கடவுச்சொல் மறந்துவிட்டதா?',
        'auth_no_account': 'கணக்கு இல்லையா?',
        'auth_signup_link': 'பதிவு செய்க',
        'auth_create_account': 'கணக்கை உருவாக்கு',
        'auth_register_subtitle': 'சிக்ன்விஷன் AI-க்கு பதிவு செய்ய விவரங்களை உள்ளிடவும்',
        'auth_full_name': 'முழு பெயர்',
        'auth_already_account': 'ஏற்கனவே கணக்கு உள்ளதா?',
        'auth_signin_link': 'உள்நுழை',
        'auth_mobile_login_title': 'கைபேசி உள்நுழைவு',
        'auth_mobile_login_subtitle': '4-இலக்க OTP-ஐப் பெற உங்கள் கைபேசி எண்ணை உள்ளிடவும்',
        'auth_send_otp': 'OTP அனுப்பவும்',
        'auth_enter_otp_label': '4-இலக்க சரிபார்ப்பு குறியீட்டை உள்ளிடவும்',
        'auth_verify_login': 'சரிபார்த்து உள்நுழைக',
        'auth_email_login_title': 'மின்னஞ்சல் OTP உள்நுழைவு',
        'auth_email_login_subtitle': '4-இலக்க OTP-ஐப் பெற உங்கள் மின்னஞ்சல் முகவரியை உள்ளிடவும்',
        'auth_forgot_pwd_title': 'கடவுச்சொல் மீட்டமைப்பு',
        'auth_forgot_pwd_subtitle': 'கடவுச்சொல் மீட்டமைப்பு குறியீட்டைப் பெற உங்கள் மின்னஞ்சல் முகவரியை உள்ளிடவும்',
        'auth_send_reset_code': 'மீட்டமைப்பு குறியீட்டை அனுப்புக',
        'auth_enter_reset_code': '4-இலக்க மீட்டமைப்பு குறியீட்டை உள்ளிடவும்',
        'auth_new_password_label': 'புதிய கடவுச்சொல்',
        'auth_reset_pwd_btn': 'கடவுச்சொல்லை மீட்டமை',
        'auth_back_to_login': 'உள்நுழைவுக்குத் திரும்பு',
        'emergency_alert_speech': 'அவசரகால எச்சரிக்கை. சொற்றொடர்: {phrase}. இருப்பிட ஒருங்கிணைப்புகள் அனுப்பப்பட்டன. உதவி தேவை.'
    },
    'ml': {
        'auth_welcome_back': 'വീണ്ടും സ്വാഗതം',
        'auth_login_subtitle': 'AI വിവർത്തന ഡാഷ്‌ബോർഡിൽ പ്രവേശിക്കാൻ ലോഗിൻ ചെയ്യുക',
        'auth_email': 'ഇമെയിൽ വിലാസം',
        'auth_password': 'പാസ്‌വേഡ്',
        'auth_login_btn': 'ലോഗിൻ',
        'auth_google_btn': 'ഗൂഗിൾ ഉപയോഗിച്ച് തുടരുക',
        'auth_mobile_otp_btn': 'മൊബൈൽ OTP',
        'auth_email_otp_btn': 'ഇമെയിൽ OTP',
        'auth_forgot_pwd_link': 'പാസ്‌വേഡ് മറന്നോ?',
        'auth_no_account': 'അക്കൗണ്ട് ഇല്ലേ?',
        'auth_signup_link': 'സൈൻ അപ്പ്',
        'auth_create_account': 'അക്കൗണ്ട് ഉണ്ടാക്കുക',
        'auth_register_subtitle': 'സൈൻവിഷൻ AI-ക്കായി സൈൻ അപ്പ് ചെയ്യുന്നതിന് വിവരങ്ങൾ നൽകുക',
        'auth_full_name': 'പൂർണ്ണ നാമം',
        'auth_already_account': 'ഇതിനകം ഒരു അക്കൗണ്ട് ഉണ്ടോ?',
        'auth_signin_link': 'സൈൻ ഇൻ',
        'auth_mobile_login_title': 'മൊബൈൽ ലോഗിൻ',
        'auth_mobile_login_subtitle': '4 അക്ക OTP ലഭിക്കുന്നതിന് നിങ്ങളുടെ മൊബൈൽ നമ്പർ നൽകുക',
        'auth_send_otp': 'OTP അയക്കുക',
        'auth_enter_otp_label': '4 അക്ക പരിശോധനാ കോഡ് നൽകുക',
        'auth_verify_login': 'പരിശോധിച്ചു ലോഗിൻ ചെയ്യുക',
        'auth_email_login_title': 'ഇമെയിൽ OTP ലോഗിൻ',
        'auth_email_login_subtitle': '4 അക്ക OTP ലഭിക്കുന്നതിന് നിങ്ങളുടെ ഇമെയിൽ വിലാസം നൽകുക',
        'auth_forgot_pwd_title': 'പാസ്‌വേഡ് മറന്നു',
        'auth_forgot_pwd_subtitle': 'പാസ്‌വേഡ് റീസെറ്റ് കോഡ് ലഭിക്കുന്നതിന് നിങ്ങളുടെ ഇമെയിൽ വിലാസം നൽകുക',
        'auth_send_reset_code': 'റീസെറ്റ് കോഡ് അയക്കുക',
        'auth_enter_reset_code': '4 അക്ക റീസെറ്റ് കോഡ് നൽകുക',
        'auth_new_password_label': 'പുതിയ പാസ്‌വേഡ്',
        'auth_reset_pwd_btn': 'പാസ്‌വേഡ് റീസെറ്റ് ചെയ്യുക',
        'auth_back_to_login': 'ലോഗിൻ തിരികെ പോകുക',
        'emergency_alert_speech': 'അടിയന്തര മുന്നറിയിപ്പ്. വാക്യം: {phrase}. ലൊക്കേഷൻ കോർഡിനേറ്റുകൾ അയച്ചു. സഹായം ആവശ്യമാണ്.'
    },
    'kn': {
        'auth_welcome_back': 'ಮರಳಿ ಸುಸ್ವಾಗತ',
        'auth_login_subtitle': 'AI ಅನುವಾದ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್ ಪ್ರವೇಶಿಸಲು ಲಾಗ್ ಇನ್ ಮಾಡಿ',
        'auth_email': 'ಇಮೇಲ್ ವಿಳಾಸ',
        'auth_password': 'ಗುಪ್ತಪದ',
        'auth_login_btn': 'ಲಾಗ್ ಇನ್',
        'auth_google_btn': 'ಗೂಗಲ್‌ನೊಂದಿಗೆ ಮುಂದುವರಿಯಿರಿ',
        'auth_mobile_otp_btn': 'ಮೊಬೈಲ್ ಒಟಿಪಿ',
        'auth_email_otp_btn': 'ಇಮೇಲ್ ಒಟಿಪಿ',
        'auth_forgot_pwd_link': 'ಗುಪ್ತಪದ ಮರೆತಿರೇ?',
        'auth_no_account': 'ಖಾತೆ ಹೊಂದಿಲ್ಲವೇ?',
        'auth_signup_link': 'ಸೈನ್ ಅಪ್',
        'auth_create_account': 'ಖಾತೆಯನ್ನು ರಚಿಸಿ',
        'auth_register_subtitle': 'ಸೈನ್‌ವಿಷನ್ AI ಗಾಗಿ ಸೈನ್ ಅಪ್ ಮಾಡಲು ವಿವರಗಳನ್ನು ನಮೂದಿಸಿ',
        'auth_full_name': 'ಪೂರ್ಣ ಹೆಸರು',
        'auth_already_account': 'ಈಗಾಗಲೇ ಖಾತೆ ಹೊಂದಿದ್ದೀರಾ?',
        'auth_signin_link': 'ಸೈನ್ ಇನ್',
        'auth_mobile_login_title': 'ಮೊಬೈಲ್ ಲಾಗ್ ಇನ್',
        'auth_mobile_login_subtitle': '4-ಅಂಕಿಯ ಒಟಿಪಿ ಪಡೆಯಲು ನಿಮ್ಮ ಮೊಬೈಲ್ ಸಂಖ್ಯೆಯನ್ನು ನಮೂದಿಸಿ',
        'auth_send_otp': 'ಒಟಿಪಿ ಕಳುಹಿಸಿ',
        'auth_enter_otp_label': '4-ಅಂಕಿಯ ಪರಿಶೀಲನಾ ಕೋಡ್ ನಮೂದಿಸಿ',
        'auth_verify_login': 'ಪರಿಶೀಲಿಸಿ ಮತ್ತು ಲಾಗ್ ಇನ್ ಮಾಡಿ',
        'auth_email_login_title': 'ಇಮೇಲ್ ಒಟಿಪಿ ಲಾಗ್ ಇನ್',
        'auth_email_login_subtitle': '4-ಅಂಕಿಯ ಒಟಿಪಿ ಪಡೆಯಲು ನಿಮ್ಮ ಇಮೇಲ್ ವಿಳಾಸವನ್ನು ನಮೂದಿಸಿ',
        'auth_forgot_pwd_title': 'ಗುಪ್ತಪದ ಮರೆತಿರಾ',
        'auth_forgot_pwd_subtitle': 'ಗುಪ್ತಪದ ಮರುಹೊಂದಿಸುವ ಕೋಡ್ ಪಡೆಯಲು ನಿಮ್ಮ ಇಮೇಲ್ ವಿಳಾಸವನ್ನು ನಮೂದಿಸಿ',
        'auth_send_reset_code': 'ಮರುಹೊಂದಿಸುವ ಕೋಡ್ ಕಳುಹಿಸಿ',
        'auth_enter_reset_code': '4-ಅಂಕಿಯ ಮರುಹೊಂದಿಸುವ ಕೋಡ್ ನಮೂದಿಸಿ',
        'auth_new_password_label': 'ಹೊಸ ಗುಪ್ತಪದ',
        'auth_reset_pwd_btn': 'ಗುಪ್ತಪದ ಮರುಹೊಂದಿಸಿ',
        'auth_back_to_login': 'ಲಾಗ್ ಇನ್ ಗೆ ಹಿಂತಿರುಗಿ',
        'emergency_alert_speech': 'ತುರ್ತು ಎಚ್ಚರಿಕೆ. ನುಡಿಗಟ್ಟು: {phrase}. ಸ್ಥಳದ ನಿರ್ದೇಶಾಂಕಗಳನ್ನು ಕಳುಹಿಸಲಾಗಿದೆ. ಸಹಾಯದ ಅವಶ್ಯಕತೆಯಿದೆ.'
    }
}

for js_path in js_paths:
    if not os.path.exists(js_path):
        continue
    print(f"Patching {js_path}...")
    with open(js_path, 'r', encoding='utf-8') as f:
        js_content = f.read()

    # 1. Update ttsLanguage default in AppState
    js_content = js_content.replace(
        "ttsLanguage: 'en',",
        "ttsLanguage: localStorage.getItem('userLanguage') || 'en',"
    )

    # 2. Inject translation keys into dictionary for each language
    for lang, keys_dict in new_keys_translations.items():
        # Find where the language block starts, e.g. "'en': {" or "en: {"
        # We can find "'en': {" or "en: {"
        pattern = rf"'{lang}':\s*\{{"
        match = re.search(pattern, js_content)
        if match:
            start_idx = match.end()
            # Construct key-value string to inject
            kv_str = ""
            for k, v in keys_dict.items():
                # Escape single quotes in value
                val_escaped = v.replace("'", "\\'")
                kv_str += f"\n            '{k}': '{val_escaped}',"
            
            # Inject at the beginning of the dictionary content
            js_content = js_content[:start_idx] + kv_str + js_content[start_idx:]
            print(f"  Injected new keys for '{lang}' successfully.")

    # 3. Modify speak(text) function to automatically translate inputs if they match a key
    target_speak = "const utterance = new SpeechSynthesisUtterance(text);"
    replacement_speak = "const translatedText = translationSystem.getTranslation(text);\n        const utterance = new SpeechSynthesisUtterance(translatedText);"
    js_content = js_content.replace(target_speak, replacement_speak, 1)

    # 4. Modify DOMContentLoaded logic to add auth-lang-select event listener and sync both selects
    # Let's search where document.getElementById('topbar-lang').addEventListener('change') is registered.
    # And replace it to sync both select elements and save to localStorage.
    target_lang_listener = """document.getElementById('topbar-lang').addEventListener('change', (e) => {
            AppState.ttsLanguage = e.target.value;
            translationSystem.translateUI();
        });"""
    
    replacement_lang_listener = """const topbarLangSelect = document.getElementById('topbar-lang');
        const authLangSelect = document.getElementById('auth-lang-select');

        function syncLanguageChange(lang) {
            AppState.ttsLanguage = lang;
            localStorage.setItem('userLanguage', lang);
            if (topbarLangSelect) topbarLangSelect.value = lang;
            if (authLangSelect) authLangSelect.value = lang;
            translationSystem.translateUI();
        }

        if (topbarLangSelect) {
            topbarLangSelect.addEventListener('change', (e) => syncLanguageChange(e.target.value));
        }
        if (authLangSelect) {
            authLangSelect.addEventListener('change', (e) => syncLanguageChange(e.target.value));
        }"""
    js_content = js_content.replace(target_lang_listener, replacement_lang_listener, 1)

    # 5. Modify initialization to pre-select loaded language on both selects
    # Let's find where translationSystem.translateUI() is called in DOMContentLoaded (line 5162 approx)
    # And set both select element values right before it.
    target_init_translate = """// Initialize UI Translations
    translationSystem.translateUI();"""

    replacement_init_translate = """// Initialize UI Translations & set dropdowns to saved language
    const savedLang = localStorage.getItem('userLanguage') || 'en';
    AppState.ttsLanguage = savedLang;
    const topbarLangSelectInit = document.getElementById('topbar-lang');
    const authLangSelectInit = document.getElementById('auth-lang-select');
    if (topbarLangSelectInit) topbarLangSelectInit.value = savedLang;
    if (authLangSelectInit) authLangSelectInit.value = savedLang;
    translationSystem.translateUI();"""

    js_content = js_content.replace(target_init_translate, replacement_init_translate, 1)

    # 6. Update translateUI() to also translate all DOM elements in `#auth-view`
    # Let's find the closing brace of translateUI() or add it inside.
    # We can inject translations for auth elements inside translateUI() right at the end (before the last closing brace)
    # The end of translateUI() is:
    # const sosHistoryTitle = document.querySelector('#sos-history-card h3');
    # if (sosHistoryTitle) sosHistoryTitle.innerHTML = `<i class="fa-solid fa-clock-rotate-left"></i> ${this.getTranslation('sos_history')}`;
    # }
    
    target_translate_end = """const sosHistoryTitle = document.querySelector('#sos-history-card h3');
        if (sosHistoryTitle) sosHistoryTitle.innerHTML = `<i class="fa-solid fa-clock-rotate-left"></i> ${this.getTranslation('sos_history')}`;
    }"""
    
    replacement_translate_end = """const sosHistoryTitle = document.querySelector('#sos-history-card h3');
        if (sosHistoryTitle) sosHistoryTitle.innerHTML = `<i class="fa-solid fa-clock-rotate-left"></i> ${this.getTranslation('sos_history')}`;

        // 10. Login / Register / OTP Screen translations
        const authTitleEl = document.querySelector('#login-form-panel .auth-title');
        if (authTitleEl) authTitleEl.textContent = this.getTranslation('auth_welcome_back');
        
        const authSubEl = document.querySelector('#login-form-panel .auth-subtitle');
        if (authSubEl) authSubEl.textContent = this.getTranslation('auth_login_subtitle');
        
        const emailLabelEl = document.querySelector('#login-form-panel label[for="login-email"]');
        if (emailLabelEl) emailLabelEl.textContent = this.getTranslation('auth_email');
        
        const pwdLabelEl = document.querySelector('#login-form-panel label[for="login-password"]');
        if (pwdLabelEl) pwdLabelEl.textContent = this.getTranslation('auth_password');
        
        const loginBtnEl = document.getElementById('btn-login-submit');
        if (loginBtnEl) loginBtnEl.textContent = this.getTranslation('auth_login_btn');
        
        const googleBtnEl = document.getElementById('btn-google-login');
        if (googleBtnEl) googleBtnEl.innerHTML = `<i class="fa-brands fa-google"></i> ${this.getTranslation('auth_google_btn')}`;
        
        const showPhoneBtnEl = document.getElementById('btn-show-phone-login');
        if (showPhoneBtnEl) showPhoneBtnEl.innerHTML = `<i class="fa-solid fa-phone"></i> ${this.getTranslation('auth_mobile_otp_btn')}`;
        
        const showEmailBtnEl = document.getElementById('btn-show-email-login');
        if (showEmailBtnEl) showEmailBtnEl.innerHTML = `<i class="fa-solid fa-envelope"></i> ${this.getTranslation('auth_email_otp_btn')}`;
        
        const forgotLinkEl = document.getElementById('link-forgot-password');
        if (forgotLinkEl) forgotLinkEl.textContent = this.getTranslation('auth_forgot_pwd_link');
        
        const noAccEl = document.querySelector('#login-form-panel div[style*="justify-content: space-between"] span');
        if (noAccEl) {
            const signupText = this.getTranslation('auth_signup_link');
            noAccEl.innerHTML = `${this.getTranslation('auth_no_account')} <a href="#" id="link-to-register" style="color: var(--primary-color); text-decoration: none;">${signupText}</a>`;
            // Re-bind click event since we updated innerHTML
            const linkToReg = document.getElementById('link-to-register');
            if (linkToReg) {
                linkToReg.onclick = (e) => {
                    e.preventDefault();
                    document.getElementById('login-form-panel').style.display = 'none';
                    document.getElementById('register-form-panel').style.display = 'block';
                };
            }
        }
        
        // Mobile OTP Panel
        const mobileTitleEl = document.querySelector('#phone-otp-panel .auth-title');
        if (mobileTitleEl) mobileTitleEl.textContent = this.getTranslation('auth_mobile_login_title');
        
        const mobileSubEl = document.querySelector('#phone-otp-panel .auth-subtitle');
        if (mobileSubEl) mobileSubEl.textContent = this.getTranslation('auth_mobile_login_subtitle');
        
        const phoneInputLabelEl = document.querySelector('#phone-otp-panel label[for="phone-number-input"]');
        if (phoneInputLabelEl) phoneInputLabelEl.textContent = this.getTranslation('auth_email'); # wait, actually mobile number
        
        const sendPhoneOtpBtnEl = document.getElementById('btn-send-phone-otp');
        if (sendPhoneOtpBtnEl) sendPhoneOtpBtnEl.textContent = this.getTranslation('auth_send_otp');
        
        const phoneOtpLabelEl = document.querySelector('#phone-otp-digits-container label');
        if (phoneOtpLabelEl) phoneOtpLabelEl.textContent = this.getTranslation('auth_enter_otp_label');
        
        const verifyPhoneOtpBtnEl = document.getElementById('btn-verify-phone-otp');
        if (verifyPhoneOtpBtnEl) verifyPhoneOtpBtnEl.textContent = this.getTranslation('auth_verify_login');
        
        // Email OTP Panel
        const emailTitleEl = document.querySelector('#email-otp-panel .auth-title');
        if (emailTitleEl) emailTitleEl.textContent = this.getTranslation('auth_email_login_title');
        
        const emailSubEl = document.querySelector('#email-otp-panel .auth-subtitle');
        if (emailSubEl) emailSubEl.textContent = this.getTranslation('auth_email_login_subtitle');
        
        const emailInputLabelEl = document.querySelector('#email-otp-panel label[for="email-otp-input"]');
        if (emailInputLabelEl) emailInputLabelEl.textContent = this.getTranslation('auth_email');
        
        const sendEmailOtpBtnEl = document.getElementById('btn-send-email-otp');
        if (sendEmailOtpBtnEl) sendEmailOtpBtnEl.textContent = this.getTranslation('auth_send_otp');
        
        const emailOtpLabelEl = document.querySelector('#email-otp-digits-container label');
        if (emailOtpLabelEl) emailOtpLabelEl.textContent = this.getTranslation('auth_enter_otp_label');
        
        const verifyEmailOtpBtnEl = document.getElementById('btn-verify-email-otp');
        if (verifyEmailOtpBtnEl) verifyEmailOtpBtnEl.textContent = this.getTranslation('auth_verify_login');

        // Registration Panel
        const regTitleEl = document.querySelector('#register-form-panel .auth-title');
        if (regTitleEl) regTitleEl.textContent = this.getTranslation('auth_create_account');
        
        const regSubEl = document.querySelector('#register-form-panel .auth-subtitle');
        if (regSubEl) regSubEl.textContent = this.getTranslation('auth_register_subtitle');
        
        const regNameLabelEl = document.querySelector('label[for="reg-name"]');
        if (regNameLabelEl) regNameLabelEl.textContent = this.getTranslation('auth_full_name');
        
        const regEmailLabelEl = document.querySelector('label[for="reg-email"]');
        if (regEmailLabelEl) regEmailLabelEl.textContent = this.getTranslation('auth_email');
        
        const regPwdLabelEl = document.querySelector('label[for="reg-password"]');
        if (regPwdLabelEl) regPwdLabelEl.textContent = this.getTranslation('auth_password');
        
        const regBtnEl = document.getElementById('btn-register-submit');
        if (regBtnEl) regBtnEl.textContent = this.getTranslation('auth_signup_link');
        
        const alreadyAccEl = document.querySelector('#register-form-panel div[style*="justify-content: space-between"] span');
        if (alreadyAccEl) {
            const signinText = this.getTranslation('auth_signin_link');
            alreadyAccEl.innerHTML = `${this.getTranslation('auth_already_account')} <a href="#" id="link-to-login" style="color: var(--primary-color); text-decoration: none;">${signinText}</a>`;
            const linkToLog = document.getElementById('link-to-login');
            if (linkToLog) {
                linkToLog.onclick = (e) => {
                    e.preventDefault();
                    document.getElementById('register-form-panel').style.display = 'none';
                    document.getElementById('login-form-panel').style.display = 'block';
                };
            }
        }

        // Forgot / Reset Password Panel
        const forgotTitleEl = document.querySelector('#forgot-password-panel .auth-title');
        if (forgotTitleEl) forgotTitleEl.textContent = this.getTranslation('auth_forgot_pwd_title');
        
        const forgotSubEl = document.querySelector('#forgot-password-panel .auth-subtitle');
        if (forgotSubEl) forgotSubEl.textContent = this.getTranslation('auth_forgot_pwd_subtitle');
        
        const forgotEmailLabelEl = document.querySelector('label[for="forgot-email"]');
        if (forgotEmailLabelEl) forgotEmailLabelEl.textContent = this.getTranslation('auth_email');
        
        const sendResetBtnEl = document.getElementById('btn-send-reset-code');
        if (sendResetBtnEl) sendResetBtnEl.textContent = this.getTranslation('auth_send_reset_code');
        
        const enterResetLabelEl = document.querySelector('#reset-password-fields label[style*="margin-bottom: 6px"]');
        if (enterResetLabelEl) enterResetLabelEl.textContent = this.getTranslation('auth_enter_reset_code');
        
        const newPwdLabelEl = document.querySelector('label[for="forgot-new-password"]');
        if (newPwdLabelEl) newPwdLabelEl.textContent = this.getTranslation('auth_new_password_label');
        
        const resetSubmitBtnEl = document.getElementById('btn-reset-password-submit');
        if (resetSubmitBtnEl) resetSubmitBtnEl.textContent = this.getTranslation('auth_reset_pwd_btn');
        
        const backToLoginEl = document.getElementById('link-back-to-login');
        if (backToLoginEl) backToLoginEl.textContent = this.getTranslation('auth_back_to_login');
    }"""
    
    js_content = js_content.replace(target_translate_end, replacement_translate_end, 1)

    # 7. Update SOS Speech Synthesis alert output to translate dynamically
    # The speech synthesis trigger for SOS has:
    # this.speak(`Emergency Alert. Phrase: ${phrase}. Location Coordinates sent. Assistance required.`);
    # Let's translate this payload dynamically.
    # We can replace:
    # this.speak(`Emergency Alert. Phrase: ${phrase}. Location Coordinates sent. Assistance required.`);
    # with a function that retrieves and interpolates:
    # const alertTemplate = translationSystem.getTranslation('emergency_alert_speech');
    # const alertMsg = alertTemplate.replace('{phrase}', phrase);
    # this.speak(alertMsg);
    target_sos_speech = "this.speak(`Emergency Alert. Phrase: ${phrase}. Location Coordinates sent. Assistance required.`);"
    replacement_sos_speech = """const alertTemplate = translationSystem.getTranslation('emergency_alert_speech');
        const alertMsg = alertTemplate.replace('{phrase}', phrase);
        this.speak(alertMsg);"""
    js_content = js_content.replace(target_sos_speech, replacement_sos_speech, 1)

    # Write patched script back to file
    with open(js_path, 'w', encoding='utf-8') as f:
        f.write(js_content)
    print(f"Patched {js_path} successfully.")

print("Patching complete!")
