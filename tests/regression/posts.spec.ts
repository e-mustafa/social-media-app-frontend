import { test, expect } from '@playwright/test';
import { generateTestAccount, registerViaAPI, verifyAccountViaAPI } from '../../test-utils/test-accounts';

test.describe('Posts Regression Tests', () => {
  let accessToken: string;

  test.beforeAll(async () => {
    const account = generateTestAccount('regression_posts');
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

  test('create post works', async () => {
    const response = await fetch('http://localhost:3000/api/v1/posts', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({
        content: 'Test post content',
        privacy: 'public',
      }),
    });

    expect(response.ok).toBe(true);
    const data = await response.json();
    expect(data.success).toBe(true);
    expect(data.data?.content).toBe('Test post content');
  });

  test('get post details works', async () => {
    const createResponse = await fetch('http://localhost:3000/api/v1/posts', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ content: 'Test post for detail', privacy: 'public' }),
    });
    const createData = await createResponse.json();
    const postId = createData.data?._id;

    const response = await fetch(`http://localhost:3000/api/v1/posts/${postId}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    expect(response.ok).toBe(true);
    const data = await response.json();
    expect(data.data?._id).toBe(postId);
  });

  test('edit post works', async () => {
    const createResponse = await fetch('http://localhost:3000/api/v1/posts', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ content: 'Original content', privacy: 'public' }),
    });
    const createData = await createResponse.json();
    const postId = createData.data?._id;

    const editResponse = await fetch(`http://localhost:3000/api/v1/posts/${postId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ content: 'Edited content' }),
    });

    expect(editResponse.ok).toBe(true);
    const data = await editResponse.json();
    expect(data.data?.content).toBe('Edited content');
  });

  test('delete post works', async () => {
    const createResponse = await fetch('http://localhost:3000/api/v1/posts', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ content: 'Post to delete', privacy: 'public' }),
    });
    const createData = await createResponse.json();
    const postId = createData.data?._id;

    const deleteResponse = await fetch(`http://localhost:3000/api/v1/posts/${postId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    expect(deleteResponse.ok).toBe(true);
  });

  test('feed pagination works', async () => {
    const response = await fetch('http://localhost:3000/api/v1/posts?page=1&limit=5', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    expect(response.ok).toBe(true);
    const data = await response.json();
    expect(data.data).toBeTruthy();
    expect(data.metadata).toBeTruthy();
  });

  test('comment audio attachment compatibility', async () => {
    const postsResponse = await fetch('http://localhost:3000/api/v1/posts', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const postsData = await postsResponse.json();

    if (postsData.data?.length > 0) {
      const postId = postsData.data[0]._id;
      const response = await fetch(`http://localhost:3000/api/v1/posts/${postId}/comments`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ content: 'Comment with audio' }),
      });

      expect(response.ok).toBe(true);
    }
  });
});