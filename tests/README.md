# 回帰テスト

テーマの通常利用にテスト環境は不要です。以下は開発時の確認用です。
すべて一時ディレクトリにサイトを生成し、テーマや `exampleSite` の内容を変更しません。

必要な環境は Hugo 0.173.0 以上と Python 3 です。ブラウザーテスト（`.cjs`）には
Node.js、Playwright（`playwright` または `playwright-core`）と Chromium も必要です。
スクリプトによる自動インストールやダウンロードは行いません。

テーマのルートで実行します。

```sh
for f in scripts/check-*.py; do python3 "$f" || break; done
for f in scripts/check-*.cjs; do node "$f" || break; done
```

## 生成したHTMLを読むテスト（Python）

| スクリプト | 確認する内容 |
| --- | --- |
| `check-hupongo.py` | HuPongoが読む情報。Shortcodes先頭の説明と `@param`、`hupongo/shortcodes/*.yaml` の `usage`・`snippet`、見本画像の幅、`hupongo/layouts/*.yaml` とレイアウトの対応、英語の説明 `hupongo/i18n/en.yaml`（すべての説明・引数・使い方・書き出し・レイアウトに英語があること、テーマに無いものやHuPongoが読まない項目が無いこと、日本語が残っていないこと、使い方の中のShortcodesの並びがもとと同じこと）、`theme.toml` の名前と版、サンプルの記事が全言語にそろっていること、同梱のアイコン `static/favicon.png`（Hugoは不要） |
| `check-alerts.py` | `> [!NOTE]` などの囲み。5種類の色・アイコン・見出し、リスト・カード・タブ・手順・タイムラインの中での表示 |
| `check-code.py` | コードブロックの行番号。指定が無ければ表示しないこと、`linenos`（`table`・`inline`・`true`・`false`）と `linenostart`、HuPongoが書き出す全項目の形、サイトの `markup.highlight.lineNos`、行番号のリンク（`anchorlinenos`・`lineanchors`）、`hl_lines`、表やインラインの色指定にならないこと、コピーする文字に番号が入らないこと |
| `check-card.py` | `card` のアイコンと見出しの有無、ホーム向けの `variant`、1行に複数のバッジやアイコン |
| `check-timeline.py` | `timeline`・`event` の並べ替え、最新の1件、状態の色、折りたたみ |
| `check-menu.py` | ヘッダーのメニュー。一番上のフォルダと記事が設定なしで並ぶこと、`navigation.main: false` で外れること、名前と順序の変更、`menus.main` に入れた記事が1回だけ出ること。並び（`weight` の小さい順、`weight` なしは後ろに名前順）が一番上・パネル・フッターで同じで、フォルダの一覧ページとも合うこと。パネルは、2階層目のカードと列、3階層目の名前、その下をまとめる件数（言語ごとの言葉）、`navigation.main` の `false`・`expand`・`overview`、開いているページとそこまでの道筋の印 |
| `check-folder.py` | フォルダのページの一覧。ページだけのフォルダの行（アイコン・名前・説明、説明が無いときの本文の冒頭）、中にページがあるフォルダを含むときの左の項目と右の枠、件数（言語ごとの言葉）、最初に選ぶフォルダ、`layout: news`・`faq`・`landing` のフォルダの扱い、中身が無いフォルダ |
| `check-landing.py` | `layout: landing` のページとフォルダ、パンくず（ホーム以外のすべてのページにあり、読む人の言語のページへ進むこと。ランディングでは本文のすぐ上）、`section` の見出し行、`card` のボタン |
| `check-news.py` | `layout: news` の一覧・カテゴリ・記事・ページ分割、メニュー、`news` Shortcode、「NEW」 |
| `check-faq.py` | `layout: faq` の一覧・質問の種類・短い答え・「詳しく見る」、メニュー |
| `check-pager.py` | 前後のページへのリンクと、フォルダをまたいだ読む順 |
| `check-login.py` | `params.showLogin` の Login / Logout、版ごとの検索索引、ログイン限定ページの内容が公開用の版に出ないこと |
| `check-relative-links.py` | 相対リンクが、要約や一覧に表示されたときも同じ行き先になること |
| `check-site-links.py` | 単一言語・多言語・サブディレクトリ公開の6構成、現在の言語のページへのリンク、静的ファイル・別言語リンクの維持、空のフォルダ |
| `check-storage-links.py` | `params.storage` のパスと配信元 |
| `check-image-paths.py` | 変換した画像の短いファイル名、深い階層、再ビルド |
| `check-social-image.py` | SNS共有画像の選び方。ページの指定、`cover`・`og`・`thumbnail` の自動選択、題を描き込む画像の生成、サイト共通画像（`socialImage`・`og.default`）、`twitter:card`、日英、サブディレクトリ、別ホスト、画像名の特殊文字、ログインした人向けの版の画像の置き場所 |
| `check-vendor-assets.py` | 同梱ライブラリのファイルの完全性、フォントのURL、ライセンスの記録（Hugoは不要） |

