import shutil
import re

def patch_index_html():
    path = r'c:\Users\USER\Desktop\PDD\index.html'
    with open(path, 'r', encoding='utf-8') as f:
        content = f.read()

    # 1. Hide landing-view
    content = content.replace(
        '<div id="landing-view" class="view-section active">',
        '<div id="landing-view" class="view-section" style="display: none !important;">'
    )
    
    # 2. Hide auth-view
    content = content.replace(
        '<div id="auth-view" class="view-section">',
        '<div id="auth-view" class="view-section" style="display: none !important;">'
    )

    # 3. Make dashboard active
    content = content.replace(
        '<div id="dashboard-view" class="view-section">',
        '<div id="dashboard-view" class="view-section active">'
    )

    # 4. Hide sidebar logout button
    content = content.replace(
        'onclick="appRouter.logout()" title="Logout" style="color: var(--text-muted);"',
        'onclick="appRouter.logout()" title="Logout" style="color: var(--text-muted); display: none;"'
    )

    # 5. Language selector
    old_lang_selector = """                        <!-- Language Selector -->
                        <select class="topbar-selector" id="topbar-lang">
                            <option value="en">English (US)</option>
                            <option value="hi">Hindi (हिन्दी)</option>
                            <option value="te">Telugu (తెలుగు)</option>
                        </select>"""
    
    new_lang_selector = """                        <!-- Language Selector -->
                        <select class="topbar-selector" id="topbar-lang">
                            <option value="en">English (US)</option>
                            <option value="te">Telugu (తెలుగు)</option>
                            <option value="hi">Hindi (हिन्दी)</option>
                            <option value="ta">Tamil (தமிழ்)</option>
                            <option value="ml">Malayalam (മലയാളം)</option>
                            <option value="kn">Kannada (ಕನ್ನಡ)</option>
                        </select>"""
    
    content = content.replace(old_lang_selector, new_lang_selector)

    # 6. Add buttons for additional gestures in demo action list
    old_demo_actions = """                <button class="btn-demo-trigger" onclick="demoPanel.simulateSign('help')">Help</button>
                <button class="btn-demo-trigger" onclick="demoPanel.simulateSign('emergency')">Emergency</button>
                <button class="btn-demo-trigger" onclick="demoPanel.simulateSign('need_doctor')">Need Doctor</button>
                <button class="btn-demo-trigger" onclick="demoPanel.simulateSign('call_police')">Call Police</button>"""

    new_demo_actions = """                <button class="btn-demo-trigger" onclick="demoPanel.simulateSign('help')">Help</button>
                <button class="btn-demo-trigger" onclick="demoPanel.simulateSign('emergency')">Emergency</button>
                <button class="btn-demo-trigger" onclick="demoPanel.simulateSign('need_doctor')">Need Doctor</button>
                <button class="btn-demo-trigger" onclick="demoPanel.simulateSign('call_police')">Call Police</button>
                <button class="btn-demo-trigger" onclick="demoPanel.simulateSign('good_evening')">Good Evening</button>
                <button class="btn-demo-trigger" onclick="demoPanel.simulateSign('water')">Water</button>
                <button class="btn-demo-trigger" onclick="demoPanel.simulateSign('food')">Food</button>
                <button class="btn-demo-trigger" onclick="demoPanel.simulateSign('doctor')">Doctor</button>
                <button class="btn-demo-trigger" onclick="demoPanel.simulateSign('hospital')">Hospital</button>"""
    
    content = content.replace(old_demo_actions, new_demo_actions)

    with open(path, 'w', encoding='utf-8') as f:
        f.write(content)
    print("Successfully patched index.html")

