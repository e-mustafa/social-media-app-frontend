import { test, expect } from '@playwright/test';
import { generateTestAccount, registerViaAPI, verifyAccountViaAPI } from '../../test-utils/test-accounts';

test.describe('Feed Regression Tests', () => {
  let accessToken: string;

  test.beforeAll(async () => {
    const account = generateTestAccount('regression_feed');
    await registerViaAPI(account);
    await verifyAccountViaAPI(account.email, '123456');

    const loginResponse = await fetch('http://localhost:3000/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: account.email, password: account.password, rememberMe: true }),
    });
    const loginData = await loginResponse.json();
    accessToken = loginData.data?.accessToken;
  });

  test('feed loading works', async () => {
    const response = await fetch('http://localhost:3000/api/v1/posts', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    expect(response.ok).toBe(true);
    const data = await response.json();
    expect(data.success).toBe(true);
    expect(Array.isArray(data.data)).toBe(true);
  });

  test('public posts accessible', async () => {
    const response = await fetch('http://localhost:3000/api/v1/posts', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    const data = await response.json();
    expect(data.data).toBeTruthy();
  });

  test('like and reaction actions work', async () => {
    const postsResponse = await fetch('http://localhost:3000/api/v1/posts', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const postsData = await postsResponse.json();

    if (postsData.data?.length > 0) {
      const postId = postsData.data[0]._id;
      const likeResponse = await fetch(`http://localhost:3000/api/v1/posts/${postId}/reactions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ type: 'like' }),
      });

      expect(likeResponse.ok).toBe(true);
    }
  });

  test('comments work', async () => {
    const postsResponse = await fetch('http://localhost:3000/api/v1/posts', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const postsData = await postsResponse.json();

    if (postsData.data?.length > 0) {
      const postId = postsData.data[0]._id;
      const commentResponse = await fetch(`http://localhost:3000/api/v1/posts/${postId}/comments`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ content: 'Test comment' }),
      });

      expect(commentResponse.ok).toBe(true);
    }
  });
});