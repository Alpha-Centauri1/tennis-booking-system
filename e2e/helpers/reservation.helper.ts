import { Page, expect } from '@playwright/test';

export async function startReservationFlow(page: Page) {
  await page.getByRole('button', { name: /new reservation|book court|book a court/i }).first().click();
  await expect(page).toHaveURL(/\/reservation/);
}
export async function cancelReservationFlow(page: Page) {
  await page.getByRole('button', { name: /cancel/i }).click();
  await expect(page).toHaveURL(/\/home/);
}
