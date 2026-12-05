import { handleMessage } from '../lib/bot.js';
import { safeEqual } from '../lib/util.js';
export const config = { maxDuration: 60 };
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(200).send('ok');
  const want = process.env.WEBHOOK_SECRET || '';
  if (!want || !safeEqual(req.headers['x-telegram-bot-api-secret-token'], want)) return res.status(401).send('no');
  try { if (req.body?.message) await handleMessage(req.body.message); } catch (e) { console.error(e); }
  res.status(200).send('ok');
}
