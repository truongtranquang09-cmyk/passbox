# Quy tắc nghiệp vụ & Ma trận Hẹn giờ (PassBox)

> **Nguồn tài liệu:** Bảng 2.4 (Luồng ngoại lệ), Bảng 2.5 (`QT01–QT18`), Bảng 2.6 (Xử lý tiền), Bảng 4.3 (`FeePolicy`, `Order`), Bảng 4.6 (Chuyển trạng thái Order), Mục 5.2.3.  
> **File có cấu trúc (machine-readable):** [business-rules.yaml](./business-rules.yaml).  
> **Lưu ý kiến trúc:** `UC23` (TimerService) và `UC24` (CreditScoreService) là dịch vụ nội bộ, **không mở REST API công khai**.

---

## 1. Bảng hằng số thời gian, tiền và chính sách mặc định

| Nhóm | Hằng số | Giá trị mặc định | Ghi chú / Nguồn |
|---|---|---:|---|
| Phí & VAT | `platformFeeRate` | `0.05` (5%) | QT03: tính trên `agreedPrice`, thu từ người mua |
| Phí & VAT | `vatRate` | `0.08` (8%) | `x-decision: D-04`: minh họa, cấu hình bởi Admin, tính trên `platformFee`, làm tròn xuống |
| Phí & VAT | `hubShareRate` | `0.40` (40%) | QT17: Hub nhận 40% `platformFee` với đơn qua Hub |
| Lưu kho | `storageFeePerDayVnd` | `10000` VNĐ/ngày | QT09: tính khi đơn ở `RETURNING` |
| Lưu kho | `storageFeeMaxDays` | `3` ngày | QT09: dừng sau 3 ngày |
| Lưu kho | `storageFeeCapRate` | `0.20` (20%) | QT09: trần `floor(agreedPrice * 0.20)` |
| Làm tròn | `roundingMode` | `FLOOR` | `x-decision: D-07`: mọi phép tính % tiền VNĐ làm tròn xuống |
| Điểm tín nhiệm | `initialScore` | `80` | QT13, P01 |
| Điểm tín nhiệm | `minScoreThreshold` | `50` | QT12, QT13: dưới 50 điểm bị hạn chế |
| Điểm tín nhiệm | `highValueLimitVnd` | `1000000` VNĐ | QT13: cấm đăng bán > 1.000.000 VNĐ khi `< 50` điểm |
| Điểm tín nhiệm | `deltaSuccess` | `+5` | QT13: cộng cho cả Buyer và Seller khi hoàn tất |
| Điểm tín nhiệm | `deltaCommitmentViolation` | `-20` | QT13: hủy hẹn / quá hạn / khiếu nại sai |
| Điểm tín nhiệm | `deltaQualityFraud` | `-50` | QT13: gian dối chất lượng |
| Tìm kiếm | `defaultRadiusKm` / `maxRadiusKm` | `3 km` / `5 km` | Mục 1.2.3, Bảng 5.5 |
| Thương lượng | `offerExpiryHours` | `24 giờ` | QT05: hiệu lực Offer `PENDING` |
| Thương lượng | `maxOfferRoundsPerSide` | `3 lượt` | QT05: tối đa 3 lượt mỗi bên |
| Thương lượng | `acceptedOrderDeadlineHours` | `2 giờ` | QT05: hạn đặt hàng sau khi `ACCEPTED` |
| Hẹn giờ đơn hàng | `paymentExpiresMinutes` | `15 phút` | QT06: hạn thanh toán đơn & QR |
| Hẹn giờ đơn hàng | `paymentReconcileThresholdMinutes` | `2 phút` | Bảng 2.4: job đối soát gọi `queryStatus` |
| Hẹn giờ đơn hàng | `sellerHubDropoffHours` | `24 giờ` | QT08, `D-03`: từ lúc `ESCROWED` |
| Hẹn giờ đơn hàng | `p2pHandoverHours` | `48 giờ` | QT12: từ lúc `ESCROWED` |
| Hẹn giờ đơn hàng | `buyerHubPickupHours` | `48 giờ` | QT09, `D-03`: từ lúc `STORED` |
| Kiểm tra tại Hub | `inspectionTestMinutes` + `inspectionDecisionMinutes` | `15 + 5 = 20 phút` | QT09, `D-14`: cảnh báo từ phút 10; quá 20 phút mặc định Đồng ý |
| Bảo đảm lỗi ẩn | `electronicWarrantyHoldHours` | `24 giờ` | QT11: đồ điện tử qua Hub sau nghiệm thu |
| Tranh chấp | `hiddenDefectReturnHours` | `24 giờ` | P06, `D-02`: đưa hàng về Hub khi khiếu nại lỗi ẩn |
| Tranh chấp | `disputeDecisionSlaBusinessDays` | `3 ngày làm việc` | QT16: SLA trọng tài |
| Tranh chấp | `disputeAppealHours` | `48 giờ` | QT16, `D-11`: kháng nghị 1 lần |
| Thu hồi hàng | `sellerReturnReclaimDays` | `3 ngày` | QT09: hạn người bán nhận lại hàng quá hạn |
| Hub | `minDailyOpenHours` | `12 giờ/ngày` | QT14 (hoặc tủ khóa 24/7) |
| Xác thực | `jwtAccessTokenMinutes` / `jwtRefreshTokenDays` | `15 phút` / `7 ngày` | `x-decision: D-06` |
| Lưu trữ | `evidenceMinRetentionMonths` | `12 tháng` | NFR08 |

