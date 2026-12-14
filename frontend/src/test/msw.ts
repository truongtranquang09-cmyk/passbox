import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { API_BASE_URL } from '@/shared/api/client';

const emptyPage = { items: [], page: 0, size: 100, totalElements: 0, totalPages: 0 };

/**
 * Handler mặc định cho các truy vấn nền của khung ứng dụng (huy hiệu đề xuất, bảng Hub).
 * Test nào cần dữ liệu cụ thể thì ghi đè bằng `server.use`.
 */
export const server = setupServer(
  http.get(`${API_BASE_URL}/offers`, () => HttpResponse.json(emptyPage)),
  http.get(`${API_BASE_URL}/orders`, () => HttpResponse.json(emptyPage)),
  http.get(`${API_BASE_URL}/hub/orders`, () => HttpResponse.json(emptyPage)),
  http.get(`${API_BASE_URL}/users/me/listings`, () => HttpResponse.json(emptyPage)),
);
