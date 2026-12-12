#!/bin/bash
# Prepare (and, with "switch", activate) a forum release built from clean
# origin/main of csaftoiu/ForumMagnum. Run as user osaiforum on mgmweb.
#   release.sh prepare          clone origin/main into releases/<sha>, build it
#   release.sh switch <sha>     back up the DB, point osai-app at releases/<sha>, restart
#   release.sh rollback         point osai-app back at the old src checkout, restart
# Needs: secrets/sso.env (prod SSO env, 0600). Port stays 127.0.0.1:8871.
set -euo pipefail
export XDG_RUNTIME_DIR=/run/user/$(id -u)
cd /var/lib/osaiforum
quadlet=.config/containers/systemd/osai-app.container
podlet=.config/containers/systemd/osai.pod

case "${1:-}" in
prepare)
  mkdir -p releases
  tmp=releases/.incoming
  rm -rf "$tmp"
  git clone -q --reference bench/src --dissociate https://github.com/csaftoiu/ForumMagnum.git "$tmp"
  git -C "$tmp" checkout -q --detach origin/main
  sha=$(git -C "$tmp" rev-parse --short=12 HEAD)
  [[ -z $(git -C "$tmp" status --porcelain) ]] || { echo "release checkout not clean" >&2; exit 1; }
  # Dependencies are unchanged from the running build (87875ab lockfile), so the
  # installed node_modules and postinstall outputs are reused.
  if ! git -C "$tmp" diff --quiet 87875ab11b48acfcd7a1926ee342fc0c6ddd0989 HEAD -- package.json package-lock.json; then
    echo "package.json/package-lock.json changed: run npm ci instead of reusing node_modules" >&2; exit 1
  fi
  for d in node_modules excalidraw/dist packages/lesswrong/server/research/sandbox/dist public/excalidraw-assets next-env.d.ts; do
    mkdir -p "$tmp/$(dirname "$d")"
    cp -a "src/$d" "$tmp/$d"
  done
  podman run --rm --name osai-release-build -v "$PWD/$tmp:/app" -w /app \
    -e NODE_ENV=production -e ENV_NAME=prodLw -e FORUM_TYPE=LessWrong -e NEXT_TELEMETRY_DISABLED=1 \
    -e NODE_OPTIONS=--max_old_space_size=12000 --memory=48g --cpus=16 \
    docker.io/library/node:24.13.1-bookworm node_modules/.bin/next build > "releases/build-$sha.log" 2>&1 \
    || { tail -40 "releases/build-$sha.log"; exit 1; }
  [[ -z $(git -C "$tmp" status --porcelain) ]] || { echo "build changed tracked files" >&2; git -C "$tmp" status --porcelain >&2; exit 1; }
  rm -rf "releases/$sha"; mv "$tmp" "releases/$sha"
  echo "prepared releases/$sha"
  ;;
switch)
  sha=${2:?release sha}
  [[ -d releases/$sha/.next ]] || { echo "releases/$sha is not built" >&2; exit 1; }
  [[ -s secrets/sso.env ]] || { echo "secrets/sso.env missing" >&2; exit 1; }
  mkdir -p backups
  stamp=$(date -u +%Y%m%dT%H%M%SZ)
  podman exec osai-db sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' > "backups/osai-$stamp-pre-$sha.dump"
  chmod 600 "backups/osai-$stamp-pre-$sha.dump"
  [[ -f $quadlet.pre-osai-sso ]] || cp -a "$quadlet" "$quadlet.pre-osai-sso"
  [[ -f $podlet.pre-osai-sso ]] || cp -a "$podlet" "$podlet.pre-osai-sso"
  sed -i -E "s#^Volume=%h/[^:]*:/app#Volume=%h/releases/$sha:/app#" "$quadlet"
  # The app reaches the chat's loopback-only backend through 169.254.1.3,
  # which pasta maps to the host's loopback.
  grep -q '^EnvironmentFile=%h/secrets/sso.env' "$quadlet" || \
    sed -i -E 's#^(EnvironmentFile=%h/secrets/app.env)$#\1\nEnvironmentFile=%h/secrets/sso.env\nEnvironment=OSAI_CHAT_BACKEND_URL=http://169.254.1.3:8872#' "$quadlet"
  grep -q '^Network=' "$podlet" || \
    sed -i -E 's#^(PublishPort=127.0.0.1:8871:3000)$#\1\nNetwork=pasta:--map-host-loopback,169.254.1.3#' "$podlet"
  systemctl --user daemon-reload
  systemctl --user restart osai-pod.service
  for i in $(seq 120); do
    [[ $(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:8871/api/health || true) == 200 ]] && { echo "live on releases/$sha after ${i}s"; exit 0; }
    sleep 1
  done
  echo "not healthy; consider: release.sh rollback" >&2; exit 1
  ;;
rollback)
  cp -a "$quadlet.pre-osai-sso" "$quadlet"
  cp -a "$podlet.pre-osai-sso" "$podlet"
  systemctl --user daemon-reload
  systemctl --user restart osai-pod.service
  echo "rolled back to the pre-SSO unit"
  ;;
*) echo "usage: $0 prepare | switch <sha> | rollback" >&2; exit 2;;
esac
