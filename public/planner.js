import { ING, RECIPES } from './data.js';

export const byId = Object.fromEntries(RECIPES.map(r => [r.id, r]));
export const KID = 0.6; // дитяча порція відносно дорослої
export const portions = a => a.adults + a.kids * KID;

const tagsOf = r => new Set(Object.keys(r.ing).flatMap(i => ING[i].tags));
export function macros(r) {
  const m = { kcal: 0, p: 0, f: 0, c: 0 };
  for (const [i, q] of Object.entries(r.ing)) {
    const k = ING[i].unit === 'pc' ? q : q / 100, n = ING[i].n;
    m.kcal += n[0] * k; m.p += n[1] * k; m.f += n[2] * k; m.c += n[3] * k;
  }
  return m;
}
const T = Object.fromEntries(RECIPES.map(r => [r.id, tagsOf(r)]));
const M = Object.fromEntries(RECIPES.map(r => [r.id, macros(r)]));
export const allergensOf = r => T[r.id];

const has = (t, ...x) => x.some(k => t.has(k));
const DIET = {
  all: () => true,
  vegetarian: t => !has(t, 'meat', 'fish', 'shellfish'),
  vegan: t => !has(t, 'meat', 'fish', 'shellfish', 'dairy', 'egg', 'animal'),
  pesc: t => !has(t, 'meat'),
  gf: t => !has(t, 'gluten'),
  df: t => !has(t, 'dairy'),
  lowcarb: (t, m) => m.c <= 30,
  protein: (t, m) => m.p >= 25,
};

// яку частину денної норми зазвичай дає кожен прийом їжі
const KCAL_SHARE = { breakfast: .25, lunch: .35, box: .35, dinner: .35 };

/**
 * Калорії за днями на одну дорослу порцію (scale — у скільки разів змінено порцію): kcal — з меню, target — частка денної цілі,
 * що припадає на заплановані цього дня прийоми їжі.
 */
export function dayKcal(slots, cooks, goal = 0, scale = 1) {
  const days = {};
  for (const s of slots) (days[s.day] ||= []).push(s);
  return Object.fromEntries(Object.entries(days).map(([d, ss]) => {
    const meals = ss.map(s => s.meal);
    // ланчбокс поряд з обідом — це перекус, а не ще один повноцінний прийом
    const share = meals.reduce((sum, m) => sum + (m === 'box' && meals.includes('lunch') ? .15 : KCAL_SHARE[m]), 0);
    return [d, { kcal: ss.reduce((sum, s) => sum + M[cooks[s.k].r].kcal * scale, 0), target: goal * Math.min(1, share) }];
  }));
}

/** У скільки разів змінити дорослу порцію, щоб тиждень у середньому відповідав цілі (0,75–2). */
function kcalScale(slots, cooks, goal) {
  if (!goal) return 1;
  const days = Object.values(dayKcal(slots, cooks, goal)), sum = k => days.reduce((s, d) => s + d[k], 0);
  return Math.round(Math.min(2, Math.max(.75, sum('target') / sum('kcal'))) * 20) / 20;
}
/** Порції на приготування з урахуванням дорослої порції; дитячі не змінюються. */
const scaled = (a, por, f) => por * (a.adults * f + a.kids * KID) / portions(a);

const scaleFor = (a, slots, cooks) => a.fit === false ? 1 : kcalScale(slots, cooks, a.kcal);

/** Ті самі страви з порціями під поточну ціль. Повертає нові { cooks, scale }. */
export function rescale(plan, a) {
  const base = plan.cooks.map(c => ({ ...c, por: c.por * portions(a) / (a.adults * (plan.scale || 1) + a.kids * KID) }));
  const scale = scaleFor(a, plan.slots, base);
  return { cooks: base.map(c => ({ ...c, por: scaled(a, c.por, scale) })), scale };
}

/** Чи підходить страва під відповіді (жорсткі правила: дієта, алергії, «не їм», техніка). */
export function fits(r, a) {
  const t = T[r.id], m = M[r.id];
  return !(a.blocked || []).includes(r.id)
    && a.diets.every(d => DIET[d](t, m))
    && !a.allergies.some(x => t.has(x))
    && !a.dislikes.some(x => x === 'dish:soup' ? r.soup : x.startsWith('tag:') ? t.has(x.slice(4)) : x in r.ing)
    && r.need.every(any => any.some(g => a.gear.includes(g)));
}

