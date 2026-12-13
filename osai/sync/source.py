"""Read the source's advertised RSS and anonymous Markdown APIs."""
from datetime import datetime
from html import escape
import re
import time
from urllib.parse import urljoin, urlsplit
from urllib.request import build_opener, HTTPRedirectHandler, Request
from xml.etree import ElementTree

from markdown_it import MarkdownIt

ORIGIN = "https://forum.osaidefense.org"
ID = r"[A-Za-z0-9]{17,27}"
SLUG = r"[A-Za-z0-9][A-Za-z0-9_-]*"
POST_PATH = rf"/posts/({ID})/({SLUG})"
DATE = r"(\d{4}-\d\d-\d\d \d\d:\d\d:\d\dZ)"
# IDs and wiki-only flag observed on the source's public home and wiki index.
QUICKTAKES = {"p7ALTApghAeL7Lysv": "superpager-s-shortform"}
WIKI = {
    "building-with-open-models": ("JGcpe6YPj9LtdKFjG", False),
    "community": ("c5dde5MWfXNBvsXRB", False),
    "competition-and-markets": ("qsQxyyRtahPJnfkf4", False),
    "compute-threshold": ("TR4w5scrvPCrQkKk2", True),
    "federal-preemption": ("jgQbvWYr9TtkFqhCZ", True),
    "fine-tuning": ("JTvEYFuEsZLbXEtJw", True),
    "frontier-act": ("yxdKemnjatahLW9LL", False),
    "frontier-model": ("excyr8R2vHzJLHuoD", True),
    "illinois-sb-315": ("fjuGdbtuRpQ5uXLLg", False),
    "inference": ("84xyy7WnbosbKXEfW", True),
    "legislation-and-policy": ("hMYXPiEwvmzTvhsdt", False),
    "model-weights": ("nqWhFqs62EJ589Nqf", True),
    "open-models": ("DAfanJnFHqf35yuZF", False),
    "open-source-ai": ("pCDFfkaA7NyqGMDJk", False),
    "open-weights": ("AgrtqfnQoQvTrJ6N3", False),
    "regulatory-capture": ("DyQezWnpHmSH6be97", True),
    "safety-and-security": ("RRx2A9rsgjFGxqPAP", False),
    "third-party-audit": ("pDfpsL5dzFSkvvMaZ", False),
    "what-s-a-wikitag": ("m5TrNbobxyuKLBZy9", True),
}
NAVIGATION = "\n### Navigation\n"
NO_COMMENT = "_[No comment body available]_"


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def read_public(path):
    if not re.fullmatch(r"/(?:feed\.xml|api/[a-zA-Z0-9_/=?&-]+)", path):
        raise ValueError("Unexpected source request path")
    # Serialized requests with a delay, including after an error.
    try:
        req = Request(ORIGIN + path, headers={"User-Agent": "OSAI-public-forum-sync/1"})
        with build_opener(NoRedirect()).open(req, timeout=20) as response:
            limit = 8 * 1024 * 1024
            data = response.read(limit + 1)
            if len(data) > limit:
                raise ValueError("Public response exceeds size limit")
            return data.decode("utf-8")
    finally:
        time.sleep(1)


def field(pattern, body):
    match = re.search(pattern, body, re.MULTILINE)
    if not match:
        raise ValueError("Unexpected Markdown metadata format")
    return match.groups()


def source_date(value):
    return datetime.fromisoformat(value.replace("Z", "+00:00")).isoformat()


def author(text):
    text = text.strip()
    match = re.fullmatch(r"\[(.*)\]\((/users/[^ )?#]+)\)", text)
    if match:
        name, path = match.groups()
        return {"name": name, "url": ORIGIN + path}
    return {"name": text, "url": None}


def article(text):
    header, separator, body = text.strip().partition("\n\n")
    if not separator or not header.startswith("# "):
        raise ValueError("Unexpected article header")
    metadata, _, body = body.partition("\n\n")
    (post_id, slug) = field(rf"^\* +Post URL \(HTML\): \[[^\n]*\]\({POST_PATH}\)$", metadata)
    (name,) = field(r"^\* +By (.+)$", metadata)
    (date,) = field(rf"^\* +{DATE}$", metadata)
    (karma,) = field(r"^\* +(-?\d+) points?$", metadata)
    body = body.rsplit(NAVIGATION, 1)[0].strip()
    body = re.split(r"(?:^|\n)Top Comments Index\n-+\n", body, maxsplit=1)[0].strip()
    if body.startswith("### Navigation\n"):
        body = ""
    tags = dict((slug, name) for name, slug in re.findall(
        rf"^\* +Tag: \[([^\n]*)\]\(/w/({SLUG})\)$", metadata, re.M
    ))
    return {
        "id": post_id, "slug": slug, "title": header[2:], "author": author(name),
        "date": source_date(date), "url": f"{ORIGIN}/posts/{post_id}/{slug}",
        "body": body, "karma": int(karma),
        "tags": list(tags), "tag_names": tags,
        "frontpage": bool(re.search(r"^\* +(?:Frontpage|Curated)$", metadata, re.M)),
    }


