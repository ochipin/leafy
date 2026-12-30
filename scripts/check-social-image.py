#!/usr/bin/env python3
"""Build isolated sites and check the picture of a shared page (og:image).

The picture is chosen in this order, the same as in the Notey theme:

  1. params.image of the page (a file of its own folder, a site path, a URL);
  2. a file named cover, og or thumbnail in the page's own folder;
  3. a picture with the title written on it, made only when the site has
     assets/og/base.png and a font (assets/fonts/og.ttf, or params.og.font);
  4. the picture of the site: params.socialImage, or params.og.default.

With a picture the page also asks for the large card (twitter:card) and names
the same picture there; without one it does neither. A site with editions
(Hugo roles) keeps the generated pictures of the edition for logged-in
readers in that edition's directory.

Run with Python 3 + Hugo. Uses only the standard library. The theme and its
example site are not modified.
"""

import argparse
import base64
import hashlib
import json
import os
import shutil
import struct
import subprocess
import tempfile
import zlib
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import quote, unquote, urlsplit


PNG = base64.b64decode(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l9sAAAAASUVORK5CYII="
)


class Metadata(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.images = []
        self.cards = []
        self.card_images = []
        self.feed(path.read_text(encoding="utf-8"))

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "meta" and attrs.get("property") == "og:image":
            self.images.append(attrs.get("content"))
        if tag == "meta" and attrs.get("name") == "twitter:card":
            self.cards.append(attrs.get("content"))
        if tag == "meta" and attrs.get("name") == "twitter:image":
            self.card_images.append(attrs.get("content"))


def picture(width, height, color):
    """A PNG of one color, large enough to write a title on."""
    def chunk(kind, data):
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data) & 0xFFFFFFFF)
    rows = (b"\x00" + bytes(color) * width) * height
    return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0))
            + chunk(b"IDAT", zlib.compress(rows, 9)) + chunk(b"IEND", b""))


def size(path):
    data = path.read_bytes()
    assert data[:8] == b"\x89PNG\r\n\x1a\n", (path, "not a PNG")
    return struct.unpack(">II", data[16:24])


def build(work, hugo):
    result = subprocess.run(
        [hugo, "--source", str(work), "--destination", str(work / "public"), "--panicOnWarning"],
        text=True, capture_output=True,
    )
    if result.returncode:
        raise AssertionError(result.stdout + result.stderr)


def write_page(directory, image, files):
    directory.mkdir(parents=True, exist_ok=True)
    frontmatter = {"title": directory.name}
    if image is not None:
        frontmatter["params"] = {"image": image}
    (directory / "index.md").write_text(
        json.dumps(frontmatter, ensure_ascii=False) + "\n\n## Heading\n\nText.\n",
        encoding="utf-8",
    )
    for filename in files:
        target = directory / filename
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(PNG)


