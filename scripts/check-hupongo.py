#!/usr/bin/env python3
"""Check what the HuPongo editor reads from the theme.

HuPongo shows the shortcodes and the layouts of a theme to the person writing
a page. It reads them from files, by fixed rules:

  - layouts/_shortcodes/<name>.html starts with a Hugo comment: lines of
    description, then one line for every argument,
    "@param {type} name description" or
    "@param {type} [name=default] description";
  - hupongo/shortcodes/<name>.yaml holds "schema_version: 1", "usage" (the
    example shown in the editor) and "snippet" (the text inserted);
  - hupongo/shortcodes/<name>.preview.png is a picture of "usage", 1080 px
    wide (scripts/build-hupongo-previews.cjs draws it);
  - a layout that can be chosen for a page or a folder is a file in layouts/
    whose name is not one of Hugo's own (page, section, home ...); a kind in
    the name (news.section.html) limits it to that kind. Its label and
    description are in hupongo/layouts/<name>.yaml;
  - hupongo/i18n/<language>.yaml holds the same texts in another language of
    HuPongo's screens (en.yaml: English): "schema_version: 1", "layouts"
    (<name>: label, description) and "shortcodes" (<name>: description, params
    with one text for every argument, usage, snippet). HuPongo shows an item
    of this file in place of the text above when its screens are in that
    language, and the text above for every item the file leaves out. So a
    missing item breaks nothing, but leaves Japanese on an English screen;
  - theme.toml gives the name of the theme's folder ("name", in lower case)
    and the version shown beside it ("version");
  - exampleSite/content holds the sample pages offered to a new site. Of the
    versions of a page (x.ja.md, x.en.md) only the one in the language of the
    site is taken, so every page needs every language;
  - a site made by HuPongo starts from the configuration of the Notey theme,
    which names /favicon.png (a file Notey brings along) as its logo, its icon,
    the picture of its home page and the picture of a shared page. The theme
    brings a file of that name along too (static/favicon.png), so that these
    are not broken images after a change of theme.

This check reads the files the same way and fails when a shortcode or a layout
has no description, when a description is left over for something that is
gone, and when an example uses a shortcode or an argument that does not exist.
Of the English texts it wants one for every description, argument, example,
snippet, label, and nothing more: no text for something the theme does not
have, no key HuPongo does not read, no Japanese left in the file, and examples
that call the same shortcodes in the same order as the Japanese ones.

Requires Python 3. Uses only local files and the standard library.
"""

import json
from pathlib import Path
import re
import struct
import sys


THEME = Path(__file__).resolve().parent.parent
COMMENT = re.compile(r"^\s*\{\{-?\s*/\*(.*?)\*/\s*-?\}\}", re.S)
PARAM = re.compile(r"^@param\s+\{([^}]*)\}\s+(\[[^\]]+\]|\S+)\s*(.*)$")
CALL = re.compile(r"\{\{[<%]\s*(/)?\s*([A-Za-z0-9_-]+)(.*?)\s*/?[>%]\}\}", re.S)
NAMED = re.compile(r"""([A-Za-z_][A-Za-z0-9_-]*)\s*=\s*(?:"[^"]*"|`[^`]*`|[^\s"`]+)""")
# Hiragana, katakana, kanji and full-width signs: a text that was not translated.
JAPANESE = re.compile("[\u3000-\u30ff\u4e00-\u9fff\uff00-\uffef]")
ENTRY = re.compile(r"^([A-Za-z0-9_-]+):(?:\s+(.*))?$")
# Names Hugo uses for its own templates: never offered as a layout.
OWN = {"baseof", "list", "home", "index", "section", "taxonomy", "term", "404", "rss", "sitemap", "robots", "page", "all"}
KINDS = {"home", "page", "section", "taxonomy", "term"}

problems = []


def problem(text):
    problems.append(text)


def block(text, key):
    """The value of a top-level key of a small YAML file: one line, or a block ("key: |")."""
    lines = text.split("\n")
    for i, line in enumerate(lines):
        found = re.match(r"^%s:\s*(.*)$" % re.escape(key), line)
        if not found:
            continue
        value = found.group(1).strip()
        if value not in ("|", "|-", ">", ">-"):
            return value.strip("\"'")
        body = []
        for following in lines[i + 1:]:
            if following.strip() and not following.startswith(" "):
                break
            body.append(following[2:] if following.startswith("  ") else following)
        return "\n".join(body).strip("\n")
    return None


