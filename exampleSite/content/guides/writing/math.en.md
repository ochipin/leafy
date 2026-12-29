---
title: Write formulas in Markdown
linkTitle: Mathematics
description: Roots, fractions, integrals, and matrices, rendered when Hugo builds your site.
weight: 30
---

Leafy renders formulas at build time using Hugo's built-in KaTeX. Its styles and fonts are bundled locally, so the published site can display formulas without an external connection.

## A standalone formula

A `math` code fence works without enabling Markdown extensions:

````markdown
```math
x = \frac{-b \pm \sqrt{b^2 - 4ac}}{2a}
```
````

```math
x = \frac{-b \pm \sqrt{b^2 - 4ac}}{2a}
```

## Inline formulas

The theme enables Goldmark's `passthrough` extension by default. Use `\(...\)` within text and `$$...$$` or `\[...\]` for a separate formula.

The distance is \(d = \sqrt{x^2 + y^2}\), and the area of a circle is \(S = \pi r^2\).

```markdown
The distance is \(d = \sqrt{x^2 + y^2}\).
```

Currency such as `$500` and shell variables such as `$HOME` stay ordinary text. The default delimiters are shown below. You can override them in your site's `hugo.yaml`:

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

## Integrals and matrices

$$
\int_0^1 x^2\,dx = \frac{1}{3}
$$

\[
A = \begin{pmatrix}1 & 2 \\ 3 & 4\end{pmatrix}
\]

> [!NOTE] Formulas in notes
> Shortcode content supports formulas too: \(\sqrt{9} = 3\). A long standalone formula scrolls within the article instead of pushing the sidebar out of place.
