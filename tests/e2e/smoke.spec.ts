import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { EXAMPLES } from '../../src/ui/examples';

const stat = (page: Page, label: string) =>
  page.locator('#stats div', { hasText: label }).locator('dd');

test.beforeEach(async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    // Firefox: un font il cui scaricamento è interrotto da un ricaricamento della pagina
    // (NS_BINDING_ABORTED) compare come errore, ma non è un difetto della pagina
    if (
      m.type() === 'error' &&
      !/downloadable font: download failed.*status=2152398850/.test(m.text())
    )
      errors.push(m.text());
  });
  (page as Page & { errors: string[] }).errors = errors;
});

test.afterEach(async ({ page }) => {
  expect((page as Page & { errors: string[] }).errors).toEqual([]);
});

test('si carica e la simulazione avanza con Avvia / Pausa', async ({ page }) => {
  await page.goto('/#p=gbn');
  await expect(page.getByRole('heading', { name: 'Simulatore ARQ' })).toBeVisible();
  await expect(page.locator('#time')).toHaveText('t = 0,00 s');
  await page.getByRole('button', { name: 'Avvia' }).click();
  await expect(page.locator('#time')).not.toHaveText('t = 0,00 s');
  // statistiche e registro condividono un riquadro: il registro è nella seconda scheda
  await expect(page.locator('#log')).toBeHidden();
  await expect(page.getByRole('checkbox', { name: 'Sender' })).toBeHidden();
  await page.getByRole('tab', { name: 'Registro eventi' }).click();
  await expect(page.locator('#log li').first()).toBeVisible();
  await expect(page.getByRole('checkbox', { name: 'Sender' })).toBeVisible();
  await expect(page.locator('#stats')).toBeHidden();
  await page.getByRole('button', { name: 'Pausa' }).click();
  const t = await page.locator('#time').textContent();
  await page.waitForTimeout(300);
  await expect(page.locator('#time')).toHaveText(t!);
});

test("metriche: U teorico dalla formula, utilizzo misurato dopo l'avvio", async ({ page }) => {
  await page.goto('/#p=gbn&k=3&n=7&v=4');
  // a ≈ 5,6: U = Ws / (1 + 2a) = 7 / (1 + 2a) ≈ 58 %
  await expect(stat(page, 'U teorico')).toHaveText('58 %Ws / (1 + 2a)');
  await expect(stat(page, 'Utilizzo misurato')).toHaveText('—');
  await page.getByRole('button', { name: 'Avvia' }).click();
  await expect(stat(page, 'Utilizzo misurato')).toHaveText(/^\d+(,\d)? %$/);
  await page.getByRole('button', { name: 'Pausa' }).click();
});

