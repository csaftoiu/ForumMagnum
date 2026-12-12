# OSAI Defenders forum: deployment

Runs on mgmweb as user `osaiforum` (rootless Podman, pod `osai`, app on
127.0.0.1:8871, nginx in front for https://osai-defenders.zapto.org).

Sign-in belongs to the OSAI Defense chat (Mattermost), see
`osai/SSO-CONTRACT.md` in csaftoiu/mattermost. The app needs these in
`secrets/sso.env` (0600, never in git): `OSAI_SSO_CLIENT_ID`,
`OSAI_SSO_CLIENT_SECRET`, `OSAI_ADMIN_MM_ID`, `OSAI_CHAT_URL`,
`OSAI_CHAT_BACKEND_URL`, `OSAI_FORUM_URL`, `OSAI_WWW_URL`. It refuses to sign
anyone in without them.

- `release.sh prepare` builds a release from clean `origin/main` into
  `releases/<sha>`; `release.sh switch <sha>` backs up the DB and moves the app
  onto it; `release.sh rollback` returns to the previous unit.
- `db-sso.sh <db-container> <forum-user-id> <mattermost-user-id>` (once) adds
  the unique index on `services.osai.id` and binds an existing forum account to
  its chat account by id. Nothing is ever matched by email.
- `bench-up.sh` / `bench-app.sh`: isolated bench pod `osai-bench` on
  127.0.0.1:18871 with a restored copy of the DB.
