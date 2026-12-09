# PassBox Contracts Guide

Bộ thư mục `/contracts` là **Single Source of Truth (SSOT)** chuyển hóa toàn bộ tài liệu phân tích thiết kế [PassBox_Analysis_Design.md](../docs/PassBox_Analysis_Design.md) thành đặc tả kỹ thuật sẵn sàng để đội Backend và Frontend triển khai song song mà không cần hỏi lại.

---

## 1. Cách đọc bộ Contract

| Thứ tự | File | Vai trò |
|---:|---|---|
| 1 | [DECISIONS.md](./DECISIONS.md) | Các quyết định kiến trúc giải quyết điểm mơ hồ/thiếu (`D-01`..`D-23`) |
| 2 | [domain/business-rules.yaml](./domain/business-rules.yaml) & [business-rules.md](./domain/business-rules.md) | `QT01–QT18`, hằng số thời gian/tiền, ma trận timer `UC23`, điểm tín nhiệm `UC24` |
| 3 | [domain/order-state-machine.yaml](./domain/order-state-machine.yaml) & [.mmd](./domain/order-state-machine.mmd) | Máy trạng thái `Order` (10 trạng thái, 22+1 chuyển trạng thái) + `Offer`, `Dispute`, `Payment`, `Listing` |
| 4 | [db/schema.sql](./db/schema.sql) & [seed.sql](./db/seed.sql) | DDL PostgreSQL 16 + PostGIS cho 18 thực thể, trigger bất biến, partial unique index và dữ liệu mẫu |
| 5 | [openapi/passbox.yaml](./openapi/passbox.yaml) | Đặc tả OpenAPI 3.1 đầy đủ 51 REST endpoint (`/v1`) |
| 6 | [asyncapi/ws-orders.yaml](./asyncapi/ws-orders.yaml) | Đặc tả AsyncAPI 2.6 cho STOMP WebSocket `/ws/orders` -> `/user/queue/orders` |
| 7 | [domain/money-test-vectors.json](./domain/money-test-vectors.json) | Bộ test vector Bảng 2.6 + các ca biên làm tròn, lưu kho chạm trần 20%, webhook lặp/trễ/sai tiền |
| 8 | [domain/escrow-service-contract.md](./domain/escrow-service-contract.md) | Đặc tả tiền/hậu điều kiện và tính nguyên tử của `EscrowService` |
| 9 | [typescript/](./typescript/) | `api-types.ts` (sinh tự động), `error-codes.ts`, `constants.ts`, `ws-events.ts` |
| 10 | [integration/](./integration/) | Interface stub `PaymentGateway`, `EkycProvider`, `MapProvider`, HMAC webhook & Prism mock |
| 11 | [roles-permissions.md](./roles-permissions.md) | Ma trận `Role × Endpoint × UC × Cổng web` |
| 12 | [TRACEABILITY.md](./TRACEABILITY.md) | Truy vết `FR -> UC -> Endpoint -> Bảng DB -> Test Vector` và kiểm tra độ phủ |

---

## 2. Thứ tự triển khai cho Backend (Java 21 + Spring Boot 3)

1. **Hạ tầng:** Dựng PostgreSQL 16 + PostGIS và MinIO bằng `docker compose up -d postgres minio`, nạp [schema.sql](./db/schema.sql) và [seed.sql](./db/seed.sql).
2. **Domain & Persistence:** Tạo Entity/Repository cho 18 bảng bám sát constraint (đặc biệt `Wallet`, `WalletTransaction` append-only, `Order` 6+1 cột hạn).
3. **Core Financial & Policy:** Triển khai `FeeService` + `EscrowService` đúng [escrow-service-contract.md](./domain/escrow-service-contract.md); viết JUnit test chạy toàn bộ [money-test-vectors.json](./domain/money-test-vectors.json).
4. **State Machines & Credit:** Triển khai chuyển trạng thái `Order`/`Offer`/`Dispute`/`Payment`/`Listing` đúng [order-state-machine.yaml](./domain/order-state-machine.yaml) (trả `409 INVALID_TRANSITION` khi sai thứ tự) và `CreditScoreService` (`UC24`).
5. **Security & Controllers:** Cấu hình JWT (access 15 phút, refresh 7 ngày), phân quyền 5 role theo [roles-permissions.md](./roles-permissions.md), và các REST Controller theo [passbox.yaml](./openapi/passbox.yaml) với mã lỗi `{ code, message, details }`.
6. **External Adapters, Scheduler & STOMP:** Cài đặt `PaymentGateway`, `EkycProvider`, `MapProvider` theo [integration/](./integration/), kiểm tra chữ ký HMAC `X-Signature`, `TimerService` (`UC23` quét mỗi phút), và STOMP `/ws/orders` -> `/user/queue/orders`.

