// The list of what a folder holds, on the folder's own page, as a reader sees it.
//
// check-folder.py reads the generated HTML. This check builds a small site and
// looks at it in a browser:
//
//   - a folder with pages only shows rows over the full width of the page: the
//     icon, the name and, starting at the same place in every row, the
//     description. The whole row is one link. The text of the folder starts
//     where the list starts;
//   - a folder with folders that hold pages shows the entries at the left and
//     the pages of one folder at the right. The first folder is open; a click
//     on another folder, or the space bar on it, shows its pages instead,
//     without leaving the page. A click on a page at the left opens it;
//   - the pane has the name of its folder, a link to the folder's own page at
//     its right end, and the pages below; a folder in it that holds pages
//     shows how many, and a click opens that folder's page;
//   - the entries keep their height when the pane is higher than their list;
//   - coming back to the page shows the folder that was chosen;
//   - the words can be read on what is painted behind them (4.5:1 or more);
//   - on a narrow screen the pages of the open folder stand below its entry,
//     and nothing is wider than the screen;
//   - without JavaScript every folder shows its pages below its entry, and its
//     entry is a link to its page.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { chromium } = require(process.env.LEAFY_PLAYWRIGHT || 'playwright');

const theme = path.resolve(__dirname, '..');
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'leafy-folder-'));
const output = path.join(work, 'public');
const origin = 'https://leafy.test';
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff': 'font/woff', '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json' };

function write(name, front, body = 'Text.') {
  const file = path.join(work, 'content', name);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(front) + '\n' + body + '\n');
}
write('_index.md', { title: 'Home' });
// Pages only. One description needs more than one line, and one page has none (the start of its text is shown).
write('flat/_index.md', { title: 'Flat', weight: 1 }, 'Text of flat.');
write('flat/a.md', { title: 'Row a', weight: 1, description: 'About a.', params: { icon: 'code' } });
write('flat/b.md', { title: 'Row b with a name that is long enough to need more than one line in the column of the names', weight: 2, description: ('A description that goes on and on. ').repeat(8), params: { icon: 'link' } });
write('flat/c.md', { title: 'Row c', weight: 3 }, 'Start of c.');
write('flat/d.md', { title: 'Row d', weight: 4, description: 'About d.', params: { badge: 'NEW' } });
// Folders that hold pages. The first holds more rows than there are entries: its pane is higher than the list.
write('deep/_index.md', { title: 'Deep', weight: 2 }, '');
write('deep/one/_index.md', { title: 'Folder one', weight: 1, params: { icon: 'code' } });
for (const [n, name] of ['p', 'q', 'r', 's', 't', 'u', 'v'].entries()) write('deep/one/' + name + '.md', { title: 'Page ' + name, weight: n + 1 });
write('deep/one/more/_index.md', { title: 'More', weight: 4 });
for (const name of ['w', 'x', 'y', 'z']) write('deep/one/more/' + name + '.md', { title: 'Deep ' + name });
write('deep/two/_index.md', { title: 'Folder two', weight: 2, params: { icon: 'database' } });
write('deep/two/only.md', { title: 'Only', weight: 1 });
write('deep/three/_index.md', { title: 'Folder three with a name that is rather long for the column', weight: 3 });
write('deep/three/p.md', { title: 'A page of the third folder', weight: 1 });
write('deep/page.md', { title: 'Page of deep', weight: 4, params: { icon: 'link' } });
fs.writeFileSync(path.join(work, 'hugo.json'), JSON.stringify({
  baseURL: origin + '/', title: 'Folder', theme: path.basename(theme), themesDir: path.dirname(theme),
  params: { fonts: { google: false } }
}));

