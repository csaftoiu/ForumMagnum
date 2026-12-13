"""One-way import into the isolated ForumMagnum database."""
import argparse
from collections import Counter
from datetime import datetime, timezone
import hashlib
from html import escape
import json
from pathlib import Path
import sys
from urllib.error import URLError

import psycopg
from psycopg import sql
from psycopg.types.json import Jsonb

from source import inventory, render


def local_id(kind, key):
    return "osi" + hashlib.sha256(f"{kind}:{key}".encode()).hexdigest()[:24]


def persist(cursor, table, row, initial, *, compare=False):
    """Update only a row we inserted whose synced fields are still intact."""
    key = row["_id"]
    columns = list(row)
    identifier = sql.Identifier("public", table)
    fields = sql.SQL(", ").join(map(sql.Identifier, columns))
    state = sql.SQL("jsonb_build_array({})").format(fields)
    cursor.execute(
        'SELECT state FROM osai_sync.owned WHERE collection = %s AND id = %s', (table, key)
    )
    owned = cursor.fetchone()
    cursor.execute(
        sql.SQL("SELECT {} FROM {} WHERE _id = %s{}").format(
            state, identifier, sql.SQL("" if compare else " FOR NO KEY UPDATE")
        ),
        (key,),
    )
    current = cursor.fetchone()
    if current != owned:
        raise ValueError(f"{table}/{key} collides with local content or has a local edit")
    if "slug" in row:
        cursor.execute(
            sql.SQL("SELECT 1 FROM {} WHERE slug = %s AND _id <> %s LIMIT 1").format(identifier),
            (row["slug"], key),
        )
        if cursor.fetchone():
            raise ValueError(f"{table}/{key} slug is already in use")
    if owned is None:
        if compare:
            return "inserted"
        insert = row | (initial or {})
        cursor.execute(
            sql.SQL("INSERT INTO {} ({}) VALUES ({}) RETURNING {}").format(
                identifier, sql.SQL(", ").join(map(sql.Identifier, insert)),
                sql.SQL(", ").join(sql.Placeholder() for _ in insert), state,
            ), tuple(insert.values()),
        )
        cursor.execute(
            "INSERT INTO osai_sync.owned (collection, id, state) VALUES (%s, %s, %s)",
            (table, key, Jsonb(cursor.fetchone()[0])),
        )
        return "inserted"

    # Let Postgres normalize JSON, timestamps and NULLs before checking for changes.
    assignments = sql.SQL(", ").join(
        sql.SQL("{0} = incoming.{0}").format(sql.Identifier(column)) for column in columns[1:]
    )
    incoming = sql.SQL(", ").join(
        sql.SQL("incoming.{}").format(sql.Identifier(column)) for column in columns
    )
    payload = Jsonb({k: v.obj if isinstance(v, Jsonb) else v for k, v in row.items()})
    if compare:
        cursor.execute(
            sql.SQL("""SELECT jsonb_build_array({incoming}) IS DISTINCT FROM %s::jsonb
                FROM jsonb_populate_record(NULL::{table}, %s) AS incoming""").format(
                table=identifier, incoming=incoming
            ),
            (Jsonb(owned[0]), payload),
        )
        return "updated" if cursor.fetchone()[0] else "unchanged"

    cursor.execute(
        sql.SQL("""UPDATE {table} AS target SET {assignments}
            FROM jsonb_populate_record(NULL::{table}, %s) AS incoming
            WHERE target._id = %s
              AND jsonb_build_array({incoming}) IS DISTINCT FROM %s::jsonb
            RETURNING jsonb_build_array({target})""").format(
            table=identifier, assignments=assignments, incoming=incoming,
            target=sql.SQL(", ").join(
                sql.SQL("target.{}").format(sql.Identifier(column)) for column in columns
            ),
        ),
        (payload, key, Jsonb(owned[0])),
    )
    changed = cursor.fetchone()
    if changed:
        cursor.execute(
            "UPDATE osai_sync.owned SET state = %s WHERE collection = %s AND id = %s",
            (Jsonb(changed[0]), table, key),
        )
        return "updated"
    return "unchanged"


