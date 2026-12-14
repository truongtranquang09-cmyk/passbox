# PassBox Contract Traceability & Coverage Matrix

Tài liệu này truy vết từ **Functional Requirement (`FR01–FR22`) -> Use Case (`UC01–UC26`) -> API / Dịch vụ nội bộ -> Bảng PostgreSQL -> Quy tắc nghiệp vụ (`QT01–QT18`) / Test Vector (`TV-01..TV-17`)**, đồng thời kiểm tra độ phủ toàn bộ trạng thái đơn và mã lỗi.

---

## 1. Ma trận truy vết `FR -> UC -> Endpoint -> Bảng DB -> Test Vector / Rule`

| FR | UC | Endpoint / Dịch vụ nội bộ | Bảng DB liên quan | Rule (`QT`) & Test Vector (`TV`) |
|---|---|---|---|---|
| `FR01` | `UC01` | `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh`, `POST /kyc/verify` | `users`, `wallets`, `credit_events` | `QT01`, `QT18` |
| `FR02` | `UC02` | `GET /wallet`, `POST /wallet/topups`, `GET /wallet/transactions`, `POST /payments/webhook` | `wallets`, `wallet_transactions`, `payments` | `QT01`, `QT10`, `QT18`, `TV-14`, `TV-15`, `TV-16` |
| `FR02` | `UC03` | `POST /wallet/withdrawals` | `wallets`, `wallet_transactions` | `QT01`, `QT10`, `QT18` |
| `FR02` | `UC22` | `POST /payments/webhook`, `POST /wallet/topups`, `POST /orders/{id}/payments`, `TimerService (TMR-02)` | `payments`, `wallets`, `wallet_transactions`, `orders` | `QT06`, `QT10`, `TV-14`, `TV-15`, `TV-16` |
| `FR03` | `UC04` | `GET /admin/policies`, `PUT /admin/policies` | `fee_policies` | `QT03`, `QT17`, `TV-01`, `TV-11` |
| `FR04` | `UC04`, `UC24` (nội bộ) | `GET/PUT /admin/policies`; nội bộ `CreditScoreService` | `fee_policies`, `users`, `credit_events` | `QT13`, `TV-01`, `TV-04`, `TV-06`, `TV-07`, `TV-08`, `TV-12` |
| `FR05` | `UC05` | `POST /listings`, `GET /users/me/listings`, `PUT /listings/{id}`, `DELETE /listings/{id}` | `listings` | `QT02`, `QT13`, `QT18` |
| `FR06` | `UC06` | `GET /listings`, `GET /listings/{id}`, `GET /hubs` | `listings`, `hubs`, `storage_slots` | `QT14` |
| `FR07` | `UC07`, `UC08` | `POST /wanted-requests`, `POST /wanted-requests/{id}/quotes` | `wanted_requests`, `offers`, `listings` | `QT01`, `QT05` |
| `FR08` | `UC09` | `POST /swaps` (`x-priority: COULD`) | `swap_requests`, `listings` | `QT01` (`D-18`) |
| `FR09` | `UC10` | `POST /hub-applications` | `hub_partners`, `users` | `QT14` |
| `FR10` | `UC11` | `GET /admin/hub-applications`, `POST /admin/hub-applications/{id}/decision` | `hub_partners`, `hubs`, `storage_slots` | `QT14` |
| `FR11` | `UC12` | `POST /listings/{id}/offers`, `GET /offers`, `POST /offers/{id}/respond`, `WS /ws/orders` | `offers`, `listings` | `QT05` |
| `FR12` | `UC13` | `POST /orders`, `GET /orders`, `GET /orders/{id}`, `POST /orders/{id}/payments`, `POST /orders/{id}/cancel`, `WS /ws/orders` | `orders`, `offers`, `listings`, `handovers`, `payments`, `wallets`, `wallet_transactions`, `fee_policies` | `QT03`, `QT04`, `QT06`, `QT07`, `QT12`, `TV-01`..`TV-03`, `TV-11`, `TV-14`..`TV-16` |
| `FR13` | `UC14` | `GET /hub/orders`, `POST /uploads`, `POST /hub/orders/{id}/check-in`, `GET /hub/orders/{id}/seal-label`, `POST /hub/orders/{id}/reject-checkin`, `WS /ws/orders` | `orders`, `handovers`, `storage_slots`, `evidences`, `disputes` | `QT08`, `QT14`, `QT15`, `TV-04`, `TV-10` |
| `FR14` | `UC15` | `GET /orders/{id}/pickup-code`, `POST /hub/pickups/verify`, `POST /orders/{id}/accept`, `POST /orders/{id}/reject`, `WS /ws/orders` | `orders`, `handovers`, `storage_slots`, `disputes`, `evidences` | `QT09`, `QT10`, `QT11`, `TV-01`, `TV-06` |
| `FR15` | `UC16` | `GET /orders/{id}/handover/qr`, `POST /orders/{id}/handover/scan`, `WS /ws/orders` | `orders`, `handovers`, `wallets`, `wallet_transactions` | `QT10`, `QT12`, `TV-02`, `TV-05` |
| `FR16` | `UC17` (dùng chung nội bộ) | Gọi từ `acceptOrder`, `scanP2pHandoverQr`, `TimerService` | `orders`, `listings`, `wallets`, `wallet_transactions`, `credit_events` | `QT03`, `QT10`, `QT11`, `QT17`, `TV-01`, `TV-02`, `TV-11`, `TV-17` |
| `FR17` | `UC23` (nội bộ) | `TimerService` (không mở API công khai; `TMR-01..TMR-12`) | `orders`, `offers`, `payments`, `disputes`, `listings`, `wallets`, `wallet_transactions`, `credit_events` | `QT05`, `QT06`, `QT08`, `QT09`, `QT11`, `QT12`, `QT16`, `TV-03`..`TV-06`, `TV-12`, `TV-17` |
| `FR18` | `UC18`, `UC19` | `POST /uploads`, `POST /orders/{id}/disputes`, `POST /hub/orders/{id}/incident-report`, `POST /disputes/{id}/evidence`, `WS /ws/orders` | `disputes`, `evidences`, `orders`, `storage_slots` | `QT11`, `QT15`, `QT16`, `TV-07`..`TV-10`, `TV-17` |
| `FR19` | `UC20` | `GET /admin/disputes`, `GET /admin/disputes/{id}`, `POST /admin/disputes/{id}/request-evidence`, `POST /admin/disputes/{id}/decision`, `POST /disputes/{id}/appeal`, `WS /ws/orders` | `disputes`, `evidences`, `orders`, `wallets`, `wallet_transactions`, `credit_events` | `QT10`, `QT15`, `QT16`, `TV-07`, `TV-08`, `TV-09`, `TV-10`, `TV-13`, `TV-17` |
| `FR20` | `UC21` | `POST /orders/{id}/reviews` | `reviews`, `orders` | `QT13` |
| `FR21` | `UC26` | `POST /partner/hubs/{id}/staff`, `DELETE /partner/hubs/{id}/staff`, `POST /admin/arbitrators`, `DELETE /admin/arbitrators` | `users`, `hubs` | `QT14` |
| `FR22` | `UC25` | `POST /hub/orders/{id}/return-to-seller`, `WS /ws/orders` | `orders`, `handovers`, `storage_slots`, `wallets`, `wallet_transactions` | `QT09`, `QT17`, `TV-06`, `TV-12` |

