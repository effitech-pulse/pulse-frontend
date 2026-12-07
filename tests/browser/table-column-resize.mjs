import assert from 'node:assert/strict';
import {createRequire} from 'node:module';

const require = createRequire(import.meta.url);
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.TABLE_RESIZE_TEST_URL || 'http://127.0.0.1:5188';
const browser = await chromium.launch({
  headless: true,
  ...(process.env.CHROME_EXECUTABLE ? {executablePath: process.env.CHROME_EXECUTABLE} : {}),
});

async function geometry(page) {
  return page.locator('.pulse-table').evaluate(table => {
    const widths = (selector, visible = () => true) => Array.from(table.querySelectorAll(selector))
      .filter(visible).map(cell => cell.getBoundingClientRect().width);
    const notScrollbar = cell => !cell.classList.contains('ant-table-cell-scrollbar');
    return {
      titles: widths('.ant-table-thead tr:first-child th', notScrollbar),
      filters: widths('.ant-table-thead tr:nth-child(2) th', notScrollbar),
      values: widths('.ant-table-tbody tr.ant-table-row td').slice(0, 3),
    };
  });
}

function near(actual, expected, message) {
  assert.ok(Math.abs(actual - expected) <= 1, `${message}: ${actual} vs ${expected}`);
}

function aligned({titles, filters, values}) {
  assert.equal(titles.length, 3);
  assert.equal(filters.length, 3);
  assert.equal(values.length, 3);
  for (const [index, width] of titles.entries()) {
    near(filters[index], width, 'heading and filter widths');
    near(values[index], width, 'heading and body widths');
  }
}

async function drag(page, handle, delta) {
  await handle.scrollIntoViewIfNeeded();
  const box = await handle.boundingBox();
  assert.ok(box);
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + delta, y, {steps: 5});
  await page.mouse.up();
}

