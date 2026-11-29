import { expect, it } from 'vitest';
import { hasPDFHeader, pdfPageSize } from '../src/core/pdfLimits';
import { validatePresentationFile, MAX_PRESENTATION_BYTES } from '../src/core/presentations';

it('bounds PDF canvases, preserves landscape/portrait proportions and rejects invalid sizes', () => {
  expect(pdfPageSize(640, 360)).toEqual({ scale: 3, width: 1920, height: 1080 });
  expect(pdfPageSize(360, 640)).toEqual({ scale: 3, width: 1080, height: 1920 });
  expect(pdfPageSize(100000, 100000)).toEqual({ scale: 0.0192, width: 1920, height: 1920 });
  for (const [width, height] of [[0, 4], [-1, 4], [Infinity, 4], [NaN, 4], [10000, 1]]) expect(() => pdfPageSize(width, height)).toThrow('dimensiones');
});
it('accepts a header only near the start of the PDF', () => {
  const bytes = (text: string) => new TextEncoder().encode(text);
  expect(hasPDFHeader(bytes('%PDF-1.7\n'))).toBe(true);
  expect(hasPDFHeader(bytes('\n%PDF-2.0\n'))).toBe(true);
  expect(hasPDFHeader(bytes('PK PowerPoint renamed.pdf'))).toBe(false);
  expect(hasPDFHeader(bytes('a'.repeat(1024) + '%PDF-1.7'))).toBe(false);
});
it('rejects empty, unsupported and oversized files before conversion', () => {
  expect(() => validatePresentationFile(new File(['pdf'], 'slides.PDF'))).not.toThrow();
  expect(() => validatePresentationFile(new File(['pptx'], 'slides.pptx'))).not.toThrow();
  expect(() => validatePresentationFile(new File([], 'empty.pdf'))).toThrow('vacío');
  expect(() => validatePresentationFile(new File(['pdf'], 'old.ppt'))).toThrow('PDF');
  expect(() => validatePresentationFile({ name: 'large.pdf', size: MAX_PRESENTATION_BYTES + 1 } as File)).toThrow('250 MB');
});
