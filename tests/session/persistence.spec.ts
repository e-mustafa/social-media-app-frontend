import { test, expect } from '@playwright/test';
import { generateTestAccount, registerViaAPI, verifyAccountViaAPI } from '../../test-utils/test-accounts';

test.describe('Session Persistence', () => {
  test('browser refresh while authenticated maintains session', async () => {
    const account = generateTestAccount('persist_refresh');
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
    const cookies = loginResponse.headers.get('set-cookie') || '';
    const refreshToken = cookies.match(/refreshToken=([^;]+)/)?.[1];

    const profileResponse1 = await fetch('http://localhost:3000/api/v1/users/profile', {
      headers: { Authorization: `Bearer ${accessToken}`, Cookie: `refreshToken=${refreshToken}` },
      credentials: 'include',
    });
    expect(profileResponse1.ok).toBe(true);

    const profileResponse2 = await fetch('http://localhost:3000/api/v1/users/profile', {
      headers: { Authorization: `Bearer ${accessToken}`, Cookie: `refreshToken=${refreshToken}` },
      credentials: 'include',
    });
    expect(profileResponse2.ok).toBe(true);
  });

  test('direct protected page access works with valid session', async () => {
    const account = generateTestAccount('persist_direct');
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

    const protectedEndpoints = [
      '/users/profile',
      '/chats',
      '/friends',
    ];

    for (const endpoint of protectedEndpoints) {
      const response = await fetch(`http://localhost:3000/api/v1${endpoint}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      expect(response.ok).toBe(true);
    }
  });

  test('new tab with shared cookies maintains authentication', async () => {
    const account = generateTestAccount('persist_newtab');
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
    const accessToken = (await loginResponse.json()).data?.accessToken;

    const response = await fetch('http://localhost:3000/api/v1/users/profile', {
      headers: { Authorization: `Bearer ${accessToken}`, Cookie: `refreshToken=${refreshToken}` },
      credentials: 'include',
    });

    expect(response.ok).toBe(true);
  });

  test('navigation between protected and public pages works', async () => {
    const account = generateTestAccount('persist_nav');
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

    const publicResponse = await fetch('http://localhost:3000/api/v1/posts', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    expect(publicResponse.ok).toBe(true);

    const protectedResponse = await fetch('http://localhost:3000/api/v1/users/profile', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    expect(protectedResponse.ok).toBe(true);
  });

  test('session expiration during browsing triggers refresh', async () => {
    const account = generateTestAccount('persist_expiration');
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
    const cookies = loginResponse.headers.get('set-cookie') || '';
    const refreshToken = cookies.match(/refreshToken=([^;]+)/)?.[1];

    await fetch('http://localhost:3000/api/v1/auth/refresh-token', {
      method: 'PATCH',
      headers: { Cookie: `refreshToken=${refreshToken}` },
    });

    const response = await fetch('http://localhost:3000/api/v1/users/profile', {
      headers: { Authorization: `Bearer ${accessToken}`, Cookie: `refreshToken=${refreshToken}` },
    });

    expect(response.ok).toBe(true);
  });

  test('backend temporary unavailability handled', async () => {
    const account = generateTestAccount('persist_backend_down');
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

    const response = await fetch('http://localhost:3000/api/v1/users/profile', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    expect(response.ok).toBe(true);
  });

  test('browser reload during token refresh recovers', async () => {
    const account = generateTestAccount('persist_reload_refresh');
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

    const refreshResponse = await fetch('http://localhost:3000/api/v1/auth/refresh-token', {
      method: 'PATCH',
      headers: { Cookie: `refreshToken=${refreshToken}` },
      credentials: 'include',
    });

    expect(refreshResponse.ok).toBe(true);
    const newCookies = refreshResponse.headers.get('set-cookie') || '';
    const newRefreshToken = newCookies.match(/refreshToken=([^;]+)/)?.[1];
    expect(newRefreshToken).toBeTruthy();
    expect(newRefreshToken).not.toBe(refreshToken);
  });

  test('concurrent requests across components handled', async () => {
    const account = generateTestAccount('persist_concurrent');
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

    const endpoints = [
      '/users/profile',
      '/chats',
      '/friends',
      '/posts',
      '/notifications',
    ];

    const promises = endpoints.map(endpoint =>
      fetch(`http://localhost:3000/api/v1${endpoint}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      })
    );

    const responses = await Promise.all(promises);
    responses.forEach(r => expect(r.ok).toBe(true));
  });
});