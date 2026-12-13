import type { Browser, Page } from '@playwright/test';
import { devices } from '@playwright/test';
import { ACTORS, MockBackend, type Actor } from './backend';

/** Mở một trình duyệt riêng cho từng vai (mua, bán, nhân viên Hub, trọng tài) dùng chung một backend giả. */
export async function openAs(browser: Browser, backend: MockBackend, actor: Actor): Promise<Page> {
  const { defaultBrowserType: _ignored, ...device } = devices['Pixel 7']!;
  void _ignored;
  const context = await browser.newContext({ ...device, baseURL: 'http://127.0.0.1:5173' });
  await backend.attach(context, actor);
  return context.newPage();
}

export { ACTORS };
