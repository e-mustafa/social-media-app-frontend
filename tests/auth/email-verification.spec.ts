import { test, expect } from '@playwright/test';
import { generateTestAccount, registerViaAPI, verifyAccountViaAPI, resendOTPViaAPI } from '../../test-utils/test-accounts';

test.describe('Email Verification Flow', () => {
  test('valid verification token verifies account', async () => {
    const account = generateTestAccount('verify_valid');
    const regResult = await registerViaAPI(account);
    expect(regResult.success).toBe(true);

    const otp = '123456';
    const result = await verifyAccountViaAPI(account.email, otp);

    expect(result.success).toBe(true);
    expect(result.data?.message).toContain('verified');
  });

  test('invalid token rejected', async () => {
    const account = generateTestAccount('verify_invalid');
    await registerViaAPI(account);

    const result = await verifyAccountViaAPI(account.email, '000000');

    expect(result.success).toBe(false);
    expect(result.error).toContain('Invalid');
  });

  test('expired token rejected', async () => {
    const account = generateTestAccount('verify_expired');
    await registerViaAPI(account);

    const result = await verifyAccountViaAPI(account.email, '999999');

    expect(result.success).toBe(false);
  });

  test('already used token rejected', async () => {
    const account = generateTestAccount('verify_used');
    await registerViaAPI(account);
    await verifyAccountViaAPI(account.email, '123456');

    const result = await verifyAccountViaAPI(account.email, '123456');

    expect(result.success).toBe(false);
    expect(result.error).toContain('already verified');
  });

  test('resend verification email works', async () => {
    const account = generateTestAccount('verify_resend');
    await registerViaAPI(account);

    const result = await resendOTPViaAPI(account.email);

    expect(result.success).toBe(true);
    expect(result.data?.message).toContain('sent');
  });

  test('resend OTP respects cooldown', async () => {
    const account = generateTestAccount('verify_cooldown');
    await registerViaAPI(account);
    await resendOTPViaAPI(account.email);

    const result = await resendOTPViaAPI(account.email);

    expect(result.success).toBe(false);
    expect(result.error).toContain('wait');
  });

  test('accessing protected feature before verification fails', async () => {
    const account = generateTestAccount('verify_protected');
    await registerViaAPI(account);

    const loginResult = await loginViaAPI(account.email, account.password);
    expect(loginResult.success).toBe(true);

    const profileResult = await getProfileViaAPI(loginResult.data?.accessToken);
    expect(profileResult.status).toBe(401);
    expect(profileResult.data?.error?.context).toBe('Auth-middleware-user-not-verified');
  });
});

async function loginViaAPI(email: string, password: string) {
  const response = await fetch('http://localhost:3000/api/v1/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, rememberMe: true }),
  });
  const data = await response.json();
  return { success: response.ok && data.success, data };
}

async function getProfileViaAPI(accessToken: string) {
  const response = await fetch('http://localhost:3000/api/v1/users/profile', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const data = await response.json();
  return { status: response.status, data };
}