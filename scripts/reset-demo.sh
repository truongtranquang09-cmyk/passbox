#!/usr/bin/env bash
# PassBox: đưa database demo về trạng thái bắt đầu kịch bản mua/bán.
# CHỈ dùng cho dev local. Script xóa toàn bộ dữ liệu (giữ schema/PostGIS) trong container
# passbox-postgres rồi nạp lại contracts/db/seed.sql + scripts/reset-demo.sql.
#
# Cách dùng (từ thư mục gốc repo):
#   ./scripts/reset-demo.sh
# Sau đó chạy backend + frontend như thường lệ:
#   cd backend && ./mvnw spring-boot:run
#   cd frontend && npm run dev
set -euo pipefail

# Git Bash trên Windows tự đổi "/tmp/..." thành "C:/...". Tắt quy đổi để đường dẫn
# bên trong container luôn là /tmp/... (không ảnh hưởng bash trên Linux/macOS).
export MSYS_NO_PATHCONV=1

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

CONTAINER="${PASSBOX_DB_CONTAINER:-passbox-postgres}"
DB_NAME="${PASSBOX_DB_NAME:-passbox}"
DB_USER="${PASSBOX_DB_USER:-passbox}"

fail() {
  echo "LỖI: $*" >&2
  exit 1
}

command -v docker >/dev/null 2>&1 || fail "không tìm thấy docker trong PATH"

docker inspect "$CONTAINER" >/dev/null 2>&1 ||
  fail "không thấy container '$CONTAINER'. Chạy: docker compose up -d postgres minio"

running="$(docker inspect --format '{{.State.Running}}' "$CONTAINER")"
[ "$running" = "true" ] || fail "container '$CONTAINER' chưa chạy"

# Chỉ cho phép reset database dev đã biết. Không nhận host/DB từ biến môi trường tùy ý.
db_env="$(docker inspect --format '{{range .Config.Env}}{{println .}}{{end}}' "$CONTAINER" |
  grep -E '^POSTGRES_DB=' || true)"
[ "$db_env" = "POSTGRES_DB=$DB_NAME" ] ||
  fail "container '$CONTAINER' không phải database demo '$DB_NAME' (thấy: ${db_env:-không có POSTGRES_DB})"

for f in contracts/db/seed.sql scripts/reset-demo-truncate.sql scripts/reset-demo.sql; do
  [ -f "$f" ] || fail "thiếu tệp $f"
done

echo "CẢNH BÁO: reset-demo sẽ XÓA toàn bộ dữ liệu trong database '$DB_NAME' của container '$CONTAINER'."
echo "Chỉ tiếp tục nếu đây là môi trường dev local."

docker cp contracts/db/seed.sql "$CONTAINER:/tmp/passbox-seed.sql" >/dev/null
docker cp scripts/reset-demo-truncate.sql "$CONTAINER:/tmp/passbox-truncate.sql" >/dev/null
docker cp scripts/reset-demo.sql "$CONTAINER:/tmp/passbox-reset-demo.sql" >/dev/null

psql() {
  docker exec "$CONTAINER" psql -v ON_ERROR_STOP=1 -U "$DB_USER" -d "$DB_NAME" "$@"
}

echo "1/3 Xóa dữ liệu cũ…"
psql -q -f /tmp/passbox-truncate.sql >/dev/null

echo "2/3 Nạp seed…"
psql -q -f /tmp/passbox-seed.sql >/dev/null

echo "3/3 Đặt lại dữ liệu demo…"
psql -q -f /tmp/passbox-reset-demo.sql >/dev/null

docker exec "$CONTAINER" rm -f \
  /tmp/passbox-seed.sql /tmp/passbox-truncate.sql /tmp/passbox-reset-demo.sql >/dev/null

psql -tAc "
  SELECT 'người mua=' || available_balance ||
         ', tin OPEN=' || (SELECT COUNT(*) FROM listings WHERE status = 'OPEN') ||
         ', đơn=' || (SELECT COUNT(*) FROM orders) ||
         ', đề xuất=' || (SELECT COUNT(*) FROM offers) ||
         ', ngăn trống=' || (SELECT COUNT(*) FROM storage_slots WHERE status = 'FREE')
  FROM wallets WHERE wallet_id = 'WLT-BUYER-01';"

echo "Xong. Đăng nhập demo: 0901000004 (mua), 0901000005 (bán), 0901000007 (Hub) — mật khẩu PassBox@2026."
