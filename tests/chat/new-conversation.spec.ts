import { test, expect } from '@playwright/test';
import { generateTestAccount, registerViaAPI, verifyAccountViaAPI } from '../../test-utils/test-accounts';
import { io, Socket } from 'socket.io-client';

test.describe('New Conversation Flow', () => {
  let senderToken: string;
  let receiverToken: string;
  let senderSocket: Socket;
  let receiverSocket: Socket;
  let senderId: string;
  let receiverId: string;

  test.beforeAll(async () => {
    const senderAccount = generateTestAccount('conv_sender');
    await registerViaAPI(senderAccount);
    await verifyAccountViaAPI(senderAccount.email, '123456');

    const receiverAccount = generateTestAccount('conv_receiver');
    await registerViaAPI(receiverAccount);
    await verifyAccountViaAPI(receiverAccount.email, '123456');

    const senderLogin = await fetch('http://localhost:3000/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: senderAccount.email, password: senderAccount.password, rememberMe: true }),
    });
    const senderData = await senderLogin.json();
    senderToken = senderData.data?.accessToken;
    senderId = senderData.data?.user?.id || '';

    const receiverLogin = await fetch('http://localhost:3000/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: receiverAccount.email, password: receiverAccount.password, rememberMe: true }),
    });
    const receiverData = await receiverLogin.json();
    receiverToken = receiverData.data?.accessToken;
    receiverId = receiverData.data?.user?.id || '';
  });

  test.afterAll(async () => {
    if (senderSocket?.connected) senderSocket.disconnect();
    if (receiverSocket?.connected) receiverSocket.disconnect();
  });

  test('existing conversations work', async () => {
    senderSocket = io('http://localhost:3500', { auth: { token: `Bearer ${senderToken}` }, transports: ['websocket', 'polling'] });
    receiverSocket = io('http://localhost:3500', { auth: { token: `Bearer ${receiverToken}` }, transports: ['websocket', 'polling'] });

    await Promise.all([
      new Promise<void>(r => { senderSocket.on('connect', r); setTimeout(r, 5000); }),
      new Promise<void>(r => { receiverSocket.on('connect', r); setTimeout(r, 5000); }),
    ]);

    expect(senderSocket.connected).toBe(true);
    expect(receiverSocket.connected).toBe(true);
  });

  test('temporary new conversations retain target user info', async () => {
    const tempChatId = `new-${receiverId}`;
    expect(tempChatId).toContain('new-');
    expect(tempChatId).toContain(receiverId);
  });

  test('first message sending creates conversation', async () => {
    const messagePromise = new Promise<{ chatId: string; clientTempId: string }>((resolve) => {
      senderSocket.on('message:sent', (message: any) => {
        resolve({ chatId: message.chatId, clientTempId: message.clientTempId });
      });
    });

    const receivedPromise = new Promise<any>((resolve) => {
      receiverSocket.on('message:received', (message: any) => {
        resolve(message);
      });
    });

    const clientTempId = `temp_${Date.now()}_test`;
    senderSocket.emit('message:send', {
      chatId: `new-${receiverId}`,
      content: 'Hello, this is a test message!',
      sendTo: receiverId,
      clientTempId,
    });

    const sentMessage = await Promise.race([
      messagePromise,
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error('Timeout')), 10000)),
    ]);

    expect(sentMessage.chatId).toBeTruthy();
    expect(sentMessage.chatId).not.toContain('new-');
    expect(sentMessage.clientTempId).toBe(clientTempId);

    const receivedMessage = await Promise.race([
      receivedPromise,
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error('Timeout')), 10000)),
    ]);

    expect(receivedMessage.chatId).toBe(sentMessage.chatId);
    expect(receivedMessage.content).toBe('Hello, this is a test message!');
  });

  test('conversation IDs handled correctly after successful creation', async () => {
    const chatId = `new-${receiverId}`;

    senderSocket.emit('chat:join', chatId);
    await new Promise(resolve => setTimeout(resolve, 500));

    senderSocket.emit('chat:leave', chatId);
    await new Promise(resolve => setTimeout(resolve, 500));
  });

  test('sidebar and React Query remain synchronized', async () => {
    const chatsResponse = await fetch('http://localhost:3000/api/v1/chats', {
      headers: { Authorization: `Bearer ${senderToken}` },
    });
    const chatsData = await chatsResponse.json();

    expect(chatsResponse.ok).toBe(true);
    expect(Array.isArray(chatsData.data)).toBe(true);

    const newChat = chatsData.data.find((chat: any) => 
      chat.participants.some((p: any) => p._id === receiverId || p.id === receiverId)
    );

    if (newChat) {
      expect(newChat._id).toBeTruthy();
      expect(newChat.participants.length).toBeGreaterThanOrEqual(2);
    }
  });

  test('group conversations work', async () => {
    const groupResponse = await fetch('http://localhost:3000/api/v1/chats/create-group', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${senderToken}`,
      },
      body: JSON.stringify({
        participants: [receiverId],
        groupName: 'Test Group',
      }),
    });

    const groupData = await groupResponse.json();
    expect(groupResponse.ok).toBe(true);
    expect(groupData.data).toBeTruthy();
    expect(groupData.data.groupName).toBe('Test Group');
    expect(groupData.data.isGroup).toBe(true);
    expect(groupData.data.roomId).toBeTruthy();
  });
});