# Kịch bản demo PassBox (mua/bán trọn vòng trên giao diện)

Tài liệu này mô tả cách dựng môi trường và bấm tay toàn bộ luồng mua/bán với **ba tài khoản**,
chỉ dùng giao diện: không nhập mã đơn/đề xuất của người khác, không sửa DB, không gọi API tay,
không F5. Kịch bản tự động tương ứng nằm ở `frontend/e2e/demo-flow.spec.ts`.

## 1. Tài khoản demo

Mật khẩu chung: `PassBox@2026`.

| Vai trò | Số điện thoại | Ghi chú |
| --- | --- | --- |
| Người mua | `0901000004` | ví 1.000.000 ₫ sau khi reset |
| Người bán | `0901000005` | sở hữu các tin `LST-0001`…`LST-D06` |
| Nhân viên Hub | `0901000007` | thuộc `HUB-0007` (Bách Khoa – Tạ Quang Bửu) |
| Admin (tùy chọn) | `0901000001` | xem hàng đợi tranh chấp tại `/admin/disputes` |
| Trọng tài (tùy chọn) | `0901000002` | xử lý tranh chấp |

## 2. Dựng môi trường

```bash
# 1. Hạ tầng: PostgreSQL 16 + PostGIS và MinIO
docker compose up -d postgres minio

# 2. Đưa dữ liệu về trạng thái đầu kịch bản (CHỈ dùng cho dev local)
./scripts/reset-demo.sh          # Git Bash / macOS / Linux
# hoặc
powershell -ExecutionPolicy Bypass -File scripts/reset-demo.ps1   # Windows PowerShell

# 3. Backend (cổng 8080) và frontend (cổng 5173)
cd backend && ./mvnw spring-boot:run
cd frontend && npm run dev
```

`reset-demo` xóa dữ liệu nhưng **giữ schema và PostGIS**, rồi nạp `contracts/db/seed.sql` +
`scripts/reset-demo.sql`. Vì vậy backend đang chạy không cần khởi động lại sau khi reset.
Kết quả mong đợi ở cuối script:

```
người mua=1000000, tin OPEN=6, đơn=0, đề xuất=0, ngăn trống=4
```

Lưu ý MinIO: compose dùng `chainguard/minio:latest` với `user: root` vì image
`minio/minio:latest` bị chặn ở một số máy dev. Endpoint upload vẫn là MinIO thật; ảnh/video
nhập kho được tải lên bucket và trả URL công khai.

### Ba phiên đăng nhập không giẫm lên nhau

Phiên đăng nhập lưu trong `localStorage`, nên ba tài khoản phải ở **ba profile trình duyệt khác nhau**:

- Cách 1 (khuyến nghị): Chrome → menu profile → thêm hai profile mới, mỗi profile mở
  `http://localhost:5173` và đăng nhập một tài khoản. Đặt tên profile "Mua", "Bán", "Hub".
- Cách 2: dùng ba trình duyệt khác nhau (Chrome, Edge, Firefox).
- Không dùng ba tab thường của cùng một profile, và không dùng ba cửa sổ ẩn danh mở cùng lúc
  (chúng dùng chung vùng lưu trữ).

## 3. Kịch bản chính — `LST-0003` (nồi chiên, cỡ L, 650.000 ₫)

Mục tiêu: người mua đề xuất 600.000 ₫ → người bán đề xuất ngược 620.000 ₫ → người mua chấp nhận,
đặt hàng qua `HUB-0007`, trả bằng ví → Hub nhập kho ngăn `L-01` → người mua nhận mã, đăng xuất/đăng
nhập lại vẫn thấy mã → Hub xác thực mã → người mua đồng ý nhận → `COMPLETED` trên cả ba màn hình,
ví người bán +620.000 ₫, hai bên đánh giá.

Giá thỏa thuận 620.000 ₫ được chia theo chính sách phí hiện hành:

| Thành phần | Số tiền |
| --- | --- |
| Giá thỏa thuận | 620.000 ₫ |
| Phí sàn (5%) | 31.000 ₫ |
| VAT (8% của phí sàn) | 2.480 ₫ |
| **Người mua trả từ ví** | **653.480 ₫** |
| Người bán nhận | 620.000 ₫ |

Ví người mua sau thanh toán còn 346.520 ₫ khả dụng và 653.480 ₫ đang ký quỹ.

