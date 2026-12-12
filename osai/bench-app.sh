#!/bin/bash
# (Re)start the bench forum app in pod osai-bench (127.0.0.1:18871). Run as osaiforum.
set -euo pipefail
export XDG_RUNTIME_DIR=/run/user/$(id -u)
cd /var/lib/osaiforum
podman rm -f osai-bench-app >/dev/null 2>&1 || true
podman run -d --pod osai-bench --name osai-bench-app --log-driver k8s-file \
  -v "$PWD/bench/src:/app" -w /app \
  --env-file secrets/app.env --env-file secrets/bench-forum.env \
  -e OSAI_CHAT_BACKEND_URL="${OSAI_CHAT_BACKEND_URL_IN_POD:-http://169.254.1.3:18872}" \
  -e NODE_OPTIONS=--max_old_space_size=4096 --memory=6g --cpus=4 \
  docker.io/library/node:24.13.1-bookworm node_modules/.bin/next start -p 3000
for i in $(seq 90); do
  code=$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:18871/api/health || true)
  [[ $code == 200 ]] && { echo "bench app healthy after ${i}s"; exit 0; }
  sleep 1
done
echo "bench app not healthy (last HTTP $code)"; podman logs --tail 40 osai-bench-app; exit 1
