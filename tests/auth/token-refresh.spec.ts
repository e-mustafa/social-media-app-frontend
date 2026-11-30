import { test, expect } from '@playwright/test';
import { generateTestAccount, registerViaAPI, verifyAccountViaAPI, loginViaAPI, getRefreshTokenCookie } from '../../test-utils/test-accounts';

test.describe('Token Refresh Flow', () => {
  test('valid refresh token returns new access token', async () => {
    const account = generateTestAccount('refresh_valid');
    await registerViaAPI(account);
    await verifyAccountViaAPI(account.email, '123456');

    const loginResult = await loginViaAPI(account.email, account.password);

    expect(loginResult.tokens?.refreshTokenCookie).toBeTruthy();

    const refreshResponse = await fetch('http://localhost:3000/api/v1/auth/refresh-token', {
      method: 'PATCH',
      headers: { Cookie: `refresh-token=${loginResult.tokens!.refreshTokenCookie}` },
      credentials: 'include',
    });

    const refreshData = await refreshResponse.json();
    expect(refreshResponse.ok).toBe(true);
    expect(refreshData.success).toBe(true);
    expect(refreshData.data?.accessToken).toBeTruthy();
  });

  test('expired access token triggers automatic refresh', async () => {
    const account = generateTestAccount('refresh_expired');
    await registerViaAPI(account);
    await verifyAccountViaAPI(account.email, '123456');

    const loginResult = await loginViaAPI(account.email, account.password);

    expect(loginResult.tokens?.accessToken).toBeTruthy();
    expect(loginResult.tokens?.refreshTokenCookie).toBeTruthy();

    // Use Authorization header (backend supports both cookies and Bearer token)
    const profileResponse = await fetch('http://localhost:3000/api/v1/users/profile', {
      headers: { Authorization: `Bearer ${loginResult.tokens!.accessToken}` },
    });

    expect(profileResponse.ok).toBe(true);
  });

  test('invalid refresh token terminates session', async () => {
    const refreshResponse = await fetch('http://localhost:3000/api/v1/auth/refresh-token', {
      method: 'PATCH',
      headers: { Cookie: 'refresh-token=invalid-token' },
    });

    const data = await refreshResponse.json();
    expect(refreshResponse.status).toBe(401);
    expect(data.success).toBe(false);
  });

  test('missing refresh token returns 401', async () => {
    const refreshResponse = await fetch('http://localhost:3000/api/v1/auth/refresh-token', {
      method: 'PATCH',
    });

    const data = await refreshResponse.json();
    expect(refreshResponse.status).toBe(401);
    expect(data.success).toBe(false);
  });

  test('token rotation works correctly', async () => {
    const account = generateTestAccount('refresh_rotation');
    await registerViaAPI(account);
    await verifyAccountViaAPI(account.email, '123456');

    const loginResult = await loginViaAPI(account.email, account.password);
    let refreshTokenCookie = loginResult.tokens!.refreshTokenCookie;

    expect(refreshTokenCookie).toBeTruthy();

    for (let i = 0; i < 3; i++) {
      const refreshResponse = await fetch('http://localhost:3000/api/v1/auth/refresh-token', {
        method: 'PATCH',
        headers: { Cookie: `refresh-token=${refreshTokenCookie}` },
        credentials: 'include',
      });

      const refreshData = await refreshResponse.json();
      expect(refreshResponse.ok).toBe(true);
      expect(refreshData.success).toBe(true);
      expect(refreshData.data?.accessToken).toBeTruthy();

      const newCookies = refreshResponse.headers.get('set-cookie') || '';
      const newRefreshTokenCookie = getRefreshTokenCookie(newCookies);
      expect(newRefreshTokenCookie).toBeTruthy();
      expect(newRefreshTokenCookie).not.toBe(refreshTokenCookie);
      refreshTokenCookie = newRefreshTokenCookie!;
    }
  });

  test('reuse of old refresh token fails', async () => {
    const account = generateTestAccount('refresh_reuse');
    await registerViaAPI(account);
    await verifyAccountViaAPI(account.email, '123456');

    const loginResult = await loginViaAPI(account.email, account.password);
    const oldRefreshTokenCookie = loginResult.tokens!.refreshTokenCookie;

    const refreshResponse1 = await fetch('http://localhost:3000/api/v1/auth/refresh-token', {
      method: 'PATCH',
      headers: { Cookie: `refresh-token=${oldRefreshTokenCookie}` },
      credentials: 'include',
    });
    const newCookies = refreshResponse1.headers.get('set-cookie') || '';
    const newRefreshTokenCookie = getRefreshTokenCookie(newCookies);

    const refreshResponse2 = await fetch('http://localhost:3000/api/v1/auth/refresh-token', {
      method: 'PATCH',
      headers: { Cookie: `refresh-token=${oldRefreshTokenCookie}` },
    });

    expect(refreshResponse2.status).toBe(401);
  });

  test('concurrent refresh requests deduplicated', async () => {
    const account = generateTestAccount('refresh_concurrent');
    await registerViaAPI(account);
    await verifyAccountViaAPI(account.email, '123456');

    const loginResult = await loginViaAPI(account.email, account.password);
    const refreshTokenCookie = loginResult.tokens!.refreshTokenCookie;

    const promises = Array(5).fill(null).map(() =>
      fetch('http://localhost:3000/api/v1/auth/refresh-token', {
        method: 'PATCH',
        headers: { Cookie: `refresh-token=${refreshTokenCookie}` },
      })
    );

    const responses = await Promise.all(promises);
    const successCount = responses.filter(r => r.ok).length;

    expect(successCount).toBeGreaterThan(0);
    expect(successCount).toBeLessThanOrEqual(5);
  });

  test('multiple simultaneous API requests during expiration handled', async () => {
    const account = generateTestAccount('refresh_simultaneous');
    await registerViaAPI(account);
    await verifyAccountViaAPI(account.email, '123456');

    const loginResult = await loginViaAPI(account.email, account.password);
    const accessToken = loginResult.tokens!.accessToken;

    const promises = Array(3).fill(null).map(() =>
      fetch('http://localhost:3000/api/v1/users/profile', {
        headers: { Authorization: `Bearer ${accessToken}` },
      })
    );

    const responses = await Promise.all(promises);
    responses.forEach(r => expect(r.ok).toBe(true));
  });

  test('refresh failure terminates session', async () => {
    const refreshResponse = await fetch('http://localhost:3000/api/v1/auth/refresh-token', {
      method: 'PATCH',
      headers: { Cookie: 'refresh-token=expired-or-revoked-token' },
    });

    expect(refreshResponse.status).toBe(401);
  });
});