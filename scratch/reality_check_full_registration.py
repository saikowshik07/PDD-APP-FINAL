import os
import re
import sys
import json
import time
import email
import imaplib
from selenium import webdriver
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.support.ui import Select
from selenium.webdriver.common.by import By

def clean_database():
    print("Cleaning database/db.json to remove previous test entries...")
    db_path = r'c:\Users\USER\Desktop\PDD\database\db.json'
    if os.path.exists(db_path):
        with open(db_path, 'r', encoding='utf-8') as f:
            data = json.load(f)
        # Filter out saikowshikr18@gmail.com
        data['users'] = [u for u in data['users'] if u['email'] != 'saikowshikr18@gmail.com']
        data['emergencyLogs'] = []
        with open(db_path, 'w', encoding='utf-8') as f:
            json.dump(data, f, indent=2)
        print("Database cleaned successfully.")
    else:
        print("Database file does not exist.")

def get_latest_otp_from_gmail(username, password, subject_keyword):
    print(f"Connecting to Gmail IMAP to fetch OTP email with subject '{subject_keyword}'...")
    for attempt in range(15):
        try:
            mail = imaplib.IMAP4_SSL("imap.gmail.com")
            mail.login(username, password)
            mail.select("inbox")
            
            search_query = f'(SUBJECT "{subject_keyword}")'
            status, messages = mail.search(None, search_query)
            if status == "OK":
                mail_ids = messages[0].split()
                if mail_ids:
                    latest_id = mail_ids[-1]
                    status, data = mail.fetch(latest_id, "(RFC822)")
                    if status == "OK":
                        raw_email = data[0][1]
                        msg = email.message_from_bytes(raw_email)
                        
                        body = ""
                        if msg.is_multipart():
                            for part in msg.walk():
                                content_type = part.get_content_type()
                                if content_type == "text/plain" or content_type == "text/html":
                                    body += part.get_payload(decode=True).decode()
                        else:
                            body = msg.get_payload(decode=True).decode()
                            
                        # Find 4-digit code in the body
                        match = re.search(r'\b\d{4}\b', body)
                        if match:
                            otp = match.group(0)
                            print(f"Successfully retrieved OTP: {otp}")
                            # Clean up email
                            mail.store(latest_id, '+FLAGS', '\\Deleted')
                            mail.expunge()
                            mail.logout()
                            return otp
            mail.logout()
        except Exception as e:
            print(f"  IMAP check attempt {attempt+1} failed:", e)
        time.sleep(3)
    return None

