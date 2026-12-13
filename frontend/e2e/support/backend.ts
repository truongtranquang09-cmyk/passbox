import type { BrowserContext, Page, Route } from '@playwright/test';

/**
 * Backend giả có kịch bản cho E2E: một máy trạng thái đơn tối giản theo contracts/domain/order-state-machine.yaml.
 * Các mốc giờ không chờ thật: `fire(...)` giả lập TimerService (TMR-xx) của backend.
 * Chỉ dùng để kiểm tra frontend; KHÔNG thay thế E2E với backend thật.
 */
export const API = 'http://127.0.0.1:4010';

export type Role = 'USER' | 'HUB_STAFF' | 'ARBITRATOR' | 'ADMIN' | 'PARTNER';
export interface Actor {
  userId: string;
  fullName: string;
  phone: string;
  role: Role;
  hubId?: string;
}

export const ACTORS = {
  buyer: { userId: 'USR-BUYER', fullName: 'Người Mua', phone: '0901000001', role: 'USER' },
  seller: { userId: 'USR-SELLER', fullName: 'Người Bán', phone: '0901000002', role: 'USER' },
  staff: {
    userId: 'USR-STAFF',
    fullName: 'Nhân Viên Hub',
    phone: '0901000003',
    role: 'HUB_STAFF',
    hubId: 'HUB-1',
  },
  arb: { userId: 'USR-ARB', fullName: 'Trọng Tài', phone: '0901000004', role: 'ARBITRATOR' },
} satisfies Record<string, Actor>;

const ELECTRONIC = ['ELECTRONICS', 'COMPUTERS', 'PHONES'];
const h = (n: number) => new Date(Date.now() + n * 3600_000).toISOString();

type Json = Record<string, unknown>;
type Order = Json & { orderId: string; status: string; listingId: string; handoverType: string };

function profile(a: Actor) {
  return { ...a, ekycStatus: 'VERIFIED', creditScore: 80, isActive: true };
}

export class MockBackend {
  listing: Json;
  offer: Json;
  orders = new Map<string, Order>();
  disputes = new Map<string, Json>();
  evidences: Json[] = [];
  pickupCodes = new Map<string, string>();
  qrTokens = new Map<string, string>();
  balance = 1_000_000;
  seq = 0;
  /** Ghi lại mọi request để kiểm tra header (ví dụ Idempotency-Key). */
  log: { method: string; path: string; headers: Record<string, string>; body: unknown }[] = [];

  constructor(opts: { category?: string } = {}) {
    this.listing = {
      listingId: 'LST-1',
      sellerId: ACTORS.seller.userId,
      category: opts.category ?? 'FASHION',
      title: 'Áo khoác da cũ',
      description: 'Còn mới 90%',
      price: 300_000,
      wearPercent: 10,
      accessories: 'Hộp',
      sizeClass: 'S',
      videoUrl: 'https://cdn.example/v.mp4',
      imageUrls: [],
      location: { lat: 21.0054, lng: 105.8433 },
      distanceMeters: 500,
      status: 'OPEN',
      createdAt: '2026-12-12T09:00:00Z',
    };
    this.offer = {
      offerId: 'OFR-1',
      listingId: 'LST-1',
      buyerId: ACTORS.buyer.userId,
      sellerId: ACTORS.seller.userId,
      proposerId: ACTORS.buyer.userId,
      responderId: ACTORS.seller.userId,
      price: 300_000,
      round: 1,
      buyerRoundCount: 1,
      sellerRoundCount: 0,
      status: 'ACCEPTED',
      createdAt: h(-0.2),
      expiresAt: h(23),
      orderDeadline: h(1.5),
    };
  }

  get order(): Order {
    const o = [...this.orders.values()][0];
    if (!o) throw new Error('Chưa có đơn');
    return o;
  }

