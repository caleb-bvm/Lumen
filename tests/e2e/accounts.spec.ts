import { expect, test } from '@playwright/test';
import type { BrowserContext, Page, Route } from '@playwright/test';

/**
 * Simulated Supabase (auth + REST) shared by several browser contexts, to check the app's wiring:
 * sign-up, unconfirmed e-mail, sign-in, password recovery, shared data between computers and
 * isolation between e-mails. The real Supabase project is NOT contacted.
 */
const SUPABASE = 'https://lumen-e2e-test.supabase.co';
type User = { id: string; email: string; password: string; confirmed: boolean };
type Row = { user_id: string; collection: string; record_id: string; data: unknown; deleted: boolean; updated_at: string };
class FakeSupabase {
  users: User[] = []; rows: Row[] = []; clock = Date.parse('2026-11-29T10:00:00Z'); recoveries: string[] = [];
  tokenFor(user: User) { const b64 = (v: unknown) => Buffer.from(JSON.stringify(v)).toString('base64url'); return `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: user.id, email: user.email, role: 'authenticated', aud: 'authenticated', exp: Math.floor(Date.now() / 1000) + 3600 })}.firma`; }
  userJson(user: User) { return { id: user.id, aud: 'authenticated', role: 'authenticated', email: user.email, email_confirmed_at: user.confirmed ? '2026-11-29T09:00:00Z' : null, confirmed_at: user.confirmed ? '2026-11-29T09:00:00Z' : null, identities: [{ id: user.id, user_id: user.id, provider: 'email', identity_data: { email: user.email } }], app_metadata: { provider: 'email' }, user_metadata: {}, created_at: '2026-11-29T09:00:00Z', updated_at: '2026-11-29T09:00:00Z' }; }
  userFrom(route: Route) { const auth = route.request().headers()['authorization'] ?? ''; const payload = auth.split('.')[1]; if (!payload) return undefined; const sub = JSON.parse(Buffer.from(payload, 'base64url').toString()).sub; return this.users.find(u => u.id === sub); }
  async handle(route: Route) {
    const request = route.request(); const url = new URL(request.url()); const json = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } });
    const body = request.postData() ? JSON.parse(request.postData()!) : undefined;
    if (url.pathname === '/auth/v1/signup') {
      if (this.users.some(u => u.email === body.email)) return json({ ...this.userJson(this.users.find(u => u.email === body.email)!), identities: [] });
      const user = { id: crypto.randomUUID(), email: body.email, password: body.password, confirmed: false }; this.users.push(user); return json(this.userJson(user));
    }
    if (url.pathname === '/auth/v1/token') {
      const user = this.users.find(u => u.email === body.email && u.password === body.password);
      if (!user) return json({ code: 'invalid_credentials', error_code: 'invalid_credentials', msg: 'Invalid login credentials' }, 400);
      if (!user.confirmed) return json({ code: 'email_not_confirmed', error_code: 'email_not_confirmed', msg: 'Email not confirmed' }, 400);
      return json({ access_token: this.tokenFor(user), token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: `r-${user.id}`, user: this.userJson(user) });
    }
    if (url.pathname === '/auth/v1/recover') { this.recoveries.push(body.email); return json({}); }
    if (url.pathname === '/auth/v1/resend') return json({});
    if (url.pathname === '/auth/v1/logout') return route.fulfill({ status: 204 });
    if (url.pathname === '/auth/v1/user') { const user = this.userFrom(route); return user ? json(this.userJson(user)) : json({ msg: 'no' }, 401); }
    if (url.pathname === '/rest/v1/lumen_records') {
      const user = this.userFrom(route); if (!user?.confirmed) return json({ message: 'permission denied' }, 401);
      if (request.method() === 'GET') {
        const since = url.searchParams.get('updated_at')?.replace(/^gt\./, '');
        return json(this.rows.filter(r => r.user_id === user.id && (!since || Date.parse(r.updated_at) > Date.parse(since))).sort((a, b) => a.updated_at.localeCompare(b.updated_at)));
      }
      const stored = (body as Row[]).map(row => {
        const next = { ...row, user_id: user.id, updated_at: new Date(this.clock += 1000).toISOString() };
        this.rows = this.rows.filter(r => !(r.user_id === user.id && r.collection === row.collection && r.record_id === row.record_id)); this.rows.push(next); return next;
      });
      return json(stored, 201);
    }
    return json({ message: `sin simular: ${url.pathname}` }, 404);
  }
}

