import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, unwrap } from '@/shared/api/client';
import type { components } from '@passbox/contracts/api-types';
import { ApiError } from '@/shared/api/errors';
import { getIntentKey, releaseKey } from '@/shared/lib/idempotency';
import { mergeStoredDispute } from '@/shared/ws/events';
import { PASSBOX_CONSTANTS } from '@passbox/contracts/constants';
import { useHubs, useListing } from '@/features/listings/hooks';

/** Lỗi 4xx là kết luận cuối của server: làm lại với dữ liệu khác phải dùng khóa mới. Lỗi mạng/5xx giữ khóa để thử lại an toàn. */
function releaseOnClientError(intent: string, e: unknown): void {
  if (e instanceof ApiError && e.status >= 400 && e.status < 500) releaseKey(intent);
}

export type Order = components['schemas']['OrderDto'];
export type OrderRole = 'BUYER' | 'SELLER';
export type OrderStatus = components['schemas']['OrderStatus'];
export type HandoverType = components['schemas']['HandoverType'];
export type PaymentMethod = components['schemas']['PaymentMethod'];

export const orderKey = (id: string) => ['order', id] as const;

export const myOrdersKey = (role: OrderRole, status?: OrderStatus) =>
  ['orders', role, status ?? 'ALL'] as const;

export function useMyOrders(
  role: OrderRole,
  status?: OrderStatus,
  opts: { enabled?: boolean } = {},
) {
  return useQuery({
    queryKey: myOrdersKey(role, status),
    enabled: opts.enabled ?? true,
    queryFn: () =>
      unwrap(
        api.GET('/orders', {
          params: { query: { role, ...(status ? { status } : {}), size: 100 } },
        }),
      ),
  });
}

/** Đơn tại đúng Hub của nhân viên, tự làm mới để bảng điều phối bám trạng thái thực. */
export function useHubOrders(status?: OrderStatus, refetchInterval: number | false = 4000) {
  return useQuery({
    queryKey: ['hubOrders', status ?? 'ALL'],
    refetchInterval,
    queryFn: () =>
      unwrap(
        api.GET('/hub/orders', {
          params: { query: { ...(status ? { status } : {}), size: 100 } },
        }),
      ),
  });
}

/** Mã nhận hàng chỉ người mua xem được; server trả 403 cho mọi vai trò khác. */
export function usePickupCode(orderId: string, enabled: boolean) {
  return useQuery({
    queryKey: ['pickupCode', orderId],
    enabled,
    retry: false,
    meta: { silent: true },
    queryFn: () =>
      unwrap(api.GET('/orders/{id}/pickup-code', { params: { path: { id: orderId } } })),
  });
}

export function useOrder(id: string | undefined, refetchInterval: number | false = false) {
  return useQuery({
    queryKey: orderKey(id ?? ''),
    enabled: !!id,
    refetchInterval,
    queryFn: () => unwrap(api.GET('/orders/{id}', { params: { path: { id: id! } } })),
  });
}

/** Tạo đơn bắt đầu đếm 15 phút và khóa tin, nên luôn kèm Idempotency-Key theo offerId. */
export function useCreateOrder() {
  const qc = useQueryClient();
  return useMutation({
    meta: { silent: true },
    mutationFn: async (v: { offerId: string; handoverType: HandoverType; hubId?: string }) => {
      const intent = `order:${v.offerId}`;
      try {
        const res = await unwrap(
          api.POST('/orders', {
            params: { header: { 'Idempotency-Key': getIntentKey(intent) } },
            body: {
              offerId: v.offerId,
              handoverType: v.handoverType,
              ...(v.handoverType === 'HUB' && v.hubId ? { hubId: v.hubId } : {}),
            },
          }),
        );
        releaseKey(intent);
        return res;
      } catch (e) {
        releaseOnClientError(intent, e);
        throw e;
      }
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['orders'] });
      void qc.invalidateQueries({ queryKey: ['listings'] });
    },
  });
}

