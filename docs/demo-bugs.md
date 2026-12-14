# Lỗi luồng demo mua/bán (đợt 0 — tái hiện)

Ngày tái hiện: 2026-12-14. Môi trường: backend Spring Boot chạy tại `localhost:8080`,
PostgreSQL 16 + PostGIS trong Docker, frontend Vite tại `localhost:5173`.
Tài khoản: buyer `0901000004`, seller `0901000005`, nhân viên Hub `0901000007` (mật khẩu `PassBox@2026`).

## 0. Kết quả kiểm tra nền trước khi sửa

| Hạng mục | Kết quả ban đầu | Ghi chú |
| --- | --- | --- |
| `backend/mvnw test` | **PASS** — 7 test, 0 lỗi | `MoneyTestVectorsTest`, `PassBoxApiIntegrationTest`, `StateMachineTest` |
| `npm run lint` | **PASS** | |
| `npm run typecheck` | **PASS** | |
| `npm test` | **FAIL** 126/238 khi dùng `.env` hiện tại | `.env` đặt `VITE_API_BASE_URL=/v1` (đường dẫn tương đối); Node/vitest không fetch được URL tương đối nên MSW không bắt được. Chạy với `VITE_API_BASE_URL=http://localhost:4010` còn 13–14 lỗi flaky do chạy 25 môi trường jsdom song song; `--maxWorkers=2` cho **238/238 PASS**. |
| `docker compose up minio` | **FAIL** | Docker Hub từ chối `minio/minio:latest`, `quay.io` trả 401; máy chỉ có `chainguard/minio:latest` (chạy non-root nên lỗi `file access denied` nếu không `user: root`). Chưa ảnh hưởng luồng demo vì chưa có endpoint upload; xử lý ở đợt 3. |

## 1. Lỗi backend đã tái hiện

### B1. Offer vẫn `ACCEPTED` sau khi tạo đơn — CONFIRMED

Các bước: buyer tạo đơn từ `OFR-0031` (LST-0001), sau đó đọc DB.

```
orders: ORD-20261214-88FB77DB  offer_id=OFR-0031  PENDING_PAYMENT
offers: OFR-0031               status=ACCEPTED    order_deadline=2026-12-14 09:23:04Z
```

- `OrderService.createOrder` không đổi trạng thái Offer.
- `TimerService.processExpiredOffers` chỉ cho Offer `ACCEPTED` hết hạn khi
  `orderRepository.findByOfferId(...).isEmpty()`. Đơn đã hủy vẫn tồn tại nên Offer không bao giờ được giải phóng.
- Index `uq_offers_one_accepted_per_listing` (`contracts/db/schema.sql:192`) chỉ cho một Offer `ACCEPTED`/listing,
  nên sau khi đơn cũ kết thúc, Offer mới không thể được chấp nhận → không thể thương lượng lại.
- Hệ quả: nhánh demo "hủy đơn chưa thanh toán rồi thương lượng lại" bế tắc.

### B2. Sự kiện WebSocket gửi trước khi transaction commit — CONFIRMED (đọc code)

`OrderNotificationService.notify*` được gọi trực tiếp bên trong các phương thức `@Transactional`
(`OrderService.cancelOrder`, `EscrowService.payFromWallet/releaseToSeller/...`, `HubOperationService.checkIn/verify`).
Tin nhắn STOMP được đẩy ngay, trước `COMMIT`; client nhận sự kiện rồi gọi lại REST có thể vẫn thấy trạng thái cũ.
Đã quan sát sự kiện `ORDER_ESCROWED` đến đúng lúc, nhưng thứ tự gửi/commit trong code là sai.

### B3. STOMP CONNECT với token rác vẫn được chấp nhận — CONFIRMED

Kết nối `ws://localhost:8080/ws/orders` với header `Authorization: Bearer garbage-token`:
`connected: true`, không có STOMP ERROR. Nguyên nhân: `WebSocketConfig` bắt `ApiException` rồi bỏ qua
(`catch (ApiException ignored)`) và vẫn trả message CONNECT. Client tưởng đã kết nối, không bao giờ refresh token.

### B4. `PICKUP_READY` gửi cả `pickupCode` cho seller — CONFIRMED

Sau check-in `ORD-20261214-88FB77DB`, cả buyer và seller đều nhận:

