// State lives in a separate private GitHub repo (never in this code repo).
const API = 'https://api.github.com';
const h = () => ({ authorization: `Bearer ${process.env.STATE_TOKEN}`, accept: 'application/vnd.github+json', 'user-agent': 'news-knowledge-bot', 'x-github-api-version': '2022-11-28' });
const path = () => `${API}/repos/${process.env.STATE_REPO}/contents/${process.env.STATE_FILE || 'state.json'}`;
const EMPTY = { owner_chat_id: null, paused: false, seen_keys: [], seen_titles: [], facts: [], queue: [], stats: {}, nugget_day: null, digest_day: null, day: null };

export async function load() {
  const r = await fetch(path(), { headers: h() });
  if (r.status === 404) return { state: structuredClone(EMPTY), sha: null };
  if (!r.ok) throw new Error('state read ' + r.status);
  const j = await r.json();
  return { state: { ...EMPTY, ...JSON.parse(Buffer.from(j.content, 'base64').toString('utf8')) }, sha: j.sha };
}
export async function save(state, sha) {
  const body = { message: 'state', content: Buffer.from(JSON.stringify(state)).toString('base64'), ...(sha ? { sha } : {}) };
  const r = await fetch(path(), { method: 'PUT', headers: { ...h(), 'content-type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error('state write ' + r.status);
}
// read-modify-write with retry on conflict; skips the write when nothing changed
export async function update(fn) {
  for (let i = 0; i < 4; i++) {
    const { state, sha } = await load();
    const before = JSON.stringify(state);
    const out = await fn(state);
    if (JSON.stringify(state) === before) return out;
    try { await save(state, sha); return out; }
    catch (e) { if (i === 3) throw e; await new Promise(r => setTimeout(r, 400 * (i + 1))); }
  }
}
export function rollDay(state, day) {
  if (state.day !== day) {
    state.stats = Object.fromEntries(Object.entries(state.stats || {}).filter(([k]) => k >= day || k === state.day));
    state.day = day;
  }
}
export function remember(state, keys, titles) {
  state.seen_keys = [...state.seen_keys, ...keys].slice(-2500);
  state.seen_titles = [...state.seen_titles, ...titles].slice(-700);
}
