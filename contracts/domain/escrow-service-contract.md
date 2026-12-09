# EscrowService Contract

> **Nguồn tài liệu:** Bảng 4.7 (Design Class `EscrowService`), Mục 4.3.1 & 4.3.3 (Single Point of Money / Facade), QT10 (Bảng 2.5), Bảng 2.6 (Xử lý tiền), Bảng 4.4 (`Wallet`, `WalletTransaction`), Mục 5.2.3b–f.  
> **Quyết định liên quan:** `D-04`, `D-07`, `D-08`, `D-09`, `D-10`, `D-11`, `D-13`, `D-17`.

---

## 1. Bất biến kiến trúc & Nguyên tắc chung

1. **Điểm chạm tiền duy nhất (Single Point of Money - QT10):** Mọi thay đổi `available_balance` và `holding_balance` trong bảng `wallets` **chỉ được phép** thực hiện thông qua `EscrowService`. Các lớp `PaymentController`, `OrderController`, `HubController`, `DisputeController` và `TimerService` **không** gọi trực tiếp `WalletRepository` để sửa số dư.
2. **Tính nguyên tử (Atomicity - NFR05):** Mỗi phương thức của `EscrowService` chạy trong **một giao dịch CSDL duy nhất** (`@Transactional(isolation = Isolation.READ_COMMITTED)` kết hợp khóa bi quan `SELECT ... FOR UPDATE` trên bản ghi `orders`, `wallets` theo thứ tự `wallet_id` tăng dần để tránh deadlock). Nếu bất kỳ bước nào thất bại (lỗi DB, vi phạm `CHECK >= 0`, sai trạng thái), toàn bộ giao dịch rollback.
3. **Bất biến số dư & Sổ cái (NFR05):**
   - `available_balance >= 0` và `holding_balance >= 0` luôn đúng tại mọi thời điểm.
   - Mọi thay đổi số dư đều phải `INSERT` vào `wallet_transactions` (bảng append-only, có trigger PostgreSQL chặn `UPDATE`/`DELETE`).
   - Tổng đối soát: `wallet.available_balance + wallet.holding_balance == SUM(CREDIT/HOLD_LOCK) - SUM(DEBIT)` (theo quy ước hướng ghi nhận ở từng phương thức).
4. **Idempotency:**
   - Khóa chống trùng ở tầng DB: `orders.idempotency_key`, `payments.idempotency_key`, `payments.transaction_ref`, partial unique index `uq_payments_one_paid_per_order`, `uq_orders_one_active_per_listing`.
   - Khi gọi lặp lại trên giao dịch đã xử lý, `EscrowService` kiểm tra trạng thái hiện tại + `transaction_ref` và trả về kết quả an toàn (không tạo `WalletTransaction` thứ hai).

---

## 2. Đặc tả chi tiết 7 phương thức chuẩn (Bảng 4.7)

### 2.1. `lockEscrow(orderId: String, transactionRef: String): Order`
> Kích hoạt khi cổng thanh toán xác nhận `PAID` qua `POST /payments/webhook` hoặc job đối soát `TMR-02` (`UC22`).

- **Tiền điều kiện (Preconditions):**
  - `payment` có `transactionRef` hợp lệ; nếu `payment.status == PAID` -> **idempotent return** (`duplicate = true`, không đổi số dư).
  - `order.status == PENDING_PAYMENT` và `now <= order.paymentExpiresAt` và `webhook.amount == order.totalAmount`. *(Nếu `order.status != PENDING_PAYMENT` hoặc `amount != order.totalAmount`: không gọi `lockEscrow`, chuyển sang `creditUnmatchedPayment` — xem mục 2.7).*
  - `listing.status == OPEN` và chưa có đơn đang xử lý khác.
- **Hậu điều kiện (Postconditions):**
  - `payment.status = PAID`, `payment.paidAt = now`, `payment.transactionRef = transactionRef`.
  - `buyerWallet.holdingBalance += order.totalAmount`.
  - `order.status = ESCROWED`.
  - `order.sellerDeadline = now + 24h` (nếu `HUB`) hoặc `now + 48h` (nếu `P2P`) (`x-decision: D-03`).
  - `listing.status = RESERVED`.
  - Bắn sự kiện WebSocket `ORDER_ESCROWED`.
- **WalletTransaction sinh ra:**
  - `1` bản ghi trên `buyerWallet`: `type = HOLD`, `direction = HOLD_LOCK`, `amount = order.totalAmount`, `ref = orderId`.

---

### 2.2. `payFromWallet(orderId: String): Order`
> Kích hoạt khi người mua chọn `method = WALLET` tại `POST /orders/{id}/payments` (`UC13`).

