import { useEffect, useState } from 'react';
import { storageEstimate, storageSize } from '../core/storage';

export function StorageStatus({ refreshKey }: { refreshKey: number }) {
  const [estimate, setEstimate] = useState<StorageEstimate>();
  useEffect(() => {
    let active = true;
    const refresh = () => { void storageEstimate().then(value => { if (active) setEstimate(value); }); };
    refresh(); window.addEventListener('focus', refresh);
    return () => { active = false; window.removeEventListener('focus', refresh); };
  }, [refreshKey]);
  return <p className="muted small" aria-label="Espacio para archivos">{estimate?.quota !== undefined && estimate.usage !== undefined
    ? `Espacio disponible aproximado: ${storageSize(Math.max(0, estimate.quota - estimate.usage))}. Usado por Lumen: ${storageSize(estimate.usage)}.`
    : 'El navegador no informa cuánto espacio queda disponible.'} Los archivos se guardan en esta computadora; la capacidad depende del navegador y del espacio del equipo.</p>;
}
