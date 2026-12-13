import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { MoneyBreakdown } from './MoneyBreakdown';
import { StatusBadge } from './StatusBadge';
import { Button } from './Button';
import { ORDER_STATUS_LABEL } from '@/shared/lib/orderStatus';

describe('MoneyBreakdown', () => {
  it('hiển thị đúng ba thành phần và tổng do server trả, tách bạch', () => {
    render(
      <MoneyBreakdown agreedPrice={300000} platformFee={15000} vat={1200} totalAmount={316200} />,
    );
    const text = (s: string) => s.replace(/\s/g, ' ');
    expect(text(screen.getByText('Giá thỏa thuận').nextSibling!.textContent!)).toBe('300.000 ₫');
    expect(text(screen.getByText('Phí sàn').nextSibling!.textContent!)).toBe('15.000 ₫');
    expect(text(screen.getByText('VAT trên phí sàn').nextSibling!.textContent!)).toBe('1.200 ₫');
    expect(text(screen.getByText('Tổng thanh toán').nextSibling!.textContent!)).toBe('316.200 ₫');
  });
});

describe('StatusBadge', () => {
  it('có nhãn tiếng Việt cho cả 10 trạng thái', () => {
    expect(Object.keys(ORDER_STATUS_LABEL)).toHaveLength(10);
    render(<StatusBadge status="HOLDING" />);
    expect(screen.getByText('Đang bảo đảm 24 giờ')).toBeInTheDocument();
  });
});

describe('Button', () => {
  it('loading vô hiệu nút để chống bấm đúp', () => {
    render(<Button loading>Thanh toán</Button>);
    expect(screen.getByRole('button', { name: /Thanh toán/ })).toBeDisabled();
  });
});

describe('MapView', () => {
  it('bỏ qua marker có tọa độ sai thay vì làm sập màn hình', async () => {
    const { MapView } = await import('./MapView');
    const { render } = await import('@testing-library/react');
    expect(() =>
      render(
        <MapView
          center={{ lat: Number.NaN, lng: 105 }}
          markers={[
            { id: 'a', lat: -Infinity, lng: Number.NaN, label: 'hỏng' },
            { id: 'b', lat: 21, lng: 105, label: 'tốt' },
          ]}
        />,
      ),
    ).not.toThrow();
  });
});
