#!/usr/bin/env bash
# web-image-smoke.sh <image> — prove the web tier image (ops/docker/Dockerfile.web) serves a
# bundle the way prod runs it: read-only root with the compose file's tmpfs mounts, the bundle
# bind-mounted, and brotli_static answering a precompressed file. Used by ci.yml's web-image
# job (amd64) and images-arm64 (arm64).
set -euo pipefail
IMAGE="$1"
PORT="${PORT:-18080}"
BUNDLE="$(mktemp -d)"
trap 'docker rm -f web-smoke >/dev/null 2>&1 || true; rm -rf "$BUNDLE"' EXIT
echo '<!doctype html><title>orrery-web-smoke</title>' > "$BUNDLE/index.html"
printf 'console.log("smoke")' > "$BUNDLE/app.js"
brotli_bin="$(command -v brotli || true)"
if [ -n "$brotli_bin" ]; then "$brotli_bin" -k "$BUNDLE/app.js"; else gzip -k "$BUNDLE/app.js"; fi
chmod -R a+rX "$BUNDLE"
docker run -d --name web-smoke --read-only \
  --tmpfs /tmp --tmpfs /run/nginx --tmpfs /var/lib/nginx/tmp --tmpfs /var/log/nginx \
  -v "$BUNDLE:/usr/share/nginx/html:ro" -p "127.0.0.1:${PORT}:80" "$IMAGE" >/dev/null
for _ in $(seq 1 30); do
  curl -sf "http://127.0.0.1:${PORT}/" >/dev/null && break
  sleep 1
done
curl -sf "http://127.0.0.1:${PORT}/" | grep -q orrery-web-smoke \
  || { docker logs web-smoke; echo "web image did not serve index.html"; exit 1; }
if [ -n "$brotli_bin" ]; then ENC=br; else ENC=gzip; fi
curl -sfI -H "Accept-Encoding: ${ENC}" "http://127.0.0.1:${PORT}/app.js" | grep -qi "content-encoding: ${ENC}" \
  || { docker logs web-smoke; echo "web image did not serve the precompressed app.js (${ENC})"; exit 1; }
echo "web image ok: index.html served, app.js served as ${ENC}"
