import { API_BASE_URL } from '@/shared/api/client';
import { getSession } from '@/shared/api/session';

/**
 * Tải tệp lên MinIO qua `POST /uploads` (D-26): ảnh JPEG/PNG/WEBP ≤ 5 MB, video MP4/WEBM ≤ 25 MB.
 * Dùng XHR để báo tiến trình thật; URL trả về là URL công khai của bucket.
 */
export type UploadFn = (
  file: File,
  onProgress: (percent: number) => void,
  signal?: AbortSignal,
) => Promise<string>;

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const VIDEO_TYPES = ['video/mp4', 'video/webm'];
const MB = 1024 * 1024;

export function validateUpload(file: File): string | null {
  if (IMAGE_TYPES.includes(file.type)) {
    return file.size > 5 * MB ? 'Ảnh tối đa 5 MB' : null;
  }
  if (VIDEO_TYPES.includes(file.type)) {
    return file.size > 25 * MB ? 'Video tối đa 25 MB' : null;
  }
  return 'Chỉ nhận ảnh JPEG/PNG/WEBP hoặc video MP4/WEBM';
}

export const realUpload: UploadFn = (file, onProgress, signal) =>
  new Promise((resolve, reject) => {
    const invalid = validateUpload(file);
    if (invalid) {
      reject(new Error(invalid));
      return;
    }
    const session = getSession();
    if (!session) {
      reject(new Error('Phiên đăng nhập đã hết, vui lòng đăng nhập lại'));
      return;
    }

    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${API_BASE_URL}/uploads`);
    xhr.setRequestHeader('Authorization', `Bearer ${session.accessToken}`);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => {
      try {
        const body = JSON.parse(xhr.responseText) as { url?: string; message?: string };
        if (xhr.status >= 200 && xhr.status < 300 && body.url) {
          onProgress(100);
          resolve(body.url);
        } else {
          reject(new Error(body.message ?? 'Tải lên thất bại.'));
        }
      } catch {
        reject(new Error('Tải lên thất bại.'));
      }
    };
    xhr.onerror = () => reject(new Error('Không kết nối được máy chủ tải lên.'));
    xhr.onabort = () => reject(new DOMException('Đã hủy tải lên', 'AbortError'));
    signal?.addEventListener('abort', () => xhr.abort(), { once: true });

    const form = new FormData();
    form.append('file', file);
    xhr.send(form);
  });

/** Bản mô phỏng dùng trong unit test, không dùng ở ứng dụng thật. */
export const mockUpload: UploadFn = (file, onProgress, signal) =>
  new Promise((resolve, reject) => {
    let percent = 0;
    const timer = setInterval(() => {
      percent = Math.min(100, percent + 25);
      onProgress(percent);
      if (percent >= 100) {
        clearInterval(timer);
        resolve(`https://mock-upload.passbox.local/${crypto.randomUUID()}/${encodeURIComponent(file.name)}`);
      }
    }, 60);
    signal?.addEventListener('abort', () => {
      clearInterval(timer);
      reject(new DOMException('Đã hủy tải lên', 'AbortError'));
    });
  });

let impl: UploadFn = realUpload;

export function setUploadImpl(fn: UploadFn): void {
  impl = fn;
}

export function uploadFile(
  file: File,
  onProgress: (percent: number) => void = () => {},
  signal?: AbortSignal,
): Promise<string> {
  return impl(file, onProgress, signal);
}
