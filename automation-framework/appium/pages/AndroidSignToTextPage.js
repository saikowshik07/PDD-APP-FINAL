const AndroidBasePage = require('./AndroidBasePage');

class AndroidSignToTextPage extends AndroidBasePage {
  async waitUntilLoaded() {
    await this.waitForText('Start Camera', 10000);
    await this.scrollToText('TRANSCRIPT');
    await this.waitForText('TRANSCRIPT', 10000);
  }

  async selectLanguage(lang) {
    await this.tapText(lang, 6000);
  }

  async switchCamera() {
    await this.tapDesc('Switch camera', 6000);
  }

  async tapTranscriptAction(label) {
    await this.tapText(label, 6000);
  }
}

module.exports = AndroidSignToTextPage;
