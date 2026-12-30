#!/usr/bin/env node
"use strict";

// Build an isolated fixture, then serve every asset from local disk to Chromium.
// Override LEAFY_HUGO, LEAFY_PLAYWRIGHT, and LEAFY_BROWSER as needed.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { chromium } = require(process.env.LEAFY_PLAYWRIGHT || "playwright");
const theme = path.resolve(__dirname, "..");
const work = fs.mkdtempSync(path.join(os.tmpdir(), "leafy-rendering-"));
const output = path.join(work, "public");
const origin = "https://leafy.test";
const prefix = "/review/";

async function main() {
  fs.mkdirSync(path.join(work, "content"));
  const source = fs.readFileSync(path.join(theme, "tests/fixtures/rendering/content.md"), "utf8");
  for (const suffix of ["en", "ja"]) {
    fs.writeFileSync(path.join(work, `content/probe.${suffix}.md`), source);
    fs.writeFileSync(path.join(work, `content/plain.${suffix}.md`), "---\ntitle: Plain page\n---\n\nOrdinary text.");
    fs.writeFileSync(path.join(work, `content/nested.${suffix}.md`), "---\ntitle: Nested math only\n---\n\n{{< card >}}Nested \\(\\sqrt{9} = 3\\){{< /card >}}");
  }
  const config = {
    baseURL: origin + prefix, title: "Rendering regression", theme: path.basename(theme), themesDir: path.dirname(theme),
    defaultContentLanguage: "en", defaultContentLanguageInSubdir: true,
    languages: { en: { locale: "en-US", label: "English" }, ja: { locale: "ja-JP", label: "日本語" } },
    markup: { goldmark: { extensions: { passthrough: { enable: true, delimiters: { inline: [["\\(", "\\)"]], block: [["\\[", "\\]"], ["$$", "$$"]] } } } } }
  };
  fs.writeFileSync(path.join(work, "hugo.json"), JSON.stringify(config));
  const build = spawnSync(process.env.LEAFY_HUGO || "hugo", ["--source", work, "--destination", output, "--cacheDir", path.join(work, "cache"), "--minify"], { encoding: "utf8" });
  if (build.error) throw build.error;
  assert.equal(build.status, 0, build.stdout + build.stderr);
  assert.match(build.stdout + build.stderr, /unable to render formula/, "Invalid math must warn without aborting the build");
  const launch = { headless: true, args: ["--no-sandbox"] };
  if (process.env.LEAFY_BROWSER) launch.executablePath = process.env.LEAFY_BROWSER;
  const browser = await chromium.launch(launch);
  try {
    for (const javascript of [true, false]) {
      const context = await browser.newContext({ javaScriptEnabled: javascript, viewport: { width: 1280, height: 900 } });
      const missing = [], external = [], requests = [], errors = [];
      await context.route("**/*", route => {
        const url = new URL(route.request().url());
        requests.push(url.pathname);
        if (url.origin !== origin || !url.pathname.startsWith(prefix)) { external.push(url.href); return route.abort(); }
        let file = path.join(output, decodeURIComponent(url.pathname.slice(prefix.length)));
        if (url.pathname.endsWith("/")) file = path.join(file, "index.html");
        if (!fs.existsSync(file)) { missing.push(url.href); return route.abort(); }
        const mime = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".mjs": "text/javascript", ".woff": "font/woff", ".woff2": "font/woff2", ".ttf": "font/ttf", ".svg": "image/svg+xml" };
        return route.fulfill({ path: file, contentType: mime[path.extname(file)] || "application/octet-stream" });
      });
      const page = await context.newPage();
      page.on("pageerror", error => errors.push(error.message));
      for (const language of ["en", "ja"]) {
        requests.length = 0;
        await page.goto(origin + prefix + language + "/plain/");
        assert(!requests.some(url => url.includes("/vendor/mermaid/")), "Pages without diagrams must not fetch Mermaid");
        assert.equal(await page.locator('link[href*="/vendor/katex/"]').count(), 0, "Pages without math must not load KaTeX");
        await page.goto(origin + prefix + language + "/nested/");
        assert.equal(await page.locator('.math--inline .katex').count(), 1);
        assert.equal(await page.locator('link[href*="/vendor/katex/"]').count(), 1, "Math used only in a shortcode must still load its stylesheet");
        await page.goto(origin + prefix + language + "/probe/#sample--3");
        await page.evaluate(() => document.fonts.ready);
        assert.equal(await page.locator(".math--inline .katex").count(), 3, "Inline math works inside prose and shortcodes");
        assert.equal(await page.locator(".math--block .katex").count(), 3);
        assert.equal(await page.locator(".math--error").count(), 1);
        assert.equal(await page.locator("pre.mermaid").count(), 3, "Nested fenced examples must stay literal");
        assert.match(await page.locator(".code-block").last().locator("template.code-source").evaluate(el => el.content.textContent), /{{< card >}}Literal shortcode{{< \/card >}}/);
        assert.deepEqual(await page.locator(".code-block").evaluateAll(blocks => blocks.map(block => block.querySelectorAll(".ln").length)), [3, 2, 0, 0, 0], "Only the code blocks that ask for line numbers (linenos) show them");
        if (javascript) {
          await page.waitForFunction(() => [...document.querySelectorAll("pre.mermaid")].every(el => ["ready", "error"].includes(el.dataset.renderState)));
          assert.equal(await page.locator('pre.mermaid[data-render-state="ready"] svg').count(), 2, "Invalid diagram must not stop later valid diagrams");
          assert.equal(await page.locator('pre.mermaid[data-render-state="error"]').count(), 1);
          assert.equal(await page.locator("pre.mermaid script").count(), 0, "Invalid source remains escaped");
          assert.equal(await page.locator(".mermaid-error").count(), 1);
          await page.waitForFunction(() => document.getElementById("sample--3").closest(".line").classList.contains("is-line-target"));
          await page.evaluate(() => Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async text => { window.copiedSource = text; } } }));
          await page.locator(".code-block").first().locator(".code-copy").click();
          assert.equal(await page.evaluate(() => window.copiedSource), "first = 1\nsecond = first + 1\nprint(second)", "Copy must exclude line numbers and anchor markup");
          await page.getByRole("link", { name: "Line one", exact: true }).click();
          await page.waitForFunction(() => document.getElementById("sample--1").closest(".line").classList.contains("is-line-target"));
          assert.equal(await page.locator(".is-line-target").count(), 1);
          await page.getByRole("link", { name: "Ordinary heading", exact: true }).click();
          await page.waitForFunction(() => !document.querySelector(".is-line-target"));
          await page.getByRole("link", { name: "Unicode anchor", exact: true }).click();
          await page.waitForFunction(() => document.getElementById("日本語-10").closest(".line").classList.contains("is-line-target"));
          assert.equal(await page.locator(".code-block .hl").count(), 1, "Author-selected highlighted lines must stay highlighted");
          const line = await page.locator(".is-line-target").boundingBox();
          const header = await page.locator(".site-header").boundingBox();
          assert(line.y >= header.y + header.height - 1, "Sticky header must not cover the targeted line");
          await page.goto(origin + prefix + language + "/probe/#%E0%A4%A");
          await page.waitForFunction(() => [...document.querySelectorAll("pre.mermaid")].every(el => ["ready", "error"].includes(el.dataset.renderState)));
        } else {
          assert.match(await page.locator("pre.mermaid").first().textContent(), /flowchart LR/);
          assert.equal(await page.locator('a[href="#sample--3"]').count(), 2, "Native code anchors work without JavaScript");
        }
        for (const width of [320, 390, 768, 1280]) {
          await page.setViewportSize({ width, height: 900 });
          const state = await page.evaluate(() => ({
            overflow: document.documentElement.scrollWidth > innerWidth + 1,
            inline: [...document.querySelectorAll(".math--inline")].map(el => ({ display: getComputedStyle(el).display, x: getComputedStyle(el).overflowX, y: getComputedStyle(el).overflowY })),
            scrolls: [...document.querySelectorAll(".code-body")].some(el => el.scrollWidth > el.clientWidth),
            gap: (() => { const line = document.getElementById("sample--1").closest(".line"); return line.querySelector(".cl").getBoundingClientRect().left - line.querySelector(".ln").getBoundingClientRect().right; })(),
            // A block without line numbers: how far its text starts from the left edge of the block.
            plain: [...document.querySelectorAll(".code-block")].filter(block => !block.querySelector(".ln")).map(block => { const range = document.createRange(); range.selectNodeContents(block.querySelector(".cl")); return Math.round(range.getBoundingClientRect().left - block.querySelector(".code-body").getBoundingClientRect().left); })
          }));
          assert(!state.overflow, `${language}/${javascript}/${width}: page overflow`);
          assert(state.inline.every(item => item.display === "inline" && item.x === "visible" && item.y === "visible"), "Inline math must not have scrollbars");
          assert(state.scrolls, "Long code must scroll locally");
          assert(state.gap >= 0, "Code text must not overlap the line-number gutter");
          assert(state.plain.length === 3 && state.plain.every(left => left >= 12 && left <= 24), "Code without line numbers starts at the padding of the block: " + state.plain);
        }
      }
      assert.deepEqual(external, [], "All fonts, diagram chunks, and styles must load locally");
      assert.deepEqual(missing, [], "All requested bundled assets must exist");
      assert.deepEqual(errors, [], "No uncaught browser errors");
      await context.close();
      console.log(`PASS JS=${javascript}: bilingual math, errors, literal examples, code anchors, local assets, mobile overflow`);
    }
  } finally { await browser.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => {
  if (process.env.LEAFY_KEEP_FIXTURE) console.log("Fixture retained at " + work);
  else fs.rmSync(work, { recursive: true, force: true });
});
