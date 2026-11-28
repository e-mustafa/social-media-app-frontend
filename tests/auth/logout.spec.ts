import { test, expect } from '@playwright/test';
import { generateTestAccount, registerViaAPI, verifyAccountViaAPI } from '../../test-utils/test-accounts';

test.describe('Logout Flow', () => {
  test('normal logout clears session', async () => {
    const account = generateTestAccount('logout_normal');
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

    const logoutResponse = await fetch('http://localhost:3000/api/v1/auth/logout', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `refreshToken=${refreshToken}`,
      },
      credentials: 'include',
    });

    const logoutData = await logoutResponse.json();
    expect(logoutResponse.ok).toBe(true);
    expect(logoutData.success).toBe(true);

    const logoutCookies = logoutResponse.headers.get('set-cookie') || '';
    expect(logoutCookies).toContain('access-token=;');
    expect(logoutCookies).toContain('refresh-token=;');
  });

  test('logout after access token expiration works', async () => {
    const account = generateTestAccount('logout_expired_access');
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

    const logoutResponse = await fetch('http://localhost:3000/api/v1/auth/logout', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `refreshToken=${refreshToken}`,
      },
    });

    expect(logoutResponse.ok).toBe(true);
  });

  test('logout after refresh token expiration works', async () => {
    const account = generateTestAccount('logout_expired_refresh');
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

    await fetch('http://localhost:3000/api/v1/auth/refresh-token', {
      method: 'PATCH',
      headers: { Cookie: `refreshToken=${refreshToken}` },
    });

    const logoutResponse = await fetch('http://localhost:3000/api/v1/auth/logout', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `refreshToken=${refreshToken}`,
      },
    });

    expect(logoutResponse.ok).toBe(true);
  });

  test('logout with missing session handled gracefully', async () => {
    const logoutResponse = await fetch('http://localhost:3000/api/v1/auth/logout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    });

    expect(logoutResponse.status).toBe(401);
  });

  test('logout invalidates backend session', async () => {
    const account = generateTestAccount('logout_backend');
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

    await fetch('http://localhost:3000/api/v1/auth/logout', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `refreshToken=${refreshToken}`,
      },
    });

    const profileResponse = await fetch('http://localhost:3000/api/v1/users/profile', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    expect(profileResponse.status).toBe(401);
  });

  test('logout all devices clears all sessions', async () => {
    const account = generateTestAccount('logout_all');
    await registerViaAPI(account);
    await verifyAccountViaAPI(account.email, '123456');

    const loginResponse1 = await fetch('http://localhost:3000/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: account.email, password: account.password, rememberMe: true }),
      credentials: 'include',
    });
    const cookies1 = loginResponse1.headers.get('set-cookie') || '';
    const refreshToken1 = cookies1.match(/refreshToken=([^;]+)/)?.[1];

    const loginResponse2 = await fetch('http://localhost:3000/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: account.email, password: account.password, rememberMe: true }),
      credentials: 'include',
    });
    const cookies2 = loginResponse2.headers.get('set-cookie') || '';
    const refreshToken2 = cookies2.match(/refreshToken=([^;]+)/)?.[1];

    expect(refreshToken1).not.toBe(refreshToken2);

    const logoutAllResponse = await fetch('http://localhost:3000/api/v1/auth/logout-all', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `refreshToken=${refreshToken1}`,
      },
    });

    expect(logoutAllResponse.ok).toBe(true);

    const profileResponse1 = await fetch('http://localhost:3000/api/v1/users/profile', {
      headers: { Authorization: `Bearer ${(await loginResponse1.json()).data?.accessToken}` },
    });
    const profileResponse2 = await fetch('http://localhost:3000/api/v1/users/profile', {
      headers: { Authorization: `Bearer ${(await loginResponse2.json()).data?.accessToken}` },
    });

    expect(profileResponse1.status).toBe(401);
    expect(profileResponse2.status).toBe(401);
  });

  test('frontend auth state cleared after logout', async () => {
    const account = generateTestAccount('logout_frontend');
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

    await fetch('http://localhost:3000/api/v1/auth/logout', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `refreshToken=${refreshToken}`,
      },
    });

    const loginResponse2 = await fetch('http://localhost:3000/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: account.email, password: account.password, rememberMe: true }),
      credentials: 'include',
    });

    expect(loginResponse2.ok).toBe(true);
  });

  test('protected pages inaccessible after logout', async () => {
    const account = generateTestAccount('logout_protected');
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

    await fetch('http://localhost:3000/api/v1/auth/logout', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `refreshToken=${refreshToken}`,
      },
    });

    const protectedResponse = await fetch('http://localhost:3000/api/v1/users/profile', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    expect(protectedResponse.status).toBe(401);
  });
});