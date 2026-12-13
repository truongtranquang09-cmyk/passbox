const vndFormatter = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' });
const plainFormatter = new Intl.NumberFormat('vi-VN');

/** Định dạng số tiền nguyên VNĐ, ví dụ 316200 -> "316.200 ₫". Không tính toán nghiệp vụ. */
export function formatVnd(amount: number): string {
  if (!Number.isInteger(amount)) {
    throw new RangeError(`Số tiền phải là số nguyên VNĐ, nhận được ${amount}`);
  }
  return vndFormatter.format(amount);
}

/** Chỉ phần số có dấu chấm ngăn cách, không kèm ký hiệu tiền. */
export function formatVndNumber(amount: number): string {
  return plainFormatter.format(amount);
}

/** Chuyển chuỗi người dùng nhập (ví dụ "1.500.000") sang số nguyên; NaN nếu không hợp lệ. */
export function parseVnd(input: string): number {
  const digits = input.replace(/[.\s,₫đ]/gi, '');
  if (!/^\d+$/.test(digits)) return Number.NaN;
  return Number(digits);
}

/** Tỷ lệ thập phân của server (0.05) -> chuỗi phần trăm hiển thị ("5%"). Chỉ dùng để hiển thị. */
export function formatRate(rate: number): string {
  return `${Number((rate * 100).toFixed(2))}%`;
}

/** Phần trăm người dùng nhập ("5") -> tỷ lệ thập phân gửi lại cho server (0.05). */
export function parseRatePercent(percent: number): number {
  return Number((percent / 100).toFixed(4));
}
