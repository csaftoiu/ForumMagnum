# ForumMagnum on Cloudflare

This deployment runs the existing ForumMagnum Next.js server on Cloudflare
Containers behind the `osai-forummagnum` Worker. Use a clean checkout of
`origin/main` for a release. The existing Zapto deployment has its own release
process.

## Serve the forum directly on a Cloudflare Custom Domain

The forum hostname must belong to an active Cloudflare zone in the deploying
account. Check for an existing DNS record or Worker binding on the hostname
before authorizing the release. Cloudflare provisions the route and HTTPS
certificate for the Custom Domain.

Provision an isolated managed PostgreSQL database and apply its schema and
initial public content import before starting the forum. The application does
not run migrations at startup. Use the provider's direct PostgreSQL endpoint.
The managed database secrets are:

- `PG_URL` is a PostgreSQL URL with the provider's DNS hostname and database
  name. Leave credentials and query parameters out of the URL.
- `PGUSER` and `PGPASSWORD` hold the dedicated application role credentials.

The image requires TLS and verifies the server's certificate chain and hostname
against Node's trusted public CAs. It sets `PGSSLMODE=verify-full` for both
readiness checks and the application pool. Put the database credentials and
OAuth bindings in the mode-0600 release JSON outside the checkout. Omit
`FORUM_DB_MODE`, `PGSSLMODE`, the SSH and proxy bindings, and the origin and OAuth
mode variables from that file.

Use the exact HTTPS custom origin in the OAuth callback registration and in the
configuration generator. The generator publishes the Worker only on the custom
hostname and sets `FORUM_DB_MODE=managed`.

```sh
cd osai/cloudflare
npm ci
node write-config.mjs "$PUBLIC_ORIGIN" "$PRIVATE_CONFIG_PATH" --custom-domain
npm run deploy -- --config "$PRIVATE_CONFIG_PATH" --secrets-file "$PRIVATE_SECRETS_PATH"
```

Generate the config at a new path and use the authorized Wrangler profile for
deployment. Prepare the dedicated Mattermost OAuth bindings described below.

## Prepare a workers.dev or SSH-backed release

1. Provision the isolated PostgreSQL database and dedicated, restricted SSH
   forward. See [database setup](db/README.md). Run the one-time schema bootstrap
   and initial public content import before starting the forum. The application
   never runs schema migrations at startup. See [content sync](../sync/README.md).
2. Choose the exact public HTTPS forum origin. Provision a dedicated confidential
   OAuth app in the existing Mattermost with
   `<public-origin>/auth/osai/callback` as its exact callback. Keep the existing
   Zapto registrations. Add the new OAuth client ID to the profile-sync plugin's
   `ProfileClientIDs` allowlist, preserving the existing entries. Use the same
   immutable administrator ID as the existing forum.
3. Prepare the private JSON object of Worker secret bindings outside the checkout
   with mode 0600. Set the following values:
   - `PG_URL` is a credential-free URL with host `127.0.0.1`, port `5432`, and the
     isolated database name. `PGUSER` and `PGPASSWORD` supply PostgreSQL credentials.
   - `FORUM_DB_SSH_HOST`, `FORUM_DB_SSH_PORT`, `FORUM_DB_SSH_USER`,
     `FORUM_DB_SSH_REMOTE_PORT`, `FORUM_DB_SSH_KNOWN_HOSTS`, and
     `FORUM_DB_SSH_PRIVATE_KEY` configure the tunnel. Pin the verified SSH server
     host key in known-hosts format for the configured SSH port.
   - `OSAI_SSO_CLIENT_ID`, `OSAI_SSO_CLIENT_SECRET`, `OSAI_ADMIN_MM_ID`,
     `OSAI_CHAT_URL`, `OSAI_CHAT_BACKEND_URL`, and `OSAI_WWW_URL` configure OAuth.
     `OSAI_CHAT_BACKEND_URL` uses the public Mattermost HTTPS origin. Set
     `OSAI_ROCKET_URL` only if that site should be an allowed return target.
     For the osaid.io sites set `OSAI_AUTH_URL=https://auth.osaid.io`. Mattermost
     still serves OAuth authorization and back-channel API requests at
     `https://mm.osaid.io`. The registered callback is
     `https://forum.osaid.io/auth/osai/callback`.
