import { FEEDS, CATS } from './sources.js';
import { parseFeed } from './rss.js';
import { getText, esc, escAttr } from './util.js';

const norm = s => s.toLowerCase().replace(/[\u064B-\u065F\u0670]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/[^\p{L}\p{N}\s]/gu, ' ');
export const toks = s => [...new Set(norm(s).split(/\s+/).filter(w => w.length > 2))];
export const urlKey = u => { try { const x = new URL(u); return (x.hostname + x.pathname).toLowerCase().replace(/\/$/, ''); } catch { return u; } };
export function similar(a, b) {
  const sb = new Set(b); let i = 0; for (const w of a) if (sb.has(w)) i++;
  return i / Math.max(1, Math.min(a.length, b.length)) >= 0.7 && Math.min(a.length, b.length) >= 3;
}
// quality filter
const NEG = /sponsored|advertis|promo code|coupon|discount|giveaway|horoscope|black friday|cyber monday|gift guide|how to watch|\bdeals?\b|\bon sale\b|press release|partner content|webinar|\bpr newswire|\bbest .{0,30} (of|for) 20\d\d|\bwhere to buy|\bsubscribe now/i;
const REL = /startup|raises?|raised|funding|valuation|acqui|launch|unveil|introduc|announc|\bai\b|design|\bux\b|chip|robot|cloud|software|open.?source|\bipo\b|invest|platform|model|app\b|developer|data|security|device|release|accelerator|incubator|cohort|series [a-d]\b|seed/i;
export function passes(it, feed) {
  if (it.title.length < 15 || NEG.test(it.title)) return false;
  if (feed.gen && !REL.test(it.title + ' ' + it.desc)) return false;
  return true;
}
export async function fetchFeed(f) {
  try {
    const xml = await getText(f.url, 9000);
    return parseFeed(xml).slice(0, 15).map(i => ({ ...i, source: f.name, cat: f.cat, feed: f, ts: i.date ? Date.parse(i.date) : NaN }));
  } catch { return []; }
}
export async function fetchAll() { return (await Promise.all(FEEDS.map(fetchFeed))).flat(); }

// collect new items: not seen, fresh, passes filters, no near-duplicates
export function collect(all, seenKeys, seenTitles, now = Date.now(), maxAgeH = 24) {
  const seen = new Set(seenKeys), prior = seenTitles.map(toks), fresh = [], newKeys = [], newTitles = [];
  const batch = [];
  for (const it of all) {
    const k = urlKey(it.link);
    if (seen.has(k)) continue;
    seen.add(k); newKeys.push(k); // processed either way, so it never comes back
    if (!Number.isNaN(it.ts) && now - it.ts > maxAgeH * 3600e3) continue;
    if (!passes(it, it.feed)) continue;
    const t = toks(it.title);
    if (prior.some(x => similar(t, x)) || batch.some(x => similar(t, x))) continue;
    batch.push(t); newTitles.push(it.title); fresh.push(it);
  }
  fresh.sort((a, b) => CATS[a.cat].p - CATS[b.cat].p || (b.ts || 0) - (a.ts || 0));
  return { fresh, newKeys, newTitles };
}
export const line = it => `• ${esc(it.title)} — <a href="${escAttr(it.link)}">${esc(it.source)}</a>`;
// one grouped message per cycle
export function group(items) {
  const by = {};
  for (const it of items) (by[it.cat] ||= []).push(it);
  return Object.entries(by).sort((a, b) => CATS[a[0]].p - CATS[b[0]].p)
    .map(([c, arr]) => `${CATS[c].icon} <b>${CATS[c].ar}</b>\n` + arr.map(line).join('\n')).join('\n\n');
}

export async function searchNews(topic, extra = '') {
  const q = encodeURIComponent((topic + ' ' + extra).trim());
  const isAr = /[\u0600-\u06FF]/.test(topic);
  const urls = [
    `https://news.google.com/rss/search?q=${q}&hl=${isAr ? 'ar&gl=EG&ceid=EG:ar' : 'en-US&gl=US&ceid=US:en'}`,
    `https://www.bing.com/news/search?q=${q}&format=rss&setlang=${isAr ? 'ar' : 'en'}`];
  for (const u of urls) {
    try {
      const items = parseFeed(await getText(u)).slice(0, 14).map(i => {
        const m = i.title.match(/^(.*) - ([^-]+)$/);
        return { ...i, title: m ? m[1] : i.title, source: m ? m[2].trim() : (u.includes('bing') ? 'Bing News' : 'Google News') };
      }).filter(i => !NEG.test(i.title));
      const out = [], tk = [];
      for (const i of items) { const t = toks(i.title); if (tk.some(x => similar(t, x))) continue; tk.push(t); out.push(i); if (out.length >= 7) break; }
      if (out.length) return out;
    } catch {}
  }
  return [];
}
