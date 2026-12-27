// Малюнки страв: посуд, основа й розсипані топінги. Позиції детерміновані за id страви.
const hash = s => [...s].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261) >>> 0;
const SHAPE = {
  cube: c => `<rect x="-6" y="-6" width="12" height="12" rx="3" fill="${c}"/><rect x="-6" y="-6" width="12" height="5" rx="2.5" fill="#fff" opacity=".28"/>`,
  dot: c => `<circle r="4.6" fill="${c}"/><circle cx="-1.4" cy="-1.6" r="1.4" fill="#fff" opacity=".5"/>`,
  ball: c => `<circle r="12" fill="${c}"/><path d="M-9 5A11 11 0 0 0 11 3 12 12 0 0 1-9 5" fill="#000" opacity=".16"/><circle cx="-4" cy="-4" r="3" fill="#fff" opacity=".25"/>`,
  bean: c => `<path d="M-7 1C-7-6 7-6 7 1 7 6 2 4 0 3-2 4-7 6-7 1" fill="${c}"/><path d="M-4-1Q0-4 4-1" stroke="#fff" stroke-width="1.4" fill="none" opacity=".45"/>`,
  slice: c => `<circle r="9.5" fill="${c}"/><circle r="6.6" fill="#fff" opacity=".3"/><path d="M0-5V5M-5 0H5" stroke="${c}" stroke-width="1.5"/>`,
  strand: c => `<path d="M-14 3Q-7-7 0 1T14-2" stroke="${c}" stroke-width="3.4" fill="none" stroke-linecap="round"/>`,
  blob: c => `<path d="M-12 0C-12-9-2-12 5-9 13-6 14 4 7 9-1 13-12 9-12 0" fill="${c}"/><path d="M-6-3Q0-8 6-4" stroke="#fff" stroke-width="1.8" fill="none" opacity=".4"/>`,
  leaf: c => `<path d="M-7 0Q0-8 8 0 0 7-7 0" fill="${c}"/><path d="M-6 0H6" stroke="#fff" stroke-width=".9" opacity=".5"/>`,
  oval: c => `<ellipse rx="25" ry="13" fill="${c}"/><path d="M-22 5Q0 17 23 4 18 13 0 13-17 13-22 5" fill="#000" opacity=".14"/><path d="M-14-5Q0-10 13-6" stroke="#fff" stroke-width="2.4" fill="none" opacity=".35" stroke-linecap="round"/>`,
  moon: c => `<path d="M-14 4A14 14 0 0 1 14 4Q0 11-14 4" fill="${c}"/><path d="M-10 0A10 10 0 0 1 8-3" stroke="#fff" stroke-width="2" fill="none" opacity=".5"/>`,
  tree: c => `<path d="M-3 2H3V11H-3z" fill="#a9c97a"/><circle cx="-6" r="7" fill="${c}"/><circle cx="6" r="7" fill="${c}"/><circle cy="-6" r="8" fill="${c}"/><circle cx="-2" cy="-8" r="2" fill="#fff" opacity=".3"/>`,
  egg: c => `<path d="M-16 1C-17-10-4-15 6-12 17-9 17 7 7 12-4 16-15 11-16 1" fill="${c}"/><circle cx="0" cy="-1" r="7" fill="#f6b52c"/><circle cx="-2" cy="-3" r="2" fill="#fff" opacity=".6"/>`,
  roll: c => `<rect x="-29" y="-11" width="58" height="22" rx="11" fill="${c}"/><ellipse cx="25" rx="7" ry="10" fill="#d8b980"/><circle cx="25" cy="-3" r="3" fill="#d9482a"/><circle cx="25" cy="4" r="3" fill="#6fae4a"/><path d="M-16-6L-10 7M0-8L6 8" stroke="#b98a4c" stroke-width="2" opacity=".5"/>`,
  toast: c => `<path d="M-19 16V-6Q-24-17-10-17H10Q24-17 19-6V16z" fill="${c}"/><path d="M-14 12V-5Q-17-12-8-12H8Q17-12 14-5V12z" fill="#f8d36a"/>`,
};
const BIG = { oval: 1, roll: 1, toast: 1, ball: 1, egg: 1, tree: 1, blob: 1, moon: 1 };
export function dish(r) {
  let h = hash(r.id); const rnd = () => ((h = Math.imul(h ^ (h >>> 13), 1540483477) + 77 >>> 0) / 4294967296);
  const [type, base, ...tops] = r.art, clay = type === 'pan';
  const rim = clay ? '#3b2b33' : ['#ffffff', '#fdf0f3', '#eef4e4'][h % 3], R = type === 'plate' ? 54 : 58;
  let out = `<ellipse cx="82" cy="90" rx="70" ry="66" fill="#000" opacity=".13"/>`;
  if (clay) out += `<rect x="142" y="71" width="22" height="18" rx="7" fill="#3b2b33"/><rect x="-4" y="71" width="22" height="18" rx="7" fill="#3b2b33"/>`;
  out += `<circle cx="80" cy="80" r="70" fill="${rim}"/><circle cx="80" cy="80" r="63" fill="none" stroke="${clay ? '#5b4650' : '#8e1b4b'}" stroke-width="${clay ? 2 : 1.6}" ${clay ? '' : 'stroke-dasharray="2 7" stroke-linecap="round"'} opacity=".55"/>`;
  out += type === 'plate' ? `<circle cx="80" cy="80" r="${R}" fill="${rim}"/><path d="M34 84C30 54 56 34 84 36 114 38 130 62 124 88 118 116 92 126 70 122 48 118 36 104 34 84" fill="${base}"/>` : `<circle cx="80" cy="80" r="${R}" fill="${base}"/>`;
  if (type === 'grain') for (let i = 0; i < 60; i++) { const a = rnd() * 6.28, q = Math.sqrt(rnd()) * 52; out += `<ellipse cx="${(80 + Math.cos(a) * q).toFixed(1)}" cy="${(80 + Math.sin(a) * q).toFixed(1)}" rx="3.6" ry="1.9" transform="rotate(${rnd() * 180 | 0} ${(80 + Math.cos(a) * q).toFixed(1)} ${(80 + Math.sin(a) * q).toFixed(1)})" fill="${i % 2 ? '#fff' : '#000'}" opacity="${i % 2 ? .35 : .13}"/>`; }
  if (type === 'pasta') for (let i = 0; i < 13; i++) { const a = rnd() * 6.28, q = 10 + rnd() * 30, x = 80 + Math.cos(a) * q, y = 80 + Math.sin(a) * q; out += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(9 + rnd() * 9).toFixed(1)}" fill="none" stroke="${i % 2 ? '#fff' : '#a8691c'}" stroke-width="2.6" opacity="${i % 2 ? .4 : .28}"/>`; }
  if (type === 'soup') out += `<path d="M30 66A54 54 0 0 1 96 26" stroke="#fff" stroke-width="5" fill="none" opacity=".3" stroke-linecap="round"/>`;
  const items = tops.flatMap((t, ti) => { const [c, s] = t.split(':'); return Array(BIG[s] ? (tops.filter(x => x.endsWith(s)).length > 1 ? 1 : 2) : s === 'leaf' ? 4 : 5).fill([c, s, ti]); });
  items.forEach(([c, s], i) => { const a = i * 2.4 + (h % 7) + rnd() * .4, q = Math.sqrt((i + .4) / items.length) * (BIG[s] ? 30 : 40); out += `<g transform="translate(${(80 + Math.cos(a) * q).toFixed(1)} ${(80 + Math.sin(a) * q).toFixed(1)}) rotate(${(rnd() * 90 - 45) | 0}) scale(1.12)">${SHAPE[s](c)}</g>`; });
  return `<svg viewBox="0 0 160 160" aria-hidden="true">${out}</svg>`;
}

