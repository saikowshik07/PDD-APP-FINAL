const BasePage = require('./BasePage');

class TextToSignPage extends BasePage {
  async waitUntilLoaded() {
    await this.waitForBodyContains('Phrase to Translate', 8000);
  }

  async selectLanguage(lang) {
    await this.clickButtonContaining(lang);
  }

  async translatePhrase(text) {
    await this.setValue('#tts-phrase-input', text);
    await this.clickButtonContaining('Translate');
  }

  async replay() {
    await this.clickButtonContaining('Replay');
  }

  async getCanvasRenderedPixelCount() {
    return this.driver.executeScript(`
      const c = document.querySelector('canvas');
      if (!c) return 0;
      const ctx = c.getContext('2d');
      const d = ctx.getImageData(0, 0, c.width, c.height).data;
      let count = 0;
      for (let i = 3; i < d.length; i += 16) if (d[i] > 0) count++;
      return count;
    `);
  }
}

module.exports = TextToSignPage;
