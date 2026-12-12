# PassBox Backend — Tài liệu Tổng kết Chức năng & Đặc tả Input của Code

Tài liệu này tổng hợp toàn bộ phần **Backend** đã triển khai trong thư mục `backend/` bám sát 100% bộ hợp đồng `/contracts` (Single Source of Truth), đồng thời **chỉ rõ toàn bộ Input của code** ở mọi tầng (Cấu hình môi trường, Dữ liệu CSDL, 51 REST API Endpoints, WebSocket STOMP, Core Domain Services, External Adapters, và Bộ Test tự động) phục vụ báo cáo & bảo vệ đồ án.

---

## 1. Tổng quan Kiến trúc & Công nghệ đã triển khai

- **Ngôn ngữ & Framework:** Java 21 (chạy tương thích JDK 21 & JDK 25), Spring Boot `3.5.16`, Spring Data JPA, Spring Security (JWT Stateless), Spring WebSocket (STOMP), Spring Scheduler, Spring Validation, Springdoc OpenAPI UI (`/swagger-ui.html`).
- **Build tool:** Maven Wrapper (`mvnw` / `mvnw.cmd` — chạy trực tiếp không cần cài sẵn Maven).
- **Cơ sở dữ liệu:** PostgreSQL 16 + PostGIS (`contracts/db/schema.sql`, `contracts/db/seed.sql`) cho môi trường chạy thật (`docker compose up -d postgres minio`); và H2 PostgreSQL-mode kèm hàm PostGIS (`ST_AsText`, `ST_GeogFromText`, `ST_DWithin`, `ST_Distance`) cho bộ test tự động (`application-test.yml`).
- **Kiến trúc phân tầng (`backend/src/main/java/com/passbox/`):**
  - `common/` — Chuẩn hóa 18 mã lỗi (`ErrorCode`, `ErrorResponse { code, message, details }`, `ApiException`, `GlobalExceptionHandler`), `IdGenerator`, `GeoUtils`, `PageResponse`, `OpenApiConfig`.
  - `config/` — `PassBoxProperties`, `AppConfig` (`Clock` UTC, `@EnableScheduling` có thể tắt trong test).
  - `domain/enums/` — Toàn bộ 26 enum chuẩn hóa `UPPER_SNAKE_CASE`.
  - `domain/entity/` — Đầy đủ **18 JPA Entity** khớp 1-1 với 18 bảng trong `contracts/db/schema.sql` (`FeePolicy`, `HubPartner`, `Hub`, `User`, `Wallet`, `WalletTransaction` `@Immutable`, `Listing`, `WantedRequest`, `Offer`, `SwapRequest`, `Order` đủ 6+1 cột hạn, `StorageSlot`, `Handover`, `Payment`, `Dispute`, `Evidence`, `Review`, `CreditEvent` `@Immutable`).
  - `domain/statemachine/` — **5 Máy trạng thái** (`OrderStateMachine`, `OfferStateMachine`, `DisputeStateMachine`, `PaymentStateMachine`, `ListingStateMachine`) chặn mọi chuyển trạng thái sai bằng `409 INVALID_TRANSITION`.
  - `repository/` — **18 Spring Data JPA Repository**, bao gồm khóa bi quan `SELECT ... FOR UPDATE` (`PESSIMISTIC_WRITE`) chống deadlock/race-condition và truy vấn không gian PostGIS `ST_DWithin`/`ST_Distance`.
  - `security/` — `JwtService` (access token 15 phút, refresh token 7 ngày theo `D-06`), `JwtAuthenticationFilter`, `SecurityConfig` (RBAC 5 vai trò + resource-level ownership), `DevSeedPasswordInitializer` (tự chuyển placeholder hash trong `seed.sql` sang BCrypt của `PassBox@2026` khi chạy dev).
  - `websocket/` — `WebSocketConfig` (STOMP `/ws/orders`, xác thực JWT khi `CONNECT`) & `OrderNotificationService` (đẩy 11 loại sự kiện thời gian thực tới `/user/queue/orders`).
  - `integration/` — Adapter đúng chuẩn interface hợp đồng: `PaymentGateway` (`MockVietQrPaymentGateway` có xác thực chữ ký HMAC-SHA256 constant-time), `EkycProvider` (`MockEkycProvider`), `MapProvider` (`MockMapProvider`).
  - `service/` — Core Engines (`FeeService`, `EscrowService` — **Single Point of Money**, `CreditScoreService`) và các Application Services cho 6 phân hệ.
  - `controller/` — **51 REST API Endpoints** dưới prefix `/v1`.
  - `scheduler/` — `TimerService` (`UC23`) quét định kỳ xử lý đủ **12 bộ đếm thời gian (`TMR-01`..`TMR-12`)**.

