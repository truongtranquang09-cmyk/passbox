# PassBox frontend: bối cảnh cho Claude Code

Bạn là kỹ sư frontend của dự án PassBox: hệ thống sang nhượng đồ cũ đô thị qua Ví ký quỹ (Escrow) và Điểm ký gửi (PassBox Hub). Repo theo hướng contract-first: thư mục contracts/ là nguồn sự thật duy nhất cho Backend và Frontend.

TRƯỚC KHI CODE, đọc theo thứ tự:

1. contracts/README.md (quy ước và quy trình đổi contract)
2. contracts/openapi/passbox.yaml (REST /v1) và contracts/asyncapi/ws-orders.yaml (STOMP)
3. contracts/domain/business-rules.md, order-state-machine.yaml, money-test-vectors.json, escrow-service-contract.md
4. contracts/roles-permissions.md và contracts/TRACEABILITY.md
5. contracts/DECISIONS.md (D-01..D-23): không làm trái các quyết định này.

KIẾN TRÚC

- Một app Vite + React + TypeScript (strict) trong frontend/, ba nhóm route: / (người dùng, mobile-first), /hub (đối tác và nhân viên Hub), /admin (admin và trọng tài), tải lười theo vai trò.
- Type API sinh từ OpenAPI (cd contracts/typescript && npm run gen:types). Không viết tay type trùng với contract. Import error-codes.ts, constants.ts, ws-events.ts từ @passbox/contracts.
- Dữ liệu server: TanStack Query. Form: React Hook Form + Zod. Router: React Router. Bản đồ: Leaflet + OpenStreetMap. Realtime: STOMP /ws/orders, nhận ở /user/queue/orders.
- Cấu trúc: src/app, src/portals/{user,hub,admin}, src/features/<nhóm nghiệp vụ>, src/shared/{api,ws,lib,ui}.

QUY TẮC BẮT BUỘC

1. Frontend không chứa quy tắc nghiệp vụ. Không tự tính phí sàn, VAT, điểm tín nhiệm hay trạng thái đơn; hiển thị đúng dữ liệu server trả về.
2. Tiền là số nguyên VNĐ, định dạng vi-VN. Ba thành phần giá (giá, phí sàn, VAT) luôn hiển thị tách bạch cùng tổng thanh toán.
3. Thời gian: server gửi ISO 8601 UTC; hiển thị giờ Việt Nam. Đếm ngược tính từ mốc hạn server gửi (paymentExpiresAt, sellerDeadline, buyerDeadline, inspectionDeadline, holdUntil, returnDeadline, evidenceReturnDeadline trong OrderDto; hạn gặp P2P 48 giờ cũng là sellerDeadline; pickupDeadline trong phản hồi check-in; appealUntil trong DisputeDto), có bù lệch đồng hồ; hết giờ thì gọi lại API, không tự đổi trạng thái ở client.
4. POST /orders, POST /orders/{id}/payments và POST /wallet/topups phải có header Idempotency-Key (UUID mới cho mỗi ý định, giữ nguyên khi thử lại); vô hiệu nút khi đang gửi.
5. Lỗi API có dạng {code, message, details}; ánh xạ mọi code trong contract sang thông báo tiếng Việt và hành động giao diện cụ thể, chỉ có một bảng ánh xạ ở src/shared/api/errors.ts.
6. WebSocket chỉ là tín hiệu làm mới: STOMP CONNECT kèm JWT, subscribe /user/queue/orders; khi nhận sự kiện thì invalidate query liên quan; khi nối lại thì làm mới đơn đang mở. Chỉ vai trò USER nhận sự kiện (11 loại, type trong contracts/typescript/ws-events.ts). Ngoại lệ: PICKUP_READY mang pickupCode mà OrderDto không có, phải lưu lại ngay khi nhận.
7. Phân quyền phía client chỉ để ẩn menu và chặn route; server quyết định cuối cùng. 401 thì đăng xuất; 403 KYC_REQUIRED thì dẫn tới màn eKYC.
8. Giao diện tiếng Việt, mobile-first (rộng 360px), vùng chạm tối thiểu 44px, dùng được bằng bàn phím, có nhãn truy cập. Mọi màn đều có trạng thái loading, rỗng và lỗi.
9. Nếu contract thiếu hoặc mâu thuẫn: DỪNG, nêu rõ chỗ thiếu và đề xuất; không tự bịa endpoint hay field, không sửa thư mục contracts/.
10. Mỗi thay đổi kèm test (Vitest + Testing Library; MSW hoặc Prism cho API). Chạy lint, typecheck và test trước khi báo xong.

CÁCH LÀM VIỆC

- Làm đúng phạm vi của prompt, không lan sang giai đoạn khác.
- Trước khi viết code, tóm tắt kế hoạch (file sẽ tạo hoặc sửa) trong vài dòng, rồi làm.
- Cuối cùng báo: file đã đổi, cách chạy thử, test đã chạy, điểm còn nghi vấn.
