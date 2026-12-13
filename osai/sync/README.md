# OSAI public forum sync

This imports the public forum's articles, comments, quicktake threads and wiki
into the isolated Cloudflare deployment's PostgreSQL 15 + pgvector database.
It uses the advertised RSS feed first, then the documented Markdown listing,
post, comment and tag APIs. It reads anonymously, serially, with one second
between requests. The public listing cap is 100 per endpoint. Known quicktake
threads and wiki IDs are seeded in `source.py`. The
[source API documentation](https://forum.osaidefense.org/api/SKILL.md) advertises
single-tag lookup by slug but no public wiki or quicktake index. The
[source robots policy](https://forum.osaidefense.org/robots.txt) disallows
crawling, so the import only uses the public feed and documented read APIs.
New wiki pages and quicktake threads need explicit additions to the seeds.
The manifest reports this coverage each time.

Install `requirements.txt` into a Python 3.12+ virtual environment on mgmweb.
After restoring the ForumMagnum schema and provisioning the isolated
`osai_cf_import` login, run `install.sql` once as the administrator of
`osai_cloudflare`. It grants access to the import ledger and individual
application columns. The import itself uses no DDL.

    python osai/sync/sync.py --manifest /path/to/manifest.json

The default run only reads the source. For the isolated writer, set `PGHOST`,
`PGPORT`, `PGDATABASE=osai_cloudflare`, `PGUSER=osai_cf_import` and
`PGPASSFILE` (0600) in the process environment. Run the same command with
`--apply`. A successful run prints the snapshot and the database changes. Use
the manifest from that run when checking the browser. Run with `--compare`
first to check the planned row counts and local-edit guards using the same scoped
role in a read-only transaction. Apply stops before opening a database
transaction if comments are truncated or an article references an unknown tag.
Comments explicitly published without a body are reported and left alone.

The writer preserves public article, thread, comment and known wiki IDs, public
posting times at the API's published precision, and comment nesting. Wiki
entries without a public date use the first import time. Display-only author
records use reserved synthetic usernames with no credentials, SSO association
or admin role. Their public profile links appear beside the source links in
the imported bodies. Imported content keeps the source's Personal Blog
classification. Its initial public score supports ordinary feed visibility.
Local votes and later local scores belong to the target.

The writer updates only previously inserted fields recorded in its ownership
ledger. An occupied ID or slug or a locally changed managed field aborts the
transaction. The manifest records missing bodies, truncated comment listings,
tag relationships reported by the article metadata, and prior IDs absent from
the current snapshot. Imported articles link to verified local wiki/tag pages
under “Source tags”. These links cover tags named by the public article metadata
and do not add native tag relationships, alter tag relevance, or cast votes. Absence from a bounded listing is not proof of deletion.
No source removals are applied. The importer does not sync votes, reactions,
accounts, comments without public bodies, or wiki discussion threads. It
does not recreate rich interactive widgets from Markdown. Raw HTML is escaped.
HTTPS images on the source and known public media hosts render inline. Images
on other HTTP(S) hosts become links.

## Verification

Run the source tests with `python osai/sync/test_sync.py`. Set
`OSAI_SYNC_TEST_DB=1` with the isolated role and database environment to include
the transactional database test, which rolls back its fixture. This checks
an idempotent rerun, thread counters, an upstream body edit and protection of
a locally edited title.

Set the deployment's `personalBlogDefaultFilterMode` to `"Default"` to match
the live forum's guest homepage. With Playwright and Chromium installed in the
verification environment, run:

    python osai/sync/verify_browser.py TARGET_ORIGIN /path/to/manifest.json

The browser opens the guest homepage, every imported article and quicktake
thread, each comment permalink, and the wiki. It checks guest visibility,
source canonical URLs, visible source links and parent/reply nesting. The
optional `--chromium` argument points to an existing Chromium binary.

## Refresh sequence

1. In separate clean integration checkouts, fetch the fork and upstream.
   Merge the fetched `OSAIDefense/ForumMagnum` `master` into the ForumMagnum
   fork's `main`, and `OSAIDefense/www` `main` into the website fork's
   `main` using ordinary Git merge commits. Keep both parents, stop on a
   conflict, and review changes to shared sign-in, Cloudflare settings, mail,
   contact submission, analytics and other write or network integrations before
   landing. Do not copy upstream deployment credentials or settings.
2. Run the importer with `--compare --manifest PATH` using the scoped importer
   connection. Review planned rows, unavailable bodies, unknown tags and
   previously owned IDs absent from the source window. Run `--apply --manifest
   PATH` only with a separately approved database release. Check the applied
   manifest against the public fork with the browser verifier.
3. From the website repo, run
   `PUBLIC_FORUM_URL=https://forum.osaid.io npm run data:forum -- --strict`
   after the forum data is visible. Review and land the changed
   `src/data/forum.json` snapshot on website `main`. Build the Worker with
   `sh scripts/build-worker.sh` from clean `origin/main`. The build reads the
   pinned public snapshot offline. Record the source commit, upstream commit,
   feed SHA-256, build archive digest and deployed version with the release.
4. Deploy each service through its existing Cloudflare release procedure after
   approval. Verify the public hosts and preserve the previous release version.
   Keep the website forms Worker and its email delivery out of this release.
   Use only fork-owned settings for optional integrations.

The repository merge already copies reviewed website Markdown and JSON.
The website's optional lawmakers, bill, lobbying and FEC generators read
third-party data. The forum refresh does not run those tasks or change those
snapshots. Repeat this sequence at each authorized refresh.

## One-time Zapto article import

From the reviewed fork main commit, generate a frozen psql input file outside
the checkout.

    python osai/sync/zapto_posts.py /path/to/zapto-posts.psql
    sha256sum /path/to/zapto-posts.psql

The exporter uses the public RSS and Markdown listings and reads article
details anonymously. It preserves publication time, frontpage classification,
initial score, public attribution and bodies as rendered Markdown. Source tags
are links to the original tags in each imported body.

Run the frozen input against the isolated Zapto bench first. The default psql
mode is a read-only collision check. Review the counts and file digest before
setting `apply=true`. The command below assumes the Zapto connection is already
configured for psql. In the deployed container, use its existing local role and
socket via `podman exec -i`.

    psql -X -f /path/to/zapto-posts.psql

After an approved release, run the exact same input on Zapto with
`psql -X -v apply=true -f /path/to/zapto-posts.psql`. It inserts posts, initial
revisions and credential-free author records in one transaction. Any matching
ID, slug, canonical URL or username aborts the transaction, including on an
attempted second apply. This is a one-time import. Keep the Cloudflare
comparison and refresh procedure above for that service.