// What a reader sees of the list.
const read = () => {
  const paint = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const behind = element => {
    const layers = [];
    for (let node = element; node; node = node.parentElement) {
      const color = getComputedStyle(node).backgroundColor;
      if (color !== 'rgba(0, 0, 0, 0)') layers.unshift(color);
    }
    paint.globalAlpha = 1; paint.fillStyle = '#fff'; paint.fillRect(0, 0, 1, 1);
    for (const color of layers) { paint.fillStyle = color; paint.fillRect(0, 0, 1, 1); }
    return [...paint.getImageData(0, 0, 1, 1).data].slice(0, 3);
  };
  const over = (color, background) => {
    paint.globalAlpha = 1; paint.fillStyle = 'rgb(' + background.join(',') + ')'; paint.fillRect(0, 0, 1, 1);
    paint.fillStyle = color; paint.fillRect(0, 0, 1, 1);
    return [...paint.getImageData(0, 0, 1, 1).data].slice(0, 3);
  };
  const luminance = rgb => {
    const [r, g, b] = rgb.map(v => v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrast = element => {
    const background = behind(element);
    const [dark, light] = [luminance(over(getComputedStyle(element).color, background)), luminance(background)].sort((a, b) => a - b);
    return +((light + 0.05) / (dark + 0.05)).toFixed(2);
  };
  const box = element => { const r = element.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height, middle: r.top + r.height / 2 }; };
  // Where the words of an element start: the box of its text, not of the element.
  const words = element => { const range = document.createRange(); range.selectNodeContents(element); return box(range); };
  const center = element => { const r = element.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  const shown = element => !!element && element.getClientRects().length > 0 && getComputedStyle(element).visibility !== 'hidden';
  const link = a => {
    const name = a.querySelector('.folder-name'), icon = a.querySelector('.folder-icon'), description = a.querySelector('.folder-description');
    const count = a.querySelector('.folder-count'), chevron = a.querySelector('.folder-chevron');
    return {
      href: a.getAttribute('href'), box: box(a), point: center(a), name: name.textContent.trim(), words: words(name), icon: box(icon),
      description: description ? words(description) : null, count: count ? { text: count.textContent.trim(), box: box(count), contrast: contrast(count) } : null,
      chevron: chevron ? box(chevron) : null, color: behind(a).join(','), ink: getComputedStyle(a).color,
      role: a.getAttribute('role'), expanded: a.getAttribute('aria-expanded'), controls: a.getAttribute('aria-controls'),
      contrast: Math.min(contrast(name), description ? contrast(description) : 99)
    };
  };
  const content = document.querySelector('.folder'), text = document.querySelector('.article-main .prose p');
  return {
    width: document.documentElement.clientWidth, overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    page: behind(document.body).join(','), path: location.pathname + location.hash,
    container: box(document.querySelector('.page-shell')), folder: content ? box(content) : null, text: text ? words(text) : null,
    rows: [...document.querySelectorAll('.folder-row')].map(row => ({ ...link(row), line: parseFloat(getComputedStyle(row.parentElement).borderBottomWidth), links: row.parentElement.querySelectorAll('a').length })),
    items: [...document.querySelectorAll('.folder-item')].map(item => {
      const pane = item.querySelector('.folder-pane'), title = pane && pane.querySelector('.folder-pane-title'), opener = pane && pane.querySelector('.folder-open'), label = pane && pane.querySelector('.folder-pane-label');
      return {
        entry: link(item.querySelector('.folder-entry')), open: item.classList.contains('is-open'),
        pane: pane && shown(pane) ? {
          id: pane.id, box: box(pane), title: { text: title.textContent.trim(), box: box(title), words: words(title), contrast: contrast(title) },
          opener: { href: opener.getAttribute('href'), box: box(opener), point: center(opener), contrast: contrast(opener) },
          label: { box: box(label), contrast: contrast(label) },
          links: [...pane.querySelectorAll('.folder-pane-link')].map(a => ({ ...link(a), line: parseFloat(getComputedStyle(a.parentElement).borderBottomWidth) }))
        } : null
      };
    })
  };
};

const near = (a, b, about, tolerance = 1) => assert(Math.abs(a - b) <= tolerance, about + ': ' + a + ' and ' + b);

(async () => {
  let browser;
  try {
    execFileSync(process.env.LEAFY_HUGO || 'hugo', ['--source', work, '--cacheDir', path.join(work, 'cache'), '--minify', '--panicOnWarning'], { stdio: 'pipe' });
    browser = await chromium.launch(process.env.LEAFY_BROWSER ? { executablePath: process.env.LEAFY_BROWSER } : {});
    let checks = 0;
    const errors = [], missing = [];
    const start = async options => {
      const context = await browser.newContext({ viewport: { width: 1280, height: 1000 }, reducedMotion: 'reduce', ...options });
      await context.route('**/*', route => {
        const url = new URL(route.request().url());
        let file = path.join(output, decodeURIComponent(url.pathname));
        if (url.pathname.endsWith('/')) file = path.join(file, 'index.html');
        if (url.origin !== origin || !fs.existsSync(file)) { missing.push(url.href); return route.abort(); }
        return route.fulfill({ path: file, contentType: mime[path.extname(file)] || 'application/octet-stream' });
      });
      const page = await context.newPage();
      page.on('pageerror', error => errors.push(error.message));
      return { context, page };
    };
    let { context, page } = await start({});
    const open = async address => {
      await page.goto(origin + address);
      await page.evaluate(() => document.fonts.ready);
      await page.mouse.move(0, 0);
      return page.evaluate(read);
    };
    const settle = async () => { await page.mouse.move(0, 0); await page.waitForTimeout(250); return page.evaluate(read); };
    const clickTo = async point => {
      await page.mouse.click(...point);
      await page.waitForTimeout(250); // a click that opens a page starts loading it a moment later
      await page.waitForLoadState('load');
      return new URL(page.url()).pathname;
    };

    // ---- A folder with pages only: rows over the full width.
    let seen = await open('/flat/');
    assert.equal(seen.overflow, 0, 'Nothing is wider than the window');
    assert.deepEqual(seen.rows.map(row => row.name), ['Row a', 'Row b with a name that is long enough to need more than one line in the column of the names', 'Row c', 'Row d NEW']);
    assert.equal(seen.items.length, 0, 'Rows only');
    near(seen.folder.left, seen.container.left, 'The list starts at the left edge of the page');
    near(seen.folder.right, seen.container.right, 'The list ends at the right edge of the page');
    assert(seen.folder.width > 1000, 'The list uses the full width: ' + seen.folder.width);
    near(seen.text.left, seen.folder.left, 'The text of the folder starts where the list starts');
    assert(seen.text.bottom < seen.folder.top, 'The list stands below the text of the folder');
    checks += 8;
    let bottom = seen.folder.top - 2;
    const [a, b, c] = seen.rows;
    for (const row of seen.rows) {
      const about = ' ' + JSON.stringify(row);
      near(row.box.left, seen.folder.left, 'A row starts at the left edge of the list');
      near(row.box.right, seen.folder.right, 'A row ends at the right edge of the list');
      assert(row.box.top >= bottom, 'The rows stand below each other' + about);
      assert(row.icon.right <= row.words.left && row.icon.left >= row.box.left, 'The icon stands at the left of the name' + about);
      near(row.words.left, a.words.left, 'The names start at the same place');
      near(row.description.left, a.description.left, 'The descriptions start at the same place');
      assert(row.description.left >= row.words.right, 'The description stands at the right of the name' + about);
      assert(row.description.right <= row.box.right && row.words.right <= row.box.right, 'The words stay in the row' + about);
      assert(row.line >= 1 && row.links === 1, 'A row is one link above a line' + about);
      assert(row.contrast >= 4.5, 'The row can be read' + about);
      bottom = row.box.bottom;
      checks += 10;
    }
    near(a.description.top, a.words.top, 'The description starts on the line of the name', 6);
    assert(b.box.height > a.box.height + 20, 'A long name and a long description take more lines, and the row grows');
    assert(a.description.left > seen.folder.left + seen.folder.width * 0.3, 'The names have a column of their own');
    assert.equal(c.name, 'Row c');
    checks += 4;
    // A page without a description shows the start of its text.
    const shown = await page.evaluate(() => document.querySelectorAll('.folder-row')[2].querySelector('.folder-description').textContent.trim());
    assert.equal(shown, 'Start of c.');
    // Under the mouse the row is painted; a click anywhere in it opens the page.
    await page.mouse.move(a.box.right - 30, a.box.middle);
    await page.waitForTimeout(300);
    let hovered = await page.evaluate(read);
    assert.notEqual(hovered.rows[0].color, a.color, 'A row changes under the mouse');
    assert(hovered.rows[0].contrast >= 4.5, 'A painted row can be read: ' + hovered.rows[0].contrast);
    assert.equal(await clickTo([a.box.right - 30, a.box.middle]), '/flat/a/', 'A click at the end of a row opens its page');
    seen = await open('/flat/');
    assert.equal(await clickTo([seen.rows[1].description.left + 20, seen.rows[1].description.top + 8]), '/flat/b/', 'A click on the description opens the page');
    checks += 5;

    // ---- Folders that hold pages: the entries at the left, the pages of one folder at the right.
    seen = await open('/deep/');
    assert.equal(seen.overflow, 0, 'Nothing is wider than the window');
    assert.equal(seen.rows.length, 0);
    assert.deepEqual(seen.items.map(item => item.entry.name), ['Folder one', 'Folder two', 'Folder three with a name that is rather long for the column', 'Page of deep']);
    assert.deepEqual(seen.items.map(item => [item.open, !!item.pane]), [[true, true], [false, false], [false, false], [false, false]], 'The first folder is open, and only its pages are shown');
    assert.deepEqual(seen.items.map(item => item.entry.count && item.entry.count.text), ['8 pages', '1 page', '1 page', null]);
    assert.deepEqual(seen.items.map(item => [item.entry.role, item.entry.expanded]), [['button', 'true'], ['button', 'false'], ['button', 'false'], [null, null]], 'A folder is a button that shows its pages; a page is a link');
    checks += 6;
    let [one, two, three, leaf] = seen.items;
    const pane = one.pane;
    assert.equal(one.entry.controls, pane.id, 'The entry names its pane');
    near(one.entry.box.left, seen.folder.left, 'The entries start at the left edge of the page');
    near(pane.box.right, seen.folder.right, 'The pane ends at the right edge of the page');
    assert(pane.box.left >= one.entry.box.right + 20, 'The pane stands at the right of the entries ' + JSON.stringify([one.entry.box, pane.box]));
    assert(pane.box.width > one.entry.box.width * 2, 'The pane has most of the width');
    assert(Math.abs(pane.box.top - one.entry.box.top) <= 12, 'The pane starts beside the first entry: ' + pane.box.top + ' and ' + one.entry.box.top);
    checks += 6;
    bottom = seen.folder.top - 2;
    for (const item of seen.items) {
      const entry = item.entry, about = ' ' + JSON.stringify(entry);
      near(entry.box.left, one.entry.box.left, 'The entries stand in one column');
      near(entry.box.width, one.entry.box.width, 'The entries are equally wide');
      assert(entry.box.top >= bottom, 'The entries stand below each other' + about);
      assert(entry.icon.right <= entry.words.left, 'The icon stands at the left of the name' + about);
      near(entry.words.left, one.entry.words.left, 'The names of the entries start at the same place');
      assert(entry.contrast >= 4.5, 'The entry can be read' + about);
      if (entry.count) {
        assert(entry.count.box.left >= entry.words.right && entry.count.box.right <= entry.box.right, 'The number stands at the right end of the entry' + about);
        near(entry.count.box.right, one.entry.count.box.right, 'The numbers stand below each other');
        assert(entry.count.contrast >= 4.5, 'The number can be read: ' + entry.count.contrast);
        checks += 3;
      }
      bottom = entry.box.bottom;
      checks += 6;
    }
    // The pane is higher than the list of the entries: the entries keep their height and stay together.
    assert(pane.box.bottom > leaf.entry.box.bottom + 100, 'The pane is higher than the list of the entries');
    assert(one.entry.box.height < 60 && two.entry.box.height < 60 && leaf.entry.box.top - three.entry.box.bottom < 12, 'The entries keep their height beside a high pane ' + JSON.stringify(seen.items.map(item => item.entry.box.height)));
    assert(three.entry.box.height > two.entry.box.height + 10, 'A long name takes a second line');
    assert.notEqual(one.entry.color, seen.page, 'The entry of the open folder is painted');
    assert.equal(two.entry.color, seen.page, 'Another entry is not');
    checks += 5;

    // The pane: the name of the folder, the link to its page at the right end, the pages below.
    assert.equal(pane.title.text, 'Folder one');
    assert.equal(pane.opener.href, '/deep/one/');
    near(pane.opener.box.right, pane.box.right, 'The link to the folder stands at the right end of the pane', 2);
    assert(pane.opener.box.left > pane.title.words.right && Math.abs(pane.opener.box.middle - pane.title.box.middle) < 12, 'The link stands on the line of the name');
    assert(pane.label.box.top >= pane.title.box.bottom && pane.links[0].box.top >= pane.label.box.bottom, 'The label stands between the name and the pages');
    assert(pane.title.contrast >= 4.5 && pane.opener.contrast >= 4.5 && pane.label.contrast >= 4.5, 'The head of the pane can be read');
    assert.deepEqual(pane.links.map(item => item.name), ['Page p', 'Page q', 'Page r', 'More', 'Page s', 'Page t', 'Page u', 'Page v']);
    checks += 7;
    bottom = pane.label.box.bottom - 1;
    for (const item of pane.links) {
      const about = ' ' + JSON.stringify(item);
      near(item.box.left, pane.box.left, 'A page of the pane starts at its left edge');
      near(item.box.right, pane.box.right, 'A page of the pane ends at its right edge');
      assert(item.box.top >= bottom && item.line >= 1, 'The pages stand below each other, above a line' + about);
      assert(item.icon.right <= item.words.left, 'The icon stands at the left of the name' + about);
      assert(item.contrast >= 4.5, 'The page can be read' + about);
      bottom = item.box.bottom;
      checks += 5;
    }
    const more = pane.links[3];
    assert.equal(more.count.text, '4 pages');
    assert(more.count.box.left >= more.words.right && more.chevron.left >= more.count.box.right, 'The number follows the name, the sign follows the number');
    assert(more.count.contrast >= 4.5 && !pane.links[0].count && !pane.links[0].chevron, 'Only a folder with pages shows a number');
    checks += 3;

    // A click on another folder shows its pages, on this page.
    await page.mouse.click(...two.entry.point);
    seen = await settle();
    assert.equal(seen.path, '/deep/', 'A click on a folder stays on the page');
    assert.deepEqual(seen.items.map(item => [item.open, !!item.pane, item.entry.expanded]), [[false, false, 'false'], [true, true, 'true'], [false, false, 'false'], [false, false, null]], 'The folder that was clicked is open');
    assert.equal(seen.items[1].pane.title.text, 'Folder two');
    assert.deepEqual(seen.items[1].pane.links.map(item => item.name), ['Only']);
    assert(Math.abs(seen.items[1].pane.box.top - seen.items[0].entry.box.top) <= 12, 'The pane of another folder starts at the top as well');
    assert.notEqual(seen.items[1].entry.color, seen.page, 'The entry that was clicked is painted');
    assert.equal(seen.items[0].entry.color, seen.page, 'The entry that was open is not painted any more');
    near(seen.items[3].entry.box.top, leaf.entry.box.top, 'The entries stay where they were');
    checks += 8;
    // The space bar chooses a folder as well; the Tab key goes from the entries to the pages of the open folder.
    await page.locator('.folder-entry').nth(2).focus();
    await page.keyboard.press('Space');
    seen = await settle();
    assert.deepEqual(seen.items.map(item => item.open), [false, false, true, false], 'The space bar chooses the folder');
    assert.equal(seen.path, '/deep/');
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement.getAttribute('href')), '/deep/three/', 'After the entry of the open folder comes the link to its page');
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement.getAttribute('href')), '/deep/three/p/', 'Then the pages of the folder');
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement.getAttribute('href')), '/deep/page/', 'Then the next entry');
    checks += 5;

    // Clicks that open a page: a page at the left, a page in the pane, the folder in the pane, the link to the folder.
    seen = await open('/deep/');
    assert.equal(await clickTo(seen.items[3].entry.point), '/deep/page/', 'A click on a page at the left opens it');
    for (const [pick, address] of [[s => s.items[0].pane.links[1].point, '/deep/one/q/'], [s => s.items[0].pane.links[3].point, '/deep/one/more/'], [s => s.items[0].pane.opener.point, '/deep/one/']]) {
      seen = await open('/deep/');
      assert.equal(await clickTo(pick(seen)), address, 'A click in the pane opens ' + address);
      checks++;
    }
    // The page of the folder in the pane lists its own pages: rows, as it holds pages only.
    seen = await open('/deep/one/more/');
    assert.deepEqual(seen.rows.map(row => row.name), ['Deep w', 'Deep x', 'Deep y', 'Deep z']);
    checks += 2;

    // Coming back shows the folder that was chosen.
    seen = await open('/deep/');
    await page.mouse.click(...seen.items[1].entry.point);
    seen = await settle();
    assert.equal(await clickTo(seen.items[1].pane.links[0].point), '/deep/two/only/');
    await page.goBack();
    await page.waitForLoadState('load');
    seen = await settle();
    assert.deepEqual([seen.path, seen.items.map(item => item.open)], ['/deep/', [false, true, false, false]], 'Coming back shows the folder that was chosen');
    await page.reload();
    seen = await settle();
    assert.deepEqual(seen.items.map(item => item.open), [false, true, false, false], 'Loading the page again keeps the choice');
    seen = await open('/flat/');
    seen = await open('/deep/');
    assert.deepEqual(seen.items.map(item => item.open), [true, false, false, false], 'A new visit starts with the first folder');
    // Under the mouse an entry and a page of the pane are painted.
    await page.mouse.move(...seen.items[1].entry.point);
    await page.waitForTimeout(300);
    hovered = await page.evaluate(read);
    assert.notEqual(hovered.items[1].entry.color, seen.items[1].entry.color, 'An entry changes under the mouse');
    await page.mouse.move(...seen.items[0].pane.links[0].point);
    await page.waitForTimeout(300);
    hovered = await page.evaluate(read);
    assert.notEqual(hovered.items[0].pane.links[0].color, seen.items[0].pane.links[0].color, 'A page of the pane changes under the mouse');
    assert(hovered.items[0].pane.links[0].contrast >= 4.5, 'A painted page can be read');
    checks += 7;

    // ---- A narrow screen: the pages of the open folder stand below its entry.
    await page.setViewportSize({ width: 390, height: 900 });
    seen = await open('/deep/');
    assert.equal(seen.overflow, 0, 'Nothing is wider than a narrow screen');
    [one, two] = seen.items;
    assert(one.pane && one.pane.box.top >= one.entry.box.bottom && two.entry.box.top >= one.pane.box.bottom, 'The pages stand between the entry of their folder and the next entry');
    assert(one.pane.box.right <= seen.width && one.pane.box.left >= 0 && one.pane.links.every(item => item.box.right <= seen.width), 'The pane stays on the screen');
    assert(one.pane.title.box.width <= 2, 'The name of the folder is not shown twice: ' + one.pane.title.box.width);
    assert(one.pane.opener.box.width > 40 && one.pane.opener.box.right <= seen.width, 'The link to the folder is shown');
    assert(seen.items.every(item => item.entry.box.height >= 40), 'An entry is high enough for a finger');
    assert(one.pane.links.every(item => item.box.height >= 40), 'A page of the pane is high enough for a finger');
    checks += 7;
    await page.locator('.folder-entry').nth(2).click();
    seen = await settle();
    [one, two, three, leaf] = seen.items;
    assert.deepEqual(seen.items.map(item => [item.open, !!item.pane]), [[false, false], [false, false], [true, true], [false, false]], 'A tap opens another folder');
    assert(three.pane.box.top >= three.entry.box.bottom && leaf.entry.box.top >= three.pane.box.bottom, 'Its pages stand below its entry');
    assert(three.entry.box.top >= 0 && three.entry.box.bottom <= 900, 'The entry that was tapped stays in view: ' + three.entry.box.top);
    assert.equal(seen.overflow, 0);
    checks += 4;
    seen = await open('/flat/');
    assert.equal(seen.overflow, 0, 'The rows fit a narrow screen');
    for (const row of seen.rows) {
      assert(row.description.top >= row.words.bottom - 4 && row.description.right <= seen.width, 'On a narrow screen the description stands below the name ' + JSON.stringify(row));
      near(row.description.left, row.words.left, 'It starts where the name starts');
      checks += 2;
    }
    checks++;
    await context.close();

    // ---- Without JavaScript: every folder shows its pages below its entry, and its entry is a link.
    ({ context, page } = await start({ javaScriptEnabled: false }));
    await page.goto(origin + '/deep/');
    seen = await page.evaluate(read);
    assert.equal(seen.overflow, 0, 'Nothing is wider than the window without JavaScript');
    assert.deepEqual(seen.items.map(item => [!!item.pane, item.entry.role]), [[true, null], [true, null], [true, null], [false, null]], 'Every folder shows its pages');
    bottom = seen.folder.top - 2;
    for (const item of seen.items) {
      assert(item.entry.box.top >= bottom, 'Without JavaScript the entries and the panes stand below each other');
      bottom = item.entry.box.bottom;
      if (item.pane) {
        assert(item.pane.box.top >= bottom && item.pane.box.left > item.entry.box.left, 'The pages stand below their folder, set in from it');
        bottom = item.pane.box.bottom;
        checks++;
      }
      checks++;
    }
    assert.equal(seen.items[0].entry.color, seen.page, 'No entry is painted as chosen');
    assert.equal(await clickTo(seen.items[1].entry.point), '/deep/two/', 'Without JavaScript a click on a folder opens its page');
    checks += 4;
    await context.close();

    assert.deepEqual(errors, []);
    assert.deepEqual(missing, []);
    console.log('PASS folder: ' + checks + ' checks');
  } finally {
    if (browser) await browser.close();
    fs.rmSync(work, { recursive: true, force: true });
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
