const AndroidBasePage = require('./AndroidBasePage');

class AndroidDashboardPage extends AndroidBasePage {
  async waitUntilHomeLoaded() {
    await this.waitForText('RECENT TRANSLATIONS', 15000);
  }

  async openTab(tabDescOrText) {
    try {
      await this.tapDesc(tabDescOrText, 4000);
    } catch {
      await this.tapText(tabDescOrText, 6000);
    }
  }

  async logout() {
    await this.tapDesc('Logout', 8000);
    await this.waitForText('Welcome Back', 10000);
  }
}

module.exports = AndroidDashboardPage;
