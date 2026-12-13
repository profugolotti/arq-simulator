import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const stat = (page: Page, label: string) =>
  page.locator('#stats div', { hasText: label }).locator('dd');

test.beforeEach(async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  (page as Page & { errors: string[] }).errors = errors;
});

test.afterEach(async ({ page }) => {
  expect((page as Page & { errors: string[] }).errors).toEqual([]);
});

test('si carica e la simulazione avanza con Avvia / Pausa', async ({ page }) => {
  await page.goto('/#p=gbn&d=1000');
  await expect(page.getByRole('heading', { name: 'Simulatore ARQ' })).toBeVisible();
  await expect(page.locator('#time')).toHaveText('t = 0,00 s');
  await page.getByRole('button', { name: 'Avvia' }).click();
  await expect(page.locator('#time')).not.toHaveText('t = 0,00 s');
  await expect(page.locator('#log li').first()).toBeVisible();
  await page.getByRole('button', { name: 'Pausa' }).click();
  const t = await page.locator('#time').textContent();
  await page.waitForTimeout(300);
  await expect(page.locator('#time')).toHaveText(t!);
});

test('clic sinistro elimina un frame, clic destro lo accelera', async ({ page }) => {
  await page.goto('/#p=gbn&d=3000&tx=0&r=60');
  await page.getByRole('checkbox', { name: 'Invio automatico' }).uncheck();
  await page.getByRole('button', { name: '+ Invia un frame' }).click();
  await page.getByRole('button', { name: '+ Invia un frame' }).click();
  const frames = page.locator('.flight[role=button]');
  await expect(frames).toHaveCount(2);

  await frames.first().click();
  await expect(stat(page, 'Eliminati')).toHaveText('1');
  await expect(frames).toHaveCount(1);

  await frames.first().click({ button: 'right' });
  await expect(page.locator('#log')).toContainText('accelerato');
  await frames.first().click({ button: 'middle' });
  await expect(page.locator('#log')).toContainText('rallentato');
});

test('passare da Stop-and-Wait a Go-Back-N ripristina k e N scelti', async ({ page }) => {
  await page.goto('/#p=gbn&k=3&n=4');
  await page.getByLabel('Protocollo').selectOption('saw');
  await expect(page.locator('#param-seqBits')).toBeDisabled();
  await expect(page.locator('#param-window')).toHaveValue('1');
  await page.getByLabel('Protocollo').selectOption('gbn');
  await expect(page.locator('#param-seqBits')).toHaveValue('3');
  await expect(page.locator('#param-window')).toHaveValue('4');
  await expect(page).toHaveURL(/k=3&n=4/);
});

test('muovere un cursore durante la simulazione non invia frame extra', async ({ page }) => {
  await page.goto('/#p=gbn&k=3&n=7&d=5000&r=6');
  await page.getByRole('button', { name: 'Avvia' }).click();
  await expect(page.locator('.flight[role=button]')).toHaveCount(1);
  const timeout = page.locator('#param-timeout');
  for (const v of ['6000', '7000', '8000']) await timeout.fill(v);
  await page.waitForTimeout(200);
  await expect(page.locator('.flight[role=button]')).toHaveCount(1);
});

test('i frame si gestiscono da tastiera', async ({ page }) => {
  await page.goto('/#p=sr&d=3000&r=60');
  await page.getByRole('checkbox', { name: 'Invio automatico' }).uncheck();
  await page.getByRole('button', { name: '+ Invia un frame' }).click();
  const frame = page.locator('.flight[role=button]').first();
  await frame.focus();
  await page.keyboard.press('Delete');
  await expect(stat(page, 'Eliminati')).toHaveText('1');
});

test('cambio di lingua e di palette', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Lingua').selectOption('en');
  await expect(page.getByRole('heading', { name: 'ARQ Simulator' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Play' })).toBeVisible();
  await page.getByLabel('Palette').selectOption('notte');
  const bg = await page.evaluate(() =>
    getComputedStyle(document.documentElement).getPropertyValue('--bg').trim(),
  );
  expect(bg.toLowerCase()).toBe('#0f1318');
  await expect(page).toHaveURL(/pal=notte/);
});

test('lo stato si legge dal link', async ({ page }) => {
  await page.goto('/#p=sr&k=2&n=3&lang=it');
  await expect(page.getByLabel('Protocollo')).toHaveValue('sr');
  await expect(page.locator('#warning')).toContainText('Finestra non sicura');
});

for (const pal of ['rame', 'indaco', 'notte', 'contrasto']) {
  test(`accessibilità (axe), palette ${pal}`, async ({ page }) => {
    await page.goto(`/#pal=${pal}&p=sr`);
    await page.getByRole('button', { name: '+ Invia un frame' }).click();
    await page.getByRole('button', { name: 'Avvia' }).click();
    await page.waitForTimeout(800);
    await page.getByRole('button', { name: 'Pausa' }).click();
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    const serious = results.violations
      .filter((v) => v.impact === 'serious' || v.impact === 'critical')
      .map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
    expect(serious).toEqual([]);
  });
}

test('la legenda si apre col pulsante ? e col tasto ?, e segue il protocollo', async ({ page }) => {
  await page.goto('/#p=gbn');
  await page.getByRole('button', { name: 'Apri la legenda' }).click();
  const dialog = page.getByRole('dialog', { name: 'Legenda' });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('Inviato, in attesa di ACK');
  await expect(dialog).not.toContainText('nel buffer');
  expect((await new AxeBuilder({ page }).include('#legend').analyze()).violations).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();

  await page.locator('#protocol').selectOption('sr');
  // le scorciatoie valgono fuori dai campi: si toglie il fuoco dal menu
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.keyboard.press('?');
  await expect(dialog).toContainText('conservato nel buffer');
  await page.getByRole('button', { name: 'Chiudi la legenda' }).click();
  await expect(dialog).toBeHidden();
});

test('i comandi hanno un suggerimento; il ritmo della sorgente finisce nel link', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.locator('#send')).toHaveAttribute('title', /livello applicativo/);
  await expect(page.locator('label:has(#lesson)')).toHaveAttribute('title', /LIM/);
  await expect(page.getByRole('group', { name: 'Sorgente dati' })).toBeVisible();
  await expect(page.locator('#rate')).toHaveValue('max');
  await page.locator('#rate').selectOption('30');
  await expect(page).toHaveURL(/r=30/);
  await page.locator('#lang').selectOption('en');
  await expect(page.locator('#rate option:checked')).toHaveText('30 per minute');
});
