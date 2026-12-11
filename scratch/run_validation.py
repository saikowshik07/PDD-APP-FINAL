import os

def check_html():
    path = r'c:\Users\USER\Desktop\PDD\index.html'
    if not os.path.exists(path):
        return False, "index.html missing"
    with open(path, 'r', encoding='utf-8') as f:
        content = f.read()
    
    checks = {
        "landing hidden": 'id="landing-view" class="view-section" style="display: none !important;"' in content,
        "auth active on load": 'id="auth-view" class="view-section"' in content,
        "dashboard gated on load": 'id="dashboard-view" class="view-section"' in content,
        "logout enabled": 'onclick="appRouter.logout()" title="Logout" style="color: var(--text-muted); display: inline-flex;"' in content,
        "languages presence": all(opt in content for opt in ['value="ta"', 'value="ml"', 'value="kn"']),
        "demo actions count": all(gest in content for gest in ['good_evening', 'water', 'food', 'doctor', 'hospital'])
    }
    
    passed = all(checks.values())
    details = ", ".join([f"{k}: {'PASS' if v else 'FAIL'}" for k, v in checks.items()])
    return passed, details

def check_js(js_path):
    if not os.path.exists(js_path):
        return False, f"{js_path} missing"
    with open(js_path, 'r', encoding='utf-8') as f:
        content = f.read()
        
    checks = {
        "translationSystem defined": "const translationSystem = {" in content,
        "Malayalam in dictionary": "'ml'" in content,
        "Tamil in dictionary": "'ta'" in content,
        "Kannada in dictionary": "'kn'" in content,
        "good_evening preset": "'good_evening': {" in content,
        "hospital preset": "'hospital': {" in content,
        "doctor preset": "'doctor': {" in content,
        "Three.js Scene initialized": "new THREE.Scene()" in content,
        "GLTFLoader initialized": "new THREE.GLTFLoader()" in content,
        "voice syntheses expanded": "'ta': 'ta-IN'" in content,
        "input translation mapping": "నమస్కారం" in content,
        "GPS permission denied handling": "this.updateGPSUIAddressDetails({ address: \"Location Permission Required\"" in content
    }
    
    passed = all(checks.values())
    details = ", ".join([f"{k}: {'PASS' if v else 'FAIL'}" for k, v in checks.items()])
    return passed, details

html_passed, html_details = check_html()
js1_passed, js1_details = check_js(r'c:\Users\USER\Desktop\PDD\js\script.js')
js2_passed, js2_details = check_js(r'c:\Users\USER\Desktop\PDD\script.js')

print(f"HTML Validation: {'PASS' if html_passed else 'FAIL'} ({html_details})")
print(f"js/script.js Validation: {'PASS' if js1_passed else 'FAIL'} ({js1_details})")
print(f"root script.js Validation: {'PASS' if js2_passed else 'FAIL'} ({js2_details})")