---

## 2. Danh sách Chức năng đã hoàn thiện (6 Phân hệ & 26 Use Cases)

| Phân hệ | Use Case | Chức năng chính đã cài đặt |
|---|---|---|
| **1. Identity, Wallet & Policy** | `UC01–UC04` | Đăng ký (`USER`/`PARTNER`, khởi tạo ví 0 VNĐ và `creditScore = 80`), Đăng nhập, Refresh JWT (`15p` / `7d`), xác thực eKYC (chặn `403 KYC_REQUIRED` theo `QT01`), xem số dư 2 ngăn (`availableBalance`, `holdingBalance`), nạp ví VietQR, rút tiền kèm hạn mức ngày (`QT18`), lịch sử biến động ví bất biến (append-only), Admin xem/cập nhật `FeePolicy`. |
| **2. Listings & Requests** | `UC05–UC09` | Đăng/sửa/đóng tin bán (bắt buộc `serialOrImei` cho đồ điện tử `QT02`, chặn giá `> 1.000.000` nếu `< 50` điểm `QT13`, chặn sửa/đóng khi đang có đơn `409 LISTING_RESERVED`), tìm kiếm theo bán kính PostGIS (mặc định 3 km, tối đa 5 km) + danh mục + từ khóa, tạo tin tìm mua (`WantedRequest`), chào giá (`Quote`), đề nghị trao đổi bù trừ (`SwapRequest` - `COULD`). |
| **3. Partners & Hub Network** | `UC10–UC11`, `UC26` | Tìm kiếm Trạm Hub `ACTIVE` gần vị trí (lọc theo ngăn trống `sizeClass`), đối tác nộp hồ sơ đăng ký Hub kèm `slotSpecs`, Admin duyệt tự động sinh `Hub` + hàng loạt `StorageSlot` (`S/M/L`), Partner tạo/khóa tài khoản nhân viên `HUB_STAFF`, Admin tạo/khóa `ARBITRATOR`. |
| **4. Negotiation & Escrow** | `UC12–UC13`, `UC22` | Thương lượng giá `Offer` (hiệu lực 24h, tối đa 3 lượt/bên `QT05`, `ACCEPT`/`DECLINE`/`COUNTER`, hạn 2h đặt hàng sau `ACCEPT`), tạo đơn hàng với `Idempotency-Key` tách bạch 3 thành phần giá (`agreedPrice + platformFee + vat = totalAmount` làm tròn xuống `floor` bằng `BigDecimal`), thanh toán ngay bằng `WALLET` (`200`) hoặc tạo VietQR (`201`), hủy đơn khi `PENDING_PAYMENT`, xử lý Webhook HMAC-SHA256 (`X-Signature`, chống trùng lặp `duplicate: true`, nạp vào ví khả dụng nếu trễ/sai tiền `credited: "WALLET"`). |
| **5. Urban Handover** | `UC14–UC17`, `UC25` | Hub check-in (kiểm tra hạn 24h, khớp kích thước ngăn, chiếm `StorageSlot`, lưu ảnh `CHECKIN_PHOTO`, sinh `sealCode` & `pickupCode` 6 số, bắn WS `PICKUP_READY`), lấy tem niêm phong HTML in nhiệt (`seal-label`), từ chối check-in lập biên bản chuyển `DISPUTED`, xác thực `pickupCode` giải phóng ngăn & chuyển `INSPECTING` (15p thử + 5p quyết định), người mua `accept` (đồ điện tử qua Hub -> `HOLDING` 24h; hàng thường -> `COMPLETED` giải ngân ngay + chia 40% phí cho Hub + `+5` điểm mỗi bên) hoặc `reject` (`DISPUTED`), bàn giao P2P bằng mã QR một lần (chặn nếu `< 50` điểm `422 P2P_NOT_ALLOWED`), thu hồi hàng quá hạn 48h & tất toán phí lưu kho (`10.000/ngày`, tối đa 3 ngày, trần 20% giá hàng). |
| **6. Disputes, Reviews & Timers** | `UC18–UC21`, `UC23–UC24` | Khiếu nại lỗi ẩn 24h cho đồ điện tử qua Hub (`AWAITING_RETURN`, hạn 24h mang hàng về Hub), biên bản sự cố Hub (`BUYER_REJECT_INSPECTION`, `HIDDEN_DEFECT_RETURN_RECEIVED`, `HUB_LOST_OR_DAMAGED`), bổ sung bằng chứng (`Evidence`), Trọng tài yêu cầu bằng chứng (`AWAITING_EVIDENCE`), ra phán quyết (`REFUND_BUYER`, `RELEASE_SELLER`, `PARTIAL_REFUND`, chặn `422 ITEM_NOT_AT_HUB` nếu hàng chưa về Hub), kháng nghị 1 lần trong 48h (`APPEALED`, bắt buộc Admin/Trọng tài khác ra phán quyết cuối thực thi ngay), đánh giá 1–5 sao sau `COMPLETED`, và `TimerService` xử lý đủ 12 mốc thời hạn `TMR-01`..`TMR-12`. |

