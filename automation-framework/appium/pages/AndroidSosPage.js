const AndroidBasePage = require('./AndroidBasePage');

class AndroidSosPage extends AndroidBasePage {
  async waitUntilLoaded() {
    await this.waitForText('TEST mode prefix', 10000);
  }

  async deleteContact(name) {
    const label = `Delete ${name}`;
    const selector = `new UiSelector().description("${label}")`;
    const button = await $(`android=new UiScrollable(new UiSelector().scrollable(true)).scrollIntoView(${selector})`);
    await button.waitForDisplayed({ timeout: 6000 });
    await button.click();
    await this.byDesc(label).waitForDisplayed({ timeout: 8000, reverse: true });
  }

  async openAddContactDialog() {
    await this.scrollToText('SOS RECIPIENT CONTACTS');
    await this.tapDesc('Add Contact', 8000);
    await this.waitForText('Add Emergency Contact', 6000);
  }

  async saveDialogContact(name, phone) {
    const fields = await $$('android.widget.EditText');
    if (fields.length >= 2) {
      await fields[0].setValue(name);
      await fields[1].setValue(phone);
    }
    await this.hideKeyboardSafe();
    await this.tapText('SAVE', 5000);
  }
}

module.exports = AndroidSosPage;
