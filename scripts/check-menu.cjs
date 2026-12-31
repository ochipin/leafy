// The panels of the header's menu (the mega menu), as a reader sees them.
//
// check-menu.py reads the generated HTML. This check builds a small site and
// looks at it in a browser:
//
//   - a panel has the name of its folder at the left and what the folder holds
//     at the right, and nothing in it is wider than the window;
//   - a folder with pages only shows cards, two in a row: the icon at the left
//     of the name and the description. The link to the folder's own page
//     stands in the place after the last card, and starts where the names
//     start;
//   - a folder with more levels shows columns side by side: the icon and the
//     name of an entry, and below them the names of what it holds, starting
//     where the name above them starts. An entry that holds pages itself
//     shows how many, on its line. The cards stand below the columns, under a
//     line, and the link to the folder's own page under its name at the left;
//   - a click on a card, on the heading of a column, on a name and on an entry
//     with a number opens that page; the Tab key goes through the links in the
//     order they are read;
//   - a link changes under the mouse, the page that is open is painted, and
//     the way to a page too deep to be listed is shown;
//   - the words can be read on what is painted behind them (4.5:1 or more);
//   - in a window of medium width, where the menu bar is still shown (wider
//     than 600px), the name of the folder stands above what the folder holds;
//   - on a narrow screen everything stands in one column, inside the screen,
//     and a link is high enough for a finger.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { chromium } = require(process.env.LEAFY_PLAYWRIGHT || 'playwright');

const theme = path.resolve(__dirname, '..');
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'leafy-menu-'));
const output = path.join(work, 'public');
const origin = 'https://leafy.test';
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff': 'font/woff', '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json' };

function write(name, front, body = 'Text.') {
  const file = path.join(work, 'content', name);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(front) + '\n' + body + '\n');
}
write('_index.md', { title: 'Home' });
// Pages only. One description is long enough to need two lines, and one page has none.
write('flat/_index.md', { title: 'Flat', weight: 1, description: 'About the folder with pages only.', params: { icon: 'guide' } });
write('flat/a.md', { title: 'Card a', weight: 1, description: 'About a.', params: { icon: 'code' } });
write('flat/b.md', { title: 'Card b', weight: 2, description: 'A description that is long enough to need a second line in a card of the menu, whatever the width of the window is.', params: { icon: 'link' } });
write('flat/c.md', { title: 'Card c', weight: 3 });
write('flat/d.md', { title: 'Card d', weight: 4, description: 'About d.', params: { badge: 'NEW' } });
write('flat/e.md', { title: 'Card e', weight: 5, description: 'About e.' });
// More levels: three columns, the first with an entry that holds four pages; then two cards.
write('deep/_index.md', { title: 'Deep', weight: 2, description: 'About the folder with more levels.' });
write('deep/one/_index.md', { title: 'Column one', weight: 1, params: { icon: 'code' } });
write('deep/one/leaf.md', { title: 'Leaf', weight: 1 });
write('deep/one/more/_index.md', { title: 'More', weight: 2 });
for (const name of ['w', 'x', 'y', 'z']) write('deep/one/more/' + name + '.md', { title: 'Deep ' + name });
write('deep/one/last.md', { title: 'Last', weight: 3 });
write('deep/two/_index.md', { title: 'Column two', weight: 2, params: { icon: 'database' } });
write('deep/two/only.md', { title: 'Only', weight: 1 });
write('deep/three/_index.md', { title: 'Column three with a name that is rather long', weight: 3 });
write('deep/three/p.md', { title: 'A page of the third column with a long name, to see it wrap', weight: 1 });
write('deep/card.md', { title: 'Card of deep', weight: 4, description: 'About the card.', params: { icon: 'link' } });
write('deep/other.md', { title: 'Other card', weight: 5, description: 'About the other card.' });
fs.writeFileSync(path.join(work, 'hugo.json'), JSON.stringify({
  baseURL: origin + '/', title: 'Menu', theme: path.basename(theme), themesDir: path.dirname(theme),
  params: { fonts: { google: false } }
}));

