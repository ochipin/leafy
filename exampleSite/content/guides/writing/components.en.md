---
title: Build a page from parts
linkTitle: Cards, tabs, and steps
description: Cards, tabs, steps, timelines, and folded details, with the text that makes them.
weight: 15
params:
  icon: dashboard
  badge: NEW
---

Markdown carries most pages. When a page needs more structure, add one of these parts. Each example shows the result first and the text that makes it below.

## Cards

A card groups a title, an icon, and a short text. With `href` the whole card is a link.

{{< card-grid >}}
{{< card title="Readable pages" icon="edit" href="/guides/writing/readable-pages/" >}}
Headings, labels, and a little breathing room.
{{< /card >}}
{{< card title="Code examples" icon="code" href="/guides/writing/code-examples/" >}}
Filenames, line numbers, and copying.
{{< /card >}}
{{< card title="A card without a link" icon="info" >}}
It can hold **Markdown**, a list, or a [link of its own](/journal/).
{{< /card >}}
{{< /card-grid >}}

```markdown
{{</* card-grid */>}}
{{</* card title="Readable pages" icon="edit" href="/guides/writing/readable-pages/" */>}}
Headings, labels, and a little breathing room.
{{</* /card */>}}
{{</* /card-grid */>}}
```

## Tabs

Consecutive `tab` blocks become one group. Use them for alternatives the reader chooses between.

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
Install the package of your distribution, or download a release from the Hugo site.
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

## Steps

A numbered list at the top level of a page is shown as steps, without a shortcode.

1. **Choose a question.** Keep it small enough to explore today.
2. **Try it.** Write down the conditions before the result.
3. **Share the useful part.** Say what you would try next.

When the numbers are only an enumeration, wrap the list in `num`:

{{< num >}}
1. A pencil
2. A notebook
3. Twenty quiet minutes
{{< /num >}}

```markdown
{{</* num */>}}
1. A pencil
2. A notebook
3. Twenty quiet minutes
{{</* /num */>}}
```

## Checklists

- [x] Write the first draft
- [x] Read it aloud
- [ ] Ask someone to review it

```markdown
- [x] Write the first draft
- [x] Read it aloud
- [ ] Ask someone to review it
```

## A timeline of updates

`timeline` puts the newest `event` on top and folds the earlier ones away. The kinds use the colors of the labels: `info`, `tips`, `warning`, `danger`.

{{< timeline >}}
{{< event time="10:00" status="Planned" >}}
The reading room closes at noon for rearranging the shelves.
{{< /event >}}
{{< event time="12:10" status="In progress" kind="warning" >}}
The shelves are being moved. The catalog stays available.
{{< /event >}}
{{< event time="15:30" status="Done" kind="tips" >}}
The reading room is open again.
{{< /event >}}
{{< /timeline >}}

```markdown
{{</* timeline */>}}
{{</* event time="10:00" status="Planned" */>}}
The reading room closes at noon for rearranging the shelves.
{{</* /event */>}}
{{</* event time="15:30" status="Done" kind="tips" */>}}
The reading room is open again.
{{</* /event */>}}
{{</* /timeline */>}}
```

## Folded details

A fenced block named `details` keeps supporting material out of the way until it is wanted.

```details {title="Show the full list of materials"}
- A pencil and an eraser
- A notebook with numbered pages
- A watch, to note the time of each observation
```

````markdown
```details {title="Show the full list of materials"}
- A pencil and an eraser
- A notebook with numbered pages
```
````

## Small marks

Badges {{< badge text="NEW" kind="new" >}} {{< badge text="BETA" kind="beta" >}} and icons {{< icon name="book" >}} {{< icon name="search" >}} sit inside a sentence.

{{< actions >}}
{{< button href="/guides/" primary=true arrow=true >}}Back to the guides{{< /button >}}
{{< button href="/start/" >}}Where to begin{{< /button >}}
{{< /actions >}}

```markdown
Badges {{</* badge text="NEW" kind="new" */>}} and icons {{</* icon name="book" */>}} sit inside a sentence.

{{</* actions */>}}
{{</* button href="/guides/" primary=true arrow=true */>}}Back to the guides{{</* /button */>}}
{{</* /actions */>}}
```
