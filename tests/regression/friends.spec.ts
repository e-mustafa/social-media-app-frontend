import { test, expect } from '@playwright/test';
import { generateTestAccount, registerViaAPI, verifyAccountViaAPI } from '../../test-utils/test-accounts';

test.describe('Friends Regression Tests', () => {
  let accessToken1: string;
  let accessToken2: string;
  let userId2: string;

  test.beforeAll(async () => {
    const account1 = generateTestAccount('friends_user1');
    await registerViaAPI(account1);
    await verifyAccountViaAPI(account1.email, '123456');

    const account2 = generateTestAccount('friends_user2');
    await registerViaAPI(account2);
    await verifyAccountViaAPI(account2.email, '123456');

    const login1 = await fetch('http://localhost:3000/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: account1.email, password: account1.password, rememberMe: true }),
    });
    const data1 = await login1.json();
    accessToken1 = data1.data?.accessToken;

    const login2 = await fetch('http://localhost:3000/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: account2.email, password: account2.password, rememberMe: true }),
    });
    const data2 = await login2.json();
    accessToken2 = data2.data?.accessToken;
    userId2 = data2.data?.user?.id || '';
  });

  test('send friend request works', async () => {
    const response = await fetch(`http://localhost:3000/api/v1/friends/request/${userId2}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken1}` },
    });

    expect(response.ok).toBe(true);
    const data = await response.json();
    expect(data.success).toBe(true);
  });

  test('list received requests works', async () => {
    const response = await fetch('http://localhost:3000/api/v1/friends/received', {
      headers: { Authorization: `Bearer ${accessToken2}` },
    });

    expect(response.ok).toBe(true);
    const data = await response.json();
    expect(data.success).toBe(true);
    expect(Array.isArray(data.data)).toBe(true);
  });

  test('accept friend request works', async () => {
    const receivedResponse = await fetch('http://localhost:3000/api/v1/friends/received', {
      headers: { Authorization: `Bearer ${accessToken2}` },
    });
    const receivedData = await receivedResponse.json();
    const requestId = receivedData.data?.[0]?._id;

    if (requestId) {
      const acceptResponse = await fetch(`http://localhost:3000/api/v1/friends/request/accept/${requestId}`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${accessToken2}` },
      });

      expect(acceptResponse.ok).toBe(true);
    }
  });

  test('list friends works', async () => {
    const response = await fetch('http://localhost:3000/api/v1/friends', {
      headers: { Authorization: `Bearer ${accessToken1}` },
    });

    expect(response.ok).toBe(true);
    const data = await response.json();
    expect(data.success).toBe(true);
    expect(Array.isArray(data.data)).toBe(true);
  });

  test('search users works', async () => {
    const response = await fetch('http://localhost:3000/api/v1/users?search=test', {
      headers: { Authorization: `Bearer ${accessToken1}` },
    });

    expect(response.ok).toBe(true);
    const data = await response.json();
    expect(data.success).toBe(true);
    expect(Array.isArray(data.data)).toBe(true);
  });

  test('cancel friend request works', async () => {
    const account3 = generateTestAccount('friends_user3');
    await registerViaAPI(account3);
    await verifyAccountViaAPI(account3.email, '123456');

    const login3 = await fetch('http://localhost:3000/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: account3.email, password: account3.password, rememberMe: true }),
    });
    const data3 = await login3.json();
    const accessToken3 = data3.data?.accessToken;
    const userId3 = data3.data?.user?.id || '';

    await fetch(`http://localhost:3000/api/v1/friends/request/${userId3}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken1}` },
    });

    const cancelResponse = await fetch(`http://localhost:3000/api/v1/friends/request/${userId3}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${accessToken1}` },
    });

    expect(cancelResponse.ok).toBe(true);
  });

  test('unfriend works', async () => {
    const unfriendResponse = await fetch(`http://localhost:3000/api/v1/friends/unfriend/${userId2}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${accessToken1}` },
    });

    expect(unfriendResponse.ok).toBe(true);
  });

  test('block user works', async () => {
    const account4 = generateTestAccount('friends_user4');
    await registerViaAPI(account4);
    await verifyAccountViaAPI(account4.email, '123456');

    const login4 = await fetch('http://localhost:3000/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: account4.email, password: account4.password, rememberMe: true }),
    });
    const data4 = await login4.json();
    const userId4 = data4.data?.user?.id || '';

    const blockResponse = await fetch(`http://localhost:3000/api/v1/block/${userId4}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken1}` },
    });

    expect(blockResponse.ok).toBe(true);
  });
});