def document(path):
    """(description, {argument: optional}) of a shortcode, read as HuPongo reads it."""
    found = COMMENT.match(path.read_text(encoding="utf-8"))
    if not found:
        return None, {}
    description, arguments = [], {}
    for line in found.group(1).split("\n"):
        line = line.strip()
        param = PARAM.match(line)
        if param:
            name = param.group(2)
            optional = name.startswith("[")
            name = name.strip("[]").split("=", 1)[0]
            if name in arguments:
                problem("%s: @param %s is written twice" % (path.name, name))
            if not param.group(1).strip():
                problem("%s: @param %s has no type" % (path.name, name))
            if not param.group(3).strip():
                problem("%s: @param %s has no description" % (path.name, name))
            arguments[name] = optional
        elif line.startswith("@param"):
            problem("%s: this line is not read as an argument: %s" % (path.name, line))
        elif line and not arguments:
            description.append(line)
    return " ".join(description), arguments


def png_width(path):
    data = path.read_bytes()[:24]
    if data[:8] != b"\x89PNG\r\n\x1a\n":
        return None
    return struct.unpack(">I", data[16:20])[0]


def check_example(where, value, name, documents):
    """An example or a snippet of the shortcode `name`: it calls shortcodes and arguments that exist."""
    used = []
    for closing, called, rest in CALL.findall(value):
        used.append(closing + called)
        if called not in documents:
            problem("%s uses the shortcode %s, which the theme does not have" % (where, called))
            continue
        if closing:
            continue
        for argument in NAMED.findall(rest):
            if argument not in documents[called]:
                problem("%s gives %s the argument %s, which its comment does not describe" % (where, called, argument))
    if name not in used:
        problem("%s does not use the shortcode itself" % where)
    return used


def check_shortcodes():
    templates = {path.stem: path for path in sorted((THEME / "layouts/_shortcodes").glob("*.html"))}
    meta = THEME / "hupongo/shortcodes"
    documents = {}
    for name, path in templates.items():
        description, arguments = document(path)
        documents[name] = arguments
        if description is None:
            problem("%s.html does not start with a comment" % name)
        elif not description:
            problem("%s.html: the comment has no description" % name)
    for name in templates:
        file = meta / (name + ".yaml")
        if not file.is_file():
            problem("hupongo/shortcodes/%s.yaml is missing" % name)
            continue
        text = file.read_text(encoding="utf-8")
        if block(text, "schema_version") != "1":
            problem("%s.yaml: schema_version is not 1" % name)
        for key in ("usage", "snippet"):
            value = block(text, key)
            if not value:
                problem("%s.yaml: %s is empty" % (name, key))
                continue
            check_example("%s.yaml: %s" % (name, key), value, name, documents)
        picture = meta / (name + ".preview.png")
        if not picture.is_file():
            problem("hupongo/shortcodes/%s.preview.png is missing" % name)
        elif png_width(picture) != 1080:
            problem("%s.preview.png is %s px wide, not 1080" % (name, png_width(picture)))
    for file in sorted(meta.iterdir()):
        name = file.name.split(".")[0]
        if name not in templates:
            problem("hupongo/shortcodes/%s describes a shortcode the theme does not have" % file.name)
    return documents


def check_layouts():
    offered = {}
    for folder in ("layouts", "layouts/_default"):
        for path in sorted((THEME / folder).glob("*.html")):
            parts = path.name[:-len(".html")].split(".")
            if parts[0] in OWN or parts[0].startswith("_"):
                continue
            offered.setdefault(parts[0], set()).update(kind for kind in parts[1:] if kind in KINDS)
    meta = THEME / "hupongo/layouts"
    for name in offered:
        file = meta / (name + ".yaml")
        if not file.is_file():
            problem("hupongo/layouts/%s.yaml is missing" % name)
            continue
        text = file.read_text(encoding="utf-8")
        if block(text, "schema_version") != "1":
            problem("layouts/%s.yaml: schema_version is not 1" % name)
        for key in ("label", "description"):
            if not block(text, key):
                problem("layouts/%s.yaml: %s is empty" % (name, key))
    for file in sorted(meta.glob("*.yaml")):
        if file.stem not in offered:
            problem("hupongo/layouts/%s describes a layout the theme does not have" % file.name)
    return offered


