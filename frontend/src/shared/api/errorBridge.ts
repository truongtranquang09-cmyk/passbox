import type { ApiError } from './errors';

type Handler = (error: ApiError) => void;
let handler: Handler | null = null;

/** Cầu nối để QueryClient (tạo ngoài React) gọi được navigate và toast của React. */
export function setGlobalErrorHandler(h: Handler | null): void {
  handler = h;
}

export function reportApiError(error: ApiError): void {
  handler?.(error);
}
