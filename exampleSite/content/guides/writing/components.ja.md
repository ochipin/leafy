---
title: 部品でページを組み立てる
linkTitle: カード・タブ・手順
description: カード、タブ、手順、経過、折りたたみと、その書き方。
weight: 15
params:
  icon: dashboard
  badge: NEW
---

ほとんどのページは、Markdown だけで書けます。もう少し構成が必要なときに、ここにある部品を足します。どの例も、先に表示、その下に書き方を載せています。

## カード

カードは、見出し・アイコン・短い文章をひとまとまりにします。`href` を書くと、カード全体がリンクになります。

{{< card-grid >}}
{{< card title="読みやすいページ" icon="edit" href="/guides/writing/readable-pages/" >}}
見出し、ラベル、そして少しの余白。
{{< /card >}}
{{< card title="コード例" icon="code" href="/guides/writing/code-examples/" >}}
ファイル名、行番号、コピー。
{{< /card >}}
{{< card title="リンクのないカード" icon="info" >}}
**Markdown** やリスト、[本文の中のリンク](/journal/)も書けます。
{{< /card >}}
{{< /card-grid >}}

```markdown
{{</* card-grid */>}}
{{</* card title="読みやすいページ" icon="edit" href="/guides/writing/readable-pages/" */>}}
見出し、ラベル、そして少しの余白。
{{</* /card */>}}
{{</* /card-grid */>}}
```

## タブ

続けて書いた `tab` が、1 つのまとまりになります。読者がどれかを選ぶ内容に使います。

{{< tab title="macOS" active=true >}}
```bash
brew install hugo
```
{{< /tab >}}
{{< tab title="Windows" >}}
```powershell
winget install Hugo.Hugo.Extended
```
{{< /tab >}}
{{< tab title="Linux" >}}
お使いのディストリビューションのパッケージを入れるか、Hugo のサイトから配布物を取得します。
{{< /tab >}}

````markdown
{{</* tab title="macOS" active=true */>}}
```bash
brew install hugo
```
{{</* /tab */>}}
{{</* tab title="Windows" */>}}
…
{{</* /tab */>}}
````

## 手順

本文のいちばん外側に書いた番号付きリストは、ショートコードなしで、手順として表示します。

1. **問いを選ぶ。** 今日のうちに確かめられる大きさにします。
2. **試す。** 結果の前に、条件を書きとめます。
3. **役立つ部分を共有する。** 次に試したいことを書きます。

番号が、ただ数えているだけのときは、`num` で囲みます。

{{< num >}}
1. 鉛筆
2. ノート
3. 静かな 20 分
{{< /num >}}

```markdown
{{</* num */>}}
1. 鉛筆
2. ノート
3. 静かな 20 分
{{</* /num */>}}
```

## チェックリスト

- [x] 最初の下書きを書く
- [x] 声に出して読む
- [ ] だれかに見直しを頼む

```markdown
- [x] 最初の下書きを書く
- [x] 声に出して読む
- [ ] だれかに見直しを頼む
```

## 経過を並べる

`timeline` は、いちばん新しい `event` を上に出し、それより前のものをたたみます。色は、ラベルと同じ `info`・`tips`・`warning`・`danger` です。

{{< timeline >}}
{{< event time="10:00" status="予定" >}}
棚の並べ替えのため、正午に閲覧室を閉めます。
{{< /event >}}
{{< event time="12:10" status="作業中" kind="warning" >}}
棚を動かしています。目録は、そのまま使えます。
{{< /event >}}
{{< event time="15:30" status="完了" kind="tips" >}}
閲覧室を、もう一度開けました。
{{< /event >}}
{{< /timeline >}}

```markdown
{{</* timeline */>}}
{{</* event time="10:00" status="予定" */>}}
棚の並べ替えのため、正午に閲覧室を閉めます。
{{</* /event */>}}
{{</* event time="15:30" status="完了" kind="tips" */>}}
閲覧室を、もう一度開けました。
{{</* /event */>}}
{{</* /timeline */>}}
```

## 折りたたみ

`details` という名前のコードブロックは、補足の内容を、開くまでたたんでおきます。

```details {title="持ち物の一覧をすべて表示する"}
- 鉛筆と消しゴム
- ページ番号のあるノート
- 観察した時刻を書くための時計
```

````markdown
```details {title="持ち物の一覧をすべて表示する"}
- 鉛筆と消しゴム
- ページ番号のあるノート
```
````

## 小さな印

バッジ {{< badge text="NEW" kind="new" >}} {{< badge text="BETA" kind="beta" >}} と、アイコン {{< icon name="book" >}} {{< icon name="search" >}} は、文の中に置けます。

{{< actions >}}
{{< button href="/guides/" primary=true arrow=true >}}ガイドの一覧へ戻る{{< /button >}}
{{< button href="/start/" >}}はじめての方へ{{< /button >}}
{{< /actions >}}

```markdown
バッジ {{</* badge text="NEW" kind="new" */>}} と、アイコン {{</* icon name="book" */>}} は、文の中に置けます。

{{</* actions */>}}
{{</* button href="/guides/" primary=true arrow=true */>}}ガイドの一覧へ戻る{{</* /button */>}}
{{</* /actions */>}}
```
