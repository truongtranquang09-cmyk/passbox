/** Giá trị tối thiểu theo contract (TopupRequest.amount, WithdrawRequest.amount). Chỉ để gợi ý trên form; server vẫn kiểm tra. */
export const MIN_TOPUP_VND = 10_000;
export const MIN_WITHDRAW_VND = 10_000;
export const TOPUP_PRESETS_VND = [50_000, 100_000, 200_000, 500_000] as const;

/** Chu kỳ hỏi lại số dư khi đang chờ thanh toán QR nạp tiền (WS không có sự kiện nạp tiền). */
export const TOPUP_POLL_MS = 4_000;
export const TRANSACTIONS_PAGE_SIZE = 20;
