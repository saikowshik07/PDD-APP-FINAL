const AndroidBasePage = require('./AndroidBasePage');

class AndroidAuthPage extends AndroidBasePage {
  async waitUntilLoaded() {
    await this.dismissSystemDialogsIfPresent();
    await this.waitForText('Welcome Back', 20000);
  }

  async switchToCreateAccount() {
    await this.hideKeyboardSafe();
    await this.scrollToTop();
    if (await this.isTextVisible('Create Account', 1200)) return;
    await this.tapText("Don't have an account", 8000);
    await this.scrollToTop();
    await this.waitForText('Create Account', 8000);
  }

  async switchToLogin() {
    await this.hideKeyboardSafe();
    await this.scrollToTop();
    if (await this.isTextVisible('Welcome Back', 1200)) return;
    await this.tapText('Already have an account', 8000);
    await this.scrollToTop();
    await this.waitForText('Welcome Back', 8000);
  }

  async login(email, password) {
    const fields = await $$('android.widget.EditText');
    if (fields.length >= 2) {
      await fields[0].clearValue();
      await fields[0].setValue(email);
      await fields[1].clearValue();
      await fields[1].setValue(password);
    }
    await this.hideKeyboardSafe();
    await this.tapExactText('LOGIN', 8000);
  }

  async register({ name, email, password, userTypeLabel = 'General Public' }) {
    await this.switchToCreateAccount();
    const fields = await $$('android.widget.EditText');
    if (fields.length >= 3) {
      await fields[0].clearValue();
      await fields[0].setValue(name);
      await fields[1].clearValue();
      await fields[1].setValue(email);
      await fields[2].clearValue();
      await fields[2].setValue(password);
    }
    await this.hideKeyboardSafe();
    await this.scrollToText(userTypeLabel);
    await this.tapText(userTypeLabel, 8000);
    await this.scrollToExactText('CREATE ACCOUNT');
    await this.tapExactText('CREATE ACCOUNT', 8000);
  }
}

module.exports = AndroidAuthPage;
