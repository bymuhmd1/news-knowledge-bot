import { tick } from '../lib/bot.js';
import { safeEqual } from '../lib/util.js';
export const config = { maxDuration: 60 };
export default async function handler(req, res) {
  const auth = req.headers.authorization || '';
  if (!process.env.TICK_SECRET || !safeEqual(auth.replace(/^Bearer /, ''), process.env.TICK_SECRET)) return res.status(401).json({ ok: false });
  try { res.status(200).json({ ok: true, ...(await tick()) }); }
  catch (e) { res.status(500).json({ ok: false, error: String(e.message || e).slice(0, 200) }); }
}