def check_site(work, theme, hugo, mode):
    prefix = "/" if mode == "root" else "/review/"
    languages = ["ja"] if mode in ("root", "no-default") else ["ja", "en"]
    config = {
        "baseURL": "https://example.org" + prefix,
        "title": "Social image regression",
        "theme": theme.name,
        "themesDir": str(theme.parent),
        "defaultContentLanguage": "ja",
        "languages": {},
        "params": {"socialImage": "global.png" if mode != "no-default" else ""},
    }
    for lang in languages:
        language = {"contentDir": "content/" + lang, "locale": lang, "label": lang}
        if mode == "multihost":
            language["baseURL"] = "https://" + lang + ".example.org" + prefix
        config["languages"][lang] = language
    (work / "hugo.json").write_text(json.dumps(config), encoding="utf-8")
    (work / "static").mkdir()
    for filename in ("global.png", "fallback.png", "absolute.png"):
        (work / "static" / filename).write_bytes(PNG)

    expected = []
    for lang in languages:
        origin = "https://" + (lang + "." if mode == "multihost" else "") + "example.org"
        lang_path = "en/" if lang == "en" and mode != "multihost" else ""
        site_url = origin + prefix
        page_url = site_url + lang_path
        resource = "cover-" + lang + ".png"
        cases = [
            ("bundle", resource, [resource], page_url + "bundle/" + resource),
            ("dot-relative", "./" + resource, [resource], page_url + "dot-relative/" + resource),
            ("suffix", resource + "?v=2&size=large#crop%20one", [resource],
             page_url + "suffix/" + resource + "?v=2&size=large#crop%20one"),
            ("nested", "images/" + resource, ["images/" + resource],
             page_url + "nested/images/" + resource),
            ("glob-name", "cover[ab].png", ["cover[ab].png", "covera.png"],
             page_url + "glob-name/cover[ab].png"),
            ("encoded-name", "cover%20%E6%97%A5%E6%9C%AC%E8%AA%9E.png", ["cover 日本語.png"],
             page_url + "encoded-name/" + quote("cover 日本語.png")),
            ("missing-bundle", "fallback.png", [], site_url + "fallback.png"),
            ("root-path", "/absolute.png", ["absolute.png"], site_url + "absolute.png"),
            ("prefixed-path", prefix + "absolute.png", [], site_url + "absolute.png"),
            ("external", "https://cdn.example.net/image.png?v=1#x", [],
             "https://cdn.example.net/image.png?v=1#x"),
            ("protocol-relative", "//cdn.example.net/image.png", [],
             "//cdn.example.net/image.png"),
            ("site-default", None, ["global.png"],
             site_url + "global.png" if mode != "no-default" else None),
            ("empty-page", "", ["global.png"],
             site_url + "global.png" if mode != "no-default" else None),
            # Without params.image: a file named cover, og or thumbnail in the folder.
            ("auto-cover", None, ["cover.png", "other.png"], page_url + "auto-cover/cover.png"),
            ("auto-og", None, ["og.jpg"], page_url + "auto-og/og.jpg"),
            ("auto-thumbnail", None, ["thumbnail.webp"], page_url + "auto-thumbnail/thumbnail.webp"),
            ("auto-empty-image", "", ["cover.jpeg"], page_url + "auto-empty-image/cover.jpeg"),
            ("image-over-auto", "chosen.png", ["chosen.png", "cover.png"], page_url + "image-over-auto/chosen.png"),
            ("near-names", None, ["cover-photo.png", "mycover.png", "og.gif", "images/cover.png"],
             site_url + "global.png" if mode != "no-default" else None),
        ]
        content = work / "content" / lang
        content.mkdir(parents=True)
        (content / "_index.md").write_text("---\ntitle: Home\n---\n", encoding="utf-8")
        for name, image, files, url in cases:
            write_page(content / name, image, files)
            output = work / "public"
            if mode == "multihost":
                output /= lang
            expected.append((output, lang_path + name + "/index.html", url))

    build(work, hugo)
    for output, filename, url in expected:
        metadata = Metadata(output / filename)
        actual = metadata.images
        assert actual == ([url] if url else []), (mode, filename, actual, url)
        assert metadata.card_images == actual, (mode, filename, "twitter:image", metadata.card_images)
        assert metadata.cards == (["summary_large_image"] if url else []), (mode, filename, "twitter:card", metadata.cards)
        if url and urlsplit(url).netloc in ("example.org", "ja.example.org", "en.example.org"):
            asset = unquote(urlsplit(url).path.removeprefix(prefix))
            assert (output / asset).is_file(), (mode, filename, "unpublished image", asset)
    return len(expected)


def site(work, theme, prefix, params, extra=None):
    config = {
        "baseURL": "https://example.org" + prefix,
        "title": "Site name",
        "theme": theme.name,
        "themesDir": str(theme.parent),
        "defaultContentLanguage": "ja",
        "params": params,
    }
    config.update(extra or {})
    work.mkdir(parents=True)
    (work / "hugo.json").write_text(json.dumps(config), encoding="utf-8")
    (work / "static").mkdir()
    (work / "static" / "global.png").write_bytes(PNG)
    (work / "static" / "second.png").write_bytes(PNG)
    content = work / "content"
    content.mkdir()
    (content / "_index.md").write_text("---\ntitle: Home\n---\n", encoding="utf-8")
    return content


def image_of(work, page):
    images = Metadata(work / "public" / page / "index.html").images if page else Metadata(work / "public" / "index.html").images
    assert len(images) <= 1, (page, images)
    return images[0] if images else None


