import { ING, RECIPES } from '../public/data.js';
import { macros, pools } from '../public/planner.js';
for (const r of RECIPES) { for (const i in r.ing) if (!ING[i]) console.log('missing', r.id, i); const m = macros(r); console.log(r.id.padEnd(16), Math.round(m.kcal), 'P' + Math.round(m.p), 'F' + Math.round(m.f), 'C' + Math.round(m.c)); }
const base = { diets: [], allergies: [], dislikes: [], gear: ['hob', 'oven', 'microwave'] };
for (const d of ['vegetarian', 'vegan', 'pesc', 'gf', 'df', 'lowcarb', 'protein']) { const p = pools({ ...base, diets: [d] }); console.log(d, 'd', p.d.length, 'lo', p.d.filter(r => r.lo).length, 'l', p.l.length, 'b', p.b.length); }
console.log('unused', Object.keys(ING).filter(i => !RECIPES.some(r => i in r.ing)));
