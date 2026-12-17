const path = require('path');
const { SCREENSHOTS_DIR, ensureDirs } = require('../../utils/resultStore');

class AndroidBasePage {
  byTextContains(text) {
    return $(`android=new UiSelector().textContains("${text}")`);
  }

  byExactText(text) {
    return $(`android=new UiSelector().text("${text}")`);
  }

  async tapExactText(text, timeout = 10000) {
    let el = await this.byExactText(text);
    const visible = await el.isDisplayed().catch(() => false);
    if (!visible) {
      await this.scrollToExactText(text);
      el = await this.byExactText(text);
    }
    await el.waitForDisplayed({ timeout });
    await el.click();
  }

  async scrollToExactText(text) {
    try {
      const ui = `new UiScrollable(new UiSelector().scrollable(true)).scrollIntoView(new UiSelector().text("${text}"))`;
      const el = await $(`android=${ui}`);
      if (await el.isDisplayed().catch(() => false)) return el;
    } catch {
      // Fallback to manual downward/upward sweep
    }
    return this.byExactText(text);
  }

  async scrollToTop() {
    try {
      const topUi = 'new UiScrollable(new UiSelector().scrollable(true)).scrollToBeginning(6)';
      await $(`android=${topUi}`);
    } catch {
      // Ignore if screen is not scrollable or already at top
    }
  }

  async findSwitchAtInstance(instanceIndex = 0) {
    let el = await $(`android=new UiSelector().checkable(true).instance(${instanceIndex})`);
    if (await el.isDisplayed().catch(() => false)) return el;
    el = await $(`android=new UiSelector().className("android.widget.Switch").instance(${instanceIndex})`);
    return el;
  }

  async findSwitchByLabel(label, fallbackInstance = 0) {
    await this.scrollToText(label);
    const xpaths = [
      `(//android.widget.TextView[contains(@text,"${label}")]/following::*[@checkable="true"])[1]`,
      `(//android.widget.TextView[contains(@text,"${label}")]/following::android.widget.Switch)[1]`,
      `(//*[@checkable="true"])[${fallbackInstance + 1}]`
    ];
    for (const xp of xpaths) {
      const el = await $(xp);
      if (await el.isDisplayed().catch(() => false)) return el;
    }
    return this.findSwitchAtInstance(fallbackInstance);
  }

  byDesc(desc) {
    return $(`~${desc}`);
  }

  async hideKeyboardSafe() {
    try {
      await driver.hideKeyboard();
    } catch {
      // Ignore if keyboard already hidden
    }
  }

  async scrollToText(text) {
    try {
      const ui = `new UiScrollable(new UiSelector().scrollable(true)).scrollIntoView(new UiSelector().textContains("${text}"))`;
      const el = await $(`android=${ui}`);
      if (await el.isDisplayed().catch(() => false)) return el;
    } catch {
      // Try scrolling back to top for elements above the viewport
    }
    try {
      const topUi = `new UiScrollable(new UiSelector().scrollable(true)).scrollToBeginning(4)`;
      await $(`android=${topUi}`).catch(() => {});
      const el = await this.byTextContains(text);
      if (await el.isDisplayed().catch(() => false)) return el;
    } catch {
      // Fallback to raw selector
    }
    return this.byTextContains(text);
  }

  async dismissSystemDialogsIfPresent() {
    for (let i = 0; i < 2; i += 1) {
      if (await this.isTextVisible('Wait', 1500)) {
        try {
          await this.tapText('Wait', 2000);
        } catch {
          // Ignore
        }
      } else {
        break;
      }
    }
  }

  async waitForText(text, timeout = 12000) {
    const el = await this.byTextContains(text);
    await el.waitForDisplayed({ timeout });
    return el;
  }

  async tapText(text, timeout = 10000) {
    let el = await this.byTextContains(text);
    const visible = await el.isDisplayed().catch(() => false);
    if (!visible) {
      el = await this.scrollToText(text);
    }
    await el.waitForDisplayed({ timeout });
    await el.click();
  }

  async tapDesc(desc, timeout = 10000) {
    const el = await this.byDesc(desc);
    await el.waitForDisplayed({ timeout });
    await el.click();
  }

  async isTextVisible(text, timeout = 3000) {
    try {
      const el = await this.byTextContains(text);
      await el.waitForDisplayed({ timeout });
      return true;
    } catch {
      return false;
    }
  }

  async saveFailureScreenshot(testCaseId) {
    ensureDirs();
    const outPath = path.join(SCREENSHOTS_DIR, `${testCaseId}.png`);
    await browser.saveScreenshot(outPath);
    return outPath;
  }
}

module.exports = AndroidBasePage;