def import_rows(cursor, posts, comments, tags, *, compare=False):
    changes = Counter()
    authors = {}
    post_ids = {row["id"] for row in posts}
    tag_titles = {tag["slug"]: tag["title"] for tag in tags}

    def save(table, initial=None, **row):
        result = persist(cursor, table, row, initial, compare=compare)
        changes[result] += 1
        return result

    def save_author(person):
        key = person["url"] or person["name"]
        if key in authors:
            if person["name"] != authors[key][1]:
                raise ValueError("Source returned conflicting display names for one public profile")
            return authors[key][0]
        author_id = local_id("author", key)
        profile = f"imported-{author_id}"
        save("Users", initial={"abTestKey": author_id, "username": profile}, _id=author_id,
             slug=profile, displayName=person["name"], noindex=True)
        authors[key] = (author_id, person["name"])
        return author_id

    def revision(table, item, user_id=None, field="contents"):
        source_url = item["url"]
        body = render(item["body"], source_url)
        public_author = item.get("author", {})
        author_url = public_author.get("url")
        attribution = f' · <a href="{escape(author_url, quote=True)}">Source author</a>' if author_url else ""
        body += f'<p><a href="{escape(source_url, quote=True)}">View original on OSAI Defense</a>{attribution}</p>'
        if table == "Posts" and not item["shortform"]:
            links = [
                f'<a href="/w/{escape(slug, quote=True)}">{escape(tag_titles[slug])}</a>'
                for slug in dict.fromkeys(item["tags"]) if slug in tag_titles
            ]
            if links:
                body += f'<p>Source tags: {", ".join(links)}</p>'
        revision_id = local_id(table, item["id"])
        # The wiki endpoint does not expose a source date. Store first import
        # time once and exclude it from the fields later updated from the source.
        date = item.get("date")
        timestamp = date or datetime.now(timezone.utc).isoformat()
        dates = {"createdAt": timestamp, "editedAt": timestamp}
        word_count = len(item["body"].split())
        result = save(
            "Revisions", initial=None if date else dates, _id=revision_id,
            documentId=item["id"], collectionName=table, fieldName=field,
            **(dates if date else {}), version="1.0.0", updateType="initial",
            userId=user_id, draft=False, originalContents=Jsonb({"type": "ckEditorMarkup", "data": body}),
            html=body, wordCount=word_count, changeMetrics=Jsonb({"added": len(item["body"]), "removed": 0}),
        )
        if date is None:
            if compare and result == "inserted":
                date = timestamp
            else:
                cursor.execute('SELECT "editedAt" FROM public."Revisions" WHERE _id = %s', (revision_id,))
                date = cursor.fetchone()[0].astimezone(timezone.utc).isoformat()
        return revision_id, Jsonb({
            "html": body, "editedAt": date, "userId": user_id, "version": "1.0.0",
            "wordCount": word_count,
        })

    for item in tags:
        latest, description = revision("Tags", item, field="description")
        save("Tags", _id=item["id"], slug=item["slug"], name=item["title"],
             wikiOnly=item["wiki_only"], needsReview=False, description_latest=latest,
             description=description)
    for post in posts:
        user_id = save_author(post["author"])
        latest, _ = revision("Posts", post, user_id)
        save(
            "Posts", initial={"lastCommentedAt": post["date"], "baseScore": post["karma"],
                              "maxBaseScore": post["karma"], "score": post["karma"]},
            _id=post["id"], slug=post["slug"], title=post["title"], userId=user_id,
            postedAt=post["date"], createdAt=post["date"], status=2, isFuture=False,
            canonicalSource=post["url"], contents_latest=latest, shortform=post["shortform"],
            frontpageDate=post["date"] if post["frontpage"] else None,
        )

    comment_by_id = {row["id"]: row for row in comments}
    if len(comment_by_id) != len(comments):
        raise ValueError("Duplicate comment ID in inventory")
    for item in comments:
        post_id = item["post"]
        if post_id not in post_ids:
            raise ValueError("Comment post is missing from inventory")
        ancestors = []
        parent = item["parent"]
        while parent:
            if parent == item["id"] or parent in ancestors:
                raise ValueError("Cycle in comment parents")
            ancestor = comment_by_id.get(parent)
            if ancestor is None or ancestor["post"] != post_id:
                raise ValueError(f'Comment {item["id"]} has a parent outside the public snapshot')
            ancestors.append(parent)
            parent = ancestor["parent"]
        item["ancestors"] = ancestors
    for item in sorted(comments, key=lambda row: len(row["ancestors"])):
        user_id = save_author(item["author"])
        latest, contents = revision("Comments", item, user_id)
        ancestors = item["ancestors"]
        result = save(
            "Comments", initial={"baseScore": item["karma"], "score": item["karma"]},
            _id=item["id"], postId=item["post"], parentCommentId=item["parent"],
            topLevelCommentId=ancestors[-1] if ancestors else None, userId=user_id,
            postedAt=item["date"], createdAt=item["date"], contents_latest=latest,
            shortform=item["shortform"], contents=contents,
        )
        if result == "inserted" and not compare:
            # Use deltas so public imports preserve locally posted comments and counts.
            cursor.execute("""
                UPDATE public."Posts" SET "commentCount" = "commentCount" + 1,
                    "topLevelCommentCount" = "topLevelCommentCount" + %s,
                    "lastCommentedAt" = greatest("lastCommentedAt", %s)
                WHERE _id = %s
                """, (int(not ancestors), item["date"], item["post"]))
            cursor.execute("""
                UPDATE public."Comments" SET "lastSubthreadActivity" = greatest("lastSubthreadActivity", %s)
                WHERE _id = %s
                """, (item["date"], item["id"]))
            for index, ancestor in enumerate(ancestors):
                cursor.execute("""
                    UPDATE public."Comments" SET "descendentCount" = "descendentCount" + 1,
                        "directChildrenCount" = "directChildrenCount" + %s,
                        "lastSubthreadActivity" = greatest("lastSubthreadActivity", %s)
                    WHERE _id = %s
                    """, (int(index == 0), item["date"], ancestor))
    return dict(changes)


