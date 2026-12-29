// Large media and wide tables must not expand the article into its TOC.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { chromium } = require(process.env.LEAFY_PLAYWRIGHT || 'playwright');

const theme = path.resolve(__dirname, '..');
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'leafy-article-layout-'));
const prefix = '/review/';
const origin = 'https://leafy.test';
const table = '|' + Array(12).fill('Wide table column').join('|') + '|\n|' + Array(12).fill('---').join('|') + '|\n|' + Array(12).fill('LongContent1234').join('|') + '|';
const article = path.join(work, 'content/article');
fs.mkdirSync(article, { recursive: true });
fs.writeFileSync(path.join(work, 'hugo.json'), JSON.stringify({
  baseURL: origin + prefix, theme: path.basename(theme), themesDir: path.dirname(theme),
  title: 'Article layout regression', defaultContentLanguage: 'ja',
  markup: { goldmark: { renderer: { unsafe: true } } },
}));
fs.writeFileSync(path.join(article, 'large.svg'), '<svg xmlns="http://www.w3.org/2000/svg" width="8000" height="2000"><rect width="8000" height="2000" fill="#07143D"/></svg>');
fs.writeFileSync(path.join(article, 'index.md'), `---
title: Large media and tables
---

## Images

![Huge image](large.svg)

<img src="large.svg" style="width:8000px" alt="Imported image">

## Data table

${table}

{{< columns >}}
{{< column >}}
## Left column

![Column image](large.svg)

${table}
{{< /column >}}
{{< column >}}
## Right column

Content.
{{< /column >}}
{{< /columns >}}

## Code

\`\`\`text {linenos=table}
${'unbroken'.repeat(100)}
second line
\`\`\`

<div class="code-body"><table class="lntable"><tbody><tr><td>1</td><td>Imported code table</td></tr></tbody></table></div>
`);

(async () => {
  execFileSync(process.env.LEAFY_HUGO || 'hugo', ['--source', work, '--cacheDir', path.join(work, 'cache'), '--panicOnWarning'], { stdio: 'pipe' });
  const browser = await chromium.launch({ headless: true, ...(process.env.LEAFY_BROWSER ? { executablePath: process.env.LEAFY_BROWSER } : {}) });
  try {
    for (const javascript of [true, false]) {
      const context = await browser.newContext({ javaScriptEnabled: javascript });
      const errors = [];
      await context.route('**/*', route => {
        const url = new URL(route.request().url());
        assert.equal(url.origin, origin, 'Fixture must not depend on external resources');
        assert(url.pathname.startsWith(prefix));
        let file = path.join(work, 'public', decodeURIComponent(url.pathname.slice(prefix.length)));
        if (url.pathname.endsWith('/')) file = path.join(file, 'index.html');
        assert(fs.existsSync(file), 'Missing resource: ' + file);
        const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
        return route.fulfill({ path: file, contentType: mime[path.extname(file)] || 'application/octet-stream' });
      });
      const page = await context.newPage();
      page.on('pageerror', error => errors.push(error.message));
      await page.goto(origin + prefix + 'article/');
      for (const width of [320, 390, 760, 900, 1050, 1051, 1280, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        const layout = await page.evaluate(() => {
          const body = document.querySelector('.article-main').getBoundingClientRect();
          const toc = document.querySelector('.article-toc').getBoundingClientRect();
          return {
            overflow: document.documentElement.scrollWidth > innerWidth + 1,
            imagesFit: [...document.querySelectorAll('[data-article-body] img')].every(image => image.getBoundingClientRect().width <= image.closest('.content-column,.prose').getBoundingClientRect().width + 1),
            tocFits: innerWidth <= 1050 || body.right <= toc.left,
            wrappers: document.querySelectorAll('.table-wrap').length,
            tables: [...document.querySelectorAll('.prose table:not(.lntable)')].map(table => {
              const scroll = table.closest('.table-wrap') || table;
              return { overflowX: getComputedStyle(scroll).overflowX, scrolls: scroll.scrollWidth > scroll.clientWidth, display: getComputedStyle(table).display };
            }),
            codeTableDisplay: getComputedStyle(document.querySelector('.lntable')).display,
            codeScroll: document.querySelector('.code-block .code-body').scrollWidth > document.querySelector('.code-block .code-body').clientWidth,
          };
        });
        assert.equal(layout.overflow, false, JSON.stringify({ width, javascript, layout }));
        assert(layout.imagesFit && layout.tocFits, 'Images and the article must remain clear of the TOC');
        assert.equal(layout.codeTableDisplay, 'table', 'Ordinary-table CSS must not change Chroma table layout');
        assert(layout.codeScroll, 'Long code remains scrollable');
        assert.equal(layout.wrappers, 2, 'Every data table is written inside its own scrolling box, with or without JavaScript');
        assert.equal(layout.tables.length, 2);
        for (const table of layout.tables) {
          assert.equal(table.overflowX, 'auto');
          assert(table.scrolls, 'A wide data table can still be read by scrolling');
          assert.equal(table.display, 'table');
        }
      }
      assert.deepEqual(errors, []);
      await context.close();
      console.log(`PASS: JS=${javascript} — 320–1440px, huge images, columns, TOC, wide tables and code`);
    }
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => fs.rmSync(work, { recursive: true, force: true }));
