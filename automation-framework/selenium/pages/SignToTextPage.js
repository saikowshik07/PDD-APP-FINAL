const path = require('path');
const { By } = require('selenium-webdriver');
const BasePage = require('./BasePage');

class SignToTextPage extends BasePage {
  async waitUntilLoaded() {
    await this.waitForBodyContains('Editable Transcript', 8000);
  }

  async selectLanguage(lang) {
    await this.clickButtonContaining(lang);
  }

  async uploadSignImage(filePath) {
    const input = await this.driver.findElement(By.css('input[type="file"]'));
    await input.sendKeys(path.resolve(filePath));
  }

  async getTranscriptValue() {
    const box = await this.findVisible('#stt-transcript-box');
    return box.getAttribute('value');
  }

  async setTranscriptValue(value) {
    await this.setValue('#stt-transcript-box', value);
  }

  async clickAction(buttonLabel) {
    await this.clickButtonContaining(buttonLabel);
  }
}

module.exports = SignToTextPage;
