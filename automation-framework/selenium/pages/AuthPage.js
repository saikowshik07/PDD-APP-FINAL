const { By } = require('selenium-webdriver');
const BasePage = require('./BasePage');

class AuthPage extends BasePage {
  async waitUntilReady() {
    await this.waitForBodyContains('Welcome Back', 10000);
  }

  async switchToLogin() {
    await this.clickButtonContaining('Login');
    await this.findVisible('#login-email');
  }

  async switchToRegister() {
    await this.clickButtonContaining('Create Account');
    await this.findVisible('#reg-name');
  }

  async submitForm() {
    const btn = await this.findVisible('button[type="submit"]');
    await btn.click();
  }

  async login(email, password) {
    await this.setValue('#login-email', email);
    await this.setValue('#login-password', password);
    await this.submitForm();
  }

  async toggleLoginPasswordVisibility() {
    const btn = await this.driver.findElement(By.xpath("//input[@id='login-password']/following-sibling::button"));
    await btn.click();
    return this.driver.findElement(By.id('login-password')).getAttribute('type');
  }

  async register({ name, email, password, confirmPassword, userType = 'public_user' }) {
    await this.switchToRegister();
    await this.setValue('#reg-name', name);
    await this.setValue('#reg-email', email);
    await this.setValue('#reg-password', password);
    await this.setValue('#reg-confirm', confirmPassword);
    const radio = await this.driver.findElement(By.css(`input[name="reg_user_type"][value="${userType}"]`));
    await this.driver.executeScript('arguments[0].click();', radio);
    await this.submitForm();
  }

  async getAlertText() {
    const el = await this.findVisible('.sv-alert-error', 8000);
    return el.getText();
  }
}

module.exports = AuthPage;
