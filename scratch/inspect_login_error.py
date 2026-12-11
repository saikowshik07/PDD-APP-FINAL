import sys
import time
import json
import os
from selenium import webdriver
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.support.ui import Select
from selenium.webdriver.common.by import By

def main():
    sys.stdout.reconfigure(encoding='utf-8')
    email_user = "saikowshikr18@gmail.com"
    
    driver = None
    try:
        chrome_options = Options()
        chrome_options.add_argument("--headless=new")
        chrome_options.add_argument("--window-size=1280,960")
        chrome_options.add_argument("--no-sandbox")
        chrome_options.add_argument("--disable-gpu")
        chrome_options.add_argument("--disable-dev-shm-usage")
        chrome_options.add_argument("--remote-debugging-port=9222")
        
        driver = webdriver.Chrome(options=chrome_options)
        
        # Open app
        print("Opening app...")
        driver.get("http://localhost:3000/")
        time.sleep(2)
        driver.execute_script("localStorage.clear();")
        driver.refresh()
        time.sleep(2)
        
        # Geolocation override
        driver.execute_script("""
            navigator.geolocation.getCurrentPosition = function(success, error, options) {
                success({ coords: { latitude: 17.385044, longitude: 78.486671, accuracy: 15 }, timestamp: Date.now() });
            };
            navigator.geolocation.watchPosition = function(success, error, options) {
                const id = setInterval(() => {
                    success({ coords: { latitude: 17.385044, longitude: 78.486671, accuracy: 15 }, timestamp: Date.now() });
                }, 1000);
                return id;
            };
        """)
        
        # Login
        print("Logging in...")
        email_input = driver.find_element(By.ID, "login-email")
        password_input = driver.find_element(By.ID, "login-password")
        email_input.send_keys(email_user)
        password_input.send_keys("Password123")
        driver.find_element(By.ID, "btn-login-submit").click()
        time.sleep(3)
        
        # Navigate to Accessibility tab to load SOS
        print("Going to Accessibility...")
        driver.find_element(By.CSS_SELECTOR, "li[data-subview='dash-accessibility']").click()
        time.sleep(4)
        
        # Trigger SOS modal
        print("Triggering SOS...")
        police_btn = driver.find_element(By.XPATH, "//button[contains(text(), 'Police Alert') or contains(@onclick, 'Call Police')]")
        driver.execute_script("arguments[0].click();", police_btn)
        time.sleep(2)
        
        # Close SOS modal
        print("Closing SOS...")
        close_modal_btn = driver.find_element(By.XPATH, "//button[contains(text(), 'CANCEL') or contains(@onclick, 'cancelSOSAlert')]")
        driver.execute_script("arguments[0].click();", close_modal_btn)
        time.sleep(1)
        
        # Logout
        print("Logging out...")
        logout_btn = driver.find_element(By.XPATH, "//a[@onclick='appRouter.logout()']")
        driver.execute_script("arguments[0].click();", logout_btn)
        time.sleep(2)
        
        # DIAGNOSTIC CHECKS ON LOGIN EMAIL ELEMENT
        print("=== DIAGNOSTIC CHECKS ON #login-email ===")
        
        diagnostics = driver.execute_script("""
            const el = document.getElementById('login-email');
            if (!el) return { error: "login-email element not found" };
            
            const rect = el.getBoundingClientRect();
            const computedStyle = window.getComputedStyle(el);
            
            const centerX = rect.left + rect.width / 2;
            const centerY = rect.top + rect.height / 2;
            const elementAtPoint = document.elementFromPoint(centerX, centerY);
            
            // Check modal overlays
            const sosModal = document.getElementById('sos-alert-modal');
            const contactModal = document.getElementById('add-contact-modal');
            
            return {
                id: el.id,
                tagName: el.tagName,
                offsetWidth: el.offsetWidth,
                offsetHeight: el.offsetHeight,
                rect: { left: rect.left, top: rect.top, width: rect.width, height: rect.height },
                display: computedStyle.display,
                visibility: computedStyle.visibility,
                opacity: computedStyle.opacity,
                zIndex: computedStyle.zIndex,
                pointerEvents: computedStyle.pointerEvents,
                disabled: el.disabled,
                readOnly: el.readOnly,
                elementAtPoint: elementAtPoint ? {
                    id: elementAtPoint.id,
                    tagName: elementAtPoint.tagName,
                    className: elementAtPoint.className,
                    idAttr: elementAtPoint.id,
                    outerHTML: elementAtPoint.outerHTML.slice(0, 300)
                } : null,
                sosModalDisplay: sosModal ? sosModal.style.display : null,
                sosModalComputedDisplay: sosModal ? window.getComputedStyle(sosModal).display : null,
                contactModalDisplay: contactModal ? contactModal.style.display : null,
                bodyClassList: Array.from(document.body.classList),
                hash: window.location.hash
            };
        """)
        
        print(json.dumps(diagnostics, indent=2))
        
    except Exception as e:
        print("Exception during diagnostics run:", e)
    finally:
        if driver:
            driver.quit()

if __name__ == '__main__':
    main()