// What a reader sees of the panel that is open.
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
  const link = a => {
    const name = a.querySelector('.mega-menu-name'), icon = a.querySelector('.mega-menu-icon'), description = a.querySelector('.mega-menu-description');
    const count = a.querySelector('.mega-menu-count'), chevron = a.querySelector('.mega-menu-chevron');
    return {
      href: a.getAttribute('href'), box: box(a), point: center(a), name: name.textContent.trim(), words: words(name), weight: getComputedStyle(name).fontWeight,
      icon: icon ? box(icon) : null, description: description ? box(description) : null, count: count ? { text: count.textContent.trim(), box: box(count), contrast: contrast(count) } : null,
      chevron: chevron ? box(chevron) : null, color: behind(a).join(','), ink: getComputedStyle(a).color,
      contrast: Math.min(contrast(name), description ? contrast(description) : 99)
    };
  };
  const panel = document.querySelector('.nav-dropdown[open] .mega-menu');
  if (!panel) return null;
  const heading = panel.querySelector('.mega-menu-heading'), overview = panel.querySelector('.mega-menu-overview');
  const cards = panel.querySelector('.mega-menu-cards');
  return {
    width: document.documentElement.clientWidth, overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    panel: box(panel), inner: box(panel.querySelector('.mega-menu-inner')), header: box(document.querySelector('.site-header')),
    scrolls: panel.scrollWidth - panel.clientWidth, color: behind(panel).join(','),
    heading: { box: box(heading), title: words(heading.querySelector('h2')), text: heading.querySelector('p') ? box(heading.querySelector('p')) : null, contrast: Math.min(contrast(heading.querySelector('h2')), contrast(heading.querySelector('p'))) },
    body: box(panel.querySelector('.mega-menu-body')),
    overview: overview ? { box: box(overview), words: words(overview.querySelector('span')), point: center(overview), inHeading: heading.contains(overview), contrast: contrast(overview) } : null,
    columns: [...panel.querySelectorAll('.mega-menu-column')].map(column => ({
      box: box(column), title: link(column.querySelector('.mega-menu-category-link')), links: [...column.querySelectorAll('.mega-menu-links .mega-menu-link')].map(link)
    })),
    cards: [...panel.querySelectorAll('.mega-menu-card')].map(link),
    cardsBox: cards ? box(cards) : null, line: cards ? parseFloat(getComputedStyle(cards).borderTopWidth) : 0
  };
};

const near = (a, b, about, tolerance = 1) => assert(Math.abs(a - b) <= tolerance, about + ': ' + a + ' and ' + b);

