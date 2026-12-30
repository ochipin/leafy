#!/usr/bin/env python3
"""Check the list of what a folder holds, on the folder's own page.

A folder's page shows the text of its _index.md, when there is one, and then
the pages and folders directly in it, in the order of their weight. This check
builds small sites, in one language at the root and in two under /docs/, and
reads the generated HTML:

  - a folder that holds pages only shows a list of rows: one link a row, with
    the icon, the name and the description of the page (the start of its text
    when it has no description);
  - a folder with a folder that holds pages shows a browser: every entry, a
    folder with the number of pages directly in it, and right after a folder
    its pane: its name, a link to its own page, and its pages. A folder in a
    pane that holds pages itself says how many, and nothing deeper is listed;
  - the first folder with pages is the one that is open, also when a page
    stands before it;
  - a folder without pages, and a folder that lists its pages in its own way
    (news, "layout: landing"), is an entry like a page;
  - a folder that holds nothing has no list;
  - the words are those of the language, and links lead to the page in the
    language of the reader.

How the list looks and what a click does is the browser's part:
check-folder.cjs.

Requires Python 3 and Hugo 0.166.0 or later. Set LEAFY_HUGO to select Hugo.
Uses only local files and Python's standard library; no browser or packages.
"""

import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import tempfile
from html.parser import HTMLParser


THEME = Path(__file__).resolve().parent.parent
HUGO = os.environ.get("LEAFY_HUGO", "hugo")
VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"}
WORDS = {
    "ja": {"contents": "この中の記事", "open": "一覧ページを開く", 1: "1件", 2: "2件", 4: "4件"},
    "en": {"contents": "In this folder", "open": "Open the list page", 1: "1 page", 2: "2 pages", 4: "4 pages"},
}


class Node:
    def __init__(self, tag, attrs, parent):
        self.tag, self.attrs, self.parent, self.children, self.data = tag, dict(attrs), parent, [], []

    def classes(self):
        return (self.attrs.get("class") or "").split()

    def walk(self):
        for child in self.children:
            yield child
            yield from child.walk()

    def find(self, tag=None, cls=None):
        return [n for n in self.walk() if (tag is None or n.tag == tag) and (cls is None or cls in n.classes())]

    def one(self, tag=None, cls=None):
        found = self.find(tag, cls)
        assert len(found) == 1, "expected one %s.%s, found %d" % (tag, cls, len(found))
        return found[0]

    def text(self):
        parts = list(self.data)
        for child in self.children:
            parts.append(child.text())
        return re.sub(r"\s+", " ", " ".join(parts)).strip()


class Tree(HTMLParser):
    def __init__(self):
        super().__init__()
        self.root = Node("#root", [], None)
        self.at = self.root

    def handle_starttag(self, tag, attrs):
        node = Node(tag, attrs, self.at)
        self.at.children.append(node)
        if tag not in VOID:
            self.at = node

    def handle_endtag(self, tag):
        node = self.at
        while node is not self.root and node.tag != tag:
            node = node.parent
        if node is not self.root:
            self.at = node.parent

    def handle_data(self, data):
        if data.strip():
            self.at.data.append(data.strip())


def page(file):
    raw = file.read_text(encoding="utf-8")
    assert "ZgotmplZ" not in raw, "%s: ZgotmplZ in the output" % file
    tree = Tree()
    tree.feed(raw)
    return tree.root


