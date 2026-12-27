import { ABOUT } from './about.js';
import { ING, RECIPES, CATS, MOODS, DIETS, ALLERGENS, DISLIKES, GEAR } from './data.js';
import { byId, build, basket, trips, carry, amounts, measure, dayKcal, rescale, buy, macros, swaps, portions, fits } from './planner.js';
import { dish, table, kitchen, cart } from './art.js';

// ——— Telegram
const tg = window.Telegram?.WebApp, inTg = !!tg?.initData, v = n => inTg && tg.isVersionAtLeast(n);
if (inTg) {
  tg.ready(); tg.expand();
  if (v('7.7')) tg.disableVerticalSwipes();
  const paint = () => {
    document.documentElement.dataset.theme = tg.colorScheme;
    const s = tg.safeAreaInset || {}, c = tg.contentSafeAreaInset || {}, st = document.documentElement.style;
    st.setProperty('--top', (s.top || 0) + (c.top || 0) + 'px'); st.setProperty('--bot', (s.bottom || 0) + 'px');
  };
  paint(); ['themeChanged', 'safeAreaChanged', 'contentSafeAreaChanged'].forEach(e => tg.onEvent(e, paint));
  if (v('6.1')) tg.BackButton.onClick(() => back());
}
const buzz = () => v('6.1') && tg.HapticFeedback.selectionChanged();
const nativeBack = v('6.1');

// ——— стан
const KEY = 'lozhka1', todayIso = () => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(x => String(x).padStart(2, '0')).join('-'); };
const fresh = () => ({ t: 0, step: 0, tab: 'plan', done: false, a: { adults: 2, kids: 0, meals: ['dinner'], breakfastDays: [0, 1, 2, 3, 4, 5, 6], lunchDays: [0, 1, 2, 3, 4, 5, 6], boxDays: [0, 1, 2, 3, 4], budget: 0, moods: ['quick', 'family'], diets: ['all'], dislikes: [], allergies: [], have: ['salt', 'oil', 'blackpepper', 'sugar'], gear: ['hob', 'oven', 'microwave'], saved: [], blocked: [], kcal: 0, fit: true }, plan: null, ticks: [], own: [] });
const migrate = x => ({ ...x, a: { ...fresh().a, ...x.a }, ticks: (x.ticks || []).flatMap(t => t.includes('#') ? t : [0, 1, 2, 3, 4, 5, 6].map(d => t + '#' + d)) });
let ask = null; // вікно підтвердження: { title, text, yes, no, run, cancel }
let S = fresh(), P = { items: {} }, sheet = null, sheetArg = null, msg = '';
const restored = x => { if (x.undo) { x.a = x.undo; delete x.undo; } return migrate(x); };
try { const x = JSON.parse(localStorage.getItem(KEY)); if (x?.a) S = restored(x); } catch {}

const cloud = v('6.9') ? tg.CloudStorage : null; let cloudT;
function save() {
  S.t = Date.now(); const j = JSON.stringify(S);
  try { localStorage.setItem(KEY, j); } catch {}
  if (!cloud) return;
  clearTimeout(cloudT); cloudT = setTimeout(() => { // одне значення CloudStorage — до 4096 символів
    const parts = j.match(/[\s\S]{1,1300}/g); parts.forEach((x, i) => cloud.setItem('s' + i, x)); cloud.setItem('n', String(parts.length));
  }, 800);
}
function loadCloud() {
  cloud?.getItem('n', (e, n) => { if (e || !+n) return;
    const keys = Array.from({ length: +n }, (_, i) => 's' + i);
    cloud.getItems(keys, (e2, r) => { try { const x = JSON.parse(keys.map(k => r[k]).join('')); if (x.a && x.t > S.t) { S = restored(x); render(); } } catch {} }); });
}

// ——— формат
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const uah = n => Math.round(n).toLocaleString('uk-UA').replace(/\s/g, '\u00a0') + '\u00a0₴';
const plural = (n, a, b, c) => { const m = n % 10, h = n % 100; return n + '\u00a0' + (m === 1 && h !== 11 ? a : m > 1 && m < 5 && (h < 12 || h > 14) ? b : c); };
const WD = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'];
const ORDER = ['breakfast', 'lunch', 'box', 'dinner'];
const MEAL = { breakfast: 'Сніданок', lunch: 'Обід', box: 'Ланчбокс', dinner: 'Вечеря' };
const date = (iso, add = 0) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d + add); };
function qty(id, q) {
  const g = ING[id];
  if (g.unit === 'pc') return String(Math.ceil(q * 2) / 2).replace('.', ',') + '\u00a0шт';
  if (g.cat === 'basic' && q < 6 && !['flour', 'sugar', 'oil', 'oliveoil'].includes(id)) return q < 2 ? 'дрібка' : '½\u00a0ч. л.';
  if (id === 'garlic') return plural(Math.max(1, Math.round(q / 5)), 'зубчик', 'зубчики', 'зубчиків');
  const u = g.unit === 'ml' ? ['мл', 'л'] : ['г', 'кг'], big = q >= 1000, w = big ? String(Math.round(q / 100) / 10).replace('.', ',') : Math.max(1, Math.round(q / 5) * 5);
  const pc = g.pc ? Math.round(q / g.pc * 2) / 2 : 0;
  return w + '\u00a0' + u[+big] + (pc >= .5 ? ` (≈${String(pc).replace('.', ',')}\u00a0шт)` : '');
}
// у рецептах до грамів додаємо склянки чи ложки
const rqty = (id, q) => { const m = measure(id, q); return qty(id, q) + (m ? ` (≈${m})` : ''); };
const pricedAt = () => P.updatedAt ? new Date(P.updatedAt).toLocaleDateString('uk-UA', { day: 'numeric', month: 'long' }) : '';
const bask = () => basket(S.plan.cooks, S.a.have, P.items, amounts(S.plan.stock));
const shop = (split = S.split || 1) => trips(S.plan.cooks, S.plan.slots, S.a.have, P.items, split, amounts(S.plan.stock));
const bought = r => r.keys.every(k => S.ticks.includes(k));
let tripSel = null; // обраний похід; null — перший із незакупленим
const current = list => tripSel ?? Math.max(0, list.findIndex(t => t.rows.some(r => !bought(r))));
const cookCost = c => Object.entries(byId[c.r].ing).reduce((s, [i, q]) => { const p = P.items[i]; return s + (p ? p.price * q * c.por / p.size : 0); }, 0);

