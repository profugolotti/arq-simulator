import { expect, test } from '@playwright/test';

test('la pagina si carica ed esegue uno scenario', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Simulatore ARQ' })).toBeVisible();
  await page.getByRole('button', { name: /Esegui scenario/ }).click();
  await expect(page.locator('#log li').first()).toBeVisible();
  await expect(page.locator('#log')).toContainText('TIMEOUT');
  expect(errors).toEqual([]);
});
