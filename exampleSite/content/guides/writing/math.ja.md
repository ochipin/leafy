---
title: Markdownに数式を書く
linkTitle: 数式
description: 平方根、分数、積分、行列をHugoのビルド時に描画します。
weight: 30
---

LeafyはHugo内蔵のKaTeXを使い、ビルド時に数式を描画します。スタイルとフォントも同梱しているため、公開したサイトは外部への接続なしで数式を表示できます。

## 独立した数式

`math` のコードフェンスは、Markdownの拡張設定なしで使用できます。

````markdown
```math
x = \frac{-b \pm \sqrt{b^2 - 4ac}}{2a}
```
````

```math
x = \frac{-b \pm \sqrt{b^2 - 4ac}}{2a}
```

## 本文中の数式

テーマの既定設定ではGoldmarkの `passthrough` を有効にしています。本文中は `\(...\)`、独立した数式は `$$...$$` または `\[...\]` で書けます。

例えば、距離は \(d = \sqrt{x^2 + y^2}\)、円の面積は \(S = \pi r^2\) です。

```markdown
例えば、距離は \(d = \sqrt{x^2 + y^2}\) です。
```

金額の `$500` やシェル変数の `$HOME` は通常の文字として扱います。既定の区切り文字は以下のとおりです。利用するサイトの `hugo.yaml` で上書きできます。

```yaml
markup:
  goldmark:
    extensions:
      passthrough:
        enable: true
        delimiters:
          inline: [['\(', '\)']]
          block: [['\[', '\]'], ['$$', '$$']]
```

## 積分と行列

$$
\int_0^1 x^2\,dx = \frac{1}{3}
$$

\[
A = \begin{pmatrix}1 & 2 \\ 3 & 4\end{pmatrix}
\]

> [!NOTE] 補足内の数式
> ショートコード内でも \(\sqrt{9} = 3\) のように数式を使えます。独立した長い数式は記事の幅の中でスクロールし、サイドバーにはみ出しません。
