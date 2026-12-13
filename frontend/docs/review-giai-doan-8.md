# Rà soát giai đoạn 8

Ghi lại những gì **đã kiểm tra thật**, những gì đã sửa, và những gì **chưa kiểm tra được** để nhóm tự chạy.

## 1. Đối chiếu contract

- Mọi lời gọi API đi qua `openapi-fetch` với type sinh từ `contracts/openapi/passbox.yaml`; sai tên trường hoặc enum là lỗi biên dịch (`tsc -b` sạch).
- Mọi mã lỗi trong `error-codes.ts` đều có thông điệp tiếng Việt ở một bảng duy nhất `shared/api/errors.ts` (có test đối chiếu).
- Mười một sự kiện WS đều có bộ xử lý; WS chỉ là tín hiệu làm mới, trạng thái thật luôn lấy lại bằng `GET /orders/{id}`.
- `Idempotency-Key` có trên `POST /orders`, `POST /orders/{id}/payments`, `POST /wallet/topups`. E2E kiểm tra header này thật sự được gửi khi đặt hàng.
- Frontend không tự tính tiền, phí, điểm hay hạn: số tiền hiển thị là số server trả; hạn là giờ server cộng bù lệch đồng hồ.
- Bảng nội dung theo trạng thái đơn nằm ở một nơi (`features/orders/panelMap.ts`), 40 ô có test.
- Những chỗ contract còn thiếu: xem `docs/contract-gaps.md`.

## 2. Bảo mật

Đã kiểm tra:

- Không có `dangerouslySetInnerHTML`, `innerHTML`, `eval` trong mã nguồn (không tính test).
- Tem niêm phong (`printableHtml` do server trả) hiển thị trong iframe `sandbox="allow-same-origin allow-modals"`, **không có `allow-scripts`**, nên script trong tem không chạy.
- Bằng chứng của tranh chấp chỉ nhúng đường dẫn `http(s)`; `javascript:` và `data:` bị từ chối hiển thị.
- Vai trò chỉ dùng để ẩn/hiện giao diện (UX); mọi quyền thật do server kiểm tra. Đã có test cho trường hợp server trả `FORBIDDEN`.
- Cổng Hub/Admin tải lười và có `RequireRole`, nhưng đó chỉ là bảo vệ giao diện.

Đã sửa trong giai đoạn này:

- **Bộ quét QR từng tải file giải mã `.wasm` từ CDN bên thứ ba (`fastly.jsdelivr.net`) ngay lúc quét.** Như vậy sản phẩm phụ thuộc một CDN ngoài (hỏng khi CDN lỗi hoặc mạng nội bộ chặn) và buộc phải mở CSP cho CDN đó. Nay file được đóng gói và phục vụ từ chính site (`shared/lib/zxing.ts`). Đã kiểm chứng ở cả bản dev và bản build: yêu cầu `.wasm` đi tới origin của site, không còn tới jsdelivr (`e2e/scanner.spec.ts`).

Rủi ro còn lại, cần nhóm quyết định:

- **Token lưu trong `localStorage`** (`passbox.session`). Nếu có lỗ hổng XSS, token có thể bị đọc. Đã giảm bằng CSP chặt (`deploy/security-headers.conf`: chỉ `script-src 'self'`) và không có chỗ chèn HTML. Cách triệt để hơn là refresh token trong cookie `HttpOnly` + `SameSite`, cần backend đổi.
- CSP cho `img-src` đang cho mọi `https:` vì ảnh tin đăng có thể ở bất kỳ host nào (chưa có endpoint upload). Khi có CDN ảnh cố định, nên siết lại đúng host đó.
- Khi chưa có endpoint upload, ô "dán đường dẫn" cho người dùng đưa URL tùy ý vào tin đăng/bằng chứng. Trọng tài mở bằng chứng là mở nội dung do bên thứ ba cung cấp; các URL được kiểm tra giao thức nhưng không kiểm tra nội dung.
- `localStorage` còn lưu dữ liệu nghiệp vụ tạm (mã nhận hàng, đơn đã nhớ, đề xuất). Nên xóa khi đăng xuất trên máy dùng chung (đã khóa theo `userId`, nhưng không tự xóa).

## 3. Truy cập (a11y)

- `e2e/a11y.spec.ts` chạy axe-core (WCAG 2.0/2.1 A và AA) trên: đăng nhập, tìm kiếm, đặt hàng, phiếu đặt hàng, chi tiết đơn, nhập kho Hub, phán quyết, và 8 trang khác kể cả trạng thái lỗi. Hiện **không còn vi phạm mức serious/critical** và không có trang nào tràn ngang ở 412px.
- Lỗi axe tìm ra và đã sửa: **tương phản chữ trắng trên nền `emerald-600` chỉ 3,8:1** (cần 4,5:1) ở mọi nút chính và liên kết dạng nút, thẻ lọc đang chọn, bước đã qua của thanh tiến trình. Đã đổi sang `emerald-700` (5,5:1); nút "Trả hàng cho người bán" ở cổng Hub đổi `amber-600` → `amber-700`.
- Đăng nhập thao tác được hoàn toàn bằng bàn phím (Tab, nhập, Enter) - có trong E2E.
- Hộp thoại dùng Radix (khóa focus, Esc đóng, trả focus).
- **Chưa làm:** kiểm tra bằng trình đọc màn hình thật (TalkBack/VoiceOver/NVDA). Axe chỉ bắt được khoảng một phần ba loại lỗi truy cập; nên có người dùng thử tay các luồng đặt hàng, nhận hàng và nhập kho.
- Ghi nhận nhỏ: ô chọn tệp của `FileUploader` được trình đọc màn hình đọc là "button"; chấp nhận được nhưng nên đổi nhãn rõ hơn nếu có thời gian.

