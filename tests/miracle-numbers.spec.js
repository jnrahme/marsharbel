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

// Search and answer engines may read the page without running a script. A zero there would say that no miracle was accepted.
for (const address of ['/miracles/', '/ar/miracles/', '/de/miracles/']) {
  test(`${address} holds the true numbers without any script`, async ({ request }, info) => {
    test.skip(info.project.name !== 'phone', 'the size of the window plays no part');
    const html = await (await request.get(address)).text();
    const numbers = [...html.matchAll(/data-count="(\d+)"[^>]*>([^<]*)</g)];
    expect(numbers).toHaveLength(6);
    for (const [, count, seen] of numbers) expect(seen.replace(/\D/g, '')).toBe(count);
  });
}