```json
{"event":"PICKUP_READY","orderId":"ORD-20261214-88FB77DB","pickupCode":"620772", ...}
```

`OrderNotificationService.notifyPickupReady` gọi `sendToUser` cho cả buyer và seller. Chỉ người mua được biết mã.

### B5. Chọn ngăn Hub theo kích thước không khớp giữa UI và server — CONFIRMED

`frontend/.../hub/hooks.ts` cho chọn ngăn có `SIZE_RANK[size] >= SIZE_RANK[sizeClass]`,
nhưng `HubOperationService.checkIn` đòi khớp chính xác. Chọn ngăn L-01 cho đơn hàng cỡ M:

```
POST /v1/hub/orders/ORD-.../check-in  -> 400
{"code":"VALIDATION_ERROR","message":"Kích thước ngăn tủ không khớp với sản phẩm (M)"}
```

QT14 yêu cầu khớp `sizeClass`; frontend đang mời chọn sai.

### B6. Endpoint không tồn tại trả 500 thay vì 404 — CONFIRMED

`GET /v1/offers`, `/v1/orders`, `/v1/users/me/listings`, `/v1/orders/{id}/pickup-code`, `/v1/hub/orders`
đều trả `500 INTERNAL_ERROR` do `NoResourceFoundException` rơi vào handler `Exception`.
Không phải lỗi nghiệp vụ nhưng che mất lỗi "thiếu API" khi demo.

## 2. API còn thiếu (nguyên nhân hai bên "không nhận được gì")

Đã gọi thử và xác nhận không tồn tại:

- `GET /v1/offers?role=BUYER|SELLER&status=` — hộp thư đề xuất.
- `GET /v1/orders?role=BUYER|SELLER&status=` — đơn của tôi.
- `GET /v1/hub/orders?status=` — đơn tại Hub của nhân viên đang đăng nhập.
- `GET /v1/users/me/listings` — tin của tôi.
- `GET /v1/orders/{id}/pickup-code` — mã nhận hàng đọc lại qua REST (chỉ buyer).
- Sự kiện WS `OFFER_RECEIVED`, `OFFER_RESPONDED`, `ORDER_CREATED`.

Hệ quả phía frontend (đã đọc code):

- `/orders` và "Tin của tôi" đọc ID từ `localStorage` (`passbox.orders.<userId>`, `passbox.myListings.<userId>`).
- Người nhận Offer phải gõ tay mã đề xuất (`RespondByCode` trong `OfferPanel.tsx`).
- Seller không biết có đơn mới; Hub không có danh sách đơn, phải quét/nhập mã; `PickupCodeBlock` chỉ đọc
  `localStorage` sau sự kiện WS nên đăng nhập lại/thiết bị khác sẽ mất mã.
- Nhân viên Hub không nhận WS (theo thiết kế) nhưng không có màn danh sách tự làm mới 3–5 giây.

## 3. Lỗi frontend khác

- Chưa có trang "Đề xuất" cho buyer/seller; không có badge số đề xuất chờ; các nút Chấp nhận/Từ chối/
  Trả giá nằm trong form sau khi mở thẻ, chưa thao tác trực tiếp trên card.
- `shared/lib/upload.ts` trả URL giả `https://mock-upload.passbox.local/...`; backend chưa có endpoint upload/MInIO.
- Trang chi tiết đơn chỉ làm mới theo `refetchInterval` cục bộ; sự kiện WS chỉ invalidate khi tab còn mở,
  chưa có cơ chế đọc lại sau khi đối tác thao tác ở thiết bị khác (sẽ kiểm chứng lại sau khi có API danh sách).
- `OFR-0031` trong `seed.sql` có `order_deadline = NOW() + 2 giờ`, nên sau 2 giờ kể từ lúc tạo DB,
  kịch bản demo mặc định không đặt được đơn.
- Phiên đăng nhập lưu `localStorage`, ba tab cùng trình duyệt ghi đè nhau.

## 4. Ghi chú

- Nhánh `LST-0001` (đồ điện tử) → `HOLDING` 24 giờ là **đúng thiết kế**, không phải lỗi.
- Thanh toán QR mô phỏng không tự báo PAID; demo dùng ví.
- Các lỗi B1–B5 đã được tái hiện bằng lệnh/DB thật; B2 xác nhận bằng đọc mã nguồn (thứ tự commit không
  quan sát được ổn định qua HTTP).