def require_import_target(cursor):
    cursor.execute("SELECT current_database(), current_user")
    if cursor.fetchone() != ("osai_cloudflare", "osai_cf_import"):
        raise ValueError("Expected osai_cf_import on the isolated osai_cloudflare database")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--apply", action="store_true", help="write to osai_cloudflare via libpq PG* settings")
    mode.add_argument("--compare", action="store_true", help="compare proposed rows with osai_cloudflare in a read-only transaction")
    parser.add_argument("--manifest", type=Path, help="write a public ID and count manifest")
    args = parser.parse_args()
    posts, comments, tags, missing, partial, unknown = inventory()
    manifest = {
        "counts": {"articles": sum(not p["shortform"] for p in posts), "quicktake_threads": sum(p["shortform"] for p in posts),
                   "comments": len(comments), "wiki": len(tags), "unavailable_comment_bodies": len(missing)},
        "posts": [{k: p[k] for k in ("id", "url", "shortform", "date", "title")} for p in posts],
        "comments": [{k: c[k] for k in ("id", "url", "post", "parent")} for c in comments],
        "wiki": [{k: t[k] for k in ("id", "url", "title")} | {"date": None} for t in tags],
        "discovery": {
            "articles": "public RSS and latest/recent listings (100 each)",
            "quicktake_threads": "configured public thread IDs only",
            "wiki": "configured public tag IDs and slugs only",
        },
        "limited_comment_lists": partial, "unknown_tag_slugs": unknown,
        "unavailable_comment_ids": missing,
        "unimported_tag_relations": {p["id"]: p["tags"] for p in posts if p["tags"]},
    }
    if args.apply and (partial or unknown):
        raise ValueError("Truncated comments or unknown tag slugs; inspect the source manifest before applying")
    if args.apply or args.compare:
        with psycopg.connect(connect_timeout=10) as conn, conn.cursor() as cursor:
            if args.compare:
                cursor.execute("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY")
            else:
                cursor.execute("SET TRANSACTION ISOLATION LEVEL SERIALIZABLE")
            require_import_target(cursor)
            if args.apply:
                cursor.execute("SELECT pg_try_advisory_xact_lock(684712591029)")
                if not cursor.fetchone()[0]:
                    raise ValueError("Another public forum import is running")
            counts_key = "planned_rows" if args.compare else "rows"
            manifest[counts_key] = import_rows(cursor, posts, comments, tags, compare=args.compare)
            present = {
                "Posts": {p["id"] for p in posts},
                "Comments": {c["id"] for c in comments},
                "Tags": {t["id"] for t in tags},
            }
            cursor.execute("""
                SELECT collection, id FROM osai_sync.owned
                WHERE collection IN ('Posts', 'Comments', 'Tags') ORDER BY collection, id
                """)
            manifest["prior_ids_absent_from_snapshot"] = [
                {"collection": collection, "id": key}
                for collection, key in cursor.fetchall() if key not in present[collection]
            ]
    report = json.dumps(manifest, indent=2) + "\n"
    if args.manifest:
        args.manifest.write_text(report)
    sys.stdout.write(report)


if __name__ == "__main__":
    try:
        main()
    except (ValueError, URLError) as exc:
        sys.exit(f"Sync stopped: {exc}")
    except psycopg.Error as exc:
        where = ".".join(filter(None, (exc.diag.table_name, exc.diag.column_name)))
        sys.exit(f"Database sync failed (SQLSTATE {exc.sqlstate or 'unavailable'}, {where or 'no table'}).")
