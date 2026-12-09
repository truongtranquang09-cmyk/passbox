# Payment Webhook HMAC Signing & Sample Payloads

> **Nguồn:** Bảng 5.4 (`X-Signature`), Mục 5.2.3c (`POST /v1/payments/webhook`), Bảng 2.4 (dòng 15–17), Bảng 3.7 (8c–8d), NFR04, NFR05.

---

## 1. Quy cách ký HMAC-SHA256 (`X-Signature`)

- **Header:** `X-Signature: sha256=<lowercase_hex_digest>`
- **Thuật toán:** `HMAC-SHA256(secret = PASSBOX_WEBHOOK_SECRET, message = rawUtf8RequestBody)`
- **So sánh an toàn:** Bắt buộc dùng so sánh constant-time (`MessageDigest.isEqual` trong Java hoặc `crypto.timingSafeEqual` trong Node.js) trên **raw HTTP request body bytes** trước khi parse JSON.
- Nếu thiếu header hoặc sai chữ ký -> trả `401 Unauthorized`:
  ```json
  { "code": "INVALID_SIGNATURE", "message": "Sai chữ ký" }
  ```

### Tham khảo cách tính nhanh bằng Node.js (dùng trong test/mock)

```js
import crypto from 'node:crypto';

const secret = process.env.PASSBOX_WEBHOOK_SECRET || 'passbox-dev-webhook-secret';
const rawBody = '{"paymentId":"PAY-0091","status":"PAID","amount":316200,"transactionRef":"TXN-9823145"}';
const sig = 'sha256=' + crypto.createHmac('sha256', secret).update(rawBody, 'utf8').digest('hex');
```

---

## 2. Các Payload Webhook Mẫu & Kỳ vọng Phản hồi

> Với secret dev `passbox-dev-webhook-secret` và raw JSON không khoảng trắng thừa:

### Ca 1: Thanh toán thành công đúng số tiền (`200 OK { "received": true }`)
- **Raw Body:**
  ```json
  {"paymentId":"PAY-0091","status":"PAID","amount":316200,"transactionRef":"TXN-9823145"}
  ```
- **X-Signature (với secret `passbox-dev-webhook-secret`):** Tính bằng công thức HMAC-SHA256 trên raw body.
- **Kết quả:** `EscrowService.lockEscrow` -> `Order` chuyển `ESCROWED`, `Listing` chuyển `RESERVED`, bắn WebSocket `ORDER_ESCROWED`.

### Ca 2: Webhook gửi lặp cùng `transactionRef` (`TV-14`)
- **Raw Body:** Giống Ca 1.
- **Response (`200 OK`):**
  ```json
  { "received": true, "duplicate": true }
  ```
- **Tác dụng:** Không tạo thêm `WalletTransaction`, không đổi số dư lần hai.

### Ca 3: Tiền về sau khi đơn đã hủy hoặc sai số tiền (`TV-15`, `TV-16`)
- **Raw Body (sai số tiền: `300000` != `316200`):**
  ```json
  {"paymentId":"PAY-0093","status":"PAID","amount":300000,"transactionRef":"TXN-9824001"}
  ```
- **Response (`200 OK`):**
  ```json
  { "received": true, "credited": "WALLET" }
  ```
- **Tác dụng:** `EscrowService.creditUnmatchedPayment` nạp `300000` vào `availableBalance` của người mua; đơn hàng không đổi trạng thái.

### Ca 4: Giao dịch thất bại / hết hạn từ cổng (`FAILED`)
- **Raw Body:**
  ```json
  {"paymentId":"PAY-0094","status":"FAILED","amount":316200,"transactionRef":"TXN-9824002"}
  ```
- **Response (`200 OK`):** `{ "received": true }`
- **Tác dụng:** `Payment` chuyển `FAILED`; nếu đơn còn trong hạn 15 phút, người mua có thể tạo `Payment` mới.