---

## 2. Kiểm tra độ phủ danh mục chuẩn

### 2.1. Functional Requirements (`FR01–FR22`)
- **Đã phủ:** `FR01` đến `FR22` (22/22 FR xuất hiện trong ma trận truy vết và ánh xạ tới OpenAPI/internal service/DB).

### 2.2. Use Cases (`UC01–UC26`)
- **23 UC có API công khai / STOMP:** `UC01`, `UC02`, `UC03`, `UC04`, `UC05`, `UC06`, `UC07`, `UC08`, `UC09`, `UC10`, `UC11`, `UC12`, `UC13`, `UC14`, `UC15`, `UC16`, `UC18`, `UC19`, `UC20`, `UC21`, `UC22` (webhook + đối soát), `UC25`, `UC26`.
- **3 UC nội bộ (không mở API công khai):** `UC17` (dùng chung), `UC23` (`TimerService`), `UC24` (`CreditScoreService`) — đã đặc tả đầy đủ trong `business-rules.yaml`, `order-state-machine.yaml`, `escrow-service-contract.md`.
- **Tổng độ phủ:** `26/26 UC`.

### 2.3. Quy tắc nghiệp vụ (`QT01–QT18`)
- **Đã phủ:** `18/18` quy tắc trong [business-rules.yaml](./domain/business-rules.yaml) và [business-rules.md](./domain/business-rules.md).

