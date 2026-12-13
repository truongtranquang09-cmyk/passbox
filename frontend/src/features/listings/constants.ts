import { ELECTRONIC_CATEGORIES, PASSBOX_CONSTANTS } from '@passbox/contracts/constants';
import type { components } from '@passbox/contracts/api-types';

export type Listing = components['schemas']['ListingDto'];
export type Hub = components['schemas']['HubDto'];
export type ListingCategory = components['schemas']['ListingCategory'];
export type ListingSize = components['schemas']['ListingSize'];
export type ListingStatus = components['schemas']['ListingStatus'];

export const DEFAULT_RADIUS_KM = PASSBOX_CONSTANTS.SEARCH.DEFAULT_RADIUS_KM;
export const MAX_RADIUS_KM = PASSBOX_CONSTANTS.SEARCH.MAX_RADIUS_KM;
export const SEARCH_PAGE_SIZE = 10;

export const CATEGORY_LABEL: Record<ListingCategory, string> = {
  ELECTRONICS: 'Đồ điện tử',
  COMPUTERS: 'Máy tính',
  PHONES: 'Điện thoại',
  HOME_APPLIANCES: 'Đồ gia dụng',
  FASHION: 'Thời trang',
  OTHER: 'Khác',
};
export const CATEGORIES = Object.keys(CATEGORY_LABEL) as ListingCategory[];

export const SIZE_LABEL: Record<ListingSize, string> = {
  S: 'Nhỏ (S)',
  M: 'Vừa (M)',
  L: 'Lớn (L)',
};

export const STATUS_LABEL: Record<ListingStatus, string> = {
  OPEN: 'Đang bán',
  RESERVED: 'Đang được đặt mua',
  SOLD: 'Đã bán',
  CLOSED: 'Đã đóng',
};

/** Danh mục bắt buộc Serial/IMEI (QT02). Danh sách lấy từ contract; server vẫn là nơi quyết định. */
export function requiresSerial(category: ListingCategory | ''): boolean {
  return category !== '' && (ELECTRONIC_CATEGORIES as readonly string[]).includes(category);
}

/** Bán kính luôn nằm trong [0,1 ; 5] km theo contract. */
export function clampRadius(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_RADIUS_KM;
  return Math.min(MAX_RADIUS_KM, Math.max(0.1, value));
}
