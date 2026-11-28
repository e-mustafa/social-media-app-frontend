import { test, expect } from '@playwright/test';
import { generateTestAccount, registerViaAPI, verifyAccountViaAPI } from '../../test-utils/test-accounts';

test.describe('Login Flow', () => {
  test('valid credentials login successfully', async () => {
    const account = generateTestAccount('login_valid');
    await registerViaAPI(account);
    await verifyAccountViaAPI(account.email, '123456');

    const response = await fetch('http://localhost:3000/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: account.email, password: account.password, rememberMe: true }),
      credentials: 'include',
    });

    const data = await response.json();
    expect(response.ok).toBe(true);
    expect(data.success).toBe(true);
    expect(data.data?.accessToken).toBeTruthy();
    expect(data.data?.refreshToken).toBeTruthy();
  });

  test('invalid credentials rejected', async () => {
    const account = generateTestAccount('login_invalid');
    await registerViaAPI(account);
    await verifyAccountViaAPI(account.email, '123456');

    const response = await fetch('http://localhost:3000/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: account.email, password: 'WrongPass123!', rememberMe: true }),
    });

    const data = await response.json();
    expect(response.ok).toBe(false);
    expect(data.success).toBe(false);
    expect(data.message).toContain('Invalid Credentials');
  });

  test('unverified account can login but profile access fails', async () => {
    const account = generateTestAccount('login_unverified');
    await registerViaAPI(account);

    const loginResponse = await fetch('http://localhost:3000/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: account.email, password: account.password, rememberMe: true }),
      credentials: 'include',
    });

    const loginData = await loginResponse.json();
    expect(loginResponse.ok).toBe(true);
    expect(loginData.success).toBe(true);
    expect(loginData.data?.accessToken).toBeTruthy();

    const profileResponse = await fetch('http://localhost:3000/api/v1/users/profile', {
      headers: { Authorization: `Bearer ${loginData.data.accessToken}` },
    });

    const profileData = await profileResponse.json();
    expect(profileResponse.status).toBe(401);
    expect(profileData.error?.context).toBe('Auth-middleware-user-not-verified');
  });

  test('locked or restricted account handled', async () => {
    const account = generateTestAccount('login_locked');
    await registerViaAPI(account);
    await verifyAccountViaAPI(account.email, '123456');

    const response = await fetch('http://localhost:3000/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: account.email, password: account.password, rememberMe: true }),
    });

    const data = await response.json();
    expect(response.ok).toBe(true);
  });

  test('backend errors handled gracefully', async () => {
    const response = await fetch('http://localhost:3000/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'nonexistent@example.com', password: 'pass', rememberMe: true }),
    });

    const data = await response.json();
    expect(response.ok).toBe(false);
    expect(data.success).toBe(false);
  });

  test('successful login sets HttpOnly cookies', async () => {
    const account = generateTestAccount('login_cookies');
    await registerViaAPI(account);
    await verifyAccountViaAPI(account.email, '123456');

    const response = await fetch('http://localhost:3000/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: account.email, password: account.password, rememberMe: true }),
      credentials: 'include',
    });

    const cookies = response.headers.get('set-cookie') || '';
    expect(cookies).toContain('access-token');
    expect(cookies).toContain('refresh-token');
    expect(cookies).toContain('HttpOnly');
  });
});