const AndroidBasePage = require('./AndroidBasePage');

class AndroidSignToTextPage extends AndroidBasePage {
  async waitUntilLoaded() {
    await this.waitForText('Start Camera', 10000);
    await this.scrollToText('TRANSCRIPT');
    await this.waitForText('TRANSCRIPT', 10000);
  }

  async selectLanguage(lang) {
    await this.tapExactText(lang, 6000);
  }

  async switchCamera() {
    await this.tapDesc('Switch camera', 6000);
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
      if (await this._tryClickPickerItem(filename)) {
        await this.waitForText('Start Camera', 10000);
        return;
      }

      const rootsBtn = await $('android=new UiSelector().descriptionContains("Show roots")');
      if (await rootsBtn.isDisplayed().catch(() => false)) {
        await rootsBtn.click();
        await driver.pause(700);
        const dl = await $('android=new UiSelector().textContains("Downloads")');
        if (await dl.isDisplayed().catch(() => false)) {
          await dl.click();
          await driver.pause(1000);
          await this._switchToListViewIfAvailable();
          if (await this._tryClickPickerItem(filename)) {
            await this.waitForText('Start Camera', 10000);
            return;
          }
          try {
            const dlScroll = await $(`android=new UiScrollable(new UiSelector().scrollable(true)).scrollIntoView(new UiSelector().textContains("${filename}"))`);
            if (await dlScroll.isDisplayed().catch(() => false)) {
              await dlScroll.click();
              await this.waitForText('Start Camera', 10000);
              return;
            }
          } catch {
            // Fall through to search bar if scrollIntoView misses
          }
        }
      }

      const searchBtn = await $('android=new UiSelector().descriptionContains("Search")');
      if (await searchBtn.isDisplayed().catch(() => false)) {
        await searchBtn.click();
        await driver.pause(600);
        let searchInput = await $('android=new UiSelector().resourceIdMatches(".*search_src_text.*")');
        if (!(await searchInput.isDisplayed().catch(() => false))) {
          searchInput = await $('android=new UiSelector().className("android.widget.AutoCompleteTextView")');
        }
        if (!(await searchInput.isDisplayed().catch(() => false))) {
          searchInput = await $('android=new UiSelector().className("android.widget.EditText")');
        }
        await searchInput.waitForDisplayed({ timeout: 5000 });
        await searchInput.setValue(filename);
        await this.hideKeyboardSafe();
        await driver.pause(1000);
        await this._switchToListViewIfAvailable();
        if (await this._tryClickPickerItem(filename)) {
          await this.waitForText('Start Camera', 10000);
          return;
        }
        const thumb = await $('android=new UiSelector().resourceIdMatches(".*icon_thumb.*")');
        if (await thumb.isDisplayed().catch(() => false)) {
          await thumb.click();
          await this.waitForText('Start Camera', 10000);
          return;
        }
      }

      const target = await $(`android=new UiScrollable(new UiSelector().scrollable(true)).scrollIntoView(new UiSelector().textContains("${filename}"))`);
      await target.waitForDisplayed({ timeout: 6000 });
      await target.click();
      await this.waitForText('Start Camera', 10000);
    } catch (err) {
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