async function device(context: BrowserContext, backend: FakeSupabase) {
  await context.route('**/lumen-config.json', route => route.fulfill({ contentType: 'application/json', body: JSON.stringify({ supabaseUrl: SUPABASE, supabaseAnonKey: 'clave-publica-de-prueba' }) }));
  await context.route(`${SUPABASE}/**`, route => backend.handle(route));
  const page = await context.newPage(); await page.goto('/'); return page;
}
async function signIn(page: Page, email: string, password: string) {
  await page.getByLabel('Correo').fill(email); await page.getByLabel('Contraseña', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
}

test('crear cuenta, confirmar correo, entrar y compartir datos entre equipos', async ({ browser }) => {
  const backend = new FakeSupabase();
  const first = await browser.newContext(); const page = await device(first, backend);
  await expect(page.getByRole('heading', { name: 'Entrar' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Entrar como invitado' })).toBeVisible();

  await page.getByRole('button', { name: 'Crear una cuenta' }).click();
  await page.getByLabel('Correo').fill('iglesia@ejemplo.org');
  await page.getByLabel(/Contraseña \(mínimo 8/).fill('corta');
  await page.getByLabel('Repite la contraseña').fill('corta');
  await page.getByRole('button', { name: 'Crear cuenta' }).click();
  await expect(page.getByRole('alert')).toContainText('al menos 8');
  await page.getByLabel(/Contraseña \(mínimo 8/).fill('Secreta-2026');
  await page.getByLabel('Repite la contraseña').fill('Secreta-2026');
  await page.getByRole('button', { name: 'Crear cuenta' }).click();
  await expect(page.getByRole('heading', { name: 'Revisa tu correo' })).toBeVisible();
  expect(backend.users).toHaveLength(1);

  await page.getByRole('button', { name: 'Volver a entrar' }).click();
  await signIn(page, 'iglesia@ejemplo.org', 'Secreta-2026');
  await expect(page.getByRole('alert')).toContainText('confirmas tu correo');

  backend.users[0].confirmed = true; // the person clicked the link in the e-mail
  await signIn(page, 'iglesia@ejemplo.org', 'Incorrecta-1');
  await expect(page.getByRole('alert')).toContainText('Correo o contraseña incorrectos');
  await signIn(page, 'iglesia@ejemplo.org', 'Secreta-2026');
  await expect(page.getByRole('button', { name: /iglesia@ejemplo\.org/ })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Culto de hoy' })).toBeVisible();
  await expect.poll(() => backend.rows.filter(r => r.collection === 'services').length).toBe(1);
  // The password is not stored anywhere in the browser.
  const stored = await page.evaluate(() => JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }));
  expect(stored).not.toContain('Secreta-2026');

  // Second computer, same e-mail and password: same service, no new empty one.
  const second = await browser.newContext(); const other = await device(second, backend);
  await signIn(other, 'iglesia@ejemplo.org', 'Secreta-2026');
  await expect(other.getByRole('heading', { name: 'Culto de hoy' })).toBeVisible();
  expect(backend.rows.filter(r => r.collection === 'services')).toHaveLength(1);

  // A different e-mail is a separate, empty space.
  backend.users.push({ id: crypto.randomUUID(), email: 'otra@ejemplo.org', password: 'Otra-clave-1', confirmed: true });
  const third = await browser.newContext(); const stranger = await device(third, backend);
  await signIn(stranger, 'otra@ejemplo.org', 'Otra-clave-1');
  await expect(stranger.getByRole('heading', { name: 'Culto de hoy' })).toBeVisible();
  await expect.poll(() => backend.rows.filter(r => r.user_id === backend.users[1].id && r.collection === 'services').length).toBe(1);
  const ownIds = backend.rows.filter(r => r.user_id === backend.users[0].id && r.collection === 'services').map(r => r.record_id);
  expect(backend.rows.filter(r => r.user_id === backend.users[1].id && ownIds.includes(r.record_id))).toHaveLength(0);
  await stranger.getByRole('button', { name: 'Alabanzas' }).first().click();
  await expect(stranger.getByText('Luz en el camino')).toHaveCount(0);

  // Closing the tab ends the session: a new tab asks for the password again.
  const again = await first.newPage(); await again.goto('/');
  await expect(again.getByRole('heading', { name: 'Entrar' })).toBeVisible();
  await Promise.all([first.close(), second.close(), third.close()]);
});

test('recuperar la contraseña por correo', async ({ browser }) => {
  const backend = new FakeSupabase(); const context = await browser.newContext(); const page = await device(context, backend);
  await page.getByRole('button', { name: 'Olvidé mi contraseña' }).click();
  await page.getByLabel('Correo').fill('iglesia@ejemplo.org');
  await page.getByRole('button', { name: 'Enviar enlace' }).click();
  await expect(page.getByRole('status')).toContainText('te enviamos un enlace');
  expect(backend.recoveries).toEqual(['iglesia@ejemplo.org']);
  await context.close();
});

test('el modo invitado no guarda nada al salir', async ({ browser }) => {
  const backend = new FakeSupabase(); const context = await browser.newContext(); const page = await device(context, backend);
  await page.getByRole('button', { name: 'Entrar como invitado' }).click();
  await expect(page.getByRole('button', { name: /Invitado/ })).toBeVisible();
  const name = await page.evaluate(() => sessionStorage.getItem('lumen-guest-db'));
  expect(await page.evaluate(async db => (await indexedDB.databases()).some(d => d.name === db), name)).toBe(true);
  await page.getByRole('button', { name: /Invitado/ }).click();
  page.once('dialog', dialog => void dialog.accept());
  await page.getByRole('button', { name: 'Salir y borrar' }).click();
  await expect(page.getByRole('heading', { name: 'Entrar' })).toBeVisible();
  expect(await page.evaluate(async db => (await indexedDB.databases()).some(d => d.name === db), name)).toBe(false);
  expect(backend.rows).toHaveLength(0);
  await context.close();
});