def main():
    sys.stdout.reconfigure(encoding='utf-8')
    clean_database()
    
    email_user = "saikowshikr18@gmail.com"
    email_pass = "rqvpesdblrvyhpww"
    
    driver = None
    try:
        print("Initializing headless Chrome driver via Selenium...")
        chrome_options = Options()
        chrome_options.add_argument("--headless=new")
        chrome_options.add_argument("--window-size=1280,960")
        chrome_options.add_argument("--no-sandbox")
        chrome_options.add_argument("--disable-gpu")
        chrome_options.add_argument("--disable-dev-shm-usage")
        chrome_options.add_argument("--remote-debugging-port=9222")
        
        driver = webdriver.Chrome(options=chrome_options)
        
        # 1. First-time user opens the app
        print("Opening the application at http://localhost:3000/...")
        driver.get("http://localhost:3000/")
        time.sleep(2)
        driver.execute_script("localStorage.clear();")
        driver.refresh()
        time.sleep(2)
        
        # Override geolocation APIs inside the browser to mock high-accuracy GPS behavior
        print("Mocking geolocation APIs inside browser context...")
        driver.execute_script("""
            navigator.geolocation.getCurrentPosition = function(success, error, options) {
                console.log("[Selenium Geolocation Mock] getCurrentPosition called");
                setTimeout(() => {
                    success({
                        coords: {
                            latitude: 17.385044,
                            longitude: 78.486671,
                            accuracy: 15
                        },
                        timestamp: Date.now()
                    });
                }, 50);
            };
            navigator.geolocation.watchPosition = function(success, error, options) {
                console.log("[Selenium Geolocation Mock] watchPosition called");
                const intervalId = setInterval(() => {
                    success({
                        coords: {
                            latitude: 17.385044,
                            longitude: 78.486671,
                            accuracy: 15
                        },
                        timestamp: Date.now()
                    });
                }, 1000);
                return intervalId;
            };
            navigator.geolocation.clearWatch = function(watchId) {
                console.log("[Selenium Geolocation Mock] clearWatch called for id:", watchId);
                clearInterval(watchId);
            };
        """)
        
        # 2. Login/Register page must appear automatically
        current_url = driver.current_url
        print(f"Current URL (should be auth view): {current_url}")
        if "auth" not in current_url:
            raise Exception("Application did not redirect to auth view automatically.")
        
        # Click Sign Up to open register panel
        print("Switching to Registration panel...")
        link_to_reg = driver.find_element(By.ID, "link-to-register")
        driver.execute_script("arguments[0].click();", link_to_reg)
        time.sleep(1.5)
        
        # 3. Enter Gmail address & details
        print("Filling Registration details...")
        driver.find_element(By.ID, "reg-name").send_keys("Saikowshikr")
        driver.find_element(By.ID, "reg-email").send_keys(email_user)
        
        # Click Send OTP
        print("Clicking Send Verification OTP...")
        send_otp_btn = driver.find_element(By.ID, "btn-register-submit")
        driver.execute_script("arguments[0].click();", send_otp_btn)
        
        print("Waiting 10 seconds for email delivery...")
        time.sleep(10)
        
        # 4 & 5. Fetch OTP sent to entered Gmail address
        otp = get_latest_otp_from_gmail(email_user, email_pass, "SignVision AI - Registration Verification OTP")
        if not otp:
            raise Exception("Failed to retrieve Registration OTP from Gmail mailbox.")
            
        # 6. Enter the OTP
        print(f"Entering OTP digits: {otp}")
        otp_inputs = driver.find_elements(By.CLASS_NAME, "reg-otp-digit")
        for idx, digit in enumerate(otp):
            otp_inputs[idx].send_keys(digit)
            
        # 7. Verify the OTP
        print("Submitting OTP verification...")
        verify_btn = driver.find_element(By.ID, "btn-verify-reg-otp")
        driver.execute_script("arguments[0].click();", verify_btn)
        time.sleep(2)
        
        # 8. Create a password
        print("Entering new password...")
        pwd_input = driver.find_element(By.ID, "reg-password-setup")
        pwd_input.send_keys("Password123")
        
        # 9. Save permanently and 10. Login automatically
        print("Completing Registration...")
        complete_btn = driver.find_element(By.ID, "btn-complete-registration")
        driver.execute_script("arguments[0].click();", complete_btn)
        time.sleep(4)
        
        print(f"Current URL after complete: {driver.current_url}")
        if "dashboard" not in driver.current_url:
            raise Exception("Registration failed: Not logged in automatically to dashboard.")
        print("SUCCESS: Registered and logged in automatically!")
        
        # Verify user saved permanently in DB
        with open(r'c:\Users\USER\Desktop\PDD\database\db.json', 'r', encoding='utf-8') as f:
            db_data = json.load(f)
        saved_user = next((u for u in db_data['users'] if u['email'] == email_user), None)
        if not saved_user:
            raise Exception("User not permanently saved in the database.")
        print("SUCCESS: Saved permanently in the database.")
        
        # 14. Verify language switching
        languages = {
            'te': 'Telugu',
            'hi': 'Hindi',
            'ta': 'Tamil',
            'ml': 'Malayalam',
            'kn': 'Kannada'
        }
        for lang, name in languages.items():
            print(f"Switching language to {name} ({lang})...")
            select_el = Select(driver.find_element(By.ID, "topbar-lang"))
            select_el.select_by_value(lang)
            time.sleep(2)
            # Confirm dropdown value is set
            val = select_el.first_selected_option.get_attribute("value")
            if val != lang:
                raise Exception(f"Language dropdown value not set to {lang}")
            print(f"  Successfully switched to {name}!")
            
        # Revert to English
        print("Reverting back to English...")
        Select(driver.find_element(By.ID, "topbar-lang")).select_by_value('en')
        time.sleep(1.5)
        
        # Navigate to Accessibility tab
        print("Navigating to Accessibility / SOS tab...")
        sos_tab = driver.find_element(By.CSS_SELECTOR, "li[data-subview='dash-accessibility']")
        driver.execute_script("arguments[0].click();", sos_tab)
        time.sleep(4)
        
        # Verify GPS Live location
        lat_val = driver.find_element(By.ID, "sos-lat-val").text
        lng_val = driver.find_element(By.ID, "sos-lng-val").text
        addr_val = driver.find_element(By.ID, "sos-address-val").text
        print(f"GPS Telemetry Resolved:")
        print(f"  Latitude: {lat_val}")
        print(f"  Longitude: {lng_val}")
        print(f"  Address: {addr_val}")
        if not lat_val or lat_val == "0.0000" or not addr_val or addr_val == "Location Permission Required":
            raise Exception("GPS location did not resolve successfully.")
            
        # Trigger SOS alert
        print("Triggering emergency Police Alert SOS...")
        police_btn = driver.find_element(By.XPATH, "//button[contains(text(), 'Police Alert') or contains(@onclick, 'Call Police')]")
        driver.execute_script("arguments[0].click();", police_btn)
        
        # Wait up to 10 seconds for modal UI coordinates and address to resolve
        print("Waiting for SOS modal coordinates and address to resolve...")
        modal_coords = ""
        modal_addr = ""
        modal_map_link = ""
        for i in range(12):
            time.sleep(1)
            modal_coords = driver.find_element(By.ID, "sos-modal-coords").text
            modal_addr = driver.find_element(By.ID, "sos-modal-address-val").text
            modal_map_link = driver.find_element(By.ID, "sos-modal-map-link").get_attribute("href")
            if modal_coords and "Acquiring" not in modal_coords and modal_addr and modal_addr != "--":
                break
                
        print(f"Distress Modal UI Telemetry Resolved:")
        print(f"  Modal Coordinates: {modal_coords}")
        print(f"  Modal Address: {modal_addr}")
        print(f"  Modal Maps Link: {modal_map_link}")
        if not modal_coords or "Acquiring" in modal_coords or not modal_map_link or "maps" not in modal_map_link:
            raise Exception("SOS distress modal telemetry failed to resolve in time.")
            
        # Close modal
        print("Closing the SOS modal...")
        close_modal_btn = driver.find_element(By.XPATH, "//button[contains(text(), 'CANCEL') or contains(@onclick, 'cancelSOSAlert')]")
        driver.execute_script("arguments[0].click();", close_modal_btn)
        time.sleep(2)
        
        # 11. On future visits, user logs in using Gmail + Password
        print("Logging out to test future visit login...")
        logout_btn = driver.find_element(By.XPATH, "//a[@onclick='appRouter.logout()']")
        driver.execute_script("arguments[0].click();", logout_btn)
        time.sleep(2)
        
        url_after_logout = driver.current_url
        print(f"Current URL after logout: {url_after_logout}")
        
        # Check if auth-view is active in DOM
        auth_view_active = driver.execute_script("return document.getElementById('auth-view').classList.contains('active');")
        print(f"Is auth-view active: {auth_view_active}")
        
        # Check visibility of form panels
        login_display = driver.execute_script("return document.getElementById('login-form-panel').style.display;")
        reg_display = driver.execute_script("return document.getElementById('register-form-panel').style.display;")
        print(f"login-form-panel style.display: '{login_display}'")
        print(f"register-form-panel style.display: '{reg_display}'")
        
        print("Attempting login with Gmail + Password...")
        email_input = driver.find_element(By.ID, "login-email")
        password_input = driver.find_element(By.ID, "login-password")
        
        print("Entering credentials...")
        email_input.clear()
        email_input.send_keys(email_user)
        password_input.clear()
        password_input.send_keys("Password123")
        
        login_btn = driver.find_element(By.ID, "btn-login-submit")
        driver.execute_script("arguments[0].click();", login_btn)
        time.sleep(4)
        
        print(f"Current URL after login: {driver.current_url}")
        if "dashboard" not in driver.current_url:
            raise Exception("Login failed: Not logged in with password.")
        print("SUCCESS: Logged in using Gmail + Password on future visit!")
        
    except Exception as e:
        print("Exception during complete E2E execution:", e)
        if driver:
            try:
                print("BROWSER CONSOLE LOGS ON EXCEPTION:")
                for log in driver.get_log('browser'):
                    print("  ", log)
            except Exception:
                pass
        sys.exit(1)
    finally:
        if driver:
            driver.quit()
        print("E2E Test Execution finished.")

if __name__ == '__main__':
    main()
