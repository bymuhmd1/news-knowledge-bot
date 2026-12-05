import * as store from './store.js';
import { send } from './tg.js';
import { fetchAll, collect, group, searchNews, line, urlKey } from './news.js';
import { factOfDay, onThisDay, explain } from './wiki.js';
import { cairoParts, arDate, esc, safeEqual } from './util.js';

const MAX_PER_MSG = 10;   // items in one grouped alert
const MAX_QUEUE = 60;     // backlog kept for /more
const QUEUE_TTL_H = 8;
const HELP = `<b>Nexio — أخبار ومعرفة</b>
بيبعتلك أي خبر جديد ومهم في: التمويل والاستثمار، المنتجات الجديدة، الشركات التقنية، الحاضنات، الابتكار، UI/UX، والتعلّم، أول ما ينزل (بنفحص كل ~٥-١٠ دقايق).
/news موضوع — آخر الأخبار عن أي موضوع
/learn موضوع — كورسات وشروحات ومصادر
/more — الأخبار المتأخرة في الطابور
/fact — معلومة · /today — حدث في مثل هذا اليوم
/explain مصطلح — شرح سريع (أو ابعت سؤالك مباشرة)
/pause و /resume — إيقاف/تشغيل البث · /sources`;

const bump = (state, day, n) => { state.stats[day] = (state.stats[day] || 0) + n; };

export async function handleMessage(msg) {
  const chatId = msg.chat?.id;
  const text = (msg.text || '').trim();
  if (!chatId || !text || msg.chat.type !== 'private') return;
  const secret = process.env.BOT_SECRET || '';
  const { state } = await store.load();
  if (state.owner_chat_id !== chatId) { // lock: only the verified owner chat gets anything
    if (secret && safeEqual(text, secret)) {
      await store.update(s => { s.owner_chat_id = chatId; });
      return void await send(chatId, '✅ اتفتح البوت.\n\n' + HELP);
    }
    if (text === '/start') await send(chatId, 'ابعت كلمة السر عشان تفتح البوت.');
    return;
  }
  const [cmdRaw, ...rest] = text.split(/\s+/);
  const cmd = cmdRaw.toLowerCase().replace(/@\w+$/, '');
  const arg = rest.join(' ').trim();
  try {
    if (cmd === '/start' || cmd === '/help') return await send(chatId, HELP);
    if (cmd === '/pause') { await store.update(s => { s.paused = true; }); return await send(chatId, 'البث اتوقف. الأخبار هتتخزن ومش هتتبعت لحد /resume (مش هتتبعت دفعة واحدة).'); }
    if (cmd === '/resume') { await store.update(s => { s.paused = false; }); return await send(chatId, 'البث رجع.'); }
    if (cmd === '/sources') return await send(chatId, 'TechCrunch، Crunchbase News، Sifted، Wamda، CB Insights، Hacker News، The Verge، Fast Company، Axios، GitHub Blog، Y Combinator، MIT Technology Review، Rest of World، Nielsen Norman Group، Smashing Magazine، UX Collective، A List Apart، UX Planet، CSS-Tricks، freeCodeCamp، MDN، arXiv (cs.HC)، أخبار Google. المعرفة: ويكيبيديا.');
    if (cmd === '/more') {
      let batch = [];
      await store.update(s => { const now = Date.now(); s.queue = s.queue.filter(q => now - q.at < QUEUE_TTL_H * 3600e3); batch = s.queue.splice(0, MAX_PER_MSG); bump(s, cairoParts().day, batch.length); });
      return await send(chatId, batch.length ? group(batch) : 'مفيش حاجة متأخرة.');
    }
    if (cmd === '/news' || cmd === '/learn') {
      if (!arg) return await send(chatId, `اكتب الموضوع: ${cmd} الذكاء الاصطناعي`);
      const items = await searchNews(arg, cmd === '/learn' ? '(course OR tutorial OR roadmap OR guide)' : '');
      if (!items.length) return await send(chatId, 'ملقيتش نتائج عن «' + esc(arg) + '». جرّب كلمات تانية.');
      return await send(chatId, `${cmd === '/learn' ? '📚' : '🔎'} <b>${esc(arg)}</b>\n` + items.map(line).join('\n'));
    }
    if (cmd === '/fact') { const f = await factOfDay(state.facts); if (!f) return await send(chatId, 'مقدرتش أجيب معلومة، جرّب تاني.'); await send(chatId, f.text); return void await store.update(s => { s.facts = [...s.facts, f.title].slice(-200); }); }
    if (cmd === '/today') return await send(chatId, await onThisDay(new Date()));
    const term = cmd === '/explain' ? arg : (text.startsWith('/') ? '' : text);
    if (!term) return await send(chatId, 'اكتب المصطلح: /explain التضخم');
    const e = await explain(term.replace(/[؟?]+$/, '').replace(/^(يعني ايه|يعني إيه|ما هو|ما هي|ايه هو|إيه هو|ايه هي|إيه هي)\s+/, ''));
    return await send(chatId, e || 'ملقيتش شرح لـ«' + esc(term) + '». جرّب صياغة تانية.');
  } catch (err) {
    console.error(err);
    await send(chatId, 'حصلت مشكلة مؤقتة، جرّب تاني بعد شوية.').catch(() => {});
  }
}

