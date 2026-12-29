#!/usr/bin/env node
'use strict';
// Draws hupongo/shortcodes/<name>.preview.png from the "usage" of
// hupongo/shortcodes/<name>.yaml: the example is built by Hugo with this theme
// and photographed in a browser, so the picture HuPongo shows is what the
// shortcode prints. Run it after changing a shortcode, its usage or the CSS.
//
//   node scripts/build-hupongo-previews.cjs            every shortcode
//   node scripts/build-hupongo-previews.cjs card tab   only these
//
// LEAFY_HUGO, LEAFY_PLAYWRIGHT and LEAFY_BROWSER choose the programs, as for
// the checks (tests/README.md). Nothing is installed or downloaded.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const zlib = require('node:zlib');
const { execFileSync } = require('node:child_process');
const { chromium } = require(process.env.LEAFY_PLAYWRIGHT || 'playwright');

const theme = path.resolve(__dirname, '..');
const source = path.join(theme, 'hupongo/shortcodes');
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'leafy-previews-'));
const output = path.join(work, 'public');
const origin = 'https://leafy.test';
// The picture is 1080 px wide: a column of 540 px at twice the density.
const WIDTH = 540;
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff': 'font/woff', '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.webm': 'video/webm' };

// The block scalar "usage: |" of a description file, without its indentation.
function usage(file) {
  const lines = fs.readFileSync(file, 'utf8').split('\n');
  const start = lines.findIndex(line => /^usage:\s*\|/.test(line));
  if (start < 0) throw new Error(`${file}: no "usage: |"`);
  const body = [];
  for (const line of lines.slice(start + 1)) {
    if (/^\S/.test(line)) break;
    body.push(line.replace(/^ {2}/, ''));
  }
  return body.join('\n').replace(/\s+$/, '') + '\n';
}

// A plain picture for the poster of the video example (no file is bundled).
function png(width, height, [r, g, b]) {
  const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = buffer => { let c = 0xffffffff; for (const byte of buffer) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => { const head = Buffer.alloc(4); head.writeUInt32BE(data.length); const body = Buffer.concat([Buffer.from(type), data]); const tail = Buffer.alloc(4); tail.writeUInt32BE(crc(body)); return Buffer.concat([head, body, tail]); };
  const header = Buffer.alloc(13); header.writeUInt32BE(width, 0); header.writeUInt32BE(height, 4); header[8] = 8; header[9] = 2;
  const row = Buffer.concat([Buffer.from([0]), Buffer.alloc(width * 3, 0).map((_, i) => [r, g, b][i % 3])]);
  const pixels = Buffer.concat(Array.from({ length: height }, () => row));
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header), chunk('IDAT', zlib.deflateSync(pixels)), chunk('IEND', Buffer.alloc(0))]);
}

const wanted = process.argv.slice(2);
const names = fs.readdirSync(source).filter(name => name.endsWith('.yaml')).map(name => name.slice(0, -5))
  .filter(name => !wanted.length || wanted.includes(name)).sort();
if (!names.length) throw new Error('no shortcode to draw');

const write = (file, text) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, text); };
write(path.join(work, 'hugo.json'), JSON.stringify({
  baseURL: origin + '/', title: 'Leafy', locale: 'ja-JP', defaultContentLanguage: 'ja',
  theme: path.basename(theme), themesDir: path.dirname(theme),
  // Fixed, so that the pictures do not change with the day they are drawn.
  params: { news: { newDays: 0 } },
  markup: { goldmark: { renderer: { unsafe: false } } },
}));
write(path.join(work, 'layouts/preview.html'), '{{ define "main" }}<div id="preview" class="prose">{{ partial "render-content.html" . }}</div>{{ end }}\n');
write(path.join(work, 'content/_index.md'), '---\ntitle: Leafy\n---\n');
for (const name of names) {
  write(path.join(work, `content/preview/${name}.md`), `---\ntitle: ${name}\nlayout: preview\n---\n\n${usage(path.join(source, name + '.yaml'))}`);
}
// What the news example lists.
write(path.join(work, 'content/news/_index.md'), '---\ntitle: お知らせ\nlayout: news\n---\n');
write(path.join(work, 'content/news/notice/_index.md'), '---\ntitle: ご案内\nweight: 10\n---\n');
write(path.join(work, 'content/news/release/_index.md'), '---\ntitle: リリース\nweight: 20\n---\n');
[['notice/maintenance', '2026-12-21', '年末年始の受付について', '12/29 から 1/3 まで、受付を休みます。お急ぎの方は、フォームからご連絡ください。'],
  ['release/search', '2026-12-10', '検索を新しくしました', 'サイト内の検索を、見出しごとに探せるようにしました。'],
  ['notice/guide', '2026-11-28', '利用ガイドを公開しました', 'はじめての方に向けた利用ガイドを公開しました。'],
  ['release/design', '2026-11-05', '配色を見直しました', 'サイト全体の配色を見直しました。']]
  .forEach(([file, date, title, text]) => write(path.join(work, `content/news/${file}.md`), `---\ntitle: ${title}\ndate: ${date}\n---\n\n${text}\n`));
fs.mkdirSync(path.join(work, 'static/media'), { recursive: true });
fs.writeFileSync(path.join(work, 'static/media/demo-poster.png'), png(960, 540, [19, 35, 66]));

execFileSync(process.env.LEAFY_HUGO || 'hugo', ['--source', work, '--cacheDir', path.join(work, 'cache'), '--cleanDestinationDir', '--panicOnWarning'], { stdio: 'inherit' });

(async () => {
  const browser = await chromium.launch(process.env.LEAFY_BROWSER ? { executablePath: process.env.LEAFY_BROWSER } : {});
  try {
    const context = await browser.newContext({ viewport: { width: WIDTH, height: 900 }, deviceScaleFactor: 2, reducedMotion: 'reduce', locale: 'ja-JP' });
    await context.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin !== origin) return route.abort();
      let file = path.join(output, decodeURIComponent(url.pathname));
      if (url.pathname.endsWith('/')) file = path.join(file, 'index.html');
      if (!fs.existsSync(file) || !fs.statSync(file).isFile()) return route.abort();
      return route.fulfill({ path: file, contentType: mime[path.extname(file)] || 'text/plain' });
    });
    const page = await context.newPage();
    for (const name of names) {
      await page.goto(`${origin}/preview/${name}/`, { waitUntil: 'networkidle' });
      // Only the example: no header, no footer, the column as wide as the window.
      await page.addStyleTag({ content: `
        .site-header, .site-footer, .skip-link { display: none !important; }
        html, body { background: #fff; }
        main { overflow-x: clip; }
        #preview { box-sizing: border-box; width: ${WIDTH}px; padding: 18px; container-type: inline-size; }
        #preview > :first-child { margin-top: 0 !important; }
        #preview > :last-child { margin-bottom: 0 !important; }
        #preview > .lp-hero { min-height: 0; margin: -18px 0 !important; }` });
      await page.evaluate(() => document.fonts.ready);
      // The example names a video that does not exist: show its poster, not
      // the mark of a player that is still loading.
      await page.evaluate(() => document.querySelectorAll('video').forEach(video => {
        const still = video.cloneNode(false);
        still.removeAttribute('src');
        video.replaceWith(still);
      }));
      await page.waitForTimeout(200);
      const target = path.join(source, `${name}.preview.png`);
      await page.locator('#preview').screenshot({ path: target });
      console.log(path.relative(theme, target));
    }
  } finally {
    await browser.close();
    fs.rmSync(work, { recursive: true, force: true });
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
