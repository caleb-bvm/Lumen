import { z } from 'zod';
export const CUSTOM_BIBLE_PREFIX = 'custom-bible-';
export const customBibleSchema = z.object({
 version:z.string().trim().min(1).max(80),source:z.string().max(500),license:z.string().max(1000),
 books:z.array(z.object({id:z.string().regex(/^[A-Z0-9]{2,8}$/),name:z.string().min(1).max(80),chapters:z.number().int().min(1).max(200)})).min(1).max(100),
 verses:z.array(z.object({book:z.string(),chapter:z.number().int().positive(),verse:z.number().int().min(1).max(300),text:z.string().trim().min(1).max(16000)})).min(1).max(50000),
});
export function validateCustomBible(value:unknown){
 const parsed=customBibleSchema.safeParse(value);if(!parsed.success)throw new Error('El archivo no tiene el formato de Biblia JSON de Lumen.');
 const data=parsed.data;const books=new Map(data.books.map(b=>[b.id,b]));const refs=new Set<string>();const chapters=new Set<string>();
 if(books.size!==data.books.length)throw new Error('Hay libros duplicados.');
 for(const v of data.verses){const b=books.get(v.book);const ref=`${v.book}:${v.chapter}:${v.verse}`;if(!b||v.chapter>b.chapters||refs.has(ref))throw new Error('Hay referencias inválidas o versículos duplicados.');refs.add(ref);chapters.add(`${v.book}:${v.chapter}`);}
 for(const b of data.books)for(let c=1;c<=b.chapters;c++)if(!chapters.has(`${b.id}:${c}`))throw new Error('Faltan capítulos declarados en el archivo.');
 return data;
}
