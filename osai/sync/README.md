# OSAI public forum sync

This imports the public forum's articles, comments, quicktake threads and wiki
into the isolated Cloudflare deployment's PostgreSQL 15 + pgvector database.
It uses the advertised RSS feed first, then the documented Markdown listing,
post, comment and tag APIs. It reads anonymously, serially, with one second
between requests. The public listing cap is 100 per endpoint. Known quicktake
threads and wiki IDs observed on the source's public index are seeded in
`source.py` because those IDs are not discoverable from the allowed listings.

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
the manifest from that run when checking the browser.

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
tag relationships that require source metadata, and prior IDs absent from the
current snapshot. Absence from a bounded listing is not proof of deletion.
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
