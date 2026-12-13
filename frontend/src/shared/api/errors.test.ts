import { describe, expect, it } from 'vitest';
import { ERROR_CODES, ERROR_HTTP_STATUS } from '@passbox/contracts/error-codes';
import { ApiError, ERROR_UI, networkError, toApiError } from './errors';

describe('bảng ánh xạ mã lỗi', () => {
  it('phủ đủ mọi mã lỗi của contract bằng thông báo tiếng Việt', () => {
    for (const code of Object.values(ERROR_CODES)) {
      const ui = ERROR_UI[code];
      expect(ui, code).toBeDefined();
      expect(ui.message.length, code).toBeGreaterThan(10);
    }
    expect(Object.keys(ERROR_UI).sort()).toEqual(Object.values(ERROR_CODES).slice().sort());
  });

  it('gắn đúng hành động cho các mã quan trọng', () => {
    expect(ERROR_UI.UNAUTHORIZED.action).toBe('logout');
    expect(ERROR_UI.KYC_REQUIRED.action).toBe('goto-kyc');
    expect(ERROR_UI.INSUFFICIENT_BALANCE.action).toBe('topup-or-qr');
    expect(ERROR_UI.VALIDATION_ERROR.action).toBe('show-field-errors');
    expect(ERROR_UI.INVALID_TRANSITION.action).toBe('refresh-data');
  });

  it('có 18 mã như contract', () => {
    expect(Object.keys(ERROR_HTTP_STATUS)).toHaveLength(18);
  });
});

describe('toApiError', () => {
  it('chuẩn hóa {code, message, details}', () => {
    const e = toApiError({ code: 'INSUFFICIENT_BALANCE', message: 'x', details: null }, 422);
    expect(e).toBeInstanceOf(ApiError);
    expect(e.code).toBe('INSUFFICIENT_BALANCE');
    expect(e.status).toBe(422);
    expect(e.userMessage).toContain('Số dư ví không đủ');
  });
  it('đọc lỗi theo từng trường từ details', () => {
    const e = toApiError(
      {
        code: 'VALIDATION_ERROR',
        message: 'x',
        details: { price: 'Giá tối thiểu 1.000', title: ['Quá ngắn'] },
      },
      400,
    );
    expect(e.fieldErrors).toEqual({ price: 'Giá tối thiểu 1.000', title: 'Quá ngắn' });
  });
  it('body lạ thành UNKNOWN, mất mạng thành NETWORK_ERROR', () => {
    expect(toApiError({ foo: 1 }, 500).code).toBe('UNKNOWN');
    expect(toApiError({ code: 'KHONG_CO', message: '' }, 500).code).toBe('UNKNOWN');
    expect(networkError().userMessage).toContain('kết nối');
  });
});
