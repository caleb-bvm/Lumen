import { describe, expect, it } from 'vitest';
import { createEmbedLink, isAllowedEmbedHost, parseEmbedInput, previewUrl, searchPresentations, webPowerPointItem } from '../src/core/webPowerPoint';
import { serviceSchema, snapshotSchema, THEMES } from '../src/core/model';

const embedCode = '<iframe src="https://onedrive.live.com/embed?resid=ABC%21123&amp;authkey=!XYZ&amp;em=2&amp;wdAr=1.7777777777777777" width="962px" height="565px" frameborder="0">Esto es un documento de <a target="_blank" href="https://office.com">Microsoft Office</a> incrustado con tecnología de <a target="_blank" href="https://office.com/webapps">Office</a>.</iframe>';

describe('PowerPoint para la Web: código de inserción', () => {
  it('extrae la dirección del código «Insertar» de PowerPoint para la Web', () => {
    const parsed = parseEmbedInput(embedCode);
    expect(parsed).toEqual({ url: 'https://onedrive.live.com/embed?resid=ABC%21123&authkey=!XYZ&em=2&wdAr=1.7777777777777777' });
    expect(parseEmbedInput('https://contoso.sharepoint.com/:p:/r/sites/x/_layouts/15/Doc.aspx?sourcedoc=1&action=embedview')).toHaveProperty('url');
  });
  it('solo acepta direcciones https de Microsoft', () => {
    for (const bad of ['', 'hola', 'http://onedrive.live.com/embed?x=1', 'https://onedrive.live.com.evil.com/embed', 'https://evil.com/?onedrive.live.com', 'javascript:alert(1)', '<iframe src="https://example.com/x"></iframe>', 'https://user:pass@onedrive.live.com/embed'])
      expect(parseEmbedInput(bad)).toHaveProperty('error');
    expect(isAllowedEmbedHost('contoso-my.sharepoint.com')).toBe(true);
    expect(isAllowedEmbedHost('notsharepoint.com')).toBe(false);
  });
  it('crea un momento del culto válido que viaja a la ventana del proyector', () => {
    const parsed = parseEmbedInput(embedCode) as { url: string };
    const item = webPowerPointItem({ title: 'Anuncios', source: 'embed', embedUrl: parsed.url });
    expect(item.cues[0].webPowerPoint?.display).toBe('projector');
    expect(serviceSchema.parse({ id: 's', title: 'Culto', date: '2026-11-29', items: [item], themeId: 'aurora', updatedAt: 1 }).items[0].cues[0].webPowerPoint?.embedUrl).toBe(parsed.url);
    expect(snapshotSchema.safeParse({ protocol: 1, sessionId: 'x', sequence: 1, cue: item.cues[0], theme: THEMES[0], mode: 'live', mediaPlaying: true, updatedAt: 1 }).success).toBe(true);
    expect(() => webPowerPointItem({ title: 'Mala', source: 'embed', embedUrl: 'https://evil.com/x' })).toThrow();
  });
});

describe('PowerPoint para la Web: Microsoft Graph', () => {
  const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
  it('busca solo presentaciones propias con el token recibido', async () => {
    let seen: { url: string; auth: string | null } | undefined;
    const fetcher = (async (url: string, init?: RequestInit) => { seen = { url, auth: new Headers(init?.headers).get('Authorization') }; return reply({ value: [
      { id: '1', name: 'Domingo.pptx', size: 10, lastModifiedDateTime: '2026-11-01T00:00:00Z', parentReference: { driveId: 'd' }, file: {} },
      { id: '2', name: 'Notas.docx', parentReference: { driveId: 'd' }, file: {} },
      { id: '3', name: 'Carpeta.pptx', parentReference: { driveId: 'd' }, folder: {} },
    ] }); }) as typeof fetch;
    const files = await searchPresentations('TOKEN', "domingo's", fetcher);
    expect(files.map(f => f.name)).toEqual(['Domingo.pptx']);
    expect(seen?.auth).toBe('Bearer TOKEN');
    expect(seen?.url).toContain(`search(q='${encodeURIComponent("domingo''s")}')`);
    expect(seen?.url.startsWith('https://graph.microsoft.com/v1.0/me/drive/root/search(')).toBe(true);
  });
  it('crea el enlace para insertar (OneDrive personal) y valida lo que devuelve Microsoft', async () => {
    const ok = (async () => reply({ link: { type: 'embed', webHtml: embedCode } })) as unknown as typeof fetch;
    expect(await createEmbedLink('T', { driveId: 'd', id: 'i' }, ok)).toContain('onedrive.live.com/embed');
    const evil = (async () => reply({ link: { webUrl: 'https://evil.com/x' } })) as unknown as typeof fetch;
    await expect(createEmbedLink('T', { driveId: 'd', id: 'i' }, evil)).rejects.toThrow();
    const denied = (async () => reply({ error: {} }, 403)) as unknown as typeof fetch;
    await expect(createEmbedLink('T', { driveId: 'd', id: 'i' }, denied)).rejects.toThrow(/Pegar código/);
  });
  it('pide la vista temporal de archivos de trabajo o escuela', async () => {
    let method = '';
    const fetcher = (async (_url: string, init?: RequestInit) => { method = init?.method ?? ''; return reply({ getUrl: 'https://contoso-my.sharepoint.com/personal/x/_layouts/15/embed.aspx?id=1' }); }) as typeof fetch;
    expect(await previewUrl('T', { driveId: 'd', itemId: 'i' }, fetcher)).toContain('sharepoint.com');
    expect(method).toBe('POST');
  });
});