---

## 2. Danh mục 18 Quy tắc nghiệp vụ (`QT01–QT18`)

- **QT01 (eKYC bắt buộc):** Chỉ tài khoản `ekycStatus == VERIFIED` mới được đăng tin, tạo tin tìm mua, gửi Offer/Quote, đặt hàng hoặc nạp/rút tiền; vi phạm trả `403 KYC_REQUIRED` (`D-19`).
- **QT02 (Trường bắt buộc tin đăng):** Bắt buộc `wearPercent`, `accessories`, `sizeClass (S|M|L)`, `videoUrl`; nhóm điện tử (`ELECTRONICS`, `COMPUTERS`, `PHONES`) bắt buộc `serialOrImei` (`D-20`).
- **QT03 (Phí sàn 5% & VAT):** Phí sàn = `floor(agreedPrice * feeRate)`; VAT = `floor(platformFee * vatRate)` tính trên phí sàn; người bán nhận đủ 100% `agreedPrice` (`D-04`, `D-07`).
- **QT04 (Bóc tách giá):** `totalAmount = agreedPrice + platformFee + vat`; lưu cố định trên `Order` và hiển thị tách bạch.
- **QT05 (Thương lượng Offer):** Offer hiệu lực 24h; tối đa 3 lượt mỗi bên; chỉ bên nhận được phản hồi (`ACCEPT`, `DECLINE`, `COUNTER`); sau `ACCEPT` có 2h đặt hàng; mỗi `Listing` tối đa 1 Offer `ACCEPTED` còn hạn (`D-16`).
- **QT06 (Hạn thanh toán 15 phút):** Đơn `PENDING_PAYMENT` có hạn 15 phút kể từ lúc tạo; quá hạn tự hủy `CANCELLED`, mở lại `Listing` (`D-23`).
- **QT07 (Khóa tin khi ký quỹ):** Ký quỹ thành công đưa `Listing` sang `RESERVED`; mỗi `Listing` tối đa 1 đơn đang xử lý (partial unique index).
- **QT08 (Gửi hàng Hub 24 giờ):** Quá 24h từ `ESCROWED` không check-in -> `CANCELLED`, hoàn 100% (`agreedPrice + platformFee + vat`), trừ 20 điểm Seller, mở lại `Listing` (`D-03`, `D-23`).
- **QT09 (Nhận hàng 48h, thử 15+5 phút, lưu kho):** Quá 48h từ `STORED` -> `RETURNING`, trừ 20 điểm Buyer, tính phí lưu kho `10.000/ngày` (tối đa 3 ngày, trần `20%` `agreedPrice`, `D-08`), Seller có 3 ngày thu hồi. Thử tại Hub tối đa 15 phút + 5 phút quyết định (quá 20 phút mặc định Đồng ý, `D-14`).
- **QT10 (EscrowService duy nhất):** Tiền chỉ giải ngân khi nghiệm thu, hết bảo đảm 24h, hoặc theo phán quyết trọng tài; mọi biến động số dư qua `EscrowService` trong 1 transaction và ghi `WalletTransaction` bất biến.
- **QT11 (Bảo đảm lỗi ẩn 24h):** Chỉ áp dụng cho đồ điện tử giao qua Hub (`HOLDING`). P2P không có bảo đảm lỗi ẩn và phải cảnh báo rõ khi đặt hàng.
- **QT12 (Bàn giao P2P):** `qrToken` dùng 1 lần; quét thành công giải ngân ngay (`COMPLETED`); hạn gặp 48h (quá hạn hoàn 100%, không trừ điểm); cả hai bên phải `creditScore >= 50`; sau khi quét QR không có khiếu nại hoàn tiền.
- **QT13 (Điểm tín nhiệm & chế tài < 50):** Khởi tạo `80`; hoàn tất `+5` mỗi bên; vi phạm cam kết/hủy hẹn/khiếu nại sai `-20`; gian dối chất lượng `-50`. Dưới `50` điểm: cấm P2P (`422 P2P_NOT_ALLOWED`) và cấm đăng bán `> 1.000.000 VNĐ` (`422 HIGH_VALUE_RESTRICTED`).
- **QT14 (Điều kiện Trạm Hub):** Hub chỉ hoạt động sau khi Admin duyệt; mở >= 12h/ngày (hoặc 24/7); khi đặt hàng chỉ chọn được Hub `ACTIVE` còn ngăn `FREE` khớp `sizeClass`.
- **QT15 (Miễn trừ lỗi Hub & mất/hỏng hàng):** Lỗi do Hub không phạt Seller/Buyer (Admin gia hạn). Mất/hỏng hàng khi Hub giữ: hoàn 100% cho Buyer, truy thu Hub tối đa `agreedPrice`, điểm tín nhiệm hai bên không đổi (`D-10`).
- **QT16 (Phân xử & kháng nghị):** Trọng tài xử lý trong 3 ngày làm việc với 3 phán quyết: `REFUND_BUYER`, `RELEASE_SELLER`, `PARTIAL_REFUND`. Chỉ hoàn phí sàn + VAT khi hoàn toàn bộ do lỗi Seller hoặc Hub; hoàn một phần và giải ngân vẫn giữ phí + VAT. Hoàn tiền chỉ khi hàng đã ở Hub (trừ nhánh Hub từ chối nhập kho, `D-13`). Khiếu nại lỗi ẩn phải đưa hàng về Hub trong 24h. Kháng nghị 1 lần trong 48h (`D-11`).
- **QT17 (Chia phí cho Hub):** Đơn qua Hub (khi nền tảng giữ phí) chia `40%` `platformFee` (làm tròn xuống) + `100%` `storageFee` cho Hub (`D-09`); đơn P2P nền tảng giữ toàn bộ.
- **QT18 (Hạn mức AML & hàng cấm):** Nạp/rút tuân thủ hạn mức ngày; cấm đăng bán hàng cấm / nghi vấn nguồn gốc.

