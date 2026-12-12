#!/bin/bash
# Bench for the OSAI forum: separate pod "osai-bench" (127.0.0.1:18871), own DB
# volume restored from a fresh dump of the live DB. Run as user osaiforum.
# Usage: bench-up.sh            (backup + DB restore + pod start, no build)
#        bench-up.sh build      (next build of bench/src first)
set -euo pipefail
export XDG_RUNTIME_DIR=/run/user/$(id -u)
cd /var/lib/osaiforum
mkdir -p backups bench

if [[ "${1:-}" == build ]]; then
  podman run --rm --name osai-bench-build -v "$PWD/bench/src:/app" -w /app \
    -e NODE_ENV=production -e ENV_NAME=prodLw -e FORUM_TYPE=LessWrong -e NEXT_TELEMETRY_DISABLED=1 \
    -e NODE_OPTIONS=--max_old_space_size=12000 --memory=48g --cpus=16 \
    docker.io/library/node:24.13.1-bookworm node_modules/.bin/next build
fi

# Backup of the live DB (read-only dump), kept on the server only.
stamp=$(date -u +%Y%m%dT%H%M%SZ)
podman exec osai-db sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' > "backups/osai-$stamp.dump"
chmod 600 "backups/osai-$stamp.dump"
ls -la "backups/osai-$stamp.dump"

fresh=no
podman volume exists osai-bench-pgdata || { podman volume create osai-bench-pgdata; fresh=yes; }
if ! podman pod exists osai-bench; then
  podman pod create --name osai-bench -p 127.0.0.1:18871:3000 --network pasta:--map-host-loopback,169.254.1.3
  podman run -d --pod osai-bench --name osai-bench-db --env-file secrets/db.env \
    -v osai-bench-pgdata:/var/lib/postgresql/data --memory=4g docker.io/pgvector/pgvector:0.8.1-pg15-bookworm
fi
for i in $(seq 60); do podman exec osai-bench-db sh -c 'pg_isready -U "$POSTGRES_USER" -q' && break; sleep 1; done
if [[ $fresh == yes ]]; then
  sleep 3
  podman exec -i osai-bench-db sh -c 'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --no-owner' < "backups/osai-$stamp.dump"
fi
