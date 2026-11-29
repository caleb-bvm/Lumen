import { db } from './db';
import { itemSchema, serviceSchema } from './model';
import type { ServiceItem } from './model';

// One reading slot per visit to the Bible, updated from the latest saved service.
// Rapid verse clicks must not duplicate moments or overwrite unrelated edits.
export async function saveBibleReading(serviceId: string, readingId: string, candidate: ServiceItem, signal: AbortSignal) {
  const item = itemSchema.parse({ ...candidate, id: readingId });
  if (item.type !== 'bible') throw new Error('Selecciona un pasaje bíblico.');
  signal.throwIfAborted();
  return db.transaction('rw', db.services, async () => {
    signal.throwIfAborted();
    const service = await db.services.get(serviceId);
    if (!service) throw new Error('El culto ya no está disponible.');
    const index = service.items.findIndex(entry => entry.id === readingId);
    if (index >= 0 && service.items[index].type !== 'bible') throw new Error('No se puede reemplazar este momento del culto.');
    const items = [...service.items];
    if (index < 0 && items.length >= 500) throw new Error('Este culto ya tiene 500 momentos. Retira uno o crea otro culto antes de añadir esta lectura.');
    if (index < 0) items.push(item);
    else items[index] = { ...items[index], ...item };
    signal.throwIfAborted();
    await db.services.put(serviceSchema.parse({ ...service, items, updatedAt: Date.now() }));
    signal.throwIfAborted();
    return item;
  });
}