/** Скільки купити й скільки це коштує. price — запис із prices.json або undefined. */
export function buy(id, need, price) {
  if (!price) return { need, cost: 0, unknown: true };
  if (price.weighed) { // ваговий товар: округлюємо до 50 г
    const g = Math.max(50, Math.ceil(need / 50) * 50);
    return { need, get: g, packs: 0, cost: price.price * g / price.size };
  }
  const packs = Math.max(1, Math.ceil(need / price.size - 0.02));
  return { need, packs, get: packs * price.size, cost: packs * price.price };
}

/** Потреба в інгредієнтах за всіма приготуваннями плану. */
export function needs(cooks) {
  const n = {};
  for (const c of cooks) for (const [i, q] of Object.entries(byId[c.r].ing)) n[i] = (n[i] || 0) + q * c.por;
  return n;
}
export function basket(cooks, have, prices, stock = {}) {
  const n = needs(cooks), rows = [];
  let total = 0, unknown = 0;
  for (const i in n) {
    const own = have.includes(i), left = stock[i] || 0;
    if (!own && n[i] <= left + 1e-6) { rows.push({ id: i, own, pantry: true, need: n[i], cost: 0 }); continue; }
    const b = { ...buy(i, n[i] - (own ? 0 : left), prices[i]), need: n[i] };
    if (!own) { total += b.cost; if (b.unknown) unknown++; }
    rows.push({ id: i, own, ...b });
  }
  return { rows, total, unknown };
}

/** На скільки походів у магазин ділимо тиждень: дні 0..6 від початку плану. */
export const SPLITS = { 1: [[0, 1, 2, 3, 4, 5, 6]], 2: [[0, 1, 2, 3], [4, 5, 6]], 3: [[0, 1, 2], [3, 4], [5, 6]], 7: [[0], [1], [2], [3], [4], [5], [6]] };

/**
 * Список покупок по походах. Продукт купуємо перед днем, коли з нього вперше готують;
 * залишок упаковки переходить на наступні дні. keys — «продукт#день» усіх днів, які покриває рядок.
 */
export function trips(cooks, slots, have, prices, split = 1, pantry = {}) {
  const day = cooks.map((_, k) => Math.min(...slots.filter(s => s.k === k).map(s => s.day))); // день приготування
  const stock = { ...pantry }, last = {};
  return SPLITS[split].map(days => {
    const need = {}, on = {};
    cooks.forEach((c, k) => {
      if (!days.includes(day[k])) return;
      for (const [i, q] of Object.entries(byId[c.r].ing)) { if (have.includes(i)) continue; need[i] = (need[i] || 0) + q * c.por; (on[i] ||= new Set()).add(day[k]); }
    });
    const rows = [];
    for (const i in need) {
      const keys = [...on[i]].map(d => `${i}#${d}`);
      if (need[i] <= (stock[i] || 0) + 1e-6) { // вистачає залишку: з минулих тижнів або з попередньої покупки
        stock[i] -= need[i]; if (last[i]) { last[i].need += need[i]; last[i].keys.push(...keys); } continue;
      }
      const had = last[i] ? 0 : stock[i] || 0, b = buy(i, need[i] - (stock[i] || 0), prices[i]), row = { id: i, ...b, need: need[i], had, keys };
      if (!b.unknown) { stock[i] = Math.max(0, (stock[i] || 0) + b.get - need[i]); last[i] = row; }
      rows.push(row);
    }
    return { days, rows };
  }).map(t => ({ ...t, total: t.rows.reduce((s, r) => s + r.cost, 0) }));
}

// скільки днів залишок ще придатний
const SHELF = { meat: 3, bread: 4, veg: 10, dairy: 10, frozen: 60, dry: 365, cans: 365, basic: 365 };

/** Залишки як { продукт: кількість }. */
export const amounts = stock => Object.fromEntries(Object.entries(stock || {}).map(([i, x]) => [i, x.q]));

/**
 * Що лишиться вдома після плану: старі залишки + куплене (позначене) − те, що вже приготували.
 * elapsed — скільки днів минуло від початку плану, now — номер сьогоднішнього дня.
 */
