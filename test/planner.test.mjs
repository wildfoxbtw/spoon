import { ABOUT } from '../public/about.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { ING, RECIPES } from '../public/data.js';
import { rescale, dayKcal, measure, carry, trips, build, basket, buy, byId, allergensOf, fits } from '../public/planner.js';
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
test('приховані страви не повертаються в меню', () => { const first = build(base, prices, 0, 9).cooks.map(c => c.r); for (let s = 1; s < 8; s++) assert.ok(build({ ...base, blocked: first }, prices, 0, s).cooks.every(c => !first.includes(c.r))); });
test('залишки: куплене мінус приготоване переходить далі', () => {
  const p = build(base, prices, 0, 3), ticks = trips(p.cooks, p.slots, base.have, prices, 7).flatMap(t => t.rows.flatMap(r => r.keys));
  assert.deepEqual(carry(p, [], base.have, prices, 7, 100), {}, 'нічого не позначено — нічого не лишилось');
  const left = carry(p, ticks, base.have, prices, 7, 100), all = carry(p, ticks, base.have, prices, 0, 100);
  assert.ok(Object.keys(left).length > 0);
  for (const i in left) assert.ok(all[i].q >= left[i].q, i);
});
test('залишки зменшують кошик і не дублюються в походах', () => {
  const p = build(base, prices, 0, 3), full = basket(p.cooks, base.have, prices), stock = Object.fromEntries(full.rows.map(r => [r.id, 1e6]));
  assert.equal(basket(p.cooks, base.have, prices, stock).total, 0);
  for (const n of [1, 3, 7]) assert.equal(trips(p.cooks, p.slots, base.have, prices, n, stock).flatMap(t => t.rows).length, 0);
});
test('зіпсовне не переноситься надовго', () => { const plan = { cooks: [{ r: 'oatbowl', por: 1 }], slots: [{ day: 0, k: 0 }], stock: { chicken: { q: 300, at: 90 }, rice: { q: 300, at: 90 } } }; assert.deepEqual(Object.keys(carry(plan, [], [], prices, 7, 100)), ['rice']); });
test('без супів: перших страв у меню немає, а карі й чилі лишаються', () => { const a = { ...base, dislikes: ['dish:soup'] }; for (let s = 1; s < 10; s++) assert.ok(build(a, prices, 0, s).cooks.every(c => !byId[c.r].soup)); assert.equal(RECIPES.filter(r => r.soup).length, 6); assert.ok(fits(byId.curry, a)); assert.ok(!fits(byId.borsch, a)); });
test('крупи й цукор мають міру в склянках або ложках', () => { const m = (i, g) => measure(i, g).replace(/\u00a0/g, ' '); assert.equal(m('buckwheat', 140), '⅔ скл.'); assert.equal(m('rice', 110), '½ скл.'); assert.equal(m('sugar', 20), '1 ст. л.'); assert.equal(m('sugar', 10), '1 ч. л.'); assert.equal(m('oats', 120), '1¼ скл.'); assert.equal(measure('potato', 500), ''); });
test('ціль по калоріях зсуває меню в її бік', () => {
  const a = { ...base, meals: ['breakfast', 'lunch', 'dinner'], budget: 10000 };
  const avg = goal => { let sum = 0, n = 0; for (let s = 1; s < 6; s++) { const p = build({ ...a, kcal: goal }, prices, 0, s); for (const d of Object.values(dayKcal(p.slots, p.cooks, goal, p.scale))) { sum += d.kcal; n++; } } return sum / n; };
  assert.ok(avg(2500) > avg(1200) + 200, `${avg(2500)} / ${avg(1200)}`);
});
test('порції під ціль потрапляють і в кошик, без цілі все як було', () => {
  const a = { ...base, meals: ['breakfast', 'lunch', 'dinner'], budget: 10000 };
  assert.equal(build(a, prices, 0, 2).scale, 1);
  const p = build({ ...a, kcal: 2500 }, prices, 0, 2);
  assert.ok(p.scale > 1.2);
  p.cooks.forEach((c, k) => { const n = p.slots.filter(s => s.k === k).length; assert.ok(Math.abs(c.por - (2 * p.scale + .6) * n) < 1e-6); });
});
test('зміна цілі перераховує порції тих самих страв і повертається назад', () => {
  const a = { ...base, meals: ['breakfast', 'dinner'], budget: 10000 }, p = build(a, prices, 0, 4);
  const up = rescale(p, { ...a, kcal: 2500 });
  assert.ok(up.scale > 1.2);
  assert.deepEqual(up.cooks.map(c => c.r), p.cooks.map(c => c.r));
  assert.ok(up.cooks.every((c, k) => c.por > p.cooks[k].por));
  for (const off of [{ ...a, kcal: 0 }, { ...a, kcal: 2500, fit: false }]) { const back = rescale({ ...p, ...up }, off); assert.equal(back.scale, 1); back.cooks.forEach((c, k) => assert.ok(Math.abs(c.por - p.cooks[k].por) < 1e-6)); }
});
test('кожна страва має опис: кухня, смак, аромат', () => {
  assert.deepEqual(Object.keys(ABOUT).sort(), RECIPES.map(r => r.id).sort());
  for (const x of Object.values(ABOUT)) assert.ok(x.length === 4 && x.every(t => t.length > 2));
});
