#!/usr/bin/env python3
"""Regress language/base-path page links and empty folders with stock Hugo.

Links written in the text, and the links of the button, card, section and news
shortcodes, must lead to the page in the language being read, at the root and
under a sub-path, with one language or two. Links to files, to other sites and
to pages that do not exist stay as written. Folders, news folders and FAQ
folders without a page are built without an error.
"""

import argparse
import json
import os
import subprocess
import tempfile
from html.parser import HTMLParser
from pathlib import Path


class Links(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.links = []
        self.images = []
        self.current = None
        self.feed(path.read_text(encoding="utf-8"))

    def handle_starttag(self, tag, attrs):
        if tag == "img":
            self.images.append(dict(attrs).get("src"))
        if tag == "a":
            self.current = [dict(attrs).get("href"), ""]

    def handle_data(self, text):
        if self.current is not None:
            self.current[1] += text

    def handle_endtag(self, tag):
        if tag == "a" and self.current is not None:
            self.links.append(tuple(self.current))
            self.current = None

    def expect(self, label, url):
        found = [href for href, text in self.links if text.strip() == label]
        assert found == [url], (label, url, found)


def write(path, metadata, body=""):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(metadata, ensure_ascii=False) + "\n\n" + body, encoding="utf-8")


def check(work, theme, hugo, default_language, languages, prefix, in_subdir):
    config = {
        "baseURL": "https://example.org" + prefix,
        "theme": theme.name,
        "themesDir": str(theme.parent),
        "title": "Link regression",
        "defaultContentLanguage": default_language,
        "defaultContentLanguageInSubdir": in_subdir,
        "languages": {lang: {"locale": lang, "label": lang, "contentDir": "content/" + lang} for lang in languages},
    }
    (work / "hugo.json").write_text(json.dumps(config), encoding="utf-8")
    for lang in languages:
        root = work / "content" / lang
        body = """
[explicit](/{lang}/guides/?q=a%20b#part%20one)

[logical](/guides/)

[prefixed]({prefix}{lang}/guides/)

[home](/{lang}/)

[static](/{lang}/manual.pdf)

[missing](/{lang}/missing/)

[foreign](/fr/guides/)

[external](https://elsewhere.example/{lang}/guides/)

[protocol](//elsewhere.example/{lang}/guides/)

[mail](mailto:hello@example.org)

[phone](tel:+123456789)

[fragment](#local)

[query](?q=search)

[relative](relative.html)

{{{{< actions >}}}}
{{{{< button href="/{lang}/guides/" primary=true >}}}}button-guides{{{{< /button >}}}}
{{{{< button href="{prefix}{lang}/news/" >}}}}button-news{{{{< /button >}}}}
{{{{< /actions >}}}}

{{{{< news section="/news" >}}}}

{{{{< card-grid >}}}}
{{{{< card title="card-guides" href="/{lang}/guides/" >}}}}
Text of the card.
{{{{< /card >}}}}
{{{{< card title="card-button" button="card-apply" href="/guides/bundle/" >}}}}
Text of the card.
{{{{< /card >}}}}
{{{{< /card-grid >}}}}

{{{{< section title="Band" variant="band" more="/{lang}/guides/" moreText="section-more" >}}}}
Text of the section.
{{{{< /section >}}}}
""".format(lang=lang, prefix=prefix)
        write(root / "_index.md", {"title": "Home"}, body)
        write(root / "guides/_index.md", {"title": "Guides"}, "## Guide heading\n")
        write(root / "guides/empty/_index.md", {"title": "Empty section"}, "## Empty heading\n")
        write(root / "guides/empty/deep/_index.md", {"title": "Deep empty section"}, "## Deep heading\n")
        write(root / "guides/bundle/index.md", {"title": "Bundle"}, "## Image heading\n\n![Bundled image](cover.svg)\n")
        (root / "guides/bundle/cover.svg").write_text('<svg xmlns="http://www.w3.org/2000/svg" width="6000" height="2000"><rect width="6000" height="2000" fill="#07143D"/></svg>', encoding="utf-8")
        write(root / "news/_index.md", {"title": "all-news", "layout": "news"})
        write(root / "news/first.md", {"title": "First article", "date": "2026-01-02"}, "The first article.\n")
        # A news folder without an article, and an FAQ folder without a question.
        write(root / "notes/_index.md", {"title": "Notes", "layout": "news"})
        write(root / "questions/_index.md", {"title": "Questions", "layout": "faq"})

    completed = subprocess.run([hugo, "--source", str(work), "--cacheDir", str(work / "cache"), "--panicOnWarning"], text=True, capture_output=True)
    assert completed.returncode == 0, completed.stdout + completed.stderr
    for lang in languages:
        lang_directory = lang + "/" if in_subdir or lang != default_language else ""
        public = work / "public" / lang_directory
        url = prefix + lang_directory
        links = Links(public / "index.html")
        for label, expected in {
            "explicit": url + "guides/?q=a%20b#part%20one", "logical": url + "guides/",
            "prefixed": url + "guides/", "home": url,
            "static": prefix + lang + "/manual.pdf", "missing": prefix + lang + "/missing/",
            "foreign": prefix + "fr/guides/", "external": "https://elsewhere.example/" + lang + "/guides/",
            "protocol": "//elsewhere.example/" + lang + "/guides/", "mail": "mailto:hello@example.org",
            "phone": "tel:+123456789", "fragment": "#local", "query": "?q=search", "relative": url + "relative.html",
        }.items():
            links.expect(label, expected)
        for label, target in [("button-guides", "guides/"), ("button-news", "news/"), ("card-guides", "guides/"),
                              ("card-apply", "guides/bundle/"), ("section-more", "guides/"), ("all-news", "news/"),
                              ("First article", "news/first/")]:
            found = {href for href, text in links.links if label in text}
            assert found == {url + target}, (label, url + target, found)
        assert (public / "guides/empty/index.html").is_file()
        assert (public / "guides/empty/deep/index.html").is_file()
        assert "empty-state" in (public / "notes/index.html").read_text(encoding="utf-8")
        assert (public / "questions/index.html").is_file()
        images = Links(public / "guides/bundle/index.html").images
        assert url + "guides/bundle/cover.svg" in images, images
    print("PASS:", default_language, "+".join(languages), prefix, "subdir=" + str(in_subdir), "— links and empty folders")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--hugo", default=os.environ.get("LEAFY_HUGO", "hugo"))
    args = parser.parse_args()
    theme = Path(__file__).resolve().parents[1]
    modes = [
        ("ja", ["ja"], "/", False),
        ("ja", ["ja"], "/review/", False),
        ("en", ["en", "ja"], "/", False),
        ("en", ["en", "ja"], "/review/", True),
        ("ja", ["ja", "en"], "/review/", False),
        ("ja", ["ja", "en"], "/review/", True),
    ]
    for mode in modes:
        with tempfile.TemporaryDirectory(prefix="leafy-links-") as directory:
            check(Path(directory), theme, args.hugo, *mode)


if __name__ == "__main__":
    main()
