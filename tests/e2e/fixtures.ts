import { test as base } from '@playwright/test';
export * from '@playwright/test';

/**
 * Lumen 0.7 opens on the sign-in screen. The older workflow tests run in guest mode and share one
 * guest space per browser context (same behaviour they had with the single local library).
 */
export const GUEST_DB = 'lumen-guest-00000000-0000-4000-8000-000000000000';
export const test = base.extend({
  context: async ({ context }, use) => {
    await context.addInitScript(db => {
      if (location.search.includes('output=')) return;
      if (!sessionStorage.getItem('lumen-mode')) sessionStorage.setItem('lumen-mode', 'guest');
      if (!sessionStorage.getItem('lumen-guest-db')) sessionStorage.setItem('lumen-guest-db', db);
    }, GUEST_DB);
    await use(context);
  },
});
