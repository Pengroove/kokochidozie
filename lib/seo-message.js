// The words that go out about a website check: the results email, and the outreach note Koko can send a prospect.
const cap = (t) => String(t).replace(/^./, (c) => c.toUpperCase());
const list = (a) => (a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a.at(-1) : a[0]);
// Searches a shop can make a good page for come before broad ones like "best brands" or "price list".
const broad = (q) => /\b(best|brands?|price|prices|cost|sale|how|where|what|cheap|list)\b/.test(q);
// A service is booked, a product is delivered, so the advice changes.
const SERVICE = /\b(agency|agencies|services?|consult\w*|coach\w*|training|lessons?|classes|salon|spa|clinic|dent\w+|doctor|law\w*|account\w+|clean\w+|repairs?|photograph\w+|videograph\w+|design\w*|plann\w+|events?|make ?up artist|barber|gym|hotel|apartments?|rental|hire|logistics|marketing|develop\w+|installation)\b/i;
// When a site can't be read at all, its pages may exist unseen, so that problem is the message instead.
export function facts(row) {
  const all = row.audit?.searches || [], head = all[0]?.q, missing = all.filter((x) => x.has !== 'page').sort((a, b) => (a.q === head) - (b.q === head) || (a.has === 'mention') - (b.has === 'mention') || broad(a.q) - broad(b.q)).map((x) => x.q);
  const city = String(row.place || '').split(',')[0].trim(), top = (row.audit?.found || [])[0] || null;
  return { service: SERVICE.test(row.sell || ''), total: all.length, has: all.length - missing.length, missing, city, top, use: all.length >= 4 && missing.length > 0 && !['empty', 'blocked'].includes(top?.id) };
}

export function outreach(row, link) {
  const f = facts(row), where = f.city ? ` in ${f.city}` : '', q = f.missing.slice(0, 3).map((x) => `"${x}"`);
  if (f.use) {
    const saw = `People are searching Google for ${list(q)}, and ${q.length > 1 ? "you don't have a page for any of those" : "you don't have a page for that"}.`;
    return {
      subject: `${row.host} and "${f.missing[0]}"`,
      email: `Hi [name],\n\nI was on ${row.host} and noticed something. ${saw} So when someone${where} types one of them in, they're more likely to end up buying from someone else.\n\nThe first thing I'd do is make a page for "${f.missing[0]}", ${f.service ? 'saying what you do, what it costs and how to book' : 'with your products, your prices and how delivery works on it'}.\n\nI put the full list together for you, with the steps, here: ${link}\n\nIt's free and you can do it yourself. If you'd rather have me do it with you, just reply to this.\n\nKoko`,
      dm: `Hi [name], I was on ${row.host} and noticed ${q.length > 1 ? 'people search Google for ' + list(q.slice(0, 2)) + " but you don't have a page for either" : 'people search Google for ' + q[0] + " but you don't have a page for it"}, so they're more likely to buy from someone else. I put the full list and what to do first here, it's free: ${link}`
    };
  }
  if (!f.top) return null;
  const t = f.top.title.replace(/^(Your|You|Our|Google|The|Some|We)\b/, (w) => w.toLowerCase().replace('google', 'Google')).replace(/^we /, 'I ').replace(/^i /, 'I ');
  return {
    subject: `Something I noticed on ${row.host}`,
    email: `Hi [name],\n\nI was on ${row.host} and noticed ${t}. ${f.top.why}\n\nI wrote down what to fix first, with the steps, here: ${link}\n\nIt's free and you can do it yourself. If you'd rather have me do it with you, just reply to this.\n\nKoko`,
    dm: `Hi [name], I was on ${row.host} and noticed ${t}. I wrote down how to fix it here, it's free: ${link}`
  };
}

const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// The results email. It has to be worth reading even if they never tap the button.
export function results(row, link) {
  const f = facts(row), btn = (t) => `<p style="margin:24px 0;text-align:center"><a href="${link}" style="display:inline-block;background:#FFD84D;color:#17183B;font-weight:700;text-decoration:none;padding:14px 26px;border-radius:999px;border:2px solid #17183B">${t}</a></p>`;
  const h1 = (t) => `<h1 style="font-family:Georgia,serif;font-weight:400;font-size:30px;line-height:1.15;margin:0 0 14px;text-align:center">${t}</h1>`, h2 = (t) => `<h2 style="font-size:18px;line-height:1.3;margin:30px 0 6px">${t}</h2>`;
  const fix = (x) => (x.fix || []).slice(0, 3).map((t) => `<li style="margin:0 0 6px">${esc(t)}</li>`).join('');
  if (f.use) {
    const show = f.missing.slice(0, 4), first = f.missing[0];
    return { subject: `${f.missing.length} searches ${row.host} has no page for`, preview: `Including "${first}"`, body: h1(`People search for these. ${esc(row.host)} has no page for them.`)
      + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:separate;border-spacing:0 6px">${show.map((q) => `<tr><td style="background:#F1F6FF;border-radius:12px;padding:12px 16px;font-size:16px">${esc(q)}</td></tr>`).join('')}</table>`
      + btn(f.missing.length > show.length ? `See all ${f.missing.length} and what to do first` : 'See what to do first')
      + `<p>When someone types one of these into Google, there's no page of yours made for it. They're more likely to buy from a business that has one.</p>`
      + h2(`Start with a page for "${esc(first)}"`)
      + `<ol style="margin:0 0 14px;padding-left:22px"><li style="margin:0 0 6px">Make a new page and call it "${esc(cap(first))}".</li><li style="margin:0 0 6px">${f.service ? 'Say what you do, who it is for and what it costs, with photos or examples of your work.' : 'Put the products that match on it, with photos and prices.'}</li><li style="margin:0 0 6px">${f.service ? `Answer what people ask you before they book: how it works, how long it takes${f.city ? ', where in ' + esc(f.city) + ' you work' : ''} and how to pay.` : `Answer what buyers ask you most: options, how long it takes${f.city ? ', delivery in ' + esc(f.city) : ', delivery'} and how to pay.`}</li></ol>`
      + (f.top && f.top.level === 1 ? h2('Then fix this') + `<p style="margin:0 0 8px"><b>${esc(f.top.title)}.</b> ${esc(f.top.why)}</p><ol style="margin:0;padding-left:22px">${fix(f.top)}</ol>` : '') };
  }
  if (f.top) return { subject: `What to fix first on ${row.host}`, preview: f.top.title, body: h1(esc(f.top.title)) + `<p>${esc(f.top.why)}</p>` + btn('See everything I found') + h2('How to fix it') + `<ol style="margin:0;padding-left:22px">${fix(f.top)}</ol>` };
  return { subject: `${row.host} has the basics right`, preview: 'What to work on next', body: h1(`${esc(row.host)} has the basics right`) + '<p>I found nothing big to fix. The next step is more pages that answer what your customers search for.</p>' + btn('Open my results') };
}