export function table(adults, kids) {
  const n = adults + kids; let out = '';
  for (let i = 0; i < n; i++) {
    const kid = i >= adults, s = kid ? .78 : 1, deg = 360 / n * i;
    out += `<g transform="rotate(${deg} 150 150)"><rect x="${150 - 25 * s}" y="${kid ? 22 : 14}" width="${50 * s}" height="42" rx="13" fill="${kid ? '#f2b632' : '#4f7f35'}"/><rect x="${150 - 25 * s}" y="${kid ? 22 : 14}" width="${50 * s}" height="12" rx="6" fill="#000" opacity=".15"/></g>`;
  }
  out += `<circle cx="153" cy="158" r="102" fill="#000" opacity=".12"/><circle cx="150" cy="150" r="102" fill="#fff"/><circle cx="150" cy="150" r="93" fill="none" stroke="#a51c55" stroke-width="7" stroke-dasharray="3 9"/><circle cx="150" cy="150" r="84" fill="none" stroke="#a51c55" stroke-width="1.5" opacity=".5"/>`;
  for (let i = 0; i < n; i++) {
    const kid = i >= adults, s = (kid ? .75 : 1) * (n > 7 ? .72 : 1), deg = 360 / n * i;
    out += `<g transform="rotate(${deg} 150 150) translate(150 ${n > 7 ? 74 : 82}) scale(${s})"><circle r="22" fill="#f4e7ec"/><circle r="15" fill="${kid ? '#fbe3a4' : '#dbe9c8'}"/><path d="M-31-13V13M31-13V13M28-13V-3M34-13V-3" stroke="#7b6670" stroke-width="3" stroke-linecap="round"/></g>`;
  }
  out += `<g transform="translate(150 150)"><path d="M-13 14V-6Q-13-12-7-12H7Q13-12 13-6V14Q0 20-13 14" fill="#a51c55"/><path d="M0-12V-30M-3-12L-13-28M3-12L13-27" stroke="#4f7f35" stroke-width="3" stroke-linecap="round"/><circle cy="-33" r="7" fill="#f2b632"/><circle cx="-15" cy="-30" r="6" fill="#e25a4a"/><circle cx="15" cy="-29" r="6" fill="#e25a4a"/></g>`;
  return `<svg viewBox="0 0 300 300" role="img" aria-label="Стіл на ${n}">${out}</svg>`;
}

