# PassBox frontend

Một ứng dụng Vite + React + TypeScript (strict), ba cổng tải lười theo route:
`/` (người dùng, mobile-first), `/hub` (nhân viên Hub, đối tác), `/admin` (admin, trọng tài).
Contract nằm ở `../contracts/` và là nguồn sự thật duy nhất. Không sửa thư mục đó từ frontend.

## Chạy thử

### Với backend thật (khuyên dùng)

```powershell
# Từ thư mục gốc repo, mỗi lệnh một dòng
docker compose up -d postgres minio
cd backend
.\mvnw.cmd spring-boot:run          # http://localhost:8080 (Swagger: /swagger-ui.html)
```

Cửa sổ khác, trong `frontend`:

```powershell
Copy-Item .env.example .env -Force   # mặc định gọi backend qua proxy của Vite: /v1 và /ws
npm install
npm run dev                          # http://localhost:5173
```

Proxy trong `vite.config.ts` chuyển `/v1` và `/ws` tới `http://localhost:8080`; backend ở nơi khác thì đặt biến môi trường
`PASSBOX_BACKEND_URL` trước khi chạy `npm run dev`. Vì cùng origin nên không cần cấu hình CORS.

Tài khoản mẫu từ `contracts/db/seed.sql` (mật khẩu chung `PassBox@2026`):

| Số điện thoại | Vai trò             | Dùng để                                           |
| ------------- | ------------------- | ------------------------------------------------- |
| `0901000004`  | Người mua (USER)    | ví 1.000.000đ, đặt đơn từ đề xuất `OFR-0031`      |
| `0901000005`  | Người bán (USER)    | chủ các tin mẫu                                   |
| `0901000007`  | Nhân viên Hub       | `/hub`, thuộc `HUB-0007`                          |
| `0901000002`  | Trọng tài           | `/admin/disputes`                                 |
| `0901000001`  | Admin               | `/admin/policies`, duyệt hồ sơ Hub, tạo trọng tài |
| `0901000003`  | Đối tác (PARTNER)   | `/hub/partner`, chủ `HUB-0007`                    |
| `0901000006`  | Người dùng chưa KYC | thử luồng eKYC                                    |

Đi thử luồng đặt hàng: đăng nhập người mua, chọn vị trí quanh Bách Khoa (21.0045, 105.8431) ở trang chủ, rồi mở
`/checkout/OFR-0031` (contract chưa có danh sách đề xuất nên frontend không tự liệt kê ra được). Chọn Hub, thanh toán bằng ví.
Mã đơn hiện trên trang đơn; nhân viên Hub dùng mã đó ở `/hub` để nhập kho. Mã nhận hàng của người mua đến qua WebSocket.

### Với Prism (khi chưa có backend)

```bash
# Dùng ba dòng "Cách 2" trong .env.example
npx --yes @stoplight/prism-cli mock -h 0.0.0.0 -p 4010 ../contracts/openapi/passbox.yaml
```

Prism trả dữ liệu mẫu cố định, nên vai trò khi đăng nhập luôn là `USER`. Dùng header `Prefer` để ép Prism trả lỗi, xem `../contracts/integration/prism-mock.md`.

## Lệnh

| Lệnh                                              | Việc                                                                 |
| ------------------------------------------------- | -------------------------------------------------------------------- |
| `npm run dev`                                     | chạy dev                                                             |
| `npm run build`                                   | typecheck rồi build                                                  |
| `npm run lint` / `npm run typecheck` / `npm test` | kiểm tra                                                             |
| `npm run test:e2e`                                | Playwright (khổ Pixel 7), 7 luồng + axe, không cần Prism hay backend |
| `npm run gen:types`                               | sinh lại `api-types.ts`                                              |

## E2E và triển khai

```bash
npx playwright install chromium     # lần đầu
npm run test:e2e                    # 7 luồng đơn hàng + kiểm tra truy cập (axe) + quét QR; tự bật dev server
```

E2E dùng backend giả có kịch bản (`e2e/support/backend.ts`), nên không cần Prism hay backend thật. Nếu máy đã có sẵn Chromium ở nơi khác,
đặt `PW_CHROMIUM_PATH` trỏ tới nó.

```bash
# Từ thư mục gốc repo (cần cả contracts/):
docker build -f frontend/Dockerfile -t passbox-frontend .
docker run -p 8080:80 -e BACKEND_URL=http://host.docker.internal:8080 passbox-frontend
```

Bản Docker chạy nginx: phục vụ SPA, chuyển `/v1` và `/ws` tới `BACKEND_URL` (cùng origin nên không cần CORS), kèm CSP và các tiêu đề bảo mật.
`VITE_API_BASE_URL` và `VITE_WS_URL` được cố định lúc build (mặc định `/v1`, `/ws/orders`; `VITE_WS_URL` được phép là đường dẫn tương đối).

