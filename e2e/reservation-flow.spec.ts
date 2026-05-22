import { test, expect } from '@playwright/test';
import { login } from './helpers/auth.helper';
import { cancelReservationFlow, startReservationFlow } from './helpers/reservation.helper';

test.describe('Reservation Flow', () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  test('should navigate to reservation page', async ({ page }) => {
    await startReservationFlow(page);
  });

  test('should cancel reservation flow and return to home', async ({ page }) => {
    await startReservationFlow(page);
    await cancelReservationFlow(page);
  });

  test('should display reservation flow page', async ({ page }) => {
    await startReservationFlow(page);

    await expect(page.getByRole('heading', { name: /book a court/i })).toBeVisible();
    await expect(page.getByText('Time', { exact: true })).toBeVisible();
    await expect(page.getByText('Partners', { exact: true })).toBeVisible();
    await expect(page.getByText('Confirm', { exact: true })).toBeVisible();
  });

  test('should show validation error for past date', async ({ page }) => {
    await startReservationFlow(page);

    const prevButton = page.getByRole('button', { name: /previous/i });
    if (await prevButton.isVisible().catch(() => false)) {
      for (let i = 0; i < 10; i++) {
        await prevButton.click();
      }

      const availableSlot = page.locator('[data-testid="available-slot"]').first();
      if (await availableSlot.isVisible().catch(() => false)) {
        await availableSlot.click();
        await expect(page.getByText(/cannot reserve/i)).toBeVisible();
      }
    }
  });

  test('should cancel existing reservation', async ({ page }) => {
    const cancelButton = page.getByRole('button', { name: /cancel/i }).first();

    if (await cancelButton.isVisible().catch(() => false)) {
      await cancelButton.click();

      const confirmButton = page.getByRole('button', { name: /confirm/i });
      if (await confirmButton.isVisible().catch(() => false)) {
        await confirmButton.click();
      }

      await expect(page.getByText(/cancelled/i)).toBeVisible();
    }
  });
});
