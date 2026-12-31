# Field Notes — Leafy example site

Field Notes is a fictional publication with English and Japanese editions. All example text is original demo content; no real institution, person, event, or research result is represented. Fonts, icons, and scripts are bundled with the theme. The example needs no images, external font service, migration data, or site-specific scripts.

日本語版は `/ja/`、英語版は `/` で表示します。ヘッダーの言語切り替えで、同じページの日本語版・英語版を行き来できます。本文は `content/` 配下の `*.ja.md`（日本語）と `*.en.md`（英語）にあります。

The example's `hugo.yaml` contains site choices, not theme defaults. Leafy supplies optional defaults from its own `hugo.toml`; the project overrides only the values it needs.

## Run the example as its own site

From the Leafy theme directory, copy the example and the theme into a separate project:

```sh
mkdir -p ../field-notes/themes
cp -R exampleSite/. ../field-notes/
cp -R . ../field-notes/themes/leafy
cd ../field-notes
hugo server
```

Open the address printed by Hugo for English, or append `ja/` to open Japanese (normally `http://localhost:1313/ja/`). To create the public files, run:

```sh
hugo
```

Hugo alone builds every page, renders math, writes the search index, and publishes the bundled fonts, icons, Mermaid, and MiniSearch. Node.js is not required. Use the Hugo version required by the theme; this example was checked with Hugo 0.173.0 and 0.173.2.

## Settings the site must carry

Hugo does not read `markup` settings from a theme. The `markup` block at the end of `hugo.yaml` is what Leafy expects from a site; copy it into your own configuration:

```yaml
markup:
  goldmark:
    extensions:
      passthrough:
        enable: true
        delimiters:
          inline: [['\(', '\)']]
          block: [['\[', '\]'], ['$$', '$$']]
    parser:
      autoHeadingID: true
      autoHeadingIDType: github
    renderer:
      unsafe: true
```

Without `passthrough`, math written as `\(...\)`, `\[...\]`, or `$$...$$` is shown as typed. Without `unsafe: true`, HTML written in the text (`<u>`, `<kbd>`, `<br>`) is left out. Code highlighting needs no site setting.

## Change the accent color

The example uses a navy seed in `hugo.yaml`:

```yaml
params:
  BaseColor: '#07143D'
```

Change that value to `'#F8BBD0'` for light pink, or `'#245CF2'` for brighter blue, and rebuild. The theme derives the colors used for navigation, headings, links, controls, cards, and background surfaces. Notes, timeline states, and syntax highlighting keep their semantic colors.

## Languages

The example uses Hugo's standard language configuration:

```yaml
defaultContentLanguage: en
defaultContentLanguageInSubdir: false
languages:
  en:
    label: English
    locale: en-US
    weight: 10
  ja:
    label: 日本語
    locale: ja-JP
    weight: 20
```

English pages are published at the root, without an `/en/` prefix; Japanese pages are published under `/ja/`. Every page has both versions. Hugo pairs them by filename, so the language control links to the corresponding translated page rather than returning to its homepage:

```text
content/
  _index.en.md               # English home
  _index.ja.md               # Japanese home
  about.en.md                # /about/
  about.ja.md                # /ja/about/
  guides/
    _index.en.md             # English folder
    _index.ja.md             # Japanese folder
```

Links in the text and in shortcode arguments are written without a language prefix (`/guides/`); the theme resolves them to the page of the current language. The site's description, subtitle, organization, and copyright are localized in `hugo.yaml`. The theme itself does not define site languages.

Because every file carries its language in the name, the same content also works as a one-language site: keep the files of one language, drop the suffix (`about.ja.md` → `about.md`), and set `defaultContentLanguage`. HuPongo does exactly this when it imports the example into a new site.

To add another language, add an entry under `languages` and matching translated files. Localize custom site values under `languages.<language>.params`. Shared interface strings live in the theme's `i18n` dictionaries; add further translations in the project's `i18n/` directory. See the [theme documentation](../README.md#言語) for a Japanese, English, and French example.

## What to edit

| File (`.en.md` / `.ja.md`) | What it shows |
| --- | --- |
| `content/_index` | The home page: `hero`, `specs`, `news`, `section`, `card-grid`, and the footer group labels |
| `content/start` | A page with `layout: landing`: only its own text, across the full width, under the breadcrumbs |
| `content/guides/` | An ordinary folder. Its folders become menu groups and its pages become links |
| `content/guides/writing/readable-pages` | Headings, the table of contents, the five notes written as `> [!NOTE]`, two columns |
| `content/guides/writing/components` | Cards, tabs, steps, checklists, a timeline, folded details, badges, icons, buttons |
| `content/guides/writing/code-examples` | Code filenames, line numbers, highlighted lines, linked line numbers, copying |
| `content/guides/writing/math` | Inline and block math, rendered by Hugo with local KaTeX styles and fonts |
| `content/guides/writing/diagrams` | The locally bundled Mermaid renderer; no CDN is required |
| `content/journal/` | Ordinary articles in a folder that the menu shows as a single link (`expand: false`) |
| `content/news/` | A folder with `layout: news`: articles newest first; its folders are categories |
| `content/faq/` | A folder with `layout: faq`: each page is one question; its folders are kinds of questions |
| `content/about` | A page at the top of the site: in the menu without a setting, and added to the footer from its own front matter |

Folders and pages at the top of `content/` (`guides`, `start`, `about`) appear in the header menu without any setting. `params.navigation.main` takes one out (`false`), changes a label, or keeps a folder closed. Footer placement belongs to each page's `params.navigation.footer`. `hugo.yaml` shows, commented out, how to add external links with `menus.main` and a version menu with `params.versions`.

## Search

Search needs no page and no extra build step. Hugo writes one index per language; the browser loads it the first time the search dialog is used, and the bundled MiniSearch runs the search locally.

Open the dialog with the header's search button, `Ctrl/⌘+K`, or `/`. Results show the page and up to three matching headings, each with its own link. The arrow keys select a result, `Enter` opens it, and `Esc` closes the dialog. Search works with `hugo server` as well as with the published files.

## Bundled libraries and credits

The footer and the search dialog open a compact “Licenses & credits” dialog. Detailed notices are loaded only on first open from one generated file per language. Publish `credits/`, `licenses/`, `fonts/`, and `vendor/` along with the rest of the generated site. See [THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md) for the versions, original license files, provenance, and distribution notes.