Tài liệu bàn giao: `docs/contract-gaps.md` (những gì cần backend bổ sung), `docs/review-giai-doan-8.md` (rà soát bảo mật, truy cập, hiệu năng và những gì chưa kiểm tra).

## Cấu trúc

```
src/
├── app/                 router, QueryClient, App
├── portals/{user,hub,admin}/   layout và route từng cổng (tải lười)
├── features/<nhóm>/     auth, kyc, profile, wallet, listings, offers, orders/checkout, hub (xong); disputes, admin, partner, reviews, wanted, swap, staff (xong)
└── shared/
    ├── api/             client (Bearer, refresh 401, header Date), errors (18 mã), session
    ├── ws/              STOMP, 11 sự kiện, lưu pickupCode và dữ liệu tranh chấp
    ├── lib/             money, time, clock, countdown, idempotency, orderStatus
    └── ui/              Button, Field, Dialog, Toast, Countdown, MoneyBreakdown, QrScanner, MapView...
```

## Những điều cần biết

- **Mã nhận hàng**: `OrderDto` không có `pickupCode`. Mã chỉ đến qua sự kiện WS `PICKUP_READY`
  và được lưu vào `localStorage` (`passbox.pickup.<orderId>`). Người mua mở lại trên thiết bị khác sẽ không thấy mã.
- **Nhân viên Hub và trọng tài không nhận WS** (chỉ vai trò USER), nên các màn đó phải gọi lại REST.
- **Tranh chấp**: người mua và người bán không có endpoint đọc hồ sơ; dữ liệu lấy từ sự kiện WS và lưu cục bộ.
- **Chưa có trong contract** (xem tài liệu kế hoạch): danh sách đơn của tôi, danh sách tin của tôi,
  hộp thư Offer, endpoint upload tệp, `GET /hubs/{id}`, đọc đánh giá. Phần tương ứng chỉ làm tạm ở client.
- **Tải tệp (đang là bản mô phỏng)**: `shared/lib/upload.ts` trả URL giả (`mock-upload.passbox.local`) vì contract
  chưa có endpoint tải lên. Khi backend cấp endpoint hoặc URL ký sẵn tới MinIO, gọi `setUploadImpl(...)` với cài đặt thật.
  Trong lúc chờ, form cho dán URL có sẵn.
- **Tin của tôi** lưu `listingId` trong `localStorage` theo tài khoản (`passbox.myListings.<userId>`), đọc lại bằng `GET /listings/{id}`.
- **Vị trí tìm kiếm** lưu trong `sessionStorage` (`passbox.location`); bị từ chối định vị thì chọn điểm trên bản đồ.
- **Offer**: contract không có danh sách/chi tiết Offer và WS không có sự kiện Offer. Mỗi OfferDto nhận được từ
  POST/respond được lưu cục bộ (`passbox.offers.<userId>`); người nhận phản hồi bằng cách nhập **mã đề xuất** do người gửi
  cung cấp, người mua không được báo khi người bán chấp nhận (bấm Đặt hàng, server là nơi xác nhận). Cần hỏi backend:
  `GET /offers` hoặc sự kiện `OFFER_RECEIVED`/`OFFER_RESPONDED`.
- **Đơn của tôi** cũng lưu `orderId` cục bộ (`passbox.orders.<userId>`) vì chưa có endpoint danh sách.
- **Cổng Hub**: contract không có danh sách đơn tại Hub, cũng không có `GET /hubs/{id}`. Nhân viên quét hoặc nhập mã
  đơn (QR được **giả định mã hóa `orderId`**, cần xác nhận với backend); các đơn đã tra cứu được nhớ trong
  `passbox.hubRecent.<userId>`. Danh sách ngăn lấy từ `GET /hubs` quanh vị trí món hàng (trường `slots`); nếu không có thì
  nhập tay `slotId`. Tem niêm phong hiển thị `printableHtml` trong iframe sandbox (không cho chạy script).
- **Thử camera quét QR trên điện thoại thật** cần HTTPS (hoặc localhost). Cách nhanh: chạy
  `npm run dev -- --host`, rồi mở cổng 5173 qua một đường hầm HTTPS (ví dụ `npx localtunnel --port 5173`) và dùng địa chỉ
  https đó trên điện thoại; hoặc dùng ô nhập tay có sẵn bên dưới camera. Nhớ đặt `VITE_API_BASE_URL` trỏ tới API mà
  điện thoại truy cập được.
- **Đơn hàng (giai đoạn 5)**: contract chưa có "đơn của tôi". `/orders` đọc từng đơn đã nhớ trên thiết bị
  (`passbox.orders.<userId>`; nhớ khi tạo đơn, khi nhận sự kiện WS hoặc khi mở `/orders/:id`) bằng `GET /orders/{id}`;
  người bán chưa thấy đơn có thể nhập mã đơn ở cuối trang. Nội dung và hành động từng trạng thái nằm ở một bảng duy nhất
  `features/orders/panelMap.ts` (40 ô: 10 trạng thái × 2 vai trò × 2 hình thức giao nhận, mỗi ô có test).
