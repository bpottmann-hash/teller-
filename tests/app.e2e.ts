import { expect, test, type Page } from '@playwright/test';

const today = () => {
  const d = new Date();
  const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return z.toISOString().slice(0, 10);
};

const profile = {
  name: 'Ben', sex: 'm', age: 26, heightCm: 190, weightKg: 95, goalWeightKg: 88, job: 'student', everyday: 'mittel', sport: '1-3',
  goal: 'abnehmen', pace: 'normal', createdAt: '2026-12-01',
};
const skyr = { key: 'ing:skyr', name: 'Skyr natur', unit: 'g', per100: { kcal: 63, protein: 11, carbs: 4, fat: 0.2 }, source: 'zutat' };

function state(extra: Record<string, unknown> = {}) {
  return {
    version: 1, profile, entries: [], weights: [{ date: '2026-12-01', kg: 95, t: 1 }], extras: {}, favorites: [], customFoods: [], recipePhotos: {},
    foodFavorites: [], settings: { activityBonus: true, adaptive: true, theme: 'system' }, deleted: [], profileUpdatedAt: 1, updatedAt: 1, ...extra,
  };
}

/** App mit vorbereitetem Stand öffnen (nur beim ersten Laden – ein Reload behält Änderungen). */
async function open(page: Page, s: object | null = state()) {
  // Keine echten Server-Anfragen im Test
  await page.route(/openfoodfacts|supabase/, (r) => r.abort());
  if (s) await page.addInitScript((json) => { if (!localStorage.getItem('teller:v1')) localStorage.setItem('teller:v1', json); }, JSON.stringify(s));
  await page.goto('/');
}

test('Analyse: vom Start bis zum Tagesziel', async ({ page }) => {
  await open(page, null);
  await page.getByLabel('Wie heißt du?').fill('Testperson');
  await page.getByRole('button', { name: 'Analyse starten' }).click();
  await page.getByRole('button', { name: /Muskeln aufbauen/ }).click();
  for (let i = 0; i < 7; i++) await page.getByRole('button', { name: 'Weiter' }).click();
  await expect(page.getByRole('heading', { name: 'Dein Plan, Testperson' })).toBeVisible();
  await expect(page.getByText('So haben wir gerechnet')).toBeVisible();
  await page.getByRole('button', { name: "Los geht's" }).click();
  await expect(page.getByText('kcal übrig')).toBeVisible();
});

test('Lebensmittel suchen, eintragen, löschen und zurückholen', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Frühstück hinzufügen' }).click();
  const sheet = page.getByRole('dialog');
  await sheet.getByLabel('Lebensmittel suchen').fill('haferflocken');
  await sheet.locator('.food-row', { hasText: 'Haferflocken' }).first().click();
  await sheet.getByLabel('Menge in g').fill('50');
  await sheet.getByRole('button', { name: 'Hinzufügen' }).click();
  await expect(sheet).toBeHidden();
  const entry = page.getByRole('button', { name: /Haferflocken, 50 g/ });
  await expect(entry).toBeVisible();

  await page.getByRole('button', { name: 'Haferflocken löschen' }).click();
  await expect(entry).toBeHidden();
  await page.getByRole('button', { name: 'Rückgängig' }).click();
  await expect(entry).toBeVisible();
});

test('Suche: Favorit steht vor den Rezepten', async ({ page }) => {
  await open(page, state({ foodFavorites: [skyr] }));
  await page.getByRole('button', { name: 'Snacks hinzufügen', exact: true }).click();
  const sheet = page.getByRole('dialog');
  await sheet.getByLabel('Lebensmittel suchen').fill('skyr');
  await expect(sheet.locator('.food-row').first()).toContainText('Skyr natur');
  await expect(sheet.locator('.list-label').first()).toHaveText('Lebensmittel');
});

test('Ein-Tipp-Eintrag: Favorit direkt unter der Mahlzeit', async ({ page }) => {
  await open(page, state({ foodFavorites: [skyr] }));
  await page.getByRole('button', { name: 'Skyr natur, 100 g, zu Frühstück hinzufügen' }).click();
  await expect(page.getByRole('button', { name: /Skyr natur, 100 g, 63 kcal/ })).toBeVisible();
});

test('Wasser: Glas dazu und wieder weg', async ({ page }) => {
  await open(page);
  const more = page.getByRole('button', { name: 'Ein Glas Wasser (250 ml) dazu' });
  await more.click();
  await more.click();
  await expect(page.locator('.mini .n').first()).toContainText('0,5');
  await page.getByRole('button', { name: 'Ein Glas weniger' }).click();
  await expect(page.locator('.mini .n').first()).toContainText('0,25');
});

test('Rezept öffnen und ins Tagebuch eintragen', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Rezepte' }).click();
  const first = page.locator('.recipe-card').first();
  const title = (await first.locator('.t').textContent())!;
  await first.click();
  await expect(page.getByRole('heading', { name: title })).toBeVisible();
  await page.getByLabel('Mahlzeit').selectOption('abend');
  await page.getByRole('button', { name: /^Eintragen/ }).click();
  await expect(page.getByText('Zu Abendessen hinzugefügt')).toBeVisible();
  await page.getByRole('button', { name: 'Heute' }).click();
  await expect(page.getByRole('button', { name: new RegExp(title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) }).first()).toBeVisible();
});

test('Dunkelmodus bleibt nach dem Neuladen', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Profil' }).click();
  await page.getByRole('group', { name: 'Darstellung' }).getByRole('button', { name: 'Dunkel' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('Scanner-Ansicht lädt (ohne Kamera mit Eingabefeld)', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Mittagessen hinzufügen' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Scannen' }).click();
  await expect(page.getByLabel('Barcode eintippen')).toBeVisible();
});

test('Kein seitliches Scrollen auf kleinen iPhones', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await open(page, state({ extras: { [today()]: { waterMl: 1500, steps: 12000 } } }));
  for (const tab of ['Heute', 'Rezepte', 'Fortschritt', 'Profil']) {
    await page.getByRole('button', { name: tab, exact: true }).click();
    await page.waitForTimeout(300);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, `Überbreite auf „${tab}“`).toBeLessThanOrEqual(0);
  }
});