const G = {
  microwave: `<rect x="22" y="58" width="92" height="52" rx="6" fill="#3a3540"/><rect x="29" y="65" width="58" height="38" rx="4" fill="#19161d"/><path d="M36 97L60 70" stroke="#fff" stroke-width="4" opacity=".14"/><circle cx="101" cy="73" r="4" fill="#e9e3e6"/><circle cx="101" cy="86" r="4" fill="#e9e3e6"/><rect x="96" y="96" width="10" height="4" rx="2" fill="#e9e3e6"/>`,
  airfryer: `<path d="M28 206V170Q28 148 54 148T80 170V206Q80 212 74 212H34Q28 212 28 206" fill="#3a3540"/><rect x="35" y="178" width="38" height="24" rx="5" fill="#19161d"/><rect x="47" y="184" width="14" height="20" rx="5" fill="#8b8390"/><circle cx="54" cy="164" r="6" fill="#e9e3e6"/>`,
  hob: `<rect x="134" y="203" width="102" height="10" rx="3" fill="#19161d"/><path d="M144 203V197H176V203M194 203V197H226V203" fill="none" stroke="#19161d" stroke-width="4"/><path d="M146 194V176Q146 172 150 172H172Q176 172 176 176V194Q176 197 172 197H150Q146 197 146 194" fill="#a51c55"/><rect x="143" y="168" width="36" height="6" rx="3" fill="#7a1039"/><circle cx="161" cy="165" r="3.5" fill="#7a1039"/>`,
  oven: `<rect x="134" y="215" width="102" height="99" rx="5" fill="#3a3540"/><circle cx="150" cy="227" r="4.5" fill="#e9e3e6"/><circle cx="166" cy="227" r="4.5" fill="#e9e3e6"/><circle cx="204" cy="227" r="4.5" fill="#e9e3e6"/><circle cx="220" cy="227" r="4.5" fill="#e9e3e6"/><rect x="144" y="240" width="82" height="5" rx="2.5" fill="#cfc6cb"/><rect x="146" y="252" width="78" height="50" rx="5" fill="#19161d"/><path d="M152 290H218M152 276H218" stroke="#6c6370" stroke-width="2"/><path d="M156 296L186 257" stroke="#fff" stroke-width="5" opacity=".12"/>`,
  blender: `<path d="M252 150H280L276 190H256z" fill="#cfe3e4"/><path d="M253 168H279L276 190H256z" fill="#7bb24a"/><rect x="250" y="144" width="32" height="8" rx="4" fill="#3a3540"/><path d="M255 190H277L282 212H250z" fill="#3a3540"/><circle cx="266" cy="202" r="4" fill="#f2b632"/>`,
  multicooker: `<path d="M294 206V178Q294 172 300 172H340Q346 172 346 178V206Q346 212 340 212H300Q294 212 294 206" fill="#e9e3e6"/><path d="M294 178Q294 160 320 160T346 178z" fill="#3a3540"/><rect x="308" y="186" width="24" height="13" rx="3" fill="#19161d"/><path d="M313 193H327" stroke="#7be08a" stroke-width="2.5"/>`,
  slowcooker: `<path d="M92 184H128V204Q128 212 120 212H100Q92 212 92 204z" fill="#7a1039"/><path d="M90 184Q92 172 110 172T130 184z" fill="#cfe3e4"/><circle cx="110" cy="170" r="4" fill="#3a3540"/><circle cx="110" cy="200" r="4" fill="#fff"/>`,
};
const BOX = { microwave: [16, 52, 104, 64], airfryer: [22, 142, 64, 74], hob: [128, 158, 114, 56], oven: [128, 215, 114, 104], blender: [244, 138, 44, 78], multicooker: [289, 154, 62, 62], slowcooker: [87, 163, 46, 53] };
export function kitchen(on, names) {
  let tiles = ''; for (let y = 0; y < 5; y++) for (let x = 0; x < 10; x++) tiles += `<rect x="${x * 40 - 18 * (y % 2)}" y="${120 + y * 20}" width="37" height="17" rx="2" fill="#fff" opacity=".${38 + (x * 7 + y * 5) % 3 * 12}"/>`;
  return `<svg viewBox="0 0 370 340" class="kitchen" role="group" aria-label="Кухня"><rect width="370" height="340" fill="#f6cfdc"/>${tiles}
  <rect x="172" y="0" width="26" height="60" fill="#cfb0bd"/><path d="M136 92L160 58H210L234 92z" fill="#e4ccd6"/><rect x="134" y="92" width="102" height="9" rx="3" fill="#b998a6"/>
  <rect x="10" y="110" width="116" height="8" rx="2" fill="#a7774b"/><rect x="250" y="110" width="106" height="8" rx="2" fill="#a7774b"/><rect x="262" y="80" width="18" height="30" rx="5" fill="#f2b632"/><rect x="286" y="88" width="18" height="22" rx="5" fill="#fff"/><path d="M312 110V96H338V110z" fill="#a51c55"/><path d="M325 96Q310 80 316 66 327 76 325 96 326 72 340 68 341 86 325 96" fill="#4f7f35"/>
  <rect y="222" width="370" height="100" fill="#4f7f35"/><rect y="212" width="370" height="11" fill="#fff"/><rect y="320" width="370" height="20" fill="#33552a"/>
  <g fill="#446f2d"><rect x="12" y="234" width="52" height="78" rx="4"/><rect x="72" y="234" width="52" height="78" rx="4"/><rect x="246" y="234" width="52" height="78" rx="4"/><rect x="306" y="234" width="52" height="78" rx="4"/></g><g fill="#f2b632"><circle cx="57" cy="270" r="3.5"/><circle cx="79" cy="270" r="3.5"/><circle cx="291" cy="270" r="3.5"/><circle cx="313" cy="270" r="3.5"/></g>
  ${Object.keys(G).map(k => { const [x, y, w, h] = BOX[k], s = on.includes(k); return `<g class="gear" data-act="gear" data-v="${k}" role="button" tabindex="0" aria-pressed="${s}" aria-label="${names[k]}"><rect class="ring" x="${x}" y="${y}" width="${w}" height="${h}" rx="9"/><g class="body">${G[k]}</g>${s ? `<g transform="translate(${x + w - 4} ${y + 4})"><circle r="10" fill="#f2b632"/><path d="M-4 0L-1 3 5-4" stroke="#2b1420" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>` : ''}</g>`; }).join('')}</svg>`;
}

