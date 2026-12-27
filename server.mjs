// Роздає застосунок, оновлює ціни раз на добу, відповідає в Telegram. Без залежностей.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, normalize, extname, sep } from 'node:path';
import { syncPrices, PRICES } from './scripts/sync-prices.mjs';

const { PORT = 3000, BOT_TOKEN, APP_URL } = process.env, ROOT = join(import.meta.dirname, 'public');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.woff2': 'font/woff2' };

http.createServer(async (q, s) => {
  try {
    let p = decodeURIComponent(new URL(q.url, 'http://x').pathname);
    if (p === '/') p = '/index.html';
    const f = p === '/api/prices' ? PRICES : normalize(join(ROOT, p));
    if (!f.startsWith(ROOT + sep)) throw 0;
    const body = await readFile(f);
    s.writeHead(200, { 'content-type': MIME[extname(f)] || 'application/octet-stream', 'cache-control': extname(f) === '.woff2' ? 'max-age=31536000, immutable' : 'no-cache' }).end(body);
  } catch { s.writeHead(404).end('Not found'); }
}).listen(PORT, () => console.log('http://localhost:' + PORT));

const refresh = () => syncPrices().then(r => console.log(`Ціни: ${r.found} знайдено, ${r.missing.length} без ціни`), e => console.error('Ціни не оновлено, лишаються попередні:', e.message));
refresh(); setInterval(refresh, 24 * 3600e3);

if (BOT_TOKEN && APP_URL) {
  const api = async (m, b) => { const r = await (await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/${m}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) })).json(); if (!r.ok) throw new Error(`${m}: ${r.description}`); return r.result; };
  const web_app = { url: APP_URL }, sleep = t => new Promise(r => setTimeout(r, t));
  api('setChatMenuButton', { menu_button: { type: 'web_app', text: 'Меню', web_app } }).catch(e => console.error(e.message));
  (async () => {
    for (let offset = 0; ;) try {
      for (const u of await api('getUpdates', { offset, timeout: 50, allowed_updates: ['message'] })) {
        offset = u.update_id + 1;
        if (u.message?.chat.type === 'private') await api('sendMessage', { chat_id: u.message.chat.id, text: 'Складу меню на тиждень у межах вашого бюджету й порахую кошик за цінами Сільпо.', reply_markup: { inline_keyboard: [[{ text: 'Скласти меню', web_app }]] } }).catch(e => console.error(e.message));
      }
    } catch (e) { console.error(e.message); await sleep(5000); }
  })();
} else console.log('Бот вимкнено: задайте BOT_TOKEN і APP_URL');
