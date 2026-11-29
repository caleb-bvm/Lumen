import { describe, expect, it } from 'vitest';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { inspectPowerPoint, convertPowerPoint, converterTools } from '../server/powerpoint';
import { presentationItem, snapshotSchema, THEMES } from '../src/core/model';
import { zipFixture } from './zip-fixture';

describe('PowerPoint import', () => {
  it('recognizes a real public PowerPoint test file', async () => {
    const inspection = await inspectPowerPoint(await readFile('tests/fixtures/slide-section-test.pptx'));
    expect(inspection.slides).toBeGreaterThan(1);
  });
  it('rejects renamed and oversize files before conversion', async () => {
    await expect(inspectPowerPoint(Buffer.from('not a powerpoint'))).rejects.toThrow('no es un PowerPoint');
    await expect(inspectPowerPoint(Buffer.alloc(250 * 1024 * 1024 + 1))).rejects.toThrow('250 MB');
  });
  it('rejects macros, active objects, external media and XML entities', async () => {
    const base = { 'ppt/presentation.xml': '<presentation/>', 'ppt/slides/slide1.xml': '<sld/>' };
    await expect(inspectPowerPoint(zipFixture({ ...base, 'ppt/vbaProject.bin': 'macro' }))).rejects.toThrow('macros');
    await expect(inspectPowerPoint(zipFixture({ ...base, 'ppt/activeX/activeX1.bin': 'active' }))).rejects.toThrow('macros');
    await expect(inspectPowerPoint(zipFixture({ ...base, 'ppt/_rels/test.rels': '<Relationships><Relationship TargetMode="External" Type="image" Target="file:///private/secret"/></Relationships>' }))).rejects.toThrow('enlazados');
    await expect(inspectPowerPoint(zipFixture({ ...base, 'ppt/slides/slide1.xml': '<!DOCTYPE sld [<!ENTITY test SYSTEM "file:///private/secret">]><sld>&test;</sld>' }))).rejects.toThrow('XML');
    await expect(inspectPowerPoint(zipFixture({ ...base, '../escape.txt': 'unsafe' }))).rejects.toThrow();
  });
  it('warns about animation and media without following hyperlinks', async () => {
    const inspection = await inspectPowerPoint(zipFixture({ 'ppt/presentation.xml': '<presentation/>', 'ppt/slides/slide1.xml': '<sld><timing/><transition/></sld>', 'ppt/media/video.mp4': 'placeholder', 'ppt/_rels/test.rels': '<Relationships><Relationship TargetMode="External" Type="http://example.test/hyperlink" Target="https://example.test"/></Relationships>' }));
    expect(inspection.slides).toBe(1); expect(inspection.warnings).toHaveLength(2);
  });
  it('represents slides in their original order without theme text or subtitles', () => {
    const item = presentationItem({ id: 'deck', title: 'Test', sourceName: 'test.pptx', sourceHash: 'a'.repeat(64), createdAt: 1, warnings: [], slides: [{ mediaId: 'first', number: 1 }, { mediaId: 'second', number: 2 }] });
    expect(item.type).toBe('presentation');
    expect(item.cues.map(cue => cue.mediaId)).toEqual(['first', 'second']);
    expect(item.cues[0]).toMatchObject({ type: 'image', originalSlide: true, text: '', subtitle: '' });
    expect(snapshotSchema.parse({ protocol: 1, sessionId: 'test', sequence: 1, cue: item.cues[0], theme: THEMES[0], mode: 'live', mediaPlaying: true, updatedAt: 1 }).cue.originalSlide).toBe(true);
  });
  it('accepts directory entries used by embedded chart data', async () => {
    const data = zipFixture({ 'ppt/presentation.xml': '<presentation/>', 'ppt/slides/slide1.xml': '<sld/>', 'ppt/embeddings/': '', 'ppt/embeddings/chart.xlsx': 'chart data' });
    expect((await inspectPowerPoint(data)).slides).toBe(1);
  });
  it.runIf(process.env.LUMEN_TEST_CONVERSION === '1')('converts real PPTX slides locally using the installed renderer', async () => {
    expect((await converterTools()).available).toBe(true);
    const converted = await convertPowerPoint(await readFile('tests/fixtures/slide-section-test.pptx'), AbortSignal.timeout(150000));
    expect(converted.slides.length).toBeGreaterThan(1);
    await mkdir('artifacts/powerpoint', { recursive: true });
    for (const slide of converted.slides) {
      const bytes = Buffer.from(slide.data, 'base64'); expect(bytes[0]).toBe(0xff); expect(bytes[1]).toBe(0xd8);
      await writeFile(`artifacts/powerpoint/slide-${slide.number}.jpg`, bytes);
    }
    await writeFile('artifacts/powerpoint/converted.json', JSON.stringify(converted));
    const textDeck = await convertPowerPoint(await readFile('tests/fixtures/master-slides.pptx'), AbortSignal.timeout(90000));
    expect(textDeck.slides).toHaveLength(1);
    await writeFile('artifacts/powerpoint/master-slide.jpg', Buffer.from(textDeck.slides[0].data, 'base64'));
  }, 170000);
});
