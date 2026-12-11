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
    
    print("Navigating to http://localhost:3000/#dashboard...")
    driver.get("http://localhost:3000/#dashboard")
    time.sleep(8) # Wait for page loader and geolocation watch success callback
    
    # Create output dir
    output_dir = r"C:\Users\USER\Desktop\PDD"
    os.makedirs(output_dir, exist_ok=True)
    
    # Take screenshot of English dashboard
    print("Capturing English dashboard...")
    driver.save_screenshot(os.path.join(output_dir, "signvision_en.png"))
    
    # Click to open SOS console / subview first to let it refresh
    print("Navigating to Accessibility / SOS tab...")
    sos_tab = driver.find_element(By.CSS_SELECTOR, "li[data-subview='dash-accessibility']")
    driver.execute_script("arguments[0].click();", sos_tab)
    time.sleep(4) # Wait for reverse geocoding to resolve and populate fields
    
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

except Exception as e:
    print("Exception during reality check execution:", e)
finally:
    if driver:
        try:
            driver.quit()
        except Exception as q_err:
            print("Error closing driver:", q_err)
    print("Automation execution finished.")
