---
title: Draw diagrams with Mermaid
linkTitle: Diagrams
description: Turn text into a flowchart using the bundled Mermaid library.
weight: 40
---

Write a `mermaid` code fence to turn a small text definition into a diagram. The library is included in the theme and loaded only when the page contains a diagram; no CDN connection is needed. JavaScript must be enabled. Without it, the source remains readable.

## A small flowchart

````markdown
```mermaid
flowchart LR
  A[Observe] --> B[Write a note]
  B --> C{Try an experiment?}
  C -->|Yes| D[Measure the result]
  C -->|Not yet| A
  D --> A
```
````

```mermaid
flowchart LR
  A[Observe] --> B[Write a note]
  B --> C{Try an experiment?}
  C -->|Yes| D[Measure the result]
  C -->|Not yet| A
  D --> A
```

## A sequence diagram

```mermaid
sequenceDiagram
  participant Reader
  participant Notebook
  Reader->>Notebook: Record an observation
  Notebook-->>Reader: Keep it for the next visit
```

If a diagram has invalid syntax, its source and an error message remain visible. Other diagrams on the page continue to render. A Mermaid example inside a Markdown code fence is shown as literal source.
