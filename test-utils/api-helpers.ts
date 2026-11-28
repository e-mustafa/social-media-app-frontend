import { APIRequestContext, request } from '@playwright/test';

export class APIHelper {
  private apiContext: APIRequestContext;
  private baseURL: string;

  constructor(baseURL: string = 'http://localhost:3000/api/v1') {
    this.baseURL = baseURL;
  }

  async init() {
    this.apiContext = await request.newContext({
      baseURL: this.baseURL,
      extraHTTPHeaders: {
        'Content-Type': 'application/json',
      },
    });
  }

  async dispose() {
    await this.apiContext.dispose();
  }

  async register(account: {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
    username: string;
  }) {
    const response = await this.apiContext.post('/auth/register', { data: account });
    return { status: response.status(), data: await response.json() };
  }

  async login(email: string, password: string, rememberMe = true) {
    const response = await this.apiContext.post('/auth/login', {
      data: { email, password, rememberMe },
    });
    const cookies = response.headers()['set-cookie'] || '';
    return { status: response.status(), data: await response.json(), cookies };
  }

  async verifyAccount(email: string, otp: string) {
    const response = await this.apiContext.patch('/auth/verify-account', { data: { email, otp } });
    return { status: response.status(), data: await response.json() };
  }

  async resendOTP(email: string) {
    const response = await this.apiContext.post('/auth/verify-account/resend-otp', { data: { email } });
    return { status: response.status(), data: await response.json() };
  }

  async refreshToken(refreshToken: string) {
    const response = await this.apiContext.patch('/auth/refresh-token', {
      headers: { Cookie: `refreshToken=${refreshToken}` },
    });
    return { status: response.status(), data: await response.json() };
  }

  async logout(refreshToken: string, fromAll = false) {
    const endpoint = fromAll ? '/auth/logout-all' : '/auth/logout';
    const response = await this.apiContext.post(endpoint, {
      headers: { Cookie: `refreshToken=${refreshToken}` },
    });
    return { status: response.status(), data: await response.json() };
  }

  async getProfile(accessToken: string) {
    const response = await this.apiContext.get('/users/profile', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    return { status: response.status(), data: await response.json() };
  }

  async getChats(accessToken: string, params?: { page?: number; limit?: number }) {
    const searchParams = new URLSearchParams();
    if (params?.page) searchParams.set('page', params.page.toString());
    if (params?.limit) searchParams.set('limit', params.limit.toString());
    const response = await this.apiContext.get(`/chats?${searchParams}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    return { status: response.status(), data: await response.json() };
  }

  async createGroup(accessToken: string, data: { participants: string[]; groupName: string; groupImg?: string }) {
    const response = await this.apiContext.post('/chats/create-group', {
      headers: { Authorization: `Bearer ${accessToken}` },
      data,
    });
    return { status: response.status(), data: await response.json() };
  }

  async sendMessage(accessToken: string, data: { chatId?: string; content: string; sendTo: string }) {
    const response = await this.apiContext.post('/messages', {
      headers: { Authorization: `Bearer ${accessToken}` },
      data,
    });
    return { status: response.status(), data: await response.json() };
  }
}

export async function createAPIHelper(baseURL?: string) {
  const helper = new APIHelper(baseURL);
  await helper.init();
  return helper;
}