## ブラウザーで見るテスト（Node.js）

| スクリプト | 確認する内容 |
| --- | --- |
| `check-header.cjs` | 長い日本語・英語のサイト名、横長と正方形のロゴ、ファビコン、320〜1440pxの表示、メニューとキーボード操作、JavaScriptなしのナビゲーション。600pxを超える幅ではメニューを並べたままにすること（サイト名・メニュー・ツールの位置）、600px以下だけのメニューボタン。項目が14個あるサイトでの横スクロール（ホイール、両端の矢印、開いたパネルの幅、Tabで移った項目・開いているページの項目が見える位置にあること、JavaScriptなしのスクロールバー） |
| `check-article-layout.cjs` | 巨大画像・段組み・右目次・長い表とコード、JavaScript有効／無効で320〜1440pxの横幅 |
| `check-rendering.cjs` | 日英・サブディレクトリ公開、本文・独立・Shortcode内の数式、Mermaid、個別の描画エラー、行アンカーと強調、コピー |
| `check-fragment.cjs` | 見出し・コードの行へのリンクの位置、折りたたみやタブの中の移動先、再読み込み、フレーム内での表示 |
| `check-search.cjs` | 検索ダイアログ。全角・半角・日本語の検索、件数と最大3件の見出しリンク、キーボード操作、狭い画面 |
| `check-credits.cjs` | 日本語単独・日英サブディレクトリ公開、遅延読み込み、ライセンスへのリンク、再試行、Esc・Tab・フォーカス復帰 |
| `check-menu.cjs` | メニューのパネルの配置。左の見出しと右の中身、2列のカード、横に並ぶ列、件数の位置、「一覧を見る」リンクの位置、クリックした行き先、Tabの順、マウスを乗せたとき・開いているページの色、中くらいの幅（601〜900px：見出しが中身の上）、狭い画面 |
| `check-folder.cjs` | フォルダのページの一覧の配置と操作。行の幅と説明の開始位置、本文と一覧の左端、左の項目と右の枠の位置、高い枠の横でも変わらない項目の高さ、クリック・スペースキーでの切り替え、Tabの順、クリックした行き先、戻ったとき・再読み込みしたときの選択、色のコントラスト、狭い画面、JavaScriptなし |
| `check-landing.cjs` | ランディングの幅、パンくずの帯の位置・色・クリックした行き先（`hero` で始まるページでは帯のすぐ下に `hero`、ホームには無し）、帯の見出し、カードの高さとボタンの位置、狭い画面 |
| `check-card-links.cjs` | 全体がリンクのカードと、その中のリンク。クリックした場所ごとの行き先、キーボードのフォーカス |
| `check-table-in-box.cjs` | 囲み・引用・カード・新着の枠の中の表の配色と読みやすさ |
| `check-tasklist.cjs` | チェックリストの印の位置と、背景ごとのコントラスト |

## 実行環境の指定

実行ファイルが標準の場所と異なる場合は、以下を指定できます。

| 環境変数 | 指定するもの |
| --- | --- |
| `LEAFY_HUGO` | Hugoの実行ファイル。省略時は `hugo` |
| `LEAFY_PLAYWRIGHT` | `playwright` または `playwright-core` モジュールの場所 |
| `LEAFY_BROWSER` | Chromiumの実行ファイル。省略時はPlaywrightのChromium |

## HuPongoの見本画像

Shortcodes、`hupongo/shortcodes/*.yaml` の `usage`、またはCSSを変更したときは、見本画像を作り直します。
`usage` をこのテーマでビルドし、ブラウザーで撮影します。環境変数は上と同じです。

```sh
node scripts/build-hupongo-previews.cjs            # すべて
node scripts/build-hupongo-previews.cjs card tab   # 指定したものだけ
python3 scripts/check-hupongo.py
```
