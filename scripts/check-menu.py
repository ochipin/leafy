#!/usr/bin/env python3
"""Check the panels of the header's menu (the mega menu).

What stands directly in the site, a folder or a page, is an entry of the
header's menu. A folder that holds pages opens a panel: at the left its name
and its description, at the right what is directly in it (the second level
of the menu). This check builds small sites, in one language at the root and
in two under /docs/, and reads the generated HTML:

  - a folder and a page at the top of the site are in the header without a
    setting, in the order of their weights; "navigation.main: false" takes
    one out, and a map gives an entry another name and another place. A page
    further down stays where it is, whatever it says, and a page that the
    site names in Hugo's own menu (menus.main) is written once, after the
    others;
  - the order is Hugo's order of pages, at the top, in a panel and in the
    footer: by weight, and what has no weight after everything that has one,
    in the order of the names;
  - an entry of the second level that holds nothing is a card: its icon, its
    name and its description. A folder with pages only shows nothing but
    cards, and the link to its own page follows them;
  - an entry of the second level that holds pages is a column: its icon and
    its name, and below them the names of what it holds (the third level).
    The cards then stand after the columns, and the link to the folder's own
    page stands under its name, at the left;
  - nothing deeper is listed. An entry of the third level that holds pages
    says how many are directly in it, in the words of the language, and leads
    to its own page;
  - "navigation.main: false" takes a page out, and what is below a folder
    with "expand: false" is neither listed nor counted;
  - "overview" gives the words of the link to the folder's own page, and an
    empty one takes the link away;
  - the page that is open is marked (aria-current), and so is the way to it:
    the entry of the header, the column and, for a page too deep to be
    listed, the entry of the third level above it;
  - links lead to the page in the language of the reader, and the names that
    tie a panel and a column to their headings are there and are not used
    twice.

How the panel looks and what a click does is the browser's part:
check-menu.cjs.

Requires Python 3 and Hugo 0.173.0 or later. Set LEAFY_HUGO to select Hugo.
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
OVERVIEW = {"ja": "%sの一覧を見る", "en": "%s overview"}
COUNT = {"ja": {1: "1件", 3: "3件"}, "en": {1: "1 page", 3: "3 pages"}}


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


def write(work, file, front, body="Text.\n"):
    path = work / "content" / file
    path.parent.mkdir(parents=True, exist_ok=True)
    # Front matter as JSON: Hugo reads it, and no value needs quoting by hand.
    path.write_text(json.dumps(front, ensure_ascii=False) + "\n" + body, encoding="utf-8")


def menu(value):
    return {"navigation": {"main": value}}


def fixture(work, languages):
    config = {
        "baseURL": "https://leafy.test" + ("/docs/" if len(languages) > 1 else "/"),
        "title": "menu",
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

        def put(file, title, weight=0, description="", params=None, front=None, _suffix=suffix, _mark=mark):
            front = {"title": title + _mark, "weight": weight, **(front or {})}
            if description:
                front["description"] = description + _mark
            if params:
                front["params"] = params
            name = file[:-3] + _suffix + ".md"
            write(work, name, front)

        put("_index.md", "Home")
        # Pages only: cards, and the link to the folder after them.
        put("flat/_index.md", "Flat", 1, "About flat", {"icon": "guide"})
        put("flat/a.md", "A", 1)
        put("flat/b.md", "B", 2, "About b", {"icon": "code", "badge": "NEW"})
        put("flat/c/_index.md", "C", 3, "About c")
        put("flat/hidden.md", "Hidden", 4, params=menu(False))
        # Three levels and more: columns, then cards.
        put("deep/_index.md", "Deep", 2, "About deep")
        put("deep/one/_index.md", "One", 1, "About one", {"icon": "code"})
        put("deep/one/leaf.md", "Leaf", 1, "About leaf")
        put("deep/one/more/_index.md", "More", 2, params={"badge": "BETA"})
        put("deep/one/more/x.md", "X", 1)
        put("deep/one/more/y.md", "Y", 2)
        put("deep/one/more/sub/_index.md", "Sub", 3)
        put("deep/one/more/sub/z.md", "Z", 1)
        put("deep/one/more/out.md", "Out below more", 4, params=menu(False))
        put("deep/one/closed/_index.md", "Closed", 3, params=menu({"expand": False}))
        put("deep/one/closed/inside.md", "Inside closed", 1)
        put("deep/one/out.md", "Out", 4, params=menu(False))
        put("deep/two/_index.md", "Two", 2)
        put("deep/two/solo/_index.md", "Solo", 1)
        put("deep/two/solo/only.md", "Only", 1)
        put("deep/empty/_index.md", "Empty", 3, "About empty")
        put("deep/page.md", "Page", 4, "About page", {"icon": "link"})
        put("deep/shut/_index.md", "Shut", 5, params=menu({"expand": False}))
        put("deep/shut/inside.md", "Inside shut", 1)
        # The words of the link to the folder's own page.
        put("words/_index.md", "Words", 3, params=menu({"overview": "Custom words" + mark}))
        # A page further down that asks for the menu stays in its folder.
        put("words/a.md", "A of words", 1, params=menu(True))
        put("silent/_index.md", "Silent", 4, params=menu({"overview": ""}))
        put("silent/a.md", "A of silent", 1)
        put("still/_index.md", "Still", 5, params=menu({"overview": ""}))
        put("still/in/_index.md", "In", 1)
        put("still/in/a.md", "A of still", 1)
        # Entries without a panel: a folder that holds nothing, and the pages at the top of the site.
        # A page is in the menu without a setting. One has another name and another place there,
        # one says what is the case anyway, one is taken out, and two stand in Hugo's own menu
        # (one of them with a setting for this menu as well: it is still written once).
        put("bare/_index.md", "Bare", 6)
        put("single.md", "Single", 7)
        put("tuned.md", "Tuned", 99, params=menu({"name": "Tuned name" + mark, "weight": 6}))
        put("agreed.md", "Agreed", 8, params=menu(True))
        put("gone.md", "Gone", 9, params=menu(False))
        put("named.md", "Named", 1, front={"menus": {"main": {"weight": 5}}})
        put("both.md", "Both", 2, params=menu(True), front={"menus": {"main": {"weight": 6}}})


def check_order():
    """The order of the entries: by weight, and what has no weight (or 0) last, by name."""
    work = Path(tempfile.mkdtemp(prefix="leafy-menu-order-"))
    checks = 0
    try:
        config = {
            "baseURL": "https://leafy.test/", "title": "order", "theme": THEME.name, "themesDir": str(THEME.parent),
            "disableKinds": ["taxonomy", "term", "RSS", "sitemap"], "params": {"fonts": {"google": False}},
        }
        (work / "hugo.json").write_text(json.dumps(config), encoding="utf-8")

        def put(file, title, weight=None, params=None):
            front = {"title": title}
            if weight is not None:
                front["weight"] = weight
            if params:
                front["params"] = params
            write(work, file, front)

        def foot(group, weight=None):
            return {"navigation": {"footer": {group: {} if weight is None else {"weight": weight}}}}

        put("_index.md", "Home", params={"navigation": {
            "footerGroups": [{"id": "late", "name": "Late", "weight": 20}, {"id": "none", "name": "None"}, {"id": "first", "name": "First", "weight": 10}, {"id": "also", "name": "Also none"}],
            "externalLinks": [{"name": "Outside", "url": "https://example.org/", "group": "first"}, {"name": "Outside early", "url": "https://example.org/early/", "group": "first", "weight": 1}],
        }})
        # The top of the site: folders and pages with a weight, with none, with 0 and with one below 0.
        put("second/_index.md", "Second", 20, foot("none"))
        put("zebra/_index.md", "Zebra", params=foot("first"))
        put("first/_index.md", "First", 10, foot("first"))
        put("apple.md", "Apple", params=foot("first", 30))
        put("mango.md", "Mango", 0, foot("late"))
        put("early.md", "Early", -5, foot("also"))
        put("moved.md", "Moved", 1, {"navigation": {"main": {"weight": 0}}})
        put("last.md", "Last by weight", 99)
        # In a panel: cards, columns and the names of a column.
        put("first/c.md", "C card", 2)
        put("first/b.md", "B card")
        put("first/a.md", "A card")
        put("first/d.md", "D card", 1)
        put("first/y/_index.md", "Y column")
        put("first/x/_index.md", "X column", 5)
        put("first/y/p.md", "P")
        put("first/y/q.md", "Q", 3)
        put("first/y/o.md", "O")
        put("first/x/only.md", "Only")
        built = subprocess.run([HUGO, "--source", str(work), "--destination", str(work / "public"), "--panicOnWarning"], capture_output=True, text=True)
        assert built.returncode == 0, built.stdout + built.stderr
        home = page(work / "public" / "index.html")
        items = home.one("nav", "site-nav").find("li", "nav-item")
        tops = [[a for a in item.children if a.tag == "a"][0].text() for item in items]
        # Below 0 first, then the weights, then what has none (or 0) by name; a weight of the menu's own counts.
        assert tops == ["Early", "First", "Second", "Last by weight", "Apple", "Mango", "Moved", "Zebra"], "the order at the top is %s" % tops
        panel = entry_of(home, "/first/").one("div", "mega-menu")
        columns = [c.one("a", "mega-menu-category-link").one("span", "mega-menu-name").text() for c in panel.find("section", "mega-menu-column")]
        assert columns == ["X column", "Y column"], "the order of the columns is %s" % columns
        third = names(panel.find("section", "mega-menu-column")[1].find("a", "mega-menu-link"))
        assert third == ["Q", "O", "P"], "the order in a column is %s" % third
        cards = names(panel.find("a", "mega-menu-card"))
        assert cards == ["D card", "C card", "A card", "B card"], "the order of the cards is %s" % cards
        checks += 4
        # The footer: the columns, and the links of a column. A link without a weight has the weight of its page.
        footer = home.one("footer", "site-footer")
        groups = [nav.one("h2").text() for nav in footer.one("div", "footer-grid").find("nav")]
        assert groups == ["First", "Late", "Also none", "None"], "the order of the columns of the footer is %s" % groups
        first = [a.text().replace("↗", "").strip() for a in footer.one("div", "footer-grid").find("nav")[0].find("a")]
        assert first == ["Outside early", "First", "Apple", "Outside", "Zebra"], "the order of the links of a column of the footer is %s" % first
        checks += 2
        # The page of the folder lists what it holds in Hugo's own order: the menu agrees with it.
        listed = [a.attrs.get("href") for a in page(work / "public" / "first" / "index.html").one("main").find("a") if (a.attrs.get("href") or "").startswith("/first/") and a.attrs.get("href").count("/") == 3]
        listed = list(dict.fromkeys(listed))
        menu_order = [a.attrs["href"] for a in panel.find("a") if a.attrs["href"].count("/") == 3]
        assert sorted(listed) == sorted(menu_order) and len(listed) == 6, "the page of the folder lists %s" % listed
        ranks = {href: place for place, href in enumerate(listed)}
        for group in (["/first/x/", "/first/y/"], ["/first/d/", "/first/c/", "/first/a/", "/first/b/"]):
            assert [ranks[h] for h in group] == sorted(ranks[h] for h in group), "the menu and the page of the folder order %s differently: %s" % (group, listed)
        checks += 2
    except BaseException:
        print("kept for inspection:", work)
        raise
    shutil.rmtree(work)
    return checks


def entry_of(doc, url):
    """The entry of the header's menu for a folder at the top of the site."""
    for item in doc.one("nav", "site-nav").find("li", "nav-item"):
        links = [a for a in item.children if a.tag == "a"]
        if links and links[0].attrs.get("href") == url:
            return item
    raise AssertionError("the menu has no entry for %s" % url)


