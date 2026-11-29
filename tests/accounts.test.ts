import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import Dexie from 'dexie';
import { describe, expect, it } from 'vitest';
import { createDb, db, initialize, LEGACY_DB, openWorkspace } from '../src/core/db';
import type { LumenDb } from '../src/core/db';
import { hasSupabase, parseConfig } from '../src/core/config';
import { authMessage, isConfirmed, readAuthRedirect, validateEmail, validatePassword } from '../src/core/cloud';
import { fingerprint, syncOnce } from '../src/core/sync';
import type { OutgoingRow, RemoteRow, RemoteStore } from '../src/core/sync';
import { accountDbName, cleanupGuests, copyLegacyInto, endGuest, guestDbName, legacySummary } from '../src/core/workspace';
import { songItem, THEMES } from '../src/core/model';
import type { Service, Song } from '../src/core/model';

/** In-memory stand-in for Supabase: one private space per user id, server-side clock. */
class FakeCloud {
  rows = new Map<string, Map<string, RemoteRow>>(); blobs = new Map<string, Blob>(); clock = Date.parse('2026-01-01T00:00:00Z');
  remote(userId: string): RemoteStore {
    const space = () => { if (!this.rows.has(userId)) this.rows.set(userId, new Map()); return this.rows.get(userId)!; };
    return {
      pull: async since => [...space().values()].filter(r => !since || Date.parse(r.updated_at) > Date.parse(since)).sort((a, b) => a.updated_at.localeCompare(b.updated_at)).map(r => structuredClone(r)),
      push: async (rows: OutgoingRow[]) => rows.map(row => { const stored = { ...structuredClone(row), updated_at: new Date(this.clock += 1000).toISOString() }; space().set(`${row.collection}:${row.record_id}`, stored); return stored; }),
      uploadBlob: async (hash, blob) => { this.blobs.set(`${userId}/${hash}`, blob); },
      downloadBlob: async (hash, mime) => { const blob = this.blobs.get(`${userId}/${hash}`); if (!blob) throw new Error('404'); return new Blob([await blob.arrayBuffer()], { type: mime }); },
    };
  }
}
const USER_A = '11111111-1111-4111-8111-111111111111';
const USER_B = '22222222-2222-4222-8222-222222222222';
let counter = 0;
const device = async () => { const local = createDb(`test-device-${++counter}`); await local.themes.bulkPut(THEMES); return local; };
const song = (id: string, title: string): Song => ({ id, title, artist: '', source: 'Prueba', rights: 'original', updatedAt: 1, sections: [{ id: 's1', label: 'Coro', text: 'Texto' }], arrangement: ['s1'] });
const service = (id: string, date: string, items: Service['items'] = []): Service => ({ id, title: `Culto ${date}`, date, items, themeId: 'aurora', updatedAt: 1 });

describe('configuración en lumen-config.json', () => {
  it('sin datos no activa cuentas, y no admite claves secretas ni direcciones raras', () => {
    expect(hasSupabase(parseConfig({}))).toBe(false);
    expect(hasSupabase(parseConfig({ supabaseUrl: 'https://abc.supabase.co', supabaseAnonKey: 'sb_publishable_x' }))).toBe(true);
    expect(hasSupabase(parseConfig({ supabaseUrl: 'https://abc.supabase.co', supabaseAnonKey: 'sb_secret_x' }))).toBe(false);
    const serviceRole = `x.${btoa(JSON.stringify({ role: 'service_role' }))}.y`;
    expect(parseConfig({ supabaseUrl: 'https://abc.supabase.co', supabaseAnonKey: serviceRole }).problems[0]).toMatch(/secreta/);
    expect(hasSupabase(parseConfig({ supabaseUrl: 'http://abc.supabase.co', supabaseAnonKey: 'k' }))).toBe(false);
    expect(parseConfig({ microsoftClientId: 'no-es-un-id' }).problems.length).toBe(1);
  });
  it('el código fuente no contiene claves ni direcciones de un proyecto', () => {
    const files: string[] = [];
    const walk = (dir: string) => { for (const name of readdirSync(dir)) { const path = join(dir, name); if (statSync(path).isDirectory()) walk(path); else if (/\.(ts|tsx)$/.test(name)) files.push(path); } };
    walk('src');
    for (const file of files) {
      const text = readFileSync(file, 'utf8');
      expect(text, file).not.toMatch(/[a-z0-9]{20}\.supabase\.co|eyJhbGciOi|sb_publishable_[A-Za-z0-9]|sb_secret_[A-Za-z0-9]/);
    }
    const shipped = JSON.parse(readFileSync('public/lumen-config.json', 'utf8'));
    expect(shipped).toMatchObject({ supabaseUrl: '', supabaseAnonKey: '', microsoftClientId: '' });
  });
});

