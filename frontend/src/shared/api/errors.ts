import { ERROR_CODES, type ErrorCode, type ErrorResponse } from '@passbox/contracts/error-codes';

/** Hành động giao diện đi kèm mỗi mã lỗi. Xử lý thật nằm ở nơi bắt lỗi (xem useApiErrorHandler). */
export type ErrorAction =
  | 'none'
  | 'logout'
  | 'goto-kyc'
  | 'show-field-errors'
  | 'refresh-data'
  | 'retry'
  | 'topup-or-qr'
  | 'close-and-explain';

export interface ErrorUi {
  message: string;
  action: ErrorAction;
}

/**
 * Bảng ánh xạ DUY NHẤT từ mã lỗi contract sang thông báo tiếng Việt và hành động.
 * Kiểu Record<ErrorCode, …> khiến biên dịch lỗi nếu contract thêm mã mới mà bảng chưa có.
 */
export const ERROR_UI: Record<ErrorCode, ErrorUi> = {
  VALIDATION_ERROR: {
    message: 'Thông tin chưa hợp lệ. Vui lòng kiểm tra các trường được đánh dấu.',
    action: 'show-field-errors',
  },
  UNAUTHORIZED: {
    message: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
    action: 'logout',
  },
  INVALID_SIGNATURE: { message: 'Yêu cầu không hợp lệ. Vui lòng thử lại sau.', action: 'none' },
  FORBIDDEN: { message: 'Bạn không có quyền thực hiện thao tác này.', action: 'none' },
  KYC_REQUIRED: {
    message: 'Bạn cần xác thực eKYC trước khi thực hiện thao tác này.',
    action: 'goto-kyc',
  },
  NOT_FOUND: { message: 'Không tìm thấy dữ liệu yêu cầu.', action: 'none' },
  LISTING_RESERVED: {
    message: 'Tin đăng này đang được người khác đặt mua.',
    action: 'close-and-explain',
  },
  OFFER_EXPIRED: {
    message: 'Đề xuất giá đã hết hạn. Vui lòng gửi đề xuất mới.',
    action: 'refresh-data',
  },
  INVALID_TRANSITION: {
    message: 'Trạng thái đơn hàng đã thay đổi. Đang tải lại thông tin mới nhất.',
    action: 'refresh-data',
  },
  DEADLINE_PASSED: {
    message: 'Đã quá thời hạn cho thao tác này. Đang tải lại thông tin mới nhất.',
    action: 'refresh-data',
  },
  DUPLICATE: { message: 'Yêu cầu này đã được xử lý trước đó.', action: 'refresh-data' },
  DISPUTE_CLOSED: {
    message: 'Hồ sơ tranh chấp đã đóng, không thể thao tác thêm.',
    action: 'refresh-data',
  },
  P2P_NOT_ALLOWED: {
    message:
      'Điểm tín nhiệm của bạn hoặc của đối tác dưới 50 nên không được giao dịch trực tiếp (P2P). Vui lòng chọn giao qua Hub.',
    action: 'close-and-explain',
  },
  HIGH_VALUE_RESTRICTED: {
    message: 'Điểm tín nhiệm dưới 50: bạn không được đăng bán món hàng giá trên 1.000.000 ₫.',
    action: 'show-field-errors',
  },
  INSUFFICIENT_BALANCE: {
    message: 'Số dư ví không đủ. Hãy nạp thêm tiền hoặc thanh toán bằng mã QR.',
    action: 'topup-or-qr',
  },
  ITEM_NOT_AT_HUB: {
    message: 'Hàng chưa được đưa về Hub nên chưa thể hoàn tiền.',
    action: 'close-and-explain',
  },
  GATEWAY_ERROR: {
    message: 'Cổng thanh toán đang gặp sự cố. Vui lòng thử lại sau ít phút.',
    action: 'retry',
  },
  INTERNAL_ERROR: { message: 'Hệ thống gặp lỗi. Vui lòng thử lại sau.', action: 'retry' },
};

export const NETWORK_ERROR_MESSAGE =
  'Không kết nối được tới máy chủ. Vui lòng kiểm tra mạng và thử lại.';
export const UNKNOWN_ERROR_MESSAGE = 'Đã xảy ra lỗi không xác định.';

const KNOWN_CODES = new Set<string>(Object.values(ERROR_CODES));

export function isErrorCode(value: unknown): value is ErrorCode {
  return typeof value === 'string' && KNOWN_CODES.has(value);
}

/** Lỗi API đã chuẩn hóa từ `{ code, message, details }`. */
export class ApiError extends Error {
  readonly code: ErrorCode | 'NETWORK_ERROR' | 'UNKNOWN';
  readonly status: number;
  readonly details: ErrorResponse['details'];
  readonly serverMessage: string | undefined;

  constructor(init: {
    code: ApiError['code'];
    status: number;
    serverMessage?: string;
    details?: ErrorResponse['details'];
  }) {
    super(init.serverMessage ?? init.code);
    this.name = 'ApiError';
    this.code = init.code;
    this.status = init.status;
    this.serverMessage = init.serverMessage;
    this.details = init.details ?? null;
  }

  get ui(): ErrorUi {
    if (this.code === 'NETWORK_ERROR') return { message: NETWORK_ERROR_MESSAGE, action: 'retry' };
    if (this.code === 'UNKNOWN') return { message: UNKNOWN_ERROR_MESSAGE, action: 'none' };
    return ERROR_UI[this.code];
  }

  /** Thông báo tiếng Việt hiển thị cho người dùng. */
  get userMessage(): string {
    return this.ui.message;
  }

  /** Lỗi theo từng trường khi VALIDATION_ERROR có `details` dạng { field: message }. */
  get fieldErrors(): Record<string, string> {
    const d = this.details;
    if (!d || typeof d !== 'object' || Array.isArray(d)) return {};
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(d)) {
      if (typeof v === 'string') out[k] = v;
      else if (Array.isArray(v) && typeof v[0] === 'string') out[k] = v[0];
    }
    return out;
  }
}

export function toApiError(body: unknown, status: number): ApiError {
  if (body && typeof body === 'object' && 'code' in body) {
    const b = body as Partial<ErrorResponse>;
    if (isErrorCode(b.code)) {
      return new ApiError({
        code: b.code,
        status,
        serverMessage: typeof b.message === 'string' ? b.message : undefined,
        details: b.details ?? null,
      });
    }
  }
  return new ApiError({ code: 'UNKNOWN', status });
}

export function networkError(): ApiError {
  return new ApiError({ code: 'NETWORK_ERROR', status: 0 });
}
