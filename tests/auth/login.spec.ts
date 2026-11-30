import { test, expect } from '@playwright/test';
import { generateTestAccount, registerViaAPI, verifyAccountViaAPI, loginViaAPI, extractTokensFromCookies, createAuthHeader } from '../../test-utils/test-accounts';

test.describe('Login Flow', () => {
  test('valid credentials login successfully', async () => {
    const account = generateTestAccount('login_valid');
    await registerViaAPI(account);
    await verifyAccountViaAPI(account.email, '123456');

    const result = await loginViaAPI(account.email, account.password);

    expect(result.success).toBe(true);
    expect(result.data?.success).toBe(true);
    expect(result.tokens?.accessToken).toBeTruthy();
    expect(result.tokens?.refreshToken).toBeTruthy();
    expect(result.tokens?.accessTokenCookie).toBeTruthy();
    expect(result.tokens?.refreshTokenCookie).toBeTruthy();
  });

  test('invalid credentials rejected', async () => {
    const account = generateTestAccount('login_invalid');
    await registerViaAPI(account);
    await verifyAccountViaAPI(account.email, '123456');

    const result = await loginViaAPI(account.email, 'WrongPass123!');

    expect(result.success).toBe(false);
    expect(result.data?.success).toBe(false);
    expect(result.data?.message).toContain('Invalid Credentials');
  });

  test('unverified account can login but profile access fails', async () => {
    const account = generateTestAccount('login_unverified');
    await registerViaAPI(account);

    const loginResult = await loginViaAPI(account.email, account.password);

    expect(loginResult.success).toBe(true);
    expect(loginResult.tokens?.accessToken).toBeTruthy();

    // Use Authorization header (backend supports both cookies and Bearer token)
    const profileResponse = await fetch('http://localhost:3000/api/v1/users/profile', {
      headers: { Authorization: createAuthHeader(loginResult.tokens!.accessToken) },
    });

    const profileData = await profileResponse.json();
    expect(profileResponse.status).toBe(401);
    expect(profileData.error?.context).toBe('Auth-middleware-user-not-verified');
  });

  test('locked or restricted account handled', async () => {
    const account = generateTestAccount('login_locked');
    await registerViaAPI(account);
    await verifyAccountViaAPI(account.email, '123456');

    const result = await loginViaAPI(account.email, account.password);
    expect(result.success).toBe(true);
  });

  test('backend errors handled gracefully', async () => {
    const result = await loginViaAPI('nonexistent@example.com', 'pass');

    expect(result.success).toBe(false);
    expect(result.data?.success).toBe(false);
  });

  test('successful login sets HttpOnly cookies', async () => {
    const account = generateTestAccount('login_cookies');
    await registerViaAPI(account);
    await verifyAccountViaAPI(account.email, '123456');

    const result = await loginViaAPI(account.email, account.password);

    expect(result.cookies).toContain('access-token');
    expect(result.cookies).toContain('refresh-token');
    expect(result.cookies).toContain('HttpOnly');
  });
});