| Bước | Ai | Thao tác trên giao diện | Kết quả mong đợi |
| --- | --- | --- | --- |
| 1 | Mua | Trang chủ → mở tin "Nồi chiên không dầu Lock&Lock 5.2L" (`/listings/LST-0003`) → **Gửi đề xuất giá** → nhập `600000` → **Gửi đề xuất** | Thẻ đề xuất hiện trạng thái "Đang chờ phản hồi" |
| 2 | Bán | Menu **Đề xuất** → tab **Đề xuất tôi nhận** → thẻ 600.000 ₫ → chọn **Đề xuất giá khác** → nhập `620000` → **Gửi phản hồi** | Thông báo "Đã có đề xuất ngược"; thẻ gốc chuyển "Đã đề xuất ngược" |
| 3 | Mua | Menu **Đề xuất** (hoặc badge số đề xuất) → tab **Đề xuất tôi gửi** → thẻ 620.000 ₫ → chọn **Chấp nhận** → **Gửi phản hồi** | Thẻ hiện nút **Đặt hàng**; không phải gõ mã đề xuất |
| 4 | Mua | **Đặt hàng** → trang Đặt hàng: chọn Hub `HUB-0007` trong danh sách **Chọn Hub** → **Tiếp tục** → hộp thoại **Xác nhận đặt hàng** | Hiện **Phiếu đặt hàng** kèm mã `ORD-…`, hạn thanh toán và bảng giá 620.000 + 31.000 + 2.480 |
| 5 | Mua | **Tiếp tục thanh toán** → **Thanh toán 653.480 ₫ từ ví** | Chuyển sang chi tiết đơn, trạng thái "Đã ký quỹ, chờ người bán gửi hàng tới Hub" |
| 6 | Bán | Menu **Đơn hàng** → tab **Tôi bán** → mở đơn vừa tạo | Thấy "Mang hàng tới Hub để nhập kho"; đơn tự cập nhật khi người mua thanh toán (WebSocket, không F5) |
| 7 | Hub | Đăng nhập Hub → trang **Quét mã** (`/hub`) → khu **Chờ nhập kho** → **Nhập kho** | Form nhập kho của đúng đơn |
| 8 | Hub | Chọn ngăn `L-01 (cỡ L)` (chỉ hiện ngăn đúng cỡ theo QT14) → tải **một ảnh thật** (JPEG/PNG/WEBP ≤ 5 MB) → **Nhập kho** | Ảnh tải lên MinIO có thanh tiến trình; hiện "Đã nhập kho", đơn sang `STORED` |
| 9 | Mua | Quay lại chi tiết đơn (đơn tự làm mới) | Khu **Mã nhận hàng** hiện mã 6 số |
| 10 | Mua | Đăng xuất → đăng nhập lại → **Đơn hàng** → mở đơn | Vẫn thấy đúng mã 6 số (mã đọc từ server, không phải localStorage) |
| 11 | Hub | Menu **Giao khách** (`/hub/pickup`) → nhập **Mã nhận hàng 6 số** → **Xác nhận** | Hiện **Kết quả giao hàng**, đơn sang `INSPECTING`, người mua kiểm tra hàng |
| 12 | Mua | Trang chi tiết đơn tự hiện nút **Đồng ý nhận hàng** (tối đa 30 giây, không F5) → bấm → xác nhận trong hộp thoại | "Đơn hàng đã hoàn tất", trạng thái `COMPLETED` |
| 13 | Hub | Vẫn ở trang Giao khách | Tự hiện "Đơn đã hoàn tất." (bảng điều phối làm mới 3–5 giây) |
| 14 | Bán | Menu **Đơn hàng** → **Tôi bán** → mở đơn | Đơn `COMPLETED`; **Ví** → **Số dư khả dụng** tăng đúng 620.000 ₫ |
| 15 | Mua | Chi tiết đơn → **Đánh giá giao dịch** → 5 sao → **Gửi đánh giá** | "Cảm ơn bạn đã đánh giá người bán." |
| 16 | Bán | Chi tiết đơn → **Đánh giá giao dịch** → 5 sao → **Gửi đánh giá** | "Cảm ơn bạn đã đánh giá người mua." |

Ghi chú realtime: người mua/người bán nhận sự kiện WebSocket và tự làm mới đơn đang mở; nhân viên
Hub không dùng WebSocket nên bảng điều phối tự gọi lại API mỗi 3–5 giây. Không cần tải lại trang ở
bất kỳ bước nào.

## 4. Nhánh phụ

### 4.1. `LST-0001` — đồ điện tử, qua Hub thì `HOLDING` 24 giờ

Lặp lại bước 1–11 với tin "Tai nghe Bluetooth Sony WH-CH720N cũ" (`LST-0001`, cỡ M, giá 300.000 ₫):

