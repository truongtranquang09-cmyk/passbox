import { expect, test } from '@playwright/test';
import { MockBackend } from './support/backend';
import { ACTORS, openAs } from './support/actors';
test.use({
  launchOptions: {
    executablePath: process.env.PW_CHROMIUM_PATH,
    args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
  },
});
test('quét QR không tải bộ giải mã từ CDN bên thứ ba (tự phục vụ file .wasm)', async ({
  browser,
}) => {
  const b = new MockBackend();
  const p = await openAs(browser, b, ACTORS.buyer);
  await p.context().grantPermissions(['camera']);
  const seen: string[] = [];
  p.on('request', (r) => {
    if (/wasm|jsdelivr/.test(r.url())) seen.push(r.url());
  });
  await p.goto('/checkout/OFR-1');
  await p.getByRole('radio', { name: /Giao trực tiếp/ }).check();
  await p.getByRole('checkbox', { name: /Tôi đã hiểu/ }).check();
  await p.getByRole('button', { name: 'Tiếp tục' }).click();
  await p.getByRole('dialog').getByRole('button', { name: 'Xác nhận đặt hàng' }).click();
  await p.getByRole('button', { name: 'Tiếp tục thanh toán' }).click();
  await p.getByRole('button', { name: /Thanh toán .* từ ví/ }).click();
  await p.getByRole('button', { name: 'Quét mã QR của người bán' }).click();
  await p.getByRole('button', { name: 'Tôi đã kiểm tra, tiếp tục quét' }).click();
  await p.waitForTimeout(4000);
  expect(seen.some((u) => u.includes('zxing_reader') && u.startsWith('http://127.0.0.1'))).toBe(
    true,
  );
  expect(seen.some((u) => u.includes('jsdelivr'))).toBe(false);
});
