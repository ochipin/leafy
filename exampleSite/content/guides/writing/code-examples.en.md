---
title: Explain an idea with a small code example
linkTitle: Code examples
description: A filename, readable syntax, and a copy button keep an example practical.
weight: 20
---

A short example can make an abstract explanation concrete. Tell the reader what it does and keep the surrounding instructions close by.

## Count the things you have collected

This Python example counts observations by category. Save it as `observations.py` and adapt the list to your own notes.

```python {filename="observations.py"}
from collections import Counter

observations = ["bird", "leaf", "bird", "cloud", "leaf", "bird"]
counts = Counter(observations)

for name, count in sorted(counts.items()):
    print(f"{name}: {count}")
```

### Explain what the output means

The program reports how many times each label appears. It does not tell you why a pattern exists; that is a question for the next observation.

```text {filename="output.txt"}
bird: 3
cloud: 1
leaf: 2
```

## Draw attention to a particular step

Use a highlighted line when it helps readers find the part being discussed.

```python {filename="normalize.py" hl_lines=[2]}
label = "  Cloud  "
normalized = label.strip().lower()
print(normalized)
```

> [!NOTE] Keep examples reproducible
> Record the input and the expected result. Another reader should be able to repeat the example and compare what happens.

## Show line numbers and link to a line

Line numbers are shown only in a code block that asks for them with `linenos=table`. To turn the numbers into links, give each code block a unique `lineanchors` prefix and set `anchorlinenos=true`. [Open line 3](#sample--3) to highlight the whole line. Changing the fragment clears the previous selection; `hl_lines` still works independently.

````markdown
```python {linenos=table anchorlinenos=true lineanchors="sample-"}
name = "Cloud"
normalized = name.lower()
print(normalized)
```
````

```python {filename="line-links.py" linenos=table anchorlinenos=true lineanchors="sample-"}
name = "Cloud"
normalized = name.lower()
print(normalized)
```