- **Tiền điều kiện:**
  - Người gọi là `order.buyerId`.
  - `order.status == PENDING_PAYMENT` và `now <= order.paymentExpiresAt`.
  - Khóa `buyerWallet` (`FOR UPDATE`): `buyerWallet.availableBalance >= order.totalAmount`; nếu không đủ -> ném `422 INSUFFICIENT_BALANCE`.
  - `listing.status == OPEN`.
- **Hậu điều kiện:**
  - Tạo bản ghi `Payment` (`method = WALLET`, `status = PAID`, `amount = order.totalAmount`).
  - `buyerWallet.availableBalance -= order.totalAmount`.
  - `buyerWallet.holdingBalance += order.totalAmount`.
  - `order.status = ESCROWED`, đặt `sellerDeadline` (`+24h` HUB hoặc `+48h` P2P).
  - `listing.status = RESERVED`.
  - Bắn sự kiện WebSocket `ORDER_ESCROWED`.
- **WalletTransaction sinh ra:**
  - `1` bản ghi trên `buyerWallet`: `type = HOLD`, `direction = HOLD_LOCK`, `amount = order.totalAmount`, `ref = orderId`, `note = "Move available to holding for escrow"`. *(Lưu ý: `availableBalance` giảm và `holdingBalance` tăng bằng nhau trong cùng 1 giao dịch).*

---

### 2.3. `releaseToSeller(orderId: String): Order`
> Thực thi `UC17` (nghiệm thu & giải ngân) từ: `acceptOrder` (đơn không phải điện tử), `scanP2pHandoverQr` (P2P), `TMR-08` (hết 20p kiểm tra không phải điện tử), `TMR-09` (hết 24h bảo đảm `HOLDING`), `TMR-10` (quá 24h không trả hàng khiếu nại lỗi ẩn), hoặc phán quyết `RELEASE_SELLER` (`UC20`).

- **Tiền điều kiện:**
  - `order.status` thuộc `{ESCROWED (P2P), INSPECTING (!isElectronic), HOLDING, DISPUTED}`.
  - `buyerWallet.holdingBalance >= order.totalAmount`.
  - Nếu gọi từ `DISPUTED`: `Dispute.decision == RELEASE_SELLER` (hoặc `AWAITING_RETURN` quá hạn `evidenceReturnDeadline`) và hết cửa sổ kháng nghị (`D-11`).
- **Tính toán phân bổ (`x-decision: D-07, D-09, D-17`):**
  - `sellerReceive = order.agreedPrice`
  - `hubShare = (handoverType == HUB) ? floor(order.platformFee * policy.hubShareRate) : 0`
  - `platformKeep = order.platformFee + order.vat - hubShare`
  - Kiểm tra bất biến: `sellerReceive + hubShare + platformKeep == order.totalAmount`.
- **Hậu điều kiện:**
  - `buyerWallet.holdingBalance -= order.totalAmount`.
  - `sellerWallet.availableBalance += sellerReceive`.
  - Nếu `hubShare > 0`: `hubPartnerWallet.availableBalance += hubShare`.
  - `platformWallet.availableBalance += platformKeep`.
  - `order.status = COMPLETED`; `listing.status = SOLD`.
  - Đóng `Dispute` (`CLOSED`) nếu có; cập nhật điểm tín nhiệm (`+5` mỗi bên nếu giao dịch bình thường, hoặc theo `penalizedParty` nếu từ phán quyết); mở quyền đánh giá (`UC21`).
  - Bắn sự kiện WebSocket `ORDER_COMPLETED`.
- **WalletTransaction sinh ra:**
  - `buyerWallet`: `type = RELEASE`, `direction = HOLD_RELEASE`, `amount = order.totalAmount`, `ref = orderId`.
  - `sellerWallet`: `type = RELEASE`, `direction = CREDIT`, `amount = sellerReceive`, `ref = orderId`.
  - `hubPartnerWallet` (nếu `hubShare > 0`): `type = HUB_SHARE`, `direction = CREDIT`, `amount = hubShare`, `ref = orderId`.
  - `platformWallet` (nếu `platformKeep > 0`): `type = FEE`, `direction = CREDIT`, `amount = platformKeep`, `ref = orderId`.

---

### 2.4. `holdForWarranty(orderId: String): Order`
> Kích hoạt khi người mua nghiệm thu (hoặc hết 20 phút `TMR-08`) cho **đồ điện tử giao qua Hub** (`QT11`).

- **Tiền điều kiện:**
  - `order.status == INSPECTING`.
  - `handover.type == HUB` và `listing.category` thuộc nhóm điện tử (`ELECTRONICS`, `COMPUTERS`, `PHONES`).