export function carry(plan, ticks, have, prices, elapsed, now) {
  if (!plan?.cooks?.length) return plan?.stock || {};
  const got = {}, used = {}, out = {};
  for (const t of trips(plan.cooks, plan.slots, have, prices, 7, amounts(plan.stock)))
    for (const r of t.rows) if (r.get && ticks.includes(r.keys[0])) got[r.id] = (got[r.id] || 0) + r.get;
  plan.cooks.forEach((c, k) => {
    const day = Math.min(...plan.slots.filter(s => s.k === k).map(s => s.day));
    if (elapsed >= 6 || day < elapsed) for (const [i, q] of Object.entries(byId[c.r].ing)) used[i] = (used[i] || 0) + q * c.por;
  });
  for (const i of new Set([...Object.keys(plan.stock || {}), ...Object.keys(got)])) {
    if (have.includes(i)) continue;
    const q = (plan.stock?.[i]?.q || 0) + (got[i] || 0) - (used[i] || 0), at = got[i] ? now - elapsed : plan.stock[i].at;
    if (q >= (ING[i].unit === 'pc' ? 1 : 10) && now - at <= SHELF[ING[i].cat]) out[i] = { q: Math.round(q * 10) / 10, at };
  }
  return out;
}

// грамів у склянці (250 мл) та в столовій ложці з невеликою гіркою
const VOLUME = { buckwheat: [210, 25], rice: [230, 25], bulgur: [230, 20], lentil: [220, 25], oats: [90, 12], sugar: [200, 25] };
const CUPS = [[1 / 4, '¼'], [1 / 3, '⅓'], [1 / 2, '½'], [2 / 3, '⅔'], [3 / 4, '¾'], [1, '1']];
const half = x => String(Math.round(x * 2) / 2).replace('.', ',');

/** Міра для круп і цукру: склянки, а для малих кількостей — ложки. Для решти продуктів — порожній рядок. */
export function measure(id, grams) {
  if (!VOLUME[id]) return '';
  const [cup, spoon] = VOLUME[id], cups = grams / cup;
  if (cups < .23) return grams < spoon * .75 ? `${Math.max(1, Math.round(grams / (spoon / 3)))}\u00a0ч.\u00a0л.` : `${half(grams / spoon)}\u00a0ст.\u00a0л.`;
  if (cups > 1.1) { const n = Math.round(cups * 4) / 4, whole = Math.floor(n), rest = { .25: '¼', .5: '½', .75: '¾' }[n - whole] || ''; return `${whole}${rest}\u00a0скл.`; }
  return `${CUPS.reduce((a, b) => Math.abs(b[0] - cups) < Math.abs(a[0] - cups) ? b : a)[1]}\u00a0скл.`;
}

