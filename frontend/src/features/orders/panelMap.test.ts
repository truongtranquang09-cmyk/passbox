import { describe, expect, it } from 'vitest';
import {
  ORDER_STATUSES,
  isTerminal,
  panelCell,
  tabOf,
  type OrderRole,
  type PanelAction,
} from './panelMap';
import type { HandoverType } from './hooks';

type Key = `${string}|${OrderRole}|${HandoverType}`;

/**
 * Bảng kỳ vọng viết tay theo order-state-machine.yaml: 10 trạng thái × 2 vai trò × 2 hình thức giao nhận = 40 ô.
 * Đổi hành vi của panelMap phải sửa bảng này, nên không thể đổi lặng lẽ.
 */
const EXPECTED: Record<Key, PanelAction[]> = {
  'PENDING_PAYMENT|BUYER|HUB': ['PAY'],
  'PENDING_PAYMENT|BUYER|P2P': ['PAY'],
  'PENDING_PAYMENT|SELLER|HUB': [],
  'PENDING_PAYMENT|SELLER|P2P': [],
  'ESCROWED|BUYER|HUB': ['HUB_INFO'],
  'ESCROWED|BUYER|P2P': ['P2P_SCAN'],
  'ESCROWED|SELLER|HUB': ['HUB_INFO'],
  'ESCROWED|SELLER|P2P': ['P2P_QR'],
  'STORED|BUYER|HUB': ['PICKUP_CODE', 'HUB_INFO', 'STORAGE_WARNING'],
  'STORED|BUYER|P2P': ['PICKUP_CODE', 'HUB_INFO', 'STORAGE_WARNING'],
  'STORED|SELLER|HUB': [],
  'STORED|SELLER|P2P': [],
  'INSPECTING|BUYER|HUB': ['INSPECT_DECISION'],
  'INSPECTING|BUYER|P2P': ['INSPECT_DECISION'],
  'INSPECTING|SELLER|HUB': [],
  'INSPECTING|SELLER|P2P': [],
  'HOLDING|BUYER|HUB': ['DISPUTE_OPEN'],
  'HOLDING|BUYER|P2P': ['DISPUTE_OPEN'],
  'HOLDING|SELLER|HUB': [],
  'HOLDING|SELLER|P2P': [],
  'DISPUTED|BUYER|HUB': ['DISPUTE_VIEW'],
  'DISPUTED|BUYER|P2P': ['DISPUTE_VIEW'],
  'DISPUTED|SELLER|HUB': ['DISPUTE_VIEW'],
  'DISPUTED|SELLER|P2P': ['DISPUTE_VIEW'],
  'RETURNING|BUYER|HUB': ['RESULT'],
  'RETURNING|BUYER|P2P': ['RESULT'],
  'RETURNING|SELLER|HUB': ['HUB_INFO'],
  'RETURNING|SELLER|P2P': ['HUB_INFO'],
  'COMPLETED|BUYER|HUB': ['RESULT', 'REVIEW'],
  'COMPLETED|BUYER|P2P': ['RESULT', 'REVIEW'],
  'COMPLETED|SELLER|HUB': ['RESULT', 'REVIEW'],
  'COMPLETED|SELLER|P2P': ['RESULT', 'REVIEW'],
  'REFUNDED|BUYER|HUB': ['RESULT'],
  'REFUNDED|BUYER|P2P': ['RESULT'],
  'REFUNDED|SELLER|HUB': ['RESULT'],
  'REFUNDED|SELLER|P2P': ['RESULT'],
  'CANCELLED|BUYER|HUB': ['RESULT'],
  'CANCELLED|BUYER|P2P': ['RESULT'],
  'CANCELLED|SELLER|HUB': ['RESULT'],
  'CANCELLED|SELLER|P2P': ['RESULT'],
};

const CELLS = ORDER_STATUSES.flatMap((s) =>
  (['BUYER', 'SELLER'] as const).flatMap((r) =>
    (['HUB', 'P2P'] as const).map((h) => [s, r, h] as const),
  ),
);

describe('panelCell: bảng (trạng thái, vai trò, giao nhận)', () => {
  it('bảng kỳ vọng phủ đủ 40 ô', () => {
    expect(CELLS).toHaveLength(40);
    expect(Object.keys(EXPECTED)).toHaveLength(40);
  });

  it.each(CELLS)('%s / %s / %s', (status, role, handover) => {
    const cell = panelCell(status, role, handover);
    expect(cell.actions).toEqual(EXPECTED[`${status}|${role}|${handover}`]);
    expect(cell.title.length).toBeGreaterThan(5);
  });

  it('chỉ P2P mới có QR; chỉ người bán lấy QR, chỉ người mua quét', () => {
    for (const [s, r, h] of CELLS) {
      const a = panelCell(s, r, h).actions;
      if (a.includes('P2P_QR')) expect([s, r, h]).toEqual(['ESCROWED', 'SELLER', 'P2P']);
      if (a.includes('P2P_SCAN')) expect([s, r, h]).toEqual(['ESCROWED', 'BUYER', 'P2P']);
    }
  });

  it('người bán không bao giờ có nút quyết định, thanh toán hay khiếu nại lỗi ẩn', () => {
    for (const s of ORDER_STATUSES) {
      for (const h of ['HUB', 'P2P'] as const) {
        const a = panelCell(s, 'SELLER', h).actions;
        expect(a).not.toContain('INSPECT_DECISION');
        expect(a).not.toContain('PAY');
        expect(a).not.toContain('DISPUTE_OPEN');
      }
    }
  });

  it('mọi trạng thái có hạn chót đều trỏ đúng trường hạn của server', () => {
    expect(panelCell('PENDING_PAYMENT', 'BUYER', 'HUB').deadline?.field).toBe('paymentExpiresAt');
    expect(panelCell('ESCROWED', 'SELLER', 'HUB').deadline?.field).toBe('sellerDeadline');
    expect(panelCell('STORED', 'BUYER', 'HUB').deadline?.field).toBe('buyerDeadline');
    expect(panelCell('INSPECTING', 'BUYER', 'HUB').deadline?.field).toBe('inspectionDeadline');
    expect(panelCell('HOLDING', 'BUYER', 'HUB').deadline?.field).toBe('holdUntil');
    expect(panelCell('DISPUTED', 'BUYER', 'HUB').deadline?.field).toBe('evidenceReturnDeadline');
    expect(panelCell('RETURNING', 'SELLER', 'HUB').deadline?.field).toBe('returnDeadline');
    expect(panelCell('COMPLETED', 'BUYER', 'HUB').deadline).toBeUndefined();
  });

  it('phân nhóm tab và trạng thái cuối', () => {
    expect(ORDER_STATUSES.map(tabOf)).toEqual([
      'ACTIVE',
      'ACTIVE',
      'ACTIVE',
      'ACTIVE',
      'ACTIVE',
      'ACTIVE',
      'ACTIVE',
      'DONE',
      'CLOSED',
      'CLOSED',
    ]);
    expect(ORDER_STATUSES.filter(isTerminal)).toEqual(['COMPLETED', 'REFUNDED', 'CANCELLED']);
  });
});
