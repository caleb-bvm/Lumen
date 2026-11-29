export function pdfPageSize(width: number, height: number) {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0 || Math.max(width, height) / Math.min(width, height) > 100) {
    throw new Error('El PDF contiene una página con dimensiones no admitidas.');
  }
  const scale = 1920 / Math.max(width, height);
  return { scale, width: Math.max(1, Math.min(1920, Math.round(width * scale))), height: Math.max(1, Math.min(1920, Math.round(height * scale))) };
}

export function hasPDFHeader(bytes: Uint8Array) {
  // The PDF header can be preceded by a small amount of transport metadata.
  return new TextDecoder('latin1').decode(bytes.subarray(0, 1024)).includes('%PDF-');
}