def check_site_picture(temporary, theme, hugo):
    """params.og.default names the picture of the site, as params.socialImage does."""
    cases = 0
    for name, params, expected in (
        ("og-default", {"og": {"default": "second.png"}}, "second.png"),
        ("both", {"socialImage": "global.png", "og": {"default": "second.png"}}, "global.png"),
        ("empty-social", {"socialImage": "", "og": {"default": "/second.png"}}, "second.png"),
        ("neither", {"og": {"font": "fonts/og.ttf"}}, None),
    ):
        work = temporary / name
        content = site(work, theme, "/review/", params)
        write_page(content / "plain", None, [])
        write_page(content / "chosen", "mine.png", ["mine.png"])
        build(work, hugo)
        url = "https://example.org/review/" + expected if expected else None
        assert image_of(work, "plain") == url, (name, image_of(work, "plain"), url)
        assert image_of(work, "") == url, (name, "home", image_of(work, ""), url)
        assert image_of(work, "chosen") == "https://example.org/review/chosen/mine.png", (name, image_of(work, "chosen"))
        cases += 3
    return cases


def check_generated(temporary, theme, hugo):
    """A picture with the title on it, for pages that have no picture of their own."""
    font = theme / "static/vendor/katex/0.18.4/fonts/KaTeX_Main-Regular.ttf"
    assert font.is_file(), font
    base = picture(1200, 630, (245, 245, 245))
    prefix = "/review/"
    origin = "https://example.org"
    pictures = {}
    cases = 0
    for name, params, font_path, complete in (
        ("generated", {"socialImage": "global.png"}, "assets/fonts/og.ttf", True),
        ("generated-settings", {"og": {"font": "fonts/custom.ttf", "color": "#aa0000", "accent": "#0000aa", "label": "Another label", "default": "global.png"}},
         "assets/fonts/custom.ttf", True),
        ("no-font", {"socialImage": "global.png"}, None, False),
        ("no-base", {"socialImage": "global.png"}, "assets/fonts/og.ttf", False),
    ):
        work = temporary / name
        content = site(work, theme, prefix, params)
        if name != "no-base":
            (work / "assets/og").mkdir(parents=True)
            (work / "assets/og/base.png").write_bytes(base)
        if font_path:
            (work / font_path).parent.mkdir(parents=True, exist_ok=True)
            (work / font_path).write_bytes(font.read_bytes())
        write_page(content / "first", None, [])
        write_page(content / "second", None, ["other.png"])
        write_page(content / "chosen", "mine.png", ["mine.png"])
        write_page(content / "covered", None, ["cover.png"])
        (content / "folder").mkdir()
        (content / "folder" / "_index.md").write_text("---\ntitle: A folder\n---\n", encoding="utf-8")
        write_page(content / "folder" / "inside", None, [])
        build(work, hugo)
        public = work / "public"
        assert image_of(work, "chosen") == origin + prefix + "chosen/mine.png", (name, "params.image")
        assert image_of(work, "covered") == origin + prefix + "covered/cover.png", (name, "cover")
        # The 404 page has no picture of its own: it only ever gets the picture of the site.
        assert Metadata(public / "404.html").images == [origin + prefix + "global.png"], (name, "404")
        cases += 3
        seen = {}
        for page, address in (("", ""), ("first", "first/"), ("second", "second/"), ("folder", "folder/"), ("folder/inside", "folder/inside/")):
            url = image_of(work, page)
            if not complete:
                assert url == origin + prefix + "global.png", (name, page, url)
                cases += 1
                continue
            digest = hashlib.sha256((origin + prefix + address).encode()).hexdigest()[:32]
            assert url == origin + prefix + "og/" + digest + ".png", (name, page, url)
            file = public / "og" / (digest + ".png")
            assert file.is_file(), (name, page, "picture not published")
            assert size(file) == (1200, 630), (name, page, size(file))
            data = file.read_bytes()
            assert data != base, (name, page, "nothing was written on the picture")
            assert data not in seen.values(), (name, page, "same picture as another page")
            seen[page] = data
            metadata = Metadata(public / page / "index.html") if page else Metadata(public / "index.html")
            assert metadata.cards == ["summary_large_image"] and metadata.card_images == [url], (name, page, "twitter")
            cases += 1
        if complete:
            assert sorted(p.name for p in (public / "og").iterdir()) == sorted(
                hashlib.sha256((origin + prefix + a).encode()).hexdigest()[:32] + ".png"
                # Hugo's own lists of categories and tags are pages too.
                for a in ("", "first/", "second/", "folder/", "folder/inside/", "categories/", "tags/")
            ), (name, "a picture was made for a page that has its own, or for the 404 page")
            pictures[name] = seen
        else:
            assert not (public / "og").exists(), (name, "pictures made without the base or the font")
    # Color, accent and label are settings: the same page gets another picture.
    assert pictures["generated"]["first"] != pictures["generated-settings"]["first"], "og settings change nothing"
    return cases + 1


