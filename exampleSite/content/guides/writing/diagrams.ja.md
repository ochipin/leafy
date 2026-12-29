---
title: Mermaidで図を描く
linkTitle: 図表
description: 同梱のMermaidを使い、テキストからフローチャートを描画します。
weight: 40
---

`mermaid` のコードフェンスにテキストで定義すると、図として表示できます。ライブラリはテーマに同梱し、図があるページだけで読み込むため、CDNへの接続は不要です。JavaScriptが必要で、無効の場合は元のテキストを表示します。

## 小さなフローチャート

````markdown
```mermaid
flowchart LR
  A[観察する] --> B[メモを書く]
  B --> C{実験する?}
  C -->|はい| D[結果を測る]
  C -->|まだ| A
  D --> A
```
````

```mermaid
flowchart LR
  A[観察する] --> B[メモを書く]
  B --> C{実験する?}
  C -->|はい| D[結果を測る]
  C -->|まだ| A
  D --> A
```

## シーケンス図

```mermaid
sequenceDiagram
  participant Reader as 読者
  participant Notebook as ノート
  Reader->>Notebook: 観察したことを記録する
  Notebook-->>Reader: 次の訪問まで保存する
```

構文に誤りがある場合、その図は元のテキストとエラーメッセージを表示し、ほかの図は引き続き描画します。Markdownのコードフェンス内に書いたMermaidの例は、実行せずにコードとして表示します。
