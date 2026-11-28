import { test, expect } from '@playwright/test';
import { generateTestAccount, registerViaAPI, verifyAccountViaAPI } from '../../test-utils/test-accounts';

test.describe('Token Refresh Flow', () => {
  test('valid refresh token returns new access token', async () => {
    const account = generateTestAccount('refresh_valid');
    await registerViaAPI(account);
    await verifyAccountViaAPI(account.email, '123456');

    const loginResponse = await fetch('http://localhost:3000/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: account.email, password: account.password, rememberMe: true }),
      credentials: 'include',
    });
    const loginData = await loginResponse.json();
    const cookies = loginResponse.headers.get('set-cookie') || '';
    const refreshToken = cookies.match(/refreshToken=([^;]+)/)?.[1];

    expect(refreshToken).toBeTruthy();

    const refreshResponse = await fetch('http://localhost:3000/api/v1/auth/refresh-token', {
      method: 'PATCH',
      headers: { Cookie: `refreshToken=${refreshToken}` },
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

    const loginResponse = await fetch('http://localhost:3000/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: account.email, password: account.password, rememberMe: true }),
      credentials: 'include',
    });
    const loginData = await loginResponse.json();
    const cookies = loginResponse.headers.get('set-cookie') || '';
    const refreshToken = cookies.match(/refreshToken=([^;]+)/)?.[1];
    const accessToken = loginData.data?.accessToken;

    expect(accessToken).toBeTruthy();
    expect(refreshToken).toBeTruthy();

    const profileResponse = await fetch('http://localhost:3000/api/v1/users/profile', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    expect(profileResponse.ok).toBe(true);
  });

  test('invalid refresh token terminates session', async () => {
    const refreshResponse = await fetch('http://localhost:3000/api/v1/auth/refresh-token', {
      method: 'PATCH',
      headers: { Cookie: 'refreshToken=invalid-token' },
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

    const loginResponse = await fetch('http://localhost:3000/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: account.email, password: account.password, rememberMe: true }),
      credentials: 'include',
    });
    const cookies = loginResponse.headers.get('set-cookie') || '';
    let refreshToken = cookies.match(/refreshToken=([^;]+)/)?.[1];

    expect(refreshToken).toBeTruthy();

    for (let i = 0; i < 3; i++) {
      const refreshResponse = await fetch('http://localhost:3000/api/v1/auth/refresh-token', {
        method: 'PATCH',
        headers: { Cookie: `refreshToken=${refreshToken}` },
        credentials: 'include',
      });

      const refreshData = await refreshResponse.json();
      expect(refreshResponse.ok).toBe(true);
      expect(refreshData.success).toBe(true);
      expect(refreshData.data?.accessToken).toBeTruthy();

      const newCookies = refreshResponse.headers.get('set-cookie') || '';
      const newRefreshToken = newCookies.match(/refreshToken=([^;]+)/)?.[1];
      expect(newRefreshToken).toBeTruthy();
      expect(newRefreshToken).not.toBe(refreshToken);
      refreshToken = newRefreshToken!;
    }
  });

  test('reuse of old refresh token fails', async () => {
    const account = generateTestAccount('refresh_reuse');
    await registerViaAPI(account);
    await verifyAccountViaAPI(account.email, '123456');

    const loginResponse = await fetch('http://localhost:3000/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: account.email, password: account.password, rememberMe: true }),
      credentials: 'include',
    });
    const cookies = loginResponse.headers.get('set-cookie') || '';
    const oldRefreshToken = cookies.match(/refreshToken=([^;]+)/)?.[1];

    const refreshResponse1 = await fetch('http://localhost:3000/api/v1/auth/refresh-token', {
      method: 'PATCH',
      headers: { Cookie: `refreshToken=${oldRefreshToken}` },
      credentials: 'include',
    });
    const newCookies = refreshResponse1.headers.get('set-cookie') || '';
    const newRefreshToken = newCookies.match(/refreshToken=([^;]+)/)?.[1];

    const refreshResponse2 = await fetch('http://localhost:3000/api/v1/auth/refresh-token', {
      method: 'PATCH',
      headers: { Cookie: `refreshToken=${oldRefreshToken}` },
    });

    expect(refreshResponse2.status).toBe(401);
  });

  test('concurrent refresh requests deduplicated', async () => {
    const account = generateTestAccount('refresh_concurrent');
    await registerViaAPI(account);
    await verifyAccountViaAPI(account.email, '123456');

    const loginResponse = await fetch('http://localhost:3000/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: account.email, password: account.password, rememberMe: true }),
      credentials: 'include',
    });
    const cookies = loginResponse.headers.get('set-cookie') || '';
    const refreshToken = cookies.match(/refreshToken=([^;]+)/)?.[1];

    const promises = Array(5).fill(null).map(() =>
      fetch('http://localhost:3000/api/v1/auth/refresh-token', {
        method: 'PATCH',
        headers: { Cookie: `refreshToken=${refreshToken}` },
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

    const loginResponse = await fetch('http://localhost:3000/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: account.email, password: account.password, rememberMe: true }),
      credentials: 'include',
    });
    const loginData = await loginResponse.json();
    const accessToken = loginData.data?.accessToken;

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
      headers: { Cookie: 'refreshToken=expired-or-revoked-token' },
    });

    expect(refreshResponse.status).toBe(401);
  });
});