### 2.4. Trạng thái đơn hàng (`OrderStatus` — 10 trạng thái Bảng 4.6)
- `PENDING_PAYMENT`, `ESCROWED`, `STORED`, `INSPECTING`, `HOLDING`, `DISPUTED`, `RETURNING`, `COMPLETED`, `REFUNDED`, `CANCELLED` -> **10/10 trạng thái** có mặt trong `schema.sql`, `passbox.yaml`, `order-state-machine.yaml`, `order-state-machine.mmd`, `ws-events.ts`.

### 2.5. Mã lỗi API (Bảng 5.6 — 18 mã lỗi)
- `VALIDATION_ERROR`, `UNAUTHORIZED`, `INVALID_SIGNATURE`, `FORBIDDEN`, `KYC_REQUIRED`, `NOT_FOUND`, `LISTING_RESERVED`, `OFFER_EXPIRED`, `INVALID_TRANSITION`, `DEADLINE_PASSED`, `DUPLICATE`, `DISPUTE_CLOSED`, `P2P_NOT_ALLOWED`, `HIGH_VALUE_RESTRICTED`, `INSUFFICIENT_BALANCE`, `ITEM_NOT_AT_HUB`, `GATEWAY_ERROR`, `INTERNAL_ERROR` -> **18/18 mã lỗi** có mặt trong `passbox.yaml` (`ErrorCode` enum + responses) và `error-codes.ts`.

---

## 3. Các mục chưa phủ hết hoặc để mở theo tài liệu gốc

1. **`FR08` / `UC09` (`POST /swaps` — Trao đổi bù trừ chênh lệch):** Tài liệu gốc (Bảng 2.8, Mục Kết luận trang 54) xếp ở mức ưu tiên `Could` và ghi rõ *"chưa được đặc tả chi tiết"*. Do đó contract mới dừng ở thực thể `swap_requests`, endpoint khởi tạo `POST /swaps` (`x-priority: COULD`, `x-decision: D-18`) và chưa sinh API phản hồi/ký quỹ riêng cho swap hay test vector tiền cho swap.
2. **Test vector tiền (`money-test-vectors.json`) cho các UC không phát sinh chia tiền:** `UC01`, `UC05`, `UC06`, `UC07`, `UC08`, `UC10`, `UC11`, `UC12`, `UC21`, `UC26` không tạo chuyển dịch tiền trong ví ký quỹ nên không có test vector trong `money-test-vectors.json` (chỉ kiểm tra qua validation/state machine/permissions).
3. **Danh mục hàng cấm (`QT18`) & Hạn mức AML ngày:** Danh mục từ khóa/loại hàng cấm cụ thể và hạn mức VND/ngày phụ thuộc cấu hình đối tác thanh toán & chính sách vận hành thực tế (`NFR09`), chưa cố định danh sách tĩnh trong tài liệu gốc.
