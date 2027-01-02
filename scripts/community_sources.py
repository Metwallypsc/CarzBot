"""Managed Page research only. Never store text, links, profiles, author IDs or message IDs."""

from collections import Counter
from html.parser import HTMLParser
import re
from urllib.parse import urlsplit

from source_readers import Batch, SourceError, fetch


TOPICS = {
    "air_filter": r"\bair filters?\b|فلتر (?:ال)?هواء",
    "oil_filter": r"\boil filters?\b|فلتر (?:ال)?زيت",
    "brakes": r"\bbrake(?:s| pads?)?\b|فرامل|تيل",
    "suspension": r"\b(?:shocks?|struts?|suspension)\b|مساعدين|عفشة",
    "cooling": r"\b(?:radiators?|cooling)\b|ردياتير|رادياتير|تبريد",
    "ignition": r"\bspark plugs?\b|بوجيهات",
}


def topics(items, kind):
    out = Batch(scanned=len(items))
    counts = Counter()
    for text in items.values():
        found = [key for key, pattern in TOPICS.items() if re.search(pattern, text[:4000], re.I)]
        if not found:
            out.omitted += 1
        counts.update(found)
    for category, total in counts.items():
        if total >= 3:
            out.rows[("topic", "Facebook", category, kind)] = total
    return out


def managed_page(config, request=fetch):
    page = config.get("META_PAGE_ID") or ""
    token = config.get("META_PAGE_TOKEN") or ""
    if not token or not re.fullmatch("[1-9][0-9]{4,19}", page):
        raise SourceError("no_access")
    if config.get("META_PAGE_RESEARCH") != "approved":
        raise SourceError("no_scope")
    base = "https://graph.facebook.com/v27.0/"
    who = request(base + "me", {"fields": "id,category"}, token)
    if who.get("id") != page or not who.get("category"):
        raise SourceError("no_scope")
    # A bounded sample of recent Page posts. Never follow pagination URLs or redirects.
    posts = request(base + page + "/published_posts", {"fields": "id,message", "limit": 25}, token)[
        "data"
    ]
    if not isinstance(posts, list) or len(posts) > 25:
        raise SourceError("invalid")
    messages = {}
    comments = config.get("META_COMMENT_RESEARCH") == "approved"
    for index, post in enumerate(posts):
        key = post["id"]
        if not re.fullmatch(page + r"_[0-9]{1,30}", key):
            raise SourceError("no_scope")
        messages[key] = post.get("message") or ""
        if comments and index < 5:
            rows = request(
                base + key + "/comments",
                {"fields": "id,message", "limit": 25, "filter": "toplevel"},
                token,
            )["data"]
            if not isinstance(rows, list) or len(rows) > 25:
                raise SourceError("invalid")
            for item in rows:
                if not item.get("id"):
                    raise SourceError("incomplete")
                messages["comment:" + item["id"]] = item.get("message") or ""
    return topics(messages, "posts + top-level sample" if comments else "posts")


class BriefParser(HTMLParser):
    """DeAlgo 2.1.2 HTML. Read only article titles and the evidence source, never run scripts."""

    def __init__(self, page):
        super().__init__(convert_charrefs=True)
        self.page = page
        self.accepted = {}
        self.total = 0
        self.tag = ""
        self.article = None
        self.title = False

    def handle_starttag(self, tag, attrs):
        self.tag = tag
        if tag == "article":
            self.total += 1
            self.article = {"h2": "", "small": "", "links": set()}
        if tag == "a" and self.article is not None:
            url = urlsplit(dict(attrs).get("href") or "")
            match = re.fullmatch("/" + self.page + r"/posts/([a-zA-Z0-9]{3,120})/?", url.path)
            if (
                url.scheme == "https"
                and url.netloc in ("facebook.com", "www.facebook.com", "m.facebook.com")
                and match
            ):
                self.article["links"].add(match[1])

    def handle_data(self, data):
        if self.tag == "title" and data.strip() == "DeAlgo discovery snapshot":
            self.title = True
        if self.article is not None and self.tag in ("h2", "small"):
            self.article[self.tag] += data

    def handle_endtag(self, tag):
        self.tag = ""
        if tag != "article" or self.article is None:
            return
        record = self.article
        self.article = None
        if (
            record["small"].startswith("Sample ·")
            or len(record["links"]) != 1
            or not record["h2"].strip()
        ):
            return
        self.accepted.setdefault(next(iter(record["links"])), record["h2"])


def dealgo(config, folder):
    files = sorted(folder.glob("*.html"))
    if not files:
        raise SourceError("no_export")
    page = config.get("DEALGO_PAGE_ID") or ""
    if config.get("DEALGO_EXPORT_RESEARCH") != "approved" or not re.fullmatch("[1-9][0-9]{4,19}", page):
        raise SourceError("no_scope")
    if len(files) > 20:
        raise SourceError("invalid")
    found = {}
    for file in files:
        if (
            not file.is_file()
            or file.is_symlink()
            or file.resolve().parent != folder.resolve()
            or file.stat().st_size > 2_000_000
        ):
            raise SourceError("invalid")
        reader = BriefParser(page)
        reader.feed(file.read_text(encoding="utf-8-sig"))
        reader.close()
        if not reader.title or not reader.total or reader.article is not None:
            raise SourceError("invalid")
        found.update(reader.accepted)
    if not found:
        raise SourceError("no_scope")
    return topics(found, "DeAlgo · titles")
