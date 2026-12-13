import os
import unittest
from unittest.mock import Mock, patch

import psycopg

from datetime import datetime, timezone

from source import ORIGIN, article, comments, inventory, render, tag
from sync import import_rows, require_import_target

POST = "TESTPost012345678"
PARENT = "TESTComment123456"
REPLY = "TESTComment123457"
TAG = "TESTWiki012345678"
DATE = "2026-12-10 12:00:00Z"


def sample():
    path = f"/posts/{POST}/sync-test"
    post = article(f"""# A source article

*   By [Public Author](/users/public)
*   {DATE}
*   1 points
*   Personal Blog
*   Post URL (HTML): [{path}]({path})

Source text with [a relative link](/about).
""")
    post["shortform"] = False
    return post


def reply_markdown(comment_id, content, parent=None):
    path = f"/posts/{POST}/sync-test/comment/{comment_id}"
    parent_path = f"/api/post/sync-test/comments/{parent}"
    parent_line = f"*   Parent comment (Markdown): [{parent_path}]({parent_path})\n" if parent else ""
    return f"""### Comment by [Public Author](/users/public)

*   {DATE}
*   Karma: 1
{parent_line}*   HTML permalink: [{path}]({path})

\t{content}

"""


def snapshot():
    post = sample()
    raw = "Showing 3 of 2 comments (sort=old).\n\n"
    raw += reply_markdown(PARENT, "Parent")
    raw += reply_markdown(REPLY, "Reply", PARENT)
    raw += reply_markdown("TESTComment123458", "_[No comment body available]_")
    replies, unavailable, limited = comments(raw, post)
    wiki = {
        "id": TAG, "slug": "sync-wiki-test", "title": "Wiki sample", "body": "Wiki text",
        "url": f"{ORIGIN}/w/sync-wiki-test", "wiki_only": True,
    }
    return post, replies, wiki, unavailable, limited


class ImportTargetTest(unittest.TestCase):
    def test_requires_exact_server_database_and_role(self):
        cursor = Mock()
        cursor.fetchone.return_value = ("osai_cloudflare", "osai_cf_import")
        require_import_target(cursor)
        cursor.execute.assert_called_once_with("SELECT current_database(), current_user")

        for target in (("other", "osai_cf_import"), ("osai_cloudflare", "osai_cf_import.other")):
            with self.subTest(target=target), self.assertRaisesRegex(ValueError, "isolated osai_cloudflare"):
                cursor.fetchone.return_value = target
                require_import_target(cursor)


class SourceTest(unittest.TestCase):
    def test_public_fields_and_missing_comment(self):
        post, replies, _, unavailable, limited = snapshot()
        self.assertEqual(post["id"], POST)
        self.assertEqual(post["date"], "2026-12-10T12:00:00+00:00")
        self.assertFalse(post["frontpage"])
        self.assertEqual(replies[1]["parent"], PARENT)
        self.assertEqual(unavailable, ["TESTComment123458"])
        self.assertFalse(limited)

    def test_empty_article_lists_cannot_pass_on_seeded_quicktakes(self):
        read = Mock(side_effect=[
            "<rss><channel/></rss>",
            "# Latest Posts\n",
            "# Recent Posts\n",
        ])
        with self.assertRaisesRegex(ValueError, "No articles found"):
            inventory(read)
        self.assertEqual(read.call_count, 3)

    def test_discussion_tag_excludes_the_generated_post_listing(self):
        text = (
            "# Tag: Community\n\nCanonical page: [/w/community](/w/community)\n"
            "\nWiki Content\n------------\n\nPublic description.\n"
            "\nPosts Tagged Community\n----------------------\n\nOther content.\n"
        )
        self.assertEqual(tag(text, "community", TAG, False)["body"], "Public description.")

    def test_imported_article_renders_verified_source_tag_links(self):
        post, _, wiki, _, _ = snapshot()
        post["tags"] = [wiki["slug"], "unknown", wiki["slug"]]
        wiki["title"] = "Wiki & topic"
        cursor = Mock()
        cursor.fetchone.return_value = (datetime(2026, 12, 10, tzinfo=timezone.utc),)
        with patch("sync.persist", return_value="unchanged") as persist:
            import_rows(cursor, [post], [], [wiki], compare=True)
        revisions = [
            call.args[2] for call in persist.call_args_list
            if call.args[1] == "Revisions" and call.args[2]["documentId"] == POST
        ]
        self.assertEqual(len(revisions), 1)
        self.assertIn(
            '<p>Source tags: <a href="/w/sync-wiki-test">Wiki &amp; topic</a></p>',
            revisions[0]["html"],
        )
        self.assertNotIn("/w/unknown", revisions[0]["html"])
        self.assertEqual(revisions[0]["html"].count("/w/sync-wiki-test"), 1)

    def test_rendered_html_and_links(self):
        html = render(
            '<script>alert(1)</script>\n\n[a](/about) [bad](javascript:alert)\n\n'
            '![allowed](https://i.imgur.com/image.png) ![other](https://example.com/image.png)',
            ORIGIN,
        )
        self.assertNotIn("<script>", html)
        self.assertNotIn('href="javascript:', html)
        self.assertIn(f'href="{ORIGIN}/about"', html)
        self.assertIn('<img src="https://i.imgur.com/image.png"', html)
        self.assertIn('<a href="https://example.com/image.png">other</a>', html)


@unittest.skipUnless(os.environ.get("OSAI_SYNC_TEST_DB") == "1", "requires disposable pgvector database")
class DatabaseTest(unittest.TestCase):
    def test_rerun_revision_update_and_local_guard(self):
        post, replies, wiki, _, _ = snapshot()
        with psycopg.connect(connect_timeout=10) as conn, conn.transaction(force_rollback=True):
            with conn.cursor() as cursor:
                require_import_target(cursor)
                self.assertEqual(import_rows(cursor, [post], replies, [wiki], compare=True), {"inserted": 9})
                first = import_rows(cursor, [post], replies, [wiki])
                self.assertEqual(first, {"inserted": 9})
                self.assertEqual(import_rows(cursor, [post], replies, [wiki]), {"unchanged": 9})
                cursor.execute(
                    'SELECT "commentCount", "topLevelCommentCount", "frontpageDate" FROM public."Posts" WHERE _id = %s',
                    (POST,),
                )
                self.assertEqual(cursor.fetchone(), (2, 1, None))
                cursor.execute("""SELECT contents->>'html' FROM public."Comments" WHERE _id = %s""", (REPLY,))
                self.assertIn("Reply", cursor.fetchone()[0])
                cursor.execute("""SELECT description->>'html' FROM public."Tags" WHERE _id = %s""", (TAG,))
                self.assertIn("Wiki text", cursor.fetchone()[0])
                post["body"] = "Source article revised."
                self.assertEqual(import_rows(cursor, [post], replies, [wiki], compare=True), {"unchanged": 8, "updated": 1})
                self.assertEqual(import_rows(cursor, [post], replies, [wiki]), {"unchanged": 8, "updated": 1})
                cursor.execute('UPDATE public."Posts" SET title = %s WHERE _id = %s', ("Local title", POST))
                with self.assertRaisesRegex(ValueError, "local edit"):
                    import_rows(cursor, [post], replies, [wiki])
                cursor.execute('SELECT title FROM public."Posts" WHERE _id = %s', (POST,))
                self.assertEqual(cursor.fetchone()[0], "Local title")


if __name__ == "__main__":
    unittest.main()
