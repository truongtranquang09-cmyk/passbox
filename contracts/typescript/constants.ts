/**
 * PassBox Business & Timer Constants Contract
 * Sources: Bảng 2.5 (QT01–QT18), Mục 1.2.3, Mục 5.2.3, DECISIONS.md (D-03, D-04, D-06, D-07, D-08, D-14, D-20, D-22)
 */

export const PASSBOX_CONSTANTS = {
  CURRENCY: 'VND',
  TIMEZONE: 'UTC',

  FEE: {
    PLATFORM_FEE_RATE: 0.05,
    /** x-decision: D-04 (minh họa 8%, cấu hình được bởi Admin) */
    DEFAULT_VAT_RATE: 0.08,
    HUB_SHARE_RATE: 0.4,
    STORAGE_FEE_PER_DAY_VND: 10_000,
    STORAGE_FEE_MAX_DAYS: 3,
    STORAGE_FEE_CAP_RATE: 0.2,
    /** x-decision: D-07 */
    ROUNDING_MODE: 'FLOOR',
  },

  CREDIT: {
    INITIAL_SCORE: 80,
    MIN_SCORE_THRESHOLD: 50,
    HIGH_VALUE_LIMIT_VND: 1_000_000,
    DELTA_SUCCESS: 5,
    DELTA_COMMITMENT_VIOLATION: -20,
    DELTA_QUALITY_FRAUD: -50,
  },

  SEARCH: {
    DEFAULT_RADIUS_KM: 3,
    MAX_RADIUS_KM: 5,
    DEFAULT_PAGE: 0,
    DEFAULT_PAGE_SIZE: 20,
    MAX_PAGE_SIZE: 100,
  },

  NEGOTIATION: {
    OFFER_EXPIRY_HOURS: 24,
    MAX_ROUNDS_PER_SIDE: 3,
    ACCEPTED_ORDER_DEADLINE_HOURS: 2,
  },

  TIMERS: {
    PAYMENT_EXPIRES_MINUTES: 15,
    PAYMENT_RECONCILE_THRESHOLD_MINUTES: 2,
    SELLER_HUB_DROPOFF_HOURS: 24,
    P2P_HANDOVER_HOURS: 48,
    BUYER_HUB_PICKUP_HOURS: 48,
    INSPECTION_TEST_MINUTES: 15,
    INSPECTION_DECISION_MINUTES: 5,
    INSPECTION_TOTAL_MINUTES: 20,
    INSPECTION_WARNING_AT_MINUTE: 10,
    ELECTRONIC_WARRANTY_HOLD_HOURS: 24,
    HIDDEN_DEFECT_RETURN_HOURS: 24,
    SELLER_RETURN_RECLAIM_DAYS: 3,
    DISPUTE_SLA_BUSINESS_DAYS: 3,
    DISPUTE_APPEAL_HOURS: 48,
  },

  AUTH: {
    /** x-decision: D-06 */
    JWT_ACCESS_TOKEN_MINUTES: 15,
    JWT_REFRESH_TOKEN_DAYS: 7,
  },

  HUB: {
    MIN_DAILY_OPEN_HOURS: 12,
  },
} as const;

export const ELECTRONIC_CATEGORIES = [
  'ELECTRONICS',
  'COMPUTERS',
  'PHONES',
] as const;

export const ORDER_TERMINAL_STATES = [
  'COMPLETED',
  'REFUNDED',
  'CANCELLED',
] as const;

export function calculateOrderBreakdown(
  agreedPrice: number,
  feeRate = PASSBOX_CONSTANTS.FEE.PLATFORM_FEE_RATE,
  vatRate = PASSBOX_CONSTANTS.FEE.DEFAULT_VAT_RATE
): { agreedPrice: number; platformFee: number; vat: number; totalAmount: number } {
  const platformFee = Math.floor(agreedPrice * feeRate);
  const vat = Math.floor(platformFee * vatRate);
  return {
    agreedPrice,
    platformFee,
    vat,
    totalAmount: agreedPrice + platformFee + vat,
  };
}
