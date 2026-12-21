#!/usr/bin/env bash
# Chạy từ gốc bản sao FulfillOps đã build, không dùng DB đang làm việc.
set -euo pipefail
umask 077
here="$(cd "$(dirname "$0")" && pwd)"
test -f backend/dist/src/main.js && test -f node_modules/vite/bin/vite.js || {
  echo "Cần chạy từ thư mục gốc dự án đã setup và build." >&2
  exit 1
}
mode=${1:-baseline}
case "$mode" in
  baseline)
    test "$(git rev-parse HEAD)" = "57a5b56291dca7daa57417d0fa9faff60d32e77c" && test -z "$(git status --porcelain)" || {
      echo "Chế độ baseline chỉ chạy được trong bản sao sạch tại 57a5b56. Dùng worktree tách riêng cho mốc cũ." >&2
      exit 2
    }
    python3 -c 'import requests, playwright.sync_api'
    ;;
  suite) ;;
  *) echo "Dùng bash run.sh baseline hoặc bash run.sh suite." >&2; exit 2 ;;
esac
echo "Chế độ $mode tại $(git rev-parse HEAD)"
python3 - <<'PY'
import socket
for port in (55637, 3547, 5547):
    with socket.socket() as sock:
        sock.settimeout(0.5)
        if sock.connect_ex(("127.0.0.1", port)) == 0:
            raise SystemExit(f"Cổng thử {port} đang được dùng.")
PY
export M="$(mktemp -d /tmp/fulfillops-phan-b.XXXXXX)"
mkdir "$M/out"
echo "Thư mục thử riêng $M"
export PGHOST=127.0.0.1 PGPORT=55637 PGUSER=foqa PGDATABASE=fulfillops_test_proof
export PGPASSWORD="$(openssl rand -hex 24)"
printf '%s\n' "$PGPASSWORD" > "$M/pass"
export DATABASE_URL="postgresql://foqa:$PGPASSWORD@127.0.0.1:$PGPORT/$PGDATABASE"
export AUTH_TEST_DATABASE_URL="$DATABASE_URL" FULFILLOPS_TEST_ALLOW_WRITES=yes
export PORT=3547 HOST=127.0.0.1 AUTH_TEST_BASE_URL=http://127.0.0.1:3547
export VITE_API_TARGET="$AUTH_TEST_BASE_URL" AUTH_UI_REAL_BASE_URL=http://127.0.0.1:5547
export AUTH_ALLOWED_ORIGINS="$AUTH_UI_REAL_BASE_URL,http://localhost:5173" AUTH_COOKIE_SECURE=false
export AUTH_CSRF_SECRET="$(openssl rand -hex 32)" FULFILLOPS_DEMO_PASSWORD="Demo-$(openssl rand -hex 12)!"
unset ADMIN_BOOTSTRAP_USERNAME ADMIN_BOOTSTRAP_PASSWORD
initdb -D "$M/pg" -U foqa --encoding=UTF8 --locale=C --auth-local=trust --auth-host=scram-sha-256 --pwfile="$M/pass" > "$M/init.log"
pg_ctl -D "$M/pg" -l "$M/postgres.log" -o "-p $PGPORT -k $M -h 127.0.0.1" -w start
stop_test_services() {
  if [ -n "${api:-}" ]; then kill "$api" 2>/dev/null || true; fi
  if [ -n "${ui:-}" ]; then kill "$ui" 2>/dev/null || true; fi
  if [ -n "${api:-}" ]; then wait "$api" 2>/dev/null || true; fi
  if [ -n "${ui:-}" ]; then wait "$ui" 2>/dev/null || true; fi
  pg_ctl -D "$M/pg" -m fast -w stop
}
trap stop_test_services EXIT
createdb "$PGDATABASE"
npm run prisma:migrate:deploy -w backend > "$M/migrate.log" 2>&1
npm run prisma:seed -w backend >> "$M/migrate.log" 2>&1
node backend/dist/src/main.js > "$M/api.log" 2>&1 & api=$!
node node_modules/vite/bin/vite.js frontend --host 127.0.0.1 --port 5547 --strictPort > "$M/vite.log" 2>&1 & ui=$!
curl -fsS --retry 12 --retry-connrefused --retry-delay 1 "$AUTH_UI_REAL_BASE_URL/api/health/database" > "$M/health.json" 2> "$M/health.log"
kill -0 "$api" "$ui"
if [ "$mode" = "suite" ]; then
  npm run test:admin:integration -w backend > "$M/out/admin.log" 2>&1 || { tail -40 "$M/out/admin.log"; exit 1; }
  npm run test:release > "$M/out/release.log" 2>&1 || { tail -60 "$M/out/release.log"; exit 1; }
  grep -E 'ℹ (pass|fail|skipped|tests) ' "$M/out/admin.log" "$M/out/release.log"
else
  python3 "$here/verify.py"
  python3 "$here/doi-chieu.py" > "$M/out/truy-vet.json"
  echo "Đã tái hiện mốc cũ, gồm các vấn đề còn tồn tại. Xem $M/out/observations.json và $M/out/truy-vet.json."
fi