def comments(text, post):
    text = text.rsplit(NAVIGATION, 1)[0]
    shown, available = field(r"^Showing (\d+) of (\d+) comments", text)
    parts = re.split(r"^### Comment by (.+)$", text, flags=re.MULTILINE)
    if len(parts[1::2]) != int(shown):
        raise ValueError("Comment count does not match the Markdown response")
    items, missing = [], []
    for name, section in zip(parts[1::2], parts[2::2], strict=True):
        metadata, _, content = section.strip("\n").partition("\n\n")
        (date,) = field(rf"^\* +{DATE}$", metadata)
        (karma,) = field(r"^\* +Karma: (-?\d+)$", metadata)
        (post_id, _, comment_id) = field(
            rf"^\* +HTML permalink: \[[^\n]*\]\({POST_PATH}/comment/({ID})\)$", metadata
        )
        if post_id != post["id"]:
            raise ValueError("Comment returned for a different article")
        parent = re.search(
            rf"^\* +Parent comment \(Markdown\): \[[^\n]*\]\(/api/post/{SLUG}/comments/({ID})\)$",
            metadata, re.M,
        )
        # The Markdown renderer indents every body line. Ignore unindented reactions.
        lines = [line for line in content.splitlines() if not line or line.startswith("\t")]
        indent = min((len(line) - len(line.lstrip("\t")) for line in lines if line), default=0)
        body = "\n".join(line[indent:] for line in lines).strip()
        if not body or body == NO_COMMENT:
            missing.append(comment_id)
            continue
        items.append({
            "id": comment_id, "date": source_date(date), "author": author(name),
            "parent": parent[1] if parent else None, "post": post_id,
            "url": f'{post["url"]}/comment/{comment_id}', "body": body, "karma": int(karma),
            "shortform": post["shortform"],
        })
    return items, missing, int(shown) < int(available)


def tag(text, slug, tag_id, wiki_only):
    (title,) = field(r"^# Tag: (.+)$", text)
    field(rf"^Canonical page: \[[^\n]*\]\(/w/({re.escape(slug)})\)$", text)
    _, marker, body = text.partition("\nWiki Content\n")
    if not marker:
        raise ValueError("Unexpected wiki body format")
    body = re.sub(r"^-+\n", "", body).rsplit(NAVIGATION, 1)[0].strip()
    if not wiki_only:
        body, marker, _ = body.partition(f"\nPosts Tagged {title}\n")
        if not marker:
            raise ValueError("Missing discussion-tag post listing")
        body = body.strip()
    return {"id": tag_id, "title": title, "slug": slug, "body": body,
            "url": f"{ORIGIN}/w/{slug}", "wiki_only": wiki_only}


def article_candidates(read=read_public):
    rss = ElementTree.fromstring(read("/feed.xml"))
    if rss.tag != "rss" or rss.find("channel") is None:
        raise ValueError("Unexpected RSS format")
    candidates = {}
    for item in rss.findall("./channel/item"):
        url = urlsplit(item.findtext("link", ""))
        path = re.fullmatch(POST_PATH, url.path)
        if path and url.scheme == "https" and url.netloc == urlsplit(ORIGIN).netloc:
            candidates[path[2]] = path[1]

    for kind in ("latest", "recent"):
        listing = read(f"/api/{kind}?limit=100")
        if not listing.startswith(f"# {kind.capitalize()} Posts"):
            raise ValueError("Unexpected post listing format")
        for slug in re.findall(rf"^### \[.*\]\(/api/post/({SLUG})\)$", listing, re.M):
            candidates.setdefault(slug, slug)
    if not candidates:
        raise ValueError("No articles found in the public RSS and Markdown listings")
    return candidates


def inventory(read=read_public):
    candidates = article_candidates(read)
    for post_id, slug in QUICKTAKES.items():
        candidates.setdefault(slug, post_id)

    posts, replies, missing, partial = {}, [], [], []
    for _, key in sorted(candidates.items()):
        post = article(read(f"/api/post/{key}"))
        post["shortform"] = post["id"] in QUICKTAKES
        if key in QUICKTAKES and post["id"] != key:
            raise ValueError("Quicktake ID mismatch")
        if post["id"] in posts:
            continue
        posts[post["id"]] = post
        rows, hidden, limited = comments(read(f"/api/post/{post['id']}/comments?sort=old&limit=100"), post)
        replies.extend(rows)
        missing.extend(hidden)
        if limited:
            partial.append(post["id"])

    tags = [tag(read(f"/api/tag/{slug}"), slug, *meta) for slug, meta in sorted(WIKI.items())]
    unknown = sorted({slug for post in posts.values() for slug in post["tags"]} - WIKI.keys())
    if not any(not post["shortform"] for post in posts.values()):
        raise ValueError("No public articles in inventory")
    if not tags or any(not item["body"] for item in tags):
        raise ValueError("Missing or empty configured wiki pages")
    return list(posts.values()), replies, tags, missing, partial, unknown


def render(markdown, source_url):
    md = MarkdownIt("commonmark", {"html": False})

    def absolute_link(tokens, index, options, env):
        token = tokens[index]
        href = urljoin(source_url, token.attrGet("href"))
        token.attrSet("href", href if urlsplit(href).scheme in {"http", "https"} else "#")
        return md.renderer.renderToken(tokens, index, options, env)

    def safe_image(tokens, index, options, env):
        token = tokens[index]
        href = urljoin(source_url, token.attrGet("src"))
        label = token.content or "Image"
        url = urlsplit(href)
        if url.scheme == "https" and url.netloc in {
            "forum.osaidefense.org", "res.cloudinary.com", "i.imgur.com",
        }:
            return f'<img src="{escape(href, quote=True)}" alt="{escape(label, quote=True)}" loading="lazy" referrerpolicy="no-referrer">'
        if url.scheme in {"http", "https"}:
            return f'<a href="{escape(href, quote=True)}">{escape(label)}</a>'
        return escape(label)

    md.renderer.rules["link_open"] = absolute_link
    md.renderer.rules["image"] = safe_image
    return md.render(markdown)
