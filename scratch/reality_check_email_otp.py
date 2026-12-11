from selenium import webdriver
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.common.by import By
import time
import os
import imaplib
import email
import re

def get_latest_otp_from_gmail(username, password):
    print("Connecting to Gmail IMAP to fetch real OTP email...")
    # Try multiple times since email delivery can take a few seconds
    for attempt in range(12):
        try:
            mail = imaplib.IMAP4_SSL("imap.gmail.com")
            mail.login(username, password)
            mail.select("inbox")
            
            # Search for emails from or to self with subject
            status, messages = mail.search(None, '(SUBJECT "SignVision AI - Security Verification OTP")')
            if status == "OK":
                mail_ids = messages[0].split()
                if mail_ids:
                    # Get the most recent one
                    latest_id = mail_ids[-1]
                    status, data = mail.fetch(latest_id, "(RFC822)")
                    if status == "OK":
                        raw_email = data[0][1]
                        msg = email.message_from_bytes(raw_email)
                        
                        # Extract body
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
                            # Delete the email so we keep the inbox clean
                            mail.store(latest_id, '+FLAGS', '\\Deleted')
                            mail.expunge()
                            mail.logout()
                            return otp
            mail.logout()
        except Exception as e:
            print(f"  IMAP check attempt {attempt+1} failed:", e)
        time.sleep(3)
    return None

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
    
    # 1. Clear session
    driver.get("http://localhost:3000/")
    driver.execute_script("localStorage.clear();")
    time.sleep(1.5)
    
    # 2. Navigate to login and select Email OTP mode
    print("Navigating to Login page...")
    driver.get("http://localhost:3000/#auth")
    time.sleep(2)
    
    print("Clicking Email OTP login panel...")
    email_panel_btn = driver.find_element(By.ID, "btn-show-email-login")
    driver.execute_script("arguments[0].click();", email_panel_btn)
    time.sleep(1.5)
    
    # 3. Enter email and trigger send
    email_user = "saikowshikr18@gmail.com"
    email_pass = "rqvpesdblrvyhpww"
    
    print(f"Entering email address: {email_user}")
    email_input = driver.find_element(By.ID, "email-otp-input")
    email_input.send_keys(email_user)
    
    print("Clicking Send OTP...")
    send_btn = driver.find_element(By.ID, "btn-send-email-otp")
    driver.execute_script("arguments[0].click();", send_btn)
    
    print("Waiting 10 seconds for email delivery...")
    time.sleep(10)
    
    # 4. Fetch the OTP dynamically
    otp = get_latest_otp_from_gmail(email_user, email_pass)
    if not otp:
        raise Exception("Failed to retrieve OTP code from Gmail mailbox.")
        
    # 5. Insert OTP digits
    print(f"Entering OTP digits into form...")
    otp_inputs = driver.find_elements(By.CLASS_NAME, "email-otp-digit")
    for idx, digit in enumerate(otp):
        otp_inputs[idx].send_keys(digit)
        
    # 6. Submit verification
    print("Submitting OTP verification...")
    verify_btn = driver.find_element(By.ID, "btn-verify-email-otp")
    driver.execute_script("arguments[0].click();", verify_btn)
    time.sleep(4)
    
    print(f"Current URL after verification: {driver.current_url}")
    if "dashboard" in driver.current_url:
        print("SUCCESS: Real Email OTP Authentication flow working successfully!")
    else:
        # Check if any alert popped up
        try:
            alert = driver.switch_to.alert
            print(f"Failed with alert dialog: {alert.text}")
            alert.accept()
        except Exception:
            pass
        raise Exception("Failed to log in: Not redirected to dashboard.")

except Exception as e:
    print("Exception during Email OTP verification execution:", e)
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