## 4. Hiệu năng

Kích thước bản build (gzip), đo từ `npm run build`:

| Tệp                                                     | Kích thước                                       |
| ------------------------------------------------------- | ------------------------------------------------ |
| `index` (React, router, TanStack Query, Zod, STOMP, UI) | 583 kB (183 kB gzip)                             |
| Cổng người dùng `UserPortal`                            | 76 kB (21 kB gzip)                               |
| Cổng Hub `HubPortal`                                    | 27 kB (8 kB gzip)                                |
| Cổng Admin `AdminPortal`                                | 16 kB (6 kB gzip)                                |
| Chunk chung có bản đồ (Leaflet)                         | 170 kB (51 kB gzip), chỉ tải khi cần             |
| Chunk chung có Radix Dialog + bảng đơn                  | 221 kB (83 kB gzip)                              |
| Giải mã QR `.wasm`                                      | 959 kB (419 kB gzip), chỉ tải khi mở camera quét |

- Ba cổng đã tải lười; nhân viên Hub không tải mã của Admin và ngược lại.
- Chunk `index` vượt 500 kB nên Vite cảnh báo. Chưa tách thêm vì chưa đo được phần nào chiếm nhiều nhất trong máy này (xem mục "Chưa kiểm tra").
- Danh sách tin dùng phân trang của server (`page`, `size`), không tải hết một lần.
- **Chưa chạy Lighthouse** (cần Chrome đầy đủ và mạng thật). Nên chạy Lighthouse chế độ mobile trên bản `npm run build && npm run preview` hoặc bản Docker, và xem lại mục này.
- Thời gian trả kết quả tìm kiếm (<2 giây) phụ thuộc chủ yếu vào backend và truy vấn địa lý; chưa thể đo khi chưa có backend.

## 5. Kiểm thử đã chạy

- Unit/component (Vitest): 238 test, 25 tệp, xanh. ESLint, `tsc -b`, Prettier sạch. `npm run build` thành công.
- E2E (Playwright, khổ Pixel 7, backend giả có kịch bản `e2e/support/backend.ts`, không cần backend thật):
  - (a) Hub, hàng thường: đặt → thanh toán ví → nhập kho → mã nhận hàng → kiểm tra → đồng ý → HOÀN TẤT.
  - (b) Hub, hàng điện tử: đồng ý → ĐANG BẢO ĐẢM 24 GIỜ → hết hạn → HOÀN TẤT.
  - (c) P2P: người bán lấy mã QR, người mua quét → HOÀN TẤT; mã QR chỉ dùng một lần.
  - (d) Không thanh toán trong 15 phút: đơn tự hủy, tin mở lại.
  - (e) Người bán không gửi trong 24 giờ: hủy, hoàn tiền, tin mở lại.
  - (f) Người mua từ chối tại Hub → tranh chấp → trọng tài phán quyết hoàn tiền → ĐÃ HOÀN TIỀN.
  - (g) Quá 48 giờ không nhận: thu hồi → Hub trả hàng cho người bán → HỦY.
  - Cộng thêm: smoke đăng nhập, 3 test axe, 1 test bộ quét QR không gọi CDN ngoài.

Giới hạn của E2E: backend giả **do frontend tự viết** theo `order-state-machine.yaml`, nên chỉ chứng minh giao diện xử lý đúng
những gì contract nói, không chứng minh backend thật hành xử giống vậy. Các mốc giờ (15 phút, 24 giờ, 48 giờ) được giả lập
bằng `fire(...)`, không chờ thật. Khi backend sẵn sàng, nên chạy lại cùng các kịch bản với backend thật (đổi `VITE_API_BASE_URL`
và thay phần `attach` bằng đăng nhập thật).

## 6. Chưa kiểm tra được

- **Docker**: `Dockerfile`, `deploy/default.conf.template` và `deploy/security-headers.conf` được viết nhưng **chưa build/chạy được** vì môi trường làm việc không có Docker daemon, và cũng chưa chạy `nginx -t`. CI có job `docker` build image; nhưng nên tự chạy một lần: `docker build -f frontend/Dockerfile -t passbox-frontend .` rồi `docker run -p 8080:80 -e BACKEND_URL=http://host.docker.internal:8080 passbox-frontend`.
- **Lighthouse** và thiết bị thật (camera quét QR, GPS, bàn phím ảo che ô nhập).
- **Phân tích thành phần chiếm dung lượng trong chunk `index`**: định chạy một công cụ phân tích bundle qua `npx` nhưng bị hệ thống chặn tự động, nên chưa tách chunk.
- **WebSocket thật** (STOMP + JWT, nối lại sau mất mạng): E2E dùng bộ giả lập `window.__passboxEmit`; việc nối lại đã có test đơn vị với mock nhưng chưa thử với broker thật.
