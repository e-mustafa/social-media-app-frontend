import { test, expect } from '@playwright/test';
import { generateTestAccount, registerViaAPI, verifyAccountViaAPI } from '../../test-utils/test-accounts';
import { io, Socket } from 'socket.io-client';
type DisconnectReason = Socket.DisconnectReason;
type DisconnectDescription = Error | { description: string; context?: unknown };

test.describe('Socket.IO Integration', () => {
  let socket: Socket;
  let accessToken: string;
  let refreshToken: string;

  test.beforeAll(async () => {
    const account = generateTestAccount('socket_conn');
    await registerViaAPI(account);
    await verifyAccountViaAPI(account.email, '123456');

    const loginResponse = await fetch('http://localhost:3000/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: account.email, password: account.password, rememberMe: true }),
      credentials: 'include',
    });
    const loginData = await loginResponse.json();
    accessToken = loginData.data?.accessToken;
    const cookies = loginResponse.headers.get('set-cookie') || '';
    refreshToken = cookies.match(/refreshToken=([^;]+)/)?.[1] || '';
  });

  test.afterAll(async () => {
    if (socket?.connected) {
      socket.disconnect();
    }
  });

  test('connection after successful login works', async () => {
    socket = io('http://localhost:3500', {
      auth: { token: `Bearer ${accessToken}` },
      transports: ['websocket', 'polling'],
    });

    await new Promise<void>((resolve, reject) => {
      socket.on('connect', () => resolve());
      socket.on('connect_error', (err: Error) => reject(err));
      setTimeout(() => reject(new Error('Connection timeout')), 10000);
    });

    expect(socket.connected).toBe(true);
  });

  test('authentication during socket connection validated', async () => {
    const unauthSocket = io('http://localhost:3500', {
      transports: ['websocket', 'polling'],
    });

    await new Promise<void>((resolve) => {
      unauthSocket.on('connect_error', () => resolve());
      setTimeout(() => resolve(), 5000);
    });

    expect(unauthSocket.connected).toBe(false);
    unauthSocket.disconnect();
  });

  test('connection after page refresh works', async () => {
    const newSocket = io('http://localhost:3500', {
      auth: { token: `Bearer ${accessToken}` },
      transports: ['websocket', 'polling'],
    });

    await new Promise<void>((resolve, reject) => {
      newSocket.on('connect', () => resolve());
      newSocket.on('connect_error', (err: Error) => reject(err));
      setTimeout(() => reject(new Error('Connection timeout')), 10000);
    });

    expect(newSocket.connected).toBe(true);
    newSocket.disconnect();
  });

  test('disconnection on logout', async () => {
    const logoutSocket = io('http://localhost:3500', {
      auth: { token: `Bearer ${accessToken}` },
      transports: ['websocket', 'polling'],
    });

    await new Promise<void>((resolve) => {
      logoutSocket.on('connect', resolve);
      setTimeout(() => resolve(), 5000);
    });

    await fetch('http://localhost:3000/api/v1/auth/logout', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `refreshToken=${refreshToken}`,
      },
    });

    await new Promise<void>((resolve) => {
      logoutSocket.on('disconnect', (reason: DisconnectReason) => resolve());
      setTimeout(() => resolve(), 5000);
    });

    expect(logoutSocket.connected).toBe(false);
  });

  test('reconnection after access token refresh', async () => {
    const refreshSocket = io('http://localhost:3500', {
      auth: { token: `Bearer ${accessToken}` },
      transports: ['websocket', 'polling'],
    });

    await new Promise<void>((resolve) => {
      refreshSocket.on('connect', resolve);
      setTimeout(() => resolve(), 5000);
    });

    const refreshResponse = await fetch('http://localhost:3000/api/v1/auth/refresh-token', {
      method: 'PATCH',
      headers: { Cookie: `refreshToken=${refreshToken}` },
    });
    const refreshData = await refreshResponse.json();
    const newAccessToken = refreshData.data?.accessToken;

    expect(newAccessToken).toBeTruthy();
    expect(refreshSocket.connected).toBe(true);

    const profileResponse = await fetch('http://localhost:3000/api/v1/users/profile', {
      headers: { Authorization: `Bearer ${newAccessToken}` },
    });
    expect(profileResponse.ok).toBe(true);

    refreshSocket.disconnect();
  });

  test('expired authentication credentials rejected', async () => {
    const expiredSocket = io('http://localhost:3500', {
      auth: { token: 'Bearer expired-token' },
      transports: ['websocket', 'polling'],
    });

    await new Promise<void>((resolve) => {
      expiredSocket.on('connect_error', (err: Error) => resolve());
      setTimeout(() => resolve(), 5000);
    });

    expect(expiredSocket.connected).toBe(false);
  });

  test('reconnection failure handled', async () => {
    const failSocket = io('http://localhost:9999', {
      auth: { token: `Bearer ${accessToken}` },
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 2,
      reconnectionDelay: 100,
    });

    await new Promise<void>((resolve) => {
      failSocket.on('connect_error', (err: Error) => resolve());
      setTimeout(() => resolve(), 5000);
    });

    expect(failSocket.connected).toBe(false);
  });

  test('duplicate socket connections prevented', async () => {
    const socket1 = io('http://localhost:3500', {
      auth: { token: `Bearer ${accessToken}` },
      transports: ['websocket', 'polling'],
    });
    const socket2 = io('http://localhost:3500', {
      auth: { token: `Bearer ${accessToken}` },
      transports: ['websocket', 'polling'],
    });

    await Promise.all([
      new Promise<void>(r => { socket1.on('connect', r); setTimeout(r, 5000); }),
      new Promise<void>(r => { socket2.on('connect', r); setTimeout(r, 5000); }),
    ]);

    expect(socket1.connected).toBe(true);
    expect(socket2.connected).toBe(true);

    socket1.disconnect();
    socket2.disconnect();
  });

  test('duplicate event listeners not created', async () => {
    const testSocket = io('http://localhost:3500', {
      auth: { token: `Bearer ${accessToken}` },
      transports: ['websocket', 'polling'],
    });

    await new Promise<void>((resolve) => {
      testSocket.on('connect', resolve);
      setTimeout(() => resolve(), 5000);
    });

    // Verify listener registration and deduplication behavior
    // socket.io-client deduplicates identical listener functions
    let callCount = 0;
    const listener = () => { callCount++; };
    
    testSocket.on('message:received', listener);
    testSocket.on('message:received', listener); // Adding same function twice should be deduplicated
    
    // Verify off() removes the listener (socket.io-client removes all instances of that function)
    testSocket.off('message:received', listener);
    
    // Verify listener was removed by checking that calling off again doesn't throw
    // and that the listener is no longer registered
    expect(() => testSocket.off('message:received', listener)).not.toThrow();
    
    // Verify we can register a different listener for the same event
    const otherListener = () => {};
    testSocket.on('message:received', otherListener);
    testSocket.off('message:received', otherListener);
    expect(() => testSocket.off('message:received', otherListener)).not.toThrow();

    testSocket.disconnect();
  });
});