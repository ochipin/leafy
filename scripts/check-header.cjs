// The header, as a reader sees it.
//
// The first part builds the example site with site names and logos of several
// kinds, and looks at the header from 320px to 1440px:
//
//   - nothing is wider than the window, the site name never covers the tools
//     at the right, and a long name does not push them to a second row;
//   - a long site name and the menu share the room in equal parts: neither
//     pushes the other out;
//   - a logo keeps its shape, and the icon of the page is published;
//   - wider than 600px the menu is a bar: the site name stands at the left
//     edge, the menu follows it, and the tools stand at the right edge. The
//     menu button is shown at 600px and below, and nowhere else;
//   - a button at an end of the bar is shown exactly where there is more of
//     the bar to see; where the entries fit, the wheel moves the page;
//   - on a narrow screen the menu button opens the menu, and the Escape key
//     closes a panel, the menu and the list of languages;
//   - without JavaScript the menu can still be reached.
//
// The second part builds a site with more entries than a window has room for:
//
//   - the bar scrolls sideways, and neither the page nor the site name pays
//     for it: nothing is wider than the window, and the name is not cut;
//   - the wheel over the bar moves it sideways and leaves the page where it
//     is. At the end of the bar the wheel moves the page, as everywhere else;
//   - a press on a button at an end moves the bar, without taking the focus,
//     and does not leave a short rest behind;
//   - a panel that is opened in a scrolled bar is as wide as the window, and
//     the wheel over it leaves the bar where it is;
//   - the entry that gets the focus from the keyboard is in full view, clear
//     of the buttons; so is the entry of the page that is open, from the start;
//   - at 600px the entries stand below each other behind the menu button;
//   - without JavaScript the bar scrolls by itself and shows its scroll bar.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { chromium } = require(process.env.LEAFY_PLAYWRIGHT || 'playwright');

const theme = path.resolve(__dirname, '..');
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'leafy-header-'));
const output = path.join(work, 'public');
const origin = 'https://leafy.test';
const prefix = '/review';
const japanese = 'プログラミングと個人開発のための技術ドキュメント';
const english = 'DocumentationForProgrammingAndIndependentSoftwareDevelopment';
const cases = [
  { name: 'Japanese brand', params: { brand: japanese } },
  { name: 'Unbroken English brand', params: { brand: english } },
  { name: 'Site title and logo', title: japanese, params: { logo: '/logo.svg' } },
  { name: 'Short brand with subtitle', params: { brand: 'Field Notes', brandSubtitle: 'Research and tools' } },
  // The icon of the theme as the logo, as a site made for the Notey theme names it.
  { name: 'Square logo (the icon of the theme)', title: japanese, params: { logo: '/favicon.png' } },
  { name: 'Own icon', params: { brand: 'Field Notes', favicon: '/logo.svg' } },
];
fs.cpSync(path.join(theme, 'exampleSite/content'), path.join(work, 'content'), { recursive: true });
fs.mkdirSync(path.join(work, 'static'));
fs.writeFileSync(path.join(work, 'static/logo.svg'), '<svg xmlns="http://www.w3.org/2000/svg" width="72" height="42"><rect width="72" height="42" fill="#245cf2"/></svg>');

// The site of the second part: fourteen folders at the top, and a home page long enough to scroll.
const many = path.join(work, 'many');
const topics = ['Start', 'Guides', 'Reference', 'Tutorials', 'Concepts', 'Operations', 'Security', 'Networking', 'Questions', 'News', 'Releases', 'Community', 'Glossary', 'Contact'];
const folder = index => 't' + String(index).padStart(2, '0');
function write(name, front, body = 'Text.') {
  const file = path.join(many, 'content', name);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(front) + '\n' + body + '\n');
}
write('_index.md', { title: 'Home' }, Array.from({ length: 80 }, (_, line) => 'Paragraph ' + (line + 1) + ' of a long page.').join('\n\n'));
topics.forEach((title, index) => {
  write(folder(index) + '/_index.md', { title, weight: index + 1 });
  write(folder(index) + '/a.md', { title: 'First page of ' + title, weight: 1 });
  write(folder(index) + '/b.md', { title: 'Second page of ' + title, weight: 2 });
});

