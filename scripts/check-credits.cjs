#!/usr/bin/env node
'use strict';
// Real Hugo output, a browser, and controlled responses verify lazy loading,
// deployment paths, license delivery, retry behavior and modal accessibility.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { chromium } = require(process.env.LEAFY_PLAYWRIGHT || 'playwright');
const theme = path.resolve(__dirname, '..');
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'leafy-credits-'));
const output = path.join(work, 'public');
const origin = 'https://leafy.test';
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.txt': 'text/plain' };
function build(multilingual) {
  const content = path.join(work, 'content');
  fs.rmSync(content, { recursive: true, force: true });
  fs.mkdirSync(content);
  const languages = multilingual ? ['ja', 'en'] : ['ja'];
  for (const language of languages) {
    for (const name of ['_index', 'article']) {
      fs.writeFileSync(path.join(content, name + '.' + language + '.md'),
        `---\ntitle: Credits ${name}\ndraft: false\n---\n\n## Introduction\n\nArticle with theme credits.\n`);
    }
  }
  const prefix = multilingual ? '/review' : '';
  fs.writeFileSync(path.join(work, 'hugo.json'), JSON.stringify({
    baseURL: origin + prefix + '/', title: 'Credits regression',
    theme: path.basename(theme), themesDir: path.dirname(theme),
    defaultContentLanguage: 'ja', defaultContentLanguageInSubdir: multilingual,
    languages: Object.fromEntries(languages.map(language => [language, { locale: language === 'ja' ? 'ja-JP' : 'en-US', label: language === 'ja' ? '日本語' : 'English' }]))
  }));
  execFileSync(process.env.LEAFY_HUGO || 'hugo', ['--source', work, '--cacheDir', path.join(work, 'cache'), '--cleanDestinationDir', '--minify', '--panicOnWarning'], { stdio: 'pipe' });
  assert.deepEqual(fs.readFileSync(path.join(output, 'licenses/leafy/LICENSE.txt')), fs.readFileSync(path.join(theme, 'LICENSE')));
  for (const name of ['OFL.txt', 'manifest.json']) assert.deepEqual(fs.readFileSync(path.join(output, 'licenses/noto-sans-jp', name)), fs.readFileSync(path.join(theme, 'assets/fonts/noto-sans-jp', name)));
  return prefix;
}
async function check(browser, language, prefix) {
  const base = prefix + (prefix ? '/' + language : '') + '/';
  const raw = fs.readFileSync(path.join(output, prefix ? language : '', 'article/index.html'), 'utf8');
  const match = raw.match(/\bdata-credits-src=(?:"([^"]+)"|'([^']+)'|([^\s>]+))/);
  assert(match, 'Article publishes a credits resource URL');
  const source = match[1] || match[2] || match[3];
  assert(source.startsWith(prefix + '/credits/'));
  assert(/\.[a-f0-9]{32,}\.html$/.test(source), 'Shared inventory is fingerprinted');
  assert(!raw.includes('credits-list'), 'Articles omit the credits inventory');
  assert(!raw.includes('/vendor/mermaid/12.0.0/LICENSES/'), 'Article source has no dependency links');
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  let requests = 0, responder = null;
  const errors = [], missing = [];
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin || !url.pathname.startsWith(prefix + '/')) { missing.push(url.href); return route.abort(); }
    if (url.pathname === source) {
      requests += 1;
      if (responder) return responder(route);
    }
    let file = path.join(output, decodeURIComponent(url.pathname.slice(prefix.length)));
    if (url.pathname.endsWith('/')) file = path.join(file, 'index.html');
    if (!fs.existsSync(file) || !fs.statSync(file).isFile()) { missing.push(url.href); return route.abort(); }
    return route.fulfill({ path: file, contentType: mime[path.extname(file)] || 'text/plain' });
  });
  try {
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(origin + base + 'article/');
    const dialog = page.locator('#credits-dialog'), title = page.locator('#credits-title');
    const footer = page.locator('.footer-credits'), close = dialog.locator('[data-credits-close]');
    const retry = dialog.locator('[data-credits-retry]');
    const loaded = () => page.waitForFunction(() => document.querySelectorAll('#credits-dialog .credits-item').length === 6 && document.querySelector('.cdlg-content').getAttribute('aria-busy') === 'false');
    const open = async trigger => { await trigger.click(); assert(await dialog.evaluate(el => el.open)); assert(await title.evaluate(el => el === document.activeElement)); };
    const dismiss = async (method, trigger) => {
      if (method === 'Escape') await page.keyboard.press('Escape');
      else if (method === 'button') await close.click();
      else await page.mouse.click(1, 1);
      await page.waitForFunction(() => !document.querySelector('#credits-dialog').open && !document.documentElement.classList.contains('credits-is-open'));
      assert(await trigger.evaluate(el => el === document.activeElement), 'Focus returns to the opener');
      assert(!await page.locator('html').evaluate(el => el.classList.contains('credits-is-open')), 'Closing restores page scrolling');
    };
    assert.equal(requests, 0, 'No credits are requested on page load');
    assert.equal(await dialog.locator('a').count(), 0, 'No license links in the initial DOM');
    assert.equal(await footer.textContent(), language === 'ja' ? 'ライセンス・クレジット' : 'Licenses & credits');
    await open(footer); await loaded();
    assert.equal(requests, 1);
    assert.deepEqual(await dialog.locator('.credits-name').allTextContents(), ['Leafy', 'Noto Sans JP', 'Mermaid', 'KaTeX', 'Material Symbols Rounded', 'MiniSearch']);
    assert.equal(await dialog.locator('details[open]').count(), 0);
    const links = await dialog.locator('a').evaluateAll(els => els.map(el => ({ href: el.href, target: el.target, rel: el.rel })));
    let local = 0;
    for (const link of links) {
      assert.equal(link.target, '_blank'); assert(link.rel.split(/\s+/).includes('noopener'));
      const url = new URL(link.href);
      if (url.origin !== origin) continue;
      local += 1; assert(url.pathname.startsWith(prefix + '/'));
      const file = path.join(output, decodeURIComponent(url.pathname.slice(prefix.length)));
      assert(fs.existsSync(file) && fs.statSync(file).isFile(), 'License link resolves: ' + link.href);
    }
    assert.equal(local, 102, 'All component and dependency license links remain available');
    assert.equal(links.length - local, 6);
    const overviewFits = await dialog.evaluate(el => { const body = el.querySelector('.cdlg-body'); return body.scrollHeight <= body.clientHeight + 1; });
    assert(overviewFits, 'Desktop overview fits without scrolling');
    for (let i = 0; i < 8; i++) { await page.keyboard.press('Tab'); assert(await dialog.evaluate(el => el.contains(document.activeElement))); assert.notEqual(await page.evaluate(() => document.activeElement.tagName), 'A'); }
    for (let i = 0; i < 8; i++) { await page.keyboard.press('Shift+Tab'); assert(await dialog.evaluate(el => el.contains(document.activeElement))); }
    for (const item of await dialog.locator('.credits-item').all()) {
      await item.locator(':scope > summary').focus(); await page.keyboard.press('Enter'); assert(await item.evaluate(el => el.open));
      await page.keyboard.press('Enter'); assert(!await item.evaluate(el => el.open));
    }
    await dismiss('Escape', footer);
    for (const method of ['button', 'backdrop', 'Escape']) { await open(footer); await dismiss(method, footer); }
    for (const size of [{ width: 320, height: 740 }, { width: 375, height: 812 }, { width: 960, height: 900 }, { width: 844, height: 390 }]) {
      await page.setViewportSize(size); await open(footer);
      await dialog.locator('details').evaluateAll(els => els.forEach(el => { el.open = true; }));
      const bounds = await dialog.evaluate(el => { const body = el.querySelector('.cdlg-body'), box = el.querySelector('.cdlg-box').getBoundingClientRect(), close = el.querySelector('[data-credits-close]').getBoundingClientRect(); return { viewport: innerWidth, page: document.documentElement.scrollWidth, overflow: body.scrollWidth - body.clientWidth, scrollable: body.scrollHeight > body.clientHeight, box: box.toJSON(), close: close.toJSON(), height: innerHeight }; });
      assert(bounds.page <= bounds.viewport && bounds.overflow <= 1, 'No horizontal overflow: ' + JSON.stringify(bounds));
      assert(bounds.box.top >= 0 && bounds.box.bottom <= bounds.height + 1 && bounds.close.bottom <= bounds.height);
      assert(bounds.scrollable, 'Expanded licenses scroll within the dialog');
      await dismiss('button', footer); await open(footer);
      assert.equal(await dialog.locator('details[open]').count(), 0); await dismiss('Escape', footer);
    }
    assert.equal(requests, 1, 'Repeated opens share the fetched content');
    // Recover from both HTTP errors and hosts that return unrelated HTML with 200.
    let attempts = 0;
    responder = async route => { attempts += 1; if (attempts === 1) return route.fulfill({ status: 503, body: 'Unavailable' }); if (attempts === 2) return route.fulfill({ contentType: 'text/html', body: raw }); return route.fulfill({ path: path.join(output, source.slice(prefix.length)), contentType: 'text/html' }); };
    await page.reload(); await open(footer); await retry.waitFor({ state: 'visible' });
    assert.equal(await dialog.locator('.credits-item').count(), 0);
    await retry.click(); await retry.waitFor({ state: 'visible' });
    assert.equal(await dialog.locator('.credits-item').count(), 0);
    await retry.focus(); await page.keyboard.press('Enter'); await loaded();
    assert(await title.evaluate(el => el === document.activeElement));
    await dismiss('Escape', footer); responder = null;
    const beforeSearch = requests;
    // The search dialog has its own way to the credits: they open above it,
    // and the words typed so far and the search dialog itself are kept.
    await page.locator('.site-header [data-search-open]').first().click();
    const input = page.locator('#search-input');
    await input.waitFor({ state: 'visible' });
    await input.fill('unchanged query');
    const search = page.locator('.sdlg [data-credits-open]');
    await open(search); await loaded(); await dismiss('Escape', search);
    assert.equal(await input.inputValue(), 'unchanged query', 'Credits preserve search input');
    assert(await page.locator('dialog.sdlg').evaluate(el => el.open), 'Closing the credits leaves the search dialog open');
    assert.equal(requests, beforeSearch, 'The credits fetched on this page are reused from the search dialog');
    await page.goto(origin + base);
    assert.equal(await dialog.getAttribute('data-credits-src'), source, 'Home and article use the same language resource');
    assert.equal(await dialog.locator('a').count(), 0);
    assert.deepEqual(errors, []); assert.deepEqual(missing, []);
    console.log(`${language} ${prefix || 'root'}: compact lazy credits, all ${local} licenses, retry, keyboard/Escape/focus, search input and 320–1440px PASS`);
    return source;
  } finally { await context.close(); }
}
(async () => {
  let browser, passed = false;
  try {
    browser = await chromium.launch({ executablePath: process.env.LEAFY_BROWSER || undefined, headless: true });
    let prefix = build(false); await check(browser, 'ja', prefix);
    prefix = build(true); const ja = await check(browser, 'ja', prefix), en = await check(browser, 'en', prefix);
    assert.notEqual(ja, en, 'Languages receive separate translated resources');
    passed = true;
  } finally { await browser?.close(); if (passed) fs.rmSync(work, { recursive: true, force: true }); else console.error('Retained fixture:', work); }
})().catch(error => { console.error(error); process.exitCode = 1; });
