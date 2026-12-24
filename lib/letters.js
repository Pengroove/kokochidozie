import { sql, note as metaNote } from './db.js';

// One-off emails Koko sends to his whole list from the admin. Each address gets a letter once.
const FROM = process.env.EMAIL_FROM || 'Koko Chidozie <hello@kokochidozie.com>';
const REPLY_TO = process.env.EMAIL_REPLY_TO || 'hello@kokochidozie.com';
const SITE = 'https://www.kokochidozie.com';
const link = (path, label) => `<a href="${SITE}${path}?code=XMAS25&amp;utm_source=email&amp;utm_campaign=christmas-2026" style="color:#2E45F5;font-weight:700">${label}</a>`;

export const LETTER = {
  id: 'christmas-2026',
  subject: 'Quick hello before Christmas \u{1F384}',
  body: `<p>Hi there,</p>
<p>I'm Koko. You left your email on my site, so I thought I'd say hello before Christmas.</p>
<p>I've been in marketing long enough to know you don't ask somebody to marry you on the first date. You say hello, you send them something useful, and you wait a while before you ask for anything.</p>
<p>I'm about to break that rule, because the new year is a week away and I'd rather ask you now than in February: do you have a marketing plan for 2027?</p>
<p>If you don't, or it's still only in your head, let's work on it together. It's what I've been doing with brands for the last 3 years. In that time I've managed over $2 million in ad spend and helped them make over $6 million in sales.</p>
<p>There are two ways we can talk. Since Christmas is on the 25th, both are 25% off with the code <strong>XMAS25</strong> until 31 December.</p>
<p><strong>1-hour consultation: \u20A675,000</strong> (normally \u20A6100,000)<br>I look at your ads, website and numbers before the call, then we work out your 2027 plan together.<br>${link('/letstalk', 'Book the 1-hour consultation')}</p>
<p><strong>15-minute chat: \u20A622,500</strong> (normally \u20A630,000)<br>If you only have one or two things you want to talk through.<br>${link('/chat', 'Book the 15-minute chat')}</p>
<p>And if it's too soon, I understand. It's only our first date.</p>
<p>Merry Christmas,</p>
<p>Koko</p>`
};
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
  return { subject: LETTER.subject, sent: s[0].n, waiting: (await waiting()).length };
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
      await metaNote('email_fail', `christmas to ${p.email}: ${err}`.slice(0, 300));
      // A bad address stays claimed so it isn't tried again. Anything else (like the daily limit) is released, and sending pauses.
      if (!/^422/.test(err)) {
        await sql`DELETE FROM kc_letters WHERE letter = ${LETTER.id} AND email = ${p.email}`;
        return { ok: false, sent, error: /quota/i.test(err) ? "You've reached Resend's sending limit for now. Tap Send again tomorrow and it carries on with the people left." : 'Sending stopped: ' + err };
      }
    } else {
      sent++;
      try {
        const j = await r.json();
        if (j.id) await sql`INSERT INTO kc_email_log (id, to_email, kind, grp, subject, ref) VALUES (${j.id}, ${p.email}, 'christmas', 'letter', ${LETTER.subject}, ${p.vid}) ON CONFLICT (id) DO NOTHING`;
      } catch (e) { console.error('letter log failed', e?.message); }
    }
    await new Promise((x) => setTimeout(x, gap));
  }
  return { ok: true, sent };
}
