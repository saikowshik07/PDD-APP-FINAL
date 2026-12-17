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

  async _selectPickerFile(filename) {
    let row = await this.byExactText(filename);
    if (!(await row.isDisplayed().catch(() => false))) {
      const target = await $(`android=new UiScrollable(new UiSelector().scrollable(true)).setMaxSearchSwipes(40).scrollIntoView(new UiSelector().text("${filename}"))`);
      await target.waitForDisplayed({ timeout: 6000 });
      await driver.pause(350);
      row = await this.byExactText(filename);
    }

    // DocumentsUI exposes clipped rows behind the toolbar and navigation bar.
    // Move the filename away from either edge before tapping its text.
    const { width, height } = await driver.getWindowSize();
    const { y } = await row.getLocation();
    if (y > height * 0.85 || y < height * 0.13) {
      await driver.execute('mobile: scrollGesture', {
        left: Math.floor(width * 0.2), top: Math.floor(height * 0.25),
        width: Math.floor(width * 0.6), height: Math.floor(height * 0.5),
        direction: y > height * 0.85 ? 'down' : 'up', percent: 0.5, speed: 1000
      });
      // RecyclerView reuses row objects after scrolling.
      await driver.pause(400);
      row = await this.byExactText(filename);
      await row.waitForDisplayed({ timeout: 5000 });
    }
    await row.click();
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
      await this._selectPickerFile(filename);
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