---

## 3. Thứ tự triển khai cho Frontend (React + TypeScript + Vite + Leaflet)

1. **Sinh & import types:**
   ```bash
   cd contracts/typescript
   npm install
   npm run gen:types
   ```
   Import trực tiếp `api-types.ts`, `error-codes.ts`, `constants.ts`, `ws-events.ts` từ `@passbox/contracts`.
2. **Chạy Mock Server Prism khi Backend chưa xong:**
   ```bash
   docker compose up -d prism
   # Hoặc chạy trực tiếp:
   npx --yes @stoplight/prism-cli mock -h 0.0.0.0 -p 4010 contracts/openapi/passbox.yaml
   ```
   Xem chi tiết dùng header `Prefer` tại [integration/prism-mock.md](./integration/prism-mock.md).
3. **Dựng 3 cổng web (hoặc multi-route app) theo [roles-permissions.md](./roles-permissions.md):**
   - **User Web App:** Tìm kiếm bản đồ Leaflet + bán kính 3–5 km, thương lượng 3 lượt, checkout tách bạch 3 thành phần giá (`agreedPrice + platformFee + vat`), thanh toán QR/Ví, theo dõi STOMP `/user/queue/orders`, quét QR P2P, khiếu nại & đánh giá.
   - **Hub & Partner Portal:** Đăng ký Hub, quản lý nhân viên, camera quét mã đơn/mã nhận hàng, in tem nhiệt từ `/hub/orders/{id}/seal-label`, lập biên bản sự cố, xác nhận thu hồi hàng.
   - **Admin & Arbitrator Portal:** Duyệt Hub, cấu hình `FeePolicy`, quản lý trọng tài, phân xử tranh chấp & kháng nghị.

---

## 4. Quy ước đặt tên & Kiểu dữ liệu

- **Base URL:** `/v1`
- **JSON fields:** `camelCase` (`orderId`, `agreedPrice`, `paymentExpiresAt`)
- **Enum / Error codes / Events:** `UPPER_SNAKE_CASE` (`PENDING_PAYMENT`, `INVALID_TRANSITION`, `ORDER_ESCROWED`)
- **Database tables & columns:** `snake_case` (`wallet_transactions`, `available_balance`)
- **Tiền tệ:** Số nguyên VNĐ (`int64` / `BIGINT`), mọi phép nhân tỷ lệ làm tròn xuống (`floor`).
- **Thời gian:** ISO 8601 UTC (`2026-01-01T05:15:00Z` / `TIMESTAMPTZ`).

---

## 5. Quy trình thay đổi Contract

1. Mọi thay đổi API/DB/Rule phải tạo/cập nhật đề xuất quyết định trong [DECISIONS.md](./DECISIONS.md) (nếu phát sinh quyết định mới).
2. Sửa file gốc trước (`openapi/passbox.yaml`, `asyncapi/ws-orders.yaml`, `db/schema.sql`, `domain/*`).
3. Validate lại OpenAPI/AsyncAPI (`npx @redocly/cli lint contracts/openapi/passbox.yaml` và `npx @asyncapi/cli validate contracts/asyncapi/ws-orders.yaml`) đến khi 0 lỗi.
4. Chạy lại `npm run gen:types` trong `contracts/typescript/` để cập nhật `api-types.ts`.
5. Cập nhật [CHANGELOG.md](./CHANGELOG.md) và [TRACEABILITY.md](./TRACEABILITY.md).