const mime = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.woff': 'font/woff', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json' };
// The pages come from the folder of the built site, and nothing else is fetched.
function serve(context, root, base, missing) {
  return context.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin || !url.pathname.startsWith(base + '/')) {
      missing.push(url.href); return route.abort();
    }
    let file = path.join(root, decodeURIComponent(url.pathname.slice(base.length)));
    if (url.pathname.endsWith('/')) file = path.join(file, 'index.html');
    if (!fs.existsSync(file)) { missing.push(url.href); return route.abort(); }
    return route.fulfill({ path: file, contentType: mime[path.extname(file)] || 'application/octet-stream' });
  });
}
function build(source, config) {
  fs.writeFileSync(path.join(source, 'hugo.json'), JSON.stringify(config));
  execFileSync(process.env.LEAFY_HUGO || 'hugo', ['--source', source, '--cacheDir', path.join(work, 'cache'), '--cleanDestinationDir', '--minify', '--panicOnWarning'], { stdio: 'pipe' });
}
// The buttons of the menu bar follow a change one frame later.
const settle = (page, javascript = true) => javascript
  ? page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))))
  : page.waitForTimeout(50);
const near = (a, b, about, tolerance = 1) => assert(Math.abs(a - b) <= tolerance, about + ': ' + a + ' and ' + b);

// What a reader sees of the header and of its menu bar.
const read = () => {
  const box = element => { const r = element.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height }; };
  const shown = element => !!element && element.getClientRects().length > 0;
  const brand = box(document.querySelector('.brand')), actions = box(document.querySelector('.header-actions'));
  const nav = document.querySelector('.site-nav'), name = document.querySelector('.brand-name');
  const button = which => { const element = document.querySelector('.nav-scroll--' + which); return shown(element) ? box(element) : null; };
  const active = document.activeElement;
  const panel = document.querySelector('.nav-dropdown[open] .mega-menu');
  const inside = (x, y) => !!document.elementFromPoint(x, y)?.closest('.mega-menu');
  return {
    width: innerWidth, y: Math.round(scrollY), tall: document.documentElement.scrollHeight - innerHeight,
    // Where the three parts of the header stand: the name, the menu and the tools.
    name: brand, tools: actions, inner: box(document.querySelector('.header-inner')), menu: box(nav),
    gap: parseFloat(getComputedStyle(document.querySelector('.header-inner')).columnGap),
    // What is seen of them: where the words of the name end, and where the tools begin and end.
    nameEnd: box(document.querySelector('.brand-text')).right,
    toolsSeen: [...document.querySelector('.header-actions').children].filter(shown).map(box).reduce((seen, part) => [Math.min(seen[0], part.left), Math.max(seen[1], part.right)], [Infinity, -Infinity]),
    overflow: document.documentElement.scrollWidth > innerWidth,
    overlap: brand.right > actions.left + 1,
    outside: actions.right > innerWidth,
    headerHeight: document.querySelector('.site-header').getBoundingClientRect().height,
    nameWidth: name.getBoundingClientRect().width,
    cut: name.scrollWidth - name.clientWidth,
    // The menu: as a bar or behind the menu button, how far it is scrolled, and its two buttons.
    button: shown(document.querySelector('.menu-toggle')), open: shown(nav),
    left: nav.scrollLeft, room: nav.scrollWidth - nav.clientWidth, scrollbar: getComputedStyle(nav).scrollbarWidth,
    prev: button('prev'), next: button('next'),
    entries: [...nav.querySelectorAll(':scope > ul > li')].map(box),
    current: [...nav.querySelectorAll(':scope > ul > li > .is-current, :scope > ul > li > [aria-current="page"]')].map(element => box(element.closest('li'))),
    focus: active && nav.contains(active) && !active.closest('.mega-menu') ? { ...box(active), button: active.matches('.nav-scroll') } : null,
    focused: active ? active.className || active.tagName : null,
    panel: panel ? { ...box(panel), of: panel.closest('li').querySelector('a').textContent.trim(), onTop: inside(60, panel.getBoundingClientRect().top + 30) && inside(innerWidth - 60, panel.getBoundingClientRect().top + 30) } : null,
  };
};

