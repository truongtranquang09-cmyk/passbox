import { createUserStore } from '@/shared/lib/userStore';
import type { Offer } from './constants';

/**
 * Contract chưa có danh sách hay chi tiết Offer, chỉ có OfferDto trong phản hồi của POST. Mỗi lần gửi hoặc
 * phản hồi thành công, lưu lại OfferDto trên thiết bị này để còn hiển thị và đặt hàng.
 */
const store = createUserStore<Record<string, Offer>>('passbox.offers', {});

export function saveOffer(userId: string, offer: Offer): void {
  store.write(userId, { ...store.read(userId), [offer.offerId]: offer });
}

export function getOffer(userId: string, offerId: string): Offer | undefined {
  return store.read(userId)[offerId];
}

export function useOffers(userId: string): Record<string, Offer> {
  return store.useStore(userId);
}

/** Đề xuất mới nhất của một tin (theo `createdAt`). */
export function latestOfferForListing(
  offers: Record<string, Offer>,
  listingId: string,
): Offer | undefined {
  return Object.values(offers)
    .filter((o) => o.listingId === listingId)
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))[0];
}