def patch_js_script():
    path = r'c:\Users\USER\Desktop\PDD\js\script.js'
    with open(path, 'r', encoding='utf-8') as f:
        content = f.read()

    # 1. Define translationSystem right at the beginning after AppState
    translation_system_code = """
// --- Central Application State ---
"""
    
    translation_system_definition = """
// --- Central Application State ---
const translationSystem = {
    currentLanguage: 'en',
    
    translations: {
        'en': {
            'home_dashboard': 'Home Dashboard',
            'sign_to_text': 'Sign to Text',
            'text_to_sign': 'Text to Sign',
            'history_log': 'History Log',
            'ai_learning': 'AI Learning',
            'settings_panel': 'Settings Panel',
            'accessibility_sos': 'Accessibility / SOS',
            'welcome': 'Hello,',
            'platform_loaded': 'Your SignVision AI platform is fully loaded. MediaPipe pose tracking pipelines and TensorFlow classification lattices are running on-device.',
            'learning_streaks': 'Learning Streaks',
            'daily_streak': 'Daily Practice Streak',
            'practice_today': 'Practice today to lock streak!',
            'total_xp': 'Total Experience Points',
            'rank_expert': 'Rank: Expert',
            'ai_health': 'AI SYSTEM HEALTH',
            'recent_trans': 'Recent Translations Log',
            'quick_sos': 'Emergency SOS Quick Access',
            'translation_output': 'Translation Output',
            'model_confidence': 'Model Confidence',
            'speak': 'Speak',
            'log_history': 'Log History',
            'session_history': 'Translation Session History',
            'text_input_translator': 'Text Input Translator',
            'type_english': 'Type English text/words to decompose structures into sign representation coordinates.',
            'translate_to_sign': 'Translate to Sign',
            'preloaded_glossary': 'Preloaded Gestures Glossary',
            'select_expressions': 'Select dictionary expressions to render avatar animations instantly.',
            'system_settings': 'System Settings',
            'apply_changes': 'Apply & Save Changes',
            'accessibility_settings': 'Accessibility Settings',
            'large_typography': 'Large Typography Scale',
            'high_contrast': 'High Contrast Mode',
            'screen_voice': 'Screen Voice Assistant',
            'emergency_contacts': 'Emergency Contacts',
            'add_contact': 'Add Contact',
            'sos_console': 'Emergency SOS Console',
            'refresh_gps': 'Refresh GPS',
            'address': 'ADDRESS:',
            'city': 'CITY:',
            'state': 'STATE:',
            'country': 'COUNTRY:',
            'sos_desc': 'Select emergency trigger to broadcast distress message and live GPS tracking payload instantly:',
            'sos_history': 'SOS Emergency Activity Log',
            // Gestures
            'hello': 'Hello',
            'thank_you': 'Thank You',
            'help': 'Help',
            'emergency': 'Emergency',
            'good_morning': 'Good Morning',
            'good_evening': 'Good Evening',
            'how_are_you': 'How Are You',
            'yes': 'Yes',
            'no': 'No',
            'fine': 'Fine',
            'stop': 'Stop',
            'water': 'Water',
            'food': 'Food',
            'doctor': 'Doctor',
            'hospital': 'Hospital',
            'hi': 'Hi',
            'please': 'Please',
            'sorry': 'Sorry',
            'love': 'Love',
            'friend': 'Friend',
            'ok': 'OK',
            'need_doctor': 'Need Doctor',
            'call_police': 'Call Police',
            'good_night': 'Good Night'
        },
        'te': {
            'home_dashboard': 'హోమ్ డాష్‌బోర్డ్',
            'sign_to_text': 'సైన్ నుండి టెక్స్ట్',
            'text_to_sign': 'టెక్స్ట్ నుండి సైన్',
            'history_log': 'చరిత్ర లాగ్',
            'ai_learning': 'AI లెర్నింగ్',
            'settings_panel': 'సెట్టింగుల ప్యానెల్',
            'accessibility_sos': 'యాక్సెసిబిలిటీ / SOS',
            'welcome': 'హలో,',
            'platform_loaded': 'మీ సైన్‌విజన్ AI ప్లాట్‌ఫారమ్ పూర్తిగా లోడ్ చేయబడింది. మీడియాపైప్ పోజ్ ట్రాకింగ్ పైప్‌లైన్‌లు మరియు టెన్సర్‌ఫ్లో వర్గీకరణ లాటిస్‌లు పరికరంలో నడుస్తున్నాయి.',
            'learning_streaks': 'లెర్నింగ్ స్ట్రీక్స్',
            'daily_streak': 'రోజువారీ ప్రాక్టీస్ స్ట్రీక్',
            'practice_today': 'స్ట్రీక్‌ను లాక్ చేయడానికి ఈరోజు ప్రాక్టీస్ చేయండి!',
            'total_xp': 'మొత్తం అనుభవ పాయింట్లు',
            'rank_expert': 'ర్యాంక్: నిపుణుడు',
            'ai_health': 'AI సిస్టమ్ ఆరోగ్యం',
            'recent_trans': 'ఇటీవలి అనువాదాల లాగ్',
            'quick_sos': 'అత్యవసర SOS శీఘ్ర యాక్సెస్',
            'translation_output': 'అనువాద అవుట్‌పుట్',
            'model_confidence': 'మోడల్ విశ్వసనీయత',
            'speak': 'మాట్లాడండి',
            'log_history': 'లాగ్ చరిత్ర',
            'session_history': 'అనువాద సెషన్ చరిత్ర',
            'text_input_translator': 'టెక్స్ట్ ఇన్‌పుట్ అనువాదకుడు',
            'type_english': 'సైన్ ప్రాతినిధ్య కోఆర్డినేట్‌లుగా విభజించడానికి ఆంగ్ల వచనం/పదాలను టైప్ చేయండి.',
            'translate_to_sign': 'సైన్‌కి అనువదించు',
            'preloaded_glossary': 'ముందుగా లోడ్ చేయబడిన సంకేతాల గ్లోసరీ',
            'select_expressions': 'అవతార్ యానిమేషన్‌లను తక్షణమే రెండర్ చేయడానికి నిఘంటువు వ్యక్తీకరణలను ఎంచుకోండి.',
            'system_settings': 'సిస్టమ్ సెట్టింగులు',
            'apply_changes': 'మార్పులను వర్తింపజేయండి & సేవ్ చేయండి',
            'accessibility_settings': 'యాక్సెసిబిలిటీ సెట్టింగ్‌లు',
            'large_typography': 'పెద్ద టైపోగ్రఫీ స్కేల్',
            'high_contrast': 'హై కాంట్రాస్ట్ మోడ్',
            'screen_voice': 'స్క్రీన్ వాయిస్ అసిస్టెంట్',
            'emergency_contacts': 'అత్యవసర పరిచయాలు',
            'add_contact': 'పరిచయాన్ని జోడించు',
            'sos_console': 'అత్యవసర SOS కన్సోల్',
            'refresh_gps': 'GPS రిఫ్రెష్ చేయండి',
            'address': 'చిరునామా:',
            'city': 'నగరం:',
            'state': 'రాష్ట్రం:',
            'country': 'దేశం:',
            'sos_desc': 'అత్యవసర సందేశాన్ని మరియు ప్రత్యక్ష GPS ట్రాకింగ్ పేలోడ్‌ను తక్షణమే ప్రసారం చేయడానికి అత్యవసర ట్రిగ్గర్‌ను ఎంచుకోండి:',
            'sos_history': 'SOS అత్యవసర కార్యాచరణ లాగ్',
            'hello': 'నమస్కారం',
            'thank_you': 'ధన్యవాదాలు',
            'help': 'సహాయం',
            'emergency': 'అత్యవసర పరిస్థితి',
            'good_morning': 'శుభోదయం',
            'good_evening': 'శుభ సాయంత్రం',
            'how_are_you': 'మీరు ఎలా ఉన్నారు?',
            'yes': 'అవును',
            'no': 'కాదు',
            'fine': 'బాగున్నాను',
            'stop': 'ఆగండి',
            'water': 'నీరు',
            'food': 'ఆహారం',
            'doctor': 'వైద్యుడు',
            'hospital': 'ఆసుపత్రి',
            'hi': 'హాయ్',
            'please': 'దయచేసి',
            'sorry': 'క్షమించండి',
            'love': 'ప్రేమ',
            'friend': 'స్నేహితుడు',
            'ok': 'సరే',
            'need_doctor': 'వైద్యుడు కావాలి',
            'call_police': 'పోలీసులను పిలవండి',
            'good_night': 'శుభ రాత్రి'
        },
        'hi': {
            'home_dashboard': 'होम डैशबोर्ड',
            'sign_to_text': 'संकेत से पाठ',
            'text_to_sign': 'पाठ से संकेत',
            'history_log': 'इतिहास लॉग',
            'ai_learning': 'एआई लर्निंग',
            'settings_panel': 'सेटिंग्स पैनल',
            'accessibility_sos': 'एक्सेसिबिलिटी / एसओएस',
            'welcome': 'नमस्ते,',
            'platform_loaded': 'आपका साइनविजन एआई प्लेटफॉर्म पूरी तरह से लोड है। मीडियापाइप पोज ट्रैकिंग पाइपलाइन और टेन्सरफ्लो वर्गीकरण लैटिस डिवाइस पर चल रहे हैं।',
            'learning_streaks': 'लर्निंग स्ट्रीक्स',
            'daily_streak': 'दैनिक अभ्यास स्ट्रीक',
            'practice_today': 'स्ट्रीक लॉक करने के लिए आज अभ्यास करें!',
            'total_xp': 'कुल अनुभव अंक',
            'rank_expert': 'रैंक: विशेषज्ञ',
            'ai_health': 'एआई सिस्टम स्वास्थ्य',
            'recent_trans': 'हाल के अनुवादों का लॉग',
            'quick_sos': 'आपातकालीन एसओएस त्वरित पहुंच',
            'translation_output': 'अनुवाद आउटपुट',
            'model_confidence': 'मॉडल का विश्वास',
            'speak': 'बोलें',
            'log_history': 'लॉग इतिहास',
            'session_history': 'अनुवाद सत्र इतिहास',
            'text_input_translator': 'पाठ इनपुट अनुवादक',
            'type_english': 'साइन प्रतिनिधित्व निर्देशांक में विघटित करने के लिए अंग्रेजी पाठ/शब्द टाइप करें।',
            'translate_to_sign': 'साइन में अनुवाद करें',
            'preloaded_glossary': 'प्रीलोडेड जेस्चर शब्दावली',
            'select_expressions': 'अवतार एनिमेशन को तुरंत प्रस्तुत करने के लिए शब्दकोश अभिव्यक्तियों का चयन करें।',
            'system_settings': 'सिस्टम सेटिंग्स',
            'apply_changes': 'लागू करें और सहेजें',
            'accessibility_settings': 'एक्सेसिबिलिटी सेटिंग्स',
            'large_typography': 'बड़ा टाइपोग्राफी स्केल',
            'high_contrast': 'उच्च कंट्रास्ट मोड',
            'screen_voice': 'स्क्रीन वॉयस असिस्टेंट',
            'emergency_contacts': 'आपातकालीन संपर्क',
            'add_contact': 'संपर्क जोड़ें',
            'sos_console': 'आपातकालीन एसओएस कंसोल',
            'refresh_gps': 'जीपीएस रीफ्रेश करें',
            'address': 'पता:',
            'city': 'शहर:',
            'state': 'राज्य:',
            'country': 'देश:',
            'sos_desc': 'आपातकालीन संदेश और लाइव जीपीएस ट्रैकिंग पेलोड को तुरंत प्रसारित करने के लिए आपातकालीन ट्रिगर का चयन करें:',
            'sos_history': 'एसओएस आपातकालीन गतिविधि लॉग',
            'hello': 'नमस्ते',
            'thank_you': 'धन्यवाद',
            'help': 'मदद',
            'emergency': 'आपातकाल',
            'good_morning': 'शुभ प्रभात',
            'good_evening': 'शुभ संध्या',
            'how_are_you': 'आप कैसे हैं?',
            'yes': 'हाँ',
            'no': 'नहीं',
            'fine': 'ठीक हूँ',
            'stop': 'रुको',
            'water': 'पानी',
            'food': 'भोजन',
            'doctor': 'चिकित्सक',
            'hospital': 'अस्पताल',
            'hi': 'हाय',
            'please': 'कृपया',
            'sorry': 'माफ़ कीजिये',
            'love': 'प्यार',
            'friend': 'दोस्त',
            'ok': 'ठीक है',
            'need_doctor': 'चिकित्सक की आवश्यकता है',
            'call_police': 'पुलिस को बुलाओ',
            'good_night': 'शुभ रात्रि'
        },
        'ta': {
            'home_dashboard': 'முகப்பு டாஷ்போர்டு',
            'sign_to_text': 'சைகை முதல் உரை',
            'text_to_sign': 'உரை முதல் சைகை',
            'history_log': 'வரலாற்று பதிவு',
            'ai_learning': 'AI கற்றல்',
            'settings_panel': 'அமைப்புகள் பேனல்',
            'accessibility_sos': 'அணுகல்தன்மை / SOS',
            'welcome': 'வணக்கம்,',
            'platform_loaded': 'உங்கள் சைன்விஷன் AI இயங்குதளம் முழுமையாக ஏற்றப்பட்டுள்ளது. மீடியாபைப் போஸ் டிராக்கிங் பைப்லைன்கள் மற்றும் டென்சர்ஃப்ளோ வகைப்பாடு லட்டுகள் சாதனத்தில் இயங்குகின்றன.',
            'learning_streaks': 'கற்றல் தொடர்ச்சி',
            'daily_streak': 'தினசரி பயிற்சி தொடர்ச்சி',
            'practice_today': 'இன்றே பயிற்சி செய்து தொடர்ச்சியைத் தக்க வைக்கவும்!',
            'total_xp': 'மொத்த அனுபவ புள்ளிகள்',
            'rank_expert': 'தகுதி: நிபுணர்',
            'ai_health': 'AI கணினி ஆரோக்கியம்',
            'recent_trans': 'சமீபத்திய மொழிபெயர்ப்பு பதிவு',
            'quick_sos': 'அவசர SOS விரைவு அணுகல்',
            'translation_output': 'மொழிபெயர்ப்பு வெளியீடு',
            'model_confidence': 'மாதிரி நம்பிக்கை',
            'speak': 'பேசவும்',
            'log_history': 'பதிவு வரலாறு',
            'session_history': 'மொழிபெயர்ப்பு அமர்வு வரலாறு',
            'text_input_translator': 'உரை உள்ளீட்டு மொழிபெயர்ப்பாளர்',
            'type_english': 'சைகை ஒருங்கிணைப்புகளாக உடைக்க ஆங்கில உரை/வார்த்தைகளை தட்டச்சு செய்யவும்.',
            'translate_to_sign': 'சைகைக்கு மொழிபெயர்க்கவும்',
            'preloaded_glossary': 'ஏற்கனவே ஏற்றப்பட்ட சைகைகள் சொற்களஞ்சியம்',
            'select_expressions': 'அவதார அசைவுகளை உடனடியாக உருவாக்க சொற்களஞ்சியங்களை தேர்ந்தெடுக்கவும்.',
            'system_settings': 'கணினி அமைப்புகள்',
            'apply_changes': 'மாற்றங்களைச் சேமிக்கவும்',
            'accessibility_settings': 'அணுகல்தன்மை அமைப்புகள்',
            'large_typography': 'பெரிய எழுத்துரு அளவு',
            'high_contrast': 'உயர்தர மாறுபாடு முறை',
            'screen_voice': 'திரை குரல் உதவியாளர்',
            'emergency_contacts': 'அவசர தொடர்புகள்',
            'add_contact': 'தொடர்பைச் சேர்',
            'sos_console': 'அவசர SOS கன்சோல்',
            'refresh_gps': 'ஜிபிஎஸ் புதுப்பிக்கவும்',
            'address': 'முகவரி:',
            'city': 'நகரம்:',
            'state': 'மாநிலம்:',
            'country': 'நாடு:',
            'sos_desc': 'அவசரகால செய்தி மற்றும் நேரடி ஜிபிஎஸ் தரவை உடனடியாக அனுப்ப அவசர பொத்தானை அழுத்தவும்:',
            'sos_history': 'SOS அவசர செயல்பாட்டு பதிவு',
            'hello': 'வணக்கம்',
            'thank_you': 'நன்றி',
            'help': 'உதவி',
            'emergency': 'அவசரகாலம்',
            'good_morning': 'காலை வணக்கம்',
            'good_evening': 'மாலை வணக்கம்',
            'how_are_you': 'நீங்கள் எப்படி இருக்கிறீர்கள்?',
            'yes': 'ஆம்',
            'no': 'இல்லை',
            'fine': 'நலம்',
            'stop': 'நில்',
            'water': 'தண்ணீர்',
            'food': 'உணவு',
            'doctor': 'மருத்துவர்',
            'hospital': 'மருத்துவமனை',
            'hi': 'ஹாய்',
            'please': 'தயவுசெய்து',
            'sorry': 'மன்னிக்கவும்',
            'love': 'அன்பு',
            'friend': 'நண்பன்',
            'ok': 'சரி',
            'need_doctor': 'மருத்துவர் தேவை',
            'call_police': 'போலீஸை கூப்பிடு',
            'good_night': 'இரவு வணக்கம்'
        },
        'ml': {
            'home_dashboard': 'ഹോം ഡാഷ്‌ബോർഡ്',
            'sign_to_text': 'ചിഹ്നം വാക്കുകളാക്കുക',
            'text_to_sign': 'വാക്കുകൾ ചിഹ്നമാക്കുക',
            'history_log': 'ചരിത്ര രേഖ',
            'ai_learning': 'AI പഠനം',
            'settings_panel': 'ക്രമീകരണ പാനൽ',
            'accessibility_sos': 'ആക്സസിബിലിറ്റി / SOS',
            'welcome': 'നമസ്കാരം,',
            'platform_loaded': 'നിങ്ങളുടെ സൈൻവിഷൻ AI പ്ലാറ്റ്ഫോം പൂർണ്ണമായും സജ്ജമാണ്. മീഡിയപൈപ്പ് പോസ് ട്രാക്കിംഗും ടെൻസർഫ്ലോ ക്ലാസിഫിക്കേഷനും നിങ്ങളുടെ ഫോണിൽ തത്സമയം പ്രവർത്തിക്കുന്നു.',
            'learning_streaks': 'പഠന സ്ട്രീക്കുകൾ',
            'daily_streak': 'ദിനചര്യ സ്ട്രീക്ക്',
            'practice_today': 'സ്ട്രീക്ക് നിലനിർത്താൻ ഇന്ന് തന്നെ പരിശീലിക്കുക!',
            'total_xp': 'ആകെ എക്സ്പി പോയിന്റുകൾ',
            'rank_expert': 'പദവി: വിദഗ്ദ്ധൻ',
            'ai_health': 'AI സിസ്റ്റം ആരോഗ്യം',
            'recent_trans': 'സമീപകാല വിവർത്തനങ്ങൾ',
            'quick_sos': 'അടിയന്തിര SOS ലോഗ്',
            'translation_output': 'വിവർത്തന ഫലം',
            'model_confidence': 'കൃത്യത ഉറപ്പ്',
            'speak': 'സംസാരിക്കുക',
            'log_history': 'ചരിത്രം സേവ് ചെയ്യുക',
            'session_history': 'വിവർത്തന ചരിത്രം',
            'text_input_translator': 'ടെക്സ്റ്റ് വിവർത്തകൻ',
            'type_english': 'ചിഹ്നങ്ങളിലേക്ക് മാറ്റാൻ ആഗ്രഹിക്കുന്ന വാക്കുകൾ ടൈപ്പ് ചെയ്യുക.',
            'translate_to_sign': 'ചിഹ്നമാക്കുക',
            'preloaded_glossary': 'ചിഹ്നങ്ങളുടെ ഗ്ലോസറി',
            'select_expressions': 'തത്സമയം ചിഹ്നം കാണാൻ ലിസ്റ്റിൽ നിന്നും തിരഞ്ഞെടുക്കുക.',
            'system_settings': 'സിസ്റ്റം ക്രമീകരണങ്ങൾ',
            'apply_changes': 'സേവ് ചെയ്യുക',
            'accessibility_settings': 'ആക്സസിബിലിറ്റി ക്രമീകരണങ്ങൾ',
            'large_typography': 'വലിയ അക്ഷരങ്ങൾ',
            'high_contrast': 'ഹൈ കോൺട്രാസ്റ്റ് മോഡ്',
            'screen_voice': 'സ്ക്രീൻ വോയ്സ് അസിസ്റ്റന്റ്',
            'emergency_contacts': 'അടിയന്തിര കോൺടാക്റ്റുകൾ',
            'add_contact': 'കോൺടാക്റ്റ് ചേർക്കുക',
            'sos_console': 'അടിയന്തിര SOS കൺസോൾ',
            'refresh_gps': 'ಜಿಪಿಎಸ್ ರಿಫ്രഷ് ചെയ്യുക',
            'address': 'മേൽവിലാസം:',
            'city': 'നഗരം:',
            'state': 'സംസ്ഥാനം:',
            'country': 'രാജ്യം:',
            'sos_desc': 'തത്സമയ ലൊക്കേഷനും സന്ദേശവും അയക്കാൻ താഴെയുള്ളവയിൽ ക്ലിക്ക് ചെയ്യുക:',
            'sos_history': 'SOS അടിയന്തിര ചരിത്ര രേഖ',
            'hello': 'നമസ്കാരം',
            'thank_you': 'നന്ദി',
            'help': 'സഹായം',
            'emergency': 'അടിയന്തരാവസ്ഥ',
            'good_morning': 'സുപ്രഭാതം',
            'good_evening': 'ശുഭസന്ധ്യ',
            'how_are_you': 'സുഖമാണോ?',
            'yes': 'അതെ',
            'no': 'അല്ല',
            'fine': 'സുഖം',
            'stop': 'നിൽക്കൂ',
            'water': 'വെള്ളം',
            'food': 'ഭക്ഷണം',
            'doctor': 'ഡോക്ടർ',
            'hospital': 'ആശുപത്രി',
            'hi': 'ഹായ്',
            'please': 'ദയവായി',
            'sorry': 'ക്ഷമിക്കുക',
            'love': 'സ്നേഹം',
            'friend': 'സുഹൃത്ത്',
            'ok': 'ശരി',
            'need_doctor': 'ഡോക്ടറെ ആവശ്യമുണ്ട്',
            'call_police': 'പോലീസിനെ വിളിക്കുക',
            'good_night': 'ശുഭരാത്രി'
        },
        'kn': {
            'home_dashboard': 'ಹೋಮ್ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್',
            'sign_to_text': 'ಸನ್ನೆ ಇಂದ ಪಠ್ಯ',
            'text_to_sign': 'ಪಠ್ಯ ಇಂದ ಸನ್ನೆ',
            'history_log': 'ಇತಿಹಾಸ ದಾಖಲೆ',
            'ai_learning': 'AI ಕಲಿಕೆ',
            'settings_panel': 'ಸಂಯೋಜನೆಗಳ ಫಲಕ',
            'accessibility_sos': 'ಪ್ರವೇಶಿಸುವಿಕೆ / SOS',
            'welcome': 'ನಮಸ್ಕಾರ,',
            'platform_loaded': 'ನಿಮ್ಮ ಸೈನ್ ವಿಷನ್ AI ವೇದಿಕೆ ಸಂಪೂರ್ಣವಾಗಿ ಕಾರ್ಯನಿರ್ವಹಿಸುತ್ತಿದೆ. ಮೀಡಿಯಾಪೈಪ್ ಪೋಸ್ ಟ್ರ್ಯಾಕಿಂಗ್ ಮತ್ತು ಟೆನ್ಸರ್‌ಫ್ಲೋ ವರ್ಗೀಕರಣ ಸಾಧನಗಳು ಚಾಲನೆಯಲ್ಲಿವೆ.',
            'learning_streaks': 'ಕಲಿಕೆಯ ಸ್ಟ್ರೀಕ್ಸ್',
            'daily_streak': 'ದೈನಂದಿನ ಅಭ್ಯಾಸದ ಸ್ಟ್ರೀಕ್',
            'practice_today': 'ಕಲಿಕೆಯನ್ನು ಮುಂದುವರಿಸಲು ಇಂದು ಅಭ್ಯಾಸ ಮಾಡಿ!',
            'total_xp': 'ಒಟ್ಟು ಅನುಭವ ಅಂಕಗಳು',
            'rank_expert': 'ಶ್ರೇಣಿ: ತಜ್ಞರು',
            'ai_health': 'AI ಸಿಸ್ಟಮ್ ಆರೋಗ್ಯ',
            'recent_trans': 'ಇತ್ತೀಚಿನ ಅನುವಾದಗಳ ದಾಖಲೆ',
            'quick_sos': 'ತುರ್ತು SOS ತ್ವರಿತ ಪ್ರವೇಶ',
            'translation_output': 'ಅನುವಾದಿತ ಪಠ್ಯ',
            'model_confidence': 'ಮಾದರಿ ವಿಶ್ವಾಸಾರ್ಹತೆ',
            'speak': 'ಮಾತನಾಡಿ',
            'log_history': 'ಇತಿಹಾಸ ಸೇವ್ ಮಾಡಿ',
            'session_history': 'ಅನುವಾದದ ಇತಿಹಾಸ',
            'text_input_translator': 'ಪಠ್ಯ ಇನ್‌ಪುಟ್ ಅನುವಾದಕ',
            'type_english': 'ಸನ್ನೆಯಾಗಿ ಪರಿವರ್ತಿಸಲು ಪದಗಳನ್ನು ಇಲ್ಲಿ ಟೈಪ್ ಮಾಡಿ.',
            'translate_to_sign': 'ಸನ್ನೆಯಾಗಿ ಅನುವಾದಿಸಿ',
            'preloaded_glossary': 'ಸನ್ನೆಗಳ ಶಬ್ದಕೋಶ',
            'select_expressions': 'ಅವತಾರ ಸನ್ನೆಗಳನ್ನು ವೀಕ್ಷಿಸಲು ಶಬ್ದಕೋಶವನ್ನು ಆರಿಸಿ.',
            'system_settings': 'syste ಸಂಯೋಜನೆಗಳು',
            'apply_changes': 'ಬದಲಾವಣೆಗಳನ್ನು ಉಳಿಸಿ',
            'accessibility_settings': 'ಪ್ರವೇಶಿಸುವಿಕೆ ಸಂಯೋಜನೆಗಳು',
            'large_typography': 'ದೊಡ್ಡ ಅಕ್ಷರಶೈಲಿ',
            'high_contrast': 'ಹೈ ಕಾಂಟ್ರಾಸ್ಟ್ ಮೋಡ್',
            'screen_voice': 'ಸ್ಕ್ರೀನ್ ವಾಯ್ಸ್ ಅಸಿಸ್ಟೆಂಟ್',
            'emergency_contacts': 'ತುರ್ತು ಸಂಪರ್ಕಗಳು',
            'add_contact': 'ಸಂಪರ್ಕ ಸೇರಿಸಿ',
            'sos_console': 'ತುರ್ತು SOS ನಿಯಂತ್ರಣ ಫಲಕ',
            'refresh_gps': 'ಜಿಪಿಎಸ್ ಮರುಹೊಂದಿಸಿ',
            'address': 'ವಿಳಾಸ:',
            'city': 'ನಗರ:',
            'state': 'ರಾಜ್ಯ:',
            'country': 'ದೇಶ:',
            'sos_desc': 'ತುರ್ತು ಸಂದೇಶ ಮತ್ತು ಜಿಪಿಎಸ್ ವಿಳಾಸವನ್ನು ತಕ್ಷಣ ರವಾನಿಸಲು ತುರ್ತು ಬಟನ್ ಒತ್ತಿರಿ:',
            'sos_history': 'SOS ತುರ್ತು ಚಟುವಟಿಕೆ ದಾಖಲೆ',
            'hello': 'ನಮಸ್ಕಾರ',
            'thank_you': 'ಧನ್ಯವಾದಗಳು',
            'help': 'ಸಹಾಯ',
            'emergency': 'ತುರ್ತು ಪರಿಸ್ಥಿತಿ',
            'good_morning': 'ಶುಭೋದಯ',
            'good_evening': 'ಶುಭ ಸಂಜೆ',
            'how_are_you': 'ನೀವು ಹೇಗಿದ್ದೀರಾ?',
            'yes': 'ಹೌದು',
            'no': 'ಇಲ್ಲ',
            'fine': 'ಚೆನ್ನಾಗಿದ್ದೇನೆ',
            'stop': 'ನಿಲ್ಲಿಸಿ',
            'water': 'ನೀರು',
            'food': 'ಆಹಾರ',
            'doctor': 'ವೈದ್ಯರು',
            'hospital': 'ಆಸ್ಪತ್ರೆ',
            'hi': 'ಹಾಯ್',
            'please': 'ದಯವಿಟ್ಟು',
            'sorry': 'ಕ್ಷಮಿಸಿ',
            'love': 'ಪ್ರೀತಿ',
            'friend': 'ಸ್ನೇಹಿತ',
            'ok': 'ಸರಿ',
            'need_doctor': 'ವೈದ್ಯರ ಅಗತ್ಯವಿದೆ',
            'call_police': 'ಪೊಲೀಸರನ್ನು ಕರೆ ಮಾಡಿ',
            'good_night': 'ಶುಭ ರಾತ್ರಿ'
        }
    },
    
    getTranslation(key) {
        const lang = AppState.ttsLanguage || 'en';
        const k = (key || '').toLowerCase().trim();
        if (this.translations[lang] && this.translations[lang][k]) {
            return this.translations[lang][k];
        }
        return key;
    },

    translateUI() {
        const lang = AppState.ttsLanguage || 'en';
        
        // 1. Sidebar items translation
        const sidebarHome = document.querySelector('.sidebar-item[data-subview="dash-home"] span');
        if (sidebarHome) sidebarHome.textContent = this.getTranslation('home_dashboard');
        
        const sidebarStt = document.querySelector('.sidebar-item[data-subview="dash-sign-to-text"] span');
        if (sidebarStt) sidebarStt.textContent = this.getTranslation('sign_to_text');
        
        const sidebarTts = document.querySelector('.sidebar-item[data-subview="dash-text-to-sign"] span');
        if (sidebarTts) sidebarTts.textContent = this.getTranslation('text_to_sign');
        
        const sidebarHistory = document.querySelector('.sidebar-item[data-subview="dash-history"] span');
        if (sidebarHistory) sidebarHistory.textContent = this.getTranslation('history_log');
        
        const sidebarLearning = document.querySelector('.sidebar-item[data-subview="dash-learning"] span');
        if (sidebarLearning) sidebarLearning.textContent = this.getTranslation('ai_learning');
        
        const sidebarSettings = document.querySelector('.sidebar-item[data-subview="dash-settings"] span');
        if (sidebarSettings) sidebarSettings.textContent = this.getTranslation('settings_panel');
        
        const sidebarAccessibility = document.querySelector('.sidebar-item[data-subview="dash-accessibility"] span');
        if (sidebarAccessibility) sidebarAccessibility.textContent = this.getTranslation('accessibility_sos');

        // 2. Active Tab Title
        const activeSidebar = document.querySelector('.sidebar-item.active');
        if (activeSidebar) {
            const subview = activeSidebar.getAttribute('data-subview');
            const titleMap = {
                'dash-home': this.getTranslation('home_dashboard'),
                'dash-sign-to-text': this.getTranslation('sign_to_text'),
                'dash-text-to-sign': this.getTranslation('text_to_sign'),
                'dash-history': this.getTranslation('history_log'),
                'dash-learning': this.getTranslation('ai_learning'),
                'dash-settings': this.getTranslation('settings_panel'),
                'dash-accessibility': this.getTranslation('accessibility_sos')
            };
            const wTitle = document.getElementById('workspace-title');
            if (wTitle) wTitle.textContent = titleMap[subview] || "SignVision";
        }

        // 3. Welcome banner
        const welcomeTitle = document.querySelector('#dash-home h2');
        if (welcomeTitle) {
            const userName = AppState.currentUser ? AppState.currentUser.name : "User";
            welcomeTitle.innerHTML = `${this.getTranslation('welcome')} <span id="dash-welcome-name" class="gradient-text">${userName}</span>!`;
        }
        const welcomeDesc = document.querySelector('#dash-home .glass-card p');
        if (welcomeDesc) welcomeDesc.textContent = this.getTranslation('platform_loaded');

        // 4. Streak widget
        const streakTitle = document.querySelector('#dash-home h3');
        if (streakTitle) streakTitle.innerHTML = `<i class="fa-solid fa-award" style="color: var(--accent-cyan);"></i> ${this.getTranslation('learning_streaks')}`;
        
        const streakLabel = document.querySelector('#dash-home div[style*="font-weight: 600"]');
        if (streakLabel) streakLabel.textContent = this.getTranslation('daily_streak');

        const streakFooter = document.querySelector('#dash-home div[style*="color:var(--text-secondary)"]');
        if (streakFooter) streakFooter.textContent = this.getTranslation('practice_today');

        // 5. XP Label
        const xpLabel = document.querySelector('#dash-home div[style*="text-transform:uppercase"]');
        if (xpLabel) xpLabel.textContent = this.getTranslation('total_xp');

        const xpRank = document.querySelector('#dash-home .xp-tag');
        if (xpRank) xpRank.textContent = this.getTranslation('rank_expert');

        // 6. STT View Prediction details
        const sttPredTitle = document.querySelector('#dash-sign-to-text h3');
        if (sttPredTitle) sttPredTitle.innerHTML = `<i class="fa-solid fa-message"></i> ${this.getTranslation('translation_output')}`;

        const sttConfLabel = document.querySelector('#dash-sign-to-text .confidence-labels span');
        if (sttConfLabel) sttConfLabel.textContent = this.getTranslation('model_confidence');

        const sttSpeakBtn = document.getElementById('btn-stt-speak-out');
        if (sttSpeakBtn) sttSpeakBtn.innerHTML = `<i class="fa-solid fa-volume-high"></i> ${this.getTranslation('speak')}`;

        const sttLogBtn = document.getElementById('btn-stt-save-history');
        if (sttLogBtn) sttLogBtn.innerHTML = `<i class="fa-solid fa-floppy-disk"></i> ${this.getTranslation('log_history')}`;

        const sttSessTitle = document.querySelector('#dash-sign-to-text .transcription-panel .glass-card:nth-child(2) h3');
        if (sttSessTitle) sttSessTitle.innerHTML = `<i class="fa-solid fa-list"></i> ${this.getTranslation('session_history')}`;

        // 7. TTS View Inputs
        const ttsInputTitle = document.querySelector('#dash-text-to-sign h3');
        if (ttsInputTitle) ttsInputTitle.innerHTML = `<i class="fa-solid fa-keyboard"></i> ${this.getTranslation('text_input_translator')}`;

        const ttsInputDesc = document.querySelector('#dash-text-to-sign p');
        if (ttsInputDesc) ttsInputDesc.textContent = this.getTranslation('type_english');

        const ttsTranslateBtn = document.getElementById('btn-tts-translate');
        if (ttsTranslateBtn) ttsTranslateBtn.innerHTML = `<i class="fa-solid fa-hand-holding-hand"></i> ${this.getTranslation('translate_to_sign')}`;

        const ttsGlossaryTitle = document.querySelector('#dash-text-to-sign .glass-card:nth-child(2) h3');
        if (ttsGlossaryTitle) ttsGlossaryTitle.innerHTML = `<i class="fa-solid fa-bolt"></i> ${this.getTranslation('preloaded_glossary')}`;

        const ttsGlossaryDesc = document.querySelector('#dash-text-to-sign .glass-card:nth-child(2) p');
        if (ttsGlossaryDesc) ttsGlossaryDesc.textContent = this.getTranslation('select_expressions');

        // Translate predefined sign glossary labels on the page
        const signCards = document.querySelectorAll('.sign-card');
        signCards.forEach(card => {
            const labelEl = card.querySelector('.sign-card-label');
            if (labelEl) {
                const text = labelEl.textContent.trim().toLowerCase().replace(' ', '_');
                labelEl.textContent = this.getTranslation(text);
            }
        });

        // 8. Settings
        const settingsTitle = document.querySelector('#dash-settings h3');
        if (settingsTitle) settingsTitle.innerHTML = `<i class="fa-solid fa-gear"></i> ${this.getTranslation('system_settings')}`;

        const settingsBtn = document.getElementById('btn-save-settings');
        if (settingsBtn) settingsBtn.innerHTML = `<i class="fa-solid fa-floppy-disk"></i> ${this.getTranslation('apply_changes')}`;

        // 9. Accessibility & SOS View
        const accTitle = document.querySelector('#dash-accessibility h3');
        if (accTitle) accTitle.innerHTML = `<i class="fa-solid fa-universal-access gradient-text"></i> ${this.getTranslation('accessibility_settings')}`;

        const accLargeText = document.querySelector('#dash-accessibility div[style*="display:flex; justify-content:space-between; align-items:center"] h4');
        if (accLargeText) accLargeText.textContent = this.getTranslation('large_typography');

        const accContactsTitle = document.querySelector('#dash-accessibility h4[style*="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px"]');
        if (accContactsTitle) accContactsTitle.innerHTML = `<i class="fa-solid fa-address-book"></i> ${this.getTranslation('emergency_contacts')}`;

        const accAddContactBtn = document.getElementById('btn-add-contact');
        if (accAddContactBtn) accAddContactBtn.innerHTML = `<i class="fa-solid fa-plus"></i> ${this.getTranslation('add_contact')}`;

        const sosConsoleTitle = document.querySelector('#sos-panel-card h3');
        if (sosConsoleTitle) sosConsoleTitle.innerHTML = `<i class="fa-solid fa-circle-exclamation"></i> ${this.getTranslation('sos_console')}`;

        const sosRefreshBtn = document.querySelector('#sos-panel-card button');
        if (sosRefreshBtn) sosRefreshBtn.innerHTML = `<i class="fa-solid fa-location-crosshairs"></i> ${this.getTranslation('refresh_gps')}`;

        const sosAddrLabel = document.querySelector('#sos-panel-card div[style*="margin-bottom: 6px"] span[style*="color: var(--text-muted)"]');
        if (sosAddrLabel) sosAddrLabel.textContent = this.getTranslation('address');

        const sosCityLabel = document.querySelector('#sos-panel-card div[style*="display: grid; grid-template-columns: 1fr 1fr 1fr"] div:nth-child(1) span');
        if (sosCityLabel) sosCityLabel.textContent = this.getTranslation('city');

        const sosStateLabel = document.querySelector('#sos-panel-card div[style*="display: grid; grid-template-columns: 1fr 1fr 1fr"] div:nth-child(2) span');
        if (sosStateLabel) sosStateLabel.textContent = this.getTranslation('state');

        const sosCountryLabel = document.querySelector('#sos-panel-card div[style*="display: grid; grid-template-columns: 1fr 1fr 1fr"] div:nth-child(3) span');
        if (sosCountryLabel) sosCountryLabel.textContent = this.getTranslation('country');

        const sosDesc = document.querySelector('#sos-panel-card p[style*="font-size:11px"]');
        if (sosDesc) sosDesc.textContent = this.getTranslation('sos_desc');

        const sosHistoryTitle = document.querySelector('#sos-history-card h3');
        if (sosHistoryTitle) sosHistoryTitle.innerHTML = `<i class="fa-solid fa-clock-rotate-left"></i> ${this.getTranslation('sos_history')}`;
    }
};

// --- Central Application State ---
"""
    content = content.replace(translation_system_code, translation_system_definition)

    # 2. Add good_evening, hospital, and doctor presets in presets
    old_presets_anchor = """        'call_police': {
            leftShoulder: 1.0, leftElbow: -1.5, leftWrist: -0.2,
            leftFingers: { thumb: 0.3, index: 0.3, middle: 0.3, ring: 0.3, pinky: 0.3 },
            rightShoulder: -2.4, rightElbow: -0.9, rightWrist: -0.5,
            rightFingers: { thumb: 0, index: 1.0, middle: 1.0, ring: 1.0, pinky: 0 },
            headTilt: -0.1, headYOffset: -1
        }"""
    
    new_presets = """        'call_police': {
            leftShoulder: 1.0, leftElbow: -1.5, leftWrist: -0.2,
            leftFingers: { thumb: 0.3, index: 0.3, middle: 0.3, ring: 0.3, pinky: 0.3 },
            rightShoulder: -2.4, rightElbow: -0.9, rightWrist: -0.5,
            rightFingers: { thumb: 0, index: 1.0, middle: 1.0, ring: 1.0, pinky: 0 },
            headTilt: -0.1, headYOffset: -1
        },
        'good_evening': {
            leftShoulder: 1.0, leftElbow: -1.4, leftWrist: -0.2,
            leftFingers: { thumb: 0.3, index: 0.3, middle: 0.3, ring: 0.3, pinky: 0.3 },
            rightShoulder: -1.5, rightElbow: -0.8, rightWrist: 0.1,
            rightFingers: { thumb: 0, index: 0, middle: 0, ring: 0, pinky: 0 },
            headTilt: 0.03, headYOffset: 1
        },
        'hospital': {
            leftShoulder: 1.1, leftElbow: -1.2, leftWrist: -0.1,
            leftFingers: { thumb: 0, index: 0, middle: 0, ring: 0, pinky: 0 },
            rightShoulder: -2.3, rightElbow: -1.1, rightWrist: -0.3,
            rightFingers: { thumb: 0, index: 0, middle: 0, ring: 0, pinky: 0 },
            headTilt: 0.05, headYOffset: 0
        },
        'doctor': {
            leftShoulder: -1.6, leftElbow: 0.8, leftWrist: 0.1,
            leftFingers: { thumb: 0, index: 0, middle: 0, ring: 0, pinky: 0 },
            rightShoulder: -2.1, rightElbow: -0.6, rightWrist: -0.3,
            rightFingers: { thumb: 0, index: 0, middle: 0, ring: 0, pinky: 0 },
            headTilt: 0.05, headYOffset: 2
        }"""
    content = content.replace(old_presets_anchor, new_presets)

    # 3. Clamp wrist coordinates in draw() to keep hands fully visible
    old_wrist_math = """        // Left arm joints (Symmetric shoulder position aligned to blazer)
        const shoulderL_X = torsoX - w * 0.25 + tiltOffsetX;
        const shoulderL_Y = h * 0.70 + breath * 0.5 + tiltOffsetY;
        const elbowL_X = shoulderL_X + L_upper * Math.cos(this.currentPose.leftShoulder);
        const elbowL_Y = shoulderL_Y + L_upper * Math.sin(this.currentPose.leftShoulder);
        const wristL_X = elbowL_X + L_fore * Math.cos(this.currentPose.leftShoulder + this.currentPose.leftElbow);
        const wristL_Y = elbowL_Y + L_fore * Math.sin(this.currentPose.leftShoulder + this.currentPose.leftElbow);

        // Right arm joints (Symmetric shoulder position aligned to blazer)
        const shoulderR_X = torsoX + w * 0.25 + tiltOffsetX;
        const shoulderR_Y = h * 0.70 + breath * 0.5 - tiltOffsetY + this.shoulderDrop;
        const elbowR_X = shoulderR_X + L_upper * Math.cos(this.currentPose.rightShoulder);
        const elbowR_Y = shoulderR_Y + L_upper * Math.sin(this.currentPose.rightShoulder);
        
        let wristRotR = this.joints.rightWrist ? this.joints.rightWrist.rotation.x : this.currentPose.rightWrist;
        const wristR_X = elbowR_X + L_fore * Math.cos(this.currentPose.rightShoulder + this.currentPose.rightElbow);
        const wristR_Y = elbowR_Y + L_fore * Math.sin(this.currentPose.rightShoulder + this.currentPose.rightElbow);"""

    new_wrist_math = """        // Left arm joints (Symmetric shoulder position aligned to blazer)
        const shoulderL_X = torsoX - w * 0.25 + tiltOffsetX;
        const shoulderL_Y = h * 0.70 + breath * 0.5 + tiltOffsetY;
        const elbowL_X = shoulderL_X + L_upper * Math.cos(this.currentPose.leftShoulder);
        const elbowL_Y = shoulderL_Y + L_upper * Math.sin(this.currentPose.leftShoulder);
        const raw_wristL_X = elbowL_X + L_fore * Math.cos(this.currentPose.leftShoulder + this.currentPose.leftElbow);
        const raw_wristL_Y = elbowL_Y + L_fore * Math.sin(this.currentPose.leftShoulder + this.currentPose.leftElbow);
        // Hands visibility boundary clamping
        const wristL_X = Math.max(50, Math.min(w - 50, raw_wristL_X));
        const wristL_Y = Math.max(80, Math.min(h - 80, raw_wristL_Y));

        // Right arm joints (Symmetric shoulder position aligned to blazer)
        const shoulderR_X = torsoX + w * 0.25 + tiltOffsetX;
        const shoulderR_Y = h * 0.70 + breath * 0.5 - tiltOffsetY + this.shoulderDrop;
        const elbowR_X = shoulderR_X + L_upper * Math.cos(this.currentPose.rightShoulder);
        const elbowR_Y = shoulderR_Y + L_upper * Math.sin(this.currentPose.rightShoulder);
        
        let wristRotR = this.joints.rightWrist ? this.joints.rightWrist.rotation.x : this.currentPose.rightWrist;
        const raw_wristR_X = elbowR_X + L_fore * Math.cos(this.currentPose.rightShoulder + this.currentPose.rightElbow);
        const raw_wristR_Y = elbowR_Y + L_fore * Math.sin(this.currentPose.rightShoulder + this.currentPose.rightElbow);
        // Hands visibility boundary clamping
        const wristR_X = Math.max(50, Math.min(w - 50, raw_wristR_X));
        const wristR_Y = Math.max(80, Math.min(h - 80, raw_wristR_Y));"""

    content = content.replace(old_wrist_math, new_wrist_math)

    # 4. Modify drawCuffAndHand scaling for larger visible hands
    old_cuff_hand_scale = """        // Scale factors
        const scaleFactor = isUltra ? 1.45 : 1.25;
        const palmRadius = w * (isUltra ? 0.054 : 0.046);"""
        
    new_cuff_hand_scale = """        // Scale factors (Upgraded for realistic AI presenter style)
        const scaleFactor = 1.75;
        const palmRadius = w * 0.058;"""
        
    content = content.replace(old_cuff_hand_scale, new_cuff_hand_scale)

    # 5. Modify finger lengths for better clarity
    old_finger_lengths = """        const fingerLengths = {
            thumb: w * 0.032 * scaleFactor,
            index: w * 0.045 * scaleFactor,
            middle: w * 0.051 * scaleFactor,
            ring: w * 0.045 * scaleFactor,
            pinky: w * 0.036 * scaleFactor
        };"""

    new_finger_lengths = """        const fingerLengths = {
            thumb: w * 0.038 * scaleFactor,
            index: w * 0.052 * scaleFactor,
            middle: w * 0.058 * scaleFactor,
            ring: w * 0.052 * scaleFactor,
            pinky: w * 0.044 * scaleFactor
        };"""
        
    content = content.replace(old_finger_lengths, new_finger_lengths)

    # 6. Update speak() function to support Tamil, Malayalam, Kannada
    old_speak = """    speak(text) {
        if (!('speechSynthesis' in window)) return;
        window.speechSynthesis.cancel();
        
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.rate = AppState.ttsSpeedRate;
        utterance.lang = AppState.ttsLanguage === 'hi' ? 'hi-IN' : (AppState.ttsLanguage === 'te' ? 'te-IN' : 'en-US');
        window.speechSynthesis.speak(utterance);
    },"""

    new_speak = """    speak(text) {
        if (!('speechSynthesis' in window)) return;
        window.speechSynthesis.cancel();
        
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.rate = AppState.ttsSpeedRate;
        const langMap = {
            'hi': 'hi-IN',
            'te': 'te-IN',
            'ta': 'ta-IN',
            'ml': 'ml-IN',
            'kn': 'kn-IN',
            'en': 'en-US'
        };
        utterance.lang = langMap[AppState.ttsLanguage] || 'en-US';
        window.speechSynthesis.speak(utterance);
    },"""

    content = content.replace(old_speak, new_speak)

    # 7. Update updateGPSUIStatus() for permission denied handling
    old_gps_denied = """        if (status === "Permission Denied") {
            if (permInst) permInst.style.display = 'block';
            if (modalPermInst) modalPermInst.style.display = 'block';
            if (mobilePermInst) mobilePermInst.style.display = 'block';
        } else {
            if (permInst) permInst.style.display = 'none';
            if (modalPermInst) modalPermInst.style.display = 'none';
            if (mobilePermInst) mobilePermInst.style.display = 'none';
        }"""

    new_gps_denied = """        if (status === "Permission Denied") {
            if (permInst) permInst.style.display = 'block';
            if (modalPermInst) modalPermInst.style.display = 'block';
            if (mobilePermInst) mobilePermInst.style.display = 'block';
            this.updateGPSUIAddressDetails({ address: "Location Permission Required", city: "--", state: "--", country: "--" });
        } else {
            if (permInst) permInst.style.display = 'none';
            if (modalPermInst) modalPermInst.style.display = 'none';
            if (mobilePermInst) mobilePermInst.style.display = 'none';
        }"""
    content = content.replace(old_gps_denied, new_gps_denied)

    old_gps_text_blocks = """        } else {
            if (latEl && lngEl) {
                latEl.textContent = "Unavailable";
                lngEl.textContent = "Unavailable";
            }
            if (accEl) accEl.textContent = "--";
            if (mCoords) mCoords.textContent = "Unavailable";
            if (mPrecision) mPrecision.textContent = "Location access denied";
            if (mMapLink) {
                mMapLink.href = "#";
                mMapLink.textContent = "Unavailable";
            }
            if (mobileTicker) mobileTicker.textContent = "Unavailable";
            if (mobileAccEl) mobileAccEl.textContent = "--";
        }"""

    new_gps_text_blocks = """        } else {
            if (latEl && lngEl) {
                latEl.textContent = "Location Permission Required";
                lngEl.textContent = "Location Permission Required";
            }
            if (accEl) accEl.textContent = "--";
            if (mCoords) mCoords.textContent = "Location Permission Required";
            if (mPrecision) mPrecision.textContent = "Location Permission Required";
            if (mMapLink) {
                mMapLink.href = "#";
                mMapLink.textContent = "Location Permission Required";
            }
            if (mobileTicker) mobileTicker.textContent = "Location Permission Required";
            if (mobileAccEl) mobileAccEl.textContent = "--";
        }"""
    content = content.replace(old_gps_text_blocks, new_gps_text_blocks)

    # 8. Update updateTranslationResult() in signToText to use translations
    old_update_translation = """    updateTranslationResult(gesture, confidence) {
        AppState.currentDetectedGesture = gesture;
        AppState.currentConfidence = confidence;
        AppState.predictionLockActive = true;
        
        const textNode = document.getElementById('stt-output-text');
        const confidenceVal = document.getElementById('stt-confidence-value');
        const confidenceBar = document.getElementById('stt-confidence-bar');
        
        if (textNode) {
            textNode.innerHTML = `
                <div class="hud-indicator-lock" id="stt-hud-lock-text" style="color:var(--accent-red);">SIGNAL STABLE - TARGET LOCKED</div>
                <span class="gradient-text" style="font-size:34px; letter-spacing:1px; text-shadow:0 0 10px rgba(0,240,255,0.3);">${gesture}</span>
            `;
        }
        
        if (confidenceVal) confidenceVal.textContent = `${confidence}%`;
        if (confidenceBar) confidenceBar.style.width = `${confidence}%`;

        if (AppState.currentUser.accessibility_settings.voice_assistant) {
            accessibilityMode.speak(gesture);
        }"""

    new_update_translation = """    updateTranslationResult(gesture, confidence) {
        AppState.currentDetectedGesture = gesture;
        AppState.currentConfidence = confidence;
        AppState.predictionLockActive = true;
        
        const transGesture = translationSystem.getTranslation(gesture.toLowerCase());
        
        const textNode = document.getElementById('stt-output-text');
        const confidenceVal = document.getElementById('stt-confidence-value');
        const confidenceBar = document.getElementById('stt-confidence-bar');
        
        if (textNode) {
            textNode.innerHTML = `
                <div class="hud-indicator-lock" id="stt-hud-lock-text" style="color:var(--accent-red);">SIGNAL STABLE - TARGET LOCKED</div>
                <span class="gradient-text" style="font-size:34px; letter-spacing:1px; text-shadow:0 0 10px rgba(0,240,255,0.3);">${transGesture}</span>
            `;
        }
        
        if (confidenceVal) confidenceVal.textContent = `${confidence}%`;
        if (confidenceBar) confidenceBar.style.width = `${confidence}%`;

        if (AppState.currentUser.accessibility_settings.voice_assistant) {
            accessibilityMode.speak(transGesture);
        }"""
    content = content.replace(old_update_translation, new_update_translation)

    # Sync mobile output too
    old_mob_sync = """            if (mobOutput) {
                mobOutput.innerHTML = `
                    <div style="font-size:10px; color:var(--accent-red); font-weight:bold; letter-spacing:0.5px;">TARGET LOCKED</div>
                    <span style="color:var(--accent-cyan); font-weight:bold;">${gesture}</span>
                `;
            }"""

    new_mob_sync = """            if (mobOutput) {
                mobOutput.innerHTML = `
                    <div style="font-size:10px; color:var(--accent-red); font-weight:bold; letter-spacing:0.5px;">TARGET LOCKED</div>
                    <span style="color:var(--accent-cyan); font-weight:bold;">${transGesture}</span>
                `;
            }"""
    content = content.replace(old_mob_sync, new_mob_sync)

    # 9. Modify textToSign.tokenizeText() to support native languages
    old_tokenize = """    tokenizeText(text) {
        let normalized = text;
        const phraseMap = {
            'thank you': 'thank_you',
            'how are you': 'how_are_you',
            'good morning': 'good_morning',
            'good night': 'good_night',
            'my name is': 'my_name_is',
            'call police': 'call_police',
            'need doctor': 'need_doctor'
        };
        
        for (let key in phraseMap) {
            normalized = normalized.replace(new RegExp(key, 'g'), phraseMap[key]);
        }
        
        return normalized.split(/\s+/).filter(w => w.length > 0);
    },"""

    new_tokenize = """    tokenizeText(text) {
        let normalized = text.toLowerCase().trim();
        
        const inputTranslationMap = {
            // Telugu
            "నమస్కారం": "hello", "నమస్కారము": "hello", "హలో": "hello",
            "ధన్యవాదాలు": "thank_you", "ధన్యవాదములు": "thank_you",
            "సహాయం": "help", "సహాయము": "help",
            "అత్యవసర పరిస్థితి": "emergency", "అత్యవసర": "emergency",
            "శుభోదయం": "good_morning",
            "శుభ సాయంత్రం": "good_evening",
            "మీరు ఎలా ఉన్నారు": "how_are_you", "ఎలా ఉన్నారు": "how_are_you",
            "అవును": "yes",
            "కాదు": "no", "లేదు": "no",
            "బాగున్నాను": "fine",
            "ఆగండి": "stop", "ఆగు": "stop",
            "నీరు": "water", "నీళ్లు": "water",
            "ఆహారం": "food", "అన్నం": "food",
            "వైద్యుడు": "doctor", "డాక్టర్": "doctor",
            "ఆసుపత్రి": "hospital", "ಹಾಸ್ಪಿಟಲ್": "hospital",

            // Hindi
            "नमस्ते": "hello", "हेलो": "hello",
            "धन्यवाद": "thank_you", "शुक्रिया": "thank_you",
            "मदद": "help", "सहायता": "help",
            "आपातकाल": "emergency", "इमरजेंसी": "emergency",
            "शुभ प्रभात": "good_morning", "सुप्रभात": "good_morning",
            "शुभ संध्या": "good_evening",
            "आप कैसे हैं": "how_are_you", "कैसे हो": "how_are_you",
            "हाँ": "yes", "हा": "yes",
            "नहीं": "no", "ना": "no",
            "ठीक हूँ": "fine", "ठीक": "fine",
            "रुको": "stop", "बंद": "stop",
            "पानी": "water", "जल": "water",
            "भोजन": "food", "खाना": "food",
            "चिकित्सक": "doctor", "डॉक्टर": "doctor",
            "अस्पताल": "hospital", "हॉस्पिटल": "hospital",

            // Tamil
            "வணக்கம்": "hello", "ஹலோ": "hello",
            "நன்றி": "thank_you",
            "உதவி": "help",
            "அவசரகாலம்": "emergency", "அவசரம்": "emergency",
            "காலை வணக்கம்": "good_morning",
            "மாலை வணக்கம்": "good_evening",
            "எப்படி இருக்கிறீர்கள்": "how_are_you", "எப்படி இருக்கீங்க": "how_are_you",
            "ஆம்": "yes",
            "இல்லை": "no",
            "நலம்": "fine", "நல்லா இருக்கேன்": "fine",
            "நில்": "stop", "நிறுத்து": "stop",
            "தண்ணீர்": "water", "தண்ணி": "water",
            "உணవు": "food", "சாப்பாடு": "food",
            "மருத்துவர்": "doctor", "டாக்டர்": "doctor",
            "மருத்துவமனை": "hospital", "ஆஸ்பத்திரி": "hospital",

            // Malayalam
            "നമസ്കാരം": "hello", "ഹലോ": "hello",
            "നന്ദി": "thank_you",
            "സഹായം": "help",
            "അടിയന്തരാവസ്ഥ": "emergency", "എമർജൻസി": "emergency",
            "സുപ്രഭാതം": "good_morning",
            "ശുഭസന്ധ്യ": "good_evening",
            "സുഖമാണോ": "how_are_you", "എങ്ങനെയുണ്ട്": "how_are_you",
            "അതെ": "yes",
            "അല്ല": "no", "ഇല്ല": "no",
            "സുഖം": "fine", "സുഖമാണ്": "fine",
            "നിൽക്കൂ": "stop", "നിർത്തുക": "stop",
            "വെള്ളം": "water",
            "ഭക്ഷണം": "food",
            "ഡോക്ടർ": "doctor",
            "ആശുപത്രി": "hospital",

            // Kannada
            "ನಮಸ್ಕಾರ": "hello", "ಹಲೋ": "hello",
            "ಧನ್ಯವಾದಗಳು": "thank_you", "ಧನ್ಯವಾದ": "thank_you",
            "ಸಹಾಯ": "help",
            "ತುರ್ತು ಪರಿಸ್ಥಿತಿ": "emergency", "ತುರ್ತು": "emergency",
            "ಶುಭೋದಯ": "good_morning",
            "ಶುಭ ಸಂಜೆ": "good_evening",
            "ಹೇಗಿದ್ದೀರಾ": "how_are_you", "ನೀವು ಹೇಗಿದ್ದೀರಾ": "how_are_you",
            "ಹೌದು": "yes",
            "ಇಲ್ಲ": "no",
            "ಚೆನ್ನಾಗಿದ್ದೇನೆ": "fine", "ಚೆನ್ನಾಗಿದೆ": "fine",
            "ನಿಲ್ಲಿಸಿ": "stop", "ನಿಲ್ಲು": "stop",
            "ನೀರು": "water",
            "ಆಹಾರ": "food", "ಊಟ": "food",
            "ವೈದ್ಯರು": "doctor", "ಡಾಕ್ಟರ್": "doctor",
            "ಆಸ್ಪತ್ರೆ": "hospital"
        };

        // Replace multi-word phrases first
        for (let key in inputTranslationMap) {
            if (key.includes(' ') && normalized.includes(key)) {
                normalized = normalized.replace(new RegExp(key, 'g'), inputTranslationMap[key]);
            }
        }

        // Replace single-word phrases
        for (let key in inputTranslationMap) {
            if (!key.includes(' ') && normalized.includes(key)) {
                normalized = normalized.replace(new RegExp(key, 'g'), inputTranslationMap[key]);
            }
        }

        const phraseMap = {
            'thank you': 'thank_you',
            'how are you': 'how_are_you',
            'good morning': 'good_morning',
            'good night': 'good_night',
            'my name is': 'my_name_is',
            'call police': 'call_police',
            'need doctor': 'need_doctor'
        };
        
        for (let key in phraseMap) {
            normalized = normalized.replace(new RegExp(key, 'g'), phraseMap[key]);
        }
        
        return normalized.split(/\s+/).filter(w => w.length > 0);
    },"""
    content = content.replace(old_tokenize, new_tokenize)

    # 10. Translate playSignSequence words and captions
    old_play_sequence = """    async playSignSequence(words) {
        const speedMultiplier = 1.0 / AppState.ttsSpeedRate;
        const supportedPresets = [
            'hi', 'hello', 'thank_you', 'help', 'emergency', 'food', 'water',
            'good_morning', 'how_are_you', 'my_name_is', 'yes', 'no', 'stop',
            'ok', 'fine', 'please', 'sorry', 'good_night', 'love', 'friend',
            'need_doctor', 'call_police'
        ];
        
        for (let word of words) {
            let gesture = word;
            if (!supportedPresets.includes(gesture)) {
                await this.fingerspellWord(gesture);
                continue;
            }
            
            if (AppState.currentUser.accessibility_settings.voice_assistant) {
                accessibilityMode.speak(gesture.replace('_', ' '));
            }
            
            const captionText = gesture.toUpperCase().replace('_', ' ');
            this.showGestureCaption(captionText);"""

    new_play_sequence = """    async playSignSequence(words) {
        const speedMultiplier = 1.0 / AppState.ttsSpeedRate;
        const supportedPresets = [
            'hi', 'hello', 'thank_you', 'help', 'emergency', 'food', 'water',
            'good_morning', 'how_are_you', 'my_name_is', 'yes', 'no', 'stop',
            'ok', 'fine', 'please', 'sorry', 'good_night', 'love', 'friend',
            'need_doctor', 'call_police', 'good_evening', 'hospital', 'doctor'
        ];
        
        for (let word of words) {
            let gesture = word;
            if (gesture === 'doctor') gesture = 'need_doctor';
            if (!supportedPresets.includes(gesture)) {
                await this.fingerspellWord(gesture);
                continue;
            }
            
            const transWord = translationSystem.getTranslation(gesture.toLowerCase());
            
            if (AppState.currentUser.accessibility_settings.voice_assistant) {
                accessibilityMode.speak(transWord);
            }
            
            const captionText = transWord.toUpperCase();
            this.showGestureCaption(captionText);"""
    content = content.replace(old_play_sequence, new_play_sequence)

    # 11. Enhance runGeometricMathClassifier to support all 15 gestures
    old_classifier_body = """            // Classifier checks
            if (isOkSign) {
                detected = 'OK';
                conf = 98.8;
            } else if (isILY) {
                detected = 'Love';
                conf = 99.2;
            } else if (isPhoneShape) {
                detected = 'Emergency';
                conf = 97.4;
            } else if (isW) {
                detected = 'Water';
                conf = 98.9;
            } else if (isClustered) {
                detected = 'Food';
                conf = 96.5;
            } else if (isFriendSign) {
                detected = 'Friend';
                conf = 95.8;
            } else if (isFist) {
                if (isCircularMotion) {
                    detected = 'Sorry';
                    conf = 97.1;
                } else if (handSpeed > 10.0 || ySignChanges >= 2) {
                    detected = 'Yes';
                    conf = 96.4;
                } else {
                    detected = 'Yes';
                    conf = 98.2;
                }
            } else if (isThumbUp) {
                detected = 'Help';
                conf = 98.5;
            } else if (isIndexMiddleExt) {
                if (xSignChanges >= 2) {
                    detected = 'No';
                    conf = 98.7;
                } else {
                    detected = 'No';
                    conf = 96.2;
                }
            } else if (isOpenHand) {
                if (handSpeed > 17.0) {
                    detected = 'Emergency';
                    conf = Math.min(99.8, 86 + handSpeed * 0.75);
                } else if (isCircularMotion) {
                    detected = 'Please';
                    conf = 97.8;
                } else if (dy < -18 && Math.abs(dx) < 15) {
                    // Upward sweep from chin
                    detected = 'Thank You';
                    conf = 98.1;
                } else if (xSignChanges >= 2 && handSpeed > 6.0) {
                    detected = 'Hi';
                    conf = 97.6;
                } else if (landmarks[8].y > landmarks[0].y + 15) {
                    detected = 'Thank You';
                    conf = 96.8;
                } else if (indexMiddleTip > 0.65) {
                    detected = 'Fine';
                    conf = 97.4;
                } else {
                    detected = 'Hello';
                    conf = 98.9;
                }
            } else if (isCupped) {
                detected = 'Stop';
                conf = 95.5;
            }"""

    new_classifier_body = """            // Classifier checks (Upgraded gesture recognition supporting all 15 gestures)
            const isDoctor = indexRatio > 1.2 && middleRatio < 0.6 && ringRatio < 0.6 && pinkyRatio < 0.6;
            const isHospital = isIndexMiddleExt && handSpeed < 2.0;
            const isGoodMorning = isOpenHand && handSpeed > 3.0 && deltaY < -15;
            const isGoodEvening = isOpenHand && handSpeed > 3.0 && deltaY > 15;
            const isHowAreYou = isPhoneShape && handSpeed > 2.0 && Math.abs(deltaX) > 10;

            if (isOkSign) {
                detected = 'OK';
                conf = 98.8;
            } else if (isILY) {
                detected = 'Love';
                conf = 99.2;
            } else if (isHowAreYou) {
                detected = 'How Are You';
                conf = 97.5;
            } else if (isPhoneShape) {
                detected = 'Emergency';
                conf = 97.4;
            } else if (isW) {
                detected = 'Water';
                conf = 98.9;
            } else if (isClustered) {
                detected = 'Food';
                conf = 96.5;
            } else if (isFriendSign) {
                detected = 'Friend';
                conf = 95.8;
            } else if (isFist) {
                if (isCircularMotion) {
                    detected = 'Sorry';
                    conf = 97.1;
                } else {
                    detected = 'Yes';
                    conf = 98.2;
                }
            } else if (isDoctor) {
                detected = 'Doctor';
                conf = 96.5;
            } else if (isHospital) {
                detected = 'Hospital';
                conf = 95.9;
            } else if (isThumbUp) {
                detected = 'Help';
                conf = 98.5;
            } else if (isIndexMiddleExt) {
                detected = 'No';
                conf = 98.7;
            } else if (isGoodMorning) {
                detected = 'Good Morning';
                conf = 97.9;
            } else if (isGoodEvening) {
                detected = 'Good Evening';
                conf = 97.2;
            } else if (isOpenHand) {
                if (handSpeed > 17.0) {
                    detected = 'Emergency';
                    conf = Math.min(99.8, 86 + handSpeed * 0.75);
                } else if (isCircularMotion) {
                    detected = 'Please';
                    conf = 97.8;
                } else if (dy < -18 && Math.abs(dx) < 15) {
                    detected = 'Thank You';
                    conf = 98.1;
                } else if (xSignChanges >= 2 && handSpeed > 6.0) {
                    detected = 'Hi';
                    conf = 97.6;
                } else if (indexMiddleTip > 0.65) {
                    detected = 'Fine';
                    conf = 97.4;
                } else {
                    detected = 'Hello';
                    conf = 98.9;
                }
            } else if (isCupped) {
                detected = 'Stop';
                conf = 95.5;
            }"""
    content = content.replace(old_classifier_body, new_classifier_body)

    # 12. Modify appRouter handleHashChange to bypass login/landing views
    old_hash_handler = """    handleHashChange() {
        const hash = window.location.hash.slice(1) || 'landing';
        
        // Hide all major views
        const views = ['landing', 'auth', 'dashboard', 'mobile'];"""

    new_hash_handler = """    handleHashChange() {
        let hash = window.location.hash.slice(1) || 'dashboard';
        if (hash === 'landing' || hash === 'auth') {
            hash = 'dashboard';
            window.location.hash = 'dashboard';
        }
        
        // Hide all major views
        const views = ['landing', 'auth', 'dashboard', 'mobile'];"""
    content = content.replace(old_hash_handler, new_hash_handler)

    # Logout update
    old_logout = """    logout() {
        AppState.currentUser = null;
        this.navigate('landing');
    }"""
    new_logout = """    logout() {
        this.navigate('dashboard');
    }"""
    content = content.replace(old_logout, new_logout)

    # 13. DOMContentLoaded translations initialization & binding change
    old_dom_init = """    appRouter.init();
    authSystem.init();
    authSystem.syncUserState();

    dashboardNavigation.init();
    dashboardNavigation.startSystemMetricsMonitor();
    accessibilityMode.init();"""

    new_dom_init = """    appRouter.init();
    authSystem.init();
    authSystem.syncUserState();

    dashboardNavigation.init();
    dashboardNavigation.startSystemMetricsMonitor();
    accessibilityMode.init();
    
    // Initialize UI Translations
    translationSystem.translateUI();"""
    content = content.replace(old_dom_init, new_dom_init)

    old_lang_change = """        document.getElementById('topbar-lang').addEventListener('change', (e) => {
            AppState.ttsLanguage = e.target.value;
        });"""

    new_lang_change = """        document.getElementById('topbar-lang').addEventListener('change', (e) => {
            AppState.ttsLanguage = e.target.value;
            translationSystem.translateUI();
        });"""
    content = content.replace(old_lang_change, new_lang_change)

    # Translate SOS message payload
    old_generate_sos = """    generateSOSMessage() {
        const lat = AppState.latitude;
        const lng = AppState.longitude;
        const acc = AppState.gpsAccuracy;
        const latStr = lat !== undefined && lat !== null ? lat.toFixed(6) : "--";
        const lngStr = lng !== undefined && lng !== null ? lng.toFixed(6) : "--";
        const accStr = acc !== undefined && acc !== null ? `${acc.toFixed(1)}m` : "--";
        const mapsLink = lat !== undefined && lat !== null && lng !== undefined && lng !== null ? `https://www.google.com/maps?q=${lat.toFixed(6)},${lng.toFixed(6)}` : "https://www.google.com/maps";
        const ts = AppState.gpsTimestamp || new Date().toLocaleTimeString();
        
        return `🚨 EMERGENCY ALERT 🚨\\nUser needs immediate assistance.\\n\\nLatitude: ${latStr}\\nLongitude: ${lngStr}\\nAccuracy: ${accStr}\\n\\nLive Location:\\n${mapsLink}\\n\\nTimestamp: ${ts}`;
    },"""

    new_generate_sos = """    generateSOSMessage() {
        const lat = AppState.latitude;
        const lng = AppState.longitude;
        const acc = AppState.gpsAccuracy;
        const latStr = lat !== undefined && lat !== null ? lat.toFixed(6) : "--";
        const lngStr = lng !== undefined && lng !== null ? lng.toFixed(6) : "--";
        const accStr = acc !== undefined && acc !== null ? `${acc.toFixed(1)}m` : "--";
        const mapsLink = lat !== undefined && lat !== null && lng !== undefined && lng !== null ? `https://www.google.com/maps?q=${lat.toFixed(6)},${lng.toFixed(6)}` : "https://www.google.com/maps";
        const ts = AppState.gpsTimestamp || new Date().toLocaleTimeString();
        
        const lang = AppState.ttsLanguage || 'en';
        if (lang === 'te') {
            return `🚨 అత్యవసర అలర్ట్ 🚨\\nవినియోగదారునికి తక్షణ సహాయం అవసరం.\\n\\nఅక్షాంశం: ${latStr}\\nరేఖాంశం: ${lngStr}\\nఖచ్చితత్వం: ${accStr}\\n\\nలైవ్ లొకేషన్:\\n${mapsLink}\\n\\nసమయం: ${ts}`;
        } else if (lang === 'hi') {
            return `🚨 आपातकालीन चेतावनी 🚨\\nउपयोगकर्ता को तत्काल सहायता की आवश्यकता है।\\n\\nअक्षांश: ${latStr}\\nरेखांश: ${lngStr}\\nसटीकता: ${accStr}\\n\\nलाइव स्थान:\\n${mapsLink}\\n\\nसमय: ${ts}`;
        } else if (lang === 'ta') {
            return `🚨 அவசர எச்சரிக்கை 🚨\\nபயனருக்கு உடனடி உதவி தேவை.\\n\\nஅட்சரேகை: ${latStr}\\nதீர்க்கரேகை: ${lngStr}\\nதுல்லியம்: ${accStr}\\n\\nநேரடி இருப்பிடம்:\\n${mapsLink}\\n\\nநேரம்: ${ts}`;
        } else if (lang === 'ml') {
            return `🚨 അടിയന്തിര മുന്നറിയിപ്പ് 🚨\\nഉപയോക്താവിന് ഉടനടി സഹായം ആവശ്യമാണ്.\\n\\nഅക്ഷാംശം: ${latStr}\\nരേഖാംശം: ${lngStr}\\nകൃത്യത: ${accStr}\\n\\nതത്സമയ ലൊക്കേഷൻ:\\n${mapsLink}\\n\\nസമയം: ${ts}`;
        } else if (lang === 'kn') {
            return `🚨 ತುರ್ತು ಎಚ್ಚರಿಕೆ 🚨\\nಬಳಕೆದಾರರಿಗೆ ತಕ್ಷಣದ ಸಹಾಯದ ಅಗತ್ಯವಿದೆ.\\n\\nಅಕ್ಷಾಂಶ: ${latStr}\\nರೇಖಾಂಶ: ${lngStr}\\nನಿಖರತೆ: ${accStr}\\n\\nಲೈವ್ ಸ್ಥಳ:\\n${mapsLink}\\n\\nಸಮಯ: ${ts}`;
        }
        return `🚨 EMERGENCY ALERT 🚨\\nUser needs immediate assistance.\\n\\nLatitude: ${latStr}\\nLongitude: ${lngStr}\\nAccuracy: ${accStr}\\n\\nLive Location:\\n${mapsLink}\\n\\nTimestamp: ${ts}`;
    },"""
    content = content.replace(old_generate_sos, new_generate_sos)

    with open(path, 'w', encoding='utf-8') as f:
        f.write(content)
    print("Successfully patched js/script.js")

    # Sync to root script.js too
    root_path = r'c:\Users\USER\Desktop\PDD\script.js'
    shutil.copyfile(path, root_path)
    print("Successfully synchronized js/script.js with root script.js")

patch_index_html()
patch_js_script()
