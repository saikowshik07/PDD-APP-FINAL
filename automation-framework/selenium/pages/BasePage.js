const fs = require('fs');
const path = require('path');
const { By, Key, until } = require('selenium-webdriver');
const { SCREENSHOTS_DIR, ensureDirs } = require('../../utils/resultStore');

class BasePage {
  constructor(driver, baseUrl = 'http://localhost:5000') {
    this.driver = driver;
    this.baseUrl = baseUrl;
  }

  async open(urlPath = '/') {
    await this.driver.get(`${this.baseUrl}${urlPath}`);
  }

  async bodyText() {
    const body = await this.driver.findElement(By.tagName('body'));
    return body.getText();
  }

  async waitForBodyContains(text, timeoutMs = 10000) {
    await this.driver.wait(async () => {
      const content = await this.bodyText();
      return content.toLowerCase().includes(String(text).toLowerCase());
    }, timeoutMs, `Timed out waiting for text "${text}"`);
  }

  async findVisible(cssSelector, timeoutMs = 8000) {
    const el = await this.driver.wait(until.elementLocated(By.css(cssSelector)), timeoutMs);
    await this.driver.wait(until.elementIsVisible(el), timeoutMs);
    return el;
  }

  async clickButtonContaining(text, timeoutMs = 8000) {
    await this.driver.wait(async () => {
      const clicked = await this.driver.executeScript(
        `const els = Array.from(document.querySelectorAll('button, a, [role="tab"]'));
         const match = (e) => (e.innerText || '').trim().toLowerCase().includes(arguments[0].toLowerCase());
         const target = els.find((e) => match(e) && e.offsetParent !== null) || els.find(match);
         if (!target) return false;
         target.click();
         return true;`,
        text
      );
      return Boolean(clicked);
    }, timeoutMs, `Could not find clickable element containing "${text}"`);
  }

  async setValue(cssSelector, value) {
    const el = await this.findVisible(cssSelector);
    await el.click();
    await el.sendKeys(Key.CONTROL, 'a');
    await el.sendKeys(Key.BACK_SPACE);
    if (value !== '') {
      await el.sendKeys(value);
    }
  }

  async captureScreenshot(testCaseId) {
    ensureDirs();
    const outPath = path.join(SCREENSHOTS_DIR, `${testCaseId}.png`);
    const b64 = await this.driver.takeScreenshot();
    fs.writeFileSync(outPath, b64, 'base64');
    return outPath;
  }
}

module.exports = BasePage;