def check_editions(temporary, theme, hugo):
    """The pictures of the edition for logged-in readers stay in its directory."""
    font = theme / "static/vendor/katex/0.18.4/fonts/KaTeX_Main-Regular.ttf"
    prefix = "/review/"
    origin = "https://example.org"
    work = temporary / "editions"
    content = site(work, theme, prefix, {"socialImage": "global.png"}, {
        "roles": {"member": {"weight": 1}, "guest": {"weight": 2}},
        "defaultContentRole": "guest",
        "module": {"mounts": [{"source": "content", "target": "content", "sites": {"matrix": {"roles": ["**"]}}}]},
    })
    (work / "assets/og").mkdir(parents=True)
    (work / "assets/og/base.png").write_bytes(picture(1200, 630, (245, 245, 245)))
    (work / "assets/fonts").mkdir(parents=True)
    (work / "assets/fonts/og.ttf").write_bytes(font.read_bytes())
    write_page(content / "open", None, [])
    (content / "secret").mkdir()
    (content / "secret" / "index.md").write_text(
        "---\ntitle: Only for members\nsites:\n  matrix:\n    roles:\n      - \"! guest\"\n---\n\nText.\n", encoding="utf-8")
    build(work, hugo)
    public = work / "public"
    assert not (public / "secret").exists() and (public / "member/secret/index.html").is_file(), "editions were not built"

    def name(address):
        return hashlib.sha256((origin + prefix + address).encode()).hexdigest()[:32] + ".png"

    assert image_of(work, "open") == origin + prefix + "og/" + name("open/"), image_of(work, "open")
    assert image_of(work, "member/open") == origin + prefix + "member/og/" + name("member/open/"), image_of(work, "member/open")
    assert image_of(work, "member/secret") == origin + prefix + "member/og/" + name("member/secret/"), image_of(work, "member/secret")
    lists = ("categories/", "tags/")
    assert sorted(p.name for p in (public / "og").iterdir()) == sorted([name(""), name("open/")] + [name(a) for a in lists]), \
        "a picture of the edition for logged-in readers was written outside its directory"
    assert sorted(p.name for p in (public / "member/og").iterdir()) == sorted(
        [name("member/"), name("member/open/"), name("member/secret/")] + [name("member/" + a) for a in lists])
    return 5


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--hugo", default=os.environ.get("LEAFY_HUGO", "hugo"), help="Hugo executable (0.173.0 or newer)")
    args = parser.parse_args()
    hugo = shutil.which(args.hugo)
    if not hugo:
        parser.error("Hugo executable not found: " + args.hugo)
    theme = Path(__file__).resolve().parents[1]
    total = 0
    with tempfile.TemporaryDirectory(prefix="leafy-social-image-") as temporary:
        for mode in ("root", "subpath", "multihost", "no-default"):
            work = Path(temporary) / mode
            work.mkdir()
            total += check_site(work, theme, hugo, mode)
        print(f"PASS: {total} social-image cases across four site configurations")
        print(f"PASS: {check_site_picture(Path(temporary), theme, hugo)} cases of the site's picture (socialImage, og.default)")
        print(f"PASS: {check_generated(Path(temporary), theme, hugo)} cases of pictures with the title written on them")
        print(f"PASS: {check_editions(Path(temporary), theme, hugo)} cases of editions: generated pictures stay in their directory")


if __name__ == "__main__":
    main()