---

## 3. CHỈ RÕ TOÀN BỘ INPUT CỦA CODE (Theo yêu cầu giảng viên)

Toàn bộ đầu vào (Input) của chương trình Backend được phân thành **6 nhóm rõ ràng**:

### 3.1. Input Nhóm 1 — Biến môi trường & Cấu hình (`application.yml`)

File: `backend/src/main/resources/application.yml`

| Tên biến môi trường / Key | Kiểu dữ liệu | Giá trị mặc định (Dev) | Ý nghĩa / Ràng buộc |
|---|---|---|---|
| `SERVER_PORT` (`server.port`) | `int` | `8080` | Cổng HTTP & WebSocket của Backend |
| `DB_URL` (`spring.datasource.url`) | `String` | `jdbc:postgresql://localhost:5432/passbox` | Chuỗi kết nối PostgreSQL 16 + PostGIS |
| `DB_USER` (`spring.datasource.username`) | `String` | `passbox` | Tài khoản kết nối CSDL |
| `DB_PASSWORD` (`spring.datasource.password`) | `String` | `passbox_dev_password` | Mật khẩu kết nối CSDL |
| `PASSBOX_JWT_SECRET` | `String` (>= 32 bytes) | `passbox-dev-jwt-secret-key-...` | Khóa bí mật ký HMAC-SHA256 cho JWT Access/Refresh |
| `PASSBOX_WEBHOOK_SECRET` | `String` | `passbox-dev-webhook-secret` | Khóa bí mật kiểm tra chữ ký HMAC `X-Signature` từ cổng thanh toán |
| `PASSBOX_TIMER_ENABLED` | `boolean` | `true` (`false` trong test) | Bật/tắt chạy nền `TimerService` (`UC23`) |
| `PASSBOX_TIMER_SCAN_MS` | `long` (ms) | `60000` (1 phút) | Chu kỳ quét các mốc quá hạn `TMR-01..TMR-12` |
| `PASSBOX_DAILY_TOPUP_LIMIT_VND` | `long` (VNĐ) | `50000000` | Hạn mức nạp ví tối đa mỗi ngày (`QT18`) |
| `PASSBOX_DAILY_WITHDRAW_LIMIT_VND` | `long` (VNĐ) | `50000000` | Hạn mức rút ví tối đa mỗi ngày (`QT18`) |
| `PASSBOX_FIX_SEED_PASSWORDS` | `boolean` | `true` | Tự chuyển password placeholder trong `seed.sql` sang BCrypt `"PassBox@2026"` |
| `MINIO_ENDPOINT`, `MINIO_BUCKET`, `MINIO_ACCESS_KEY`, `MINIO_SECRET_KEY` | `String` | `http://localhost:9000`, `passbox`, ... | Cấu hình kho lưu trữ ảnh/video bằng chứng MinIO S3 |

---

### 3.2. Input Nhóm 2 — Dữ liệu khởi tạo CSDL (`contracts/db/schema.sql` & `seed.sql`)

