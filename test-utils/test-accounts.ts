import { test } from '@playwright/test';

export interface TestAccount {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  username: string;
}

export function generateTestAccount(prefix: string = 'test'): TestAccount {
  const timestamp = Date.now();
  const random = Math.random().toString(36).substring(2, 8);
  return {
    email: `${prefix}+${timestamp}+${random}@example.com`,
    password: 'TestPass123!',
    firstName: 'Test',
    lastName: 'User',
    username: `testuser_${timestamp}_${random}`,
  };
}

export const VERIFIED_TEST_ACCOUNT: TestAccount = {
  email: 'verified_test@example.com',
  password: 'TestPass123!',
  firstName: 'Verified',
  lastName: 'User',
  username: 'verified_user',
};

export const UNVERIFIED_TEST_ACCOUNT: TestAccount = {
  email: 'unverified_test@example.com',
  password: 'TestPass123!',
  firstName: 'Unverified',
  lastName: 'User',
  username: 'unverified_user',
};

export async function registerViaAPI(account: TestAccount, baseURL: string = 'http://localhost:3000/api/v1'): Promise<{ success: boolean; data?: any; error?: string }> {
  const response = await fetch(`${baseURL}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(account),
  });
  const data = await response.json();
  return { success: response.ok && data.success, data, error: data.message };
}

export async function loginViaAPI(email: string, password: string, baseURL: string = 'http://localhost:3000/api/v1'): Promise<{ success: boolean; cookies?: string; data?: any; error?: string }> {
  const response = await fetch(`${baseURL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, rememberMe: true }),
    credentials: 'include',
  });
  const data = await response.json();
  const cookies = response.headers.get('set-cookie') || '';
  return { success: response.ok && data.success, cookies, data, error: data.message };
}

export async function verifyAccountViaAPI(email: string, otp: string, baseURL: string = 'http://localhost:3000/api/v1'): Promise<{ success: boolean; data?: any; error?: string }> {
  const response = await fetch(`${baseURL}/auth/verify-account`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, otp }),
  });
  const data = await response.json();
  return { success: response.ok && data.success, data, error: data.message };
}

export async function resendOTPViaAPI(email: string, baseURL: string = 'http://localhost:3000/api/v1'): Promise<{ success: boolean; data?: any; error?: string }> {
  const response = await fetch(`${baseURL}/auth/verify-account/resend-otp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });
  const data = await response.json();
  return { success: response.ok && data.success, data, error: data.message };
}

export async function logoutViaAPI(refreshToken: string, fromAll: boolean = false, baseURL: string = 'http://localhost:3000/api/v1'): Promise<{ success: boolean; error?: string }> {
  const response = await fetch(`${baseURL}/auth/${fromAll ? 'logout-all' : 'logout'}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: `refreshToken=${refreshToken}`,
    },
    credentials: 'include',
  });
  const data = await response.json();
  return { success: response.ok && data.success, error: data.message };
}

export async function getRefreshTokenFromCookies(cookies: string): string | null {
  const match = cookies.match(/refreshToken=([^;]+)/);
  return match ? match[1] : null;
}

export async function waitForCondition(
  condition: () => Promise<boolean>,
  timeout: number = 10000,
  interval: number = 500
): Promise<boolean> {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (await condition()) return true;
    await new Promise(resolve => setTimeout(resolve, interval));
  }
  return false;
}