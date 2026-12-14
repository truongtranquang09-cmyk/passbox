# Ma trận Phân quyền (Role × Endpoint × UC × Cổng giao diện)

> **Nguồn tài liệu:** Bảng 3.3 (Danh sách actor & giao diện tương tác), Bảng 4.3 (`User.role`), Bảng 5.1 (3 cổng web), Bảng 5.4 (Phân quyền tiền tố `/admin`, `/hub`, `/partner`), Bảng 5.5 (Danh sách API).  
> **Quyết định liên quan:** `D-01`, `D-05`, `D-06`, `D-15`, `D-19`, `D-20`.

---

## 1. Các vai trò & Cổng giao diện (Portals)

| Role | Mô tả | Cổng giao diện sử dụng | Tiền tố API đặc thù |
|---|---|---|---|
| `PUBLIC` | Khách chưa đăng nhập (hoặc JWT không bắt buộc) | User Web App | `/auth/*`, `GET /listings*`, `GET /hubs` |
| `USER` | Người mua & Người bán (một tài khoản có thể vừa mua vừa bán; tác vụ nhạy cảm tiền/tin yêu cầu `ekycStatus == VERIFIED`) | Ứng dụng web người dùng (Mobile/Web) | `/kyc/*`, `/wallet*`, `/listings*`, `/wanted-requests*`, `/swaps`, `/offers*`, `/orders*`, `/disputes/{id}/appeal` |
| `PARTNER` | Đối tác sở hữu Trạm Hub | Cổng đối tác Hub (Partner Portal) | `/hub-applications`, `/partner/hubs/{id}/staff`, `/wallet`, `/wallet/withdrawals`, `/wallet/transactions`, `/kyc/verify` |
| `HUB_STAFF` | Nhân viên vận hành tại một Hub cụ thể (`user.hubId`) | Cổng Trạm Hub (Hub Station Portal - camera QR & in tem nhiệt) | `/hub/*`, `/orders/{id}`, `/disputes/{id}/evidence` |
| `ADMIN` | Quản trị viên nền tảng | Cổng quản trị (Admin Portal) | `/admin/policies`, `/admin/hub-applications*`, `/admin/arbitrators`, `/admin/disputes*`, `/orders/{id}` |
| `ARBITRATOR` | Trọng tài viên phân xử tranh chấp | Cổng quản trị (Admin & Arbitrator Portal) | `/admin/disputes*`, `/orders/{id}` |
| `GATEWAY` | Cổng thanh toán VietQR ngoài (xác thực HMAC `X-Signature`) | Hệ thống ngoài (Server-to-server) | `/payments/webhook` |

> **Lưu ý về sở hữu tài nguyên (Resource-level Authorization):** Ngoài kiểm tra role trên JWT, backend phải kiểm tra quyền sở hữu bản ghi: ví dụ chỉ `sellerId` mới được sửa/đóng `Listing`, chỉ `responderId` mới được phản hồi `Offer`, chỉ `buyerId` của `Order` mới được thanh toán/hủy/accept/reject/mở khiếu nại/quét QR P2P, chỉ `HUB_STAFF` thuộc đúng `handover.hubId` mới được check-in/verify-pickup/return-to-seller, và chỉ `PARTNER` sở hữu `Hub` mới được tạo/khóa nhân viên của Hub đó.

---

## 2. Ma trận chi tiết Role × Endpoint × UC × Portal