export const cart = () => `<svg viewBox="0 0 300 240" class="cart" aria-hidden="true"><ellipse cx="156" cy="222" rx="104" ry="9" fill="#000" opacity=".15"/>
 <g class="drop"><g style="--i:0" transform="translate(118 92) scale(1.9)">${SHAPE.slice('#e0452a')}</g><g style="--i:1" transform="translate(156 84) scale(1.8)">${SHAPE.tree('#4f9a3a')}</g><g style="--i:2" transform="translate(196 92) scale(1.5)">${SHAPE.ball('#f2b632')}</g><g style="--i:3" transform="translate(138 74) scale(1.7)">${SHAPE.leaf('#7bb24a')}</g><g style="--i:4" transform="translate(178 70) scale(1.7)">${SHAPE.egg('#fffaf0')}</g></g>
 <path d="M40 62H68L78 96" stroke="#fff" stroke-width="9" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M74 96H242L222 172H96z" fill="#f2b632"/><path d="M74 96H242L238 111H79z" fill="#ffd566"/><path d="M112 116L118 166M144 116V166M176 116L174 166M208 116L200 166" stroke="#c78a12" stroke-width="5" stroke-linecap="round"/><path d="M98 172L92 194H226" stroke="#fff" stroke-width="8" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
 <g fill="#2b1420"><circle cx="112" cy="208" r="14"/><circle cx="208" cy="208" r="14"/></g><g fill="#fff"><circle cx="112" cy="208" r="5"/><circle cx="208" cy="208" r="5"/></g></svg>`;