def tree(text, name):
    """The nested keys of a translation file: a value is a line (quoted or not), a block ("key: |") or more keys."""
    lines = text.split("\n")
    root = {}
    open_keys = [(-1, root)]
    at = 0
    while at < len(lines):
        line = lines[at]
        at += 1
        if not line.strip() or line.lstrip().startswith("#"):
            continue
        indent = len(line) - len(line.lstrip(" "))
        found = ENTRY.match(line.strip())
        if not found or "\t" in line[:indent + 1]:
            problem("%s, line %d: not read as a key and its value: %s" % (name, at, line.strip()))
            continue
        while open_keys[-1][0] >= indent:
            open_keys.pop()
        parent = open_keys[-1][1]
        key, value = found.group(1), (found.group(2) or "").strip()
        if key in parent:
            problem("%s, line %d: %s is written twice" % (name, at, key))
        if not value:
            parent[key] = {}
            open_keys.append((indent, parent[key]))
        elif value in ("|", "|-"):
            body = []
            while at < len(lines) and (not lines[at].strip() or len(lines[at]) - len(lines[at].lstrip(" ")) > indent):
                body.append(lines[at][indent + 2:])
                at += 1
            parent[key] = "\n".join(body).strip("\n")
        elif value.startswith('"'):
            try:
                parent[key] = json.loads(value)
            except ValueError:
                problem('%s, line %d: the text of %s is not closed with a ", or has a \\ that is not read' % (name, at, key))
                parent[key] = ""
        else:
            parent[key] = value
    return root


def check_translations(documents, layouts):
    """hupongo/i18n/<language>.yaml: a text for everything HuPongo shows, and nothing it does not read."""
    folder = THEME / "hupongo/i18n"
    if not (folder / "en.yaml").is_file():
        problem("hupongo/i18n/en.yaml is missing")
    texts = {}
    for file in sorted(folder.glob("*.yaml")):
        name = "hupongo/i18n/" + file.name
        raw = file.read_text(encoding="utf-8")
        found = tree(raw, name)
        count = 0

        def text(entry, key, about):
            value = entry.get(key, "") if isinstance(entry, dict) else ""
            if not isinstance(value, str) or not value.strip():
                problem("%s: %s has no text" % (name, about))
                return ""
            return value

        def only(entry, keys, about, extra="has the key %s, which HuPongo does not read"):
            if not isinstance(entry, dict):
                problem("%s: %s is not a list of keys" % (name, about))
                return {}
            for key in sorted(set(entry) - set(keys)):
                problem("%s: %s %s" % (name, about, extra % key))
            return entry

        only(found, ("schema_version", "layouts", "shortcodes"), "the file")
        if found.get("schema_version") != "1":
            problem("%s: schema_version is not 1" % name)
        if file.stem != "ja":
            for number, line in enumerate(raw.split("\n"), 1):
                if JAPANESE.search(line):
                    problem("%s, line %d: Japanese is left: %s" % (name, number, line.strip()))

        shortcodes = only(found.get("shortcodes", {}), documents, "shortcodes", "has texts for %s, which the theme does not have")
        for called, arguments in documents.items():
            if called not in shortcodes:
                problem("%s: the shortcode %s has no texts" % (name, called))
                continue
            entry = only(shortcodes[called], ("description", "params", "usage", "snippet"), "the shortcode " + called)
            text(entry, "description", "the description of " + called)
            params = entry.get("params", {})
            if not isinstance(params, dict):
                problem("%s: params of %s is not a list of arguments" % (name, called))
                params = {}
            for argument in arguments:
                text(params, argument, "the argument %s of %s" % (argument, called))
            for argument in sorted(set(params) - set(arguments)):
                problem("%s: %s has a text for the argument %s, which its comment does not describe" % (name, called, argument))
            count += 1 + len(arguments)
            # The examples: the same shortcodes in the same order as in the file they stand for.
            source = THEME / "hupongo/shortcodes" / (called + ".yaml")
            base = source.read_text(encoding="utf-8") if source.is_file() else ""
            for key in ("usage", "snippet"):
                original = block(base, key)
                if not original:
                    if entry.get(key):
                        problem("%s: %s of %s has a text, but %s.yaml has none" % (name, key, called, called))
                    continue
                value = text(entry, key, "%s of %s" % (key, called))
                if not value:
                    continue
                used = check_example("%s: %s of %s" % (name, key, called), value, called, documents)
                wanted = [closing + other for closing, other, rest in CALL.findall(original)]
                if used != wanted:
                    problem("%s: %s of %s calls %s; %s.yaml calls %s" % (name, key, called, " ".join(used), called, " ".join(wanted)))
                count += 1

        named = only(found.get("layouts", {}), layouts, "layouts", "has texts for %s, which the theme does not have")
        for layout in layouts:
            if layout not in named:
                problem("%s: the layout %s has no texts" % (name, layout))
                continue
            entry = only(named[layout], ("label", "description"), "the layout " + layout)
            for key in ("label", "description"):
                text(entry, key, "%s of the layout %s" % (key, layout))
                count += 1
        texts[file.stem] = count
    return texts


