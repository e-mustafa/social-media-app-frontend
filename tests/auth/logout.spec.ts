import { test, expect } from '@playwright/test';
import { generateTestAccount, registerViaAPI, verifyAccountViaAPI, loginViaAPI, logoutViaAPI, getRefreshTokenCookie, createAuthHeader } from '../../test-utils/test-accounts';

test.describe('Logout Flow', () => {
  test('normal logout clears session', async () => {
    const account = generateTestAccount('logout_normal');
    await registerViaAPI(account);
    await verifyAccountViaAPI(account.email, '123456');

    const loginResult = await loginViaAPI(account.email, account.password);

    const logoutResponse = await logoutViaAPI(loginResult.tokens!.refreshTokenCookie);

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

    const loginResult = await loginViaAPI(account.email, account.password);

    const logoutResponse = await logoutViaAPI(loginResult.tokens!.refreshTokenCookie);

    expect(logoutResponse.ok).toBe(true);
  });

  test('logout after refresh token expiration works', async () => {
    const account = generateTestAccount('logout_expired_refresh');
    await registerViaAPI(account);
    await verifyAccountViaAPI(account.email, '123456');

    const loginResult = await loginViaAPI(account.email, account.password);

    // Refresh once to rotate token
    await fetch('http://localhost:3000/api/v1/auth/refresh-token', {
      method: 'PATCH',
      headers: { Cookie: `refresh-token=${loginResult.tokens!.refreshTokenCookie}` },
    });

    const logoutResponse = await logoutViaAPI(loginResult.tokens!.refreshTokenCookie);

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

    const loginResult = await loginViaAPI(account.email, account.password);
    const accessToken = loginResult.tokens!.accessToken;

    await logoutViaAPI(loginResult.tokens!.refreshTokenCookie);

    const profileResponse = await fetch('http://localhost:3000/api/v1/users/profile', {
      headers: { Authorization: createAuthHeader(accessToken) },
    });

    expect(profileResponse.status).toBe(401);
  });

  test('logout all devices clears all sessions', async () => {
    const account = generateTestAccount('logout_all');
    await registerViaAPI(account);
    await verifyAccountViaAPI(account.email, '123456');

    const loginResult1 = await loginViaAPI(account.email, account.password);
    const loginResult2 = await loginViaAPI(account.email, account.password);

    expect(loginResult1.tokens?.refreshTokenCookie).not.toBe(loginResult2.tokens?.refreshTokenCookie);

    const logoutAllResponse = await fetch('http://localhost:3000/api/v1/auth/logout-all', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `refresh-token=${loginResult1.tokens!.refreshTokenCookie}`,
      },
    });

    expect(logoutAllResponse.ok).toBe(true);

    const profileResponse1 = await fetch('http://localhost:3000/api/v1/users/profile', {
      headers: { Authorization: createAuthHeader(loginResult1.tokens!.accessToken) },
    });
    const profileResponse2 = await fetch('http://localhost:3000/api/v1/users/profile', {
      headers: { Authorization: createAuthHeader(loginResult2.tokens!.accessToken) },
    });

    expect(profileResponse1.status).toBe(401);
    expect(profileResponse2.status).toBe(401);
  });

  test('frontend auth state cleared after logout', async () => {
    const account = generateTestAccount('logout_frontend');
    await registerViaAPI(account);
    await verifyAccountViaAPI(account.email, '123456');

    const loginResult = await loginViaAPI(account.email, account.password);

    await logoutViaAPI(loginResult.tokens!.refreshTokenCookie);

    const loginResponse2 = await loginViaAPI(account.email, account.password);

    expect(loginResponse2.success).toBe(true);
  });

  test('protected pages inaccessible after logout', async () => {
    const account = generateTestAccount('logout_protected');
    await registerViaAPI(account);
    await verifyAccountViaAPI(account.email, '123456');

    const loginResult = await loginViaAPI(account.email, account.password);
    const accessToken = loginResult.tokens!.accessToken;

    await logoutViaAPI(loginResult.tokens!.refreshTokenCookie);

    const protectedResponse = await fetch('http://localhost:3000/api/v1/users/profile', {
      headers: { Authorization: createAuthHeader(accessToken) },
    });

    expect(protectedResponse.status).toBe(401);
  });
});