4. Generate the release config and deploy through the authorized Wrangler profile.
   `OSAI_FORUM_URL` and `OSAI_SSO_DIRECT_OAUTH` are Wrangler config values. Keep them
   out of the private JSON. The public origin is passed to the image build because
   Next.js embeds public instance settings in its prerendered HTML. The image
   checks that its configured runtime origin matches the build.

```sh
cd osai/cloudflare
npm ci
node write-config.mjs "$PUBLIC_ORIGIN" "$PRIVATE_CONFIG_PATH" "${INGRESS_ORIGIN:-}"
npm run deploy -- --config "$PRIVATE_CONFIG_PATH" --secrets-file "$PRIVATE_SECRETS_PATH"
```

Generate the config at a new path. Wrangler needs a Docker daemon with Buildx
and an authenticated Cloudflare account with Containers enabled. Deploying enables
the workers.dev URL. With no ingress setting the Worker accepts only the
configured public origin.

## Serve forum.osaid.io through nginx

Set `PUBLIC_ORIGIN=https://forum.osaid.io` and set `INGRESS_ORIGIN` to the exact
HTTPS workers.dev origin for this Worker. Add a dedicated high-entropy
`OSAI_FORUM_PROXY_TOKEN` to the private Worker bindings JSON. This token is
separate from SSH and OAuth credentials. `OSAI_FORUM_INGRESS_URL` is generated
from the non-secret ingress setting and belongs in the Wrangler config.

Squarespace DNS points the forum hostname at the nginx host. Nginx terminates
the forum certificate and connects to workers.dev with independently verified
TLS, SNI and the exact configured upstream Host. In the forum vhost nginx
overwrites `X-Osai-Forum-Proxy-Token` with the matching value from a private
include and `X-Osai-Forum-Client-IP` with the actual client address. The Worker
requires both headers and the correct upstream origin and strips the two
headers before forwarding the request. Next receives only the public origin
and the trusted client address. Preserve response cookies, redirects and
streaming, and keep auth and authenticated responses out of proxy caches.
Use the public forum origin for browser smoke tests.

## Shared sign-in v3

Before enabling v3, verify the identity provider supports silent OAuth,
one-time Forum grants, the session status endpoint, and the revocation feed.
Apply `osai/cloudflare/db/forum-grants.sql` as the existing database owner in
a single transaction (`psql -X -1 -v ON_ERROR_STOP=1 -f`). It creates the grant registry and gives the existing
Forum app role access to that table. Fresh Forum database bootstrap includes it.

Set `OSAI_SSO_V3=true` when generating the release configuration with
`write-config.mjs`, with explicit public HTTPS origins in `OSAI_WWW_URL`,
`OSAI_CHAT_URL`, and `OSAI_ROCKET_URL`. The image builds the early site
navigation using these origins and checks them against the runtime settings
at startup. Keep the existing OAuth registration and binding names. For an
isolated non-Worker test, pass the same public origins and flag as build
arguments and runtime settings, and use only fixture credentials at runtime.
The ordinary configuration generator leaves v3 off.

Verify direct shared sign-in from a deep link, silent sign-in in another tab,
and the provider sign-out for one browser. Confirm a second browser remains
signed in. Deactivate that same identity, wait for the existing warm-replica
profile poll, and confirm both Forum tokens are invalidated. Reactivation
should permit a fresh login for the same Forum user. Also verify the guest
reads without the provider. At authorization the Forum verifies the same
provider subject and bounds the local token to the shorter of the grant
expiry and seven days. The local verifier requires a live grant. The
registry keeps a recently ended grant even if no local token was created,
so a callback racing logout cannot resurrect it. Polling prunes records
after eight days without activity, beyond both the local token cap and
the provider's ten-minute callback grant window.

