"""Generate psql input for a one-time public article import into Zapto."""
import argparse
from base64 import b64encode
from html import escape
import json
from pathlib import Path
from urllib.error import URLError

from source import ORIGIN, QUICKTAKES, article, article_candidates, read_public, render
from sync import local_id


def collect():
    authors, posts, revisions = {}, [], []
    for expected_slug, key in sorted(article_candidates().items()):
        result = article(read_public(f"/api/post/{key}"))
        if result["id"] in QUICKTAKES:
            continue
        if result["slug"] != expected_slug or key not in (result["id"], result["slug"]):
            raise ValueError(f"Unexpected article identity for {expected_slug}")
        if result["title"].startswith("[Draft] ") or not result["body"]:
            raise ValueError(f"Draft or missing public body for {expected_slug}")
        person = result["author"]
        user_id = local_id("author", person["url"] or person["name"])
        username = f"imported-{user_id}"
        author = {"_id": user_id, "displayName": person["name"], "abTestKey": user_id,
                  "username": username, "slug": username, "noindex": True}
        if authors.setdefault(user_id, author) != author:
            raise ValueError("Source returned conflicting display names for one public profile")

        post_id, date, karma = (result[k] for k in ("id", "date", "karma"))
        source_url = result["url"]
        body = render(result["body"], source_url)
        body += f'<p><a href="{escape(source_url, quote=True)}">View original on OSAI Defense</a>'
        if person["url"]:
            body += f' · <a href="{escape(person["url"], quote=True)}">Source author</a>'
        body += "</p>"
        tags = result["tag_names"]
        if tags:
            links = ", ".join(
                f'<a href="{ORIGIN}/w/{escape(slug, quote=True)}">{escape(name)}</a>'
                for slug, name in tags.items()
            )
            body += f"<p>Source tags: {links}</p>"

        revision_id = local_id("Posts", post_id)
        posts.append({
            "_id": post_id, "slug": result["slug"], "title": result["title"], "userId": user_id,
            "createdAt": date, "postedAt": date, "lastCommentedAt": date,
            "frontpageDate": date if result["frontpage"] else None,
            "baseScore": karma, "maxBaseScore": karma, "score": karma,
            "canonicalSource": source_url, "contents_latest": revision_id, "status": 2,
        })
        revisions.append({
            "_id": revision_id, "documentId": post_id, "collectionName": "Posts", "fieldName": "contents",
            "createdAt": date, "editedAt": date, "version": "1.0.0", "updateType": "initial",
            "userId": user_id, "draft": False, "html": body,
            "originalContents": {"type": "ckEditorMarkup", "data": body},
            "wordCount": len(result["body"].split()),
            "changeMetrics": {"added": len(result["body"]), "removed": 0},
        })
    if not posts or len({p["_id"] for p in posts}) != len(posts):
        raise ValueError("Empty inventory or duplicate article IDs")
    return {"authors": list(authors.values()), "posts": posts, "revisions": revisions}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path, help="new file for the reviewed, replayable psql input")
    args = parser.parse_args()
    payload = b64encode(json.dumps(collect()).encode()).decode("ascii")
    sql = Path(__file__).with_suffix(".sql").read_text()
    with args.output.open("x") as output:
        output.write(f"\\set payload '{payload}'\n")
        output.write(sql)


if __name__ == "__main__":
    try:
        main()
    except (ValueError, URLError) as exc:
        raise SystemExit(f"Zapto article export stopped: {exc}")
