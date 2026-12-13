import type { components } from '@passbox/contracts/api-types';

export type WalletTxType = components['schemas']['WalletTxType'];
export type WalletTx = components['schemas']['WalletTransactionItem'];

export const TX_TYPE_LABEL: Record<WalletTxType, string> = {
  TOPUP: 'Nạp tiền',
  WITHDRAW: 'Rút tiền',
  HOLD: 'Tạm giữ tiền ký quỹ',
  RELEASE: 'Giải ngân',
  REFUND: 'Hoàn tiền',
  FEE: 'Phí nền tảng',
  HUB_SHARE: 'Chia phí cho Hub',
  STORAGE_FEE: 'Phí lưu kho',
  PENALTY: 'Truy thu',
};

export type TxDirection = WalletTx['direction'];

/** Cách hiển thị theo `direction` do server trả; không suy luận thêm. */
export const TX_DIRECTION: Record<TxDirection, { sign: string; tone: string; note: string }> = {
  CREDIT: { sign: '+', tone: 'text-emerald-700', note: 'Cộng vào số dư khả dụng' },
  DEBIT: { sign: '−', tone: 'text-red-700', note: 'Trừ khỏi số dư khả dụng' },
  HOLD_LOCK: { sign: '', tone: 'text-amber-700', note: 'Chuyển sang tạm giữ' },
  HOLD_RELEASE: { sign: '', tone: 'text-slate-600', note: 'Hết tạm giữ' },
};
