/**
 * Tải tệp lên kho lưu trữ. CONTRACT HIỆN CHƯA CÓ endpoint tải lên (videoUrl, imageUrls, photos chỉ là chuỗi URL),
 * nên mặc định là bản MÔ PHỎNG: giả lập tiến trình và trả về URL giả. Khi backend cấp endpoint hoặc URL ký sẵn tới MinIO,
 * chỉ cần gọi `setUploadImpl` với cài đặt thật; không component nào phải sửa.
 */
export type UploadFn = (
  file: File,
  onProgress: (percent: number) => void,
  signal?: AbortSignal,
) => Promise<string>;

export const mockUpload: UploadFn = (file, onProgress, signal) =>
  new Promise((resolve, reject) => {
    let percent = 0;
    const timer = setInterval(() => {
      percent = Math.min(100, percent + 25);
      onProgress(percent);
      if (percent >= 100) {
        clearInterval(timer);
        const safeName = encodeURIComponent(file.name);
        resolve(`https://mock-upload.passbox.local/${crypto.randomUUID()}/${safeName}`);
      }
    }, 60);
    signal?.addEventListener('abort', () => {
      clearInterval(timer);
      reject(new DOMException('Đã hủy tải lên', 'AbortError'));
    });
  });

let impl: UploadFn = mockUpload;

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
