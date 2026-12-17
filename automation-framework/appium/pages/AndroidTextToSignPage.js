const AndroidBasePage = require('./AndroidBasePage');

class AndroidTextToSignPage extends AndroidBasePage {
  async waitUntilLoaded() {
    await this.waitForText('PHRASE TO TRANSLATE', 10000);
  }

  async selectLanguage(lang) {
    await this.scrollToTop();
    await this.scrollToText(lang);
    await this.tapExactText(lang, 6000);
  }

  async translatePhrase(phrase) {
    await this.scrollToTop();
    await this.scrollToText('PHRASE TO TRANSLATE');
    const input = await $('android.widget.EditText');
    await input.waitForDisplayed({ timeout: 8000 });
    await input.clearValue();
    await input.setValue(phrase);
    await this.hideKeyboardSafe();
    await this.tapExactText('TRANSLATE', 6000);
  }
}

module.exports = AndroidTextToSignPage;
