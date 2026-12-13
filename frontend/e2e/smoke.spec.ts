import { expect, test } from '@playwright/test';
import { ACTORS, MockBackend } from './support/backend';

test('khách xem được trang chủ và đăng nhập được trên điện thoại', async ({ context, page }) => {
  const backend = new MockBackend();
  await backend.attach(context, ACTORS.buyer, { signedIn: false });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Tìm đồ quanh bạn' })).toBeVisible();
  await page.goto('/login');
  await page.getByLabel('Số điện thoại').fill('0901000001');
  await page.getByLabel('Mật khẩu').fill('matkhau123');
  await page.getByRole('button', { name: 'Đăng nhập' }).click();
  await expect(page.getByRole('navigation', { name: 'Điều hướng chính' })).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  expect(overflow).toBe(false);
});