  /** Mô phỏng TimerService và các sự kiện WS đi kèm; trả về sự kiện để test đẩy vào trình duyệt của người mua. */
  fire(
    timer:
      | 'PAYMENT_EXPIRED'
      | 'SELLER_SHIP_EXPIRED'
      | 'BUYER_PICKUP_EXPIRED'
      | 'WARRANTY_EXPIRED'
      | 'P2P_EXPIRED',
  ): Json {
    const o = this.order;
    switch (timer) {
      case 'PAYMENT_EXPIRED':
        this.setStatus(o, 'CANCELLED');
        this.listing.status = 'OPEN';
        return { event: 'ORDER_CANCELLED', orderId: o.orderId, reason: 'PAYMENT_EXPIRED' };
      case 'SELLER_SHIP_EXPIRED':
      case 'P2P_EXPIRED':
        this.setStatus(o, 'CANCELLED');
        this.listing.status = 'OPEN';
        this.balance += Number(o.totalAmount);
        return {
          event: 'ORDER_CANCELLED',
          orderId: o.orderId,
          reason: timer === 'P2P_EXPIRED' ? 'P2P_HANDOVER_EXPIRED' : 'SELLER_SHIP_EXPIRED',
          refundedAmount: o.totalAmount,
          creditDelta: timer === 'P2P_EXPIRED' ? 0 : -20,
        };
      case 'BUYER_PICKUP_EXPIRED':
        this.setStatus(o, 'RETURNING');
        o.returnDeadline = h(72);
        return {
          event: 'ORDER_RETURNING',
          orderId: o.orderId,
          returnDeadline: o.returnDeadline,
          buyerCreditDelta: -20,
        };
      case 'WARRANTY_EXPIRED':
        this.setStatus(o, 'COMPLETED');
        this.listing.status = 'SOLD';
        return {
          event: 'ORDER_COMPLETED',
          orderId: o.orderId,
          releasedAmount: o.agreedPrice,
          creditDelta: 5,
        };
    }
  }

  private setStatus(o: Order, s: string) {
    o.status = s;
  }

  private fresh(): Order {
    return this.order;
  }

  async attach(
    context: BrowserContext,
    actor: Actor,
    opts: { signedIn?: boolean } = {},
  ): Promise<void> {
    const signedIn = opts.signedIn ?? true;
    if (signedIn) {
      await context.addInitScript(
        ([session, offers, key]) => {
          // Chỉ gieo một lần để các lần tải lại trang không ghi đè dữ liệu app đã lưu.
          if (localStorage.getItem('e2e.seeded')) return;
          localStorage.setItem('e2e.seeded', '1');
          localStorage.setItem('passbox.session', session!);
          localStorage.setItem(key!, offers!);
        },
        [
          JSON.stringify({
            accessToken: `tok:${actor.userId}`,
            refreshToken: `ref:${actor.userId}`,
            user: profile(actor),
          }),
          JSON.stringify({ 'OFR-1': this.offer }),
          `passbox.offers.${ACTORS.buyer.userId}`,
        ],
      );
    }
    await context.route(`${API}/**`, (route) => this.handle(route, actor));
  }

  private json(route: Route, body: unknown, status = 200) {
    return route.fulfill({
      status,
      contentType: 'application/json',
      headers: {
        'access-control-allow-origin': '*',
        'access-control-allow-headers': '*',
        'access-control-allow-methods': '*',
      },
      body: JSON.stringify(body),
    });
  }

  private err(route: Route, status: number, code: string, message = code) {
    return this.json(route, { code, message }, status);
  }

