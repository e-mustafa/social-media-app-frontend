import { APIRequestContext, request } from '@playwright/test';

export class APIHelper {
  private apiContext!: APIRequestContext;
  private baseURL: string;
  private initialized = false;

  constructor(baseURL: string = 'http://localhost:3000/api/v1') {
    this.baseURL = baseURL;
  }

  private get context(): APIRequestContext {
    if (!this.initialized) {
      throw new Error('APIHelper not initialized. Call init() before using.');
    }
    return this.apiContext;
  }

  async init() {
    this.apiContext = await request.newContext({
      baseURL: this.baseURL,
      extraHTTPHeaders: {
        'Content-Type': 'application/json',
      },
    });
    this.initialized = true;
  }

  async dispose() {
    if (this.initialized) {
      await this.apiContext.dispose();
      this.initialized = false;
    }
  }

  async register(account: {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
    username: string;
  }) {
    const response = await this.context.post('/auth/register', { data: account });
    return { status: response.status(), data: await response.json() };
  }

  async login(email: string, password: string, rememberMe = true) {
    const response = await this.context.post('/auth/login', {
      data: { email, password, rememberMe },
    });
    const cookies = response.headers()['set-cookie'] || '';
    return { status: response.status(), data: await response.json(), cookies };
  }

  async verifyAccount(email: string, otp: string) {
    const response = await this.context.patch('/auth/verify-account', { data: { email, otp } });
    return { status: response.status(), data: await response.json() };
  }

  async resendOTP(email: string) {
    const response = await this.context.post('/auth/verify-account/resend-otp', { data: { email } });
    return { status: response.status(), data: await response.json() };
  }

  async refreshToken(refreshToken: string) {
    const response = await this.context.patch('/auth/refresh-token', {
      headers: { Cookie: `refreshToken=${refreshToken}` },
    });
    return { status: response.status(), data: await response.json() };
  }

  async logout(refreshToken: string, fromAll = false) {
    const endpoint = fromAll ? '/auth/logout-all' : '/auth/logout';
    const response = await this.context.post(endpoint, {
      headers: { Cookie: `refreshToken=${refreshToken}` },
    });
    return { status: response.status(), data: await response.json() };
  }

  async getProfile(accessToken: string) {
    const response = await this.context.get('/users/profile', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    return { status: response.status(), data: await response.json() };
  }

  async getChats(accessToken: string, params?: { page?: number; limit?: number }) {
    const searchParams = new URLSearchParams();
    if (params?.page) searchParams.set('page', params.page.toString());
    if (params?.limit) searchParams.set('limit', params.limit.toString());
    const response = await this.context.get(`/chats?${searchParams}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    return { status: response.status(), data: await response.json() };
  }

  async createGroup(accessToken: string, data: { participants: string[]; groupName: string; groupImg?: string }) {
    const response = await this.context.post('/chats/create-group', {
      headers: { Authorization: `Bearer ${accessToken}` },
      data,
    });
    return { status: response.status(), data: await response.json() };
  }

  async sendMessage(accessToken: string, data: { chatId?: string; content: string; sendTo: string }) {
    const response = await this.context.post('/messages', {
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