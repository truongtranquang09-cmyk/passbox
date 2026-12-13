import { describe, expect, it } from 'vitest';
import { calculateOrderBreakdown } from '@passbox/contracts/constants';
import vectors from '../../../../contracts/domain/money-test-vectors.json';
import { formatRate, formatVnd, parseRatePercent, parseVnd } from './money';

const nbsp = /\s/g;
const norm = (s: string) => s.replace(nbsp, ' ');

describe('formatVnd', () => {
  it('định dạng số nguyên theo vi-VN', () => {
    expect(norm(formatVnd(316200))).toBe('316.200 ₫');
    expect(norm(formatVnd(0))).toBe('0 ₫');
    expect(norm(formatVnd(1000000))).toBe('1.000.000 ₫');
  });
  it('từ chối số thập phân vì tiền luôn là số nguyên VNĐ', () => {
    expect(() => formatVnd(1000.5)).toThrow(RangeError);
  });
});

describe('parseVnd và tỷ lệ', () => {
  it('đọc chuỗi người dùng nhập', () => {
    expect(parseVnd('1.500.000')).toBe(1500000);
    expect(parseVnd('300000 ₫')).toBe(300000);
    expect(parseVnd('abc')).toBeNaN();
  });
  it('đổi qua lại giữa tỷ lệ thập phân và phần trăm', () => {
    expect(formatRate(0.05)).toBe('5%');
    expect(formatRate(0.08)).toBe('8%');
    expect(parseRatePercent(5)).toBe(0.05);
  });
});

interface Vec {
  id: string;
  input: { agreedPrice?: number };
  expected: { platformFee?: number; vat?: number; totalAmount?: number };
}

describe('money-test-vectors.json', () => {
  const list = (vectors as { vectors: Vec[] }).vectors.filter(
    (v) => v.input.agreedPrice !== undefined && v.expected.totalAmount !== undefined,
  );

  it('có vector để kiểm', () => {
    expect(list.length).toBeGreaterThan(5);
  });

  it.each(list.map((v) => [v.id, v] as const))(
    '%s: ba thành phần cộng đúng tổng và hiển thị đúng',
    (_id, v) => {
      const { agreedPrice } = v.input;
      const { platformFee, vat, totalAmount } = v.expected;
      expect(agreedPrice! + platformFee! + vat!).toBe(totalAmount);
      // Hàm tham chiếu trong contract khớp vector; frontend chỉ dùng để dựng dữ liệu giả, không tính phí khi chạy thật.
      expect(calculateOrderBreakdown(agreedPrice!)).toEqual({
        agreedPrice,
        platformFee,
        vat,
        totalAmount,
      });
      expect(norm(formatVnd(totalAmount!))).toMatch(/₫$/);
    },
  );
});