- **Mã nhận hàng** chỉ đến qua WS `PICKUP_READY` và được lưu ở `passbox.pickup.<orderId>`; mở ứng dụng trên thiết bị khác
  sẽ không thấy mã (giao diện giải thích và gợi ý nhờ nhân viên Hub). QR của người mua mã hóa `orderId` (giả định như cổng Hub).
- **Kết quả tiền/điểm** (số giải ngân, số hoàn, điểm tín nhiệm, lý do hủy) chỉ có trong sự kiện WS nên cũng được lưu
  (`passbox.orderResult.<orderId>`); thiếu thì chỉ hiện bảng ba thành phần giá từ `OrderDto`.
- Phí lưu kho lấy từ `OrderDto.storageFee` của server; trước khi quá hạn chỉ cảnh báo chung vì `GET /admin/policies` dành cho Admin.
- **Tranh chấp (giai đoạn 6)**: người mua/bán không có endpoint đọc hồ sơ (`GET /admin/disputes/{id}` chỉ cho trọng tài/Admin),
  nên `/orders/:id/dispute` dựa vào `DisputeDto` trả về lúc mở/kháng nghị và sự kiện WS `ORDER_DISPUTED`, `DISPUTE_DECIDED`,
  `DISPUTE_APPEALED` (lưu ở `passbox.dispute.<orderId>`). Thiết bị chưa có mã hồ sơ thì cho nhập tay. Danh sách bằng chứng
  đã gửi cũng không đọc lại được nên chỉ hiện những tệp vừa gửi trong phiên.
- **Trọng tài**: hạn xử lý trong hàng đợi là ngày mở + 3 ngày làm việc (chỉ bỏ cuối tuần, không biết ngày lễ), chỉ để sắp
  xếp và nhắc; server mới là bên quyết định. Số tiền hoàn, điểm tín nhiệm và `appealUntil` hiển thị lấy từ phản hồi
  `POST /admin/disputes/{id}/decision`. Bằng chứng chỉ nhúng đường dẫn `http(s)`; đường dẫn khác bị từ chối hiển thị.
- **Hồ sơ Hub**: `HubApplicationDto` không có `applicationId`, nên dùng `partnerId` làm `{id}` cho
  `POST /admin/hub-applications/{id}/decision` (giả định, cần backend xác nhận). DTO cũng chưa có vị trí/ảnh/giờ mở cửa/số ngăn
  nên màn duyệt chỉ hiện tên đơn vị và trạng thái. Đối tác không có API xem hồ sơ của mình: `/hub/partner` hiện bản lưu lúc nộp.
- **Chính sách phí**: tỷ lệ hiển thị theo phần trăm nhưng gửi lại số thập phân (5% → 0.05).
- Sửa lỗi nút "Dùng vị trí hiện tại" trong `LocationPicker`: trước đây không điền điểm vào biểu mẫu có giá trị riêng (đăng tin, đăng ký Hub).
- **Tin tìm mua (giai đoạn 7)**: contract chỉ có `POST /wanted-requests` và `POST .../quotes`, không có endpoint liệt kê hay xem
  tin tìm mua. `/wanted` hiện các tin bạn đã đăng trên thiết bị (`passbox.wanted.<userId>`); người bán chào giá bằng cách nhập
  mã tin do người mua gửi. `OfferDto` trả về được lưu để người mua phản hồi bằng mã đề xuất ở tin đăng (luồng Offer giai đoạn 3).
- **Đánh giá**: chỉ có `POST /orders/{id}/reviews`, chưa có API đọc nên chưa hiện đánh giá trên hồ sơ người bán; các đơn đã đánh giá được nhớ (`passbox.reviewed.<userId>`).
- **Trao đổi bù trừ (`/swap`)**: chỉ là màn khung gửi `POST /swaps`, có cảnh báo thử nghiệm; contract chưa có bước phản hồi/thanh toán
  nên không dựng luồng tiền. Cần backend chi tiết hóa trước khi làm tiếp.
- **Nhân sự**: tạo/khóa nhân viên Hub (Đối tác) và trọng tài (Admin) đều không có API liệt kê nên danh sách chỉ gồm tài khoản tạo
  trên thiết bị này, kèm ô khóa theo `userId`. Đối tác phải nhập mã Hub (mã này có sau khi Admin duyệt hồ sơ).
- Đồng hồ đếm ngược học độ lệch từ header `Date` của mỗi phản hồi API.
- Mỗi giai đoạn bám theo bộ prompt trong tài liệu kế hoạch. `CLAUDE.md` là Prompt 0 (bối cảnh chung).