Khi chạy `docker compose up -d postgres`, PostgreSQL tự nạp 2 file đầu vào:
1. `contracts/db/schema.sql`: DDL tạo 18 bảng, PostGIS GiST index, trigger chặn `UPDATE/DELETE` trên `wallet_transactions`, các partial unique index (`uq_orders_one_active_per_listing`, `uq_payments_one_paid_per_order`, `uq_offers_one_accepted_per_listing`).
2. `contracts/db/seed.sql`: Dữ liệu mẫu đầu vào sẵn có:
   - `FeePolicy` `POL-DEFAULT-001`: `feeRate = 0.05`, `vatRate = 0.08`, `hubShareRate = 0.40`, `storageFeePerDay = 10000`, `storageFeeCapRate = 0.20`, `minScore = 50`, `highValueLimit = 1000000`.
   - Ví nền tảng `WLT-PLATFORM` (`ownerType = PLATFORM`).
   - 7 tài khoản demo (mật khẩu chung `PassBox@2026`):
     - `0901000001` (`ADMIN`), `0901000002` (`ARBITRATOR`), `0901000003` (`PARTNER` — chủ `HUB-0007`), `0901000004` (`USER` Buyer, số dư ví sẵn `1.000.000 VNĐ`), `0901000005` (`USER` Seller), `0901000006` (`USER` chưa eKYC), `0901000007` (`HUB_STAFF` thuộc `HUB-0007`).
   - Trạm `HUB-0007` (Bách Khoa - Tạ Quang Bửu, tọa độ `21.0045, 105.8431`) với 4 ngăn `S-01 (S)`, `A-12 (M)`, `M-02 (M)`, `L-01 (L)`.
   - 3 tin đăng mẫu (`LST-0001` 300k `ELECTRONICS`, `LST-0002` 8.5M `PHONES`, `LST-0003` 650k `HOME_APPLIANCES`) và 1 Offer `OFR-0031` (`ACCEPTED`, giá `300.000 VNĐ`).

---

### 3.3. Input Nhóm 3 — Chi tiết Input của toàn bộ 51 REST API Endpoints (`/v1`)

> **Quy ước chung cho mọi API có bảo mật:** Header `Authorization: Bearer <accessToken>` (trừ các endpoint `PUBLIC` và `/v1/payments/webhook`).

#### A. Phân hệ 1 — Identity, Wallet & Policy (10 endpoints)

| # | Method & Path | Role | Headers / Query / Path Params | Request Body JSON (Trường, Kiểu, Ràng buộc) |
|---:|---|---|---|---|
| 1 | `POST /v1/auth/register` | `PUBLIC` | — | `fullName` (`String`, 2..255), `phone` (`String`, regex `^0[0-9]{9,10}$`), `password` (`String`, min 8), `role` (`USER\|PARTNER`, mặc định `USER`) |
| 2 | `POST /v1/auth/login` | `PUBLIC` | — | `phone` (`String`, not blank), `password` (`String`, not blank) |
| 3 | `POST /v1/auth/refresh` | `PUBLIC` | — | `refreshToken` (`String`, not blank) |
| 4 | `POST /v1/kyc/verify` | `USER, PARTNER` | `Authorization` | `cccdNumber` (`String`, đúng 12 chữ số `^[0-9]{12}$`), `phone` (`String`), `frontImageUrl` (`String?`), `selfieImageUrl` (`String?`) |
| 5 | `GET /v1/wallet` | `USER, PARTNER` | `Authorization` | *(Không có body)* |
| 6 | `POST /v1/wallet/topups` | `USER` | `Authorization`, `Idempotency-Key` (8..128 ký tự) | `amount` (`long`, `>= 10000`) |
| 7 | `POST /v1/wallet/withdrawals` | `USER, PARTNER` | `Authorization` | `amount` (`long`, `>= 10000`), `bankCode` (`String`), `bankAccountNumber` (`String`), `bankAccountName` (`String`) |
| 8 | `GET /v1/wallet/transactions` | `USER, PARTNER` | `Authorization`; Query: `page` (`int`, mặc định `0`), `size` (`int`, 1..100, mặc định `20`) | *(Không có body)* |
| 9 | `GET /v1/admin/policies` | `ADMIN` | `Authorization` | *(Không có body)* |
| 10 | `PUT /v1/admin/policies` | `ADMIN` | `Authorization` | `feeRate` (`BigDecimal`, 0..1), `vatRate` (`BigDecimal`, 0..1), `hubShareRate` (`BigDecimal`, 0..1), `storageFeePerDay` (`long >= 0`), `storageFeeCapRate` (`BigDecimal`, 0..1), `minScore` (`int >= 0`), `highValueLimit` (`long >= 0`) |

