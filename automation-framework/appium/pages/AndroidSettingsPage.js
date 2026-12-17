const AndroidBasePage = require('./AndroidBasePage');

class AndroidSettingsPage extends AndroidBasePage {
  async waitUntilLoaded() {
    await this.waitForText('SAVE EMERGENCY CONTACT', 10000);
  }

  async saveEmergencyContact(name, phone) {
    await this.scrollToTop();
    await this.scrollToText('SAVE EMERGENCY CONTACT');
    const fields = await $$('android.widget.EditText');
    if (fields.length >= 2) {
      await fields[0].clearValue();
      await fields[0].setValue(name);
      await fields[1].clearValue();
      await fields[1].setValue(phone);
    }
    await this.hideKeyboardSafe();
    await this.tapText('SAVE EMERGENCY CONTACT', 6000);
  }
}

module.exports = AndroidSettingsPage;