def fixture(work, languages):
    config = {
        "baseURL": "https://leafy.test" + ("/docs/" if len(languages) > 1 else "/"),
        "title": "folder",
        "theme": THEME.name,
        "themesDir": str(THEME.parent),
        "defaultContentLanguage": "ja",
        "defaultContentLanguageInSubdir": len(languages) > 1,
        "languages": {lang: {"locale": "ja-JP" if lang == "ja" else "en-US"} for lang in languages},
        "disableKinds": ["taxonomy", "term", "RSS", "sitemap"],
        "params": {"fonts": {"google": False}},
    }
    (work / "hugo.json").write_text(json.dumps(config), encoding="utf-8")
    for lang in languages:
        suffix = "" if lang == "ja" else "." + lang
        mark = "" if lang == "ja" else " " + lang

        def put(file, title, weight=0, description="", params=None, body="", layout="", date="", _suffix=suffix, _mark=mark):
            front = {"title": title + _mark, "weight": weight}
            if description:
                front["description"] = description + _mark
            if params:
                front["params"] = params
            if layout:
                front["layout"] = layout
            if date:
                front["date"] = date
            path = work / "content" / (file[:-3] + _suffix + ".md")
            path.parent.mkdir(parents=True, exist_ok=True)
            # Front matter as JSON: Hugo reads it, and no value needs quoting by hand.
            path.write_text(json.dumps(front, ensure_ascii=False) + "\n" + body + "\n", encoding="utf-8")

        put("_index.md", "Home")
        # Pages only, and folders that are entries like pages: a list of rows.
        put("flat/_index.md", "Flat", 1, "About flat", body="Text of flat.")
        put("flat/a.md", "A", 1, "About a", {"icon": "code", "badge": "NEW"}, body="Body of a.")
        put("flat/b.md", "B", 2, body="Body of b.")
        put("flat/c/_index.md", "C", 3, "About c")
        put("flat/gate/_index.md", "Gate", 4, "About gate", layout="landing", body="Text of gate.")
        put("flat/gate/inside.md", "Inside gate", 1)
        put("flat/log/_index.md", "Log", 5, "About log", layout="news")
        put("flat/log/first.md", "First of log", 1, date="2026-12-01")
        # A folder that holds pages: the browser.
        put("deep/_index.md", "Deep", 2)
        put("deep/one/_index.md", "One", 1, "About one", {"icon": "code"})
        put("deep/one/leaf.md", "Leaf", 1, "About leaf", {"badge": "BETA"})
        put("deep/one/more/_index.md", "More", 2)
        put("deep/one/more/x.md", "X", 1)
        put("deep/one/more/y/_index.md", "Y", 2)
        put("deep/one/more/y/z.md", "Z", 1)
        put("deep/one/bare/_index.md", "Bare", 3)
        put("deep/one/gate/_index.md", "Gate of one", 4, layout="landing")
        put("deep/one/gate/inside.md", "Inside gate of one", 1)
        put("deep/two/_index.md", "Two", 2)
        put("deep/two/only.md", "Only", 1)
        put("deep/page.md", "Page", 3, "About page", {"icon": "link"})
        put("deep/empty/_index.md", "Empty", 4)
        # A page stands before the first folder with pages.
        put("late/_index.md", "Late", 3, body="Text of late.")
        put("late/a.md", "A of late", 1)
        put("late/in/_index.md", "In", 2)
        put("late/in/p.md", "P", 1)
        # A folder that holds nothing.
        put("plain/_index.md", "Plain", 4, body="Text of plain.")


def hrefs(nodes):
    return [n.attrs.get("href") for n in nodes]


def names(nodes):
    return [n.one("span", "folder-name").text() for n in nodes]


def icons(nodes):
    found = []
    for node in nodes:
        icon = node.one("span", "folder-icon")
        assert icon.classes()[:2] == ["folder-icon", "icon"] and icon.attrs.get("aria-hidden") == "true", "the icon is %s" % icon.classes()
        found.append(icon.classes()[2])
    return found


def counts(nodes):
    return [[c.text() for c in n.find("span", "folder-count")] for n in nodes]


