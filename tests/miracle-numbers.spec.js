const { test, expect } = require('@playwright/test');

test.use({ serviceWorkers: 'block' });

// The counters once wrote 1,965 for the year 1965. The seen numbers are compared with the ones in the page itself.
for (const address of ['/miracles/', '/ar/miracles/', '/de/miracles/']) {
  test(`${address} writes years without a separator and large numbers with one`, async ({ page }, info) => {
    test.skip(info.project.name !== 'phone', 'the size of the window plays no part');
    await page.goto(address);
    const numbers = page.locator('[data-count]');
    await expect(numbers).toHaveCount(6);
    for (const number of await numbers.all()) {
      const { count, suffix = '' } = await number.evaluate(el => ({ ...el.dataset }));
      const year = !suffix && Number(count) > 1000;
      await number.scrollIntoViewIfNeeded();
      await expect(number).toHaveText(year ? count : Number(count).toLocaleString('en-US') + suffix);
    }
    expect(await numbers.evaluateAll(all => all.map(el => el.textContent))).toEqual(expect.arrayContaining(['1965', '1977', '1898', '29,680+']));
  });
}