- Ngăn nhập kho phải là ngăn cỡ M (ví dụ `A-12` hoặc `M-02`).
- Sau khi Hub xác thực mã và người mua **Đồng ý nhận hàng**, đơn **không** `COMPLETED` ngay mà sang
  `HOLDING` thêm 24 giờ bảo hành lỗi ẩn. Tiền vẫn nằm trong escrow, người bán chưa nhận.
- Hết 24 giờ, timer `TMR-09` chuyển đơn sang `COMPLETED` và trả tiền cho người bán. Đây là đúng
  thiết kế, không phải lỗi.

### 4.2. Hủy đơn chưa thanh toán rồi thương lượng lại

1. Làm bước 1–4 của kịch bản chính để có đơn `PENDING_PAYMENT`.
2. Tại trang thanh toán bấm **Hủy đơn** → xác nhận **Hủy đơn**. Đơn sang `CANCELLED`, tin đăng mở lại.
3. Offer đã dùng bị đóng (`CONSUMED`), nên người mua có thể gửi đề xuất mới cho cùng tin và người bán
   chấp nhận/đề xuất ngược lại bình thường — không bị chặn bởi ràng buộc "một offer được chấp nhận
   trên mỗi tin".

### 4.3. Người mua từ chối nhận hàng → tranh chấp

1. Làm bước 1–11 của kịch bản chính để đơn ở `INSPECTING`.
2. Người mua mở chi tiết đơn → **Từ chối** → nhập lý do (≥ 5 ký tự), có thể đính ảnh bằng chứng →
   gửi. Đơn chuyển `DISPUTED`, hệ thống mở hồ sơ tranh chấp `DSP-…`; tiền vẫn được giữ.
3. Nhân viên Hub vào menu **Sự cố** (`/hub/incidents`), tra mã đơn, chọn loại
   "Người mua từ chối nhận hàng khi kiểm tra", mô tả và tải ảnh biên bản → lưu. Hệ thống ghi thêm
   biên bản sự cố cho hồ sơ tranh chấp.
4. Admin/trọng tài đăng nhập `/admin/disputes` để xem hàng đợi và xử lý.

## 5. Reset giữa các lần demo

Chạy lại `./scripts/reset-demo.sh` (hoặc `scripts/reset-demo.ps1`) trước mỗi lần demo. Script:

- xóa toàn bộ users/wallets/listings/offers/orders/slots… của database demo (giữ schema);
- nạp lại seed và đặt ví người mua đúng 1.000.000 ₫, 0 ₫ đang giữ;
- đưa 6 tin demo về `OPEN`, xóa hết đề xuất/đơn cũ, 4 ngăn để trống;
- đặt lại mật khẩu demo bằng BCrypt thật nên không cần khởi động lại backend.

## 6. Chạy tự động bằng Playwright

Yêu cầu: Docker đang chạy `passbox-postgres`/`passbox-minio`, backend ở `127.0.0.1:8080`, máy có
Google Chrome (hoặc đặt `PW_CHROMIUM_PATH` trỏ tới trình duyệt Chromium).

```bash
# Reset trước mỗi lần chạy
./scripts/reset-demo.sh

# Chạy kịch bản thật (Vite tự khởi động ở cổng 5174 và proxy sang backend 8080)
npm --prefix frontend run test:e2e:real
```

Bài test mở **ba browser context độc lập** cho ba tài khoản, dùng MinIO thật, WebSocket thật và
không mock backend. Có thể đổi cổng frontend bằng `PASSBOX_E2E_PORT`, đổi backend bằng
`PASSBOX_BACKEND_URL`.

## 7. Xử lý sự cố nhanh

| Hiện tượng | Nguyên nhân / cách xử lý |
| --- | --- |
| Đăng nhập sai mật khẩu sau khi tự nạp seed | Chạy lại `scripts/reset-demo.*` (script ghi hash BCrypt thật), không cần khởi động lại backend |
| Trang Đặt hàng báo "Chưa có Hub còn ngăn phù hợp" | Kiểm tra backend còn sống và đã chạy reset; không DROP schema `public` (làm hỏng OID PostGIS) |
| Ảnh nhập kho báo lỗi tải lên | Kiểm tra container MinIO và cấu hình `MINIO_*` của backend; chỉ nhận JPEG/PNG/WEBP ≤ 5 MB, MP4/WEBM ≤ 25 MB |
| Ba tài khoản đăng nhập giẫm nhau | Đang dùng chung một profile trình duyệt; tách sang ba profile như mục 2 |
| Hub không thấy đơn mới ngay | Bảng Hub làm mới theo chu kỳ 3–5 giây; chờ một nhịp hoặc chuyển tab rồi quay lại |
