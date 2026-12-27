// Тягне ціни з відкритого каталогу Сільпо й підбирає товар до кожного інгредієнта.
import { writeFile, rename } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ING } from '../public/data.js';

export const PRICES = join(import.meta.dirname, '../public/prices.json');
const BRANCH = process.env.SILPO_BRANCH_ID || '00000000-0000-0000-0000-000000000000';
const API = `https://sf-ecom-api.silpo.ua/v1/uk/branches/${BRANCH}/products`;

/** «500г», «1,5 л», «10шт», «кг», «4*125г» → { size, unit, weighed } */
export function parseSize(s = '') {
  const m = String(s).toLowerCase().replace(/,/g, '.').match(/(?:(\d+)\s*[*xх×]\s*)?(\d+(?:\.\d+)?)?\s*(кг|г|мл|л|шт)/);
  if (!m) return null;
  const k = { кг: 1000, г: 1, л: 1000, мл: 1, шт: 1 }[m[3]], unit = { кг: 'g', г: 'g', л: 'ml', мл: 'ml', шт: 'pc' }[m[3]];
  return { size: Math.round(+(m[2] || 1) * k * +(m[1] || 1)), unit };
}

/** Серед відповідних товарів — найдешевший за одиницю. */
export function pick(g, products) {
  const yes = new RegExp(g.find.yes, 'i'), no = g.find.no ? new RegExp(g.find.no, 'i') : null, [lo, hi] = g.find.pack;
  return products.flatMap(p => {
    const title = String(p.title || '').trim(), price = Number(p.price);
    if (!yes.test(title) || no?.test(title) || !(price > 0) || p.stock === 0) return [];
    const weighed = p.ratio === 'кг' || /^\s*(1\s*)?кг\s*$/i.test(p.displayRatio || '') && p.weighted === true;
    const z = weighed ? { size: 1000, unit: 'g' } : parseSize(p.displayRatio) || parseSize(title);
    if (z?.unit === 'g' && g.unit === 'ml') z.unit = 'ml';                                     // молоко й вершки фасують у грамах
    if (z?.unit === 'pc' && g.unit === 'g' && g.pc) { z.unit = 'g'; z.size *= g.pc; z.pieces = z.size / g.pc; }           // авокадо продають поштучно
    if (!z || z.unit !== g.unit || (!weighed && (z.size < lo || z.size > hi))) return [];
    return [{ title, price, size: z.size, weighed, ...(z.pieces && { pieces: z.pieces }), slug: p.slug }];
  }).sort((a, b) => a.price / a.size - b.price / b.size)[0];
}

async function search(q, tries = 2) {
  try { return await request(q); } catch (e) { if (tries < 1) throw e; await new Promise(r => setTimeout(r, 1500)); return search(q, tries - 1); }
}
async function request(q) {
  const u = new URL(API); for (const [k, x] of Object.entries({ limit: 60, offset: 0, deliveryType: 'DeliveryHome', includeChildCategories: true, inStock: true, search: q })) u.searchParams.set(k, x);
  const r = await fetch(u, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`Сільпо відповів ${r.status}`);
  return (await r.json()).items || [];
}

export async function syncPrices() {
  const items = {}, missing = [];
  const queue = Object.entries(ING);
  await Promise.all(Array.from({ length: 4 }, async () => { // чотири запити одночасно
    for (let e; (e = queue.shift());) {
      const [id, g] = e, x = pick(g, await search(g.find.q));
      if (x) items[id] = x; else missing.push(id);
      await new Promise(r => setTimeout(r, 150));
    }
  }));
  const found = Object.keys(items).length;
  if (found < Object.keys(ING).length / 2) throw new Error(`знайдено лише ${found} товарів`);
  await writeFile(PRICES + '.tmp', JSON.stringify({ updatedAt: new Date().toISOString(), branch: BRANCH, items }, null, 1)); await rename(PRICES + '.tmp', PRICES);
  return { found, missing, items };
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const r = await syncPrices();
  for (const [id, x] of Object.entries(r.items)) console.log(id.padEnd(13), String(x.price).padStart(8), String(x.size).padStart(5), x.weighed ? 'вага' : '    ', x.title);
  console.log('Без ціни:', r.missing.join(', ') || 'немає');
}
