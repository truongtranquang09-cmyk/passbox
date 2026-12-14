import { PASSBOX_CONSTANTS } from '@passbox/contracts/constants';
import type { components } from '@passbox/contracts/api-types';

export type Offer = components['schemas']['OfferDto'];
export type OfferStatus = components['schemas']['OfferStatus'];
export type OfferAction = components['schemas']['OfferAction'];
export type OfferRole = 'BUYER' | 'SELLER';

export const MIN_OFFER_VND = 1000;
export const MAX_ROUNDS = PASSBOX_CONSTANTS.NEGOTIATION.MAX_ROUNDS_PER_SIDE;

export const OFFER_STATUS_LABEL: Record<OfferStatus, string> = {
  PENDING: 'Đang chờ phản hồi',
  ACCEPTED: 'Đã được chấp nhận',
  DECLINED: 'Đã bị từ chối',
  COUNTERED: 'Đã có đề xuất ngược',
  EXPIRED: 'Đã hết hạn',
  CONSUMED: 'Đã tạo đơn hàng',
};

export const OFFER_ACTION_LABEL: Record<OfferAction, string> = {
  ACCEPT: 'Chấp nhận',
  DECLINE: 'Từ chối',
  COUNTER: 'Đề xuất giá khác',
};
