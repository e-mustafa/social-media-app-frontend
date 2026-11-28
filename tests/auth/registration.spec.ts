import { test, expect } from '@playwright/test';
import { generateTestAccount, registerViaAPI } from '../../test-utils/test-accounts';

test.describe('Registration Flow', () => {
  test('valid registration creates account and requires verification', async () => {
    const account = generateTestAccount('reg_valid');
    const result = await registerViaAPI(account);

    expect(result.success).toBe(true);
    expect(result.data?.message).toContain('verify');
  });

  test('invalid email format rejected', async () => {
    const account = generateTestAccount('reg_invalid_email');
    account.email = 'not-an-email';
    const result = await registerViaAPI(account);

    expect(result.success).toBe(false);
    expect(result.error).toBeTruthy();
  });

  test('weak password rejected', async () => {
    const account = generateTestAccount('reg_weak_pass');
    account.password = '123';
    const result = await registerViaAPI(account);

    expect(result.success).toBe(false);
  });

  test('existing email rejected', async () => {
    const account = generateTestAccount('reg_existing');
    await registerViaAPI(account);
    const result = await registerViaAPI(account);

    expect(result.success).toBe(false);
    expect(result.error).toContain('already');
  });

  test('missing required fields rejected', async () => {
    const result = await registerViaAPI({
      email: '',
      password: '',
      firstName: '',
      lastName: '',
      username: '',
    });

    expect(result.success).toBe(false);
  });
});