describe('correo y contraseña', () => {
  it('valida el formato del correo y la contraseña mínima de 8', () => {
    expect(validateEmail('persona@gmail.com')).toBe('');
    for (const bad of ['', 'persona', 'persona@', 'a@b', 'a..b@c.com', 'a b@c.com']) expect(validateEmail(bad)).not.toBe('');
    expect(validatePassword('1234567')).toMatch(/8/);
    expect(validatePassword('12345678')).toBe('');
    expect(validatePassword('12345678', '12345679')).toMatch(/coinciden/);
  });
  it('solo considera confirmada una cuenta con correo verificado', () => {
    expect(isConfirmed({ email_confirmed_at: undefined } as never)).toBe(false);
    expect(isConfirmed({ email_confirmed_at: '2026-01-01' } as never)).toBe(true);
  });
  it('entiende los enlaces de confirmación y recuperación del correo', () => {
    expect(readAuthRedirect('#access_token=x&type=signup')?.kind).toBe('confirmed');
    expect(readAuthRedirect('#access_token=x&type=recovery')?.kind).toBe('recovery');
    expect(readAuthRedirect('#error=access_denied&error_code=otp_expired')).toMatchObject({ kind: 'error' });
    expect(readAuthRedirect('')).toBeNull();
  });
  it('traduce los errores de Supabase al español', () => {
    expect(authMessage({ code: 'invalid_credentials', message: 'Invalid login credentials' })).toBe('Correo o contraseña incorrectos.');
    expect(authMessage({ code: 'email_not_confirmed', message: '' })).toMatch(/confirmas/);
  });
});

describe('sincronización entre equipos de la misma cuenta', () => {
  it('dos equipos con el mismo correo ven los mismos cultos y alabanzas, también cambios y borrados', async () => {
    const cloud = new FakeCloud(); const pc1 = await device(); const pc2 = await device();
    const remote1 = cloud.remote(USER_A); const remote2 = cloud.remote(USER_A);
    await pc1.songs.put(song('cancion-1', 'Grande es tu fidelidad'));
    await pc1.services.bulkPut([service('hoy', '2026-11-29', [songItem(song('cancion-1', 'Grande es tu fidelidad'))]), service('manana', '2026-11-30')]);
    await syncOnce(pc1, remote1); await syncOnce(pc2, remote2);
    expect((await pc2.songs.get('cancion-1'))?.title).toBe('Grande es tu fidelidad');
    expect((await pc2.services.toArray()).map(s => s.date).sort()).toEqual(['2026-11-29', '2026-11-30']);

    await pc2.songs.update('cancion-1', { title: 'Grande es tu fidelidad (editada)' });
    await syncOnce(pc2, remote2); await syncOnce(pc1, remote1);
    expect((await pc1.songs.get('cancion-1'))?.title).toBe('Grande es tu fidelidad (editada)');

    await pc1.services.delete('manana');
    await syncOnce(pc1, remote1); await syncOnce(pc2, remote2);
    expect(await pc2.services.get('manana')).toBeUndefined();
    // Nothing left to send once both computers agree.
    expect((await syncOnce(pc1, remote1)).pushed).toBe(0);
    expect((await syncOnce(pc2, remote2)).pushed).toBe(0);
  });

  it('otro correo es un espacio vacío, sin datos de otras cuentas', async () => {
    const cloud = new FakeCloud(); const pcA = await device(); const pcB = await device();
    await pcA.songs.put(song('privada', 'Solo de A')); await syncOnce(pcA, cloud.remote(USER_A));
    await syncOnce(pcB, cloud.remote(USER_B));
    expect(await pcB.songs.count()).toBe(0);
    expect(await pcB.services.count()).toBe(0);
  });

  it('un cambio local pendiente no se pierde por un cambio que llega de la nube', async () => {
    const cloud = new FakeCloud(); const pc1 = await device(); const pc2 = await device();
    await pc1.songs.put(song('c', 'Original')); await syncOnce(pc1, cloud.remote(USER_A)); await syncOnce(pc2, cloud.remote(USER_A));
    await pc2.songs.update('c', { title: 'Desde equipo 2' }); await syncOnce(pc2, cloud.remote(USER_A));
    await pc1.songs.update('c', { title: 'Desde equipo 1 sin conexión' });
    await syncOnce(pc1, cloud.remote(USER_A));
    expect((await pc1.songs.get('c'))?.title).toBe('Desde equipo 1 sin conexión');
    await syncOnce(pc2, cloud.remote(USER_A));
    expect((await pc2.songs.get('c'))?.title).toBe('Desde equipo 1 sin conexión');
  });

  it('comparte archivos con verificación de integridad y deja en el equipo los que superan el límite', async () => {
    const cloud = new FakeCloud(); const pc1 = await device(); const pc2 = await device();
    const small = new Blob([new Uint8Array([1, 2, 3, 4])], { type: 'image/png' });
    const big = new Blob([new Uint8Array(2048)], { type: 'video/mp4' });
    const { hashBlob } = await import('../src/core/db');
    await pc1.media.bulkPut([
      { id: 'img', name: 'fondo.png', type: 'image', mime: 'image/png', blob: small, hash: await hashBlob(small), size: small.size, createdAt: 1 },
      { id: 'vid', name: 'video-grande.mp4', type: 'video', mime: 'video/mp4', blob: big, hash: await hashBlob(big), size: big.size, createdAt: 1 },
    ]);
    const report = await syncOnce(pc1, cloud.remote(USER_A), { maxBlobBytes: 1024 });
    expect(report.localOnly).toEqual(['video-grande.mp4']);
    await syncOnce(pc2, cloud.remote(USER_A), { maxBlobBytes: 1024 });
    const copied = await pc2.media.get('img');
    expect(copied?.size).toBe(4);
    expect(new Uint8Array(await copied!.blob.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3, 4]));
    expect(await pc2.media.get('vid')).toBeUndefined();
  });

  it('rechaza datos de la nube que no tienen el formato de Lumen', async () => {
    const cloud = new FakeCloud(); const pc = await device(); const remote = cloud.remote(USER_A);
    await remote.push([{ collection: 'songs', record_id: 'x', data: { id: 'x', title: '' }, deleted: false }]);
    const report = await syncOnce(pc, remote);
    expect(report.skipped).toBe(1); expect(await pc.songs.count()).toBe(0);
  });

  it('la huella no depende del orden de las propiedades', async () => {
    expect(await fingerprint('songs', { a: 1, b: { c: 2, d: 3 } })).toBe(await fingerprint('songs', { b: { d: 3, c: 2 }, a: 1 }));
  });
});

