import { getJson, esc, escAttr } from './util.js';
const W = 'https://ar.wikipedia.org';
const summaryUrl = (t, w = W) => `${w}/api/rest_v1/page/summary/${encodeURIComponent(t.replace(/ /g, '_'))}`;
const clip = (s, n) => s.length <= n ? s : s.slice(0, s.lastIndexOf(' ', n)) + '…';
const card = (head, d, n = 700, label = 'ويكيبيديا') => `${head}\n<b>${esc(d.title)}</b>\n${esc(clip(d.extract, n))}\n<a href="${escAttr(d.content_urls?.desktop?.page || W)}">${label}</a>`;

export async function factOfDay(usedTitles = []) {
  for (let i = 0; i < 8; i++) {
    try {
      const d = await getJson(`${W}/api/rest_v1/page/random/summary`);
      if (d.type !== 'standard' || !d.extract || d.extract.length < 150 || usedTitles.includes(d.title)) continue;
      return { title: d.title, text: card('🧠 <b>معلومة اليوم</b>', d, 600) };
    } catch {}
  }
  return null;
}
export async function onThisDay(date = new Date(), n = 5) {
  const mm = String(date.getUTCMonth() + 1).padStart(2, '0'), dd = String(date.getUTCDate()).padStart(2, '0');
  const d = await getJson(`${W}/api/rest_v1/feed/onthisday/events/${mm}/${dd}`, 12000);
  const ev = (d.events || []).filter(e => e.text && e.year).sort((a, b) => b.year - a.year);
  // spread across eras: take every k-th event
  const step = Math.max(1, Math.floor(ev.length / n));
  const chosen = ev.filter((_, i) => i % step === 0).slice(0, n);
  const lines = chosen.map(e => {
    const p = e.pages?.[0]?.content_urls?.desktop?.page;
    return `• <b>${e.year}</b>: ${esc(clip(e.text, 220))}` + (p ? ` — <a href="${escAttr(p)}">المصدر</a>` : '');
  });
  return `📅 <b>حدث في مثل هذا اليوم (${dd}/${mm})</b>\n` + lines.join('\n');
}
export async function explain(term) {
  const w = /[\u0600-\u06FF]/.test(term) ? W : 'https://en.wikipedia.org';
  const s = await getJson(`${w}/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(term)}&format=json&srlimit=1&utf8=1`);
  const hit = s.query?.search?.[0];
  if (!hit) return null;
  const d = await getJson(summaryUrl(hit.title, w));
  if (!d.extract) return null;
  return card('📖 <b>شرح سريع</b>', d, 900, w === W ? 'ويكيبيديا' : 'Wikipedia');
}
