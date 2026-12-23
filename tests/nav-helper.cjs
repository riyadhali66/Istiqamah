'use strict';
// 2.22.0: 4-tab dock (Today, Worship/tools, Progress, Settings) — no floating FAB/quick-menu.
// If a destination (e.g. reflections) lives inside Worship, open Worship first.
module.exports.navClick = async (page, id) => {
  // 2.31.1: an open dua fills the screen; close it first, as a user would with Back.
  for (let i = 0; i < 20 && await page.locator('details.dua-pick[open]').count(); i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(100); }
  const direct = page.locator(`[data-action="nav"][data-id="${id}"]:visible`);
  if (await direct.count()) await direct.first().click();
  else {
    await page.locator('[data-action="nav"][data-id="tools"]').first().click();
    const item = page.locator(`[data-action="nav"][data-id="${id}"]:visible`);
    await item.first().waitFor({ state: 'visible' });
    await item.first().click();
  }
  if (id === 'progress') await page.locator('#progress-qada').waitFor();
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