def check_site(languages):
    work = Path(tempfile.mkdtemp(prefix="leafy-folder-"))
    checks = 0
    try:
        fixture(work, languages)
        built = subprocess.run([HUGO, "--source", str(work), "--destination", str(work / "public"), "--panicOnWarning"], capture_output=True, text=True)
        assert built.returncode == 0, built.stdout + built.stderr
        many = len(languages) > 1
        for lang in languages:
            base = work / "public" / (lang if many else "")
            prefix = ("/docs/" + lang) if many else ""
            mark = "" if lang == "ja" else " " + lang
            words = WORDS[lang]
            about = " (%s, %s)" % ("two languages" if many else "one language", lang)

            # ---- Pages only: a list of rows, after the text of the folder.
            main = page(base / "flat" / "index.html").one("main")
            shell = main.one("div", "page-shell")
            assert "page-shell--folder" in shell.classes(), "the frame of a folder's page is %s%s" % (shell.classes(), about)
            assert "Text of flat." in shell.one("article", "doc").text(), "the text of the folder" + about
            folder = shell.one("div", "folder")
            assert folder.classes() == ["folder", "folder--after-text"] and folder.parent is shell and shell.children.index(folder) > shell.children.index(shell.one("div", "article-layout")), "the list follows the text" + about
            rows = folder.one("ul", "folder-list")
            assert rows.classes() == ["folder-index", "folder-list"] and rows.attrs.get("aria-label") == words["contents"], "the list is named %s%s" % (rows.attrs.get("aria-label"), about)
            links = rows.find("a", "folder-row")
            assert hrefs(links) == [prefix + "/flat/%s/" % name for name in ("a", "b", "c", "gate", "log")], "the rows are %s%s" % (hrefs(links), about)
            assert all(a.parent.tag == "li" and a.parent.children == [a] for a in links) and len(rows.find("a")) == 5, "a row is one link" + about
            assert names(links) == ["A" + mark + " NEW", "B" + mark, "C" + mark, "Gate" + mark, "Log" + mark], "the names of the rows are %s%s" % (names(links), about)
            assert links[0].one("span", "badge").text() == "NEW", "the label of a row" + about
            assert icons(links) == ["icon-code", "icon-docs", "icon-book", "icon-book", "icon-book"], "the icons of the rows are %s%s" % (icons(links), about)
            described = [[d.text() for d in a.find("span", "folder-description")] for a in links]
            # Without a description, the start of the text of the page.
            assert described == [["About a" + mark], ["Body of b."], ["About c" + mark], ["About gate" + mark], ["About log" + mark]], "the descriptions are %s%s" % (described, about)
            # No folder holds pages that this page would list: no browser, no number, and no cards as before.
            assert not main.find(None, "folder-browser") and not main.find(None, "folder-pane") and not main.find("span", "folder-count") and not main.find("div", "cards"), "a list of rows is rows only" + about
            assert not any("inside" in href or "first" in href for href in hrefs(main.find("a"))), "the pages of a folder with its own list are listed" + about
            checks += 11

            # ---- A folder that holds pages: the browser.
            main = page(base / "deep" / "index.html").one("main")
            folder = main.one("div", "folder")
            assert folder.classes() == ["folder"], "a folder without a text: %s%s" % (folder.classes(), about)
            browser = folder.one("ul", "folder-browser")
            assert browser.classes() == ["folder-index", "folder-browser"] and "data-folder-browser" in browser.attrs, "the browser" + about
            assert re.sub(r"\s", "", browser.attrs.get("style", "")).rstrip(";") == "--folder-rows:4", "the browser says how many entries it has: %s%s" % (browser.attrs.get("style"), about)
            items = [n for n in browser.children if n.tag == "li"]
            assert [i.classes() for i in items] == [["folder-item", "folder-item--folder", "is-open"], ["folder-item", "folder-item--folder"], ["folder-item"], ["folder-item"]], "the entries are %s%s" % ([i.classes() for i in items], about)
            entries = [[n for n in i.children if n.tag == "a"][0] for i in items]
            assert all(e.classes() == ["folder-entry"] and i.children[0] is e for e, i in zip(entries, items)), "an item starts with its entry" + about
            assert hrefs(entries) == [prefix + "/deep/%s/" % name for name in ("one", "two", "page", "empty")], "the entries lead to %s%s" % (hrefs(entries), about)
            assert names(entries) == ["One" + mark, "Two" + mark, "Page" + mark, "Empty" + mark] and icons(entries) == ["icon-code", "icon-book", "icon-link", "icon-book"], "the names and icons of the entries" + about
            # "One" holds a page and three folders directly; a folder without pages shows no number.
            assert counts(entries) == [[words[4]], [words[1]], [], []], "the entries count %s%s" % (counts(entries), about)
            assert not main.find("span", "folder-description"), "the browser shows names, not descriptions" + about
            checks += 9

            panes = [i.find("section", "folder-pane") for i in items]
            assert [len(p) for p in panes] == [1, 1, 0, 0], "only a folder with pages has a pane" + about
            first, second = panes[0][0], panes[1][0]
            for item, pane, name, target in ((items[0], first, "One", "one"), (items[1], second, "Two", "two")):
                assert pane.parent is item and item.children.index(pane) == 1, "the pane follows its entry" + about
                assert pane.attrs.get("id") == item.attrs.get("data-folder") and re.match(r"^folder-[0-9a-f]{12}$", pane.attrs["id"]), "the pane is named %s%s" % (pane.attrs.get("id"), about)
                title = pane.one("h2", "folder-pane-title")
                assert title.text() == name + mark and pane.attrs.get("aria-labelledby") == title.attrs.get("id"), "the pane has the name of its folder" + about
                opener = pane.one("a", "folder-open")
                assert opener.attrs["href"] == prefix + "/deep/%s/" % target and opener.text() == words["open"], "the link to the folder's page says %s%s" % (opener.text(), about)
                assert pane.one("p", "folder-pane-label").text() == words["contents"], "the label of the pane" + about
                checks += 5
            assert not [i for i in items[2:] if "data-folder" in i.attrs], "an entry without a pane names none" + about
            inside = first.one("ul", "folder-pane-list").find("a", "folder-pane-link")
            assert hrefs(inside) == [prefix + "/deep/one/%s/" % name for name in ("leaf", "more", "bare", "gate")], "the first pane lists %s%s" % (hrefs(inside), about)
            assert names(inside) == ["Leaf" + mark + " BETA", "More" + mark, "Bare" + mark, "Gate of one" + mark] and icons(inside) == ["icon-docs", "icon-book", "icon-book", "icon-book"], "the names and icons in the pane" + about
            # "More" holds a page and a folder directly; the page in that folder is not counted. A folder with a
            # list of its own way shows no number.
            assert counts(inside) == [[], [words[2]], [], []], "the pane counts %s%s" % (counts(inside), about)
            assert [len(a.find("svg", "folder-chevron")) for a in inside] == [0, 1, 0, 0], "only a folder with pages shows that it leads on" + about
            assert hrefs(second.find("a", "folder-pane-link")) == [prefix + "/deep/two/only/"], "the second pane" + about
            listed = hrefs(main.find("a"))
            assert not any(deep in href for href in listed for deep in ("/more/x/", "/more/y/", "/gate/inside/")), "nothing deeper is listed" + about
            assert len(folder.find("a")) == 4 + 2 + 4 + 1, "the browser has %d links%s" % (len(folder.find("a")), about)
            ids = [n.attrs["id"] for n in folder.walk() if "id" in n.attrs]
            assert len(ids) == len(set(ids)) == 4, "the ids of the browser are %s%s" % (ids, about)
            checks += 10

            # ---- A page before the first folder with pages: that folder is the one that is open.
            late = [n for n in page(base / "late" / "index.html").one("ul", "folder-browser").children if n.tag == "li"]
            assert [i.classes() for i in late] == [["folder-item"], ["folder-item", "folder-item--folder", "is-open"]], "the open folder is %s%s" % ([i.classes() for i in late], about)
            assert page(base / "late" / "index.html").one("div", "folder").classes() == ["folder", "folder--after-text"], "the browser follows the text" + about
            # The page of a folder in a pane lists its own pages the same way.
            more = page(base / "deep" / "one" / "more" / "index.html").one("ul", "folder-browser")
            assert hrefs(more.find("a", "folder-entry")) == [prefix + "/deep/one/more/x/", prefix + "/deep/one/more/y/"] and counts(more.find("a", "folder-entry")) == [[], [words[1]]], "the page of a folder in a pane" + about
            checks += 3

            # ---- A folder that holds nothing has no list; a page has none either.
            plain = page(base / "plain" / "index.html").one("main")
            assert not plain.find("div", "folder") and plain.one("div", "page-shell").classes() == ["page-shell", "container"] and "Text of plain." in plain.text(), "a folder that holds nothing" + about
            assert not page(base / "flat" / "a" / "index.html").find("div", "folder"), "a page has no list" + about
            # A folder with a list of its own kind keeps it.
            assert not page(base / "flat" / "log" / "index.html").find("div", "folder") and not page(base / "flat" / "gate" / "index.html").find("div", "folder"), "a news folder and a landing folder keep their own page" + about
            checks += 3

        css = "".join(f.read_text(encoding="utf-8") for f in (work / "public").rglob("*.css"))
        for rule in (".folder-list", ".folder-row", ".folder-browser", ".folder-entry", ".folder-pane", ".folder-count", ".page-shell--folder"):
            assert rule in css, "the stylesheet has no %s" % rule
            checks += 1
        script = "".join(f.read_text(encoding="utf-8") for f in (work / "public").rglob("*.js"))
        assert "data-folder-browser" in script, "the script does not know the browser"
        checks += 1
    except BaseException:
        print("kept for inspection:", work)
        raise
    shutil.rmtree(work)
    return checks


def main():
    print(subprocess.check_output([HUGO, "version"], text=True).strip())
    total = check_site(["ja"]) + check_site(["ja", "en"])
    print("PASS folder: %d checks of rows, entries, panes and counts" % total)
    print("folder: ok")


if __name__ == "__main__":
    main()
