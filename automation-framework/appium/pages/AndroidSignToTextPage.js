const AndroidBasePage = require('./AndroidBasePage');

class AndroidSignToTextPage extends AndroidBasePage {
  async waitUntilLoaded() {
    await this.scrollToTop();
    await $('android=new UiSelector().textMatches("(Start|Stop) Camera")').waitForDisplayed({ timeout: 10000 });
    await this.scrollToText('TRANSCRIPT');
    await this.waitForText('TRANSCRIPT', 10000);
  }

  async selectLanguage(lang) {
    await this.tapExactText(lang, 6000);
  }

  async switchCamera() {
    await this.scrollToTop();
    await this.tapDesc('Switch camera', 6000);
    await this.scrollToText('Camera');
  }

  async tapTranscriptAction(label) {
    await this.tapExactText(label, 6000);
  }

  async _tryClickPickerItem(filename) {
    const byText = await $(`android=new UiSelector().textContains("${filename}")`);
    if (await byText.isDisplayed().catch(() => false)) {
      await byText.click();
      return true;
    }
    const byDesc = await $(`android=new UiSelector().descriptionContains("${filename}")`);
    if (await byDesc.isDisplayed().catch(() => false)) {
      await byDesc.click();
      return true;
    }
    return false;
  }

  async _switchToListViewIfAvailable() {
    const listBtn = await $('android=new UiSelector().descriptionContains("List view")');
    if (await listBtn.isDisplayed().catch(() => false)) {
      await listBtn.click();
      await driver.pause(600);
    }
  }

  async uploadFixtureFile(filename) {
    await this.scrollToExactText('Upload Image');
    await this.tapExactText('Upload Image', 8000);
    await driver.pause(1200);

    try {
      await this._switchToListViewIfAvailable();
      // DocumentsUI remembers the last directory. Always select by filename,
      // never by the first thumbnail or by a suggested search result.
      const inDownloads = await this.isTextVisible('Downloads', 800);
      const roots = await $('android=new UiSelector().descriptionContains("Show roots")');
      if (!inDownloads && await roots.isDisplayed().catch(() => false)) {
        await roots.click();
        await driver.pause(500);
        await this.tapExactText('Downloads', 6000);
        await driver.pause(500);
        await this._switchToListViewIfAvailable();
      }
      if (!(await this._tryClickPickerItem(filename))) {
        const target = await $(`android=new UiScrollable(new UiSelector().scrollable(true)).setMaxSearchSwipes(40).scrollIntoView(new UiSelector().text("${filename}"))`);
        await target.waitForDisplayed({ timeout: 6000 });
        // RecyclerView can rebind rows after a scroll. Resolve the exact name again.
        await driver.pause(350);
        await this.tapExactText(filename, 5000);
      }
      await driver.waitUntil(async () => (await driver.getCurrentPackage()) === 'com.example.signvisionai',
        { timeout: 6000, timeoutMsg: 'DocumentsUI did not return ' + filename });
      await this.waitForText('Start Camera', 10000);
    } catch (err) {
      await driver.saveScreenshot(require('path').join(require('../../utils/resultStore').SCREENSHOTS_DIR, 'picker-' + filename + '.png')).catch(() => {});
      // Recover out of system picker so remaining suite cases are not stranded
      for (let i = 0; i < 3; i += 1) {
        if (await this.isTextVisible('Start Camera', 1000)) break;
        await driver.back().catch(() => {});
        await driver.pause(500);
      }
      throw err;
    }
  }
}

module.exports = AndroidSignToTextPage;
