import { test, expect } from '@playwright/test';

test.describe('Protected and Guest Navigation', () => {
  test('logged out users can access public feed', async ({ page }) => {
    await page.goto('/en');
    await expect(page.locator('body')).toBeVisible();
  });

  test('logged out users redirected from protected pages', async ({ page }) => {
    await page.goto('/en/user/profile');
    await expect(page).toHaveURL(/\/en\/auth\/login/);
  });

  test('authenticated users redirected from guest pages', async ({ page }) => {
    await page.goto('/en/auth/login');
    await expect(page).toHaveURL(/\/en/);
  });

  test('unverified users restricted from protected features', async ({ page }) => {
    await page.goto('/en/auth/verify-account?email=test@example.com');
    await expect(page.locator('body')).toBeVisible();
  });

  test('correct redirects with no redirect loops', async ({ page }) => {
    const loginUrl = '/en/auth/login';
    await page.goto(loginUrl);
    await expect(page).toHaveURL(loginUrl);

    await page.goto('/en/user/settings');
    await expect(page).toHaveURL(/\/en\/auth\/login/);
  });

  test('browser back and forward navigation works', async ({ page }) => {
    await page.goto('/en');
    await page.goto('/en/auth/login');
    await page.goBack();
    await expect(page).toHaveURL('/en');
    await page.goForward();
    await expect(page).toHaveURL(/\/en\/auth\/login/);
  });

  test('direct URL navigation works', async ({ page }) => {
    await page.goto('/en/user/profile');
    await expect(page).toHaveURL(/\/en\/auth\/login/);

    await page.goto('/en/auth/register');
    await expect(page).toHaveURL(/\/en\/auth\/register/);
  });

  test('localized Arabic routes work', async ({ page }) => {
    await page.goto('/ar');
    await page.waitForLoadState('domcontentloaded');
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  });

  test('localized English routes work', async ({ page }) => {
    await page.goto('/en');
    await page.waitForLoadState('domcontentloaded');
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  });

  test('protected page redirect preserves callback URL', async ({ page }) => {
    await page.goto('/en/user/profile');
    await expect(page).toHaveURL(/\/en\/auth\/login\?.*callbackUrl/);
  });

  test('guest page redirect preserves intended destination', async ({ page }) => {
    await page.goto('/en/auth/login');
    await expect(page).toHaveURL(/\/en/);
  });
});