def hrefs(nodes):
    return [n.attrs.get("href") for n in nodes]


def names(nodes):
    return [n.one("span", "mega-menu-name").text() for n in nodes]


def icon_of(node):
    classes = node.one("span", "mega-menu-icon").classes()
    assert classes[:2] == ["mega-menu-icon", "icon"] and node.one("span", "mega-menu-icon").attrs.get("aria-hidden") == "true", "the icon is %s" % classes
    return classes[2]


def check_site(languages):
    work = Path(tempfile.mkdtemp(prefix="leafy-menu-"))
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
            about = " (%s, %s)" % ("two languages" if many else "one language", lang)
            home = page(base / "index.html")

            # The entries of the header: the folders and the pages at the top, in their order, and which of them
            # open a panel. The page taken out is not there; the page of Hugo's own menu follows the others, once.
            items = home.one("nav", "site-nav").find("li", "nav-item")
            tops = [[a for a in item.children if a.tag == "a"][0] for item in items]
            assert hrefs(tops) == [prefix + "/%s/" % name for name in ("flat", "deep", "words", "silent", "still", "bare", "tuned", "single", "agreed", "named", "both")], "the entries of the header are %s%s" % (hrefs(tops), about)
            assert [bool(item.find("div", "mega-menu")) for item in items] == [True] * 5 + [False] * 6, "the panels" + about
            assert [a.text() for a in tops[5:]] == [name + mark for name in ("Bare", "Tuned name", "Single", "Agreed", "Named", "Both")], "the names of the entries without a panel are %s%s" % ([a.text() for a in tops[5:]], about)
            assert [item.classes() for item in items[5:]] == [["nav-item"]] * 4 + [["nav-item", "nav-item--link"]] * 2, "a page at the top is an entry like a folder; Hugo's own menu follows" + about
            assert not any(item.find("summary") for item in items[5:]), "an entry without a panel has no arrow" + about
            # The page that is taken out of the menu is still a page of the site.
            assert (base / "gone" / "index.html").is_file() and not any("/gone/" in (a.attrs.get("href") or "") for a in home.one("nav", "site-nav").find("a")), "the page taken out is in the menu" + about
            # A page further down is not moved to the top by its own setting: it is a card of its folder.
            assert hrefs(entry_of(home, prefix + "/words/").find("a", "mega-menu-card")) == [prefix + "/words/a/"], "the page that asks for the menu left its folder" + about
            checks += 7
            # On a page at the top, its own entry is marked, and no other.
            for name, marked in (("single", "single"), ("tuned", "tuned"), ("named", "named"), ("both", "both"), ("gone", None)):
                opened = page(base / name / "index.html").one("nav", "site-nav").find("li", "nav-item")
                current = [[a for a in item.children if a.tag == "a"][0] for item in opened]
                current = [a.attrs["href"] for a in current if a.attrs.get("aria-current") == "page" or "is-current" in a.classes()]
                assert current == ([prefix + "/%s/" % marked] if marked else []), "on /%s/ the header marks %s%s" % (name, current, about)
                checks += 1

            # ---- Pages only: cards, and the link to the folder after them.
            flat = entry_of(home, prefix + "/flat/").one("div", "mega-menu")
            assert flat.classes() == ["mega-menu"], "a panel of cards is %s%s" % (flat.classes(), about)
            heading = flat.one("div", "mega-menu-heading")
            assert heading.one("h2").text() == "Flat" + mark and heading.one("p").text() == "About flat" + mark, "the heading of the panel" + about
            assert flat.attrs.get("aria-labelledby") == heading.one("h2").attrs.get("id"), "the panel is named by its heading" + about
            assert not heading.find("a") and not flat.find("div", "mega-menu-columns") and not flat.find("a", "mega-menu-category-link"), "a panel of cards has no columns" + about
            cards = flat.one("ul", "mega-menu-cards")
            links = cards.find("a", "mega-menu-card")
            assert hrefs(links) == [prefix + "/flat/%s/" % name for name in "abc"], "the cards are %s%s" % (hrefs(links), about)
            assert all(a.classes() == ["mega-menu-link", "mega-menu-card"] and a.parent.tag == "li" for a in links), "the classes of a card" + about
            # A folder that holds nothing is a card like a page. The hidden page is not there.
            assert names(links) == ["A" + mark, "B" + mark + " NEW", "C" + mark], "the names of the cards are %s%s" % (names(links), about)
            assert [icon_of(a) for a in links] == ["icon-docs", "icon-code", "icon-book"], "the icons of the cards" + about
            assert [[d.text() for d in a.find("span", "mega-menu-description")] for a in links] == [[], ["About b" + mark], ["About c" + mark]], "the descriptions of the cards" + about
            assert links[1].one("span", "badge").text() == "NEW", "the label of a card" + about
            last = cards.children[-1]
            assert last.classes() == ["mega-menu-cards-overview"] and len(cards.children) == 4, "the link to the folder follows the cards" + about
            overview = last.one("a", "mega-menu-overview")
            assert overview.attrs["href"] == prefix + "/flat/" and overview.text() == OVERVIEW[lang] % ("Flat" + mark), "the link to the folder says %s%s" % (overview.text(), about)
            assert len(flat.find("a")) == 4, "the panel has the cards and one more link" + about
            checks += 12

            # ---- Three levels and more: columns, then cards.
            deep = entry_of(home, prefix + "/deep/").one("div", "mega-menu")
            assert deep.classes() == ["mega-menu", "mega-menu--columns"], "a panel with columns is %s%s" % (deep.classes(), about)
            heading = deep.one("div", "mega-menu-heading")
            overview = heading.one("a", "mega-menu-overview")
            assert overview.attrs["href"] == prefix + "/deep/" and overview.text() == OVERVIEW[lang] % ("Deep" + mark), "the link to the folder stands under its name" + about
            assert not deep.find("li", "mega-menu-cards-overview") and len(deep.find("a", "mega-menu-overview")) == 1, "the link to the folder is written once" + about
            body = deep.one("div", "mega-menu-body")
            assert [c.classes()[0] for c in body.children] == ["mega-menu-columns", "mega-menu-cards"], "the cards stand after the columns" + about
            columns = deep.find("section", "mega-menu-column")
            titles = [c.one("h3", "mega-menu-column-title").one("a", "mega-menu-category-link") for c in columns]
            assert hrefs(titles) == [prefix + "/deep/one/", prefix + "/deep/two/"], "the columns are %s%s" % (hrefs(titles), about)
            assert names(titles) == ["One" + mark, "Two" + mark] and [icon_of(a) for a in titles] == ["icon-code", "icon-book"], "the names and icons of the columns" + about
            assert all(len(a.find("svg", "mega-menu-chevron")) == 1 for a in titles), "a column shows that it leads on" + about
            assert all(c.attrs.get("aria-labelledby") == c.one("h3").attrs.get("id") for c in columns), "a column is named by its heading" + about
            assert not deep.find("span", "mega-menu-description") or all(d.parent.parent in deep.find("a", "mega-menu-card") for d in deep.find("span", "mega-menu-description")), "only cards have a description" + about
            checks += 8

            # The third level: names; "More" holds 3 entries directly (two pages and a folder; the page in that folder and
            # the page taken out of the menu are not counted), "Closed" keeps its page to itself.
            first = columns[0].one("ul", "mega-menu-links").find("a", "mega-menu-link")
            assert hrefs(first) == [prefix + "/deep/one/%s/" % name for name in ("leaf", "more", "closed")], "the first column lists %s%s" % (hrefs(first), about)
            assert names(first) == ["Leaf" + mark, "More" + mark + " BETA", "Closed" + mark], "the names in the first column are %s%s" % (names(first), about)
            assert [a.classes() for a in first] == [["mega-menu-link"], ["mega-menu-link", "mega-menu-link--more"], ["mega-menu-link"]], "the classes in the first column" + about
            counts = [[c.text() for c in a.find("span", "mega-menu-count")] for a in first]
            assert counts == [[], [COUNT[lang][3]], []], "the first column counts %s%s" % (counts, about)
            assert [len(a.find("svg", "mega-menu-chevron")) for a in first] == [0, 1, 0], "only an entry that holds pages shows that it leads on" + about
            assert not any(a.find("span", "mega-menu-icon") or a.find("span", "mega-menu-description") for a in first), "the third level is names only" + about
            second = columns[1].find("a", "mega-menu-link")
            assert hrefs(second) == [prefix + "/deep/two/solo/"] and [c.text() for c in second[0].find("span", "mega-menu-count")] == [COUNT[lang][1]], "one page below is counted as %s%s" % (second[0].text(), about)
            checks += 7

            # The cards of this panel: a folder without pages, a page, and a folder that keeps its pages to itself.
            cards = body.one("ul", "mega-menu-cards").find("a", "mega-menu-card")
            assert hrefs(cards) == [prefix + "/deep/%s/" % name for name in ("empty", "page", "shut")], "the cards are %s%s" % (hrefs(cards), about)
            assert [icon_of(a) for a in cards] == ["icon-book", "icon-link", "icon-book"], "the icons of the cards" + about
            # Nothing deeper than the third level, nothing taken out, nothing below "expand: false".
            listed = hrefs(deep.find("a"))
            assert len(listed) == 3 + 4 + 3, "the panel has %d links%s" % (len(listed), about)
            for gone in ("more/x", "more/y", "more/sub", "more/sub/z", "more/out", "closed/inside", "out", "two/solo/only"):
                assert not any(("/deep/one/%s/" % gone) in href or ("/deep/%s/" % gone) in href for href in listed), "%s is in the menu%s" % (gone, about)
            assert not any("/deep/shut/inside/" in href for href in listed), "a page below expand: false is in the menu" + about
            checks += 5

            # ---- The words of the link to the folder's own page.
            words = entry_of(home, prefix + "/words/").one("a", "mega-menu-overview")
            assert words.text() == "Custom words" + mark and words.attrs["href"] == prefix + "/words/", "the words of the link are %s%s" % (words.text(), about)
            silent = entry_of(home, prefix + "/silent/").one("div", "mega-menu")
            assert not silent.find("a", "mega-menu-overview") and not silent.find("li", "mega-menu-cards-overview") and hrefs(silent.find("a")) == [prefix + "/silent/a/"], "an empty overview takes the link away" + about
            still = entry_of(home, prefix + "/still/").one("div", "mega-menu")
            assert not still.find("a", "mega-menu-overview") and not still.find("ul", "mega-menu-cards") and hrefs(still.find("a")) == [prefix + "/still/in/", prefix + "/still/in/a/"], "columns alone, without the link" + about
            checks += 3

            # ---- The page that is open, and the way to it.
            def marks(file, folder="deep"):
                found = entry_of(page(base / file / "index.html"), prefix + "/%s/" % folder)
                top = [a for a in found.children if a.tag == "a"][0]
                current = [a.attrs["href"] for a in found.one("div", "mega-menu").find("a") if a.attrs.get("aria-current") == "page"]
                way = [a.attrs["href"] for a in found.one("div", "mega-menu").find("a") if "is-current" in a.classes()]
                return "is-current" in top.classes() or top.attrs.get("aria-current") == "page", current, way

            assert marks("deep") == (True, [prefix + "/deep/"], []), "on the folder itself: %s%s" % (marks("deep"), about)
            assert marks("deep/one") == (True, [prefix + "/deep/one/"], []), "on a column's page: %s%s" % (marks("deep/one"), about)
            assert marks("deep/one/leaf") == (True, [prefix + "/deep/one/leaf/"], [prefix + "/deep/one/"]), "on a page of the third level: %s%s" % (marks("deep/one/leaf"), about)
            assert marks("deep/page") == (True, [prefix + "/deep/page/"], []), "on a card's page: %s%s" % (marks("deep/page"), about)
            # Too deep to be listed: the entry of the third level above it is the way.
            for file in ("deep/one/more/x", "deep/one/more/sub/z"):
                assert marks(file) == (True, [], [prefix + "/deep/one/", prefix + "/deep/one/more/"]), "on a page too deep to be listed: %s%s" % (marks(file), about)
            assert marks("flat/b", "flat") == (True, [prefix + "/flat/b/"], []) and marks("flat/b") == (False, [], []), "another folder is not marked" + about
            assert marks("flat", "flat") == (True, [prefix + "/flat/"], []), "the link to the folder is marked on its page" + about
            checks += 8

            # ---- The names that tie panels and columns to their headings are used once.
            ids = [n.attrs["id"] for n in home.one("nav", "site-nav").walk() if "id" in n.attrs]
            assert len(ids) == len(set(ids)) and len(ids) == 5 + 5 + 3, "the ids of the menu are %s%s" % (ids, about)
            controls = [s.attrs.get("aria-controls") for s in home.one("nav", "site-nav").find("summary")]
            assert controls == [d.attrs["id"] for d in home.one("nav", "site-nav").find("div", "mega-menu")], "the buttons name their panels" + about
            checks += 2

        css = "".join(f.read_text(encoding="utf-8") for f in (work / "public").rglob("*.css"))
        for rule in (".mega-menu-cards", ".mega-menu-card", ".mega-menu-columns", ".mega-menu-count", ".mega-menu-cards-overview"):
            assert rule in css, "the stylesheet has no %s" % rule
            checks += 1
    except BaseException:
        print("kept for inspection:", work)
        raise
    shutil.rmtree(work)
    return checks


def main():
    print(subprocess.check_output([HUGO, "version"], text=True).strip())
    total = check_site(["ja"]) + check_site(["ja", "en"]) + check_order()
    print("PASS menu: %d checks of entries, their order, cards, columns, counts and marks" % total)
    print("menu: ok")


if __name__ == "__main__":
    main()
