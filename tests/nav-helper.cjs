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
