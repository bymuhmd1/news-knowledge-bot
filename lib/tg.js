const base = () => `https://api.telegram.org/bot${process.env.BOT_TOKEN}`;
export async function send(chat_id, text, extra = {}) {
  const parts = [];
  let t = text;
  while (t.length > 4000) { let i = t.lastIndexOf('\n', 4000); if (i < 1) i = 4000; parts.push(t.slice(0, i)); t = t.slice(i); }
  parts.push(t);
  for (const p of parts) {
    const r = await fetch(`${base()}/sendMessage`, { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ chat_id, text: p, parse_mode: 'HTML', disable_web_page_preview: true, ...extra }) });
    if (!r.ok) throw new Error('telegram ' + r.status + ' ' + (await r.text()).slice(0, 200));
  }
}
