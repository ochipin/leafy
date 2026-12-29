---
title: Updates are now grouped by category
description: The updates page lists every announcement by date, with a tab for each category.
date: 2026-12-22T10:00:00+09:00
---

Announcements now live in one folder, newest first. Each subfolder is a category with its own tab, and the newest article appears on the home page.

{{< card title="What you see on the home page" icon="tips" >}}
The text above the &lt;!--more--&gt; line of the newest article, with its shortcodes.
{{< /card >}}

<!--more-->

## How this page is made

The folder asks for the list in its `_index.md`:

```yaml {filename="content/news/_index.md"}
---
title: Updates
layout: news
---
```

Every article below it needs a `date`. A folder directly below it becomes a category; its `title` is the name of the tab and its `weight` the order.

## The "NEW" label

An article is marked "NEW" for 30 days after its date. The reader's browser decides, so the label disappears on time even if the site is not rebuilt.

```yaml {filename="hugo.yaml"}
params:
  news:
    newDays: 30   # 0 turns the label off
    newBy: date   # or lastmod
```

## More than announcements

The same list suits release notes, technical memos, or a blog: any folder whose pages are read newest first.