#### B. Phân hệ 2 — Listings & Requests (8 endpoints)

| # | Method & Path | Role | Headers / Query / Path Params | Request Body JSON (Trường, Kiểu, Ràng buộc) |
|---:|---|---|---|---|
| 11 | `POST /v1/listings` | `USER` | `Authorization` | `category` (`ELECTRONICS\|COMPUTERS\|PHONES\|HOME_APPLIANCES\|FASHION\|OTHER`), `title` (`String`, 5..255), `description` (`String?`), `price` (`long >= 1000`), `wearPercent` (`int`, 0..100), `serialOrImei` (`String?`, bắt buộc nếu đồ điện tử), `accessories` (`String`), `sizeClass` (`S\|M\|L`), `videoUrl` (`String`), `imageUrls` (`List<String>?`), `location` (`{ lat: -90..90, lng: -180..180 }`) |
| 12 | `GET /v1/listings` | `PUBLIC, USER` | Query: `lat` (`double`, bắt buộc), `lng` (`double`, bắt buộc), `radiusKm` (`double`, 0.1..5, mặc định `3`), `category` (`ListingCategory?`), `q` (`String?`), `page` (`int`), `size` (`int`) | *(Không có body)* |
| 13 | `GET /v1/listings/{id}` | `PUBLIC, USER` | Path: `id` (`listingId`) | *(Không có body)* |
| 14 | `PUT /v1/listings/{id}` | `USER` | `Authorization`; Path: `id` (`listingId`) | Các trường tùy chọn cần cập nhật: `title`, `description`, `price` (`>= 1000`), `wearPercent` (`0..100`), `serialOrImei`, `accessories`, `sizeClass`, `videoUrl`, `imageUrls` |
| 15 | `DELETE /v1/listings/{id}` | `USER` | `Authorization`; Path: `id` (`listingId`) | *(Không có body)* |
| 16 | `POST /v1/wanted-requests` | `USER` | `Authorization` | `category` (`ListingCategory`), `title` (`String`), `specs` (`String`), `budget` (`long >= 1000`), `location` (`{ lat, lng }?`) |
| 17 | `POST /v1/wanted-requests/{id}/quotes` | `USER` | `Authorization`; Path: `id` (`requestId`) | `listingId` (`String`), `price` (`long >= 1000`) |
| 18 | `POST /v1/swaps` | `USER` | `Authorization` | `offeredListingId` (`String`), `targetListingId` (`String`, khác `offeredListingId`), `topUpAmount` (`long >= 0`) |

#### C. Phân hệ 3 — Partners & Hub Network (8 endpoints)

| # | Method & Path | Role | Headers / Query / Path Params | Request Body JSON (Trường, Kiểu, Ràng buộc) |
|---:|---|---|---|---|
| 19 | `GET /v1/hubs` | `PUBLIC, USER` | Query: `lat` (`double`), `lng` (`double`), `radiusKm` (`double`, `<= 5`, mặc định `3`), `sizeClass` (`S\|M\|L?`), `page`, `size` | *(Không có body)* |
| 20 | `POST /v1/hub-applications` | `PARTNER` | `Authorization` | `organizationName`, `hubName`, `address`, `location` (`{ lat, lng }`), `facilities` (`List<String>`, không rỗng), `openingHours`, `photos` (`List<String>`, không rỗng), `slotSpecs` (`List<{ size: S\|M\|L, count: >=1 }>`) |
| 21 | `GET /v1/admin/hub-applications` | `ADMIN` | `Authorization`; Query: `status` (`PENDING\|APPROVED\|REJECTED?`), `page`, `size` | *(Không có body)* |
| 22 | `POST /v1/admin/hub-applications/{id}/decision` | `ADMIN` | `Authorization`; Path: `id` (`partnerId`) | `decision` (`APPROVE\|REJECT`), `rejectReason` (`String?`, bắt buộc nếu `REJECT`) |
| 23 | `POST /v1/partner/hubs/{id}/staff` | `PARTNER` | `Authorization`; Path: `id` (`hubId`) | `fullName` (`String`), `phone` (`^0[0-9]{9,10}$`), `password` (`min 8`) |
| 24 | `DELETE /v1/partner/hubs/{id}/staff` | `PARTNER` | `Authorization`; Path: `id` (`hubId`); Query: `userId` (`String`, bắt buộc) | *(Không có body)* |
| 25 | `POST /v1/admin/arbitrators` | `ADMIN` | `Authorization` | `fullName` (`String`), `phone` (`^0[0-9]{9,10}$`), `password` (`min 8`) |
| 26 | `DELETE /v1/admin/arbitrators` | `ADMIN` | `Authorization`; Query: `userId` (`String`, bắt buộc) | *(Không có body)* |

