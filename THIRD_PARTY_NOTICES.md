# Third-Party Notices

Leafy's own code is licensed under the [MIT License](LICENSE). Bundled
third-party assets retain their respective licenses below. The icon font is
licensed under Apache License 2.0; the theme's MIT license does not replace
those terms.

The footer and the search dialog open a shared "Licenses & credits" dialog.
Its inventory is fetched only on the first open, from a fingerprinted HTML
file under `credits/`, one per language. Articles contain only a small dialog
shell. Publish that directory and the license files with the generated site.
The dialog complements the original notices; it does not replace them or
resolve distribution requirements. Leafy's MIT license is published unchanged
as `licenses/leafy/LICENSE.txt`.

## Noto Sans JP

- Official font repository: https://github.com/google/fonts/tree/main/ofl/notosansjp
- Bundled Google Fonts distribution: v56, normal style, variable weights 100–900
- License: [SIL Open Font License 1.1](assets/fonts/noto-sans-jp/OFL.txt)
- Copyright: 2014–2021 Adobe, with Reserved Font Name 'Source'
- Exact source URLs, hashes and byte counts: [manifest.json](assets/fonts/noto-sans-jp/manifest.json)
- Original integration/source notes: [README.md](assets/fonts/noto-sans-jp/README.md)

The 124 WOFF2 subsets are unchanged. File names identify their version and
subset. The font stylesheet publishes the original license alongside the
fonts; additional copies of the license, source manifest and notice are
published under `licenses/noto-sans-jp/` for the credits dialog. Keep these
notices with redistributed fonts. System fonts such as Consolas are not bundled.

## Mermaid 12.0.0 and bundled dependencies

- Unmodified official ESM distribution: [static/vendor/mermaid/12.0.0/](static/vendor/mermaid/12.0.0/)
- Mermaid license: [MIT](LICENSES/Mermaid-MIT.txt)
- Complete notices and source availability: [NOTICE.txt](static/vendor/mermaid/12.0.0/NOTICE.txt)
- Exact dependency versions, source URLs, and archive checksums: [PROVENANCE.json](static/vendor/mermaid/12.0.0/PROVENANCE.json)
- Original dependency licenses and notices: [LICENSES/](static/vendor/mermaid/12.0.0/LICENSES/)

The included libraries use MIT, ISC, BSD-3-Clause, Apache-2.0, EPL-1.0,
and EPL-2.0 licenses. DOMPurify's Apache-2.0 option is used. Mermaid itself
is MIT-licensed, but that does not relicense the embedded dependencies.
ELK/elkjs and Eclipse runtime components retain their Eclipse licenses;
the notice identifies their corresponding source repositories, release
archives, additional upstream patch, and Maven source JARs. The original
upstream notices are preserved. Leafy does not modify the vendor code.

## KaTeX 0.18.4 stylesheet and fonts

- Unmodified official distribution assets: [static/vendor/katex/0.18.4/](static/vendor/katex/0.18.4/)
- CSS/code: [MIT License](LICENSES/KaTeX-MIT.txt), Khan Academy and contributors
- Fonts: [SIL Open Font License 1.1](LICENSES/OFL-1.1.txt)
- Font copyright and Reserved Font Names: [FONT-NOTICES.txt](static/vendor/katex/0.18.4/FONT-NOTICES.txt)
- Scope and distribution notice: [NOTICE.txt](static/vendor/katex/0.18.4/NOTICE.txt)
- Source and checksums: [PROVENANCE.json](static/vendor/katex/0.18.4/PROVENANCE.json)

The font notices are read from the original font files rather than inferred
from the npm package's MIT license field. The fonts are unchanged. This
stylesheet matches the KaTeX version embedded in Hugo 0.173.0. Mermaid's
own bundled KaTeX JavaScript version is recorded separately in its manifest.

Hugo publishes both versioned vendor directories, including their notices,
licenses, provenance, and file manifests. Retain those files when packaging
the theme, an application using it, or a generated site. The licenses of
Leafy's own source code and of each bundled component remain distinct.

## Icon font (Google Material Symbols Rounded)

Attribution: Google, Material Symbols.

- File: `static/fonts/icomoon.woff`, font name "Notey Material Symbols"
- Taken unchanged from the Notey theme 0.21 (https://github.com/ochipin/notey),
  which built it from official Google SVGs
- Upstream project: https://github.com/google/material-design-icons
- Upstream revision: `40a7a292a79d9394157e1ea24f83d52d5e17c556` (2026-09-11)
- License: [Apache License 2.0](static/fonts/LICENSES/Apache-2.0.txt)
- Attribution and the record of modifications: [NOTICE.txt](static/fonts/NOTICE.txt)
- Per-icon source URLs, SHA-256 checksums, variants and codepoints:
  [icon-sources.json](static/fonts/icon-sources.json)
- CSS names and codepoints: `assets/css/icons.css`

The glyphs were converted from the upstream SVGs to font outlines by the Notey
contributors; the notice above states those changes, as the license requires.
Leafy does not change the font. The `icomoon.woff` file name and the CSS
family name `icomoon` are kept from Notey; the font is not generated with
IcoMoon. Hugo publishes the font with its license, notice and source record
under `fonts/`. Keep those files with the font when distributing the theme
or a generated site.

## MiniSearch 7.2.0 search

- Unmodified official ES module build: [static/vendor/minisearch/7.2.0/minisearch.js](static/vendor/minisearch/7.2.0/minisearch.js)
- Copyright: 2022 Luca Ongaro
- License: [MIT](LICENSES/MiniSearch-MIT.txt)
- Published license copy: [LICENSE](static/vendor/minisearch/7.2.0/LICENSE)
- Source and checksums: [PROVENANCE.json](static/vendor/minisearch/7.2.0/PROVENANCE.json)

MiniSearch has no runtime dependencies. Hugo generates the search index JSON
(`search/<language>.<hash>.json`) at build time, and the browser loads the
module and the index on the first search. No separate indexing command is
needed. Hugo publishes the versioned vendor directory, including its license
and provenance; keep those files when distributing the generated site.

## Updating notices

Run `python3 scripts/check-vendor-assets.py` from the theme directory. The
check is offline and verifies every recorded file, all Mermaid ESM imports,
all CSS font URLs, dependency license records, the KaTeX font notices, and
the MiniSearch module.

When upgrading a library, verify its source and dependency inventory and
update the corresponding notices. Keep `static/licenses/leafy/LICENSE.txt`
identical to the theme's `LICENSE`, and the Noto license and source manifest
identical to the copies in `assets/fonts/noto-sans-jp/`. Keep the explicit
license links in `layouts/_partials/credits-content.html` in sync with the
inventories.

The Mermaid, KaTeX and MiniSearch inventories and the icon font were carried
over from the matching, pinned Notey distributions without changing upstream
license texts or source records.