For initial activation during a planned Mattermost pause, verify public reads
and anonymous `currentUser` both with a clean browser and with a pre-v3 Forum
cookie. A pre-v3 token has no provider grant. The v3 Worker clears it locally
on a document visit without a shared hint and strips it from API requests.
Verify the v3 image and configuration on all Forum replicas before exposing
the cutover. The health endpoint checks the database, and the replica
header identifies the slot. Neither demonstrates which verifier is running.
Tabs opened before the cutover can display their previous state until reload.

A later provider pause can leave browsers carrying an `osai_s` hint. If a browser
needs to acquire a grant, its first navigation can reach Mattermost's
maintenance response. Forum records the attempt before redirecting, so
reopening the original page serves it signed out when there is no valid local
grant. Clean guest reads do not depend on Mattermost.

Prefer a rollback that retains the v3 verifier, grant registry and profile
cursor. Rolling back to a legacy verifier can make still-active pre-v3 tokens
valid again, including cookies in tabs opened before the cutover. It can also
accept v3-issued tokens without checking their grants. A legacy-verifier
rollback requires separate authorization to stop new token issuance and
revoke both sets of still-active tokens before switching the verifier. Keep the
registry and cursor, and confirm the provider's legacy entry flow before
exposing such a rollback.

### Guest-only Forum

`OSAI_GUEST_ONLY=true` is an opt-in Worker variable and requires
`OSAI_SSO_V3=true`. Keep the running v3 image, grant registry and profile
cursor. The edge forwards anonymous reads and blocks Forum sign-in, callback,
logout, writes and new WebSocket upgrades. GraphQL GET queries can read
public data. The usual GraphQL POST transport is unavailable, including for
read queries. Upstream cookies are withheld from public responses so browsers
keep their existing session cookies. The shared hint is passed to the renderer
solely to keep the browser from mistaking it for a new sign-in.

The switch does not close an upgraded connection or long-lived response
accepted before activation. Verify those have drained before treating the
Forum as fully guest-only. The container's profile poll uses loopback and
continues; it can record real provider expiry or revocation.

Before restoring normal mode, verify the provider is serving the current
grant feed and that Forum completed a poll against it. `lastPolledAt` alone
only records a poll attempt. Confirm a current grant still works and an ended
grant stays denied, then remove the Worker variable. A prior browser session
must pass the same v3 checks after restoration.

## Check the live release

Request `/api/health`, check the homepage for the imported articles, and complete
a Mattermost sign-in and logout with an authorized account. View the homepage
and a post to verify the homepage canonical matches the Worker origin and each
mirrored post retains its public source canonical. The public
source category remains intact and the Cloudflare homepage includes personal
blogs by default.

Run the bounded read-only burst during a quiet period.

```sh
node probe.mjs "$PUBLIC_ORIGIN"
```

Each replica is provisioned with 1 vCPU, 3072 MiB of memory, and 4000 MB of disk.
The [legacy custom instance type minimum](https://developers.cloudflare.com/changelog/post/2026-09-29-remove-disk-to-memory-ratio/)
is 3 GiB of memory per vCPU. Three replicas provision 3 vCPU, 9216 MiB of
memory, and 12000 MB of disk in total.
The probe checks routing via `X-Forum-Replica`. Four concurrent dynamic requests
fill a slot before routing opens another. Requests in excess of that target use
the least busy slot after all three slots fill. Next.js static assets use the
first slot and do not influence scaling. Each replica stops after five minutes
of inactivity. Verify shutdown and restart through the Cloudflare Containers
dashboard. Managed mode uses three PostgreSQL connections per replica, with a 12-connection
role cap to allow the three steady replicas and one replacement. Self-managed
mode keeps five connections per replica. Managed custom-domain deployments
place the containers in `ENAM` for the us-east-1 database. When configuring a
new deployment in a different database region, match the container placement
constraint and router hint to the database geography. The shared database coordinates profile polling across
replicas.

Clients can retry safe reads after a cold-start 503. Investigate the result of a
failed write before resubmitting it. The Worker forwards each write once.

## Roll back

Roll back or disable the Worker in Cloudflare. Preserve the isolated database
and importer checkpoint. If removing the dedicated integration, remove only its
client ID from the Mattermost profile allowlist and revoke only its OAuth app
and Worker bindings. Leave incumbent OAuth registrations in place.
