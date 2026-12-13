# OSAI Defenders forum: deployment

Runs on mgmweb as user `osaiforum` (rootless Podman, pod `osai`, app on
127.0.0.1:8871, nginx in front for https://osai-defenders.zapto.org).

Zapto uses the forum's own username/email and password at `/login`.
Signup starts a local session immediately and leaves the supplied email
unverified. Existing password hashes and chat-id mappings are kept. Logout
ends the forum session and returns to `/`.

Keep `OSAI_FORUM_URL=https://osai-defenders.zapto.org` in the build and runtime
configuration. Zapto does not use `OSAI_SSO_V3`, `OSAI_SSO_DIRECT_OAUTH` or
OAuth client secrets. The legacy OAuth account and profile-sync endpoints
remain available to the separate shared-auth deployment. The existing signup
Turnstile check is active when both `TURNSTILE_SITE_KEY` and
`TURNSTILE_SECRET_KEY` are configured.

- `release.sh prepare` builds a release from clean `origin/main` into
  `releases/<sha>`; `release.sh switch <sha>` backs up the DB and moves the app
  onto it; `release.sh rollback` returns to the previous unit.
- `db-sso.sh <db-container> <forum-user-id> <mattermost-user-id>` (once) adds
  the unique index on `services.osai.id` and binds an existing forum account to
  its chat account by id. Nothing is ever matched by email.
- `bench-up.sh` / `bench-app.sh`: isolated bench pod `osai-bench` on
  127.0.0.1:18871 with a restored copy of the DB.
