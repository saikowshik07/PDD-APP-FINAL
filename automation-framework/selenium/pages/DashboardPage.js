const BasePage = require('./BasePage');

class DashboardPage extends BasePage {
  async waitUntilLoaded(expectedName) {
    if (expectedName) {
      await this.waitForBodyContains(`Hello, ${expectedName}`, 12000);
    } else {
      await this.waitForBodyContains('Sign to Text', 12000);
    }
  }

  async navigateTo(tabLabel) {
    await this.clickButtonContaining(tabLabel);
  }

  async logout() {
    await this.clickButtonContaining('Logout');
    await this.waitForBodyContains('Welcome Back', 8000);
  }
}

module.exports = DashboardPage;
