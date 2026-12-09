'use strict';
// 2.9.0: the ⊞ button opens the quick-tools menu; "All tools" inside it opens the Toolkit.
// Tests navigate through a visible dock button, or through the menu when there is none.
module.exports.navClick = async (page, id) => {
  const direct = page.locator(`[data-action="nav"][data-id="${id}"]:not(.quick-item):visible`);
  if (await direct.count()) return direct.first().click();
  await page.locator('[data-dash="quick"]').first().click();
  const item = page.locator(`#quick-menu.open [data-action="nav"][data-id="${id}"]`);
  await item.waitFor({ state: 'visible' });
  await item.click();
};

// 2.13.0: dhikr are chosen from the "Choose dhikr" sheet (no native dropdowns).
// '' picks the free counter through the Dhikr | Free switch.
module.exports.pickDhikr = async (page, id) => {
  if (!id) return page.locator('[data-tasbih-mode="free"]').click();
  if (!(await page.locator('#dhikr-picker[open]').count())) await page.locator('#main [data-picker-open]').first().click();
  await page.locator('#dhikr-picker[open]').waitFor();
  const card = page.locator(`#dhikr-picker [data-pick="${id}"]`);
  if (!(await card.count())) {
    if (await page.locator('#dhikr-search').inputValue()) await page.locator('#dhikr-search').fill('');
    await page.locator('#dhikr-picker [data-pick-cat="all"]').click();
  }
  await card.click();
  await page.waitForFunction(() => !document.querySelector('#dhikr-picker[open]'));
};
module.exports.openPicker = async (page) => {
  if (!(await page.locator('#dhikr-picker[open]').count())) await page.locator('#main [data-picker-open]').first().click();
  await page.locator('#dhikr-picker[open]').waitFor();
};
