#!/usr/bin/env python3
"""Check when a code block shows line numbers.

A code block shows no line numbers unless they are asked for. Until 2026-12
the theme numbered every block, and "linenos=false" was the way to leave the
numbers out. Now the rule is Hugo's own, which the editor HuPongo and the
sibling theme Notey follow as well:

  - "linenos" on the block (table, inline or true) shows the numbers;
  - without it, or with "linenos=false", there are none;
  - "markup.highlight.lineNos: true" in the configuration of the site shows
    them in every block that does not say "linenos=false".

HuPongo writes every option of a block, also the ones that are switched off
(linenos=false … lineanchors="" anchorlinenos=false): those forms are read
here as it writes them.

Where the numbers are shown, the theme writes them inside the lines, never as
a table, and with classes, never with colors in "style", whatever the site's
configuration says: the styles, the links to a line and the copy button count
on that. This check builds a small site twice (without and with the site's
setting) and reads the generated HTML:

  - which blocks have numbers, and the first number (linenostart);
  - the links of the numbers (anchorlinenos, lineanchors) and their targets;
  - the marked lines (hl_lines), with and without numbers;
  - the text of the lines and the text that the copy button takes: the code as
    it was written, without the numbers.

Requires Python 3 and Hugo 0.173.0 or later. Set LEAFY_HUGO to select Hugo.
Uses only local files and Python's standard library; no browser or packages.
"""

from html.parser import HTMLParser
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile


THEME = Path(__file__).resolve().parent.parent
HUGO = os.environ.get("LEAFY_HUGO", "hugo")
FENCE = "`" * 3
SOURCE = "echo one\n\techo two\necho three"

# name: (what follows the fence, numbers, prefix of the targets, marked lines, numbers when the site asks for them)
# "numbers" is the first number, or None when the block shows none. The last
# value is given only where the site's setting changes what is shown.
CASES = {
    "none": ("sh", None, None, [], 1),
    "nolang": ("", None, None, [], 1),
    "title": ('python {filename="a.py" hl_lines=[2]}', None, None, [2], 1),
    "anchoronly": ('sh {anchorlinenos=true lineanchors="only"}', None, None, [], 1),
    "table": ("sh {linenos=table}", 1, None, []),
    "inline": ("sh {linenos=inline}", 1, None, []),
    "true": ("sh {linenos=true}", 1, None, []),
    "upper": ("sh {lineNos=true}", 1, None, []),
    "false": ("sh {linenos=false}", None, None, []),
    "start": ("sh {linenos=table linenostart=9}", 9, None, []),
    "anchors": ('sh {linenos=table anchorlinenos=true lineanchors="sample-"}', 1, "sample-", []),
    # As HuPongo writes a block: every option, also the ones that are off.
    "editor-on": ('sh {linenos=table linenumbersintable=true linenostart=1 hl_lines="" tabwidth=4 lineanchors="code-1" anchorlinenos=true}', 1, "code-1", []),
    "editor-inline": ('sh {linenos=inline linenumbersintable=false linenostart=7 hl_lines="2" tabwidth=2 lineanchors="code-2" anchorlinenos=true}', 7, "code-2", [2]),
    "editor-plain": ('sh {linenos=table linenumbersintable=true linenostart=1 hl_lines="" tabwidth=4 lineanchors="" anchorlinenos=false}', 1, None, []),
    "editor-off": ('sh {linenos=false linenumbersintable=true linenostart=1 hl_lines="2-3" tabwidth=4 lineanchors="code-3" anchorlinenos=true}', None, None, [2, 3]),
}

# The site's own settings for code. Only lineNos is followed: a table and
# colors in "style" would break the theme's code block.
SITE = {"lineNos": True, "lineNumbersInTable": True, "noClasses": True}