- **Hậu điều kiện:**
  - `order.status = HOLDING`.
  - `order.holdUntil = now + 24h` (`x-decision: D-03`).
  - Số dư tiền giữ nguyên trong `buyerWallet.holdingBalance` (chưa giải ngân).
  - Bắn sự kiện WebSocket `ORDER_HOLDING`.
- **WalletTransaction sinh ra:**
  - Không sinh giao dịch tiền (chỉ chuyển trạng thái bảo đảm).

---

### 2.5. `refundBuyer(orderId: String, amount: Long): Order`
> Dùng cho 2 nhóm kịch bản:
> 1. **Hoàn toàn bộ 100% (`amount == order.totalAmount`):** Người bán quá hạn gửi hàng 24h (`TMR-05`), P2P quá hạn 48h (`TMR-06`), phán quyết `REFUND_BUYER` (`QT16`), hoặc mất/hỏng hàng tại Hub (`penalizedParty == HUB`, `D-10`).
> 2. **Hoàn một phần (`0 < amount < order.agreedPrice`):** Phán quyết `PARTIAL_REFUND` (`UC20`, `QT16`).

- **Tiền điều kiện:**
  - `buyerWallet.holdingBalance >= order.totalAmount`.
  - **Trường hợp hoàn toàn bộ (`amount == order.totalAmount`):**
    - `order.status` thuộc `{ESCROWED (quá hạn), DISPUTED}`.
    - Nếu từ `DISPUTED`: `Dispute.decision == REFUND_BUYER`, đã hết cửa sổ kháng nghị (hoặc là phán quyết sau kháng nghị), và thỏa điều kiện hàng tại Hub (`!AWAITING_RETURN`, `x-decision: D-13`; nếu vi phạm trả `422 ITEM_NOT_AT_HUB`).
  - **Trường hợp hoàn một phần (`0 < amount < order.agreedPrice`):**
    - `order.status == DISPUTED`, `Dispute.decision == PARTIAL_REFUND`, đã hết cửa sổ kháng nghị (hoặc sau kháng nghị).
- **Hậu điều kiện & WalletTransaction sinh ra:**
  - **Nhánh A — Hoàn toàn bộ (`amount == order.totalAmount`):**
    - `buyerWallet.holdingBalance -= order.totalAmount`.
    - `buyerWallet.availableBalance += order.totalAmount`.
    - Nếu `penalizedParty == HUB` (hàng mất/hỏng tại Hub, `D-10`): ghi nhận khoản truy thu `hubLiability = min(order.agreedPrice, order.agreedPrice)` bằng `PENALTY` trên `hubPartnerWallet` (nếu `hubPartnerWallet.availableBalance >= agreedPrice` thì khấu trừ ngay, nếu không đủ thì ghi nhận công nợ hợp đồng `PENALTY` để Admin đối soát theo QT15, **không làm số dư âm**).
    - `order.status`: `CANCELLED` (nếu từ `ESCROWED` quá hạn, `Listing -> OPEN`) hoặc `REFUNDED` (nếu từ phán quyết `REFUND_BUYER`).
    - `WalletTransaction`:
      - `buyerWallet`: `type = REFUND`, `direction = HOLD_RELEASE`, `amount = order.totalAmount`, `ref = orderId` (giải tỏa giữ chỗ) + `type = REFUND`, `direction = CREDIT`, `amount = order.totalAmount`, `ref = orderId` (cộng vào số dư khả dụng).
  - **Nhánh B — Hoàn một phần (`0 < amount < order.agreedPrice`, giữ phí & VAT theo QT16):**
    - `buyerRefund = amount`
    - `sellerReceive = order.agreedPrice - amount`
    - `hubShare = (handoverType == HUB) ? floor(order.platformFee * policy.hubShareRate) : 0`
    - `platformKeep = order.platformFee + order.vat - hubShare`
    - `buyerWallet.holdingBalance -= order.totalAmount`
    - `buyerWallet.availableBalance += buyerRefund`
    - `sellerWallet.availableBalance += sellerReceive`
    - `hubPartnerWallet.availableBalance += hubShare` (nếu `> 0`)
    - `platformWallet.availableBalance += platformKeep`
    - `order.status = COMPLETED`, `listing.status = SOLD`, `Dispute.status = CLOSED`.
    - `WalletTransaction`:
      - `buyerWallet`: `HOLD_RELEASE` (`order.totalAmount`) + `REFUND`/`CREDIT` (`buyerRefund`).
      - `sellerWallet`: `RELEASE`/`CREDIT` (`sellerReceive`).
      - `hubPartnerWallet` (nếu `hubShare > 0`): `HUB_SHARE`/`CREDIT` (`hubShare`).
      - `platformWallet`: `FEE`/`CREDIT` (`platformKeep`).

---

