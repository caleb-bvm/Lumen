// Small original PDF fixtures, built in memory. No external or church documents.
export function pdfFixture(pageCount = 3, options: { portrait?: boolean; activeContent?: boolean } = {}) {
  const objects: string[] = [
    `<< /Type /Catalog /Pages 2 0 R${options.activeContent ? ' /OpenAction << /S /JavaScript /JS (app.alert\\(Lumen-test\\)) >>' : ''} >>`,
    `<< /Type /Pages /Count ${pageCount} /Kids [${Array.from({ length: pageCount }, (_, i) => `${4 + i * 2} 0 R`).join(' ')}] >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  for (let i = 0; i < pageCount; i++) {
    const width = options.portrait ? 360 : 640, height = options.portrait ? 640 : 360;
    const colors = ['0.07 0.16 0.3', '0.04 0.3 0.2', '0.27 0.08 0.35'];
    const stream = `${colors[i % colors.length]} rg 0 0 ${width} ${height} re f\n1 1 1 rg BT /F1 32 Tf 35 ${height - 75} Td (LUMEN - PDF ${i + 1}) Tj /F1 18 Tf 0 -50 Td (Original test presentation) Tj ET\n`;
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}] /Resources << /Font << /F1 3 0 R >> >> /Contents ${5 + i * 2} 0 R >>`);
    objects.push(`<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}endstream`);
  }
  let result = '%PDF-1.7\n'; const offsets = [0];
  for (const [i, object] of objects.entries()) { offsets.push(Buffer.byteLength(result)); result += `${i + 1} 0 obj\n${object}\nendobj\n`; }
  const xref = Buffer.byteLength(result);
  result += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.slice(1).map(offset => `${String(offset).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(result);
}