const IC = { back: 'M15 5l-7 7 7 7', x: 'M6 6l12 12M18 6L6 18', save: 'M6 4h12v16l-6-4-6 4z', swap: 'M4 8h14l-4-4M20 16H6l4 4', share: 'M12 15V4M8 8l4-4 4 4M5 13v7h14v-7', plan: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4', list: 'M3 5h3l2 11h10l2-8H7M9 20h.01M17 20h.01', look: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14M20 20l-4-4', me: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8M4 21c1-5 4-7 8-7s7 2 8 7' };
const ic = k => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${IC[k]}"/></svg>`;
const opt = (act, val, on, e, t, sub = '', cls = '') => `<button class="opt ${cls}" data-act="${act}" data-v="${val}" aria-pressed="${on}">${e ? `<em>${e}</em>` : ''}<span><b>${t}</b>${sub ? `<small>${sub}</small>` : ''}</span></button>`;
const chip = (act, val, on, t) => `<button class="chip" data-act="${act}" data-v="${val}" aria-pressed="${on}">${t}</button>`;

// ——— анкета
const suggested = () => { const on = m => S.a.meals.includes(m), per = (on('dinner') || on('prep') ? 800 : 0) + (on('lunch') || on('box') ? 350 : 0) + (on('breakfast') ? 300 : 0); return Math.min(10000, Math.max(500, Math.round(portions(S.a) * per / 100) * 100)); };
const dayPick = k => `<div class="days">${WD.map((d, i) => opt(k, i, S.a[k].includes(i), '', d)).join('')}</div>`;
const DAYS = [['breakfast', 'breakfastDays', 'сніданок'], ['lunch', 'lunchDays', 'обід'], ['box', 'boxDays', 'ланчбокс']];
const STEPS = [
  { id: 'who', q: 'Кого годуємо?', view: a => `<div class="art">${table(a.adults, a.kids)}</div><div class="stack">${[['adults', 'Дорослі', 'повна порція', 1], ['kids', 'Діти', 'менша порція', 0]].map(([k, t, s, min]) => `<div class="row"><div><h3>${t}</h3><p class="soft">${s}</p></div><div class="stepper"><button data-act="dec" data-v="${k}" aria-label="Менше: ${t}" ${a[k] <= min ? 'disabled' : ''}>−</button><b>${a[k]}</b><button data-act="inc" data-v="${k}" aria-label="Більше: ${t}" ${a[k] >= 6 ? 'disabled' : ''}>+</button></div></div>`).join('')}</div>` },
  { id: 'meals', q: 'Що плануємо?', ok: a => a.meals.length, view: a => `<div class="stack">${[['breakfast', 'Сніданок', 'дуже швидкий, 5–12 хвилин', '🍳'], ['lunch', 'Обід', 'учорашня вечеря або щось швидке', '🥪'], ['dinner', 'Вечеря', 'головна страва щодня', '🍲'], ['box', 'Ланчбокс', 'з собою на роботу чи до школи', '🍱'], ['prep', 'Готую наперед', 'одна вечеря на два дні', '🫙']].map(([k, t, s, e]) => opt('meals', k, a.meals.includes(k), e, t, s, 'wide')).join('')}</div>` },
  { id: 'days', q: a => { const l = DAYS.filter(([m]) => a.meals.includes(m)); return l.length === 1 ? `У які дні ${l[0][2]}?` : 'У які дні?'; }, skip: a => !DAYS.some(([m]) => a.meals.includes(m)), ok: a => DAYS.every(([m, k]) => !a.meals.includes(m) || a[k].length),
    view: a => { const l = DAYS.filter(([m]) => a.meals.includes(m)); return l.map(([m, k]) => (l.length > 1 ? `<h2>${MEAL[m]}</h2>` : '') + dayPick(k)).join(''); } },
  { id: 'budget', q: 'Бюджет на тиждень?', view: a => { if (!a.budget) a.budget = suggested(); return `<div class="budget"><div class="num" id="bnum">${uah(a.budget)}</div><div><input type="range" id="budget" aria-label="Бюджет на тиждень" min="500" max="10000" step="100" value="${a.budget}" style="--p:${(a.budget - 500) / 95}%"><div class="ends soft"><span>500 ₴</span><span>10 000 ₴</span></div></div><p class="soft">Рахуємо цілими упаковками, як на касі.</p></div>`; } },
  { id: 'moods', q: 'Чого хочеться?', view: a => `<div class="grid2">${MOODS.map(([k, t, e]) => opt('moods', k, a.moods.includes(k), e, t)).join('')}</div>` },
  { id: 'diet', q: 'Як ви харчуєтесь?', view: a => `<div class="grid2">${DIETS.map(([k, t, s, e]) => opt('diets', k, a.diets.includes(k), e, t, s)).join('')}</div>` },
  { id: 'dislikes', q: 'Чого ви не їсте?', empty: a => !a.dislikes.length && 'Їм усе', view: a => `<input class="field" id="find" type="search" placeholder="Пошук" aria-label="Пошук продукту"><div class="chips">${DISLIKES.map(([k, t, e]) => chip('dislikes', k, a.dislikes.includes(k), `${e} ${t}`)).join('')}</div><p class="soft">Цих продуктів не буде в жодному меню.</p>` },
  { id: 'allergies', q: 'Є алергії?', view: a => `<div class="grid2">${opt('allergies', '', !a.allergies.length, '👍', 'Немає')}${ALLERGENS.map(([k, t, e]) => opt('allergies', k, a.allergies.includes(k), e, t)).join('')}</div><p class="note">Відбираємо за складом страв. У готових продуктах можливі сліди алергенів, тож перевіряйте етикетку.</p>` },
  { id: 'have', q: 'Що вже є вдома?', empty: a => !a.have.length && 'Пропустити', label: a => `Далі · обрано ${a.have.length}`, view: a => `<input class="field" id="find" type="search" placeholder="Пошук" aria-label="Пошук продукту">${Object.entries(CATS).filter(([c]) => c !== 'own').sort(([x], [y]) => (y === 'basic') - (x === 'basic')).map(([c, t]) => `<section class="stack"><h2>${t}</h2><div class="grid3">${Object.entries(ING).filter(([, g]) => g.cat === c).map(([k, g]) => opt('have', k, a.have.includes(k), g.emoji, g.name)).join('')}</div></section>`).join('')}` },
  { id: 'gear', q: 'Що є на кухні?', ok: a => a.gear.length, view: a => `${kitchen(a.gear, GEAR)}<div class="chips">${Object.entries(GEAR).map(([k, t]) => chip('gear', k, a.gear.includes(k), t)).join('')}</div>`, label: () => 'Скласти меню' },
];
const val = (x, a) => typeof x === 'function' ? x(a) : x;
function quiz() {
  const s = STEPS[S.step - 1], a = S.a, ok = !s.ok || s.ok(a);
  return `<header class="top">${nativeBack ? '' : `<button class="icon" data-act="back" aria-label="Назад">${ic('back')}</button>`}<div class="prog" role="progressbar" aria-valuenow="${S.step}" aria-valuemax="${STEPS.length}" aria-label="Крок"><i style="width:${S.step / STEPS.length * 100}%"></i></div></header><main><h1>${val(s.q, a)}</h1>${s.view(a)}</main><div class="foot"><button class="cta" data-act="next" ${ok ? '' : 'disabled'}>${s.empty?.(a) || s.label?.(a) || 'Далі'}</button></div>`;
}
const logo = '<div class="brand"><svg viewBox="0 0 24 24" width="26" aria-hidden="true"><ellipse cx="12" cy="7" rx="5.5" ry="6.5" fill="#f2b632"/><path d="M12 13V22" stroke="#f2b632" stroke-width="3" stroke-linecap="round"/></svg>Ложка</div>';
const welcome = () => `<main>${logo}<div class="art">${dish(byId.borsch)}</div><h1>Меню на тиждень у межах бюджету</h1><p class="soft">Кілька запитань, і ви маєте сім днів страв та список покупок${pricedAt() ? ` за цінами Сільпо на ${pricedAt()}` : ''}.</p></main><div class="foot"><button class="cta" data-act="next">Почати</button></div>`;

// ——— збирання
function loadSteps() { const a = S.a; return ['Читаємо відповіді', `Рахуємо порції: ${plural(a.adults, 'дорослий', 'дорослих', 'дорослих')}${a.kids ? ` і ${plural(a.kids, 'дитина', 'дитини', 'дітей')}` : ''}`, `Вкладаємося в ${uah(a.budget)}`, 'Складаємо один список покупок']; }
function make(show) {
  const start = todayIso(), go = () => {
    const wd = (date(start).getDay() + 6) % 7, now = Math.floor(Date.now() / 864e5);
    const stock = carry(S.plan, S.ticks, S.a.have, P.items, S.plan ? Math.round((date(start) - date(S.plan.start)) / 864e5) : 0, now);
    const p = build(S.a, P.items, wd, Date.now() & 0xffff, amounts(stock));
    S.plan = { start, slots: p.slots, cooks: p.cooks, scale: p.scale, empty: p.empty, stock }; S.ticks = []; tripSel = null; S.done = true; S.tab = 'plan'; save();
  };
  if (!show) { go(); return render(); }
  document.body.className = 'poster';
  app.innerHTML = `<main>${logo}<h1>Складаємо ваш тиждень</h1><div class="art">${cart()}</div><div class="loadlist" role="status">${loadSteps().map(t => `<div><i>✓</i>${t}</div>`).join('')}</div></main>`;
  scrollTo(0, 0); const li = app.querySelectorAll('.loadlist div');
  li.forEach((el, i) => setTimeout(() => { el.className = 'ok'; if (i === 1) go(); }, 250 + i * 480));
  setTimeout(() => { v('6.1') && tg.HapticFeedback.notificationOccurred('success'); render(); }, 2150);
}

// ——— екрани
const TABS = [['plan', 'Меню'], ['list', 'Покупки'], ['look', 'Страви'], ['me', 'Профіль']];
const tabs = () => `<nav class="tabs">${TABS.map(([k, t]) => `<button data-act="tab" data-v="${k}" ${S.tab === k ? 'aria-current="page"' : ''}>${ic(k)}${t}</button>`).join('')}</nav>`;
const hello = () => { const h = new Date().getHours(), n = tg?.initDataUnsafe?.user?.first_name; return (h < 5 ? 'Доброї ночі' : h < 12 ? 'Доброго ранку' : h < 18 ? 'Добрий день' : 'Добрий вечір') + (n ? ', ' + esc(n) : '') + '!'; };
const badge = r => { const m = macros(r); return m.p >= 30 ? 'багато білка' : r.time <= 20 ? 'швидко' : m.kcal <= 420 ? 'легке' : r.moods.includes('ua') ? 'українське' : ''; };
const unknownNote = n => n ? `<p class="note">Для ${plural(n, 'продукту', 'продуктів', 'продуктів')} ціни немає, тож у сумі їх не враховано.</p>` : '';

const num = n => Math.round(n).toLocaleString('uk-UA');
function kcalLine({ kcal, target }) {
  if (!S.a.kcal) return `<p class="soft">${num(kcal)} ккал за день</p>`;
  const diff = target - kcal, rest = S.a.kcal - target;
  return `<div class="kcal"><p class="soft"><b>${num(kcal)}</b> з ${num(S.a.kcal)} ккал${diff > target * .1 ? ` · бракує ${num(diff)}` : diff < -target * .1 ? ` · на ${num(-diff)} більше` : ' · у межах цілі'}${rest > 50 ? `. Ще ${num(rest)} — на інші прийоми їжі` : ''}</p><div class="meter"><i style="width:${Math.min(100, kcal / S.a.kcal * 100)}%"></i></div></div>`;
}
const times = x => '×' + String(x).replace('.', ',');
/** Ціль змінилась: перераховуємо порції поточного меню. Уже куплене стає запасом, тож у списку лишиться тільки нестача. */
function refit(message) {
  const p = S.plan;
  if (p?.cooks.length) {
    const next = rescale(p, S.a), old = p.scale || 1;
    if (next.scale > old && S.ticks.length) { p.stock = carry(p, S.ticks, S.a.have, P.items, 0, Math.floor(Date.now() / 864e5)); S.ticks = []; }
    Object.assign(p, next); save();
    if (next.scale !== old) return toast(`${message}. Порції ${times(next.scale)}, список покупок оновлено`);
  }
  save(); toast(message);
}
const goalText = () => S.a.kcal ? `Ціль: ${num(S.a.kcal)} ккал на день` : 'Ціль прибрано';
function planView() {
  const p = S.plan, a = S.a;
  if (!p.cooks.length) return `<main><h1>Меню не склалося</h1><p>Під ваші обмеження не знайшлося страв: ${p.empty.map(m => MEAL[m].toLowerCase()).join(', ')}. Послабте дієту, приберіть щось із «не їм» додайте техніку чи поверніть приховані страви в профілі.</p><button class="cta" data-act="edit" data-v="diet">Змінити відповіді</button></main>`;
  const b = bask(), left = a.budget - b.total, need = shop(1)[0].rows, done = need.filter(bought).length, over = left < 0;
  const past = date(p.start, 7) <= date(todayIso());
  const scale = p.scale || 1, kc = dayKcal(p.slots, p.cooks, a.kcal, scale);
  return `<main><section class="hero"><div class="head">${logo}<button class="ghost" style="background:#ffffff24" data-act="again">Інший варіант</button></div><h1>${hello()}</h1><div class="tiles"><button class="tile" data-act="tab" data-v="list"><span class="soft">Покупки</span><b>${done} з ${need.length}</b><div class="bar"><i style="width:${need.length ? done / need.length * 100 : 100}%"></i></div></button><div class="tile"><span class="soft">${over ? 'Понад бюджет' : 'Залишиться'}</span><b>${uah(Math.abs(left))}</b><div class="bar ${over ? 'over' : ''}"><i style="width:${Math.min(100, b.total / a.budget * 100)}%"></i></div></div></div><p class="soft">${scale === 1 ? '' : `Порції ${times(scale)} під ціль · `}Кошик ${uah(b.total)} з ${uah(a.budget)}${pricedAt() ? ` · ціни Сільпо на ${pricedAt()}` : ''}</p></section>
  ${past ? '<p class="note">Цей тиждень уже минув. <button class="ghost" data-act="again">Скласти новий</button></p>' : ''}${over ? `<p class="note bad">Дешевше під ці відповіді не вийшло. Спробуйте «Інший варіант», замініть страву або збільште бюджет.</p>` : ''}${unknownNote(b.unknown)}
  <h2>${plural(p.cooks.length, 'приготування', 'приготування', 'приготувань')} на тиждень</h2>
  ${Array.from({ length: 7 }, (_, d) => { const ss = p.slots.filter(s => s.day === d).sort((x, y) => ORDER.indexOf(x.meal) - ORDER.indexOf(y.meal)); if (!ss.length) return ''; const dt = date(p.start, d); return `<section class="day"><div><span class="soft">${WD[(dt.getDay() + 6) % 7]}</span><b>${dt.getDate()}</b></div><div>${kcalLine(kc[d])}${ss.map(s => { const c = p.cooks[s.k], r = byId[c.r], bd = badge(r); return `<button class="meal" data-act="meal" data-v="${s.k}">${dish(r)}<div><span class="soft">${MEAL[s.meal]}</span> ${!s.left && bd ? `<span class="tag">${bd}</span>` : ''}<b>${r.name}</b><span class="soft">${s.left ? 'уже приготовлено, лише розігріти' : `${r.time} хв · ${uah(cookCost(c))} · ${Math.round(macros(r).kcal * scale)} ккал`}</span></div></button>`; }).join('')}</div></section>`; }).join('')}</main>${tabs()}`;
}

const packText = (id, x) => x.unknown ? 'ціну не знайдено' : P.items[id].pieces ? x.packs * P.items[id].pieces + ' шт' : x.packs ? `${x.packs} × ${P.items[id].size >= 1000 ? String(P.items[id].size / 1000).replace('.', ',') + (ING[id].unit === 'ml' ? ' л' : ' кг') : P.items[id].size + { g: ' г', ml: ' мл', pc: ' шт' }[ING[id].unit]}` : `${x.get >= 1000 ? String(x.get / 1000).replace('.', ',') + ' кг' : x.get + ' г'} на вагу`;
const silpo = (id, name) => P.items[id]?.slug ? 'https://silpo.ua/product/' + encodeURIComponent(P.items[id].slug) : 'https://silpo.ua/search?find=' + encodeURIComponent(name ?? ING[id].find.q);
const link = (href, text) => `<a class="go" href="${href}" target="_blank" rel="noopener">${esc(text)} ↗</a>`;
const dayName = d => { const x = date(S.plan.start, d); return `${WD[(x.getDay() + 6) % 7]} ${x.getDate()}`; };
const span = days => days.length === 1 ? dayName(days[0]) : `${dayName(days[0])} – ${dayName(days.at(-1))}`;
function listView() {
  if (!S.plan?.cooks.length) return planView();
  const split = S.split || 1, list = shop(), at = current(list), trip = list[at];
  const b = bask(), total = list.reduce((s, t) => s + t.total, 0), rest = list.flatMap(t => t.rows).filter(r => !bought(r)).reduce((s, r) => s + r.cost, 0);
  const row = r => { const g = ING[r.id], p = P.items[r.id]; return `<div class="buy"><button class="item" data-act="tick" data-v="${r.id}" aria-pressed="${bought(r)}"><em>${g.emoji}</em><span class="t">${g.name}<small>треба ${qty(r.id, r.need)}${r.had >= 1 ? ` · є ${qty(r.id, r.had)}` : ''}</small></span><span class="p">${r.unknown ? '—' : uah(r.cost)}<small>${packText(r.id, r)}</small></span><i>✓</i></button>${link(silpo(r.id), p ? p.title : 'Знайти в Сільпо')}</div>`; };
  const own = b.rows.filter(r => r.own), left = Object.entries(S.plan.stock || {});
  const cooking = S.plan.cooks.flatMap((c, k) => trip.days.includes(Math.min(...S.plan.slots.filter(s => s.k === k).map(s => s.day))) ? [byId[c.r].name] : []);
  const picker = `<section class="stack"><h2>Купувати</h2><div class="chips">${[[1, 'Усе одразу'], [2, '2 походи'], [3, '3 походи'], [7, 'Щодня']].map(([n, t]) => chip('split', n, split === n, t)).join('')}</div>
  ${split === 1 ? '' : `<div class="scroll">${list.map((t, i) => `<button class="chip trip" data-act="trip" data-v="${i}" aria-pressed="${i === at}"><b>${span(t.days)}</b><small>${!t.rows.length ? 'нічого не треба' : t.rows.every(bought) ? 'куплено ✓' : uah(t.total)}</small></button>`).join('')}</div>
  <p class="note">${trip.rows.length ? `Для страв: ${cooking.join(', ')}.` : 'На ці дні нічого купувати не треба: вистачає того, що вже є.'}${split === 7 || at ? ' Залишки з відкритих упаковок враховано.' : ''}</p>`}</section>`;
  return `<main><h1>Список покупок</h1><div class="head"><div><p class="soft">Разом</p><p class="num" style="font-size:28px;font-weight:800">${uah(total)}</p></div><div style="text-align:end"><p class="soft">Ще купити</p><p class="num" style="font-size:20px">${uah(rest)}</p></div></div>
  ${picker}
  <div class="grid2"><button class="ghost" data-act="copy">Скопіювати</button><button class="ghost" data-act="share">Поділитися</button></div>${unknownNote(b.unknown)}
  <form id="addform" class="head"><input class="field" id="add" maxlength="60" placeholder="Додати своє" aria-label="Додати свій товар"><button class="ghost">Додати</button></form>
  ${S.own.length ? `<section><h2>${CATS.own}</h2>${S.own.map((o, i) => `<div class="buy"><div class="item" style="grid-template-columns:minmax(0,1fr) 44px 44px" ><button class="t" style="min-height:44px" data-act="owntick" data-v="${i}"><span style="${o.d ? 'text-decoration:line-through;opacity:.55' : ''}">${esc(o.n)}</span></button><button class="icon" data-act="owntick" data-v="${i}" aria-label="Куплено" aria-pressed="${!!o.d}">${o.d ? '✓' : '○'}</button><button class="icon" data-act="owndel" data-v="${i}" aria-label="Прибрати">${ic('x')}</button></div>${link(silpo(null, o.n), 'Знайти в Сільпо')}</div>`).join('')}</section>` : ''}
  ${Object.entries(CATS).map(([c, t]) => { const rs = trip.rows.filter(r => ING[r.id].cat === c); return rs.length ? `<section><h2>${t}</h2>${rs.map(row).join('')}</section>` : ''; }).join('')}
  ${left.length ? `<section><h2>Залишки з минулих покупок</h2><p class="soft">Уже враховано в сумі. Якщо чогось немає, приберіть.</p>${left.map(([i, x]) => `<div class="item" style="grid-template-columns:30px minmax(0,1fr) 44px"><em>${ING[i].emoji}</em><span>${ING[i].name}<small>є ${qty(i, x.q)}</small></span><button class="icon" data-act="nostock" data-v="${i}" aria-label="Немає: ${ING[i].name}">${ic('x')}</button></div>`).join('')}</section>` : ''}
  ${own.length ? `<section><h2>Уже є вдома</h2><p class="soft">Торкніться, якщо все ж треба купити.</p>${own.map(r => `<button class="item" data-act="unown" data-v="${r.id}" aria-pressed="true"><em>${ING[r.id].emoji}</em><span>${ING[r.id].name}<small>треба ${qty(r.id, r.need)}</small></span><span></span><i>✓</i></button>`).join('')}</section>` : ''}
  <p class="soft">Ціни${pricedAt() ? ` на ${pricedAt()}` : ''} з сайту Сільпо. У вашому магазині вони можуть відрізнятися. Застосунок не пов’язаний із Сільпо.</p></main>${tabs()}`;
}

let lookF = 'all';
function lookView() {
  const rs = RECIPES.filter(r => lookF === 'all' ? true : lookF === 'fit' ? fits(r, S.a) : lookF === 'saved' ? S.a.saved.includes(r.id) : r.moods.includes(lookF));
  return `<main><h1>Усі страви</h1><input class="field" id="find" type="search" placeholder="Назва страви" aria-label="Пошук страви"><div class="scroll">${[['all', 'Усі'], ['fit', 'Мені підходять'], ['saved', 'Збережені'], ...MOODS].map(([k, t]) => chip('lookf', k, lookF === k, t)).join('')}</div>${rs.length ? `<div class="stack">${rs.map(r => `<button class="meal" data-act="recipe" data-v="${r.id}">${dish(r)}<div><b>${r.name}</b><span class="soft">${r.time} хв · ${Math.round(macros(r).kcal)} ккал</span><span class="soft">${ABOUT[r.id][0]}</span></div></button>`).join('')}</div>` : '<p class="note">Тут поки порожньо. Відкрийте страву й натисніть «Зберегти».</p>'}</main>${tabs()}`;
}
function meView() {
  const a = S.a, n = (l, ks) => ks.map(k => l.find(x => x[0] === k)?.[1]).join(', ');
  const rows = [['who', 'Кого годуємо', `${plural(a.adults, 'дорослий', 'дорослих', 'дорослих')}${a.kids ? ', ' + plural(a.kids, 'дитина', 'дитини', 'дітей') : ''}`], ['meals', 'Що плануємо', a.meals.map(m => ({ prep: 'Готую наперед', ...MEAL })[m]).join(', ')], ['budget', 'Бюджет', uah(a.budget)], ['moods', 'Настрій', n(MOODS, a.moods) || 'будь-який'], ['diet', 'Харчування', n(DIETS, a.diets)], ['dislikes', 'Не їм', n(DISLIKES, a.dislikes) || 'їм усе'], ['allergies', 'Алергії', n(ALLERGENS, a.allergies) || 'немає'], ['have', 'Є вдома', plural(a.have.length, 'продукт', 'продукти', 'продуктів')], ['gear', 'Кухня', a.gear.map(g => GEAR[g]).join(', ')]];
  return `<main><h1>Ваші відповіді</h1><p class="soft">Змініть будь-яку, і меню складеться заново.</p><div class="stack">${rows.map(([k, t, s]) => `<button class="row" data-act="edit" data-v="${k}"><div><span class="soft">${t}</span><h3>${s}</h3></div><span class="soft">Змінити</span></button>`).join('')}</div><section class="stack"><h2>Ціль по калоріях на день</h2><p class="soft">На одну дорослу людину. Дорослі порції зменшаться чи збільшаться (від ×0,75 до ×2), дитячі не зміняться.</p><div class="chips">${[[0, 'Без цілі'], [1500, '1500'], [1800, '1800'], [2000, '2000'], [2500, '2500']].map(([n, t]) => chip('kcal', n, a.kcal === n, t)).join('')}</div><form id="kcalform" class="head"><input class="field" id="kcal" type="number" inputmode="numeric" min="800" max="5000" step="50" placeholder="Своя, наприклад 2200" aria-label="Своя ціль у ккал" value="${a.kcal || ''}"><button class="ghost">Зберегти</button></form>${a.kcal ? `<h3>Змінювати порції під ціль</h3><div class="chips">${chip('fit', '1', a.fit, 'Так')}${chip('fit', '0', !a.fit, 'Ні, звичайні порції')}</div>${S.plan?.cooks.length ? `<p class="note">Зараз у меню порції ${times(S.plan.scale || 1)}.</p>` : ''}` : ''}${S.plan?.cooks.length ? '<button class="ghost" data-act="again">Підібрати інші страви під ціль</button>' : ''}</section>${a.blocked.length ? `<section class="stack"><h2>Не пропонувати</h2><p class="soft">Торкніться, щоб повернути страву.</p><div class="chips">${a.blocked.map(id => `<button class="chip" data-act="block" data-v="${id}">${byId[id]?.name} ✕</button>`).join('')}</div></section>` : ''}<button class="ghost" data-act="reset">Почати спочатку</button></main>${tabs()}`;
}

const about = id => { const [from, taste, smell, note] = ABOUT[id]; return `<section class="about"><p>${note}</p><dl><dt>Кухня</dt><dd>${from}</dd><dt>Смак</dt><dd>${taste}</dd><dt>Аромат</dt><dd>${smell}</dd></dl></section>`; };
function recipeSheet() {
  const k = sheet === 'meal' ? +sheetArg : -1, c = S.plan?.cooks[k], r = byId[c ? c.r : sheetArg], por = c ? c.por : 1, scale = c ? S.plan.scale || 1 : 1, m = Object.fromEntries(Object.entries(macros(r)).map(([k, x]) => [k, x * scale])), saved = S.a.saved.includes(r.id);
  const parts = [['Білки', m.p, 4, '#8e1b4b'], ['Вуглеводи', m.c, 4, '#f2b632'], ['Жири', m.f, 9, '#6fae4a']], sum = parts.reduce((s, x) => s + x[1] * x[2], 0); let off = 0;
  const eats = c ? S.plan.slots.filter(s => s.k === k).length : 1, costPer = cookCost({ r: r.id, por: scale });
  return `<div class="sheet" role="dialog" aria-modal="true" aria-label="${r.name}"><div><div class="shead">${nativeBack ? '' : `<button class="icon" data-act="back" aria-label="Закрити">${ic('x')}</button>`}${dish(r)}</div><h1>${r.name}</h1><p class="soft">${r.time} хв · ≈${uah(costPer)} за порцію${eats > 1 ? ' · готуємо одразу на два рази' : ''}</p>
  <div class="acts" ${c ? '' : 'style="grid-template-columns:1fr 1fr"'}><button data-act="saver" data-v="${r.id}" aria-pressed="${saved}">${ic('save')}${saved ? 'Збережено' : 'Зберегти'}</button>${c ? `<button data-act="swap" data-v="${k}">${ic('swap')}Замінити</button>` : ''}<button data-act="sharer" data-v="${r.id}">${ic('share')}Поділитися</button></div>
  ${about(r.id)}
  <button class="cta" data-act="cook">Почати готувати</button>
  <section class="macro"><svg viewBox="0 0 120 120" role="img" aria-label="${Math.round(m.kcal)} ккал">${parts.map(([, g, kc, col]) => { const f = g * kc / sum * 100, o = off; off += f; return `<circle cx="60" cy="60" r="48" fill="none" stroke="${col}" stroke-width="13" pathLength="100" stroke-dasharray="${Math.max(0, f - 1.2)} 100" stroke-dashoffset="${-o}" transform="rotate(-90 60 60)"/>`; }).join('')}<text x="60" y="62" text-anchor="middle" font-family="Unbounded" font-weight="700" font-size="23" fill="currentColor">${Math.round(m.kcal)}</text><text x="60" y="80" text-anchor="middle" font-size="13" fill="currentColor">ккал</text></svg><div>${parts.map(([t, g, , col]) => `<div class="kv" style="padding:6px 0"><span><span style="display:inline-block;width:11px;height:11px;border-radius:50%;background:${col};margin-inline-end:8px"></span>${t}</span><b>${Math.round(g)} г</b></div>`).join('')}<p class="soft" style="margin-top:6px">на дорослу порцію${scale === 1 ? '' : ` (×${String(scale).replace('.', ',')} під вашу ціль)`}, орієнтовно</p></div></section>
  <section><div class="head"><h2>Інгредієнти</h2><span class="soft">${c ? `на ${plural(eats * (S.a.adults + S.a.kids), 'порцію', 'порції', 'порцій')}` : 'на 1 порцію'}</span></div>${Object.entries(r.ing).map(([i, q]) => `<div class="kv"><span>${ING[i].emoji} ${ING[i].name}</span><b>${rqty(i, q * por)}</b></div>`).join('')}${Object.keys(r.ing).some(i => measure(i, 100)) ? '<p class="soft" style="margin-top:8px">Склянка — 250 мл, ложки з невеликою гіркою.</p>' : ''}</section>
  <section class="stack"><h2>Приготування</h2><ol>${r.steps.map(s => `<li><span>${s}</span></li>`).join('')}</ol></section>
  <button class="ghost" data-act="block" data-v="${r.id}">${S.a.blocked.includes(r.id) ? 'Пропонувати цю страву знову' : 'Не пропонувати цю страву'}</button></div></div>`;
}
// ——— режим готування
let cookStep = 0, cookFrom = 'recipe', timers = [], audio = null, wake = null;
const cooking = () => { const c = cookFrom === 'meal' ? S.plan.cooks[+sheetArg] : null; return { r: byId[c ? c.r : sheetArg], por: c ? c.por : 1 }; };
/** «Варіть 15–20 хвилин» → 900 с (беремо нижню межу, щоб не пересмажити). */
function stepSeconds(text) {
  const m = text.match(/(\d+)(?:\s*[–-]\s*\d+)?\s*(хвилин|секунд)[уиі]?(?!\s*менше)/);
  return m && !/менше/.test(text.slice(m.index, m.index + 30)) ? +m[1] * (m[2] === 'хвилин' ? 60 : 1) : 0;
}
const clock = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const secondsLeft = t => Math.max(0, Math.ceil((t.end - Date.now()) / 1000));
function beep() {
  if (!audio) return;
  for (const at of [0, .35, .7]) { const o = audio.createOscillator(), g = audio.createGain(); o.frequency.value = 880; g.gain.value = .2; o.connect(g).connect(audio.destination); o.start(audio.currentTime + at); o.stop(audio.currentTime + at + .22); }
}
setInterval(() => {
  for (const t of timers) {
    if (!t.done && !secondsLeft(t)) { t.done = true; beep(); v('6.1') && tg.HapticFeedback.notificationOccurred('warning'); toast(`Час вийшов: крок ${t.step + 1}, ${byId[t.r].name}`); }
    document.querySelectorAll(`[data-t="${t.id}"]`).forEach(e => e.textContent = t.done ? 'готово' : clock(secondsLeft(t)));
  }
}, 500);
async function keepAwake(on) { try { if (on) wake = await navigator.wakeLock?.request('screen'); else { await wake?.release(); wake = null; } } catch {} }
function cookSheet() {
  const { r, por } = cooking(), n = r.steps.length, text = r.steps[cookStep], sec = stepSeconds(text), running = timers.some(t => t.r === r.id && t.step === cookStep && !t.done);
  return `<div class="sheet cooking" role="dialog" aria-modal="true" aria-label="Готуємо: ${r.name}"><div>
  <header class="top">${nativeBack ? '' : `<button class="icon" data-act="back" aria-label="Назад до рецепта">${ic('back')}</button>`}<div class="prog"><i style="width:${(cookStep + 1) / n * 100}%"></i></div></header>
  <p class="soft">${r.name} · крок ${cookStep + 1} з ${n}</p>
  ${timers.length ? `<div class="chips">${timers.map(t => `<button class="chip" data-act="untimer" data-v="${t.id}" aria-label="Прибрати таймер кроку ${t.step + 1}">Крок ${t.step + 1}: <b data-t="${t.id}">${t.done ? 'готово' : clock(secondsLeft(t))}</b> ✕</button>`).join('')}</div>` : ''}
  <p class="step" aria-live="polite">${text}</p>
  ${sec && !running ? `<button class="ghost" data-act="timer" data-v="${sec}">Запустити таймер на ${sec < 60 ? sec + ' с' : sec / 60 + ' хв'}</button>` : ''}
  <section><h2>Інгредієнти</h2>${Object.entries(r.ing).map(([i, q]) => `<div class="kv"><span>${ING[i].emoji} ${ING[i].name}</span><b>${rqty(i, q * por)}</b></div>`).join('')}</section>
  </div><div class="foot"><div class="grid2"><button class="ghost" data-act="step" data-v="-1" ${cookStep ? '' : 'disabled'}>Назад</button><button class="cta" data-act="step" data-v="1">${cookStep + 1 === n ? 'Готово' : 'Далі'}</button></div></div></div>`;
}
function swapSheet() {
  const k = +sheetArg, l = swaps(S.plan, k, S.a, P.items);
  return `<div class="sheet" role="dialog" aria-modal="true" aria-label="Замінити страву"><div style="padding-top:calc(14px + var(--top,0px))">${nativeBack ? '' : `<button class="icon" data-act="back" aria-label="Назад">${ic('back')}</button>`}<h1>На що замінити?</h1><p class="soft">Поруч видно, як зміниться сума кошика.</p><div class="stack">${l.map(({ r, diff }) => `<button class="meal" style="grid-template-columns:76px minmax(0,1fr) auto" data-act="doswap" data-v="${r.id}">${dish(r)}<div><b>${r.name}</b><span class="soft">${r.time} хв</span></div><b style="white-space:nowrap;color:var(${diff > .5 ? '--bad' : '--dill'})">${Math.abs(diff) < .5 ? '±0 ₴' : (diff > 0 ? '+' : '−') + uah(Math.abs(diff))}</b></button>`).join('') || '<p class="note">Інших страв під ваші відповіді немає.</p>'}</div></div></div>`;
}

const hasPlan = () => !!S.plan?.cooks.length && date(S.plan.start, 7) > date(todayIso()); // минулий тиждень втрачати не шкода
const sameAnswers = (a, b) => { const norm = x => JSON.stringify(Object.keys(x).sort().map(k => [k, Array.isArray(x[k]) ? [...x[k]].sort() : x[k]])); return norm(a) === norm(b); };
/** Відмова від змін: повертаємо відповіді, якими складене поточне меню. */
function discardEdit() { if (S.undo) S.a = S.undo; delete S.undo; editing = false; }
function confirmNewWeek(run, extra) {
  if (!hasPlan()) return run();
  ask = { title: 'Скласти меню заново?', text: 'Поточні страви на тиждень і ваші заміни зміняться, а позначки в списку покупок скинуться. Уже куплене врахується як залишки.', yes: 'Так, скласти нове меню', no: 'Ні, залишити як є', run, ...extra };
}
const confirmSheet = () => `<div class="ask" role="alertdialog" aria-modal="true" aria-labelledby="ask-t" aria-describedby="ask-d"><div><h2 id="ask-t">${ask.title}</h2><p id="ask-d">${ask.text}</p><button class="cta" data-act="yes">${ask.yes}</button><button class="ghost" data-act="no">${ask.no}</button></div></div>`;

const app = document.getElementById('app'); let lastView = '', editing = false;
function render() {
  const id = S.done && !editing ? S.tab : S.step ? 'q' + S.step : 'hi', key = id + (sheet || '') + (sheetArg ?? '') + (sheet === 'cook' ? cookStep : ''), y = scrollY, sy = app.querySelector('.sheet')?.scrollTop, same = key === lastView, find = document.getElementById('find')?.value, focus = document.activeElement?.dataset;
  const xs = [...app.querySelectorAll('.scroll')].map(e => e.scrollLeft);
  const f = same && focus?.act ? `[data-act="${focus.act}"][data-v="${focus.v ?? ''}"]` : '';
  document.body.className = id === 'hi' ? 'poster' : '';
  app.innerHTML = (id === 'hi' ? welcome() : id[0] === 'q' ? quiz() : { plan: planView, list: listView, look: lookView, me: meView }[id]()) + (sheet === 'swap' ? swapSheet() : sheet === 'cook' ? cookSheet() : sheet ? recipeSheet() : '') + (ask ? confirmSheet() : '') + (msg ? `<div class="toast" role="status">${msg}</div>` : '');
  document.body.style.overflow = sheet || ask ? 'hidden' : '';
  if (same) { app.querySelectorAll('.scroll').forEach((e, i) => e.scrollLeft = xs[i] || 0); const s = app.querySelector('.sheet'); if (s) s.scrollTop = sy; const i = document.getElementById('find'); if (i && find) { i.value = find; filter(find); } if (f) app.querySelector(f)?.focus({ preventScroll: true }); }
  else if (!sheet && !lastView.startsWith(id + 'meal') && !lastView.startsWith(id + 'recipe')) scrollTo(0, 0); else scrollTo(0, y);
  lastView = key;
  if (nativeBack) (id === 'hi' || (S.done && !ask && !sheet && !editing && S.tab === 'plan')) ? tg.BackButton.hide() : tg.BackButton.show();
}
const toast = t => { msg = t; render(); setTimeout(() => { msg = ''; app.querySelector('.toast')?.remove(); }, 2200); };
function filter(q) { q = q.trim().toLowerCase(); app.querySelectorAll('main .opt,main .chips .chip,main .meal').forEach(e => e.hidden = !!q && !e.textContent.toLowerCase().includes(q)); app.querySelectorAll('main section.stack').forEach(s => s.hidden = !s.querySelector('.opt:not([hidden])')); }
function back() {
  if (ask) return ACT.no(), save(), render();
  if (sheet === 'cook') { sheet = cookFrom; keepAwake(false); }
  else if (sheet === 'swap') sheet = 'meal'; else if (sheet) sheet = sheetArg = null;
  else if (editing) discardEdit(); else if (S.done) S.tab = 'plan';
  else do S.step--; while (S.step > 0 && STEPS[S.step - 1].skip?.(S.a));
  save(); render();
}
const flip = (l, x) => l.includes(x) ? l.filter(y => y !== x) : [...l, x];
const listText = (links) => { const list = shop(), trip = list[current(list)], left = trip.rows.filter(r => !bought(r)), out = [`🛒 Список покупок${(S.split || 1) > 1 ? ': ' + span(trip.days) : ''}`]; for (const [c, t] of Object.entries(CATS)) { const rs = left.filter(r => ING[r.id].cat === c); if (rs.length) out.push('', t, ...rs.map(r => `• ${ING[r.id].name}: ${packText(r.id, r)}${r.unknown ? `, ${qty(r.id, r.need)}` : `, ${uah(r.cost)}`}${links ? `\n  ${P.items[r.id]?.title ?? ''} ${silpo(r.id)}` : ''}`)); } const own = S.own.filter(o => !o.d); if (own.length) out.push('', CATS.own, ...own.map(o => '• ' + o.n)); out.push('', `Разом ≈ ${uah(left.reduce((s, r) => s + r.cost, 0))}`); return out.join('\n'); };
const copy = t => navigator.clipboard.writeText(t).then(() => toast('Скопійовано'), () => toast('Не вдалося скопіювати'));
const share = t => inTg ? tg.openTelegramLink('https://t.me/share/url?url=' + encodeURIComponent(location.origin + location.pathname) + '&text=' + encodeURIComponent(t)) : navigator.share ? navigator.share({ text: t }).catch(e => e.name !== 'AbortError' && copy(t)) : copy(t);

const ACT = {
  next() {
    if (editing) {
      const apply = () => { delete S.undo; editing = false; make(true); };
      if (S.undo && sameAnswers(S.a, S.undo)) return discardEdit();
      return confirmNewWeek(apply, { no: 'Ні, скасувати зміни', cancel: discardEdit });
    }
    if (S.step === STEPS.length) return make(true); do S.step++; while (STEPS[S.step - 1].skip?.(S.a)); },
  back, tab(x) { S.tab = x; }, again() { confirmNewWeek(() => { make(false); toast('Готово, ось новий тиждень'); }); },
  yes() { const q = ask; ask = null; q.run(); }, no() { const q = ask; ask = null; q.cancel?.(); },
  inc(k) { S.a[k]++; }, dec(k) { S.a[k]--; },
  meals(x) { S.a.meals = flip(S.a.meals, x); if (!editing) S.a.budget = 0; }, breakfastDays(x) { S.a.breakfastDays = flip(S.a.breakfastDays, +x); }, lunchDays(x) { S.a.lunchDays = flip(S.a.lunchDays, +x); }, boxDays(x) { S.a.boxDays = flip(S.a.boxDays, +x); },
  moods(x) { S.a.moods = flip(S.a.moods, x); }, dislikes(x) { S.a.dislikes = flip(S.a.dislikes, x); }, have(x) { S.a.have = flip(S.a.have, x); }, gear(x) { S.a.gear = flip(S.a.gear, x); },
  diets(x) { S.a.diets = x === 'all' ? ['all'] : flip(S.a.diets.filter(d => d !== 'all'), x); if (!S.a.diets.length) S.a.diets = ['all']; },
  allergies(x) { S.a.allergies = x ? flip(S.a.allergies, x) : []; },
  meal(k) { sheet = 'meal'; sheetArg = k; }, recipe(id) { sheet = 'recipe'; sheetArg = id; }, swap() { sheet = 'swap'; },
  doswap(id) { S.plan.cooks[+sheetArg].r = id; S.ticks = S.ticks.filter(k => shop(1)[0].rows.some(r => r.keys.includes(k))); sheet = sheetArg = null; toast('Страву замінено, список оновлено'); },
  saver(id) { S.a.saved = flip(S.a.saved, id); }, sharer(id) { const r = byId[id]; share(`${r.name}\n\n${Object.entries(r.ing).map(([i, q]) => `• ${ING[i].name}: ${rqty(i, q)}`).join('\n')}\n\n${r.steps.map((s, i) => `${i + 1}. ${s}`).join('\n')}`); return false; },
  tick(x) { const list = shop(), at = current(list), r = list[at].rows.find(y => y.id === x), was = bought(r); tripSel = at; S.ticks = S.ticks.filter(k => !r.keys.includes(k)); if (!was) S.ticks.push(...r.keys); },
  split(n) { S.split = +n; tripSel = null; }, trip(i) { tripSel = +i; }, unown(x) { S.a.have = S.a.have.filter(y => y !== x); }, owntick(i) { S.own[i].d = !S.own[i].d; }, owndel(i) { S.own.splice(i, 1); },
  copy() { copy(listText(true)); return false; }, share() { share(listText()); return false; },
  kcal(n) { S.a.kcal = +n; refit(goalText()); },
  fit(x) { S.a.fit = x === '1'; refit(S.a.fit ? 'Порції підлаштовуються під ціль' : 'Звичайні порції'); },
  nostock(i) { delete S.plan.stock[i]; },
  cook() { cookFrom = sheet; sheet = 'cook'; cookStep = 0; keepAwake(true); },
  step(d) { const n = cooking().r.steps.length; if (cookStep + +d >= n) { back(); return false; } cookStep = Math.max(0, cookStep + +d); },
  timer(s) { try { audio ||= new AudioContext(); audio.resume(); } catch {} timers.push({ id: Date.now(), r: cooking().r.id, step: cookStep, end: Date.now() + s * 1000 }); },
  untimer(id) { timers = timers.filter(t => t.id !== +id); },
  block(id) {
    const was = S.a.blocked.includes(id); S.a.blocked = flip(S.a.blocked, id);
    if (was) { toast('Знову пропонуватиму цю страву'); return; }
    let now = null, stuck = false;
    S.plan?.cooks.forEach((c, k) => { if (c.r !== id) return; const x = swaps(S.plan, k, S.a, P.items)[0]; if (x) { c.r = x.r.id; now = x.r.name; } else stuck = true; });
    if (now) S.ticks = S.ticks.filter(k => shop(1)[0].rows.some(r => r.keys.includes(k)));
    sheet = sheetArg = null;
    toast(stuck ? 'Замінити нічим, тож у цьому тижні страва лишилась' : now ? `Більше не запропоную. Замість неї: ${now}` : 'Більше не запропоную');
  },
  lookf(k) { lookF = k; }, edit(id) { S.undo = structuredClone(S.a); S.step = STEPS.findIndex(s => s.id === id) + 1; editing = true; },
  reset() {
    ask = { title: 'Почати спочатку?', text: 'Зникнуть ваші відповіді, меню на тиждень, позначки покупок і додані вами товари. Збережені та приховані страви лишаться.', yes: 'Так, почати спочатку', no: 'Ні, залишити як є', run: () => { const { saved, blocked } = S.a; S = fresh(); Object.assign(S.a, { saved, blocked }); } };
  },
};
app.addEventListener('click', e => { const a = e.target.closest('a.go'); if (a && inTg) { e.preventDefault(); return tg.openLink(a.href); } const b = e.target.closest('[data-act]'); if (!b || b.disabled) return; buzz(); if (ACT[b.dataset.act](b.dataset.v) === false) return; save(); if (!app.querySelector('.loadlist')) render(); });
app.addEventListener('keydown', e => { if (e.target.matches('.gear') && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.target.dispatchEvent(new MouseEvent('click', { bubbles: true })); } });
addEventListener('keydown', e => { if (e.key === 'Escape' && (sheet || ask)) back(); });
app.addEventListener('input', e => { if (e.target.id === 'budget') { S.a.budget = +e.target.value; e.target.style.setProperty('--p', (S.a.budget - 500) / 95 + '%'); document.getElementById('bnum').textContent = uah(S.a.budget); buzz(); save(); } if (e.target.id === 'find') filter(e.target.value); });
app.addEventListener('submit', e => { e.preventDefault(); if (e.target.id === 'kcalform') { const k = Math.round(+document.getElementById('kcal').value); S.a.kcal = k ? Math.min(5000, Math.max(800, k)) : 0; refit(goalText()); return; } const n = document.getElementById('add').value.trim(); if (n) { S.own.push({ n }); save(); render(); } });

async function prices() {
  if (window.LOZHKA_PRICES) return window.LOZHKA_PRICES;
  for (const u of ['api/prices', 'prices.json']) try { const r = await fetch(u); if (r.ok) return await r.json(); } catch {}
  return { items: {} };
}
P = await prices(); render(); loadCloud();