### 2.6. `settleReturn(orderId: String): Order`
> Kích hoạt khi đơn quá hạn 48h nhận hàng ở `RETURNING` được người bán thu hồi (`UC25`) hoặc hết hạn thu hồi 3 ngày (`TMR-11`).

- **Tiền điều kiện:**
  - `order.status == RETURNING`.
  - `buyerWallet.holdingBalance >= order.totalAmount`.
- **Tính toán (`x-decision: D-08, D-09`):**
  - `overdueDays = min(policy.storageFeeMaxDays, max(1, ceil((now - order.buyerDeadline) / 24h)))` (nếu `now > order.returnDeadline` thì `overdueDays = policy.storageFeeMaxDays = 3`).
  - `storageFee = min(overdueDays * policy.storageFeePerDay, floor(order.agreedPrice * policy.storageFeeCapRate))`.
  - `buyerRefund = order.agreedPrice - storageFee`.
  - `hubShare = floor(order.platformFee * policy.hubShareRate)`.
  - `platformKeep = order.platformFee + order.vat - hubShare`.
  - Bất biến: `buyerRefund + storageFee + hubShare + platformKeep == order.totalAmount`.
- **Hậu điều kiện:**
  - `order.storageFee = storageFee`.
  - `buyerWallet.holdingBalance -= order.totalAmount`.
  - Nếu `buyerRefund > 0`: `buyerWallet.availableBalance += buyerRefund`.
  - `hubPartnerWallet.availableBalance += (storageFee + hubShare)`.
  - `platformWallet.availableBalance += platformKeep`.
  - Giải phóng `StorageSlot (FREE)`, `order.status = CANCELLED`, `listing.status = OPEN`.
  - Nếu quá hạn thu hồi 3 ngày (`now > order.returnDeadline`): gọi `CreditScoreService` trừ `-20` điểm người bán.
  - Bắn sự kiện WebSocket `ORDER_CANCELLED`.
- **WalletTransaction sinh ra:**
  - `buyerWallet`: `REFUND`/`HOLD_RELEASE` (`order.totalAmount`), và nếu `buyerRefund > 0`: `REFUND`/`CREDIT` (`buyerRefund`).
  - `hubPartnerWallet`: `STORAGE_FEE`/`CREDIT` (`storageFee`) + `HUB_SHARE`/`CREDIT` (`hubShare`).
  - `platformWallet`: `FEE`/`CREDIT` (`platformKeep`).

---

### 2.7. `creditUnmatchedPayment(userId: String, amount: Long, transactionRef: String): void`
> Kích hoạt từ `POST /payments/webhook` (`UC22`, Bảng 2.4 dòng 16, Bảng 3.7 bước 8d) khi webhook báo `PAID` nhưng: (a) đơn không còn ở `PENDING_PAYMENT` (đã `CANCELLED`), hoặc (b) `amount != order.totalAmount`.

- **Tiền điều kiện:**
  - `amount > 0`.
  - Chữ ký webhook `X-Signature` đã được xác thực hợp lệ.
  - `transactionRef` chưa từng được ghi nhận `TOPUP` trước đó (idempotency).
- **Hậu điều kiện:**
  - Không thay đổi trạng thái đơn hàng.
  - `userWallet.availableBalance += amount` (người mua có thể dùng để đặt lại đơn hoặc rút tiền).
  - Webhook trả `200 OK { "received": true, "credited": "WALLET" }`.
- **WalletTransaction sinh ra:**
  - `1` bản ghi trên `userWallet`: `type = TOPUP`, `direction = CREDIT`, `amount = amount`, `ref = transactionRef`, `note = "Unmatched/late payment credited to available balance"`.

---

## 3. Giao dịch nạp và rút ví người dùng (`UC02`, `UC03`)

Để tuân thủ tuyệt đối nguyên tắc *"mọi thay đổi tiền chỉ đi qua EscrowService"* (`QT10`), nạp và rút tiền cũng do `EscrowService` điều phối:
- `creditTopup(userId, amount, transactionRef)`: chạy khi webhook nạp tiền `purpose = TOPUP` xác nhận `PAID` -> `userWallet.availableBalance += amount`, ghi `WalletTransaction(TOPUP, CREDIT, amount, transactionRef)`.
- `withdrawAvailable(userId, amount, payoutRef)`: kiểm tra `ekycStatus == VERIFIED` (`403 KYC_REQUIRED`), kiểm tra hạn mức ngày (`QT18`), khóa `userWallet FOR UPDATE`, kiểm tra `availableBalance >= amount` (`422 INSUFFICIENT_BALANCE`), trừ `availableBalance -= amount`, ghi `WalletTransaction(WITHDRAW, DEBIT, amount, payoutRef)`, gọi `PaymentGateway.payout(...)` — nếu gateway lỗi thì rollback toàn bộ transaction và trả `502 GATEWAY_ERROR`.
