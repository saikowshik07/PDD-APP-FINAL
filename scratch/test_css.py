from selenium import webdriver
from selenium.webdriver.chrome.options import Options
import time
import json

opt = Options()
opt.add_argument('--headless=new')
opt.add_argument('--no-sandbox')
opt.add_argument('--remote-debugging-port=9222')
driver = webdriver.Chrome(options=opt)
try:
    driver.get('http://localhost:3000/')
    time.sleep(4)
    driver.find_element('id', 'login-email').send_keys('saikowshikr18@gmail.com')
    driver.find_element('id', 'login-password').send_keys('Password123')
    login_btn = driver.find_element('id', 'btn-login-submit')
    driver.execute_script("arguments[0].click();", login_btn)
    time.sleep(3)
    
    # Click logout
    logout_btn = driver.find_element('xpath', '//a[@onclick="appRouter.logout()"]')
    driver.execute_script("arguments[0].click();", logout_btn)
    time.sleep(2)
    
    res = driver.execute_script("""
        const auth = document.getElementById('auth-view');
        const dash = document.getElementById('dashboard-view');
        return {
            auth: {
                classList: Array.from(auth.classList),
                display: window.getComputedStyle(auth).display,
                opacity: window.getComputedStyle(auth).opacity,
                visibility: window.getComputedStyle(auth).visibility
            },
            dash: {
                classList: Array.from(dash.classList),
                display: window.getComputedStyle(dash).display,
                opacity: window.getComputedStyle(dash).opacity,
                visibility: window.getComputedStyle(dash).visibility
            }
        };
    """)
    print(json.dumps(res, indent=2))
finally:
    driver.quit()
