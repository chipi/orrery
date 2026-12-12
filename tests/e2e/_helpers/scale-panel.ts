import { expect, type Page } from '@playwright/test';

/** Below 600 px the /explore scale panel is a chip until tapped (operator 2026-12-10): open it, so
 *  a check can measure the panel. Above 600 px the chip is hidden and the panel always shows.
 *  The click is dispatched: on a phone a body's sheet (?goto=antares) can lie over the chip, and
 *  these checks measure the panel, not the tap. */
export async function openScalePanel(page: Page): Promise<void> {
  const toggle = page.getByTestId('scale-toggle');
  await expect(toggle).toBeAttached({ timeout: 45_000 });
  if (!(await toggle.isVisible()) || (await toggle.getAttribute('aria-expanded')) === 'true')
    return;
  await toggle.dispatchEvent('click');
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
}
