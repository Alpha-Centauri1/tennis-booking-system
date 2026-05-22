import { Page, expect } from '@playwright/test';

export async function login(page: Page, email: string = 'john.doe@example.com', password: string = 'password123') {
  await page.goto('/login');
  await page.getByLabel(/email/i).fill(email);
  await page.getByLabel(/password/i).fill(password);
  await page.getByRole('button', { name: /sign in/i }).click();
  await expect(page).toHaveURL(/\/home/);
}

export async function logout(page: Page) {
  await page.getByRole('button', { name: /logout|sign out/i }).click();
  await expect(page).toHaveURL(/\/login/);
}
