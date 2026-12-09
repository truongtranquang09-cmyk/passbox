# PassBox

Hệ thống sang nhượng đồ cũ đô thị qua **Ví ký quỹ (Escrow)** và **Điểm ký gửi (PassBox Hub)**, giải quyết đồng thời ba điểm nghẽn của giao dịch C2C: tiền đi trước hàng, khó khớp giờ/thiếu nơi kiểm tra có điện, và thiếu bên phân xử tranh chấp độc lập.

---

## Mục tiêu hệ thống

- **An toàn tài chính (Escrow):** Tiền người mua được giữ trong ví ký quỹ (`holdingBalance`) cho đến khi nghiệm thu, hết thời gian bảo đảm 24 giờ (đồ điện tử qua Hub), hoặc theo phán quyết trọng tài. Phí sàn `5%` + VAT trên phí thu từ người mua; người bán nhận đủ `100%` giá đã chốt.
- **Giao nhận đô thị linh hoạt:** Gửi hàng tại Trạm Hub trong `24 giờ`, nhận hàng trong `48 giờ`, kiểm tra có nguồn điện `15 phút` (+`5 phút` quyết định); hoặc bàn giao trực tiếp P2P bằng mã QR một lần trong `48 giờ`.
- **Tin cậy & phân xử độc lập:** Định danh eKYC, điểm tín nhiệm (khởi tạo `80`, chế tài dưới `50`), biên bản Hub, bảo đảm lỗi ẩn `24 giờ`, trọng tài viên & kháng nghị `48 giờ`.

---

## Cấu trúc Repository

```text
passbox/
├── contracts/                  # Single Source of Truth cho Backend & Frontend
│   ├── README.md               # Hướng dẫn đọc contract, luồng làm việc BE/FE, quy ước & đổi contract
│   ├── DECISIONS.md            # Nhật ký các quyết định kiến trúc (D-01..D-23)
│   ├── CHANGELOG.md            # Lịch sử phiên bản contract (v0.1.0)
│   ├── TRACEABILITY.md         # Truy vết FR -> UC -> Endpoint -> DB -> Test Vector
│   ├── roles-permissions.md    # Ma trận phân quyền Role x Endpoint x UC x Cổng
│   ├── openapi/passbox.yaml    # OpenAPI 3.1 (51 REST endpoints, /v1)
│   ├── asyncapi/ws-orders.yaml # AsyncAPI 2.6 (STOMP /ws/orders -> /user/queue/orders)
│   ├── db/
│   │   ├── schema.sql          # PostgreSQL 16 + PostGIS DDL (18 thực thể)
│   │   └── seed.sql            # Dữ liệu mẫu mặc định (FeePolicy, 5 roles, HUB-0007, Listings)
│   ├── domain/
│   │   ├── business-rules.yaml / .md
│   │   ├── order-state-machine.yaml / .mmd
│   │   ├── money-test-vectors.json
│   │   └── escrow-service-contract.md
│   ├── typescript/             # Types & constants dùng chung cho Frontend
│   └── integration/            # Java adapter stubs, HMAC webhook spec & Prism mock guide
├── backend/                    # Mã nguồn Backend (Java 21, Spring Boot 3, JPA, STOMP)
├── frontend/                   # Mã nguồn Frontend (React, TypeScript, Vite, Leaflet)
├── docs/                       # Tài liệu phân tích thiết kế gốc (PassBox_Analysis_Design.md / .pdf)
└── docker-compose.yml          # PostgreSQL 16 + PostGIS, MinIO, và Prism OpenAPI Mock
```

---

## Bắt đầu nhanh (Contract-First)

1. **Đọc hướng dẫn bộ contract:** [contracts/README.md](./contracts/README.md)
2. **Dựng hạ tầng phát triển (PostGIS + MinIO + Prism Mock):**
   ```bash
   docker compose up -d
   ```
   - PostgreSQL + PostGIS: `localhost:5432` (tự nạp `schema.sql` và `seed.sql` khi khởi tạo volume mới)
   - MinIO S3 API / Console: `http://localhost:9000` / `http://localhost:9001`
   - Prism Mock API: `http://localhost:4010`
3. **Sinh TypeScript types cho Frontend:**
   ```bash
   cd contracts/typescript && npm install && npm run gen:types
   ```