class Code(HTMLParser):
    """The code blocks of a page: their lines, and the text the copy button takes."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.blocks = 0
        self.stack = []     # the classes of the open elements inside <pre class="chroma">
        self.inside = False
        self.lines = []     # {"marked", "number", "id", "href", "text"}
        self.table = False
        self.styles = []
        self.template = False
        self.source = None

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        classes = (attrs.get("class") or "").split()
        if tag == "div" and "code-block" in classes:
            self.blocks += 1
        if tag == "template" and "code-source" in classes:
            self.template, self.source = True, ""
        if tag == "pre" and "chroma" in classes:
            self.inside = True
            self.stack = []
        elif self.inside:
            if tag in ("table", "tr", "td") or {"lntable", "lntd", "lnt"} & set(classes):
                self.table = True
            if "style" in attrs:
                self.styles.append(attrs["style"])
            if tag == "span" and "line" in classes:
                self.lines.append({"marked": "hl" in classes, "number": None, "id": None, "href": None, "text": ""})
            elif tag == "span" and "ln" in classes and self.lines:
                self.lines[-1]["number"] = ""
                self.lines[-1]["id"] = attrs.get("id")
            elif tag == "a" and "ln" in sum(self.stack, []) and self.lines:
                self.lines[-1]["href"] = attrs.get("href")
            self.stack.append(classes)

    def handle_endtag(self, tag):
        if tag == "template":
            self.template = False
        if self.inside:
            if tag == "pre":
                self.inside = False
            elif self.stack:
                self.stack.pop()

    def handle_data(self, data):
        if self.template:
            self.source += data
        if self.inside and self.lines:
            open_classes = sum(self.stack, [])
            if "ln" in open_classes:
                self.lines[-1]["number"] += data
            elif "cl" in open_classes:
                self.lines[-1]["text"] += data


def fixture(work, site):
    config = {
        "baseURL": "https://leafy.test/",
        "title": "code",
        "theme": THEME.name,
        "themesDir": str(THEME.parent),
        "disableKinds": ["taxonomy", "term", "RSS", "sitemap"],
        "params": {"fonts": {"google": False}},
    }
    if site:
        config["markup"] = {"highlight": SITE}
    work.mkdir(parents=True)
    (work / "hugo.json").write_text(json.dumps(config), encoding="utf-8")
    content = work / "content"
    content.mkdir()
    (content / "_index.md").write_text("---\ntitle: Home\n---\n", encoding="utf-8")
    for name, case in CASES.items():
        text = "---\ntitle: %s\n---\n\n%s%s\n%s\n%s\n" % (json.dumps(name), FENCE, case[0], SOURCE, FENCE)
        (content / (name + ".md")).write_text(text, encoding="utf-8")


def check(work, site):
    checks = 0
    for name, case in CASES.items():
        header, start, prefix, marked = case[:4]
        if site and len(case) > 4:
            start = case[4]
            if name == "anchoronly":
                prefix = "only"  # the links that the block asked for come with the numbers
        about = " (%s, %s%s)" % (name, header or "no language", ", the site asks for numbers" if site else "")
        code = Code()
        code.feed((work / "public" / name / "index.html").read_text(encoding="utf-8"))
        lines = code.lines
        assert code.blocks == 1 and len(lines) == 3, "one block of three lines, found %d of %d%s" % (code.blocks, len(lines), about)
        assert not code.table, "the numbers are written as a table" + about
        assert code.styles == [], "the code has colors in style: %s%s" % (code.styles, about)
        assert "".join(line["text"] for line in lines) == SOURCE, "the lines say %r%s" % ([line["text"] for line in lines], about)
        assert code.source == SOURCE, "the copy button takes %r%s" % (code.source, about)
        numbers = [line["number"] if line["number"] is None else line["number"].strip() for line in lines]
        wanted = [None] * 3 if start is None else [str(start + n) for n in range(3)]
        assert numbers == wanted, "the numbers are %s, not %s%s" % (numbers, wanted, about)
        targets = [(line["id"], line["href"]) for line in lines]
        wanted = [(None, None)] * 3 if prefix is None else [("%s-%d" % (prefix, start + n), "#%s-%d" % (prefix, start + n)) for n in range(3)]
        assert targets == wanted, "the links of the numbers are %s, not %s%s" % (targets, wanted, about)
        found = [n + 1 for n, line in enumerate(lines) if line["marked"]]
        assert found == marked, "the marked lines are %s, not %s%s" % (found, marked, about)
        checks += 8
    return checks


def main():
    print(subprocess.check_output([HUGO, "version"], text=True).strip())
    work = Path(tempfile.mkdtemp(prefix="leafy-code-"))
    try:
        total = 0
        for site in (False, True):
            root = work / ("site" if site else "plain")
            fixture(root, site)
            built = subprocess.run([HUGO, "--source", str(root), "--destination", str(root / "public"), "--panicOnWarning"], capture_output=True, text=True)
            assert built.returncode == 0, built.stdout + built.stderr
            total += check(root, site)
        print("PASS code: %d checks of line numbers, their links, marked lines and the copied text (%d kinds of block, without and with the site's setting)" % (total, len(CASES)))
    except BaseException:
        print("kept for inspection:", work)
        raise
    shutil.rmtree(work)
    print("code: ok")


if __name__ == "__main__":
    main()