#### D. Phân hệ 4 — Negotiation & Escrow (7 endpoints)

| # | Method & Path | Role | Headers / Query / Path Params | Request Body JSON (Trường, Kiểu, Ràng buộc) |
|---:|---|---|---|---|
| 27 | `POST /v1/listings/{id}/offers` | `USER` | `Authorization`; Path: `id` (`listingId`) | `price` (`long >= 1000`) |
| 28 | `POST /v1/offers/{id}/respond` | `USER` | `Authorization`; Path: `id` (`offerId`) | `action` (`ACCEPT\|DECLINE\|COUNTER`), `counterPrice` (`long >= 1000`, bắt buộc nếu `COUNTER`) |
| 29 | `POST /v1/orders` | `USER` | `Authorization`, `Idempotency-Key` (8..128) | `offerId` (`String`), `handoverType` (`HUB\|P2P`), `hubId` (`String?`, bắt buộc nếu `HUB`) |
| 30 | `GET /v1/orders/{id}` | `USER, HUB_STAFF, ARBITRATOR, ADMIN` | `Authorization`; Path: `id` (`orderId`) | *(Không có body)* |
| 31 | `POST /v1/orders/{id}/payments` | `USER` | `Authorization`, `Idempotency-Key` (8..128); Path: `id` (`orderId`) | `method` (`QR\|WALLET`) |
| 32 | `POST /v1/orders/{id}/cancel` | `USER` | `Authorization`; Path: `id` (`orderId`) | *(Không có body)* |
| 33 | `POST /v1/payments/webhook` | `GATEWAY` | Header `X-Signature: sha256=<hex>` (HMAC-SHA256 trên raw body) | Raw UTF-8 JSON: `paymentId` (`String`), `status` (`PAID\|FAILED\|EXPIRED`), `amount` (`long?`), `transactionRef` (`String`) |

#### E. Phân hệ 5 — Urban Handover (9 endpoints)

| # | Method & Path | Role | Headers / Query / Path Params | Request Body JSON (Trường, Kiểu, Ràng buộc) |
|---:|---|---|---|---|
| 34 | `POST /v1/hub/orders/{id}/check-in` | `HUB_STAFF` | `Authorization`; Path: `id` (`orderId`) | `hubId` (`String`), `slotId` (`String`, nhận cả `slotId` lẫn `code` như `"A-12"`), `photos` (`List<String>`, min 1) |
| 35 | `GET /v1/hub/orders/{id}/seal-label` | `HUB_STAFF` | `Authorization`; Path: `id` (`orderId`) | *(Không có body)* |
| 36 | `POST /v1/hub/orders/{id}/reject-checkin` | `HUB_STAFF` | `Authorization`; Path: `id` (`orderId`) | `reason` (`String`, min 5), `photos` (`List<String>`, min 1) |
| 37 | `POST /v1/hub/pickups/verify` | `HUB_STAFF` | `Authorization` | `pickupCode` (`String`, 6 chữ số) |
| 38 | `POST /v1/orders/{id}/accept` | `USER` | `Authorization`; Path: `id` (`orderId`) | *(Không có body)* |
| 39 | `POST /v1/orders/{id}/reject` | `USER` | `Authorization`; Path: `id` (`orderId`) | `reason` (`String`, min 5), `evidenceUrls` (`List<String>?`) |
| 40 | `GET /v1/orders/{id}/handover/qr` | `USER` | `Authorization`; Path: `id` (`orderId`) | *(Không có body)* |
| 41 | `POST /v1/orders/{id}/handover/scan` | `USER` | `Authorization`; Path: `id` (`orderId`) | `qrToken` (`String`) |
| 42 | `POST /v1/hub/orders/{id}/return-to-seller` | `HUB_STAFF` | `Authorization`; Path: `id` (`orderId`) | *(Không có body)* |