(async () => {
  let browser;
  try {
    execFileSync(process.env.LEAFY_HUGO || 'hugo', ['--source', work, '--cacheDir', path.join(work, 'cache'), '--minify', '--panicOnWarning'], { stdio: 'pipe' });
    browser = await chromium.launch(process.env.LEAFY_BROWSER ? { executablePath: process.env.LEAFY_BROWSER } : {});
    let checks = 0;
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
    const errors = [], missing = [];
    await context.route('**/*', route => {
      const url = new URL(route.request().url());
      let file = path.join(output, decodeURIComponent(url.pathname));
      if (url.pathname.endsWith('/')) file = path.join(file, 'index.html');
      if (url.origin !== origin || !fs.existsSync(file)) { missing.push(url.href); return route.abort(); }
      return route.fulfill({ path: file, contentType: mime[path.extname(file)] || 'application/octet-stream' });
    });
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(error.message));
    // Open a page and the panel of a folder (0: the folder with pages only, 1: the folder with more levels).
    const open = async (index, address = '/') => {
      await page.goto(origin + address);
      await page.evaluate(() => document.fonts.ready);
      if (await page.locator('.menu-toggle').isVisible()) await page.locator('.menu-toggle').click();
      await page.locator('.nav-dropdown > summary').nth(index).click();
      await page.mouse.move(0, 0);
      await page.waitForTimeout(200);
      return page.evaluate(read);
    };
    const clickTo = async point => {
      await page.mouse.click(...point);
      await page.waitForTimeout(250); // a click that opens a page starts loading it a moment later
      await page.waitForLoadState('load');
      return new URL(page.url()).pathname;
    };
    const tabs = async () => {
      const reached = [];
      await page.locator('.nav-dropdown[open] > summary').focus();
      for (let step = 0; step < 20; step++) {
        await page.keyboard.press('Tab');
        const now = await page.evaluate(() => {
          const element = document.activeElement;
          return element && element.closest('.nav-dropdown[open] .mega-menu') ? element.getAttribute('href') : null;
        });
        if (now === null) break;
        reached.push(now);
      }
      return reached;
    };

    // ---- A folder with pages only: cards, two in a row.
    let seen = await open(0);
    assert.equal(seen.overflow, 0, 'Nothing is wider than the window');
    assert.equal(seen.scrolls, 0, 'The panel does not scroll sideways');
    near(seen.panel.top, seen.header.bottom, 'The panel hangs below the header', 2);
    assert(seen.panel.left === 0 && seen.panel.width === seen.width, 'The panel is as wide as the window');
    assert(seen.heading.box.right <= seen.body.left && seen.heading.box.left >= seen.inner.left, 'The name of the folder stands at the left of what it holds ' + JSON.stringify([seen.heading.box, seen.body]));
    assert(seen.heading.text.top >= seen.heading.title.bottom - 4, 'The description stands below the name');
    assert(seen.body.width > seen.heading.box.width * 2, 'What the folder holds has most of the width');
    assert.equal(seen.columns.length, 0);
    assert.deepEqual(seen.cards.map(card => card.name), ['Card a', 'Card b', 'Card c', 'Card d NEW', 'Card e']);
    checks += 9;
    const [a, b, c, d, e] = seen.cards;
    for (const [left, right] of [[a, b], [c, d]]) {
      near(left.box.top, right.box.top, 'Two cards of a row start on one line');
      near(left.box.height, right.box.height, 'Two cards of a row are equally high');
      assert(left.box.right < right.box.left, 'Two cards stand side by side');
      near(left.box.width, right.box.width, 'The cards are equally wide');
      checks += 4;
    }
    near(a.box.left, c.box.left, 'The cards of the left column start on one line');
    near(c.box.left, e.box.left, 'The fifth card starts a new row');
    assert(c.box.top >= a.box.bottom && e.box.top >= c.box.bottom, 'The rows stand below each other');
    assert(b.box.height > c.box.height + 10, 'A long description takes a second line, and the card grows with it');
    checks += 4;
    for (const card of seen.cards) {
      const about = ' ' + JSON.stringify(card);
      assert(card.icon && card.icon.right <= card.words.left && card.icon.left >= card.box.left, 'The icon stands at the left of the name' + about);
      assert(card.icon.top < card.words.bottom && card.icon.bottom > card.words.top, 'The icon stands on the line of the name' + about);
      if (card.description) {
        near(card.description.left, card.words.left, 'The description starts where the name starts');
        assert(card.description.top >= card.words.bottom - 4, 'The description stands below the name' + about);
        checks += 2;
      }
      assert(card.words.right <= card.box.right && (!card.description || card.description.right <= card.box.right), 'The words stay in the card' + about);
      assert(card.contrast >= 4.5, 'The card can be read' + about);
      assert(Number(card.weight) >= 600, 'The name of a card is bold' + about);
      checks += 5;
    }
    // The link to the folder's own page: in the place after the last card, starting where the names start.
    assert(seen.overview && !seen.overview.inHeading, 'The link to the folder follows the cards');
    near(seen.overview.box.middle, e.box.middle, 'The link stands on the row of the last card', 6);
    near(seen.overview.words.left, d.words.left, 'The link starts where the names of the cards above it start');
    assert(seen.overview.contrast >= 4.5 && seen.heading.contrast >= 4.5, 'The heading and the link can be read');
    assert.equal(seen.line, 0, 'No line above cards that stand alone');
    checks += 5;
    assert.deepEqual(await tabs(), ['/flat/a/', '/flat/b/', '/flat/c/', '/flat/d/', '/flat/e/', '/flat/'], 'The order of the Tab key in a panel of cards');
    seen = await open(0);
    assert.equal(await clickTo(seen.cards[1].point), '/flat/b/', 'A click on a card opens its page');
    seen = await open(0);
    assert.equal(await clickTo(seen.overview.point), '/flat/', 'A click on the link opens the page of the folder');
    checks += 3;

    // Under the mouse a card is painted; the card of the page that is open is painted as well.
    seen = await open(0, '/flat/c/');
    assert.notEqual(seen.cards[2].color, seen.color, 'The card of the page that is open is painted');
    assert.equal(seen.cards[0].color, seen.color, 'Another card is not');
    assert.notEqual(seen.cards[2].ink, seen.cards[0].ink, 'The card of the page that is open has the color of a link');
    await page.mouse.move(...seen.cards[0].point);
    await page.waitForTimeout(300);
    let hovered = await page.evaluate(read);
    assert.notEqual(hovered.cards[0].color, seen.cards[0].color, 'A card changes under the mouse');
    assert(hovered.cards[0].contrast >= 4.5 && hovered.cards[2].contrast >= 4.5, 'A painted card can be read ' + hovered.cards[0].contrast + ' ' + hovered.cards[2].contrast);
    checks += 5;

    // ---- A folder with more levels: columns, then cards.
    seen = await open(1);
    assert.equal(seen.overflow, 0, 'Nothing is wider than the window');
    assert.equal(seen.scrolls, 0, 'The panel does not scroll sideways');
    assert(seen.heading.box.right <= seen.body.left, 'The name of the folder stands at the left of what it holds');
    assert(seen.overview && seen.overview.inHeading && seen.overview.box.top >= seen.heading.text.bottom, 'The link to the folder stands under its name and its description');
    near(seen.overview.words.left, seen.heading.title.left, 'The link starts where the name of the folder starts');
    assert.deepEqual(seen.columns.map(column => column.title.name), ['Column one', 'Column two', 'Column three with a name that is rather long']);
    assert.deepEqual(seen.columns.map(column => column.links.map(link => link.name)), [['Leaf', 'More', 'Last'], ['Only'], ['A page of the third column with a long name, to see it wrap']]);
    checks += 7;
    const [one, two, three] = seen.columns;
    near(one.box.top, two.box.top, 'The columns start on one line');
    near(two.box.top, three.box.top, 'The columns start on one line');
    assert(one.box.right <= two.box.left && two.box.right <= three.box.left && three.box.right <= seen.body.right + 1, 'The columns stand side by side, inside the panel');
    near(one.box.width, two.box.width, 'The columns are equally wide');
    checks += 4;
    for (const column of seen.columns) {
      const title = column.title, about = ' ' + JSON.stringify(column);
      assert(title.icon.right <= title.words.left, 'The icon of a column stands at the left of its name' + about);
      assert(title.chevron && title.chevron.left >= title.words.right - 1 && title.chevron.right <= column.box.right + 1, 'The sign that it leads on follows the name' + about);
      assert(Number(title.weight) >= 600 && title.contrast >= 4.5, 'The name of a column is bold and can be read' + about);
      assert(!title.description, 'A column has no description');
      checks += 4;
      let bottom = title.box.bottom;
      for (const item of column.links) {
        near(item.words.left, title.words.left, 'A name of the third level starts where the name of its column starts');
        assert(item.box.top >= bottom - 1, 'The names stand below each other, below the name of the column ' + JSON.stringify(item));
        assert(!item.icon && !item.description && item.box.right <= column.box.right + 1, 'A name of the third level is a name only, inside its column');
        assert(Number(item.weight) < 600 && item.contrast >= 4.5, 'A name of the third level is not bold and can be read');
        bottom = item.box.bottom;
        checks += 4;
      }
    }
    // The entry that holds pages: the number on its line, after its name, then the sign that it leads on.
    const more = one.links[1];
    assert.equal(more.count.text, '4 pages');
    assert(more.count.box.left >= more.words.right && more.chevron.left >= more.count.box.right, 'The number follows the name, the sign follows the number ' + JSON.stringify(more));
    near(more.count.box.middle, more.words.top + more.words.height / 2, 'The number stands on the line of the name', 3);
    assert(more.count.contrast >= 4.5, 'The number can be read: ' + more.count.contrast);
    assert(!one.links[0].count && !one.links[0].chevron && !one.links[2].count, 'A page shows no number');
    checks += 5;
    // The cards: below the columns, under a line, starting where the columns start.
    assert.deepEqual(seen.cards.map(card => card.name), ['Card of deep', 'Other card']);
    assert(seen.cardsBox.top >= Math.max(...seen.columns.map(column => column.box.bottom)), 'The cards stand below the columns');
    assert(seen.line >= 1, 'A line stands between the columns and the cards');
    near(seen.cards[0].box.top, seen.cards[1].box.top, 'The cards stand side by side');
    near(seen.cards[0].words.left, one.title.words.left, 'The names of the cards start where the names of the columns start');
    near(seen.cards[0].icon.left, one.title.icon.left, 'The icons of the cards stand below the icons of the columns');
    checks += 6;
    assert.deepEqual(await tabs(), ['/deep/', '/deep/one/', '/deep/one/leaf/', '/deep/one/more/', '/deep/one/last/', '/deep/two/', '/deep/two/only/', '/deep/three/', '/deep/three/p/', '/deep/card/', '/deep/other/'], 'The order of the Tab key in a panel with columns');
    checks++;
    // Clicks: every kind of link opens its own page; the entry with the number opens the page that lists what it holds.
    for (const [pick, address] of [
      [s => s.columns[0].links[1].point, '/deep/one/more/'], [s => s.columns[0].title.point, '/deep/one/'], [s => s.columns[1].links[0].point, '/deep/two/only/'],
      [s => s.cards[0].point, '/deep/card/'], [s => s.overview.point, '/deep/']
    ]) {
      seen = await open(1);
      assert.equal(await clickTo(pick(seen)), address, 'A click in the panel opens ' + address);
      checks++;
    }

    // A page too deep to be listed: the entry above it and its column show the way.
    seen = await open(1, '/deep/one/more/x/');
    const [way, plain] = [seen.columns[0].links[1], seen.columns[0].links[0]];
    assert(way.ink !== plain.ink && Number(way.weight) >= 600, 'The entry above the page that is open stands out ' + JSON.stringify([way.ink, plain.ink, way.weight]));
    assert.notEqual(seen.columns[0].title.ink, seen.columns[1].title.ink, 'The column of the page that is open stands out');
    assert.equal(way.color, seen.color, 'Only the page itself is painted');
    seen = await open(1, '/deep/one/leaf/');
    assert.notEqual(seen.columns[0].links[0].color, seen.color, 'The name of the page that is open is painted');
    assert(seen.columns[0].links[0].contrast >= 4.5, 'The painted name can be read');
    await page.mouse.move(...seen.columns[0].links[2].point);
    await page.waitForTimeout(300);
    hovered = await page.evaluate(read);
    assert.notEqual(hovered.columns[0].links[2].color, seen.columns[0].links[2].color, 'A name changes under the mouse');
    checks += 6;

    // ---- A narrower window: fewer columns in a row, still inside the panel.
    await page.setViewportSize({ width: 1100, height: 900 });
    seen = await open(1);
    assert.equal(seen.overflow, 0, 'Nothing is wider than a narrower window');
    assert(seen.columns.every(column => column.box.right <= seen.body.right + 1 && column.box.width >= 200), 'The columns keep their width in a narrower window ' + JSON.stringify(seen.columns.map(column => column.box)));
    checks += 2;

    // ---- A window of medium width: the menu bar is still shown, and a panel is as
    // wide as the window. The name of the folder stands above what the folder holds.
    for (const width of [900, 760, 601]) {
      await page.setViewportSize({ width, height: 900 });
      for (const index of [0, 1]) {
        seen = await open(index);
        const about = ' ' + JSON.stringify({ width, index, heading: seen.heading.box, body: seen.body, inner: seen.inner });
        assert.equal(seen.overflow, 0, 'Nothing is wider than a window of medium width' + about);
        assert.equal(seen.scrolls, 0, 'The panel does not scroll sideways' + about);
        near(seen.panel.top, seen.header.bottom, 'The panel hangs below the header', 2);
        assert(seen.panel.left === 0 && seen.panel.width === seen.width, 'The panel is as wide as the window' + about);
        assert(seen.heading.box.bottom <= seen.body.top + 1, 'The name of the folder stands above what it holds' + about);
        assert(seen.body.left <= seen.inner.left + 1 && seen.body.right >= seen.inner.right - 1, 'What the folder holds has the whole width' + about);
        const first = index ? seen.columns[0].title : seen.cards[0];
        near(seen.heading.title.left, first.icon.left, 'The name of the folder starts where the icons below it start');
        assert(seen.heading.contrast >= 4.5, 'The heading can be read');
        for (const item of [...seen.columns.flatMap(column => [column.title, ...column.links]), ...seen.cards]) {
          assert(item.box.left >= seen.body.left - 1 && item.box.right <= seen.body.right + 1 && item.words.right <= seen.width, 'A link stays inside the panel ' + JSON.stringify(item));
          checks++;
        }
        checks += 8;
      }
      near(seen.cards[0].box.top, seen.cards[1].box.top, 'The cards still stand side by side');
      assert(seen.cards[0].box.right < seen.cards[1].box.left, 'The cards still stand side by side');
      checks += 2;
    }
    seen = await open(1);
    assert.equal(await clickTo(seen.columns[0].links[1].point), '/deep/one/more/', 'A click in the panel of a window of medium width opens the page');
    checks++;

    // ---- A narrow screen: one column.
    await page.setViewportSize({ width: 390, height: 800 });
    for (const index of [0, 1]) {
      seen = await open(index);
      assert.equal(seen.overflow, 0, 'Nothing is wider than a narrow screen');
      const links = [...seen.columns.flatMap(column => [column.title, ...column.links]), ...seen.cards];
      let bottom = seen.heading.box.top;
      for (const item of links) {
        assert(item.box.top >= bottom - 1 && item.box.right <= seen.width && item.box.left >= 0, 'On a narrow screen the links stand below each other, inside the screen ' + JSON.stringify(item));
        assert(item.box.height >= 36, 'A link is high enough for a finger: ' + item.box.height);
        bottom = item.box.bottom;
        checks += 2;
      }
      assert(seen.overview.box.right <= seen.width && seen.overview.box.height >= 20, 'The link to the folder stays on the screen');
      checks += 2;
    }
    seen = await open(1);
    assert.equal(await clickTo(seen.columns[0].links[1].point), '/deep/one/more/', 'A tap on the entry with the number opens its page');
    checks++;

    assert.deepEqual(errors, []);
    assert.deepEqual(missing, []);
    await context.close();
    console.log('PASS menu: ' + checks + ' checks');
  } finally {
    if (browser) await browser.close();
    fs.rmSync(work, { recursive: true, force: true });
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
