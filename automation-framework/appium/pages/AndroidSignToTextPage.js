const AndroidBasePage = require('./AndroidBasePage');

class AndroidSignToTextPage extends AndroidBasePage {
  async waitUntilLoaded() {
    await this.waitForText('Start Camera', 10000);
    await this.scrollToText('TRANSCRIPT');
    await this.waitForText('TRANSCRIPT', 10000);
  }

  async selectLanguage(lang) {
    await this.tapText(lang, 6000);
  }

  async switchCamera() {
    await this.tapDesc('Switch camera', 6000);
  }

  async tapTranscriptAction(label) {
    await this.tapText(label, 6000);
  }

  async uploadFixtureFile(filename) {
    await this.scrollToText('Upload Image');
    await this.tapText('Upload Image', 8000);
    await driver.pause(1500);

    const directItem = await $(`android=new UiSelector().className("android.widget.TextView").textContains("${filename}")`);
    if (await directItem.isDisplayed().catch(() => false)) {
      await directItem.click();
      await this.waitForText('Start Camera', 10000);
      return;
    }

    const rootsBtn = await $('android=new UiSelector().descriptionContains("Show roots")');
    if (await rootsBtn.isDisplayed().catch(() => false)) {
      await rootsBtn.click();
      await driver.pause(800);
      const dl = await $('android=new UiSelector().textContains("Downloads")');
      if (await dl.isDisplayed().catch(() => false)) {
        await dl.click();
        await driver.pause(1200);
      }
    }

    const afterDl = await $(`android=new UiSelector().className("android.widget.TextView").textContains("${filename}")`);
    if (await afterDl.isDisplayed().catch(() => false)) {
      await afterDl.click();
      await this.waitForText('Start Camera', 10000);
      return;
    }

    const searchBtn = await $('android=new UiSelector().descriptionContains("Search")');
    if (await searchBtn.isDisplayed().catch(() => false)) {
      await searchBtn.click();
      const searchInput = await $('android=new UiSelector().className("android.widget.EditText")');
      await searchInput.waitForDisplayed({ timeout: 5000 });
      await searchInput.setValue(filename);
      await driver.pause(1200);
      const match = await $(`android=new UiSelector().className("android.widget.TextView").textContains("${filename}")`);
      if (await match.isDisplayed().catch(() => false)) {
        await match.click();
        await this.waitForText('Start Camera', 10000);
        return;
      }
    }

    const target = await $(`android=new UiScrollable(new UiSelector().scrollable(true)).scrollIntoView(new UiSelector().textContains("${filename}"))`);
    await target.waitForDisplayed({ timeout: 8000 });
    await target.click();
    await this.waitForText('Start Camera', 10000);
  }
}

module.exports = AndroidSignToTextPage;
