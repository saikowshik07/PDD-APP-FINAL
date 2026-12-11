from selenium import webdriver
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.support.ui import Select
from selenium.webdriver.common.by import By
import time
import os

driver = None
try:
    print("Initializing headless Chrome driver via Selenium...")
    chrome_options = Options()
    chrome_options.add_argument("--headless")
    chrome_options.add_argument("--window-size=1280,960")
    chrome_options.add_argument("--no-sandbox")
    chrome_options.add_argument("--disable-gpu")
    chrome_options.add_argument("--disable-dev-shm-usage")
    
    driver = webdriver.Chrome(options=chrome_options)
    
    # 1. Grant geolocation permissions
    driver.execute_cdp_cmd("Browser.grantPermissions", {
        "permissions": ["geolocation"]
    })
    
    # 2. Mock geolocation coordinates
    driver.execute_cdp_cmd("Emulation.setGeolocationOverride", {
        "latitude": 17.385044,
        "longitude": 78.486671,
        "accuracy": 15
    })
    
    # Clear session/localStorage first to ensure a clean test run
    driver.get("http://localhost:3000/")
    driver.execute_script("localStorage.clear();")
    time.sleep(1)

    # Test 1: Gated Redirect check
    print("Navigating to http://localhost:3000/#dashboard (should redirect)...")
    driver.get("http://localhost:3000/#dashboard")
    time.sleep(2)
    current_url = driver.current_url
    print(f"Current URL after navigating to gated dashboard: {current_url}")
    
    # Test 2: Registration or Login flow
    print("Attempting registration of presenter@gmail.com...")
    try:
        # Navigate to auth screen first
        driver.get("http://localhost:3000/#auth")
        time.sleep(2)
        
        print("Clicking Sign Up link...")
        link_to_reg = driver.find_element(By.ID, "link-to-register")
        driver.execute_script("arguments[0].click();", link_to_reg)
        time.sleep(1.5)
        
        print("Entering registration details...")
        driver.find_element(By.ID, "reg-name").send_keys("Authorized Presenter")
        driver.find_element(By.ID, "reg-email").send_keys("presenter@gmail.com")
        driver.find_element(By.ID, "reg-password").send_keys("Password123")
        
        print("Submitting registration...")
        reg_btn = driver.find_element(By.ID, "btn-register-submit")
        driver.execute_script("arguments[0].click();", reg_btn)
        time.sleep(4)
        
        # Handle registration alerts (e.g. if already registered)
        try:
            alert = driver.switch_to.alert
            print(f"Alert popped up during registration: {alert.text}")
            alert.accept()
            time.sleep(1.5)
        except Exception:
            pass
    except Exception as reg_err:
        print("Registration flow bypassed or failed:", reg_err)

    # If we are not on dashboard, perform explicit login
    if "dashboard" not in driver.current_url:
        print("Not on dashboard. Trying explicit login...")
        driver.get("http://localhost:3000/#auth")
        time.sleep(2)
        
        try:
            link_to_login = driver.find_element(By.ID, "link-to-login")
            driver.execute_script("arguments[0].click();", link_to_login)
            time.sleep(1.5)
        except Exception:
            pass
            
        print("Entering login credentials...")
        email_input = driver.find_element(By.ID, "login-email")
        password_input = driver.find_element(By.ID, "login-password")
        email_input.clear()
        email_input.send_keys("presenter@gmail.com")
        password_input.clear()
        password_input.send_keys("Password123")
        
        print("Clicking login submit...")
        login_btn = driver.find_element(By.ID, "btn-login-submit")
        driver.execute_script("arguments[0].click();", login_btn)
        time.sleep(5)
        
        # Handle login alerts
        try:
            alert = driver.switch_to.alert
            print(f"Alert popped up during login: {alert.text}")
            alert.accept()
            time.sleep(1)
        except Exception:
            pass

    print(f"Current URL: {driver.current_url}")
    
    output_dir = r"C:\Users\USER\Desktop\PDD"
    
    # Save English Dashboard screenshot
    print("Capturing English dashboard...")
    driver.save_screenshot(os.path.join(output_dir, "signvision_en.png"))
    
    # Navigate to Accessibility tab
    print("Navigating to Accessibility / SOS tab...")
    sos_tab = driver.find_element(By.CSS_SELECTOR, "li[data-subview='dash-accessibility']")
    driver.execute_script("arguments[0].click();", sos_tab)
    time.sleep(5) # Wait for reverse geocoding to resolve and populate fields
    
    # Read text inputs and console fields
    lat_val = driver.find_element(By.ID, "sos-lat-val").text
    lng_val = driver.find_element(By.ID, "sos-lng-val").text
    acc_val = driver.find_element(By.ID, "sos-accuracy-val").text
    addr_val = driver.find_element(By.ID, "sos-address-val").text
    city_val = driver.find_element(By.ID, "sos-city-val").text
    state_val = driver.find_element(By.ID, "sos-state-val").text
    country_val = driver.find_element(By.ID, "sos-country-val").text
    
    print(f"GPS UI Coordinates:")
    print(f"  Latitude Element: {lat_val}")
    print(f"  Longitude Element: {lng_val}")
    print(f"  Accuracy Element: {acc_val}")
    print(f"Geocoded Location details in UI:")
    print(f"  Resolved Address: {addr_val}")
    print(f"  Resolved City: {city_val}")
    print(f"  Resolved State: {state_val}")
    print(f"  Resolved Country: {country_val}")
    
    # Take screenshot for each language on the SOS subview
    languages = {
        'te': 'Telugu',
        'hi': 'Hindi',
        'ta': 'Tamil',
        'ml': 'Malayalam',
        'kn': 'Kannada'
    }
    
    for lang, name in languages.items():
        print(f"Selecting language: {name} ({lang})")
        select_el = Select(driver.find_element(By.ID, "topbar-lang"))
        select_el.select_by_value(lang)
        time.sleep(2) # wait for UI translation
        
        screenshot_path = os.path.join(output_dir, f"signvision_{lang}.png")
        driver.save_screenshot(screenshot_path)
        print(f"  Saved screenshot to {screenshot_path}")

    # Revert to English to verify SOS modal
    print("Reverting back to English for SOS modal test...")
    Select(driver.find_element(By.ID, "topbar-lang")).select_by_value('en')
    time.sleep(1.5)
    
    # Click Police Alert to trigger SOS modal
    print("Triggering emergency Police Alert SOS...")
    police_btn = driver.find_element(By.XPATH, "//button[contains(text(), 'Police Alert') or contains(@onclick, 'Call Police')]")
    driver.execute_script("arguments[0].click();", police_btn)
    time.sleep(3) # wait for modal dialog to open
    
    # Read modal details
    modal_coords = driver.find_element(By.ID, "sos-modal-coords").text
    modal_addr = driver.find_element(By.ID, "sos-modal-address-val").text
    modal_map_link = driver.find_element(By.ID, "sos-modal-map-link").get_attribute("href")
    
    print(f"Distress Modal UI Telemetry:")
    print(f"  Modal Coordinates: {modal_coords}")
    print(f"  Modal Address: {modal_addr}")
    print(f"  Modal Google Maps URL: {modal_map_link}")
    
    modal_screenshot = os.path.join(output_dir, "signvision_sos_modal.png")
    driver.save_screenshot(modal_screenshot)
    print(f"  Saved modal screenshot to {modal_screenshot}")
    
    # Test Logout flow
    print("Performing Logout...")
    logout_btn = driver.find_element(By.XPATH, "//a[@onclick='appRouter.logout()']")
    driver.execute_script("arguments[0].click();", logout_btn);
    time.sleep(2)
    print(f"Current URL after logout: {driver.current_url}")
    
    logout_screenshot = os.path.join(output_dir, "signvision_auth_logout.png")
    driver.save_screenshot(logout_screenshot)
    print(f"  Saved logout screenshot to {logout_screenshot}")

except Exception as e:
    print("Exception during reality check execution:", e)
    if driver:
        try:
            print("BROWSER CONSOLE LOGS ON EXCEPTION:")
            for log in driver.get_log('browser'):
                print("  ", log)
        except Exception as log_err:
            print("  Could not retrieve browser logs:", log_err)
finally:
    if driver:
        try:
            driver.quit()
        except Exception as q_err:
            print("Error closing driver:", q_err)
    print("Automation execution finished.")
