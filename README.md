# Leafy

白を基調に、ひとつの色からサイトの配色を作るHugoテーマです。ドキュメント、お知らせ、よくある質問、紹介ページを1つのサイトにまとめられます。コンテンツの階層から作るメガメニュー、本文の目次、サイト内検索、組み合わせて使う20個のShortcodes、コードのコピー、数式・Mermaidの図を備えています。

[Notey](https://github.com/ochipin/notey) の兄弟にあたるテーマです。デスクトップアプリ [HuPongo](#hupongoで使う) に対応し、記事の書き方（Shortcodes・レイアウト・フロントマター）はHuPongoの標準テーマNoteyと同じです。名前は、本のページを指す leaf から取りました。

**Hugo 0.173.0以上のStandard版**で動作します。SassもNode.jsも不要で、検索の索引もHugoのビルドだけで作ります。言語の構成にはHugo標準の多言語機能を使い、共通UIの翻訳辞書は日本語と英語を同梱しています。

## はじめる

このディレクトリを自分のサイトの `themes/leafy/` に置き、`hugo.yaml` に次を記述します。

```yaml
baseURL: https://example.org/
locale: ja-JP
defaultContentLanguage: ja
title: サイトの名前
theme: leafy
params:
  BaseColor: '#F8BBD0'
  description: サイトの紹介文

# Leafyが前提にするMarkdownの設定（下の「サイト側に必要な設定」を参照）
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

`content/_index.md` にホームの本文、`content/guides/_index.md` と `content/guides/first.md` などにフォルダと記事を作り、`hugo server` で確認します。公開用の生成は `hugo` です。

動く例は [exampleSite](exampleSite/README.md) にあります。英語版（`/`）と日本語版（`/ja/`）を備えた架空の読み物サイト「Field Notes」で、テーマ以外のテンプレート・画像・データを必要としません。

### サイト側に必要な設定

Hugoは、テーマの設定ファイルにある `markup` をサイトへ引き継ぎません。次の2つを使う場合は、上の `markup` をサイトの設定ファイルに記述してください。

| 設定 | 記述しない場合 |
| --- | --- |
| `markup.goldmark.extensions.passthrough` | `\(...\)`・`\[...\]`・`$$...$$` の数式を変換せず、書いた文字のまま表示します。`math` のコードフェンスは設定なしでも使えます |
| `markup.goldmark.renderer.unsafe: true` | 本文に書いたHTML（`<u>`・`<kbd>`・`<br>` など）を出力しません |

`parser.autoHeadingIDType: github` は、日本語の見出しにも読めるIDを付けるための指定です。コードの配色はテーマのコードブロックが自分で指定するため、`markup.highlight` の設定は不要です。すべてのコードブロックに行番号を表示したい場合だけ、`markup.highlight.lineNos: true` を記述します（下の「記事・目次・コード」を参照）。

## HuPongoで使う

HuPongoで開いたサイトに、このテーマのZIPをテーマとして追加し、切り替えます。テーマの名前は `theme.toml` の `name` から `leafy` になります。

| HuPongoの機能 | Leafyが用意しているもの |
| --- | --- |
| Shortcodesの一覧と引数の入力欄 | [layouts/_shortcodes/](layouts/_shortcodes/) の各ファイル先頭にある説明と `@param` |
| 使い方・挿入する書き出し・見本の画像 | [hupongo/shortcodes/](hupongo/shortcodes/) の `<名前>.yaml` と `<名前>.preview.png` |
| ページの「レイアウト」の選択肢 | [hupongo/layouts/](hupongo/layouts/) の `news.yaml`・`faq.yaml`・`landing.yaml` |
| 英語の画面に出す、上の3つの説明 | [hupongo/i18n/en.yaml](hupongo/i18n/en.yaml)（後述の「HuPongoに出す説明の英語」） |
| 記事がまだないサイトに取り込むサンプル | [exampleSite/content/](exampleSite/content/)（言語ごとに `*.ja.md`・`*.en.md`。サイトの言語の版だけを取り込む） |
| ログインした人向けの版（Login / Logout） | HuPongoが書き込む `params.showLogin`・`params.logoutURL` に対応（後述の「バージョン・ログイン・外部の保存場所」） |
| 新しいサイトの設定が参照する `/favicon.png` | Noteyと同じ画像を、同じ名前で同梱（[static/favicon.png](static/favicon.png)） |

HuPongoが `markup` を自動で追加するのは、テーマがNoteyのサイトだけです。Noteyで作ったサイトをLeafyに切り替えた場合は、すでに必要な設定があります。最初からLeafyで使うサイトでは、[サイト側に必要な設定](#サイト側に必要な設定)を `hugo.yaml` に記述してください。

HuPongoが作るサイトの設定は、ロゴ（`params.logo`）・ファビコン・SNS共有画像（`params.og.default`）に `/favicon.png` を指定しています。Noteyのサンプルのホームも、`hero` の画像に同じファイルを使います。LeafyもNoteyと同じ画像を同じ名前で同梱しているため、テーマを切り替えても表示は変わりません。自分のロゴに替えるときは、サイトの `static/` に画像を置いて各設定を書き換えます。

Noteyとの違いは次のとおりです。

- 左のページ一覧の代わりに、ヘッダーのメガメニューでフォルダと記事を案内します。
- ダークモードはありません。配色は `params.BaseColor` から作ります。

### HuPongoに出す説明の英語

HuPongoの画面を英語にしたときに出す、Shortcodesとレイアウトの説明の英語を [hupongo/i18n/en.yaml](hupongo/i18n/en.yaml) に同梱しています。

- 形式は、`schema_version: 1`、`layouts.<名前>` に `label`・`description`、`shortcodes.<名前>` に `description`・`params.<引数の名前>`・`usage`・`snippet` です。
- HuPongoは、画面が英語のとき、このファイルに書いてある項目を、項目ごとに、もとの説明（Shortcodes先頭のコメント、`hupongo/shortcodes/<名前>.yaml`、`hupongo/layouts/<名前>.yaml`）の代わりに表示します。書いていない項目は、もとの説明のまま表示します。
- 見本の画像（`<名前>.preview.png`）は、言語で分けていません。
- 説明は、文の頭を大文字で書きます。HuPongoは、マウスを乗せたときの説明を最初の1文で切ります（英語では、「. 」の後が大文字の所）。

Shortcodes・引数・レイアウトを追加したとき、説明を変更したときは、このファイルも修正してください。抜けや余りは `python3 scripts/check-hupongo.py` で確認できます。このファイルに対応していない版のHuPongoは、もとの説明を表示します。Hugoはこのフォルダを読まないため、サイトのビルドには影響しません。

## 設定とデフォルト値

`baseURL`、`title`、`copyright`、`defaultContentLanguage`、`languages`、`menus`、`pagination` はHugo標準の設定です。Leafy独自の設定だけを `params` に記述します。[Hugo公式：params](https://gohugo.io/configuration/params/)

テーマの [hugo.toml](hugo.toml) に `params` の初期値をまとめています。サイト側の `hugo.yaml` / `hugo.toml` が優先されるため、変更したい項目だけ指定してください。`theme.toml` はテーマの紹介情報、`exampleSite/hugo.yaml` は設定例です。

| `params` の項目 | 初期値 | 内容 |
| --- | --- | --- |
| `BaseColor` | `'#07143D'` | 配色の基準色。空文字は無効なので、省略するか有効な色を指定 |
| `brand` | `''` | ヘッダーのサイト名。空ならHugoの `title` |
| `brandSubtitle` | `''` | サイト名の下の短い説明。空なら省略 |
| `logo` | `''` | ロゴ画像。空ならサイト名だけを表示。同梱のアイコンは `/favicon.png` |
| `logoAlt` | `''` | ロゴの代替テキスト。空なら `brand`、または `title` |
| `footerBrand` | `''` | フッターのサイト名。空なら `brand`、または `title` |
| `organization` | `''` | フッターの組織名。空なら省略 |
| `description` | `''` | ページ固有の説明がないときのメタ説明。空なら `title` |
| `socialImage` | `''` | サイト共通のSNS共有画像。Noteyと同じ `og.default` でも指定可能（[SNS共有画像](#sns共有画像)） |
| `og.font` / `og.color` / `og.accent` / `og.label` | `fonts/og.ttf` / `#1b1a18` / `#1f6fa8` / `title` | 題を描き込むSNS共有画像のフォント・題の色・ラベルの色・ラベルの文字 |
| `favicon` | `''` | ファビコン。空なら同梱の `/favicon.png` |
| `themeColor` | `''` | ブラウザー向けの `theme-color`。空なら `BaseColor` |
| `tagline` | なし | ホームの `<title>` で、サイト名の後ろに添える短い言葉 |
| `codeLabels` | なし | コードブロックに表示する言語名の置き換え。`sh: Shell` のような対応表 |
| `news.newDays` | `30` | お知らせに「NEW」を付ける日数。`0` で付けない |
| `news.newBy` | `'date'` | 「NEW」の基準日。`date` または `lastmod` |
| `character` | なし | `hero` に画像の指定がないときに使う画像 |
| `images.maxWidth` | `1440` | 本文の画像を縮小するときの最大幅（px） |
| `versions` | なし | ヘッダーのバージョン一覧。`name`・`url`・`label`・`current` のリスト |
| `showVersion` | `true` | `false` でバージョン一覧を非表示 |
| `editURL` | なし | 「このページを編集」のリンク先の前半。後ろに `content/` からのパスを付加 |
| `showEditLink` | `true` | `false` で編集リンクを非表示。ページの `params.showEditLink` でも指定可能 |
| `showLogin` | `false` | ログインした人向けの版を持つサイトで、Login / Logoutを表示 |
| `logoutURL` | なし | Logoutのリンク先。Webサーバーが用意するURL |
| `storage.prefix` / `storage.base` | `/storage` / `''` | サイトの外に置く大きなファイルのパスと、その配信元 |

`params` に必須項目はありません。言語ごとに値を変える場合は、同じ名前を `languages.<言語>.params` に記述します。

ページのフロントマターで使う項目は次のとおりです。

| 項目 | 内容 |
| --- | --- |
| `title` / `linkTitle` / `description` / `weight` / `date` | Hugo標準。メニュー・一覧・タイトル帯・並び順に使用 |
| `layout` | フォルダの `_index.md` に `news`・`faq`、ページまたはフォルダに `landing`（[ページの種類](#ページの種類)） |
| `params.icon` | メニューとフォルダの一覧に出すアイコン名 |
| `params.badge` | メニューとフォルダの一覧に添える短いラベル（`NEW` など） |
| `params.lead` | タイトル帯の説明文。省略時は `description` |
| `params.eyebrow` | タイトル帯の題の上に置く短いラベル |
| `params.toc` | `false` で目次を非表示 |
| `params.image` | このページのSNS共有画像。ページに添付した画像の名前、サイト内パス、URL |
| `params.hero` | `hero` の引数を省略したときの `title`・`image` など |
| `params.navigation` | メニューとフッターへの登録（[メニュー](#コンテンツからメニューを作る)・[フッター](#フッター)） |
| `params.private` | `true` で検索エンジン向けに `noindex` を出力 |
| `params.meta_description` / `params.canonicalURL` | メタ説明と正規URLの個別指定 |

### SNS共有画像

ページのURLをSNSやチャットに貼ったときに、リンクのカードへ表示する画像（`og:image`）です。次の順に選びます。選び方はNoteyと同じです。

1. ページの `params.image`。同じフォルダに置いた画像の名前（`image: cover.png`）、サイト内パス（`/images/share.png`）、URLを指定できます。
2. ページと同じフォルダにある `cover`・`og`・`thumbnail` という名前の画像（`png`・`jpg`・`jpeg`・`webp`）。指定は要りません。
3. 題を描き込んだ画像。サイトに下地の `assets/og/base.png` とフォントの `assets/fonts/og.ttf`（または `params.og.font` で指定したTTF）の両方を置いたときだけ、ページごとに生成します。
4. サイト共通の画像。`params.socialImage`、なければ `params.og.default`。

どれもなければ、画像のタグを出力しません。画像があるページには、大きなカードで表示するための `twitter:card` も出力します。

題を描き込む画像は、下地の左上から横84px・縦210pxの位置に題（68px）、縦470pxの位置にラベル（30px）を描きます。下地は1200×630pxを想定しています。色とラベルは `params.og.color`・`params.og.accent`・`params.og.label` で変更できます。フォントは日本語を含むTTFを用意してください。

## BaseColor

```yaml
params:
  BaseColor: '#F8BBD0' # ピンク
```

TOMLの場合:

```toml
[params]
BaseColor = '#F8BBD0'
```

`#RGB` または `#RRGGBB` を指定します。YAMLでは `#` がコメントとして扱われないよう、引用符で囲んでください。省略時は濃紺の `#07143D` です。例えば `#245CF2` なら明るい青、`#2E7D32` なら緑に変わります。

タイトル帯は指定色を始点にしてグラデーションを作ります。帯の文字色は明るさに合わせて黒または白、リンク・ボタンは白い背景でも読める濃さに調整します。淡い背景、罫線、フッター、操作中の目次、カードやタブのアクセントも同じ色から生成します。本文の背景は白です。

濃紺などの暗い色を指定した場合は、同系色の明るい終点を作り、右側へ色が広がる3段階のグラデーションにします。ボタンには同系色の鮮やかな色を使います。暗い指定色からさらに暗い色だけを作って、帯やボタンが一色に見えてしまうことを避けています。

色はHugoのビルド時にCSSへ出力します。ブラウザーで色を計算するJavaScriptは不要です。情報・警告などの囲み、タイムラインの状態、構文ハイライトは意味を伝える色を保ちます。写真そのものの色は変わりません。

## コンテンツからメニューを作る

```text
content/
  _index.md
  guides/
    _index.md
    writing/
      _index.md
      first-page.md
      code.md
    publishing/
      _index.md
      checklist.md
  news/
    _index.md        # layout: news
  about.md
```

サイトの一番上にあるもの（フォルダの `guides`・`news` と、記事の `about`）が、そのままヘッダーのメニューになります。設定は不要です。フォルダは中身をパネルで開き、記事はリンクだけになります。メニューに出したくないものには `params.navigation.main: false` を書きます。

並びは、どの階層でも `weight` の小さい順です。`weight` を書いていないもの（0も同じ扱い）は、`weight` があるものの後ろに名前の順で並びます。Hugoのページの並びと同じ決まりです。各ページの `linkTitle`（省略時は `title`）、`description`、`weight`、`params.icon`、`params.badge` を使います。

メニューを開くと、左にフォルダの名前と説明、右にその中身を表示します。表示するのは3階層目までです。

| メニューでの階層 | 表示 |
| --- | --- |
| 2階層目（一番上のフォルダの直下）で、中にページがないもの | アイコン・名前・説明のカード。2列に並べる |
| 2階層目で、中にページがあるフォルダ | 列。アイコンと名前の下に、中のページとフォルダ（3階層目）の名前を並べる |
| 3階層目で、さらに中にページがあるフォルダ | 名前の横に「4件」のように、直下にあるページとフォルダの数を表示。クリックすると、そのフォルダのページへ移動 |
| 4階層目より下 | メニューには表示しない |

上の例では、`guides` を開くと `writing` と `publishing` が列になり、その下に `first-page`・`code`・`checklist` の名前が並びます。列があるときは、カードを列の下に線で区切って並べ、「ガイドの一覧を見る」のリンクを左の説明の下に置きます。カードだけのときは、このリンクを最後のカードの次に置きます。

```yaml
---
title: ガイド
description: 記事の書き方と公開方法を紹介します。
weight: 10
params:
  icon: book
---
```

アイコンは同梱のアイコンフォントから名前で選びます。`book`、`docs`、`guide`、`help`、`history`、`settings`、`user`、`database`、`network`、`code`、`terminal`、`tips` などがあり、名前の一覧は [assets/css/icons.css](assets/css/icons.css) にあります。

| フロントマター | 動作 |
| --- | --- |
| `params.navigation.main: false` | そのページ・フォルダ以下をメニューから除外（ページそのものは公開されます） |
| `params.navigation.main.expand: false` | メニューにはリンクだけを出し、中のページを開かない（件数にも数えない） |
| `params.navigation.main.name` / `weight` / `icon` / `description` | メニュー上の名前・順序・アイコン・説明だけを変更 |
| `params.navigation.main.overview` | 一番上のフォルダに指定。「〜の一覧を見る」のリンクの文字を変更。空（`""`）にするとリンクを出さない |

メニューの一番上に並ぶのは、サイトの一番上にあるものだけです。フォルダの中の記事は、そのフォルダのパネルに出ます。`params.navigation.main: true` は書かなくても同じ動きなので、指定は不要です（書いてあっても問題ありません）。

`layout: news`・`layout: faq` のフォルダは、記事や質問の数が多くなるため、メニューにはカテゴリ（中のフォルダ）だけを表示します。

外部サイトなどへのリンクは、Hugo標準の `menus.main` でフォルダや記事の後ろに追加できます。一番上の記事を `menus.main` に入れたときは、その記事は `menus.main` の位置に1回だけ出ます。

```yaml
menus:
  main:
    - name: Hugo
      url: https://gohugo.io/
      weight: 10
```

PCではホバーで開き、親の文字をクリックするとまとめページへ移動します。隣の矢印は開閉専用です。キーボードのTab・Enter・Space・Escapeでも操作できます。JavaScriptが無効でもリンクとして使えます。

メニューは、画面幅が600pxを超えていればサイト名の右に並べたままにします。項目が多くて入りきらないときは、メニューの帯だけが横にスクロールします（ページ全体は横に動きません）。

- マウスホイールを帯の上で回す、帯の両端に出る矢印を押す、指で横になぞる、のどれでも動かせます。キーボードではTabで移った項目が見える位置に来ます。
- 開いているページの項目は、最初から見える位置にあります。
- JavaScriptが無効のときは、矢印の代わりに帯のスクロールバーで動かせます。

画面幅600px以下ではメニューボタンから開き、矢印をタップして開閉します。

## フッター

ホームの `content/_index.md` で列の見出しを指定します。

```yaml
params:
  navigation:
    footerGroups:
      - id: guides
        name: ガイド
        weight: 10
      - id: site
        name: このサイトについて
        weight: 20
```

掲載するページに `params.navigation.footer.guides: { weight: 10 }` などを指定します。複数列への登録もできます。`legal` は最下部のリンク用で、列の定義は不要です。外部リンクはホームの `params.navigation.externalLinks` に `name`・`url`・`group`・`weight` を記述できます。

列も、列の中のリンクも、メニューと同じく `weight` の小さい順に並び、`weight` を書いていないものは後ろになります。リンクの `weight` を省くと、そのページの `weight` を使います。

## ページの種類

| 種類 | 指定 | 表示 |
| --- | --- | --- |
| 記事 | なし | タイトル帯、パンくず、日付・読了時間、本文、右の目次、前後のページへのリンク |
| フォルダ | なし（`_index.md`） | タイトル帯、本文、中のページとフォルダの一覧（[フォルダの一覧](#フォルダの一覧)） |
| お知らせ | フォルダの `_index.md` に `layout: news` | 中の記事を新しい順に、年ごとの見出しを付けて一覧。中のフォルダがカテゴリ |
| よくある質問 | フォルダの `_index.md` に `layout: faq` | 中の記事を質問と短い答えの一覧に。中のフォルダが質問の種類 |
| ランディング | ページまたはフォルダに `layout: landing` | タイトル帯・目次を出さず、本文だけを画面の幅で表示。本文の上にパンくずだけを表示 |
| ホーム | `content/_index.md` | ランディングと同じ。本文に `hero`・`news`・`section`・`card-grid` などを並べる |

### フォルダの一覧

フォルダのページ（`_index.md`）には、本文の下に、直下のページとフォルダを `weight` の順に並べます。設定は不要で、中身に応じて次のどちらかの形になります。

| フォルダの中身 | 表示 |
| --- | --- |
| ページだけ（中のフォルダが空の場合を含む） | 行の一覧。左にアイコンと名前、右に説明。行の全体がリンク |
| 中にページがあるフォルダを含む | 左右2枠。左に直下のページとフォルダ、右に選んだフォルダの中のページ |

行の一覧の説明は、各ページの `description` です。省略すると、本文の冒頭を表示します。

左右2枠の表示では、左のフォルダに「5件」のように、直下にあるページとフォルダの数を表示します。最初は一番上のフォルダを選んだ状態で、左のフォルダをクリックすると、ページを移動せずに右の枠を切り替えます。左のページをクリックすると、そのページへ移動します。右の枠には、フォルダの名前、「一覧ページを開く」のリンク、中のページを表示します。右の枠の中で、さらに中にページがあるフォルダには件数を表示し、クリックするとそのフォルダのページへ移動します（移動先でも同じ形で一覧を表示）。

- アイコンは、各ページの `params.icon` です。省略すると、ページとフォルダで別の既定のアイコンを表示します。`params.badge` は名前の横に表示します。
- 別のページへ移動して戻ったとき、再読み込みしたときは、選んでいたフォルダを選んだ状態に戻します。
- 狭い画面では、選んだフォルダの中のページを、そのフォルダのすぐ下に表示します。
- JavaScriptが動かない環境では、すべてのフォルダの下に中のページを表示します。フォルダの名前は、そのフォルダのページへのリンクになります。
- `layout: news`・`layout: faq`・`layout: landing` のフォルダは、ページと同じ扱いです（件数や右の枠は無く、クリックするとそのページへ移動）。

### お知らせ

```text
content/news/
  _index.md            # layout: news
  site/                # カテゴリ（フォルダ）
    _index.md
    2026-12-01-renewal.md
  events/
    _index.md
    2026-11-20-meetup.md
```

一覧にはカテゴリのタブと件数、日付、「NEW」を表示します。カテゴリのフォルダには設定が要りません。記事の本文の `<!--more-->` より上が要約で、ホームなどに置く `news` Shortcodeの大きい枠に表示します。`<!--more-->` がなければ `description`、それもなければ最初の段落を使います。

「NEW」は公開後に日数が過ぎると消えるよう、読む人のブラウザーの時計で判定します。日数と基準日は `params.news.newDays`・`params.news.newBy` で指定します。

一覧の分割にはHugo標準のページ分割を使います。件数とURLの形式はサイトの設定で指定します。

```yaml
pagination:
  pagerSize: 20
  path: page
```

### よくある質問

```text
content/faq/
  _index.md            # layout: faq
  is-it-free.md        # 種類に入れない質問
  account/             # 質問の種類（フォルダ）
    _index.md
    reset-password.md
```

1つの記事が1つの質問です。`title` が質問、本文の `<!--more-->` より上が一覧に出す短い答えです。その下に続きを書くと、一覧に「詳しく見る」のリンクが付き、記事のページで全文を読めます。質問は `weight` の順に並び、種類ごとにまとめて1ページに表示します。

### ランディングとホーム

本文に書いたものだけを表示します。題は `hero` Shortcode、または本文の `# 見出し` で書きます。

ランディングでは、本文の上にパンくず（いまいる場所と、上のページへのリンク）だけを、ほかのページと同じ帯で表示します。ホームには表示しません。

```go-html-template
{{< hero title="分かち合うほど、*アイデアは育つ。*" eyebrow="はじめに" lead="短い紹介文。" >}}
{{< actions >}}
{{< button href="/guides/" primary=true arrow=true >}}ガイドを読む{{< /button >}}
{{< /actions >}}
{{< /hero >}}

{{< news section="/news" count=3 >}}

{{< section title="次に読む" more="/guides/" >}}
{{< card-grid variant="feature" >}}
{{< card title="ガイド" icon="book" href="/guides/" >}}
一歩ずつ進める、実践的なガイド。
{{< /card >}}
{{< /card-grid >}}
{{< /section >}}
```

[ホームの実例](exampleSite/content/_index.ja.md)、[ランディングの実例](exampleSite/content/start.ja.md)

## Shortcodes

| Shortcode | 内容 |
| --- | --- |
| `hero` | ページ先頭の色の帯。題・短いラベル・説明・画像。中に `actions`・`command` を置ける |
| `section` | 見出し・アイコン・右寄せのリンクを持つ節。`variant` は `band`・`cta` |
| `card-grid` / `card` | カードの一覧。`href` で全体をリンクに、`button` で右下にボタン |
| `columns` / `column` | 段組み。`layout` は `equal`・`wide-left`・`wide-right`、`align` は `start`・`center` |
| `specs` / `spec` | 数値や短い特徴を並べる帯 |
| `news` | お知らせフォルダの新着。最新の1件を大きく、続く記事を右に表示 |
| `actions` / `button` | ボタンと、ボタンを並べる領域。`primary`・`arrow` を指定可能 |
| `tab` | 連続して書いた `tab` を、切り替え式のタブにまとめる |
| `steps` / `num` | 番号付きリストを、丸い番号の手順／通常の番号で表示 |
| `timeline` / `event` | 障害対応などの経過。最新の1件を大きく、以前の経過は折りたたむ |
| `command` | 短いコマンドとコピーボタン |
| `badge` / `icon` | 本文中の短いラベルとアイコン |
| `video` | MP4・WebMの動画。`poster`・`caption` を指定可能 |

引数の説明は各ファイルの先頭に、使い方と見本は [hupongo/shortcodes/](hupongo/shortcodes/) にあります。[部品の実例](exampleSite/content/guides/writing/components.ja.md)

Shortcodesには `{{< ... >}}` 記法を使います。本文にはMarkdownと、他のShortcodesを書けます。Shortcodesの中に書いた見出しも、ページの目次とリンクの対象になります。

### Markdownで書く部品

囲みは、GitHubと同じアラートの記法で書きます。`NOTE`・`TIP`・`IMPORTANT`・`WARNING`・`CAUTION` の5種類で、同じ行に続けて書いた文字が見出しになります。

```markdown
> [!WARNING] 操作の前に
> 設定を**保存**してから進めてください。
```

折りたたみは `details` のコードフェンスで書きます。中にはMarkdownを書けます。

````markdown
```details {title="詳しい手順を表示"}
1. 設定を開く
2. **保存**を押す
```
````

そのほか、`- [ ]`・`- [x]` のチェックリストと表を使えます。表は、幅が足りないときに表の中だけを横にスクロールします。

画像は通常のMarkdownで書きます。ページに添付した画像は、複数の幅のWebPに変換して出力します。クリックすると拡大表示し、タイトル（なければ代替テキスト）を説明として添えます。アドレスの末尾に `#inline` を付けると小さく、`#wide` を付けると本文より広く表示します。

```markdown
![構成図](overview.png "全体の構成")
![アイコン](mark.png#inline)
```

## 記事・目次・コード

本文のH2・H3から目次を作ります。PCでは右側に追従し、現在の項目を示します。画面幅1050px以下では本文の前で開閉します。フロントマターの `params.toc: false` で非表示にできます。見出しがなければ目次は表示しません。

`## 見出し {#example}` のようにIDを指定すると、`#example` でリンクできます。リンク先が折りたたみやタブの中にある場合は、移動時に開きます。

本文のフォントは同梱のNoto Sans JPです。外部のフォントサービスへ接続せず、必要な文字のサブセットだけを読み込みます。コードはConsolasを優先し、端末にない場合は別の等幅フォントへ切り替えます。

コードフェンスにはファイル名とオプションを指定できます。

````markdown
```python {filename="hello.py" hl_lines=[2]}
name = "World"
print(f"Hello, {name}!")
```
````

言語とコピーボタンを表示します。構文ハイライトはビルド時に行います。[コードの実例](exampleSite/content/guides/writing/code-examples.ja.md)

行番号は、指定したコードブロックにだけ表示します。

````markdown
```sh {linenos=table}
hugo server
```
````

| 指定 | 行番号 |
| --- | --- |
| なし | 表示しない |
| `linenos=table`・`linenos=inline`・`linenos=true` | 表示する。どの値でも、本文と区切った固定幅の欄に表示し、コピーには含めない |
| `linenos=false` | 表示しない |
| `linenostart=9` | 最初の行の番号（行番号を表示する場合） |

HuPongoのコードの設定画面は、`linenos=table linenumbersintable=true linenostart=1 hl_lines="" tabwidth=4 lineanchors="code-1" anchorlinenos=true` のように、すべての項目を書き出します。行番号を表示するかどうかは、この中の `linenos` で決まります。

サイトの設定ファイルに `markup.highlight.lineNos: true` を記述すると、指定のないコードブロックにも行番号を表示します。その場合も、`linenos=false` を指定したコードブロックには表示しません。

`linenos=table anchorlinenos=true lineanchors="sample-"` を指定すると、行番号がリンクになります（行番号を表示しないコードブロックでは、リンクも付きません）。`#sample--3` のようなURLで開いた行を強調表示します。同じページに複数のコードブロックがある場合は、`lineanchors` をそれぞれ異なる値にしてください。

記事の下には、前後のページへのリンクを表示します。順序は、サイトの一番上のフォルダごとに、メニューと同じ並びでたどります。`params.editURL` を設定すると「このページを編集」のリンクも表示します。

```yaml
params:
  editURL: https://github.com/example/site/edit/main/content
```

## 数式とMermaid

本文中の数式は `\(d = \sqrt{x^2 + y^2}\)`、独立した数式は `\[...\]` または `$$...$$` で記述できます。この3種類の区切りは、サイトの設定ファイルの `markup.goldmark.extensions.passthrough` で有効にします（[サイト側に必要な設定](#サイト側に必要な設定)）。通常の金額と混同しないよう、`$...$` は設定例に含めていません。`math` のコードフェンスは、設定なしで独立数式を書けます。

数式はHugoのビルド時に変換します。同梱のKaTeX 0.18.4のCSS・フォントを使い、JavaScriptが無効でも表示できます。本文中の数式にはスクロール枠を付けず、幅の広い独立数式だけ枠内を横にスクロールできます。不正な式はビルド警告と元の式を残します。[数式の実例](exampleSite/content/guides/writing/math.ja.md)

Mermaidは `mermaid` のコードフェンスで記述します。

````markdown
```mermaid
flowchart LR
  Draft[執筆] --> Review[確認] --> Publish[公開]
```
````

Mermaid 12.0.0をテーマに同梱し、図があるページでのみローカルから読み込みます。CDNへの接続は不要です。図ごとに描画するため、不正な図があっても他の図を表示できます。JavaScriptを無効にした場合や読み込みに失敗した場合は元の記述を表示します。[図表の実例](exampleSite/content/guides/writing/diagrams.ja.md)

## サイト内検索

ヘッダーの検索ボタン、`Ctrl / ⌘ + K`、または入力欄以外での `/` で、検索のダイアログを開きます。設定も、検索用のページも不要です。

索引はHugoのビルドで言語ごとに1つのJSONとして出力し、最初に検索したときだけ読み込みます。検索は同梱のMiniSearch 7.2.0がブラウザーの中で行うため、外部の検索サービスも、ビルド後の索引作成も要りません。

検索結果には、ページの題・パンくず・本文の抜粋と、一致した見出しを最大3件表示します。ページと各見出しは別々のリンクです。`↑`・`↓` で選び、`Enter` で移動、`Esc` で閉じます。移動先が折りたたみやタブの中にある場合は、開いて表示します。全角・半角の英数字は区別しません。

## バージョン・ログイン・外部の保存場所

**バージョンの一覧**は、`params.versions` を指定するとヘッダーに表示します。メニューがあるサイトでは、画面幅600px以下でメニューの中に移ります。

```yaml
params:
  versions:
    - name: v2
      url: /
      current: true
      label: latest
    - name: v1
      url: https://v1.example.org/
```

**ログインした人向けの版**は、Hugoのroles（0.153以降）で、全ページを持つ版と公開用の版を別々に出力するサイト向けの機能です。`params.showLogin: true` を指定すると、公開用の版のヘッダーに「Login」（同じページの、全ページを持つ版へのリンク）、全ページを持つ版に「Logout」（`params.logoutURL` へのリンク）を表示します。ログインの確認はWebサーバーが行います。メニュー・カード・検索の索引は版ごとに作るため、公開用の版にログイン限定のページの題や本文は出力しません。HuPongoは、`showLogin` と `logoutURL` をサイトの設定ファイルに書き込みます。

**サイトの外に置く大きなファイル**は、本文に `/storage/video/demo.mp4` のように書きます。`params.storage.base` に配信元を指定すると、その前に付けて出力します。空のままなら、サイト内のパスとして扱います。

```yaml
params:
  storage:
    prefix: /storage
    base: https://files.example.org
```

## 言語

Hugo標準の `defaultContentLanguage` と `languages` で設定します。テーマは言語を追加しません。日本語だけのサイトでも右上に言語メニューを表示し、現在の言語を確認できます。単一言語では別言語へのリンクは表示されません。

日本語だけの場合の設定例です。記事は `content/` に置けます。

```yaml
defaultContentLanguage: ja
defaultContentLanguageInSubdir: false
languages:
  ja:
    label: 日本語
    locale: ja-JP
```

複数言語では、同じフォルダに `about.ja.md`・`about.en.md` のように言語ごとのファイルを置くか、言語ごとに `contentDir` を指定します。

```yaml
defaultContentLanguage: ja
defaultContentLanguageInSubdir: false
languages:
  ja:
    label: 日本語
    locale: ja-JP
    contentDir: content/ja
    weight: 1
  en:
    label: English
    locale: en-US
    contentDir: content/en
    weight: 2
    params:
      organization: Example Research Group
  fr:
    label: Français
    locale: fr-FR
    contentDir: content/fr
    weight: 3
```

この設定では `content/ja/about/_index.md` の公開URLは `/about/`、英語は `/en/about/`、フランス語は `/fr/about/` です。`defaultContentLanguageInSubdir: true` にすると、日本語にも `/ja/` が付きます。ドイツ語・中国語・韓国語・ロシア語なども同じ仕組みで追加できます。`label` が切り替えに表示する名称、`locale` が言語タグです。`label` を省略した場合、同梱辞書の言語名（日・英）、なければ言語コードを表示します。[Hugo公式：言語設定](https://gohugo.io/configuration/languages/)

同じ相対パスのページをHugoが翻訳として関連付けます。パスが異なる場合は各ページのフロントマターに同じ `translationKey` を指定できます。本文の翻訳はそれぞれの記事として用意してください。翻訳記事がない言語は、その言語のホームへのリンクと「ホーム」の注記を表示します。記事同士の `hreflang` には実在する翻訳だけを使います。[Hugo公式：多言語コンテンツ](https://gohugo.io/content-management/multilingual/)

本文やShortcodesの引数には、`/guides/` のように言語の接頭辞を省略したパスを書けます。現在の言語で対応するページが実在する場合、そのページの公開URLに合わせます。日本語をルートに移した場合やサブディレクトリ公開でも追従します。別言語への明示リンク、外部URL、静的ファイル、存在しないパスは書き換えません。

「検索」「目次」などの共通UIは [i18n](i18n/) の辞書から取得します。日本語・英語以外の表示文言を用意する場合は、テーマの辞書と同じキーを使い、サイト側の `i18n/fr.yaml` などに翻訳を追加してください。未訳のキーはHugo標準どおり `defaultContentLanguage` の辞書へフォールバックします。そこにもないキーは空になるため、新しい標準言語を選ぶ場合は、その言語のUI辞書も用意してください。

## 拡張とライセンス

`baseURL` に `/blog/` のような公開パスを含めた構成にも対応します。サイト固有のレイアウトは、利用するプロジェクトの `layouts/` でテーマを上書きしてください。テーマの `layouts/_partials/site/metadata.html` はサイト固有情報を追加する拡張用の窓口です。

テーマのコードとサンプルは [MIT License](LICENSE) です。同梱フォント、アイコンフォント、Mermaid、KaTeX、MiniSearchのライセンスと依存ライブラリの資料は [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) にまとめています。

フッターと検索ダイアログの「ライセンス・クレジット」から、6項目の概要と展開式の詳細を表示します。設定は不要です。詳細一覧は言語ごとに1つの共通ファイルへ出力し、最初に開くときだけ読み込みます。公開時は `credits/`・`licenses/`・`fonts/`・`vendor/` も含めて生成物全体を配信してください。

開発時の回帰テストと実行環境は [tests/README.md](tests/README.md) を参照してください。通常のテーマ利用にテスト用の依存関係は不要です。
