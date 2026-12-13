#!/bin/bash
set -euo pipefail

app_pid=
tunnel_pid=
ssh_dir=

cleanup() {
  if [[ -n $app_pid ]]; then kill "$app_pid" 2>/dev/null || true; fi
  if [[ -n $tunnel_pid ]]; then kill "$tunnel_pid" 2>/dev/null || true; fi
  wait || true
  if [[ -n $ssh_dir ]]; then rm -rf -- "$ssh_dir"; fi
}
trap cleanup EXIT
trap 'exit 143' TERM
trap 'exit 130' INT

: "${OSAI_FORUM_URL:?OSAI_FORUM_URL is required}"
if [[ ! -s /app/public-origin || "$OSAI_FORUM_URL" != "$(< /app/public-origin)" ]]; then
  echo "OSAI_FORUM_URL does not match the origin baked into the image" >&2
  exit 1
fi

if [[ ${OSAI_SSO_V3:-} == true ]]; then
  : "${OSAI_WWW_URL:?}" "${OSAI_CHAT_URL:?}" "${OSAI_ROCKET_URL:?}"
  if [[ ! -s /app/public-site-origins ||
      "$(printf '%s\n' "$OSAI_WWW_URL" "$OSAI_CHAT_URL" "$OSAI_ROCKET_URL")" != "$(</app/public-site-origins)" ]]; then
    echo "Shared navigation origins do not match the v3 image" >&2
    exit 1
  fi
elif [[ -s /app/public-site-origins ]]; then
  echo "The image was built for v3 shared navigation" >&2
  exit 1
fi

: "${PG_URL:?PG_URL is required}" "${PGUSER:?PGUSER is required}" "${PGPASSWORD:?PGPASSWORD is required}"
node -e '
  try {
    const url = new URL(process.env.PG_URL);
    if (url.protocol !== "postgresql:" && url.protocol !== "postgres:") process.exit(1);
    if (url.username || url.password || url.search || url.hash) process.exit(1);
    if (process.env.FORUM_DB_MODE === "managed" &&
        (process.env.FORUM_DB_SSH_HOST ||
         !/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z](?:[a-z0-9-]*[a-z0-9])?$/i.test(url.hostname) ||
         url.pathname.length < 2)) process.exit(1);
    if (process.env.FORUM_DB_SSH_HOST && (url.hostname !== "127.0.0.1" || url.port !== "5432")) {
      process.exit(1);
    }
  } catch { process.exit(1); }
' || { echo "Invalid database configuration (use a credential-free PG_URL and a hostname for managed TLS)" >&2; exit 1; }
if [[ ${FORUM_DB_MODE:-} == managed ]]; then
  export PGSSLMODE=verify-full NODE_TLS_REJECT_UNAUTHORIZED=1
fi

if [[ -n ${FORUM_DB_SSH_HOST:-} ]]; then
  : "${FORUM_DB_SSH_USER:?}" "${FORUM_DB_SSH_PORT:?}" "${FORUM_DB_SSH_REMOTE_PORT:?}"
  : "${FORUM_DB_SSH_KNOWN_HOSTS:?}" "${FORUM_DB_SSH_PRIVATE_KEY:?}"
  for port in "$FORUM_DB_SSH_PORT" "$FORUM_DB_SSH_REMOTE_PORT"; do
    if [[ ! $port =~ ^[1-9][0-9]{0,4}$ ]] || (( port > 65535 )); then
      echo "Invalid SSH port configuration" >&2
      exit 1
    fi
  done

  umask 077
  ssh_dir=$(mktemp -d)
  printf '%s\n' "$FORUM_DB_SSH_PRIVATE_KEY" > "$ssh_dir/key"
  printf '%s\n' "$FORUM_DB_SSH_KNOWN_HOSTS" > "$ssh_dir/known_hosts"
  unset FORUM_DB_SSH_PRIVATE_KEY
  env -u PG_URL -u PGUSER -u PGPASSWORD -u OSAI_SSO_CLIENT_SECRET ssh -NT -F /dev/null \
    -o BatchMode=yes -o IdentitiesOnly=yes -o StrictHostKeyChecking=yes \
    -o GlobalKnownHostsFile=/dev/null -o "UserKnownHostsFile=$ssh_dir/known_hosts" \
    -o ExitOnForwardFailure=yes -o ConnectTimeout=10 \
    -o ServerAliveInterval=15 -o ServerAliveCountMax=2 \
    -i "$ssh_dir/key" -p "$FORUM_DB_SSH_PORT" -l "$FORUM_DB_SSH_USER" \
    -L "127.0.0.1:5432:127.0.0.1:$FORUM_DB_SSH_REMOTE_PORT" -- "$FORUM_DB_SSH_HOST" &
  tunnel_pid=$!
fi

if ! node /app/wait-for-db.cjs; then
  echo "PostgreSQL readiness check failed" >&2
  exit 1
fi

node server.js &
app_pid=$!
if wait -n; then
  echo "Forum or PostgreSQL tunnel stopped unexpectedly" >&2
  exit 1
fi
exit 1