async function check(browser, config, javascript) {
  const context = await browser.newContext({ javaScriptEnabled: javascript, viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
  const errors = [], missing = [];
  await serve(context, output, prefix, missing);
  try {
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(error.message));
    for (const language of ['ja', 'en']) {
      await page.goto(origin + prefix + '/' + language + '/');
      await page.evaluate(() => document.fonts.ready);
      const brand = config.params.brand || config.title;
      assert.equal(await page.locator('.brand-name').textContent(), brand);
      assert.equal(await page.locator('.brand-name').getAttribute('title'), brand);
      assert((await page.locator('.brand').getAttribute('aria-label')).includes(brand));
      // The icon of the page: the site's own, or the one the theme brings along.
      const icon = await page.locator('link[rel="icon"]').getAttribute('href');
      assert.equal(icon, prefix + (config.params.favicon || '/favicon.png'));
      assert(fs.existsSync(path.join(output, icon.slice(prefix.length))), 'The icon is not published: ' + icon);
      for (const width of [320, 390, 600, 601, 760, 1050, 1051, 1280, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        await settle(page, javascript);
        const layout = await page.evaluate(read);
        const about = ' ' + JSON.stringify({ language, width, javascript, name: layout.name, menu: layout.menu, tools: layout.tools, inner: layout.inner });
        assert.equal(layout.overflow, false, 'Nothing is wider than the window' + about);
        assert.equal(layout.overlap, false, 'Brand overlaps header controls' + about);
        assert.equal(layout.outside, false, 'Header controls are offscreen' + about);
        assert(layout.nameWidth > 0, 'Brand name remains visible' + about);
        if (width > 600) {
          // Wider than 600px the menu is a bar. It follows the site name, and the room that is
          // left lies between the menu and the tools at the right: the menu is not in the middle.
          const apart = layout.menu.left - layout.name.right;
          assert(layout.open && !layout.button, 'The menu is a bar, and there is no menu button' + about);
          assert(Math.abs(layout.name.left - layout.inner.left) <= 1, 'The site name stands at the left edge of the header' + about);
          assert(apart >= 14 && apart <= 46, 'The menu follows the site name, a little apart from it: ' + apart + about);
          near(layout.nameEnd, layout.name.right, 'No room is kept behind the words of the site name');
          assert(layout.menu.width >= 150, 'The menu bar keeps some room beside a long site name: ' + layout.menu.width + about);
          // Where there is not enough room for both, the name and the menu share it in equal parts.
          if (layout.cut > 0) {
            const part = layout.menu.width + apart - layout.gap; // the menu and the room before it
            assert(layout.tools.left - layout.menu.right - layout.gap <= 1, 'A site name is cut only when no room is left unused' + about);
            assert(layout.name.width >= part - 2, 'A site name that is cut has no less room than the menu: ' + part + about);
            if (layout.room > 1) near(layout.name.width, part, 'The name and a menu that does not fit have equal parts', 2);
          }
          assert(layout.tools.left >= layout.menu.right + 10, 'The menu stays clear of the tools' + about);
          assert(Math.abs(layout.tools.right - layout.inner.right) <= 1, 'The tools stand at the right edge of the header' + about);
          near(layout.toolsSeen[0], layout.tools.left, 'The tools begin where their room begins: the room that is left lies before them');
          near(layout.toolsSeen[1], layout.inner.right, 'The last of the tools stands at the right edge of the header');
          assert(layout.entries.every(entry => Math.abs(entry.top - layout.entries[0].top) <= 1), 'The entries stand on one line' + about);
          // A button at an end is shown exactly where there is more of the bar to see.
          assert.equal(layout.left, 0, 'The bar starts at its first entry' + about);
          assert.equal(layout.prev, null, 'No button at the start of the bar' + about);
          assert.equal(!!layout.next, javascript && layout.room > 1, 'A button at the end of the bar where the entries do not fit, and only there: ' + layout.room + about);
          if (!javascript) assert.notEqual(layout.scrollbar, 'none', 'Without JavaScript the bar shows its scroll bar');
        } else if (javascript) {
          assert(layout.button && !layout.open, 'On a narrow screen the menu waits behind the menu button' + about);
          assert(!layout.prev && !layout.next, 'No buttons of the bar on a narrow screen' + about);
        }
        if (config.params.logo) {
          // A logo keeps its shape and its room, wide or square, and never makes the header taller.
          const logo = await page.evaluate(() => {
            const image = document.querySelector('.brand-logo');
            const box = image.getBoundingClientRect();
            return { loaded: image.complete && image.naturalWidth > 0, width: box.width, height: box.height, shape: image.naturalWidth / image.naturalHeight };
          });
          assert(logo.loaded, 'The logo is a broken image: ' + config.params.logo);
          assert(logo.width <= 62.5 && logo.height <= 42.5 && logo.height >= 28, JSON.stringify({ language, width, logo }));
          assert(Math.abs(logo.width / logo.height - logo.shape) < 0.03, 'The logo is stretched: ' + JSON.stringify(logo));
          // Without JavaScript the menu is written out below the name, or shows its scroll bar, so the header is taller anyway.
          if (javascript) assert(layout.headerHeight <= 76, 'The logo makes the header taller: ' + layout.headerHeight);
        }
        if (javascript) assert(layout.headerHeight <= 90, 'Long name should not move controls to a second row');
      }
      if (javascript && brand === 'Field Notes') {
        // A short site name and a few entries: everything fits, and the wheel over the bar moves the page.
        await page.setViewportSize({ width: 1280, height: 900 });
        await settle(page);
        let layout = await page.evaluate(read);
        assert(layout.room <= 1 && !layout.next && layout.cut <= 0, 'The entries of the example site fit beside a short name ' + JSON.stringify([layout.room, layout.cut]));
        assert(layout.tall > 300, 'The page is long enough to scroll');
        await page.mouse.move(layout.entries[1].left + 10, layout.entries[1].top + 20);
        await page.mouse.wheel(0, 240);
        await page.waitForFunction(() => scrollY > 0, null, { timeout: 5000 });
        layout = await page.evaluate(read);
        assert.equal(layout.left, 0, 'A bar that fits does not move');
        await page.mouse.move(0, 0);
        await page.evaluate(() => scrollTo(0, 0));
      }
      await page.setViewportSize({ width: 390, height: 900 });
      if (javascript) {
        await page.locator('.menu-toggle').click();
        assert(await page.locator('.site-nav').isVisible());
        await page.locator('.nav-dropdown > summary').first().click();
        assert(await page.locator('.nav-dropdown').first().evaluate(el => el.open));
        await page.keyboard.press('Escape');
        assert.equal(await page.locator('.nav-dropdown').first().evaluate(el => el.open), false);
        await page.keyboard.press('Escape');
        assert.equal(await page.locator('.site-nav').isVisible(), false);
        await page.locator('.language-switcher > summary').click();
        assert(await page.locator('.language-panel').isVisible());
        await page.keyboard.press('Escape');
        assert.equal(await page.locator('.language-switcher').evaluate(el => el.open), false);
      } else {
        assert(await page.locator('.site-nav').isVisible(), 'Navigation remains available without JavaScript');
      }
    }
    assert.deepEqual(errors, []);
    assert.deepEqual(missing, []);
  } finally { await context.close(); }
}

// More entries than a window has room for.
async function strip(browser) {
  let checks = 0;
  const errors = [], missing = [];
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
  await serve(context, path.join(many, 'public'), '', missing);
  try {
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(error.message));
    const open = async (address, width) => {
      if (width) await page.setViewportSize({ width, height: 800 });
      await page.goto(origin + address);
      await page.evaluate(() => document.fonts.ready);
      await page.mouse.move(0, 400);
      await settle(page);
      return page.evaluate(read);
    };
    const look = async () => { await settle(page); return page.evaluate(read); };
    const wheel = async (amount, pause = 150) => { await page.mouse.wheel(0, amount); await page.waitForTimeout(pause); return look(); };
    const slide = async left => { await page.evaluate(to => { document.querySelector('.site-nav').scrollLeft = to; }, left); return look(); };
    // An entry is in full view when it is inside the bar and not under a button at an end.
    const clear = (box, state) => box.left >= (state.prev ? state.prev.right : state.menu.left) - 1 && box.right <= (state.next ? state.next.left : state.menu.right) + 1;

    // ---- The bar scrolls, and nothing else pays for it.
    for (const width of [1440, 1280, 900, 601]) {
      const seen = await open('/', width);
      const about = ' ' + JSON.stringify({ width, menu: seen.menu, name: seen.name, tools: seen.tools, room: seen.room });
      assert.equal(seen.overflow, false, 'Nothing is wider than the window' + about);
      assert(seen.cut <= 0, 'The site name is not cut for the menu: ' + seen.cut + about);
      assert(!seen.outside && seen.tools.left >= seen.menu.right + 10, 'The tools stay on the screen, clear of the menu' + about);
      assert(seen.open && !seen.button, 'The menu is a bar' + about);
      assert(seen.room > 100 && seen.left === 0, 'The entries do not fit, and the bar starts at the first of them' + about);
      assert(seen.entries.every(entry => Math.abs(entry.top - seen.entries[0].top) <= 1), 'The entries stand on one line' + about);
      assert(!seen.prev && seen.next, 'One button, at the end of the bar' + about);
      near(seen.next.right, seen.menu.right, 'The button stands at the end of the bar');
      assert(seen.headerHeight <= 76, 'The header is one row: ' + seen.headerHeight);
      assert.equal(seen.scrollbar, 'none', 'The bar hides its own scroll bar: the buttons take its place');
      checks += 10;
    }
    for (const button of await page.locator('.nav-scroll').all()) {
      // The keyboard and a screen reader do not need these buttons: the focus moves the bar.
      assert.equal(await button.getAttribute('tabindex'), '-1');
      assert.equal(await button.getAttribute('aria-hidden'), 'true');
      checks += 2;
    }

    // ---- The wheel over the bar.
    let seen = await open('/', 1280);
    assert(seen.tall > 300, 'The page is long enough to scroll');
    const end = seen.room, middle = [(seen.menu.left + seen.menu.right) / 2, seen.menu.top + seen.menu.height / 2];
    await page.mouse.move(...middle);
    seen = await wheel(240);
    near(seen.left, 240, 'The wheel moves the bar sideways');
    assert.equal(seen.y, 0, 'The wheel over the bar leaves the page where it is');
    assert(seen.prev && seen.next, 'In the middle of the bar both buttons are shown');
    near(seen.prev.left, seen.menu.left, 'The first button stands at the start of the bar');
    seen = await wheel(-100);
    near(seen.left, 140, 'The wheel moves the bar back');
    seen = await wheel(9000);
    near(seen.left, end, 'The wheel moves the bar to its end');
    assert(seen.prev && !seen.next && seen.y === 0, 'At the end of the bar only the first button is left');
    near(seen.entries.at(-1).right, seen.menu.right, 'The last entry is in view', 8);
    checks += 8;
    await page.mouse.wheel(0, 240);
    await page.waitForFunction(() => scrollY > 0, null, { timeout: 5000 });
    seen = await look();
    near(seen.left, end, 'At its end the bar stays, and the wheel moves the page');
    checks++;
    await page.evaluate(() => scrollTo(0, 0));

    // ---- The buttons at the ends.
    seen = await open('/', 900);
    const step = Math.max(160, seen.menu.width * 0.7);
    assert(seen.room > step + 120, 'The bar is long enough for more than one press: ' + seen.room);
    await page.locator('.nav-scroll--next').click();
    seen = await look();
    near(seen.left, step, 'A press moves the bar by most of what is in view', 2);
    assert(!seen.focus && !/nav-scroll/.test(seen.focused), 'A press leaves the focus where it was: ' + seen.focused);
    await page.locator('.nav-scroll--prev').click();
    seen = await look();
    assert(seen.left === 0 && !seen.prev && seen.next, 'A press on the first button moves the bar back');
    checks += 4;
    // A short rest is not worth another press: the bar goes all the way.
    seen = await slide(step + 40);
    await page.locator('.nav-scroll--prev').click();
    seen = await look();
    assert(seen.left === 0 && !seen.prev, 'No short rest is left at the start: ' + seen.left);
    seen = await slide(seen.room - step - 40);
    await page.locator('.nav-scroll--next').click();
    seen = await look();
    assert(Math.abs(seen.left - seen.room) <= 1 && !seen.next, 'No short rest is left at the end: ' + (seen.room - seen.left));
    checks += 2;

    // ---- A panel in a scrolled bar.
    await page.mouse.move(0, 400);
    await page.locator('.nav-dropdown > summary').last().click();
    await page.mouse.move(0, 400);
    seen = await look();
    assert(seen.panel && seen.panel.of === topics.at(-1), 'The panel of the last entry opens');
    assert(seen.panel.left === 0 && seen.panel.width === seen.width, 'The panel is as wide as the window, not as the bar ' + JSON.stringify(seen.panel));
    near(seen.panel.top, seen.headerHeight, 'The panel hangs below the header', 2);
    assert(seen.panel.onTop && seen.panel.height > 80, 'The bar does not cut the panel ' + JSON.stringify(seen.panel));
    assert.equal(seen.overflow, false, 'Nothing is wider than the window with a panel open');
    const before = seen.left;
    await page.mouse.move(seen.width / 2, seen.panel.top + 40);
    seen = await wheel(-200);
    assert.equal(seen.left, before, 'The wheel over a panel leaves the bar where it is');
    assert(seen.panel, 'The panel stays open');
    await page.keyboard.press('Escape');
    checks += 7;

    // ---- The keyboard: the entry that gets the focus is in full view.
    for (const width of [1280, 760]) {
      seen = await open('/', width);
      await page.locator('.site-nav a').first().focus();
      let stops = 0;
      for (let press = 0; press < topics.length * 2 + 2; press++) {
        seen = await look();
        if (!seen.focus) break;
        assert(clear(seen.focus, seen), 'The entry with the focus is in full view, clear of the buttons ' + JSON.stringify({ width, press, focus: seen.focus, menu: seen.menu, prev: seen.prev, next: seen.next }));
        stops++;
        await page.keyboard.press('Tab');
      }
      assert.equal(stops, topics.length * 2, 'The Tab key reaches every entry and its arrow, and no button of the bar');
      near(seen.left, seen.room, 'With the focus the bar has reached its end');
      for (let press = 0; press < topics.length * 2; press++) {
        await page.keyboard.press('Shift+Tab');
        seen = await look();
        assert(seen.focus && clear(seen.focus, seen), 'On the way back the entry with the focus is in full view ' + JSON.stringify({ width, press, focus: seen.focus, menu: seen.menu, prev: seen.prev, next: seen.next }));
      }
      assert.equal(seen.left, 0, 'With the focus the bar is back at its start');
      checks += topics.length * 4 + 3;
    }

    // ---- The entry of the page that is open is in view from the start.
    for (const width of [1280, 760]) {
      for (const index of [0, 7, topics.length - 1]) {
        seen = await open('/' + folder(index) + '/a/', width);
        const about = ' ' + JSON.stringify({ width, index, current: seen.current, menu: seen.menu, left: seen.left, prev: seen.prev, next: seen.next });
        assert.equal(seen.current.length, 1, 'One entry is the way to the page' + about);
        assert(clear(seen.current[0], seen), 'The entry of the page that is open is in full view' + about);
        // Where the entry is in view anyway, the bar stays at its start.
        const there = seen.current[0].right + seen.left <= seen.menu.right - 46;
        assert.equal(seen.left === 0, there, 'The bar moves for it only where it has to' + about);
        assert(index === 0 ? there : index < topics.length - 1 || !there, 'The first entry needs no move, the last one does' + about);
        assert.equal(seen.overflow, false);
        checks += 5;
      }
    }

    // ---- 600px and below: the entries stand below each other behind the menu button.
    seen = await open('/', 600);
    assert(seen.button && !seen.open && !seen.prev && !seen.next, 'At 600px the menu waits behind the menu button');
    await page.locator('.menu-toggle').click();
    seen = await look();
    assert(seen.open && seen.room <= 1 && !seen.prev && !seen.next, 'The open menu does not scroll sideways: ' + seen.room);
    assert(seen.entries.every((entry, index) => index === 0 || entry.top >= seen.entries[index - 1].bottom - 1), 'The entries stand below each other');
    assert(seen.entries.every(entry => entry.left >= 0 && entry.right <= seen.width) && !seen.overflow, 'The entries stay on the screen');
    checks += 4;
    // The window grows: the open menu becomes the bar again.
    await page.setViewportSize({ width: 900, height: 800 });
    seen = await look();
    assert(seen.open && !seen.button && seen.next && !seen.prev, 'In a wider window the menu is the bar again');
    assert(seen.entries.every(entry => Math.abs(entry.top - seen.entries[0].top) <= 1), 'The entries stand on one line again');
    checks += 2;

    assert.deepEqual(errors, []);
    assert.deepEqual(missing, []);
  } finally { await context.close(); }

  // ---- Without JavaScript the bar scrolls by itself.
  const plain = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 900, height: 800 } });
  await serve(plain, path.join(many, 'public'), '', missing);
  try {
    const page = await plain.newPage();
    await page.goto(origin + '/');
    await page.evaluate(() => document.fonts.ready);
    let seen = await page.evaluate(read);
    assert(seen.open && seen.room > 100 && !seen.prev && !seen.next, 'Without JavaScript the bar is there, without buttons');
    assert.notEqual(seen.scrollbar, 'none', 'Without JavaScript the bar shows its scroll bar');
    assert(!seen.overflow && !seen.outside && seen.cut <= 0, 'Nothing is wider than the window without JavaScript');
    await page.evaluate(() => { document.querySelector('.site-nav').scrollLeft = 120; });
    seen = await page.evaluate(read);
    assert.equal(seen.left, 120, 'Without JavaScript the bar can be scrolled');
    checks += 4;
    assert.deepEqual(missing, []);
  } finally { await plain.close(); }
  return checks;
}

(async () => {
  const browser = await chromium.launch({ headless: true, ...(process.env.LEAFY_BROWSER ? { executablePath: process.env.LEAFY_BROWSER } : {}) });
  try {
    for (const sample of cases) {
      const config = {
        baseURL: origin + prefix + '/', title: sample.title || 'Field Notes',
        theme: path.basename(theme), themesDir: path.dirname(theme),
        defaultContentLanguage: 'en', defaultContentLanguageInSubdir: true,
        languages: { en: { locale: 'en-US', label: 'English' }, ja: { locale: 'ja-JP', label: '日本語' } },
        params: sample.params,
      };
      build(work, config);
      await check(browser, config, true);
      if (sample.name === 'Site title and logo') await check(browser, config, false);
      console.log('PASS: ' + sample.name + ' — JA/EN, 320–1440px, header controls and mobile navigation');
    }
    build(many, { baseURL: origin + '/', title: 'Field Notes', theme: path.basename(theme), themesDir: path.dirname(theme), params: { fonts: { google: false } } });
    console.log('PASS: Menu bar with ' + topics.length + ' entries — ' + await strip(browser) + ' checks');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => fs.rmSync(work, { recursive: true, force: true }));
