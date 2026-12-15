const AndroidBasePage = require('./AndroidBasePage');

class AndroidSosPage extends AndroidBasePage {
  async waitUntilLoaded() {
    await this.waitForText('TEST mode prefix', 10000);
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
