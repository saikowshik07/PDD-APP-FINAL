const { By } = require('selenium-webdriver');
const BasePage = require('./BasePage');

class SettingsPage extends BasePage {
  async waitUntilLoaded() {
    await this.waitForBodyContains('Emergency SOS Contact', 8000);
  }

  async saveEmergencyContact(name, phone) {
    await this.setValue('#set-sos-name', name);
    await this.setValue('#set-sos-phone', phone);
    await this.clickButtonContaining('Save Emergency Contact');
    await this.waitForBodyContains(`Emergency contact saved: ${phone}`, 8000);
  }

  async toggleLargeText() {
    const checkbox = await this.driver.findElement(
      By.xpath("//span[contains(., 'Enlarge typography text')]/following-sibling::input")
    );
    await this.driver.executeScript('arguments[0].click();', checkbox);
    await this.clickButtonContaining('Save Preferences');
    await this.waitForBodyContains('Profile and accessibility preferences saved.', 8000);
  }
}

module.exports = SettingsPage;