function rng(seed) { return () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** Скелет тижня: які страви обирати, а де — залишки. Дні 0..6 від сьогодні; wd(d) — день тижня, пн = 0. */
function skeleton(a, start, pool) {
  const P = portions(a), slots = [], picks = [], on = m => a.meals.includes(m);
  const dinner = on('dinner') || on('prep'), prep = on('prep');
  const add = (day, meal, kind, por) => { const p = { day, meal, kind, por, needLo: false }; p.k = picks.push(p) - 1; slots.push({ day, meal, k: p.k, left: false }); return p; };
  const din = {}, loPool = pool.d.some(r => r.lo);
  for (let d = 0; d < 7; d++) {
    const wd = (start + d) % 7;
    if (on('breakfast') && a.breakfastDays.includes(wd)) add(d, 'breakfast', 's', P);
    for (const [m, days, kind] of [['lunch', a.lunchDays, 'l'], ['box', a.boxDays, 'b']]) {
      if (!on(m) || !days.includes(wd)) continue;
      const prev = din[d - 1];
      // через день обід — це вчорашня вечеря: варимо її на дві подачі
      if (!prep && prev && d % 2 && loPool && !prev.needLo) { prev.needLo = true; prev.por += P; slots.push({ day: d, meal: m, k: prev.k, left: true }); }
      else add(d, m, kind, P);
    }
    if (dinner) {
      if (prep && d % 2 && loPool) { const q = din[d - 1]; slots.push({ day: d, meal: 'dinner', k: q.k, left: true }); din[d] = q; }
      else { din[d] = add(d, 'dinner', 'd', prep && loPool && d < 6 ? P * 2 : P); if (prep && loPool && d < 6) din[d].needLo = true; }
    }
  }
  return { slots, picks };
}

export function pools(a) {
  const ok = RECIPES.filter(r => fits(r, a));
  return { s: ok.filter(r => r.s), d: ok.filter(r => r.d), l: ok.filter(r => r.l), b: ok.filter(r => r.b) };
}

/**
 * Збирає тиждень. Повертає { slots, cooks, empty }.
 * cooks[k] = { r: id страви, por: порцій }, slots = { day, meal, k, left }.
 */
export function build(a, prices, start, seed = 1, stock = {}) {
  const pool = pools(a), rand = rng(seed), { slots, picks } = skeleton(a, start, pool);
  const opts = picks.map(p => p.kind !== 'd' ? pool[p.kind] : p.needLo ? pool.d.filter(r => r.lo) : pool.d);
  const empty = [...new Set(picks.filter((p, k) => !opts[k].length).map(p => p.meal))];
  if (!picks.length || empty.length) return { slots: [], cooks: [], empty };

  const like = {}; // уподобання + дрібний шум, щоб тижні відрізнялися
  for (const r of RECIPES) like[r.id] = a.moods.filter(m => r.moods.includes(m)).length * 2 + rand() * 2
    + Math.min(3, Object.keys(r.ing).filter(i => a.have.includes(i) && ING[i].cat !== 'basic').length * .7)
    + ((a.saved || []).includes(r.id) ? 1.5 : 0)
    + Math.min(2, Object.keys(r.ing).filter(i => stock[i] && ING[i].cat !== 'basic').length * .7); // доїсти залишки
  const main = r => ['pork', 'beef', 'chicken', 'turkey', 'fish', 'shellfish', 'tofu'].find(t => T[r.id].has(t));

  const score = ids => {
    let s = 0; const seen = {};
    ids.forEach((r, k) => { s += like[r.id]; seen[r.id] = (seen[r.id] || 0) + 1; if (seen[r.id] > 1) s -= 6 * (seen[r.id] - 1); const m = main(r); if (k && m && m === main(ids[k - 1])) s -= 1; });
    const cooks = ids.map((r, k) => ({ r: r.id, por: picks[k].por })), f = scaleFor(a, slots, cooks);
    const { total } = basket(cooks.map(c => ({ ...c, por: scaled(a, c.por, f) })), a.have, prices, stock);
    if (a.kcal) for (const day of Object.values(dayKcal(slots, cooks, a.kcal, f))) s -= Math.abs(day.kcal - day.target) / day.target * 8;
    const over = Math.max(0, total - a.budget);
    return s - over / a.budget * 150 - (over > 0 ? 5 : 0) - total / a.budget * 2;
  };
  const any = l => l[Math.floor(rand() * l.length)];
  let best, bestS = -1e9;
  for (let run = 0; run < 4; run++) {
    let cur = opts.map(any), s = score(cur);
    for (let i = 0; i < 700; i++) {
      const k = Math.floor(rand() * cur.length), next = cur.slice(); next[k] = any(opts[k]);
      const n = score(next), temp = 3 * (1 - i / 700) + .01;
      if (n > s || rand() < Math.exp((n - s) / temp)) { cur = next; s = n; }
      if (s > bestS) { bestS = s; best = cur; }
    }
  }
  const cooks = best.map((r, k) => ({ r: r.id, por: picks[k].por, kind: picks[k].kind, lo: picks[k].needLo })), scale = scaleFor(a, slots, cooks);
  return { slots, cooks: cooks.map(c => ({ ...c, por: scaled(a, c.por, scale) })), scale, empty: [] };
}

/** Варіанти заміни для приготування k з різницею у вартості кошика. */
export function swaps(plan, k, a, prices) {
  const c = plan.cooks[k], stock = amounts(plan.stock), now = basket(plan.cooks, a.have, prices, stock).total, used = new Set(plan.cooks.map(x => x.r));
  return pools(a)[c.kind].filter(r => !used.has(r.id) && (!c.lo || r.lo)).map(r => ({
    r, diff: basket(plan.cooks.map((x, j) => j === k ? { ...x, r: r.id } : x), a.have, prices, stock).total - now,
    m: a.moods.filter(m => r.moods.includes(m)).length,
  })).sort((x, y) => y.m - x.m || x.diff - y.diff);
}
