import { ensureTables, json } from '../lib/db.js';
import { allowed } from '../lib/auth.js';
import { emailsOn } from '../lib/email.js';
import { holdLetter, letterHtml, letterStatus, sendLetterBatch, sendLetterTest } from '../lib/letters.js';

export const config = { maxDuration: 60 };

// Admin: preview the current email, stop or restart its schedule, send Koko a test, or send it to the whole list.
export async function POST(request) {
  if (!allowed(request)) return json({ error: 'Wrong password' }, 401);
  let b = {};
  try { b = await request.json(); } catch { return json({ error: 'Bad request' }, 400); }
  await ensureTables();
  if (b.do === 'status') return json({ ok: true, ...(await letterStatus()), html: letterHtml('test') });
  if (b.do === 'stop' || b.do === 'start') { await holdLetter(b.do === 'stop'); return json({ ok: true, ...(await letterStatus()) }); }
  if (!emailsOn()) return json({ error: 'Emails are off (RESEND_API_KEY is missing).' }, 400);
  if (b.do === 'test') {
    const to = String(b.to || '').trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to)) return json({ error: 'Enter a valid email' }, 400);
    return json(await sendLetterTest(to));
  }
  if (b.do === 'send') { const r = await sendLetterBatch(); return json({ ok: r.ok, error: r.error, batch: r.sent, ...(await letterStatus()) }); }
  return json({ error: 'Bad request' }, 400);
}