  private async handle(route: Route, actor: Actor): Promise<void> {
    const req = route.request();
    if (req.method() === 'OPTIONS') return this.json(route, {}, 204);
    const url = new URL(req.url());
    const path = url.pathname;
    const method = req.method();
    const body = req.postData() ? (JSON.parse(req.postData()!) as Json) : undefined;
    this.log.push({ method, path, headers: req.headers(), body });
    const m = (re: RegExp) => path.match(re);
    const L = this.listing;

    if (path === '/auth/login' && method === 'POST') {
      return this.json(route, {
        accessToken: `tok:${actor.userId}`,
        refreshToken: `ref:${actor.userId}`,
        tokenType: 'Bearer',
        expiresInSeconds: 900,
        user: profile(actor),
      });
    }
    if (path === '/auth/refresh') {
      return this.json(route, {
        accessToken: `tok:${actor.userId}`,
        refreshToken: `ref:${actor.userId}`,
        tokenType: 'Bearer',
        expiresInSeconds: 900,
        user: profile(actor),
      });
    }
    if (path === '/wallet') {
      return this.json(route, {
        walletId: 'W',
        ownerType: 'USER',
        availableBalance: this.balance,
        holdingBalance: 0,
        updatedAt: h(0),
      });
    }
    if (path === '/listings' && method === 'GET') {
      return this.json(route, { items: [L], page: 0, size: 10, totalElements: 1, totalPages: 1 });
    }
    if (m(/^\/listings\/LST-1$/)) return this.json(route, L);
    if (path === '/hubs') {
      return this.json(route, {
        items: [
          {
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
            slots: [{ slotId: 'SLOT-A1', code: 'A-1', size: 'S', status: 'FREE' }],
          },
        ],
        page: 0,
        size: 50,
        totalElements: 1,
        totalPages: 1,
      });
    }

    if (path === '/orders' && method === 'POST') {
      if (!req.headers()['idempotency-key'])
        return this.err(route, 400, 'VALIDATION_ERROR', 'Thiếu Idempotency-Key');
      if (L.status !== 'OPEN') return this.err(route, 409, 'LISTING_RESERVED');
      const handover = String(body?.handoverType);
      const o: Order = {
        orderId: `ORD-${++this.seq}`,
        offerId: 'OFR-1',
        listingId: 'LST-1',
        buyerId: ACTORS.buyer.userId,
        sellerId: ACTORS.seller.userId,
        handoverType: handover,
        hubId: handover === 'HUB' ? String(body?.hubId) : null,
        agreedPrice: 300_000,
        platformFee: 15_000,
        vat: 1_200,
        totalAmount: 316_200,
        storageFee: 0,
        status: 'PENDING_PAYMENT',
        createdAt: h(0),
        paymentExpiresAt: h(0.25),
      };
      this.orders.set(o.orderId, o);
      L.status = 'RESERVED';
      return this.json(route, o, 201);
    }
    const om = m(/^\/orders\/([^/]+)(?:\/(.+))?$/);
    if (om) {
      const o = this.orders.get(om[1]!);
      const sub = om[2];
      if (!o) return this.err(route, 404, 'NOT_FOUND');
      const uid = actor.userId;
      const party = uid === o.buyerId || uid === o.sellerId;
      const hubOk = actor.role === 'HUB_STAFF' && o.hubId === actor.hubId;
      const staffOrAdmin = actor.role === 'ARBITRATOR' || actor.role === 'ADMIN';
      if (!sub && method === 'GET') {
        return party || hubOk || staffOrAdmin
          ? this.json(route, o)
          : this.err(route, 403, 'FORBIDDEN');
      }
      if (sub === 'payments' && method === 'POST') {
        if (o.status !== 'PENDING_PAYMENT') return this.err(route, 409, 'INVALID_TRANSITION');
        if (this.balance < Number(o.totalAmount))
          return this.err(route, 422, 'INSUFFICIENT_BALANCE');
        this.balance -= Number(o.totalAmount);
        o.status = 'ESCROWED';
        o.sellerDeadline = h(o.handoverType === 'HUB' ? 24 : 48);
        return this.json(route, { paymentId: 'PAY-1', status: 'PAID', amount: o.totalAmount }, 201);
      }
      if (sub === 'cancel' && method === 'POST') {
        o.status = 'CANCELLED';
        L.status = 'OPEN';
        return this.json(route, o);
      }
      if (sub === 'handover/qr' && method === 'GET') {
        if (uid !== o.sellerId || o.handoverType !== 'P2P' || o.status !== 'ESCROWED')
          return this.err(route, 409, 'INVALID_TRANSITION');
        const t = `QR-${o.orderId}-${++this.seq}`;
        this.qrTokens.set(o.orderId, t);
        return this.json(route, { orderId: o.orderId, qrToken: t, expiresAt: h(0.1) });
      }
      if (sub === 'handover/scan' && method === 'POST') {
        if (uid !== o.buyerId || this.qrTokens.get(o.orderId) !== body?.qrToken)
          return this.err(route, 400, 'VALIDATION_ERROR', 'Mã QR không hợp lệ hoặc đã dùng');
        this.qrTokens.delete(o.orderId);
        o.status = 'COMPLETED';
        L.status = 'SOLD';
        return this.json(route, o);
      }
      if (sub === 'accept' && method === 'POST') {
        if (o.status !== 'INSPECTING') return this.err(route, 409, 'INVALID_TRANSITION');
        if (ELECTRONIC.includes(String(L.category))) {
          o.status = 'HOLDING';
          o.holdUntil = h(24);
          return this.json(route, {
            orderId: o.orderId,
            status: 'HOLDING',
            holdUntil: o.holdUntil,
          });
        }
        o.status = 'COMPLETED';
        L.status = 'SOLD';
        return this.json(route, {
          orderId: o.orderId,
          status: 'COMPLETED',
          releasedAmount: o.agreedPrice,
        });
      }
      if (sub === 'reject' && method === 'POST') {
        if (o.status !== 'INSPECTING') return this.err(route, 409, 'INVALID_TRANSITION');
        o.status = 'DISPUTED';
        const d = {
          disputeId: 'DSP-1',
          orderId: o.orderId,
          openedBy: uid,
          reason: String(body?.reason),
          status: 'OPEN',
          itemAtHub: true,
          createdAt: h(0),
        };
        this.disputes.set('DSP-1', d);
        for (const u of (body?.evidenceUrls as string[] | undefined) ?? []) {
          this.evidences.push({
            evidenceId: `EV-${++this.seq}`,
            orderId: o.orderId,
            uploadedBy: uid,
            type: 'PHOTO',
            url: u,
            createdAt: h(0),
          });
        }
        return this.json(route, d);
      }
    }

    if (m(/^\/hub\/orders\/([^/]+)\/check-in$/) && method === 'POST') {
      const o = this.orders.get(m(/^\/hub\/orders\/([^/]+)\/check-in$/)![1]!);
      if (!o || o.hubId !== actor.hubId) return this.err(route, 403, 'FORBIDDEN');
      if (o.status !== 'ESCROWED') return this.err(route, 409, 'INVALID_TRANSITION');
      o.status = 'STORED';
      o.buyerDeadline = h(48);
      this.pickupCodes.set(o.orderId, '482913');
      return this.json(route, {
        orderId: o.orderId,
        status: 'STORED',
        sealCode: 'SEAL-88213',
        pickupDeadline: o.buyerDeadline,
      });
    }
    if (m(/^\/hub\/orders\/([^/]+)\/seal-label$/)) {
      const id = m(/^\/hub\/orders\/([^/]+)\/seal-label$/)![1]!;
      return this.json(route, {
        orderId: id,
        sealCode: 'SEAL-88213',
        hubId: 'HUB-1',
        slotCode: 'A-1',
        barcodeValue: 'SEAL-88213',
        printableHtml: '<div><b>SEAL-88213</b></div>',
      });
    }
    if (path === '/hub/pickups/verify' && method === 'POST') {
      const entry = [...this.pickupCodes.entries()].find(([, c]) => c === body?.pickupCode);
      const o = entry ? this.orders.get(entry[0]) : undefined;
      if (!o || o.status !== 'STORED')
        return this.err(route, 400, 'VALIDATION_ERROR', 'Mã nhận hàng không đúng');
      o.status = 'INSPECTING';
      o.inspectionDeadline = h(0.33);
      return this.json(route, o);
    }
    if (m(/^\/hub\/orders\/([^/]+)\/return-to-seller$/) && method === 'POST') {
      const o = this.orders.get(m(/^\/hub\/orders\/([^/]+)\/return-to-seller$/)![1]!);
      if (!o || o.status !== 'RETURNING') return this.err(route, 409, 'INVALID_TRANSITION');
      o.status = 'CANCELLED';
      o.storageFee = 20_000;
      L.status = 'OPEN';
      return this.json(route, o);
    }

    if (path === '/admin/disputes' && method === 'GET') {
      const items = [...this.disputes.values()];
      return this.json(route, {
        items,
        page: 0,
        size: 20,
        totalElements: items.length,
        totalPages: 1,
      });
    }
    const dm = m(/^\/admin\/disputes\/([^/]+)(?:\/(.+))?$/);
    if (dm) {
      const d = this.disputes.get(dm[1]!);
      if (!d) return this.err(route, 404, 'NOT_FOUND');
      if (!dm[2] && method === 'GET') {
        return this.json(route, { dispute: d, order: this.fresh(), evidences: this.evidences });
      }
      if (dm[2] === 'decision' && method === 'POST') {
        d.status = 'DECIDED';
        d.decision = body?.decision;
        d.appealUntil = h(48);
        // Hết hạn kháng nghị (TMR-12) được test kích hoạt bằng `settleDispute`.
        return this.json(route, {
          disputeId: d.disputeId,
          status: 'DECIDED',
          creditDelta: body?.penalizedParty === 'SELLER' ? -20 : 0,
          appealUntil: d.appealUntil,
        });
      }
    }
    return this.err(route, 404, 'NOT_FOUND', `Mock chưa hỗ trợ ${method} ${path}`);
  }

  /** TMR-12: hết 48 giờ kháng nghị, phán quyết có hiệu lực. */
  settleDispute(): Json {
    const o = this.order;
    const d = this.disputes.get('DSP-1')!;
    d.status = 'CLOSED';
    if (d.decision === 'REFUND_BUYER') {
      o.status = 'REFUNDED';
      this.listing.status = 'OPEN';
      this.balance += Number(o.totalAmount);
      return {
        event: 'ORDER_REFUNDED',
        orderId: o.orderId,
        disputeId: 'DSP-1',
        refundedAmount: o.totalAmount,
      };
    }
    o.status = 'COMPLETED';
    return { event: 'ORDER_COMPLETED', orderId: o.orderId, releasedAmount: o.agreedPrice };
  }
}

/** Đẩy sự kiện WS vào trình duyệt của người nhận (bộ giả lập `window.__passboxEmit` của frontend). */
export async function emit(page: Page, event: Json): Promise<void> {
  await page.evaluate(
    (e) => (window as unknown as { __passboxEmit: (x: unknown) => void }).__passboxEmit(e),
    event,
  );
}