try {
  for (const server of [false, true]) {
    const page = await browser.newPage({viewport: {width: 1200, height: 800}, reducedMotion: 'reduce'});
    const errors = [];
    page.on('pageerror', error => errors.push(String(error)));
    await page.goto(`${base}/tests/browser/table-column-resize-harness.html${server ? '?server' : ''}`);
    await page.waitForLoadState('networkidle');
    const handle = page.getByRole('separator', {name: /Основание оценки/});
    const query = page.getByLabel('Условия выборки');
    const original = await geometry(page);
    aligned(original);
    await drag(page, handle, -90);
    // rc-table's fixed heading follows the body measurements from ResizeObserver.
    await page.waitForFunction(expected => {
      const heading = document.querySelector('[data-pulse-column-key="details"]');
      return Math.abs((heading?.getBoundingClientRect().width ?? 0) - expected) <= 1;
    }, original.titles[2] - 90);
    const afterDrag = await geometry(page);
    aligned(afterDrag);
    near(afterDrag.titles[0], original.titles[0], 'service column');
    near(afterDrag.titles[1], original.titles[1], 'adjacent data column');
    near(afterDrag.titles[2], original.titles[2] - 90, 'last flexible data column');
    assert.equal(await handle.evaluate(element => element === document.activeElement), true);
    assert.deepEqual(JSON.parse(await query.textContent()).sort, []);

    await handle.press('ArrowRight');
    await page.waitForFunction(previous => {
      const heading = document.querySelector('[data-pulse-column-key="details"]');
      return Math.abs((heading?.getBoundingClientRect().width ?? 0) - (previous + 16)) <= 1;
    }, afterDrag.titles[2]);
    const afterKey = await geometry(page);
    aligned(afterKey);
    assert.ok(afterKey.titles[2] > afterDrag.titles[2]);
    near(afterKey.titles[1], original.titles[1], 'keyboard leaves adjacent width unchanged');

    if (server) {
      await page.getByRole('button', {name: 'Далее', exact: true}).click();
      await page.getByText('Скважина 7', {exact: true}).waitFor();
      near((await geometry(page)).titles[2], afterKey.titles[2], 'server pagination');
      await page.getByRole('button', {name: 'Загрузка', exact: true}).click();
      near((await geometry(page)).titles[2], afterKey.titles[2], 'server loading');
      await page.getByRole('button', {name: 'Пустая выборка', exact: true}).click();
      near((await geometry(page)).titles[2], afterKey.titles[2], 'empty server page');
      await page.getByRole('button', {name: 'Загрузка', exact: true}).click();
      await page.getByRole('button', {name: 'Пустая выборка', exact: true}).click();
    }
    await page.getByRole('textbox', {name: 'Фильтр: Скважина', exact: true}).fill('7');
    near((await geometry(page)).titles[2], afterKey.titles[2], 'query change');
    aligned(await geometry(page));
    await drag(page, handle, -1000);
    await page.waitForFunction(() => document.querySelector('[data-pulse-column-key="details"]')?.getBoundingClientRect().width === 144);
    assert.equal(await handle.getAttribute('aria-valuenow'), '144');
    const nameHandle = page.getByRole('separator', {name: /Скважина/});
    await drag(page, nameHandle, 900);
    await page.waitForFunction(() => document.querySelector('[data-pulse-column-key="name"]')?.getBoundingClientRect().width === 800);
    assert.equal(await nameHandle.getAttribute('aria-valuenow'), '800');
    aligned(await geometry(page));
    assert.deepEqual(errors, []);
    await page.close();
  }
  for (const server of [false, true]) {
    const page = await browser.newPage({viewport: {width: 318, height: 800}, reducedMotion: 'reduce'});
    await page.goto(`${base}/tests/browser/table-column-resize-harness.html${server ? '?server' : ''}`);
    await page.waitForLoadState('networkidle');
    const sort = page.getByRole('button', {name: /^Основание оценки\. Без сортировки$/});
    const handle = page.getByRole('separator', {name: /Основание оценки/});
    await sort.focus();
    await page.keyboard.press('Tab');
    assert.equal(await handle.evaluate(element => element === document.activeElement), true);
    await page.keyboard.press('ArrowRight');
    await page.waitForFunction(() => {
      const handle = document.activeElement;
      const port = handle?.closest('.ant-table-header, .ant-table-content');
      if (!port || !handle.matches('[role="separator"]')) return false;
      const rect = handle.getBoundingClientRect();
      const left = port.getBoundingClientRect().left;
      return rect.left >= left - 1 && rect.right <= left + port.clientWidth + 1;
    });
    assert.ok(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
    await page.close();
  }
  for (const [pinned, width] of [['left', 580], ['right', 760]]) {
    const page = await browser.newPage({viewport: {width, height: 800}, reducedMotion: 'reduce'});
    await page.goto(`${base}/tests/browser/table-column-resize-harness.html?pinned=${pinned}`);
    await page.waitForLoadState('networkidle');
    const port = page.locator('.ant-table-content');
    const handle = page.getByRole('separator', {name: /Основание оценки/});
    const isUncovered = element => {
      const rect = element.getBoundingClientRect();
      return element.ownerDocument.elementFromPoint((rect.left + rect.right) / 2, (rect.top + rect.bottom) / 2) === element;
    };
    await page.getByRole('separator', {name: /Последняя колонка/}).focus();
    await port.evaluate((element, pinned) => { element.scrollLeft = pinned === 'left' ? element.scrollWidth : 0; }, pinned);
    assert.equal(await handle.evaluate(isUncovered), false, 'sticky column covers the middle grip before focus');
    await page.keyboard.press('Shift+Tab');
    assert.equal(await handle.evaluate(element => element === document.activeElement), true);
    assert.equal(await handle.evaluate(isUncovered), true, `focus reveals the grip behind the ${pinned} fixed heading`);
    const initial = Number(await handle.getAttribute('aria-valuenow'));
    await page.keyboard.press(pinned === 'left' ? 'ArrowLeft' : 'ArrowRight');
    await page.waitForFunction(() => {
      const active = document.activeElement;
      if (!active?.matches('[role="separator"]')) return false;
      const rect = active.getBoundingClientRect();
      return document.elementFromPoint((rect.left + rect.right) / 2, (rect.top + rect.bottom) / 2) === active;
    });
    assert.equal(Number(await handle.getAttribute('aria-valuenow')), initial + (pinned === 'left' ? -16 : 16));
    await page.close();
  }
  console.log('PASS: local and server column resizing, aligned title/filter/body, stable neighbors, keyboard focus beside fixed columns, and server page/loading/empty state');
} finally {
  await browser.close();
}
