import type { components } from '@passbox/contracts/api-types';

export type ListingFixture = components['schemas']['ListingDto'];
export type HubFixture = components['schemas']['HubDto'];

export function fakeListing(over: Partial<ListingFixture> = {}): ListingFixture {
  return {
    listingId: 'LST-1',
    sellerId: 'USR-SELLER',
    category: 'PHONES',
    title: 'iPhone 13 128GB',
    description: 'Máy đẹp, pin 90%',
    price: 9_500_000,
    wearPercent: 15,
    serialOrImei: '356938035643809',
    accessories: 'Sạc, hộp',
    sizeClass: 'S',
    videoUrl: 'https://cdn.example/video.mp4',
    imageUrls: [],
    location: { lat: 21.0054, lng: 105.8433 },
    distanceMeters: 850,
    status: 'OPEN',
    createdAt: '2026-12-12T09:00:00Z',
    ...over,
  };
}

export function fakeHub(over: Partial<HubFixture> = {}): HubFixture {
  return {
    hubId: 'HUB-1',
    name: 'Cửa hàng Minh Anh',
    address: '12 Tạ Quang Bửu',
    location: { lat: 21.006, lng: 105.844 },
    facilities: ['Camera'],
    openingHours: '08:00-22:00',
    totalSlots: 10,
    freeSlots: 4,
    distanceMeters: 300,
    status: 'ACTIVE',
    ...over,
  };
}

export function page<T>(
  items: T[],
  over: { page?: number; totalPages?: number; totalElements?: number } = {},
) {
  return {
    items,
    page: over.page ?? 0,
    size: 10,
    totalElements: over.totalElements ?? items.length,
    totalPages: over.totalPages ?? 1,
  };
}

/** Giả lập navigator.geolocation. */
export function mockGeolocation(result: { lat: number; lng: number } | 'denied') {
  Object.defineProperty(navigator, 'geolocation', {
    configurable: true,
    value: {
      getCurrentPosition: (
        ok: (p: GeolocationPosition) => void,
        fail: (e: { code: number }) => void,
      ) => {
        if (result === 'denied') fail({ code: 1 });
        else ok({ coords: { latitude: result.lat, longitude: result.lng } } as GeolocationPosition);
      },
    },
  });
}

export type OfferFixture = components['schemas']['OfferDto'];
export type OrderFixture = components['schemas']['OrderDto'];

export function fakeOffer(over: Partial<OfferFixture> = {}): OfferFixture {
  const now = Date.now();
  return {
    offerId: 'OFR-1',
    listingId: 'LST-1',
    buyerId: 'USR-BUYER',
    sellerId: 'USR-SELLER',
    proposerId: 'USR-BUYER',
    responderId: 'USR-SELLER',
    price: 300_000,
    round: 1,
    buyerRoundCount: 1,
    sellerRoundCount: 0,
    status: 'PENDING',
    createdAt: new Date(now).toISOString(),
    expiresAt: new Date(now + 24 * 3600_000).toISOString(),
    orderDeadline: null,
    ...over,
  };
}

export function fakeOrder(over: Partial<OrderFixture> = {}): OrderFixture {
  const now = Date.now();
  return {
    orderId: 'ORD-1',
    offerId: 'OFR-1',
    listingId: 'LST-1',
    buyerId: 'USR-BUYER',
    sellerId: 'USR-SELLER',
    handoverType: 'HUB',
    hubId: 'HUB-1',
    agreedPrice: 300_000,
    platformFee: 15_000,
    vat: 1_200,
    totalAmount: 316_200,
    storageFee: 0,
    status: 'PENDING_PAYMENT',
    createdAt: new Date(now).toISOString(),
    paymentExpiresAt: new Date(now + 15 * 60_000).toISOString(),
    ...over,
  };
}
