import { setZXingModuleOverrides } from 'barcode-detector/ponyfill';
import wasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url';

/**
 * Mặc định thư viện đọc mã tải bộ giải mã .wasm từ CDN bên thứ ba (jsdelivr) khi quét lần đầu.
 * Phục vụ ngay từ máy chủ của PassBox để không phụ thuộc CDN ngoài và không phải mở CSP cho CDN.
 */
setZXingModuleOverrides({
  locateFile: (path, prefix) => (path.endsWith('.wasm') ? wasmUrl : prefix + path),
});
