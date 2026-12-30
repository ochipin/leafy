---
title: Rendering regression
---

## Mathematics

Inline \(d = \sqrt{x^2 + y^2}\) and \(S = \pi r^2\) stay on the text baseline. `$500` and `$HOME` are literal text.

```math
\int_0^1 x^2\,dx = \frac{1}{3}
```

$$
\begin{pmatrix}1 & 2 \\ 3 & 4\end{pmatrix}
$$

```math
\underbrace{x + x + x + x + x + x + x + x + x + x + x + x + x + x + x + x + x + x + x + x}_{\text{A long formula}}
```

{{< card title="Nested mathematics" >}}
A nested formula: \(\sqrt{9} = 3\).
{{< /card >}}

```math
\thisCommandDoesNotExist{x}
```

## Code anchors

[Line three](#sample--3) / [Line one](#sample--1) / [Ordinary heading](#mathematics) / [Unicode anchor](#日本語-10)

```python {filename="sample.py" linenos=table anchorlinenos=true lineanchors="sample-" hl_lines=[2]}
first = 1
second = first + 1
print(second)
```

```text {linenos=table anchorlinenos=true lineanchors="日本語" linenostart=9}
line nine
line ten
```

```text {linenos=false}
Numbers are explicitly disabled, and a block that asks for nothing has none either.
```

```text
This is a deliberately long code line that must scroll locally without making the document wider: aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa
```

## Diagrams

```mermaid
flowchart LR
  A[First] --> B[Second]
```

```mermaid
not a valid diagram <script>alert(1)</script>
```

```mermaid
sequenceDiagram
  Alice->>Bob: Still works after an invalid diagram
```

## Literal examples

````markdown
```mermaid
flowchart LR
  This --> RemainsSource
```

```math
\sqrt{9}
```

{{</* card */>}}Literal shortcode{{</* /card */>}}
````
