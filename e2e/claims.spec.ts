import { expect, test } from '@playwright/test';

test('review evidence is presented as sourced facts, not invented percentage meters', async ({ page }) => {
  await page.goto('.');
  await page.locator('#expand-all').click();

  const transparency = page.locator('#exhibit-11');
  await expect(transparency.locator('.scrutiny-fact')).toHaveCount(6);
  await expect(transparency.locator('.scrutiny-meter, .meter-track, .meter-fill')).toHaveCount(0);
  await expect(transparency).toContainText('NIST PQC: 2016–2024');
  await expect(transparency).toContainText('published in 2024');
});

test('the batch verdict describes where the measured rate actually sits', async ({ page }) => {
  await page.goto('.');
  await page.locator('#expand-all').click();

  const slider = page.locator('#bw32-noise-slider');
  const output = page.locator('#bw32-batch-output');
  const min = Number(await slider.getAttribute('min'));
  const max = Number(await slider.getAttribute('max'));

  // Sweep the noise range and check every rendered verdict against its own
  // printed success rate — a "near the boundary" claim under a lopsided rate
  // is the defect this pins.
  for (const value of [min, Math.round((min + max) / 2), max]) {
    await slider.fill(String(value));
    await page.locator('#bw32-batch-btn').click();
    const text = (await output.textContent()) ?? '';
    const m = text.match(/(\d+)\/(\d+)/);
    expect(m, `no success rate rendered at noise ${value}`).not.toBeNull();
    const ratio = Number(m![1]) / Number(m![2]);

    if (/Near the boundary/.test(text)) {
      expect(ratio, `claimed "near the boundary" at ${m![0]}`).toBeGreaterThanOrEqual(0.2);
      expect(ratio, `claimed "near the boundary" at ${m![0]}`).toBeLessThan(0.8);
    }
    if (/All decoded correctly/.test(text)) expect(ratio).toBe(1);
    if (/All failed/.test(text)) expect(ratio).toBe(0);
    if (/Mostly failed/.test(text)) expect(ratio).toBeLessThan(0.2);
  }
});

test('key generation identifies the live KEM as full matrix LWE', async ({ page }) => {
  await page.goto('.');
  await page.locator('#expand-all').click();
  await page.locator('#keygen-run').click();

  const output = page.locator('#keygen-output');
  await expect(output).toContainText('600×32', { timeout: 30_000 });
  await expect(output).toContainText('matrix LWE—not a single-vector construction');
  await expect(output).not.toContainText('single-vector simplification');
});

test('the BW₃₂ explainer gives the paper its own code rate and labels the demo coder', async ({
  page,
}) => {
  await page.goto('.');
  await page.locator('#expand-all').click();

  // ePrint 2024/1306, Table 3: µ = 64 message bits per BW₃₂ point, 96 at
  // Scloud+-192. The 5 bits this exhibit draws are the demo's own coder, so the
  // page must not hand the demo's rate to Scloud+.
  const bw32 = page.locator('#exhibit-5');
  await expect(bw32).toContainText('64 message bits');
  await expect(bw32).toContainText('96 bits at Scloud+-192');
  await expect(bw32).toContainText("this demo's own");
  await expect(bw32).not.toContainText('It encodes 5 bits per 32 dimensions');

  // Key generation: the SHAKE-128 expansion of a 32-byte seed is this demo's,
  // not the paper's AES-128-CTR expansion of a 128-bit seed_A.
  const keygen = page.locator('#exhibit-6');
  await expect(keygen).toContainText('AES-128 in CTR');
  await expect(keygen).toContainText('demo');
});

test('changing KEM parameters clears results from the previous set', async ({ page }) => {
  await page.goto('.');
  for (const id of ['keygen', 'encaps']) {
    const output = page.locator(`#${id}-output`);
    await page.locator(`#${id}-run`).click();
    await expect(output).toContainText('Scloud+-128', { timeout: 90_000 });
    await page.locator(`#${id}-param-select`).selectOption('192');
    await expect(output).toBeEmpty();
    await page.locator(`#${id}-run`).click();
    await expect(output).toContainText('Scloud+-192', { timeout: 90_000 });
  }
});

test('teaching presets, published sizes and mathematical models stay separate', async ({ page }) => {
  await page.goto('.');
  await expect(page.locator('.cl-hero-desc')).toContainText('Scloud+-inspired teaching KEM');
  await expect(page.locator('#exhibit-2')).toContainText('illustrates the check on teaching inputs');
  await expect(page.locator('#exhibit-4')).toContainText('ties the primal model at 128');
  await expect(page.locator('#exhibit-4')).toContainText('lowest quantum estimate for all three');
  await expect(page.locator('#exhibit-8')).toContainText('All three regenerate the public matrix');
  await expect(page.locator('#exhibit-8')).toContainText('seed and entry indices');
  await expect(page.locator('#exhibit-11')).toContainText('first posted December 2025');
});

test('ordinary KEM actions keep keyboard focus and announce only the current result', async ({ page }) => {
  await page.goto('.');
  for (const [id, completion] of [
    ['keygen', 'Teaching keys generated.'],
    ['encaps', 'Round trip complete. Shared secrets match.'],
  ]) {
    const run = page.locator(`#${id}-run`);
    const select = page.locator(`#${id}-param-select`);
    const status = page.getByRole('status').and(page.locator(`#${id}-status`));
    const output = page.locator(`#${id}-output`);

    await run.focus();
    await run.press('Enter');
    await expect(run).toHaveAttribute('aria-disabled', 'true');
    await expect(run).toBeFocused();
    await select.selectOption('192');
    await expect(output).toBeEmpty();
    await expect(run).toBeEnabled({ timeout: 30_000 });
    await expect(output).toBeEmpty();
    await expect(status).toHaveText('Parameters changed. Start a new run.');

    await run.focus();
    await run.press('Enter');
    await expect(status).toHaveText(completion, { timeout: 30_000 });
    await expect(run).toBeFocused();
    // 32 seed bytes plus a 896×32 matrix encoded with 12 bits per entry.
    await expect(output).toContainText('43040 bytes');
    await expect(output).toContainText(/11,?136/);
  }
});
