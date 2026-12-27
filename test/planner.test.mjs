import test from 'node:test';
import assert from 'node:assert/strict';
import { ING, RECIPES } from '../public/data.js';
import { trips, build, basket, buy, byId, allergensOf, fits } from '../public/planner.js';
import { parseSize, pick } from '../scripts/sync-prices.mjs';

// Умовні ціни, лише для тестів
const prices = Object.fromEntries(Object.entries(ING).map(([k, g]) => [k, { price: g.cat === 'meat' ? 150 : 50, size: g.unit === 'pc' ? 10 : g.find.pack[0] }]));
const base = { breakfastDays: [0, 1, 2, 3, 4, 5, 6], adults: 2, kids: 1, meals: ['lunch', 'dinner'], lunchDays: [0, 1, 2, 3, 4, 5, 6], boxDays: [0, 1, 2, 3, 4], budget: 6000, moods: [], diets: ['all'], dislikes: [], allergies: [], have: ['salt', 'oil'], gear: ['hob', 'oven'], saved: [] };

test('усі інгредієнти страв існують', () => { for (const r of RECIPES) for (const i in r.ing) assert.ok(ING[i], `${r.id}: ${i}`); });
test('тиждень заповнено на всі прийоми', () => { for (let s = 0; s < 7; s++) assert.equal(build(base, prices, s, s).slots.length, 14); });
test('готую наперед: дві вечері з одного приготування', () => { const p = build({ ...base, meals: ['prep'] }, prices, 0, 3); assert.equal(p.slots.length, 7); assert.equal(p.cooks.length, 4); assert.ok(Math.abs(p.cooks[0].por - 5.2) < 1e-9); assert.ok(p.slots.filter(s => s.left).every(s => byId[p.cooks[s.k].r].lo)); });
test('порції збігаються з кількістю подач', () => { const p = build(base, prices, 0, 5); p.cooks.forEach((c, k) => assert.ok(Math.abs(c.por - 2.6 * p.slots.filter(s => s.k === k).length) < 1e-9)); });
test('алергени й «не їм» не потрапляють у меню', () => { for (let s = 1; s < 12; s++) { const a = { ...base, allergies: ['dairy', 'fish'], dislikes: ['mushroom', 'tag:pork'] }; for (const c of build(a, prices, 0, s).cooks) { const t = allergensOf(byId[c.r]); assert.ok(!['dairy', 'fish', 'pork'].some(x => t.has(x))); assert.ok(!('mushroom' in byId[c.r].ing)); } } });
test('веганське меню складається', () => { const p = build({ ...base, diets: ['vegan'] }, prices, 0, 2); assert.equal(p.slots.length, 14); });
test('бюджет впливає на кошик', () => { const lo = basket(build({ ...base, budget: 1500 }, prices, 0, 1).cooks, base.have, prices).total, hi = basket(build(base, prices, 0, 1).cooks, base.have, prices).total; assert.ok(lo < hi); assert.ok(hi <= 6000); });
test('без техніки меню порожнє, але не падає', () => { const p = build({ ...base, gear: [] }, prices, 0, 1); assert.deepEqual(p.cooks, []); assert.ok(p.empty.includes('dinner')); });
test('страва без відповідної техніки не підходить', () => assert.equal(fits(byId.lentilsoup, base), false));
test('купуємо цілими упаковками, вагове — по 50 г', () => { assert.equal(buy('rice', 1100, { price: 60, size: 1000 }).cost, 120); assert.equal(buy('rice', 900, { price: 60, size: 1000 }).cost, 60); assert.equal(buy('potato', 520, { price: 20, size: 1000, weighed: true }).cost, 11); });
test('розбір фасовки', () => { assert.deepEqual(parseSize('1,5 л'), { size: 1500, unit: 'ml' }); assert.deepEqual(parseSize('500г'), { size: 500, unit: 'g' }); assert.deepEqual(parseSize('4*125г'), { size: 500, unit: 'g' }); assert.deepEqual(parseSize('10шт'), { size: 10, unit: 'pc' }); });
test('підбір товару: відсіює чуже, бере найдешевше за одиницю', () => { const p = pick(ING.rice, [{ title: 'Локшина рисова', price: 1, displayRatio: '1кг' }, { title: 'Рис довгозернистий А', price: 70, displayRatio: '1кг' }, { title: 'Рис довгозернистий Б', price: 50, displayRatio: '800г' }]); assert.equal(p.title, 'Рис довгозернистий Б'); });
test('сніданки: щодня, швидкі (крім обраних довших), з урахуванням дієти', () => { const a = { ...base, meals: ['breakfast', 'dinner'], breakfastDays: [0, 1, 2, 3, 4, 5, 6] }; for (const diets of [['all'], ['vegan'], ['gf'], ['lowcarb']]) { const p = build({ ...a, diets }, prices, 0, 4), bf = p.slots.filter(s => s.meal === 'breakfast'); assert.equal(bf.length, 7, diets[0]); assert.ok(bf.every(s => byId[p.cooks[s.k].r].time <= 12), diets[0]); } });
test('кожна страва має покрокову інструкцію', () => { for (const r of RECIPES) assert.ok(r.steps.length >= 4, r.id); });
test('похід один — той самий кошик, що й на весь тиждень', () => { const p = build(base, prices, 0, 7), [t] = trips(p.cooks, p.slots, base.have, prices, 1); assert.ok(Math.abs(t.total - basket(p.cooks, base.have, prices).total) < 1e-6); });
test('поділ по днях нічого не губить і не подвоює', () => {
  for (let seed = 1; seed < 8; seed++) {
    const p = build(base, prices, 0, seed), all = trips(p.cooks, p.slots, base.have, prices, 1)[0];
    for (const n of [2, 3, 7]) {
      const rows = trips(p.cooks, p.slots, base.have, prices, n).flatMap(t => t.rows);
      assert.deepEqual(rows.flatMap(r => r.keys).sort(), all.rows.flatMap(r => r.keys).sort());
      for (const w of all.rows) { const mine = rows.filter(r => r.id === w.id); assert.ok(Math.abs(mine.reduce((s, r) => s + r.need, 0) - w.need) < 1e-6); if (w.packs) { const packs = mine.reduce((s, r) => s + r.packs, 0); assert.ok(Math.abs(packs - w.packs) <= 1, `${w.id}: ${packs} проти ${w.packs}`); } }
    }
  }
});