test('clic sinistro elimina un frame, clic destro lo accelera', async ({ page }) => {
  // sorgente sempre pronta: con N = 2 i due frame partono uno dopo l'altro; poi si mette in pausa
  await page.goto('/#p=gbn&k=3&n=2&v=0.25');
  await page.getByRole('button', { name: 'Avvia' }).click();
  const frames = page.locator('.flight[role=button]');
  await expect(frames).toHaveCount(2);
  await page.getByRole('button', { name: 'Pausa' }).click();

  await frames.first().click();
  await expect(stat(page, 'Eliminati')).toHaveText('1');
  await expect(frames).toHaveCount(1);

  await frames.first().click({ button: 'right' });
  await expect(page.locator('#log')).toContainText('accelerato');
  await frames.first().click({ button: 'middle' });
  await expect(page.locator('#log')).toContainText('rallentato');

  // le azioni sono registrate nello scenario (anche nel link) e Ricomincia le ripete
  await expect(page.locator('#scenario')).toHaveText('Scenario: 3 azioni registrate');
  expect(page.url()).toMatch(/[#&]x=xd0\.1\.\d+_fd1\.1\.\d+_sd1\.1\.\d+/);
  await page.getByRole('button', { name: 'Ricomincia' }).click();
  await page.getByRole('button', { name: 'Avvia' }).click();
  await expect(stat(page, 'Eliminati')).toHaveText('1');
  await expect(page.locator('#log')).toContainText('rallentato');
  await page.getByRole('button', { name: 'Pausa' }).click();
  // la ✕ le cancella: Ricomincia torna a partire pulito
  await page.getByRole('button', { name: 'Cancella le azioni registrate' }).click();
  await expect(page.locator('#scenario')).toBeHidden();
  expect(page.url()).not.toMatch(/[#&]x=/);
});

test('menu Esempi, riquadro "Cosa osservare" e "Prova tu"', async ({ page }) => {
  await page.goto('/#p=saw&v=8');
  await page.getByRole('combobox', { name: 'Esempi' }).selectOption('gbn-perdita');
  const note = page.locator('#example-note');
  await expect(note).toBeVisible();
  await expect(note).toContainText('Go-Back-N: un frame perso in mezzo alla finestra');
  await expect(page.locator('#protocol')).toHaveValue('gbn');
  await expect(page.getByRole('tab', { name: 'Diagramma' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  expect(page.url()).toContain('es=gbn-perdita');
  expect(page.url()).toContain('vista=d');
  // la velocità resta quella scelta
  await expect(page.locator('#speed')).toHaveValue('8');
  await expect(stat(page, 'Eliminati')).toHaveText('1');
  expect((await new AxeBuilder({ page }).include('#example-note').analyze()).violations).toEqual(
    [],
  );

  // a fenomeno concluso si ferma da solo, per lasciare il tempo di studiarlo
  await expect(page.locator('#example-done')).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('#time')).toHaveText('t = 12,00 s');
  await expect(page.getByRole('button', { name: 'Avvia' })).toBeVisible();

  // il link riapre l'esempio con il suo riquadro
  await page.reload();
  await expect(note).toContainText('Go-Back-N: un frame perso');
  // con l'esempio aperto Ricomincia lo ripete identico (stesso seme), per seguirlo passo passo
  const seed = () => /[#&]s=(\d+)/.exec(page.url())?.[1];
  const before = seed();
  expect(before).toBeDefined();
  await page.getByRole('button', { name: 'Ricomincia' }).click();
  expect(seed()).toBe(before);
  await page.getByRole('button', { name: 'Chiudi la spiegazione dell’esempio' }).click();
  await expect(note).toBeHidden();
  expect(page.url()).not.toContain('es=');
  // chiuso il riquadro (che toglie anche le azioni dell'esempio), Ricomincia cambia seme
  await expect(page.locator('#scenario-clear')).toBeHidden();
  await page.getByRole('button', { name: 'Ricomincia' }).click();
  await expect.poll(seed).not.toBe(before);

  // "Prova tu" nella spiegazione delle tecniche apre l'esempio corrispondente
  await page.getByRole('button', { name: 'Le tecniche ARQ: spiegazione' }).click();
  await page.getByRole('tab', { name: 'Selective Repeat' }).click();
  await page
    .getByRole('button', { name: /Guarda l’esempio: Selective Repeat: finestra troppo grande/ })
    .click();
  await expect(page.locator('#protocol-help')).not.toBeVisible();
  await expect(note).toContainText('Selective Repeat: finestra troppo grande');
  await expect(stat(page, 'Errori consegna')).not.toHaveText('0', { timeout: 15_000 });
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
  await page.goto('/#p=gbn&k=3&n=2&v=0.25');
  await page.getByRole('button', { name: 'Avvia' }).click();
  await expect(page.locator('.flight[role=button]')).toHaveCount(2);
  const timeout = page.locator('#param-timeout');
  for (const v of ['6000', '7000', '8000']) await timeout.fill(v);
  await page.waitForTimeout(200);
  await expect(page.locator('.flight[role=button]')).toHaveCount(2);
});

test('i frame si gestiscono da tastiera', async ({ page }) => {
  await page.goto('/#p=sr');
  const frame = page.locator('.flight[role=button]').first();
  // finché l'app è nascosta dal caricamento il fuoco non si può dare: si aspetta che compaia
  await expect(frame).toBeVisible();
  await frame.focus();
  await page.keyboard.press('Delete');
  await expect(stat(page, 'Eliminati')).toHaveText('1');
});

test('cambio di lingua e di palette', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Lingua').selectOption('en');
  await expect(page.getByRole('heading', { name: 'ARQ Simulator' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Play' })).toBeVisible();
  await expect(page).toHaveURL(/lang=en/);
  // palette: menu a discesa di strisce di colore; il nome è nell'etichetta e nel suggerimento
  const picker = page.getByRole('button', { name: /^Palette: / });
  await expect(picker).toHaveAttribute('aria-expanded', 'false');
  await picker.click();
  const list = page.getByRole('listbox', { name: 'Palette' });
  await expect(list).toBeVisible();
  await expect(list.getByRole('option', { name: 'Night' })).toHaveAttribute('data-tip', 'Night');
  expect((await new AxeBuilder({ page }).include('.palette-picker').analyze()).violations).toEqual(
    [],
  );
  // da tastiera: due passi in giù dalla prima palette, Invio conferma
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(list).toBeHidden();
  await expect(picker).toBeFocused();
  await expect(picker).toHaveAccessibleName('Palette: Night');
  const bg = await page.evaluate(() =>
    getComputedStyle(document.documentElement).getPropertyValue('--bg').trim(),
  );
  expect(bg.toLowerCase()).toBe('#0f1318');
  // con il mouse: si sceglie un'opzione, Esc chiude senza cambiare
  await picker.click();
  await list.getByRole('option', { name: 'High contrast' }).click();
  await expect(page).toHaveURL(/pal=contrasto/);
  await picker.click();
  await page.keyboard.press('Escape');
  await expect(list).toBeHidden();
  await expect(page).toHaveURL(/pal=contrasto/);
  await picker.click();
  await list.getByRole('option', { name: 'Night' }).click();
  await expect(page).toHaveURL(/pal=notte/);
});

test('il seme: casuale all’apertura, dal link se c’è, nuovo con Ricomincia', async ({ page }) => {
  await page.goto('/#p=gbn&s=1234');
  await expect(page).toHaveURL(/s=1234/);
  await page.getByRole('button', { name: 'Ricomincia' }).click();
  await expect(page).not.toHaveURL(/s=1234/);
  await expect(page).toHaveURL(/s=\d+/);
  await page.goto('about:blank');
  await page.goto('/#p=gbn');
  await expect(page).toHaveURL(/s=\d+/);
});

test('lo stato si legge dal link', async ({ page }) => {
  await page.goto('/#p=sr&k=2&n=3&lang=it');
  // i parametri solo-TCP non compaiono
  await expect(page.getByLabel('Controllo di congestione', { exact: true })).toBeHidden();
  await expect(page.locator('label[for=param-readRate]')).toBeHidden();
  await expect(page.getByLabel('Protocollo')).toHaveValue('sr');
  await expect(page.locator('#warning')).toContainText('Finestra non sicura');
  await expect(page.locator('#warning')).toHaveAttribute('data-tip', /k = 2 bit .* 0…3/);
});

for (const pal of ['rame', 'indaco', 'notte', 'contrasto']) {
  test(`accessibilità (axe), palette ${pal}`, async ({ page }) => {
    await page.goto(`/#pal=${pal}&p=sr`);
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

test('distanza in frame: il "?" apre la spiegazione, il timeout si adegua', async ({ page }) => {
  await page.goto('/#p=saw&a=5.5&to=4000');
  const distance = page.getByLabel('Distanza (in frame)');
  await expect(distance).toHaveValue('5.5');
  await distance.fill('1');
  await distance.dispatchEvent('change');
  await expect(page.getByLabel('Timeout', { exact: true })).toHaveValue('5500');
  expect(page.url()).toContain('a=1');

  await page.getByRole('button', { name: /Distanza, tempi e utilizzo/ }).click();
  const dialog = page.getByRole('dialog', { name: 'Distanza, tempi e utilizzo' });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('Satellite geostazionario');
  await expect(dialog).toContainText('a = 1,0');
  expect((await new AxeBuilder({ page }).include('#distance-help').analyze()).violations).toEqual(
    [],
  );
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});

test('caricamento: l’app compare quando è pronta; senza codice resta la schermata animata', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.locator('html')).not.toHaveClass(/booting/);
  await expect(page.locator('#boot')).toBeHidden();
  await expect(page.locator('.app')).not.toHaveAttribute('aria-busy');
  await expect(page.getByRole('heading', { name: 'Simulatore ARQ' })).toBeVisible();
  // un'altra scheda, senza il controllo degli errori della console: il codice non arriva
  const other = await page.context().newPage();
  await other.route('**/*.js', (r) => r.abort());
  await other.goto('/');
  await expect(other.locator('#boot')).toBeVisible();
  await expect(other.locator('.boot-data')).toBeVisible();
  await expect(other.locator('.app')).toBeHidden();
  await other.close();
});

test('esercizi: verifica con la virgola, soluzione, prova nel simulatore', async ({ page }) => {
  await page.goto('/#p=saw&a=5.5');
  await page.getByRole('button', { name: /Distanza, tempi e utilizzo/ }).click();
  const dialog = page.getByRole('dialog', { name: 'Distanza, tempi e utilizzo' });
  const answer = dialog.getByRole('textbox', { name: 'Risposta dell’esercizio 4' });
  await answer.fill('25');
  await answer.press('Enter');
  const item = dialog.locator('.xr').nth(3);
  await expect(item.locator('.xr-feedback')).toHaveText(/^Non ancora/);
  await answer.fill('33,3');
  await item.getByRole('button', { name: 'Verifica' }).click();
  await expect(item.locator('.xr-feedback')).toHaveText('Giusto.');
  await item.getByText('Soluzione').click();
  await expect(item).toContainText('4 / 12');
  await item.getByRole('button', { name: 'Prova nel simulatore' }).click();
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(/p=gbn/);
  await expect(page).toHaveURL(/n=4/);
  await expect(page.locator('#example-note')).toBeHidden();
  await expect(stat(page, 'U teorico')).toContainText('33');
});

test('glossario: scheda della guida, accessibile', async ({ page }) => {
  await page.goto('/#lang=en');
  await page.getByRole('button', { name: /ARQ techniques/ }).click();
  const dialog = page.getByRole('dialog', { name: 'ARQ techniques' });
  await dialog.getByRole('tab', { name: 'Glossary' }).click();
  await expect(dialog.getByRole('tabpanel')).toContainText('Send window (Ws)');
  expect((await new AxeBuilder({ page }).include('#protocol-help').analyze()).violations).toEqual(
    [],
  );
});

test('il "?" del protocollo apre la scheda della tecnica in uso', async ({ page }) => {
  await page.goto('/#p=gbn&k=3&n=4');
  await page.getByRole('button', { name: 'Le tecniche ARQ: spiegazione' }).click();
  const dialog = page.getByRole('dialog', { name: 'Le tecniche ARQ' });
  await expect(dialog).toBeVisible();
  const gbn = dialog.getByRole('tab', { name: 'Go-Back-N' });
  await expect(gbn).toHaveAttribute('aria-selected', 'true');
  await expect(dialog.getByRole('tabpanel')).toContainText('torna indietro di N');
  await expect(dialog.getByRole('tabpanel')).toContainText('Ws = 4, quindi U');
  expect((await new AxeBuilder({ page }).include('#protocol-help').analyze()).violations).toEqual(
    [],
  );
  // frecce: scheda successiva; Home: la prima
  await gbn.focus();
  await page.keyboard.press('ArrowRight');
  const sr = dialog.getByRole('tab', { name: 'Selective Repeat' });
  await expect(sr).toBeFocused();
  await expect(sr).toHaveAttribute('aria-selected', 'true');
  await expect(dialog.getByRole('tabpanel')).toContainText('nel buffer');
  await expect(dialog.getByRole('tabpanel')).not.toContainText('quindi U');
  await page.keyboard.press('Home');
  await expect(dialog.getByRole('tab', { name: 'Stop-and-Wait' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  // una figura per scheda, tre per TCP
  await expect(dialog.locator('svg[role="img"]')).toHaveCount(6);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});

test('i comandi hanno un suggerimento', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#step')).toHaveAttribute('data-tip', /un solo evento/);
  await page.locator('#lang').selectOption('en');
  await expect(page.locator('#step')).toHaveAttribute('data-tip', /single event/);
});

test('riquadro delle spiegazioni: mouse, Tab, "?" ed Esc', async ({ page }) => {
  await page.goto('/#p=sr&k=3&n=5&wr=2');
  const tip = page.locator('#tip');
  // mouse: compare dopo un attimo, con la spiegazione e la riga che dipende dal valore
  await page.locator('#param-window').hover();
  await expect(tip).toBeVisible();
  await expect(tip).toContainText('senza aspettare un ACK');
  await expect(tip).toContainText('Massimo sicuro: 6');
  await page.keyboard.press('Escape');
  await expect(tip).toBeHidden();
  // tastiera: il cursore con il fuoco mostra la sua spiegazione
  await page.mouse.move(0, 0);
  await page.locator('#param-seqBits').focus();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await expect(page.locator('#param-window')).toBeFocused();
  await expect(tip).toContainText('senza aspettare un ACK');
  await expect(page.locator('#param-window')).toHaveAccessibleDescription(/Massimo sicuro: 6/);
  // "?": resta aperto finché non si fa clic altrove
  const btn = page.getByRole('button', { name: 'Perdita ACK: spiegazione' });
  await btn.click();
  await expect(btn).toHaveAttribute('aria-expanded', 'true');
  await expect(tip).toContainText('il sender non lo sa');
  await page.locator('h1').click();
  await expect(tip).toBeHidden();
  // statistiche e comandi: niente etichette native
  await page.locator('#stats div', { hasText: 'Timeout' }).hover();
  await expect(tip).toContainText('timer è scaduto');
  expect(await page.locator('[title]').count()).toBe(0);
});

test('nessuna etichetta nativa <title> negli SVG: Finestre, diagramma e grafico cwnd', async ({
  page,
}) => {
  await page.goto('/#p=tcp&cc=r&q=4&v=16');
  await page.getByRole('button', { name: 'Avvia' }).click();
  await expect(page.locator('#time')).not.toHaveText(/t = 0,00/);
  for (const view of ['windows', 'diagram', 'cwnd']) {
    await page.locator(`#view-tab-${view}`).click();
    // qualche fotogramma, così ogni vista ha disegnato frame, ACK e (cwnd) le fasi
    await page.waitForTimeout(1_500);
    expect(await page.locator('svg title').count(), view).toBe(0);
    expect(await page.locator('[title]').count(), view).toBe(0);
  }
});

test('tornando a Finestre dopo il diagramma la vista è subito sulla finestra', async ({ page }) => {
  await page.goto('/#p=gbn&v=16');
  await page.getByRole('button', { name: 'Avvia' }).click();
  await page.locator('#view-tab-diagram').click();
  await page.waitForTimeout(6000);
  await page.locator('#view-tab-windows').click();
  await page.waitForTimeout(150);
  // la cornice del sender sta dentro la parte visibile (viewBox) già dopo pochi fotogrammi
  const inside = await page.evaluate(() => {
    const svg = document.querySelector('.stage-svg')!;
    const [x, , w] = svg.getAttribute('viewBox')!.split(' ').map(Number);
    const wx = Number(document.querySelector('.win-sender')!.getAttribute('x'));
    return wx >= x! && wx <= x! + w!;
  });
  expect(inside).toBe(true);
});

test('un duplicato al receiver viene segnalato sopra la casella', async ({ page }) => {
  // tutti gli ACK persi: il sender ritrasmette, il receiver scarta e ripete l'ACK
  await page.goto('/#p=sr&la=1&v=4&s=1');
  await page.getByRole('button', { name: 'Avvia' }).click();
  await expect(page.locator('.dup-note text').first()).toHaveText(/già ricevuto → ACK \d/, {
    timeout: 10_000,
  });
  await expect(page.locator('#log')).toContainText('scartato, ripete l’ACK');
});

test('vista Diagramma: la simulazione continua, finestre, scorrimento ed esportazione', async ({
  page,
}) => {
  await page.goto('/#p=gbn&k=3&n=4&v=4&s=1');
  await page.getByRole('button', { name: 'Avvia' }).click();
  await page.waitForTimeout(1500);
  const before = await page.locator('#time').textContent();

  await page.getByRole('tab', { name: 'Diagramma' }).click();
  await expect(page.getByRole('tab', { name: 'Diagramma' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(page.locator('#view-windows')).toBeHidden();
  const svg = page.getByRole('img', { name: /Diagramma spazio-tempo/ });
  await expect(svg).toBeVisible();
  // cambiare vista non fa ripartire: il tempo continua da dov'era
  await expect(page.locator('#time')).not.toHaveText(before ?? '');
  await expect(svg.locator('polygon').first()).toBeVisible();
  await expect(svg).toContainText('DATA 0');
  // finestra del sender scritta in numeri di sequenza
  await expect(svg).toContainText('[0 1 2 3]');
  // spiegazioni al passaggio del mouse, anche nell'intestazione
  // (riquadro delle spiegazioni, non più <title> nativi)
  await expect(svg.locator('title')).toHaveCount(0);
  await expect(
    page.locator('#diagram-head [data-tip*="Finestra del sender"]').first(),
  ).toBeAttached();
  await expect(page.locator('#diagram-head')).toContainText('Finestra');
  // il timer di un frame non scaduto compare solo passando sulla sua etichetta
  await expect(svg.locator('.dg-hover')).toHaveCount(0);
  // il disegno si rifà a ogni fotogramma: la posizione si legge in un colpo solo nella pagina
  const box = await svg.evaluate((el) => {
    const label = [...el.querySelectorAll('[data-frame] > text')].find(
      (x) => x.textContent === 'DATA 0',
    );
    const r = label!.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  });
  await page.mouse.move(box.x, box.y);
  await expect(svg.locator('.dg-hover')).toHaveCount(1);
  // il suggerimento del frame riporta anche l'esito al receiver
  await expect(page.locator('#tip')).toBeVisible();
  await expect(page.locator('#tip')).toContainText('DATA 0 (#0)');
  const tips = await svg.evaluate((el) =>
    [...el.querySelectorAll<SVGElement>('[data-tip]')].map((x) => x.dataset.tip ?? ''),
  );
  expect(tips.some((x) => /DATA 0 \(#0\) .*0 ✓/.test(x))).toBe(true);
  expect((await new AxeBuilder({ page }).include('#view-diagram').analyze()).violations).toEqual(
    [],
  );

  // i comandi del diagramma stanno sulla riga delle schede e solo in questa vista
  await expect(page.getByRole('button', { name: 'Esporta SVG' })).toBeVisible();

  // scorrendo all'indietro la vista smette di seguire: la freccia in basso torna alla fine,
  // quella in alto (lontano dall'inizio) torna a t = 0
  await page.waitForTimeout(2500);
  await page.getByRole('button', { name: 'Pausa' }).click();
  const toEnd = page.getByRole('button', { name: /Vai alla fine/ });
  const toStart = page.getByRole('button', { name: 'Torna all’inizio del diagramma' });
  await expect(toEnd).toBeHidden();
  await page.getByRole('button', { name: 'Ingrandisci la scala del tempo' }).click();
  await page.getByRole('button', { name: 'Ingrandisci la scala del tempo' }).click();
  await page.getByRole('button', { name: 'Ingrandisci la scala del tempo' }).click();
  await expect(toStart).toBeVisible();
  await toStart.click();
  await expect(page.locator('#diagram-scroll')).toHaveJSProperty('scrollTop', 0);
  await expect(toEnd).toBeVisible();
  await expect(toStart).toBeHidden();
  await toEnd.click();
  await expect(toEnd).toBeHidden();

  // esportazione: SVG autonomo con i colori della palette scritti nel file
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Esporta SVG' }).click(),
  ]);
  expect(download.suggestedFilename()).toBe('arq-gbn-diagramma.svg');
  const path = await download.path();
  const { readFile } = await import('node:fs/promises');
  const text = await readFile(path, 'utf-8');
  expect(text).toContain('<svg xmlns="http://www.w3.org/2000/svg"');
  expect(text).not.toContain('var(--');
  expect(text).toContain('#F4F1EA');
  expect(text).toContain('Go-Back-N · k = 3 · Ws = 4 · Wr = 1');

  await page.getByRole('tab', { name: 'Finestre' }).click();
  await expect(page.locator('#stage-host svg')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Esporta SVG' })).toBeHidden();
});

test('canale avanzato: sezione chiusa all’inizio, "attivo", statistiche e avvisi', async ({
  page,
}) => {
  await page.goto('/#p=sr&k=3&n=4');
  const section = page.locator('#advanced');
  await expect(section).not.toHaveAttribute('open');
  await expect(page.locator('#advanced-on')).toBeHidden();
  await expect(page.locator('#stats div', { hasText: 'Arrivati più volte' })).toHaveCount(0);
  await page.getByText('Canale avanzato').click();
  const reorder = page.getByLabel('Riordino', { exact: true });
  await reorder.fill('0.2');
  await expect(page.locator('#advanced-on')).toBeVisible();
  await expect(page.locator('#warning-wrap')).toBeVisible();
  await expect(page.locator('#warning-timeout')).toBeVisible();
  await expect(page.locator('#warning')).toContainText('sicura solo senza riordino');
  await expect(stat(page, 'Arrivati più volte')).toHaveText('0');
  await expect(stat(page, 'Ritrasmessi già arrivati')).toHaveText('0');
  // chiusa la sezione, il titolo continua a dire che il canale non è ideale
  await page.getByText('Canale avanzato').click();
  await expect(section).not.toHaveAttribute('open');
  await expect(page.locator('#advanced-on')).toBeVisible();
  await reorder.evaluate((i: HTMLInputElement) => {
    i.value = '0';
    i.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await expect(page.locator('#advanced-on')).toBeHidden();
  await expect(page.locator('#warning-wrap')).toBeHidden();
  await expect(page.locator('#warning')).toContainText('Finestra sicura');
});

test('diagramma: la copia del canale è a puntini e non ripete l’etichetta di invio', async ({
  page,
}) => {
  await page.goto('/#p=saw&v=8&s=3');
  await page.getByRole('tab', { name: 'Diagramma' }).click();
  await page.getByText('Canale avanzato').click();
  await page.getByLabel('Duplicazione', { exact: true }).fill('0.5');
  await page.getByRole('button', { name: 'Avvia' }).click();
  const svg = page.getByRole('img', { name: /Diagramma spazio-tempo/ });
  // le copie sono disegnate a puntini (nella pagina il tratteggio è nello stile)
  const dotted = () =>
    svg.evaluate(
      (el) =>
        [...el.querySelectorAll<SVGElement>('polygon, polyline')].filter((x) =>
          x.style.strokeDasharray.startsWith('1.5'),
        ).length,
    );
  await expect.poll(dotted, { timeout: 15_000 }).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'Pausa' }).click();
  // un'etichetta "DATA" per ogni frame dati trasmesso dal sender, copie escluse
  const labels = await svg.evaluate(
    (el) =>
      [...el.querySelectorAll('text')].filter((x) => /^DATA \d+$/.test(x.textContent ?? '')).length,
  );
  const sent = Number(await stat(page, 'Inviati').textContent());
  expect(labels).toBe(sent);
});

test('canale avanzato nel link: la sezione si apre da sola e i valori tornano nel link', async ({
  page,
}) => {
  await page.goto('/#p=gbn&k=4&n=4&j=0.2&r=0.1&d=0.3');
  await expect(page.locator('#advanced')).toHaveAttribute('open');
  await expect(page.getByLabel('Jitter', { exact: true })).toHaveValue('0.2');
  await expect(page.getByLabel('Duplicazione', { exact: true })).toHaveValue('0.3');
  await expect(page).toHaveURL(/[#&]j=0\.2(&|$)/);
  await expect(page).toHaveURL(/[#&]r=0\.1(&|$)/);
  await page.getByLabel('Duplicazione', { exact: true }).fill('0');
  await expect(page).not.toHaveURL(/[#&]d=/);
});

test('TCP: 32 bit fissi, RTO iniziale, variabili in byte e niente avviso sulla finestra', async ({
  page,
}) => {
  await page.goto('/#p=gbn&k=3&n=4&v=0.5');
  // Go-Back-N: Wr fisso a 1, con la spiegazione
  await expect(page.locator('#param-receiverWindow')).toBeDisabled();
  await expect(page.locator('output[for=param-receiverWindow]')).toHaveText('1');
  await expect(page.locator('label[for=param-receiverWindow]')).toContainText(
    'Finestra del receiver Wr',
  );
  // con dei frame Go-Back-N in volo: quelli TCP non devono riusarne il disegno
  await page.getByRole('button', { name: 'Avvia' }).click();
  await expect(page.locator('.flight.f-data').first()).toBeAttached();
  await page.getByLabel('Protocollo').selectOption('tcp');
  await page.waitForTimeout(1500);
  await expect(page.locator('.flight.f-data:not(.vertical)')).toHaveCount(0);
  await expect(page.locator('.flight.f-data.vertical').first()).toBeAttached();
  await expect(page.locator('#param-seqBits')).toBeDisabled();
  await expect(page.locator('output[for=param-seqBits]')).toHaveText('32');
  await expect(page.locator('label[for=param-timeout]')).toContainText('RTO iniziale');
  await expect(page.locator('label[for=param-window]')).toContainText('Finestra del receiver Wr');
  // in TCP Wr è il parametro della finestra: il cursore a parte sparisce
  await expect(page.locator('#param-receiverWindow')).toBeHidden();
  await expect(page.locator('#warning')).toBeHidden();
  await expect(page.locator('#sender-info')).toContainText('snd_una 0');
  await expect(page.locator('#receiver-info')).toContainText('rcv_nxt 0');
  await expect(page).toHaveURL(/p=tcp/);
  // i numeri delle caselle sono byte: la seconda casella vale 100
  await expect(
    page.locator('.slot.vertical .seq').filter({ hasText: /^100$/ }).first(),
  ).toBeAttached();
});

test('TCP: la distanza scende al massimo ammesso e il cursore si ferma lì', async ({ page }) => {
  await page.goto('/#p=gbn&k=3&n=4&a=12');
  await page.getByLabel('Protocollo').selectOption('tcp');
  const distance = page.locator('#param-distance');
  await expect(distance).toHaveAttribute('max', '6');
  await expect(distance).toHaveValue('6');
  await expect(page).toHaveURL(/a=6&/);
});

test('TCP: la spiegazione si apre sulla scheda TCP e "Prova tu" apre la fast retransmit', async ({
  page,
}) => {
  await page.goto('/#p=tcp');
  await page.getByRole('button', { name: 'Le tecniche ARQ: spiegazione' }).click();
  await expect(page.getByRole('tab', { name: 'TCP affidabile' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  // "Prova tu" nell'ordine del percorso: tappe 1–5 in questa scheda
  await expect(page.locator('#ph-panel-tcp .try-open')).toHaveCount(5);
  await expect(page.locator('#ph-panel-tcp .try-open').first()).toHaveAccessibleName(/TCP 1 · /);
  await page
    .getByRole('button', { name: /Guarda l’esempio: TCP 4 · Tre ACK duplicati: fast retransmit/ })
    .click();
  await expect(page.locator('#example-note')).toContainText(
    'TCP 4 · Tre ACK duplicati: fast retransmit',
  );
  await expect(page.locator('#example-done')).toBeVisible({ timeout: 30_000 });
  await expect(stat(page, 'Timeout')).toHaveText('0');
  await expect(stat(page, 'Ritrasmessi')).toContainText('1');
});

test('TCP F5b: "Prova tu" apre Tahoe contro Reno nella vista cwnd, cambiare il menu ripete la perdita', async ({
  page,
}) => {
  test.setTimeout(90_000);
  // 32 s simulati: alla velocità massima bastano un paio di secondi
  // con il controllo di congestione attivo la spiegazione si apre sulla seconda scheda TCP
  await page.goto('/#p=tcp&cc=r&v=16');
  await page.getByRole('button', { name: 'Le tecniche ARQ: spiegazione' }).click();
  await expect(page.getByRole('tab', { name: 'TCP: flusso e congestione' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(page.getByRole('heading', { name: 'Controllo di congestione' })).toBeVisible();
  await expect(page.getByRole('img', { name: /slow start/ })).toBeVisible();
  await page.getByRole('button', { name: /Guarda l’esempio: TCP 9 · Tahoe contro Reno/ }).click();
  await expect(page.locator('#example-note')).toContainText('Tahoe contro Reno');
  await expect(page.locator('#view-tab-cwnd')).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#cwnd-host svg')).toBeVisible();
  await expect(page.locator('#example-done')).toBeVisible({ timeout: 40_000 });
  await expect(stat(page, 'Fast retransmit')).toHaveText('1');
  const reno = Number(await stat(page, 'Consegnati').innerText());
  // Tahoe: stessa perdita (l'azione resta nello scenario), meno segmenti consegnati alla pausa
  await page.getByLabel('Controllo di congestione', { exact: true }).selectOption('tahoe');
  await expect(page).toHaveURL(/cc=t/);
  await expect(page).toHaveURL(/x=xd12/);
  await page.getByRole('button', { name: 'Avvia' }).click();
  await expect(page.locator('#example-done')).toBeVisible({ timeout: 40_000 });
  expect(Number(await stat(page, 'Consegnati').innerText())).toBeLessThan(reno);
});

test('TCP 1: l’ACK cumulativo copre l’ACK perso; con Selective Repeat lo stesso guasto dà un timeout', async ({
  page,
}) => {
  test.setTimeout(60_000);
  await page.goto('/#v=16');
  await page.getByRole('combobox', { name: 'Esempi' }).selectOption('tcp-ack-cumulativo');
  await expect(page.locator('#example-note')).toContainText('TCP 1 · ');
  await expect(page.locator('#example-done')).toBeVisible({ timeout: 20_000 });
  await expect(stat(page, 'Timeout')).toHaveText('0');
  await page.locator('#protocol').selectOption('sr');
  await expect(page).toHaveURL(/p=sr/);
  await expect(page).toHaveURL(/x=xa1/);
  await expect(page.locator('#param-window')).toHaveValue('4');
  await page.getByRole('button', { name: 'Avvia' }).click();
  await expect(page.locator('#example-done')).toBeVisible({ timeout: 20_000 });
  await expect(stat(page, 'Timeout')).toHaveText('1');
  await expect(stat(page, 'Ritrasmessi')).toContainText('1');
});

test('Selective Repeat: con Wr = 1 quattro timeout, portando Wr a Ws uno solo', async ({
  page,
}) => {
  test.setTimeout(60_000);
  await page.goto('/#v=16');
  await page.getByRole('combobox', { name: 'Esempi' }).selectOption('sr-finestra-receiver');
  await expect(page.locator('#example-done')).toBeVisible({ timeout: 20_000 });
  await expect(stat(page, 'Timeout')).toHaveText('4');
  await page.locator('#param-receiverWindow').fill('4');
  await expect(page).not.toHaveURL(/wr=/);
  await expect(page).toHaveURL(/x=xd2/);
  await page.getByRole('button', { name: 'Avvia' }).click();
  await expect(page.locator('#example-done')).toBeVisible({ timeout: 20_000 });
  await expect(stat(page, 'Timeout')).toHaveText('1');
  await expect(stat(page, 'Ritrasmessi')).toContainText('1');
});

test('modalità lezione: TCP 10 si ferma sulle domande, poi il riepilogo; con NewReno la sua', async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.goto('/#v=16');
  await page.getByRole('combobox', { name: 'Esempi' }).selectOption('tcp-newreno');
  const toggle = page.getByRole('checkbox', { name: 'Con le domande' });
  await expect(toggle).not.toBeChecked();
  await toggle.check();
  await expect(page).toHaveURL(/dom=1/);
  // il testo dell'esempio racconterebbe le risposte: aspetta la fine
  await expect(page.locator('#example-body')).toContainText('Con le domande:');
  const lesson = page.locator('#lesson');
  await expect(lesson).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('#lesson-number')).toHaveText('Domanda 1 di 2');
  await expect(page.locator('#lesson-q')).toBeFocused();
  const t = await page.locator('#time').textContent();
  // senza risposta il tempo resta fermo, anche con Avvia o il passo singolo
  await page.getByRole('button', { name: 'Avvia' }).click();
  await page.locator('#step').click();
  await page.waitForTimeout(300);
  await expect(page.locator('#time')).toHaveText(t!);
  expect((await new AxeBuilder({ page }).include('#example-note').analyze()).violations).toEqual(
    [],
  );
  // risposta sbagliata: segnata ✗, la giusta ✓, la spiegazione
  await lesson.getByRole('button', { name: /Ritrasmette subito il 1600/ }).click();
  await expect(page.locator('#lesson-feedback')).toContainText('Non proprio');
  await expect(lesson.locator('.is-right')).toContainText('Esce dalla fast recovery');
  await expect(page.getByRole('button', { name: 'Continua' })).toBeFocused();
  await page.getByRole('button', { name: 'Continua' }).click();
  await expect(lesson).toBeHidden();
  await expect(page.locator('#lesson-number')).toHaveText('Domanda 2 di 2', { timeout: 30_000 });
  await lesson.getByRole('button', { name: /Solo quando scade il timer/ }).click();
  await expect(page.locator('#lesson-feedback')).toContainText('Giusto.');
  await page.getByRole('button', { name: 'Continua' }).click();
  await expect(page.locator('#example-done')).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('#lesson-summary')).toHaveText('Domande: 1 risposta giusta su 2.');
  await expect(page.locator('#example-body')).toContainText('Novità: NewReno');
  // NewReno: la corsa cambia e vale la sua domanda
  await page.getByLabel('Controllo di congestione', { exact: true }).selectOption('newreno');
  await expect(page).toHaveURL(/cc=n/);
  await expect(page.locator('#lesson-summary')).toBeHidden();
  await page.getByRole('button', { name: 'Avvia' }).click();
  await expect(page.locator('#lesson-number')).toHaveText('Domanda 1 di 1', { timeout: 30_000 });
  await expect(page.locator('#lesson-q')).toContainText('con NewReno');
  // spento l'interruttore la domanda sparisce e torna il testo completo
  await toggle.uncheck();
  await expect(lesson).toBeHidden();
  await expect(page).not.toHaveURL(/dom=1/);
  await expect(page.locator('#example-body')).toContainText('Novità: NewReno');
});

test('modalità lezione: senza pausa finale il testo torna dopo l’ultima risposta; domanda di SR dopo il cambio di protocollo', async ({
  page,
}) => {
  test.setTimeout(60_000);
  await page.goto('/#v=16');
  const examples = page.getByRole('combobox', { name: 'Esempi' });
  await examples.selectOption('saw-distanza');
  await page.getByRole('checkbox', { name: 'Con le domande' }).check();
  const lesson = page.locator('#lesson');
  await expect(lesson).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('#lesson-number')).toHaveText('Domanda 1 di 1');
  await lesson.getByRole('button', { name: /dopo 3 tempi di frame/ }).click();
  await expect(page.locator('#lesson-feedback')).toContainText('Giusto.');
  await page.getByRole('button', { name: 'Continua' }).click();
  // nessuna pausa finale: la spiegazione e il riepilogo compaiono subito, il tempo scorre
  await expect(page.locator('#example-body')).toContainText('Porta la Distanza');
  await expect(page.locator('#lesson-summary')).toHaveText('Domande: 1 risposta giusta su 1.');
  await expect(page.locator('#example-done')).toBeHidden();
  // confronto Go-Back-N / Selective Repeat: la domanda della corsa con SR
  await examples.selectOption('sr-confronto');
  await expect(page.locator('#lesson-q')).toContainText('Go-Back-N:', { timeout: 30_000 });
  await lesson.getByRole('button', { name: /I frame 0, 1, 2 e 3/ }).click();
  await page.getByRole('button', { name: 'Continua' }).click();
  await page.locator('#protocol').selectOption('sr');
  await page.getByRole('button', { name: 'Avvia' }).click();
  await expect(page.locator('#lesson-q')).toContainText('Selective Repeat, con le stesse perdite', {
    timeout: 30_000,
  });
});

test('percorso guidato: precedente e successivo, posizione, ai capi il pulsante è spento', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('combobox', { name: 'Esempi' }).selectOption('saw-distanza');
  const position = page.locator('#path-position');
  await expect(position).toHaveText(`Esempio 1 di ${EXAMPLES.length}`);
  await expect(page.locator('#path-prev')).toBeDisabled();
  const next = page.getByRole('button', { name: /^Esempio successivo: Stop-and-Wait/ });
  await next.click();
  await expect(page).toHaveURL(/es=saw-frame-perso/);
  await expect(position).toHaveText(`Esempio 2 di ${EXAMPLES.length}`);
  await expect(page.locator('#path-next')).toBeFocused();
  await page.getByRole('button', { name: /^Esempio precedente:/ }).click();
  await expect(page).toHaveURL(/es=saw-distanza/);
  // all'inizio il pulsante si spegne e il fuoco passa a "Successivo"
  await expect(page.locator('#path-next')).toBeFocused();
  // dopo Selective Repeat il canale avanzato, poi TCP 1
  await page.getByRole('combobox', { name: 'Esempi' }).selectOption('sr-giro');
  await page.locator('#path-next').click();
  await expect(page).toHaveURL(/es=tcp-ack-cumulativo/);
  // in inglese
  await page.locator('#lang').selectOption('en');
  await expect(position).toHaveText(`Example 15 of ${EXAMPLES.length}`);
  await expect(page.locator('#path-next')).toHaveAccessibleName(/^Next example: TCP 2/);
});

test('SACK: il link spunta la casella, la pastiglia mostra i blocchi, togliere la spunta toglie la chiave', async ({
  page,
}) => {
  test.setTimeout(60_000);
  const ex = EXAMPLES.find((e) => e.id === 'tcp-sack')!;
  // la prima domanda (19,3 s) ferma il tempo con gli ACK duplicati e i loro blocchi in volo
  await page.goto(`/#${ex.hash}&es=${ex.id}&dom=1&v=16`);
  await page.reload();
  const sack = page.getByRole('checkbox', { name: 'SACK (riscontri selettivi)' });
  await expect(sack).toBeChecked();
  await page.getByRole('button', { name: 'Avvia' }).click();
  await expect(page.locator('#lesson-number')).toHaveText('Domanda 1 di 2', { timeout: 20_000 });
  await expect(page.locator('tspan.sack').first()).toHaveText(/^S\d+–\d+( \+\d)?$/);
  await expect(page.locator('#log')).toContainText('SACK 1700–2100, 1400–1600');
  await sack.uncheck();
  await expect(page).not.toHaveURL(/sack=/);
  await expect(page).toHaveURL(/cc=n/);
  // la guida, scheda "TCP: flusso e congestione": il paragrafo su SACK e il suo "Prova tu"
  await page.getByRole('button', { name: 'Le tecniche ARQ: spiegazione' }).click();
  await expect(page.getByText(/Con SACK \(riscontri selettivi, RFC 2018\)/)).toBeVisible();
  await expect(
    page.getByRole('button', { name: /Guarda l’esempio: TCP 11 · Due perdite con SACK/ }),
  ).toBeVisible();
});

test('connessione: la casella mette conn=1, SYN e FIN nelle caselle e nelle pastiglie, stati nei riquadri', async ({
  page,
}) => {
  await page.goto('/#p=tcp&n=4&ld=0&la=0&s=1');
  const conn = page.getByRole('checkbox', { name: 'Connessione (apertura e chiusura)' });
  await expect(conn).not.toBeChecked();
  await conn.check();
  await expect(page).toHaveURL(/conn=1&seg=12/);
  // il SYN parte subito: il client è in SYN_SENT, il server ancora in LISTEN
  await expect(page.locator('#sender-info')).toContainText('stato SYN_SENT');
  await expect(page.locator('#sender-info')).toContainText('snd_nxt 1');
  await expect(page.locator('#receiver-info')).toContainText('stato LISTEN');
  await expect(page.locator('#receiver-info')).toContainText('rcv_nxt —');
  // caselle: SYN prima dei dati (che partono da 1), FIN dopo l'ultimo segmento
  await expect(page.locator('.slot .seq', { hasText: /^SYN$/ })).toHaveCount(2);
  await expect(page.locator('.slot .seq', { hasText: /^FIN$/ })).toHaveCount(2);
  await expect(page.locator('.slot .seq', { hasText: /^101$/ })).toHaveCount(2);
  // pastiglia con la scritta e il numero; il suggerimento con l'ISN vero
  const ctl = page.locator('.flight.f-ctl');
  await expect(ctl.locator('.seq')).toHaveText('SYN 0');
  await expect(ctl).toHaveAttribute('aria-label', /^SYN 0 \(ISN vero \d+\)$/);
  // un passo: il SYN arriva e parte il SYN-ACK
  await page.locator('#step').click();
  await expect(page.locator('#receiver-info')).toContainText('stato SYN_RCVD');
  await expect(page.locator('#receiver-info')).toContainText('rcv_nxt 1');
  await expect(ctl.locator('.seq')).toHaveText('SYN 0 ACK 1');
  // contatori: il suggerimento di Inviati spiega la regola della connessione
  await expect(page.locator('#stats div', { hasText: 'Inviati' })).toHaveAttribute(
    'data-tip',
    /dati, SYN e FIN/,
  );
  await conn.uncheck();
  await expect(page).not.toHaveURL(/conn=|seg=/);
  await expect(page.locator('.slot .seq', { hasText: /^SYN$/ })).toHaveCount(0);
});

test('TCP 13: il registro chiama per nome SYN e FIN e il diagramma mostra stati e TIME_WAIT', async ({
  page,
}) => {
  const ex = EXAMPLES.find((e) => e.id === 'tcp-time-wait')!;
  await page.goto(`/#${ex.hash}&es=${ex.id}&v=16`);
  await page.reload();
  await page.getByRole('button', { name: 'Avvia' }).click();
  // Firefox, con le altre prove in parallelo, ha superato 30 s (da solo ne servono 8)
  await expect(page.locator('#time')).toHaveText('t = 31,50 s', { timeout: 60_000 });
  await page.getByRole('tab', { name: 'Registro eventi' }).click();
  for (const line of [
    'SYN 0 eliminato dall’utente',
    'TIMEOUT sul SYN',
    'ACK 2 eliminato dall’utente',
    'timeout: ritrasmette FIN, ACK 402',
    'fine del TIME_WAIT: connessione chiusa (CLOSED)',
  ])
    await expect(page.locator('#log')).toContainText(line);
  await expect(page.locator('#log')).not.toContainText('#-1');
  // il diagramma segue l'istante corrente: in fondo il TIME_WAIT, all'inizio l'apertura
  const dg = page.locator('#view-diagram');
  await expect(dg).toContainText('TIME_WAIT');
  await expect(dg).toContainText('CLOSED');
  await page.locator('#dg-to-start').click();
  await expect(dg).toContainText('SYN_SENT');
  await expect(dg).toContainText('SYN 0 ACK 1');
});

test('ACK ritardato: la casella mette dack=1, il receiver aspetta col timer piccolo; guida e legenda', async ({
  page,
}) => {
  await page.goto('/#p=tcp&n=4&ld=0&la=0&s=1');
  const dack = page.getByRole('checkbox', { name: 'ACK ritardato' });
  await expect(dack).not.toBeChecked();
  await dack.check();
  await expect(page).toHaveURL(/dack=1/);
  // passo dopo passo, finché arriva il primo segmento: il receiver non risponde e avvia
  // l'attesa (timer piccolo)
  const wait = page.locator('.timer-dack');
  // dopo ogni passo si aspetta un fotogramma: sotto carico il disegno arriva in ritardo e il
  // ciclo andrebbe oltre l'attesa, che dura poco
  const frame = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => r(0))));
  for (let i = 0; i < 12 && (await wait.count()) === 0; i++) {
    await page.locator('#step').click();
    await frame();
  }
  await expect(wait).toHaveCount(1);
  await page.getByRole('tab', { name: 'Registro eventi' }).click();
  await expect(page.locator('#log')).toContainText('ACK ritardato, aspetta il prossimo');
  // legenda: il timer dell'ACK ritardato; la guida si apre sulla scheda della connessione
  await page.getByRole('button', { name: 'Apri la legenda' }).click();
  const legend = page.getByRole('dialog', { name: 'Legenda' });
  await expect(legend).toContainText('Attesa dell’ACK ritardato');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Le tecniche ARQ: spiegazione' }).click();
  const help = page.getByRole('dialog', { name: 'Le tecniche ARQ' });
  await expect(help.getByRole('tab', { name: 'TCP: connessione' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(help.getByRole('tabpanel')).toContainText('TIME_WAIT');
  expect((await new AxeBuilder({ page }).include('#protocol-help').analyze()).violations).toEqual(
    [],
  );
  // "Prova tu": TCP 14 apre l'esempio, con la casella spuntata
  await help.getByRole('button', { name: /Guarda l’esempio: TCP 14 · ACK ritardato/ }).click();
  await expect(page.locator('#example-note')).toContainText('TCP 14 · ACK ritardato');
  await expect(dack).toBeChecked();
  await dack.uncheck();
  await expect(page).not.toHaveURL(/dack=/);
});

test('connessione: la legenda ha caselle SYN e FIN, pastiglie e timer della connessione', async ({
  page,
}) => {
  await page.goto('/#p=tcp&n=4&conn=1&seg=4');
  await page.getByRole('button', { name: 'Apri la legenda' }).click();
  const legend = page.getByRole('dialog', { name: 'Legenda' });
  for (const text of ['SYN e FIN: caselle', 'SYN-ACK e FIN del server', 'TIME_WAIT del client'])
    await expect(legend).toContainText(text);
  await expect(legend).not.toContainText('ACK ritardato');
  expect((await new AxeBuilder({ page }).include('#legend').analyze()).violations).toEqual([]);
});

test('modalità lezione: il link con dom=1 apre ogni esempio con le domande e si ferma sulla prima', async ({
  page,
}) => {
  test.setTimeout(180_000);
  for (const ex of EXAMPLES.filter((e) => e.questions?.length)) {
    const n = ex.questions!.filter((q) => !q.when).length;
    await page.goto(`/#${ex.hash}&es=${ex.id}&dom=1&v=16`);
    await page.reload();
    await expect(page.getByRole('checkbox', { name: 'Con le domande' }), ex.id).toBeChecked();
    await expect(page.locator('#example-body'), ex.id).toContainText('Con le domande:');
    await page.getByRole('button', { name: 'Avvia' }).click();
    await expect(page.locator('#lesson-number'), ex.id).toHaveText(`Domanda 1 di ${n}`, {
      timeout: 20_000,
    });
  }
  // TCP 9 con Tahoe: la corsa cambia e vale la sua domanda
  await page.getByRole('combobox', { name: 'Esempi' }).selectOption('tcp-tahoe-reno');
  await page.getByLabel('Controllo di congestione', { exact: true }).selectOption('tahoe');
  await page.getByRole('button', { name: 'Avvia' }).click();
  await expect(page.locator('#lesson-number')).toHaveText('Domanda 1 di 1', { timeout: 20_000 });
  await expect(page.locator('#lesson-q')).toContainText('con Tahoe');
});

test('modalità lezione: una modifica dal vivo sospende le domande che restano', async ({
  page,
}) => {
  test.setTimeout(60_000);
  const ex = EXAMPLES.find((e) => e.id === 'tcp-fast-retransmit')!;
  await page.goto(`/#${ex.hash}&es=${ex.id}&dom=1&v=16`);
  await page.reload();
  await page.getByRole('button', { name: 'Avvia' }).click();
  await expect(page.locator('#lesson-number')).toHaveText('Domanda 1 di 2', { timeout: 20_000 });
  await page
    .locator('#lesson')
    .getByRole('button', { name: /Ritrasmette subito il 200/ })
    .click();
  await page.locator('#param-lossAck').fill('0.1');
  await page.getByRole('button', { name: 'Continua' }).click();
  await expect(page.locator('#example-done')).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('#lesson-summary')).toHaveText('Domande: 1 risposta giusta su 1.');
});