// Called by the 5-minute scheduled tick: send anything new, grouped in ONE message.
export async function tick() {
  const nowP = cairoParts(), now = Date.now();
  const res = { day: nowP.day, hour: nowP.hour, new: 0, sent: 0, queued: 0 };
  const all = await fetchAll();
  if (!all.length) { res.error = 'no feeds'; return res; }
  // Step 1 (persist before sending, so a crash can never double-send)
  const plan = await store.update(state => {
    store.rollDay(state, nowP.day);
    if (!state.owner_chat_id) return { skip: 'no owner' };
    const bootstrap = state.seen_keys.length === 0;
    const { fresh, newKeys, newTitles } = collect(all, state.seen_keys, state.seen_titles, now, bootstrap ? 12 : 24);
    store.remember(state, newKeys, newTitles);
    res.new = fresh.length;
    state.queue = state.queue.filter(q => now - q.at < QUEUE_TTL_H * 3600e3);
    const out = { chat: state.owner_chat_id, items: [], bootstrap, digest: null, nugget: false };
    if (!state.paused) {
      // anything already queued goes first, then the new items; one message only
      const pool = [...state.queue.splice(0), ...fresh.map(i => ({ ...i, feed: undefined, at: now }))];
      const cap = bootstrap ? 8 : MAX_PER_MSG;
      out.items = pool.slice(0, cap);
      state.queue = pool.slice(cap, cap + MAX_QUEUE);
      out.overflow = Math.max(0, pool.length - cap);
      bump(state, nowP.day, out.items.length);
    } else {
      state.queue = [...state.queue, ...fresh.map(i => ({ ...i, feed: undefined, at: now }))].slice(-MAX_QUEUE);
    }
    // one morning "what you missed" digest, only if the last 24h were quiet
    if (!state.paused && nowP.hour >= 9 && nowP.hour < 12 && state.digest_day !== nowP.day) {
      state.digest_day = nowP.day;
      const y = Object.entries(state.stats).filter(([k]) => k <= nowP.day).reduce((a, [, v]) => a + v, 0);
      if ((state.stats[nowP.day] || 0) < 3 && y < 12) {
        const picks = []; const tk = new Set(state.seen_keys);
        out.digest = all.filter(i => !Number.isNaN(i.ts) && now - i.ts < 24 * 3600e3 && i.cat !== 'research').sort((a, b) => b.ts - a.ts).slice(0, 5).map(i => ({ ...i, feed: undefined }));
      }
    }
    if (!state.paused && nowP.hour >= 9 && nowP.hour < 13 && state.nugget_day !== nowP.day) { state.nugget_day = nowP.day; out.nugget = true; }
    return out;
  });
  if (plan.skip) { res.skipped = plan.skip; return res; }
  // Step 2: send
  try {
    if (plan.items.length) {
      const head = plan.bootstrap ? '✅ <b>Nexio شغال</b> — دي آخر الأخبار المهمة، وبعد كده هتوصلك الجديدة أول بأول:\n\n' : '';
      const tail = plan.overflow ? `\n\n➕ ${plan.overflow} خبر تاني متأخر — /more` : '';
      await send(plan.chat, head + group(plan.items) + tail);
      res.sent = plan.items.length;
    }
    if (plan.digest?.length) await send(plan.chat, '☀️ <b>أهم حاجة فاتتك</b> (النهاردة هادية)\n' + group(plan.digest));
    if (plan.nugget) {
      const st = await store.load();
      const f = await factOfDay(st.state.facts);
      if (f) { await send(plan.chat, f.text); await store.update(s => { s.facts = [...s.facts, f.title].slice(-200); }); }
      try { await send(plan.chat, await onThisDay(new Date())); } catch {}
    }
  } catch (e) {
    res.error = String(e.message || e).slice(0, 200);
    // put unsent items back so they are retried, not lost
    await store.update(s => { s.queue = [...plan.items, ...s.queue].slice(0, MAX_QUEUE); }).catch(() => {});
  }
  return res;
}
