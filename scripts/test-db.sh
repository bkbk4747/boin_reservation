#!/usr/bin/env bash
# 로컬 임시 Postgres에 마이그레이션을 적용하고 보안 테스트를 실행한다.
# 필요: Postgres 16 이상 서버 바이너리 (initdb, pg_ctl). pg_cron 마이그레이션은 로컬에서 건너뛴다.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PGBIN="${PGBIN:-$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)}"
DATA="$(mktemp -d)"
PORT="${PGPORT_TEST:-55432}"
if [ "$(id -u)" = "0" ]; then
  chown -R postgres "$DATA"
  RUN=(runuser -u postgres --)
else
  RUN=()
fi
cleanup() { "${RUN[@]}" "$PGBIN/pg_ctl" -D "$DATA" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$DATA"; }
trap cleanup EXIT
"${RUN[@]}" "$PGBIN/initdb" -D "$DATA" -U postgres -A trust >/dev/null
"${RUN[@]}" "$PGBIN/pg_ctl" -D "$DATA" -o "-p $PORT -k $DATA -c timezone=UTC" -l "$DATA/log" -w start >/dev/null

PSQL=(psql -h "$DATA" -p "$PORT" -U postgres -d postgres -v ON_ERROR_STOP=1 -q)
"${PSQL[@]}" -f "$ROOT/supabase/tests/local_stub.sql"
for f in "$ROOT"/supabase/migrations/*.sql; do
  if grep -q "create extension if not exists pg_cron" "$f"; then echo "skip (local): $(basename "$f")"; continue; fi
  echo "apply: $(basename "$f")"
  "${PSQL[@]}" -f "$f"
done
"${PSQL[@]}" -f "$ROOT/supabase/tests/security_test.sql" 2>&1 | sed 's/^psql:[^:]*:[0-9]*: //'
