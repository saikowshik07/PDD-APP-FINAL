const { By } = require('selenium-webdriver');
const BasePage = require('./BasePage');

class SosPage extends BasePage {
  async waitUntilLoaded() {
    await this.waitForBodyContains('WhatsApp Emergency SOS', 8000);
  }

  async triggerWhatsAppDraft() {
    await this.driver.executeScript(`
      window.__qaOpenedUrls = [];
      window.open = (url) => { window.__qaOpenedUrls.push(String(url)); return { closed: false }; };
    `);
    await this.clickButtonContaining('OPEN WHATSAPP SOS');
    await this.driver.wait(
      async () => (await this.driver.executeScript('return (window.__qaOpenedUrls || []).length;')) > 0,
      8000
    );
    await this.waitForBodyContains('WhatsApp opened', 8000);
    return this.driver.executeScript('return window.__qaOpenedUrls || [];');
  }

  async addContact(name, phone) {
    await this.setValue('#sos-contact-name', name);
    await this.setValue('#sos-contact-phone', phone);
    await this.clickButtonContaining('Save Contact');
  }
}

module.exports = SosPage;