def check_theme():
    text = (THEME / "theme.toml").read_text(encoding="utf-8")
    name = re.search(r'(?m)^\s*"?name"?\s*[:=]\s*"?([^"\n]+?)"?\s*$', text)
    folder = ""
    if name:
        kept = "abcdefghijklmnopqrstuvwxyz0123456789._- "
        folder = "".join("-" if c == " " else c for c in name.group(1).strip().lower() if c in kept).strip("-._")
    if not re.match(r"^[a-z0-9][a-z0-9._-]*$", folder):
        problem("theme.toml: name does not give a folder name")
    version = re.search(r'''(?m)^\s*"?version"?\s*[:=]\s*['"]?([^'"\s,]+)''', text)
    if not version:
        problem("theme.toml: version is missing")
    return folder, version.group(1) if version else ""


def check_samples():
    content = THEME / "exampleSite/content"
    pages = {}
    for path in sorted(content.rglob("*.md")):
        name = path.relative_to(content).as_posix()
        match = re.match(r"^(.*)\.([a-z]{2,3}(?:-[a-z0-9]+)?)\.md$", name)
        if not match:
            problem("exampleSite/content/%s has no language in its name" % name)
            continue
        pages.setdefault(match.group(1), set()).add(match.group(2))
    languages = set().union(*pages.values()) if pages else set()
    for page, found in sorted(pages.items()):
        for language in sorted(languages - found):
            problem("exampleSite/content/%s.%s.md is missing" % (page, language))
    if not pages:
        problem("exampleSite/content has no pages")
    return len(pages), sorted(languages)


def check_icon():
    path = THEME / "static/favicon.png"
    if not path.is_file():
        problem("static/favicon.png is missing")
        return 0
    data = path.read_bytes()
    if data[:8] != b"\x89PNG\r\n\x1a\n":
        problem("static/favicon.png is not a PNG")
        return 0
    width, height = struct.unpack(">II", data[16:24])
    if width != height or width < 256:
        problem("static/favicon.png is %dx%d: it must be square and at least 256 px" % (width, height))
    return width


def main():
    documents = check_shortcodes()
    shortcodes, arguments = len(documents), sum(len(found) for found in documents.values())
    layouts = check_layouts()
    translations = check_translations(documents, layouts)
    folder, version = check_theme()
    samples, languages = check_samples()
    icon = check_icon()
    if problems:
        print("\n".join(problems))
        sys.exit(1)
    print("PASS shortcodes: %d with a description, an example, a snippet and a picture; %d arguments" % (shortcodes, arguments))
    print("PASS layouts: %s" % ", ".join("%s (%s)" % (name, "/".join(sorted(kinds)) or "page and folder") for name, kinds in sorted(layouts.items())))
    print("PASS translations: %s" % ", ".join("%s (%d texts)" % item for item in sorted(translations.items())))
    print("PASS theme: folder %s, version %s" % (folder, version))
    print("PASS samples: %d pages, each in %s" % (samples, ", ".join(languages)))
    print("PASS icon: static/favicon.png, %d px square" % icon)
    print("hupongo: ok")


if __name__ == "__main__":
    main()