#### F. Phân hệ 6 — Disputes & Reviews (9 endpoints)

| # | Method & Path | Role | Headers / Query / Path Params | Request Body JSON (Trường, Kiểu, Ràng buộc) |
|---:|---|---|---|---|
| 43 | `POST /v1/hub/orders/{id}/incident-report` | `HUB_STAFF` | `Authorization`; Path: `id` (`orderId`) | `incidentType` (`BUYER_REJECT_INSPECTION\|HIDDEN_DEFECT_RETURN_RECEIVED\|HUB_LOST_OR_DAMAGED`), `reason` (`String`, min 5), `photos` (`List<String>`, min 1) |
| 44 | `POST /v1/orders/{id}/disputes` | `USER` | `Authorization`; Path: `id` (`orderId`) | `reason` (`String`, min 5), `evidenceUrls` (`List<String>?`) |
| 45 | `POST /v1/disputes/{id}/evidence` | `USER, HUB_STAFF` | `Authorization`; Path: `id` (`disputeId`) | `type` (`HUB_REPORT\|CHECKIN_PHOTO\|BUYER_VIDEO\|CHAT_LOG\|PHOTO`), `url` (`String`), `note` (`String?`) |
| 46 | `GET /v1/admin/disputes` | `ARBITRATOR, ADMIN` | `Authorization`; Query: `status` (`DisputeStatus?`), `page`, `size` | *(Không có body)* |
| 47 | `GET /v1/admin/disputes/{id}` | `ARBITRATOR, ADMIN` | `Authorization`; Path: `id` (`disputeId`) | *(Không có body)* |
| 48 | `POST /v1/admin/disputes/{id}/request-evidence` | `ARBITRATOR, ADMIN` | `Authorization`; Path: `id` (`disputeId`) | `note` (`String`, min 5) |
| 49 | `POST /v1/admin/disputes/{id}/decision` | `ARBITRATOR, ADMIN` | `Authorization`; Path: `id` (`disputeId`) | `decision` (`REFUND_BUYER\|RELEASE_SELLER\|PARTIAL_REFUND`), `refundAmount` (`long?`, bắt buộc `0 < x < agreedPrice` khi `PARTIAL_REFUND`), `reason` (`String`, min 5), `penalizedParty` (`SELLER\|BUYER\|HUB\|NONE`) |
| 50 | `POST /v1/disputes/{id}/appeal` | `USER` | `Authorization`; Path: `id` (`disputeId`) | `reason` (`String`, min 10) |
| 51 | `POST /v1/orders/{id}/reviews` | `USER` | `Authorization`; Path: `id` (`orderId`) | `stars` (`int`, 1..5), `comment` (`String?`) |

---

### 3.4. Input Nhóm 4 — WebSocket STOMP (`/ws/orders`)

- **Endpoint kết nối:** `ws://localhost:8080/ws/orders`
- **Input khi `CONNECT`:** STOMP native header `Authorization: Bearer <accessToken>`
- **Input khi `SUBSCRIBE`:** Destination `/user/queue/orders`
- **Output server đẩy xuống:** 11 sự kiện JSON (`ORDER_ESCROWED`, `PICKUP_READY`, `ORDER_INSPECTING`, `ORDER_HOLDING`, `ORDER_COMPLETED`, `ORDER_CANCELLED`, `ORDER_RETURNING`, `ORDER_DISPUTED`, `ORDER_REFUNDED`, `DISPUTE_DECIDED`, `DISPUTE_APPEALED`).

---

### 3.5. Input Nhóm 5 — Input của các Core Domain Services & External Adapters