describe('espacios de trabajo', () => {
  it('una cuenta nueva empieza vacía (sin alabanzas ni cultos de muestra)', async () => {
    openWorkspace(accountDbName(USER_A)); await initialize({ samples: false });
    expect(await db.songs.count()).toBe(0); expect(await db.services.count()).toBe(0);
    expect(await db.themes.count()).toBe(THEMES.length);
    openWorkspace(LEGACY_DB);
  });

  it('copia la biblioteca anterior a la cuenta sin modificar el original y sin duplicar', async () => {
    const legacy = createDb(LEGACY_DB); await legacy.open();
    await legacy.songs.put(song('vieja', 'Alabanza antigua')); await legacy.services.put(service('viejo', '2026-01-01'));
    const before = JSON.stringify({ songs: await legacy.songs.toArray(), services: await legacy.services.toArray() });
    expect(await legacySummary()).toMatchObject({ songs: expect.any(Number), services: expect.any(Number) });
    const target: LumenDb = createDb(accountDbName(USER_B));
    await copyLegacyInto(target, legacy); await copyLegacyInto(target, legacy);
    expect(await target.songs.where('id').equals('vieja').count()).toBe(1);
    expect((await target.services.get('viejo'))?.date).toBe('2026-01-01');
    expect(JSON.stringify({ songs: await legacy.songs.toArray(), services: await legacy.services.toArray() })).toBe(before);
  });

  it('el modo invitado no conserva nada: su base se borra al salir y las abandonadas se limpian', async () => {
    const memory = () => { const map = new Map<string, string>(); return { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => void map.set(k, v), removeItem: (k: string) => void map.delete(k), clear: () => map.clear(), key: () => null, get length() { return map.size; } } as Storage; };
    const session = memory(); const local = memory();
    const name = guestDbName(session);
    expect(guestDbName(session)).toBe(name);
    const guest = createDb(name); await guest.open(); await guest.songs.put(song('temporal', 'Temporal')); guest.close();
    await endGuest(name, session, local);
    expect((await Dexie.getDatabaseNames()).includes(name)).toBe(false);
    expect(guestDbName(session)).not.toBe(name);

    const abandoned = createDb('lumen-guest-33333333-3333-4333-8333-333333333333'); await abandoned.open(); abandoned.close();
    const alive = createDb('lumen-guest-44444444-4444-4444-8444-444444444444'); await alive.open(); alive.close();
    local.setItem('lumen-guest-alive:lumen-guest-44444444-4444-4444-8444-444444444444', String(Date.now()));
    const removed = await cleanupGuests(null, local);
    expect(removed).toContain('lumen-guest-33333333-3333-4333-8333-333333333333');
    expect(removed).not.toContain('lumen-guest-44444444-4444-4444-8444-444444444444');
    expect((await Dexie.getDatabaseNames()).includes(LEGACY_DB)).toBe(true);
  });

  it('rechaza nombres de espacio que no son de Lumen', () => {
    expect(() => accountDbName('../otra')).toThrow();
    expect(() => openWorkspace('cualquier-base')).toThrow();
  });
});