export function usePayOrder(orderId: string) {
  const qc = useQueryClient();
  return useMutation({
    meta: { silent: true },
    mutationFn: async (method: PaymentMethod) => {
      const intent = `pay:${orderId}:${method}`;
      try {
        const res = await unwrap(
          api.POST('/orders/{id}/payments', {
            params: { path: { id: orderId }, header: { 'Idempotency-Key': getIntentKey(intent) } },
            body: { method },
          }),
        );
        // WALLET trả PAID ngay nên ý định đã xong; QR còn chờ quét nên giữ khóa để bấm lại không tạo thêm mã.
        if (res.status === 'PAID') releaseKey(intent);
        return res;
      } catch (e) {
        releaseOnClientError(intent, e);
        throw e;
      }
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: orderKey(orderId) });
      void qc.invalidateQueries({ queryKey: ['orders'] });
    },
  });
}

export function useCancelOrder(orderId: string) {
  const qc = useQueryClient();
  return useMutation({
    meta: { silent: true },
    mutationFn: () =>
      unwrap(api.POST('/orders/{id}/cancel', { params: { path: { id: orderId } } })),
    onSuccess: (order) => {
      qc.setQueryData(orderKey(orderId), order);
      void qc.invalidateQueries({ queryKey: ['listings'] });
      void qc.invalidateQueries({ queryKey: ['orders'] });
    },
  });
}

/** Nhận hàng sau khi kiểm tra: server quyết định COMPLETED hay HOLDING (đồ điện tử), giao diện chỉ hiển thị. */
export function useAcceptOrder(orderId: string) {
  const qc = useQueryClient();
  return useMutation({
    meta: { silent: true },
    mutationFn: () =>
      unwrap(api.POST('/orders/{id}/accept', { params: { path: { id: orderId } } })),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: orderKey(orderId) });
      void qc.invalidateQueries({ queryKey: ['wallet'] });
    },
  });
}

export function useRejectOrder(orderId: string) {
  const qc = useQueryClient();
  return useMutation({
    meta: { silent: true },
    mutationFn: (body: { reason: string; evidenceUrls: string[] }) =>
      unwrap(
        api.POST('/orders/{id}/reject', {
          params: { path: { id: orderId } },
          body: {
            reason: body.reason,
            ...(body.evidenceUrls.length > 0 ? { evidenceUrls: body.evidenceUrls } : {}),
          },
        }),
      ),
    onSuccess: (dispute) =>
      mergeStoredDispute(orderId, {
        disputeId: dispute.disputeId,
        status: dispute.status,
        ...(dispute.appealUntil ? { appealUntil: dispute.appealUntil } : {}),
      }),
    onSettled: () => void qc.invalidateQueries({ queryKey: orderKey(orderId) }),
  });
}

/** Người bán P2P lấy mã QR một lần; gọi lại để tạo mã mới khi mã cũ hết hiệu lực. */
export function useP2pQr(orderId: string) {
  return useMutation({
    meta: { silent: true },
    mutationFn: () =>
      unwrap(api.GET('/orders/{id}/handover/qr', { params: { path: { id: orderId } } })),
  });
}

export function useScanP2p(orderId: string) {
  const qc = useQueryClient();
  return useMutation({
    meta: { silent: true },
    mutationFn: (qrToken: string) =>
      unwrap(
        api.POST('/orders/{id}/handover/scan', {
          params: { path: { id: orderId } },
          body: { qrToken },
        }),
      ),
    onSuccess: (order) => {
      qc.setQueryData(orderKey(orderId), order);
      void qc.invalidateQueries({ queryKey: ['wallet'] });
    },
    onError: () => void qc.invalidateQueries({ queryKey: orderKey(orderId) }),
  });
}

/** Contract chưa có GET /hubs/{id}: tìm Hub của đơn trong danh sách Hub quanh vị trí món hàng. */
export function useOrderHub(order: Pick<Order, 'hubId' | 'listingId'> | undefined) {
  const listing = useListing(order?.hubId ? order.listingId : undefined, { silent: true });
  const hubs = useHubs(listing.data?.location ?? null, PASSBOX_CONSTANTS.SEARCH.MAX_RADIUS_KM);
  return {
    hub: hubs.data?.items.find((h) => h.hubId === order?.hubId),
    listing: listing.data,
    isPending: !!order?.hubId && (listing.isPending || hubs.isPending),
  };
}