| Lớp Service / Adapter | Phương thức chính | Danh sách Input (Tham số đầu vào) |
|---|---|---|
| `FeeService` | `calculateOrderFees` | `(long agreedPrice, FeePolicy policy)` |
| `FeeService` | `calculateReturnSettlement` | `(long agreedPrice, long platformFee, long vat, int overdueDays, FeePolicy policy)` |
| `FeeService` | `calculatePartialRefundSettlement` | `(long agreedPrice, long platformFee, long vat, long refundAmount, HandoverType handoverType, FeePolicy policy)` |
| `EscrowService` | `lockEscrow` | `(String orderId, String transactionRef)` |
| `EscrowService` | `payFromWallet` | `(String orderId, String callerUserId, String idempotencyKey)` |
| `EscrowService` | `releaseToSeller` / `holdForWarranty` | `(String orderId)` |
| `EscrowService` | `refundBuyer` | `(String orderId, long amount, OrderStatus targetStatus, PenalizedParty party, int sellerCreditDelta, int buyerCreditDelta, String reason)` |
| `EscrowService` | `settleReturn` | `(String orderId, boolean expiredWithoutSellerPickup)` |
| `EscrowService` | `creditUnmatchedPayment` / `creditTopup` | `(String userId, long amount, String transactionRef, String paymentId)` |
| `EscrowService` | `withdrawAvailable` | `(String userId, long amount, String bankCode, String bankAccountNumber, String bankAccountName, long dailyWithdrawLimitVnd)` |
| `CreditScoreService` | `applyDelta` | `(String userId, String orderId, int delta, String reason)` |
| `TimerService` | `process*(Instant now)` (12 hàm `TMR-01..12`) | `(Instant now)` — thời điểm UTC hiện tại so sánh với các cột hạn lưu trong PostgreSQL |
| `PaymentGateway` | `createQr` / `queryStatus` / `payout` / `verifySignature` | `(long amountVnd, String referenceId, String idempotencyKey)`, `(String transactionRef)`, `(PayoutCommand)`, `(String rawBody, String signatureHeader)` |
| `EkycProvider` | `verify` | `(String cccdNumber, String phone, String frontImageUrl, String selfieImageUrl)` |
| `MapProvider` | `geocode` / `autocomplete` | `(String address)` / `(String query)` |

---

### 3.6. Input Nhóm 6 — Input của Bộ Test tự động

- **File test vector tài chính:** `contracts/domain/money-test-vectors.json` gồm **17 bộ input/expected (`TV-01` .. `TV-17`)** được đọc trực tiếp bởi `MoneyTestVectorsTest.java`:
  - `TV-01..TV-10`: Toàn bộ Bảng 2.6 (đơn mẫu `300.000 + 15.000 + 1.200 = 316.200 VNĐ`).
  - `TV-11..TV-13`: Các ca biên làm tròn xuống (`123.456`, `255.001`) và phí lưu kho chạm trần 20% (`100.000` -> trần `20.000`).
  - `TV-14..TV-16`: Webhook lặp `transactionRef`, webhook đến sau khi đơn đã `CANCELLED`, webhook sai số tiền (`300.000 != 316.200`).
  - `TV-17`: Khiếu nại lỗi ẩn quá 24h không trả hàng về Hub (`AWAITING_RETURN` -> `COMPLETED`).
- **Integration test & State machine test:** `PassBoxApiIntegrationTest.java` và `StateMachineTest.java` dùng dữ liệu khởi tạo `src/test/resources/schema-h2.sql` và `src/test/resources/seed-h2.sql` để kiểm thử toàn trình REST API.

---

## 4. Hướng dẫn Khởi chạy & Kiểm thử

### Chạy toàn bộ bộ Test tự động (không cần Docker)
```powershell
cd backend
.\mvnw.cmd test
```

### Đóng gói file JAR thực thi
```powershell
cd backend
.\mvnw.cmd package -DskipTests
```

### Chạy hệ thống đầy đủ với PostgreSQL 16 + PostGIS + MinIO
```powershell
# 1. Khởi chạy PostgreSQL + PostGIS (tự nạp schema.sql & seed.sql) và MinIO
docker compose up -d postgres minio

# 2. Khởi chạy Backend Spring Boot tại http://localhost:8080
cd backend
.\mvnw.cmd spring-boot:run
```
- **Swagger UI:** `http://localhost:8080/swagger-ui.html`
- **Health check:** `http://localhost:8080/actuator/health`
- **WebSocket STOMP:** `ws://localhost:8080/ws/orders`
