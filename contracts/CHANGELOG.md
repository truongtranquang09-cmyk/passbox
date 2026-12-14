# PassBox Contracts Changelog

Mọi thay đổi đối với bộ contract trong `/contracts` được ghi nhận tại đây theo Semantic Versioning.

## [v0.2.0] - 2026-12-14

### Added
- `OfferStatus.CONSUMED` (D-24): Offer đã sinh Order chuyển sang `CONSUMED` trong cùng transaction, giải phóng
  `uq_offers_one_accepted_per_listing` để tin đăng có thể thương lượng lại sau khi đơn kết thúc.
- AsyncAPI `PICKUP_READY`: `pickupCode` chỉ gửi cho người mua; bản gửi người bán lược bỏ trường này.
- OpenAPI (D-25): `GET /offers`, `GET /orders`, `GET /users/me/listings`, `GET /hub/orders`,
  `GET /orders/{id}/pickup-code` cùng schema `OfferPage`, `OrderPage`, `PickupCodeResponse`.
- AsyncAPI (D-25): sự kiện `OFFER_RECEIVED`, `OFFER_RESPONDED`, `ORDER_CREATED` và payload tương ứng.
- OpenAPI (D-26): `POST /uploads` (multipart, MinIO) cho ảnh ≤ 5 MB và video ≤ 25 MB, schema `UploadResponse`.

### Changed
- `contracts/db/schema.sql`: CHECK constraint `offers.status` bổ sung `CONSUMED`.
- `contracts/domain/order-state-machine.yaml`: trạng thái cuối `CONSUMED` và chuyển `ACCEPTED -> CONSUMED` khi tạo Order.
- `contracts/openapi/passbox.yaml`: enum `OfferStatus` bổ sung `CONSUMED` kèm mô tả.
- `contracts/roles-permissions.md`, `contracts/TRACEABILITY.md`: bổ sung 5 endpoint chỉ đọc và ánh xạ FR/UC.

## [v0.1.0] - 2026-12-09

### Added
- `contracts/DECISIONS.md`: Ghi nhận 23 quyết định thiết kế (`D-01`..`D-23`) giải quyết các điểm mơ hồ/thiếu từ `docs/PassBox_Analysis_Design.md`.
- `contracts/domain/business-rules.yaml` & `business-rules.md`: Đặc tả có cấu trúc `QT01–QT18`, bảng hằng số thời gian/tiền, ma trận timer `TMR-01..TMR-12` (`UC23`), và quy tắc điểm tín nhiệm (`UC24`).
- `contracts/domain/order-state-machine.yaml` & `order-state-machine.mmd`: Máy trạng thái `Order` (10 trạng thái, 22 chuyển trạng thái chuẩn + 1 chuyển trạng thái suy ra `HUB_INCIDENT_REPORTED`), kèm state machine cho `Offer`, `Dispute`, `Payment`, `Listing`.
- `contracts/db/schema.sql` & `seed.sql`: Schema PostgreSQL 16 + PostGIS cho 18 thực thể, trigger chặn sửa/xóa `wallet_transactions`, các partial unique index bảo vệ toàn vẹn, GiST index cho `listings.location` và `hubs.location`, cùng dữ liệu mẫu cho 5 role, `HUB-0007`, `LST-0001..0003`, `OFR-0031`.
- `contracts/openapi/passbox.yaml`: Đặc tả OpenAPI 3.1 cho toàn bộ 51 REST endpoint (`/v1`), `Idempotency-Key`, HMAC `X-Signature`, phân trang `page/size/totalElements`, và đủ 18 mã lỗi Bảng 5.6.
- `contracts/asyncapi/ws-orders.yaml`: Đặc tả AsyncAPI 2.6 cho STOMP `/ws/orders` -> `/user/queue/orders` với `ORDER_ESCROWED`, `PICKUP_READY` và 9 sự kiện suy ra (`x-derived: true`).
- `contracts/domain/money-test-vectors.json`: 17 test vector bao phủ toàn bộ Bảng 2.6 và các ca biên làm tròn VAT, trần lưu kho 20%, hoàn một phần, webhook lặp/trễ/sai số tiền.
- `contracts/domain/escrow-service-contract.md`: Đặc tả tiền điều kiện, hậu điều kiện, tính nguyên tử, idempotency và `WalletTransaction` cho `EscrowService`.
- `contracts/typescript/`: `package.json` (`gen:types`), `api-types.ts` (sinh từ `openapi-typescript`), `error-codes.ts`, `constants.ts`, `ws-events.ts`.
- `contracts/integration/`: Java interface stub (`PaymentGateway`, `EkycProvider`, `MapProvider`), `webhook-payload.schema.json`, hướng dẫn ký HMAC-SHA256 và mock server Prism.
- `contracts/roles-permissions.md`: Ma trận phân quyền chi tiết `Role × Endpoint × UC × Cổng`.
- `contracts/TRACEABILITY.md`: Ma trận truy vết đầy đủ và kiểm tra độ phủ `FR01–FR22`, `UC01–UC26`, `QT01–QT18`, mã lỗi và trạng thái đơn.
