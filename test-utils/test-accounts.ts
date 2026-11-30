import { test } from '@playwright/test';

export interface TestAccount {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  username: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  accessTokenCookie: string;
  refreshTokenCookie: string;
  tokenIdCookie: string;
}

export interface AuthSession {
  account: TestAccount;
  tokens: AuthTokens;
  cookies: string;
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

/**
 * Log in via API and return cookies and tokens.
 * Uses credentials: 'include' to receive HttpOnly cookies from backend.
 */
export async function loginViaAPI(email: string, password: string, baseURL: string = 'http://localhost:3000/api/v1'): Promise<{ success: boolean; cookies?: string; data?: any; error?: string; tokens?: AuthTokens }> {
  const response = await fetch(`${baseURL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, rememberMe: true }),
    credentials: 'include',
  });
  const data = await response.json();
  const cookies = response.headers.get('set-cookie') || '';
  const tokens = extractTokensFromCookies(cookies, data.data);
  return { success: response.ok && data.success, cookies, data, error: data.message, tokens };
}

/**
 * Extract tokens from backend response and cookies.
 * Backend returns accessToken/refreshToken in response body AND sets HttpOnly cookies.
 */
export function extractTokensFromCookies(cookies: string, responseData?: any): AuthTokens {
  const accessToken = responseData?.accessToken || '';
  const refreshToken = responseData?.refreshToken || '';
  
  const accessTokenCookie = extractCookieValue(cookies, 'access-token');
  const refreshTokenCookie = extractCookieValue(cookies, 'refresh-token');
  const tokenIdCookie = extractCookieValue(cookies, 'tokenId');
  
  return {
    accessToken,
    refreshToken,
    accessTokenCookie,
    refreshTokenCookie,
    tokenIdCookie,
  };
}

function extractCookieValue(cookies: string, name: string): string {
  const match = cookies.match(new RegExp(`${name}=([^;]+)`));
  return match ? match[1] : '';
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

/**
 * Log out via API using the refresh token from cookies.
 * Backend reads refresh token from 'refresh-token' cookie.
 * Returns the full Response object for tests to inspect cookies, status, etc.
 */
export async function logoutViaAPI(refreshTokenCookie: string, fromAll: boolean = false, baseURL: string = 'http://localhost:3000/api/v1'): Promise<Response> {
  return fetch(`${baseURL}/auth/${fromAll ? 'logout-all' : 'logout'}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: `refresh-token=${refreshTokenCookie}`,
    },
    credentials: 'include',
  });
}

export function getAccessTokenCookie(cookies: string): string {
  return extractCookieValue(cookies, 'access-token');
}

export function getRefreshTokenCookie(cookies: string): string {
  return extractCookieValue(cookies, 'refresh-token');
}

export function getTokenIdCookie(cookies: string): string {
  return extractCookieValue(cookies, 'tokenId');
}

/**
 * Create a cookie header string from tokens for use in fetch requests.
 */
export function createCookieHeader(tokens: AuthTokens): string {
  const parts = [];
  if (tokens.accessTokenCookie) parts.push(`access-token=${tokens.accessTokenCookie}`);
  if (tokens.refreshTokenCookie) parts.push(`refresh-token=${tokens.refreshTokenCookie}`);
  if (tokens.tokenIdCookie) parts.push(`tokenId=${tokens.tokenIdCookie}`);
  return parts.join('; ');
}

/**
 * Create an Authorization header from access token.
 * Backend accepts both cookies and Authorization header.
 */
export function createAuthHeader(accessToken: string): string {
  return `Bearer ${accessToken}`;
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