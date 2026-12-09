# Cấu hình Mock Server Prism (Frontend phát triển song song)

Khi backend Spring Boot chưa hoàn thành, frontend (`React + TypeScript + Vite`) chạy trực tiếp với **Stoplight Prism** sinh mock API từ [passbox.yaml](../openapi/passbox.yaml).

---

## 1. Chạy qua Docker Compose (khuyến nghị)

File [docker-compose.yml](../../docker-compose.yml) ở thư mục gốc đã khai báo sẵn service `prism` lắng nghe tại cổng `4010`:

```bash
docker compose up -d prism
```

Endpoint mock sẽ sẵn sàng tại:
- `http://localhost:4010/orders` (lưu ý Prism phục vụ các path trực tiếp theo spec; xem mục 2 nếu cần prefix `/v1`).

> **Lưu ý về base URL `/v1`:** Trong `passbox.yaml`, `servers` có `/v1`. Khi chạy `prism mock -h 0.0.0.0 -p 4010 /contracts/openapi/passbox.yaml`, Prism mount các path như `/orders`, `/listings` ở root `http://localhost:4010` (không tự thêm `/v1` trừ khi cấu hình Nginx proxy `/v1` -> `http://prism:4010/`). Frontend chỉ cần cấu hình `VITE_API_BASE_URL=http://localhost:4010` khi chạy thẳng vào Prism hoặc `http://localhost:8080/v1` khi chạy qua backend thật.

---

## 2. Chạy trực tiếp bằng `npx` (không cần Docker)

```bash
npx --yes @stoplight/prism-cli mock -h 0.0.0.0 -p 4010 contracts/openapi/passbox.yaml
```

---

## 3. Kiểm thử các ca thành công & lỗi với Prism (`Prefer` header)

### Tạo đơn thành công (`201 Created`, `300.000 + 15.000 + 1.200 = 316.200`)
```bash
curl -X POST http://localhost:4010/orders \
  -H "Authorization: Bearer demo-jwt" \
  -H "Idempotency-Key: 6f1c0000-0000-4000-8000-0000000000e2" \
  -H "Content-Type: application/json" \
  -d '{"offerId":"OFR-0031","handoverType":"HUB","hubId":"HUB-0007"}'
```

### Ép Prism trả ví dụ lỗi cụ thể (`Prefer: code=409, example=listingReserved`)
```bash
curl -X POST http://localhost:4010/orders \
  -H "Authorization: Bearer demo-jwt" \
  -H "Idempotency-Key: 6f1c0000-0000-4000-8000-0000000000e3" \
  -H "Prefer: code=409, example=listingReserved" \
  -H "Content-Type: application/json" \
  -d '{"offerId":"OFR-0031","handoverType":"HUB","hubId":"HUB-0007"}'
```

### Ép Prism trả `422 INSUFFICIENT_BALANCE` khi thanh toán ví
```bash
curl -X POST http://localhost:4010/orders/ORD-20260101-0042/payments \
  -H "Authorization: Bearer demo-jwt" \
  -H "Idempotency-Key: 9a770000-0000-4000-8000-000000000010" \
  -H "Prefer: code=422" \
  -H "Content-Type: application/json" \
  -d '{"method":"WALLET"}'
```