---

## 3. Ma trận Timer (Bộ hẹn giờ nội bộ `UC23`)

| Mã | Mốc thời gian | Cột CSDL theo dõi | Bên chịu | Kết quả trạng thái | Điểm tín nhiệm (`UC24`) | Xử lý tiền |
|---|---|---|---|---|---|---|
| `TMR-01` | 15 phút thanh toán | `Order.paymentExpiresAt` | Buyer | `PENDING_PAYMENT -> CANCELLED`, `Listing -> OPEN` | Không đổi | Chưa giữ tiền |
| `TMR-02` | 2 phút đối soát QR treo | `Payment.createdAt` | Gateway | Gọi `queryStatus`; nếu `PAID` -> `lockEscrow` | Không đổi | Khóa ký quỹ nếu `PAID` |
| `TMR-03` | 24 giờ Offer chờ | `Offer.expiresAt` | Responder | `PENDING -> EXPIRED` | Không đổi | Không |
| `TMR-04` | 2 giờ đặt hàng sau Accept | `Offer.orderDeadline` | Buyer | `ACCEPTED -> EXPIRED` | Không đổi | Không |
| `TMR-05` | 24 giờ Seller gửi hàng Hub | `Order.sellerDeadline` | Seller | `ESCROWED (HUB) -> CANCELLED`, `Listing -> OPEN` | Seller `-20` | Hoàn 100% (`316.200`) cho Buyer |
| `TMR-06` | 48 giờ bàn giao P2P | `Order.sellerDeadline` | Không xác định | `ESCROWED (P2P) -> CANCELLED`, `Listing -> OPEN` | Không đổi | Hoàn 100% (`316.200`) cho Buyer |
| `TMR-07` | 48 giờ Buyer nhận hàng Hub | `Order.buyerDeadline` | Buyer | `STORED -> RETURNING`, `returnDeadline = +3d` | Buyer `-20` | Bắt đầu tính `storageFee` (`10k/ngày`, tối đa 3 ngày, trần 20%) |
| `TMR-08` | 20 phút kiểm tra (15+5p) | `Order.inspectionDeadline` | Buyer | `INSPECTING -> HOLDING` (điện tử) hoặc `COMPLETED` | `0` (nếu `HOLDING`), `+5` cả hai (nếu `COMPLETED`) | Giữ nếu `HOLDING`; giải ngân nếu `COMPLETED` |
| `TMR-09` | 24 giờ bảo đảm lỗi ẩn | `Order.holdUntil` | Không | `HOLDING -> COMPLETED` | Buyer `+5`, Seller `+5` | Giải ngân 100% `agreedPrice`, giữ phí + VAT (chia Hub) |
| `TMR-10` | 24 giờ đưa hàng lỗi ẩn về Hub | `Order.evidenceReturnDeadline` | Buyer | `Dispute -> CLOSED`, `Order -> COMPLETED` | Không đổi | Giải ngân 100% `agreedPrice`, giữ phí + VAT (chia Hub) |
| `TMR-11` | 3 ngày Seller thu hồi hàng | `Order.returnDeadline` | Seller | `RETURNING -> CANCELLED`, `Listing -> OPEN` | Seller `-20` (Buyer đã `-20` ở TMR-07) | Tất toán `storageFee` cho Hub; hoàn `agreedPrice - storageFee` cho Buyer; giữ phí + VAT (chia Hub) |
| `TMR-12` | 48 giờ hết hạn kháng nghị | `Dispute.appealUntil` | Không | `Dispute -> CLOSED`, `Order -> COMPLETED` hoặc `REFUNDED` | Theo phán quyết (`-20`/`-50`/`0`) | Thực thi `REFUND_BUYER`, `RELEASE_SELLER` hoặc `PARTIAL_REFUND` qua `EscrowService` |