| Method & Endpoint | operationId | UC | FR | PUBLIC | USER | PARTNER | HUB_STAFF | ADMIN | ARBITRATOR | GATEWAY | Cổng gọi API | Ghi chú điều kiện |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `POST /auth/register` | `register` | UC01 | FR01 | ✓ | — | — | — | — | — | — | User Web / Partner Portal | Tạo `USER` hoặc `PARTNER`, `creditScore = 80` |
| `POST /auth/login` | `login` | UC01 | FR01 | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | — | Tất cả cổng web | Trả JWT access (15p) + refresh (7d) (`D-06`) |
| `POST /auth/refresh` | `refreshToken` | UC01 | FR01 | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | — | Tất cả cổng web | Cấp lại access token (`D-06`) |
| `POST /kyc/verify` | `verifyKyc` | UC01 | FR01 | — | ✓ | ✓ | — | — | — | — | User Web / Partner Portal | Bắt buộc trước đăng tin, đặt hàng, nạp/rút (`QT01`) |
| `GET /wallet` | `getWallet` | UC02 | FR02 | — | ✓ | ✓ | — | — | — | — | User Web / Partner Portal | Xem `availableBalance` & `holdingBalance` |
| `POST /wallet/topups` | `createWalletTopup` | UC02, UC22 | FR02 | — | ✓ | — | — | — | — | — | User Web App | Yêu cầu `VERIFIED` (`QT01`) |
| `POST /wallet/withdrawals` | `createWalletWithdrawal` | UC03, UC22 | FR02 | — | ✓ | ✓ | — | — | — | — | User Web / Partner Portal | Yêu cầu `VERIFIED` (`QT01`) |
| `GET /wallet/transactions` | `listWalletTransactions` | UC02 | FR02 | — | ✓ | ✓ | — | — | — | — | User Web / Partner Portal | Chỉ xem lịch sử ví của chính mình |
| `GET /admin/policies` | `getPolicies` | UC04 | FR03, FR04 | — | — | — | — | ✓ | — | — | Admin Portal | — |
| `PUT /admin/policies` | `updatePolicies` | UC04 | FR03, FR04 | — | — | — | — | ✓ | — | — | Admin Portal | Áp dụng cho đơn tạo sau thời điểm lưu |
| `POST /listings` | `createListing` | UC05 | FR05 | — | ✓ | — | — | — | — | — | User Web App | Yêu cầu `VERIFIED`; `<50` điểm cấm giá `>1.000.000` |
| `GET /users/me/listings` | `listMyListings` | UC05 | FR05 | — | ✓ | — | — | — | — | — | User Web App | Chỉ tin đăng của chính người gọi, mọi trạng thái |
| `GET /listings` | `searchListings` | UC06 | FR06 | ✓ | ✓ | — | — | — | — | — | User Web App | Bán kính mặc định 3 km, tối đa 5 km |
| `GET /listings/{id}` | `getListing` | UC06 | FR06 | ✓ | ✓ | — | — | — | — | — | User Web App | — |
| `PUT /listings/{id}` | `updateListing` | UC05 | FR05 | — | ✓ | — | — | — | — | — | User Web App | Chỉ chủ tin; tin chưa có đơn đang xử lý |
| `DELETE /listings/{id}` | `closeListing` | UC05 | FR05 | — | ✓ | — | — | — | — | — | User Web App | Chỉ chủ tin; đóng sang `CLOSED` |
| `POST /wanted-requests` | `createWantedRequest` | UC07 | FR07 | — | ✓ | — | — | — | — | — | User Web App | Yêu cầu `VERIFIED` (`QT01`) |
| `POST /wanted-requests/{id}/quotes` | `quoteWantedRequest` | UC08 | FR07 | — | ✓ | — | — | — | — | — | User Web App | Yêu cầu `VERIFIED`, kèm `listingId` của mình |
| `POST /swaps` | `createSwapRequest` | UC09 | FR08 | — | ✓ | — | — | — | — | — | User Web App | Mức `Could` (`D-18`), yêu cầu `VERIFIED` |
| `GET /hubs` | `listHubs` | UC06, UC13 | FR06, FR10 | ✓ | ✓ | — | — | — | — | — | User Web App | Chỉ trả Hub `ACTIVE` (lọc `sizeClass` nếu đặt hàng) |
| `POST /hub-applications` | `submitHubApplication` | UC10 | FR09 | — | — | ✓ | — | — | — | — | Partner Portal | Nộp hồ sơ, GPS, cơ sở vật chất, `slotSpecs` (`D-21`) |
| `GET /admin/hub-applications` | `listHubApplications` | UC11 | FR10 | — | — | — | — | ✓ | — | — | Admin Portal | — |
| `POST /admin/hub-applications/{id}/decision` | `decideHubApplication` | UC11 | FR10 | — | — | — | — | ✓ | — | — | Admin Portal | Duyệt sinh `Hub` + `StorageSlot` |
| `POST /partner/hubs/{id}/staff` | `createHubStaff` | UC26 | FR21 | — | — | ✓ | — | — | — | — | Partner Portal | Chỉ đối tác sở hữu `Hub {id}` |
| `DELETE /partner/hubs/{id}/staff` | `deactivateHubStaff` | UC26 | FR21 | — | — | ✓ | — | — | — | — | Partner Portal | Khóa theo query `userId` (`D-20`) |
| `POST /admin/arbitrators` | `createArbitrator` | UC26 | FR21 | — | — | — | — | ✓ | — | — | Admin Portal | — |
| `DELETE /admin/arbitrators` | `deactivateArbitrator` | UC26 | FR21 | — | — | — | — | ✓ | — | — | Admin Portal | Khóa theo query `userId` (`D-20`) |
| `POST /listings/{id}/offers` | `createOffer` | UC12 | FR11 | — | ✓ | — | — | — | — | — | User Web App | Yêu cầu `VERIFIED`, khác `sellerId` |
| `GET /offers` | `listMyOffers` | UC12 | FR11 | — | ✓ | — | — | — | — | — | User Web App | Chỉ Offer mà người gọi là buyer/seller theo `role` |
| `POST /offers/{id}/respond` | `respondToOffer` | UC12 | FR11 | — | ✓ | — | — | — | — | — | User Web App | Chỉ `responderId` hiện tại (`QT05`) |
| `POST /orders` | `createOrder` | UC13 | FR12 | — | ✓ | — | — | — | — | — | User Web App | Chỉ `buyerId` của Offer; `Idempotency-Key` |
| `GET /orders` | `listMyOrders` | UC13 | FR12 | — | ✓ | — | — | — | — | — | User Web App | Chỉ đơn mà người gọi là buyer/seller theo `role` |
| `GET /orders/{id}` | `getOrder` | UC13 | FR12 | — | ✓ | — | ✓ | ✓ | ✓ | — | User / Hub / Admin Portals | `USER`: buyer/seller; `HUB_STAFF`: đúng `hubId` |
| `GET /orders/{id}/pickup-code` | `getPickupCode` | UC15 | FR14 | — | ✓ | — | — | — | — | — | User Web App | Chỉ `buyerId`; người bán và Hub nhận `403` |
| `POST /orders/{id}/payments` | `createOrderPayment` | UC13, UC22 | FR12 | — | ✓ | — | — | — | — | — | User Web App | Chỉ `buyerId`; `Idempotency-Key` |
| `POST /orders/{id}/cancel` | `cancelOrder` | UC13 | FR12 | — | ✓ | — | — | — | — | — | User Web App | Chỉ `buyerId` khi `PENDING_PAYMENT` |
| `POST /payments/webhook` | `handlePaymentWebhook` | UC22 | FR02, FR12 | — | — | — | — | — | — | ✓ | Payment Gateway | Không JWT; xác thực HMAC `X-Signature` |
| `POST /uploads` | `uploadMedia` | UC14, UC18, UC19 | FR13, FR18 | — | ✓ | — | ✓ | — | — | — | User Web / Hub Station Portal | Ảnh JPEG/PNG/WEBP ≤ 5 MB; video MP4/WEBM ≤ 25 MB (`D-26`) |
| `GET /hub/orders` | `listHubOrders` | UC14, UC15, UC16 | FR13, FR14 | — | — | — | ✓ | — | — | — | Hub Station Portal | Chỉ đơn `HUB` tại đúng `hubId` của nhân viên |
| `POST /hub/orders/{id}/check-in` | `hubCheckIn` | UC14 | FR13 | — | — | — | ✓ | — | — | — | Hub Station Portal | Đúng `hubId` của nhân viên |
| `GET /hub/orders/{id}/seal-label` | `getSealLabel` | UC14 | FR13 | — | — | — | ✓ | — | — | — | Hub Station Portal | In tem nhiệt qua trình duyệt |
| `POST /hub/orders/{id}/reject-checkin` | `hubRejectCheckIn` | UC14, UC19 | FR13, FR18 | — | — | — | ✓ | — | — | — | Hub Station Portal | Lập biên bản chuyển `DISPUTED` |
| `POST /hub/pickups/verify` | `verifyHubPickup` | UC15 | FR14 | — | — | — | ✓ | — | — | — | Hub Station Portal | Xác thực `pickupCode` tại quầy |
| `POST /orders/{id}/accept` | `acceptOrder` | UC15, UC17 | FR14, FR16 | — | ✓ | — | — | — | — | — | User Web App | Chỉ `buyerId` khi `INSPECTING` |
| `POST /orders/{id}/reject` | `rejectOrder` | UC15 | FR14, FR18 | — | ✓ | — | — | — | — | — | User Web App | Chỉ `buyerId` khi `INSPECTING` |
| `GET /orders/{id}/handover/qr` | `getP2pHandoverQr` | UC16 | FR15 | — | ✓ | — | — | — | — | — | User Web App | Chỉ `sellerId` (đơn `P2P`) |
| `POST /orders/{id}/handover/scan` | `scanP2pHandoverQr` | UC16, UC17 | FR15, FR16 | — | ✓ | — | — | — | — | — | User Web App | Chỉ `buyerId` (đơn `P2P`) |
| `POST /hub/orders/{id}/return-to-seller` | `returnOrderToSeller` | UC25 | FR22 | — | — | — | ✓ | — | — | — | Hub Station Portal | Xác nhận trả hàng quá hạn cho người bán |
| `POST /hub/orders/{id}/incident-report` | `createHubIncidentReport` | UC19 | FR18 | — | — | — | ✓ | — | — | — | Hub Station Portal | Biên bản sự cố hoặc nhận lại hàng khiếu nại (`D-10, D-12`) |
| `POST /orders/{id}/disputes` | `createDispute` | UC18 | FR18 | — | ✓ | — | — | — | — | — | User Web App | Chỉ `buyerId` khi `HOLDING` (lỗi ẩn) |
| `POST /disputes/{id}/evidence` | `addDisputeEvidence` | UC18, UC20 | FR18, FR19 | — | ✓ | — | ✓ | — | — | — | User / Hub Station Portal | `buyerId`, `sellerId`, hoặc `HUB_STAFF` liên quan |
| `GET /admin/disputes` | `listDisputes` | UC20 | FR19 | — | — | — | — | ✓ | ✓ | — | Admin & Arbitrator Portal | `D-15` |
| `GET /admin/disputes/{id}` | `getDispute` | UC20 | FR19 | — | — | — | — | ✓ | ✓ | — | Admin & Arbitrator Portal | `D-15` |
| `POST /admin/disputes/{id}/request-evidence` | `requestDisputeEvidence` | UC20 | FR19 | — | — | — | — | ✓ | ✓ | — | Admin & Arbitrator Portal | `D-01, D-15` |
| `POST /admin/disputes/{id}/decision` | `decideDispute` | UC20 | FR19 | — | — | — | — | ✓ | ✓ | — | Admin & Arbitrator Portal | Kháng nghị ưu tiên `ADMIN` / trọng tài khác (`D-11, D-15`) |
| `POST /disputes/{id}/appeal` | `appealDispute` | UC20 | FR19 | — | ✓ | — | — | — | — | — | User Web App | Chỉ `buyerId` hoặc `sellerId` trong 48h (`D-11`) |
| `POST /orders/{id}/reviews` | `createReview` | UC21 | FR20 | — | ✓ | — | — | — | — | — | User Web App | Chỉ `buyerId` hoặc `sellerId` sau `COMPLETED` |
| `WS /ws/orders` (`/user/queue/orders`) | `receiveOrderEvent` | UC13–UC20 | FR12–FR19 | — | ✓ | — | — | — | — | — | User Web App | STOMP CONNECT kèm JWT (`D-05`) |

> **Các Use Case nội bộ không có API công khai:** `UC17` (gọi nội bộ từ `acceptOrder`, `scanP2pHandoverQr`, `TimerService`), `UC23` (`TimerService` chạy nền mỗi phút), `UC24` (`CreditScoreService` gọi nội bộ từ `UC17`, `UC20`, `UC23`).
