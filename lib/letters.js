import './mailguard.js';
import { sql, note as metaNote } from './db.js';

// One-off emails Koko sends to his whole list from the admin. Each address gets a letter once.
const FROM = process.env.EMAIL_FROM || 'Koko Chidozie <hello@kokochidozie.com>';
const REPLY_TO = process.env.EMAIL_REPLY_TO || 'hello@kokochidozie.com';
const SITE = 'https://www.kokochidozie.com';
const link = (path, label) => `<a href="${SITE}${path}?code=XMAS25&amp;utm_source=email&amp;utm_campaign=boxing-day-2026" style="color:#2E45F5;font-weight:700">${label}</a>`;

// The letter the admin shows. "at" is when it goes out by itself (Lagos time). It can start up to 12 hours late, never later.
// Earlier letters stay recorded in kc_letters: christmas-2026 went out on 24 December.
export const LETTER = {
  id: 'boxing-day-2026',
  kind: 'boxing_day',
  at: '2026-12-26T10:00:00+01:00',
  subject: 'For your friend who runs a business',
  body: `<p>Hi there,</p>
<p>Happy Boxing Day. I hope you've eaten well.</p>
<p>I want to tell you about a gift I once gave a friend. She runs her own business, and she was handling all her social media pages by herself. So I decided to help her with them.</p>
<p>It was a simple thing for me to do. But it helped her business grow, and to her, it was invaluable.</p>
<p>So if you have a friend, or somebody you love, who runs a business, think about giving them something that helps it grow. You're investing in them and in what they're building, and they'll still be using it long after the holidays.</p>
<p>If you'd like to do that, you can gift them a 1-hour call with me. I'll go through their ads, website and numbers before we talk, and they'll leave knowing what to work on first in 2027.</p>
<p>Here's how it works. Book with your friend's name and brand, but use your own email. Once you've paid, I'll send you a link to pick a time, and you can forward it to them as their gift.</p>
<p>${link('/letstalk', 'Gift a 1-hour call')}</p>
<p>Your <strong>XMAS25</strong> code works for this too, until 31 December.</p>
<p>And if a call isn't right for them, help them with something you're good at. That's all I did.</p>
<p>Koko</p>`
};
const OFF = 'letter_off_' + LETTER.id;
const isOff = async () => (await sql`SELECT value FROM kc_meta WHERE key = ${OFF}`)[0]?.value === 'off';
export const holdLetter = (off) => metaNote(OFF, off ? 'off' : 'on');
const unsubUrl = (vid) => `${SITE}/api/unsubscribe?u=${encodeURIComponent(vid)}`;
export const letterHtml = (vid) => `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;background:#FFFFFF;color:#17183B;font-family:Helvetica,Arial,sans-serif;font-size:16px;line-height:1.6">
<div style="max-width:520px;margin:0 auto;padding:28px 22px">${LETTER.body}
<p style="margin:28px 0 0;font-size:13px;color:#5A5C80">You're getting this because you left your email on kokochidozie.com. If you'd rather not get any more emails from me, <a href="${unsubUrl(vid)}" style="color:#5A5C80">unsubscribe here</a>. No hard feelings.</p></div></body></html>`;

async function post(to, vid, subject, key) {
  return fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'content-type': 'application/json', ...(key ? { 'Idempotency-Key': key } : {}) },
    body: JSON.stringify({ from: FROM, to: [to], reply_to: REPLY_TO, subject, html: letterHtml(vid),
      headers: { 'List-Unsubscribe': `<${unsubUrl(vid)}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } })
  });
}

export async function sendLetterTest(to) {
  const r = await post(to, 'test', '[Test] ' + LETTER.subject);
  return r.ok ? { ok: true } : { ok: false, error: 'Resend said: ' + (await r.text()).slice(0, 200) };
}

// Everyone with an email who hasn't unsubscribed (under any visit) and hasn't had this letter.
const waiting = () => sql`SELECT lower(trim(p.email)) AS email, min(p.vid) AS vid FROM kc_popup p
  WHERE p.email IS NOT NULL
    AND NOT EXISTS (SELECT 1 FROM kc_popup u WHERE lower(trim(u.email)) = lower(trim(p.email)) AND u.unsubscribed_at IS NOT NULL)
    AND NOT EXISTS (SELECT 1 FROM kc_letters l WHERE l.letter = ${LETTER.id} AND l.email = lower(trim(p.email)))
    AND NOT EXISTS (SELECT 1 FROM kc_email_log g WHERE g.to_email = lower(trim(p.email)) AND (g.bounced_at IS NOT NULL OR g.complained_at IS NOT NULL))
  GROUP BY 1 ORDER BY 1`;
export async function letterStatus() {
  const s = await sql`SELECT count(*)::int AS n FROM kc_letters WHERE letter = ${LETTER.id}`;
  return { subject: LETTER.subject, at: LETTER.at, off: await isOff(), sent: s[0].n, waiting: (await waiting()).length };
}

// Sends for up to 40 seconds at a time; the admin keeps calling until nobody is waiting.
export async function sendLetterBatch(ms = 40000, gap = 600) {
  const stop = Date.now() + ms;
  let sent = 0;
  for (const p of await waiting()) {
    if (Date.now() > stop) break;
    const mine = await sql`INSERT INTO kc_letters (letter, email) VALUES (${LETTER.id}, ${p.email}) ON CONFLICT DO NOTHING RETURNING email`;
    if (!mine.length) continue;
    let r, err = '';
    try {
      r = await post(p.email, p.vid, LETTER.subject, `${LETTER.id}/${p.email}`);
      if (!r.ok) err = `${r.status} ${(await r.text()).slice(0, 200)}`;
    } catch (e) { err = 'network ' + e.message; }
    if (err) {
      await metaNote('email_fail', `${LETTER.id} to ${p.email}: ${err}`.slice(0, 300));
      // A bad address stays claimed so it isn't tried again. Anything else (like the daily limit) is released, and sending pauses.
      if (!/^422/.test(err)) {
        await sql`DELETE FROM kc_letters WHERE letter = ${LETTER.id} AND email = ${p.email}`;
        return { ok: false, sent, error: /quota/i.test(err) ? "You've reached Resend's sending limit for now. Tap Send again tomorrow and it carries on with the people left." : 'Sending stopped: ' + err };
      }
    } else {
      sent++;
      try {
        const j = await r.json();
        if (j.id) await sql`INSERT INTO kc_email_log (id, to_email, kind, grp, subject, ref) VALUES (${j.id}, ${p.email}, ${LETTER.kind}, 'letter', ${LETTER.subject}, ${p.vid}) ON CONFLICT (id) DO NOTHING`;
      } catch (e) { console.error('letter log failed', e?.message); }
    }
    await new Promise((x) => setTimeout(x, gap));
  }
  return { ok: true, sent };
}

// The 5-minute job calls this: sends the letter once its time comes, unless Koko has stopped it.
export async function sendIfDue() {
  const late = Date.now() - Date.parse(LETTER.at);
  if (late < 0 || late > 12 * 36e5 || await isOff()) return null;
  return sendLetterBatch();
}
