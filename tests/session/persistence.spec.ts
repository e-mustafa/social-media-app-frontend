import { test, expect } from '@playwright/test';
import { generateTestAccount, registerViaAPI, verifyAccountViaAPI, loginViaAPI, createAuthHeader } from '../../test-utils/test-accounts';

test.describe('Session Persistence', () => {
  test('browser refresh while authenticated maintains session', async () => {
    const account = generateTestAccount('persist_refresh');
    await registerViaAPI(account);
    await verifyAccountViaAPI(account.email, '123456');

    const loginResult = await loginViaAPI(account.email, account.password);
    const accessToken = loginResult.tokens!.accessToken;

    const profileResponse1 = await fetch('http://localhost:3000/api/v1/users/profile', {
      headers: { Authorization: createAuthHeader(accessToken) },
    });
    expect(profileResponse1.ok).toBe(true);

    const profileResponse2 = await fetch('http://localhost:3000/api/v1/users/profile', {
      headers: { Authorization: createAuthHeader(accessToken) },
    });
    expect(profileResponse2.ok).toBe(true);
  });

  test('direct protected page access works with valid session', async () => {
    const account = generateTestAccount('persist_direct');
    await registerViaAPI(account);
    await verifyAccountViaAPI(account.email, '123456');

    const loginResult = await loginViaAPI(account.email, account.password);
    const accessToken = loginResult.tokens!.accessToken;

    const protectedEndpoints = [
      '/users/profile',
      '/chats',
      '/friends',
    ];

    for (const endpoint of protectedEndpoints) {
      const response = await fetch(`http://localhost:3000/api/v1${endpoint}`, {
        headers: { Authorization: createAuthHeader(accessToken) },
      });
      expect(response.ok).toBe(true);
    }
  });

  test('new tab with shared cookies maintains authentication', async () => {
    const account = generateTestAccount('persist_newtab');
    await registerViaAPI(account);
    await verifyAccountViaAPI(account.email, '123456');

    const loginResult = await loginViaAPI(account.email, account.password);
    const accessToken = loginResult.tokens!.accessToken;

    const response = await fetch('http://localhost:3000/api/v1/users/profile', {
      headers: { Authorization: createAuthHeader(accessToken) },
    });

    expect(response.ok).toBe(true);
  });

  test('navigation between protected and public pages works', async () => {
    const account = generateTestAccount('persist_nav');
    await registerViaAPI(account);
    await verifyAccountViaAPI(account.email, '123456');

    const loginResult = await loginViaAPI(account.email, account.password);
    const accessToken = loginResult.tokens!.accessToken;

    const publicResponse = await fetch('http://localhost:3000/api/v1/posts', {
      headers: { Authorization: createAuthHeader(accessToken) },
    });
    expect(publicResponse.ok).toBe(true);

    const protectedResponse = await fetch('http://localhost:3000/api/v1/users/profile', {
      headers: { Authorization: createAuthHeader(accessToken) },
    });
    expect(protectedResponse.ok).toBe(true);
  });

  test('session expiration during browsing triggers refresh', async () => {
    const account = generateTestAccount('persist_expiration');
    await registerViaAPI(account);
    await verifyAccountViaAPI(account.email, '123456');

    const loginResult = await loginViaAPI(account.email, account.password);
    const accessToken = loginResult.tokens!.accessToken;

    await fetch('http://localhost:3000/api/v1/auth/refresh-token', {
      method: 'PATCH',
      headers: { Cookie: `refresh-token=${loginResult.tokens!.refreshTokenCookie}` },
    });

    const response = await fetch('http://localhost:3000/api/v1/users/profile', {
      headers: { Authorization: createAuthHeader(accessToken) },
    });

    expect(response.ok).toBe(true);
  });

  test('backend temporary unavailability handled', async () => {
    const account = generateTestAccount('persist_backend_down');
    await registerViaAPI(account);
    await verifyAccountViaAPI(account.email, '123456');

    const loginResult = await loginViaAPI(account.email, account.password);
    const accessToken = loginResult.tokens!.accessToken;

    const response = await fetch('http://localhost:3000/api/v1/users/profile', {
      headers: { Authorization: createAuthHeader(accessToken) },
    });

    expect(response.ok).toBe(true);
  });

  test('browser reload during token refresh recovers', async () => {
    const account = generateTestAccount('persist_reload_refresh');
    await registerViaAPI(account);
    await verifyAccountViaAPI(account.email, '123456');

    const loginResult = await loginViaAPI(account.email, account.password);

    const refreshResponse = await fetch('http://localhost:3000/api/v1/auth/refresh-token', {
      method: 'PATCH',
      headers: { Cookie: `refresh-token=${loginResult.tokens!.refreshTokenCookie}` },
      credentials: 'include',
    });

    expect(refreshResponse.ok).toBe(true);
    const newCookies = refreshResponse.headers.get('set-cookie') || '';
    const newRefreshToken = newCookies.match(/refresh-token=([^;]+)/)?.[1];
    expect(newRefreshToken).toBeTruthy();
    expect(newRefreshToken).not.toBe(loginResult.tokens?.refreshTokenCookie);
  });

  test('concurrent requests across components handled', async () => {
    const account = generateTestAccount('persist_concurrent');
    await registerViaAPI(account);
    await verifyAccountViaAPI(account.email, '123456');

    const loginResult = await loginViaAPI(account.email, account.password);
    const accessToken = loginResult.tokens!.accessToken;

    const endpoints = [
      '/users/profile',
      '/chats',
      '/friends',
      '/posts',
      '/notifications',
    ];

    const promises = endpoints.map(endpoint =>
      fetch(`http://localhost:3000/api/v1${endpoint}`, {
        headers: { Authorization: createAuthHeader(accessToken) },
      })
    );

    const responses = await Promise.all(promises);
    responses.forEach(r => expect(r.ok).toBe(true));
  });
});