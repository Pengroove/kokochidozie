const out = document.getElementById('out'), id = new URLSearchParams(location.search).get('id') || '';
const h = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids.filter((k) => k != null && k !== false)); return e; };
const icon = (d, c) => { const t = document.createElement('template'); t.innerHTML = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`; return t.content.firstChild; };
const tick = () => icon('M5 13l4 4 10-10', '#2E45F5'), cross = () => icon('M6 6l12 12M18 6L6 18', '#B3261E');
const title = (a, b) => h('h2', 'serif', a + ' ' + b);
const api = async (path, body) => { const r = await fetch(path, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {}); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'Something went wrong. Please try again.'); return j; };
const btn = (label, fn, cls = 'btn') => { const b = h('button', cls, label); b.type = 'button'; b.addEventListener('click', () => fn(b)); return b; };
const link = (label, href, cls) => { const a = h('a', cls, label); a.href = href; return a; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const say = (box, msg) => { box.textContent = msg; box.classList.remove('hidden'); };
const visit = (u) => { const a = link(u.replace(/^https?:\/\/(www\.)?/, ''), /^https?:/.test(u) ? u : '#'); a.target = '_blank'; a.rel = 'noopener nofollow'; return a; };
let D, visitors = 100, rate = 2;

const money = (n) => new Intl.NumberFormat('en', { style: 'currency', currency: D.currency, currencyDisplay: 'narrowSymbol', maximumFractionDigits: n % 1 ? 2 : 0 }).format(n);
function cta() {
  if (D.open) return null;
  if (!D.selling) return null;
  if (!D.ready) return link(`Get every fix written for you, ₦${D.full.toLocaleString('en')}`, '#you', 'go');
  const err = h('p', 'err hidden'); err.setAttribute('role', 'alert'); err.style.marginTop = '14px';
  return h('div', null, btn(`Get every fix written for you, ₦${D.full.toLocaleString('en')}`, async (b) => {
    b.disabled = true; err.classList.add('hidden');
    try { const j = await api('/api/seo-pay', { id }); if (j.url) location.href = j.url; else location.reload(); }
    catch (e) { say(err, e.message); b.disabled = false; }
  }, 'go'), err);
}
// Each problem, said as the thing to do about it.
const city = () => (D.place || '').split(',')[0].trim();
const DO = { blocked: 'Let Google back into your website', noindex: 'Take your pages out of hiding', empty: 'Make your words readable to Google', https: 'Make your website secure', canonical: 'Stop pointing Google to another website', mobile: 'Make your website fit phones', 'title-missing': 'Give every page a title', 'title-vague': 'Say what you sell in your homepage title', thin: 'Say more about what you sell', slow: 'Make your website open faster', content: 'Answer the questions customers ask before buying', 'title-same': 'Give each page its own title', h1: 'Add a main heading to your homepage', 'h1-vague': 'Say what you sell in your main heading', details: 'Show Google who is behind the business', 'product-data': 'Get your prices showing on Google', 'ai-blocked': 'Let AI tools read your website', desc: 'Write the text people read under your link', sitemap: 'Give Google a list of your pages', dead: 'Fix the broken links', two: 'Use one web address', http: 'Send everyone to the secure version', alt: 'Describe your photos', contact: 'Show people how to reach you' };
const doing = (f) => (f.id === 'place' && city() ? `Say that you serve ${city()}` : DO[f.id] || f.title);
const cap = (t) => { for (const p of (D.place || '').split(',').map((x) => x.trim()).filter((x) => x.length > 2)) t = t.replace(new RegExp('\\b' + p.replace(/[^\w\s-]/g, '') + '\\b', 'gi'), p); return t.replace(/^./, (c) => c.toUpperCase()); };
const service = () => /\b(agency|agencies|services?|consult\w*|coach\w*|training|lessons?|classes|salon|spa|clinic|dent\w+|doctor|law\w*|account\w+|clean\w+|repairs?|photograph\w+|videograph\w+|design\w*|plann\w+|events?|make ?up artist|barber|gym|hotel|apartments?|rental|hire|logistics|marketing|develop\w+|installation)\b/i.test(D.sell || '');
// Broad searches like "best brands" are hard for one shop to make a page for, so they come last.
const broad = (q) => /\b(best|brands?|price|prices|cost|sale|how|where|what|cheap|list)\b/.test(q);
// If the site couldn't be read, its pages may exist unseen, so nothing is called missing.
const unread = () => D.found.some((f) => ['empty', 'blocked'].includes(f.id));
const gaps = () => D.searches.filter((x) => x.has !== 'page');
// The first three jobs: anything keeping Google out, then a page for a search they're missing, then the rest in order.
function plan() {
  const g = unread() ? null : [...gaps()].sort((a, b) => (a.q === D.searches[0].q) - (b.q === D.searches[0].q) || (a.has === 'mention') - (b.has === 'mention') || broad(a.q) - broad(b.q))[0], stop = D.found.filter((f) => f.level === 1), rest = D.found.filter((f) => f.level > 1 && !(g && f.id === 'content'));
  const all = [...stop.slice(0, 2), ...(g ? [{ page: g.q }] : []), ...stop.slice(2), ...rest]; return { first: all.slice(0, 3), then: all.slice(3) };
}
function intro() {
  const n = D.searches.length, has = n - gaps().length, shut = D.found.some((f) => ['blocked', 'empty'].includes(f.id) || (f.id === 'noindex' && f.level === 1)), s = h('section', 'said'); s.id = 'top';
  const [t, sub] = shut ? [D.found.some((f) => f.id === 'empty') ? `Google and AI open ${D.host} and find almost no words` : `${D.host} is telling Google to stay out`, 'Until that changes, people searching for what you sell will have a hard time finding you. Start with the first fix below.']
    : n >= 4 ? [has === n ? `You have a page for all ${n} of the searches I checked` : `I found ${n} things your customers search for. You have a page for ${has || 'none'}${has ? '' : ' of them'}.`, has === n ? "That's a strong start. The next step is making those pages better than the ones ranking above you." : `When someone types in one of ${has ? `the other ${n - has}` : 'these'}, Google has no page of yours made for it, so they're more likely to buy from someone else.`]
    : [D.found.length ? `Here's what to fix first on ${D.host}` : `${D.host} has the basics right`, `I read ${D.read === 1 ? 'one page' : D.read + ' pages'} of your website.`];
  s.append(h('h1', 'serif', t), h('p', 'lead', sub));
  if (D.fixed) s.append(h('p', 'fix', D.fixed.length ? `Fixed since your first check: ${D.fixed.join('. ')}.` : "Nothing from your first check has changed yet. If you've just made a change, give it a few minutes and check again."));
  const row = h('div', 'row noprint', D.open && D.ready ? link('Go to my written fixes', '#written', 'go') : link('Show me what to do first', '#first', 'go')); if (D.open) row.append(btn('Save as PDF', () => print())); s.append(row); return s;
}
function searchList() {
  if (D.searches.length < 4) return null;
  const s = h('section', 'part'); s.id = 'searches';
  s.append(h('h2', 'serif', 'What people type into Google'), h('p', null, `These are Google's own suggestions around "${D.sell}". ${unread() ? "I couldn't read your website properly, so I can't tell which ones you already cover. Once it's fixed, check again." : 'The ones marked "No page" are pages you could make.'}`));
  const say = { page: ['yes', 'You have a page'], mention: ['half', 'Only mentioned'], no: ['no', 'No page'] };
  s.append(h('div', 'panel1', h('ul', 'srch', ...[...D.searches].sort((a, b) => (a.has === 'page') - (b.has === 'page')).map((x) => h('li', null, h('span', null, x.q), unread() && x.has !== 'page' ? null : h('b', say[x.has][0], say[x.has][1])))))); return s;
}
function step(f, i) {
  const x = h('div');
  if (f.page) {
    const q = cap(f.page), t = q.length + D.business.length + 3 <= 60 ? `${q} | ${D.business}` : q, others = gaps().filter((g) => g.q !== f.page).length;
    x.append(h('h3', null, `Make a page for "${f.page}"`), h('p', null, "People already search for this and you have nothing for Google to show them."),
      h('ol', null, h('li', null, 'Make a new page and use this as its title and main heading:')), copyBox('Title', t),
      Object.assign(h('ol', null, h('li', null, service() ? 'Say what you do, who it is for and what it costs, with photos or examples of your work.' : 'Show the products that match, with photos and prices.'), h('li', null, service() ? `Answer what people ask before they book: how it works, how long it takes${city() ? ', where in ' + city() + ' you work' : ''} and how to pay.` : `Answer what a buyer would ask you: sizes or options, how long it takes, delivery${city() ? ' in ' + city() : ''} and how to pay.`), h('li', null, 'Link to it from your homepage or menu so Google and customers can get to it.')), { start: 2 }));
    if (others) x.append(h('p', 'small', `Then do the same for the other ${others === 1 ? 'one' : others}, one a week.`));
  } else {
    x.append(h('h3', null, doing(f)), h('p', null, f.why)); if (f.seen) x.append(h('p', 'seen', f.seen));
    if (f.fix) x.append(h('ol', null, ...f.fix.map((t) => h('li', null, t))));
    if (f.pages && f.pages.length > 1) x.append(h('details', 'pg', h('summary', null, `See the ${f.pages.length} pages`), ...f.pages.map(visit)));
  }
  return h('div', 'do', h('strong', null, String(i + 1)), x);
}
function firstThree() {
  const p = plan(), s = h('section', 'part'); s.id = 'first'; if (!p.first.length) return null;
  s.append(h('h2', 'serif', p.first.length === 1 ? 'Do this first' : `Do these ${p.first.length} things first`), h('p', null, 'In this order. You can do them yourself or send this page to whoever runs your website.'), ...p.first.map(step));
  if (!D.open) { const c = cta(); if (c) s.append(c); } return s;
}
const cutAt = (t, n) => (t.length > n ? t.slice(0, n).replace(/\s+\S*$/, '') + ' ...' : t);
function listing(p, label) {
  const url = new URL(p.url), path = url.pathname.split('/').filter(Boolean);
  return h('div', 'gres', label ? h('p', 'ex', label) : null, h('p', 'gs', h('span', 'gi', D.host[0].toUpperCase()), h('span', null, h('b', null, D.business), h('small', null, url.origin + (path.length ? ' › ' + path.join(' › ') : '')))),
    h('p', 'gt' + (p.title ? '' : ' none'), p.title ? cutAt(p.title, 60) : 'No title on this page'), h('p', 'gd' + (p.desc || p.hide ? '' : ' none'), p.hide ? '' : p.desc ? cutAt(p.desc, 155) : 'No description, so Google picks random words from your page.'));
}
function google() {
  const s = h('section', 'part panel1'); s.id = 'google';
  const box = h('div'), pick = h('div', 'row gpick noprint'), note = h('p');
  const show = (i) => {
    const p = D.listings[i], bad = []; box.replaceChildren(listing(p, 'Now'));
    if (!p.title) bad.push('has no title'); else if (p.title.length > 65) bad.push('has a title that gets cut off'); else if (p.title.length < 15) bad.push('has a title too short to say what you sell');
    if (!p.desc) bad.push('has no description'); else if (p.desc.length > 165) bad.push('has a description that gets cut off');
    note.textContent = bad.length ? `This is how you look on Google. This page ${bad.join(' and ')}, so there is less reason to pick you over the next result.` : 'This is how you look on Google. The title and description on this page are a good length.';
    // With what they sell, the homepage gets a clearer title to compare against.
    if (i === 0 && D.ready && D.found.some((f) => f.id === 'title-vague' || f.id === 'title-missing')) { const base = D.sell.trim().replace(/^./, (c) => c.toUpperCase()) + ' in ' + D.place.split(',')[0].trim(), full = base + ' | ' + D.business; const g = listing({ ...p, title: full.length <= 60 ? full : base, hide: !p.desc }, 'A clearer title'); g.classList.add('gnew'); box.append(g); }
    [...pick.children].forEach((b, k) => b.setAttribute('aria-pressed', k === i));
  };
  if (D.listings.length > 1) D.listings.forEach((p, i) => pick.append(btn(i ? decodeURIComponent(new URL(p.url).pathname.split('/').filter(Boolean).pop() || 'page').replace(/[-_]/g, ' ').slice(0, 24) : 'Homepage', () => show(i))));
  s.append(h('div', 'split', h('div', null, h('h2', 'serif', 'What people see before they tap'), note, h('p', 'small', 'Sometimes Google changes the wording itself.')), h('div', null, pick, box))); show(0); return s;
}
function reach() {
  const no = D.access.filter((x) => !x.ok).map((x) => x.name), few = D.words < 100, s = h('section', 'part panel1'); s.id = 'reach';
  s.append(h('div', 'split', h('div', null, h('h2', 'serif', no.length || few ? "AI can't read all of your website" : 'AI can read your website'), h('p', null, no.length ? `More people now ask AI what to buy. Your website tells ${no.length > 1 ? no.slice(0, -1).join(', ') + ' and ' + no.at(-1) : no[0]} to stay out, so ${no.length > 1 ? 'they are' : 'it is'} less likely to mention you.` : few ? 'It is allowed in, but finds almost no words on your homepage.' : "More people now ask AI what to buy, and yours is open to all of the main ones. What they say about you depends on the words on your pages.")),
    h('div', null, h('p', 'ql', `The first words it finds on your homepage`), h('p', 'quote', D.reads ? D.reads + (D.reads.length > 350 ? ' ...' : '') : 'Nothing. Your text only appears after extra code runs, and most AI tools never see it.'))));
  return s;
}

const digits = (v) => { const [a, ...b] = v.replace(/[^\d.]/g, '').split('.'); return a.replace(/\B(?=(\d{3})+$)/g, ',') + (b.length ? '.' + b.join('').slice(0, 2) : ''); };
function loss() {
  const s = h('section', 'part blk navy loss'); s.id = 'loss';
  const big = h('p', 'big serif'), sum = h('p', 'sum'), year = h('p', 'per'), dots = h('div', 'dots'); dots.setAttribute('aria-hidden', 'true');
  big.setAttribute('aria-live', 'polite');
  for (let i = 0; i < 100; i++) dots.append(h('b'));
  const cur = h('select'); [['NGN', '₦'], ['USD', '$'], ['GBP', '£']].forEach(([v, t]) => { const o = h('option', null, t); o.value = v; cur.append(o); }); cur.value = D.currency; cur.setAttribute('aria-label', 'Currency');
  const pr = h('input'); pr.type = 'text'; pr.inputMode = 'decimal'; pr.placeholder = '100,000'; pr.id = 'price'; pr.value = D.price ? digits(String(D.price)) : '';
  const lab = h('label', 'ql', 'Price of your main product or service'); lab.htmlFor = 'price';
  const paint = () => {
    const buyers = visitors * rate / 100, on = D.price > 0;
    big.textContent = on ? money(buyers * D.price) : '?'; year.textContent = on ? `a month, or about ${money(buyers * D.price * 12)} a year` : 'Add your price to see it';
    [...dots.children].forEach((d, i) => { d.className = i < rate ? 'y' : ''; });
    sum.textContent = `${visitors.toLocaleString('en')} visitors from Google, and ${rate} in every 100 buy. That's ${buyers} ${buyers === 1 ? 'customer' : 'customers'}${on ? ` at ${money(D.price)} each` : ''}.`;
    s.querySelectorAll('[data-v]').forEach((b) => b.setAttribute('aria-pressed', +b.dataset.v === visitors)); s.querySelectorAll('[data-r]').forEach((b) => b.setAttribute('aria-pressed', +b.dataset.r === rate));
  };
  const read = () => { pr.value = digits(pr.value); D.price = Math.min(1e10, +pr.value.replace(/,/g, '') || 0); D.currency = cur.value; paint(); };
  pr.addEventListener('input', read); cur.addEventListener('change', read);
  const group = (label, vals, key, fn) => { const r = h('div', 'row'); vals.forEach((v) => { const b = btn(v.toLocaleString('en'), () => { fn(v); paint(); }); b.dataset[key] = v; r.append(b); }); r.setAttribute('role', 'group'); r.setAttribute('aria-label', label); return h('div', 'ctl noprint', h('span', null, label), r); };
  s.append(h('h2', 'serif', 'What a few more customers would be worth'), h('p', 'lead', 'Put in the price of your main product or service. This is what you could make if more people found you on Google.'),
    h('div', 'split', h('div', null, h('div', 'q', lab, h('div', 'two', cur, pr)), group('Visitors from Google in a month', [100, 300, 1000], 'v', (v) => { visitors = v; }), group('Buyers in every 100 visitors', [1, 2, 3], 'r', (v) => { rate = v; })), h('div', null, big, year, dots, sum)),
    h('p', 'small', 'This is an estimate. Most online stores average between 1 and 3 buyers in every 100 visitors, so it starts at 2. How many visitors you could get depends on how many people search for what you sell.'));
  paint(); return s;
}

function compare() {
  const s = h('section', 'part panel1'); s.id = 'compare'; const R = D.rival, me = D.stats;
  s.append(h('h2', 'serif', R ? `You and ${R.host}` : 'See what your competitor has'), h('p', null, R ? (R.searches?.length >= 4 && !unread() ? `They have a page for ${R.searches.filter((x) => x.has === 'page').length} of the ${R.searches.length} searches. You have a page for ${D.searches.filter((x) => x.has === 'page').length}.` : 'A tick shows who is ahead on each one.') : 'Who do your customers buy from when they don\'t buy from you? Add their website and see what they have that you don\'t.'));
  if (R) {
    const o = R.stats, yn = (v) => (v ? 'Yes' : 'No'), pct = (d) => d[0] / d[1];
    const pg = (l) => l.filter((x) => x.has === 'page').length, rows = [...(!unread() && R.searches?.length >= 4 && R.searches.length === D.searches.length ? [['Searches with a page', pg(D.searches), pg(R.searches), (v) => `${v} of ${R.searches.length}`]] : []), ['Pages listed for Google', me.pages, o.pages, (v) => (v == null ? 'No list found' : v >= 3000 ? '3,000+' : v.toLocaleString('en'))], ['Words on a typical page', me.words, o.words, (v) => v.toLocaleString('en')],
      ['Pages with a description', pct(me.desc), pct(o.desc), (v) => Math.round(v * 100) + '%'], ['Blog or guides', me.blog, o.blog, yn], ['Business details Google and AI can read', me.details, o.details, yn],
      ['Search and AI tools allowed in', me.ai, o.ai, (v) => v + ' of 5'], ['Time before the page starts loading', -me.reply, -o.reply, (v) => (-v / 1000).toFixed(1) + 's']];
    const cell = (v, w, f) => h('td', f(v) !== f(w) && +(v || 0) > +(w || 0) ? 'win' : '', f(v));
    s.append(h('table', 'cmp', h('thead', null, h('tr', null, h('th', null, ''), h('th', null, 'You'), h('th', null, 'Them'))), h('tbody', null, ...rows.map(([n, a, b, f]) => { const t = h('th', null, n); t.scope = 'row'; return h('tr', null, t, cell(a, b, f), cell(b, a, f)); }))),
      h('p', 'small', "These are the parts you control. Other websites linking to you matters too, and that isn't counted here."));
  }
  const i = h('input'); i.type = 'text'; i.inputMode = 'url'; i.placeholder = 'www.theirbrand.com'; i.maxLength = 300; i.setAttribute('aria-label', "Competitor's website"); i.autocapitalize = 'none';
  const err = h('p', 'err hidden'); err.setAttribute('role', 'alert'); err.style.marginTop = '14px'; const go = h('button', 'go', R ? 'Compare another' : 'Compare');
  const f = h('form', 'inl noprint', i, go); f.noValidate = true;
  f.addEventListener('submit', async (e) => { e.preventDefault(); err.classList.add('hidden'); if (!i.value.trim()) return i.focus(); go.disabled = true; go.textContent = 'Checking their site'; try { await api('/api/seo-check', { id, rival: i.value.trim() }); await refresh(); document.getElementById('compare').replaceWith(compare()); } catch (x) { say(err, x.message); go.disabled = false; go.textContent = 'Compare'; } });
  s.append(f, err); return s;
}

// Keeps the results for them, and lets me follow up. Asking AI costs money, so it waits for this too.
function you() {
  const s = h('section', 'part panel1 noprint'); s.id = 'you';
  s.append(h('h2', 'serif', D.aiOn ? 'Find out who AI recommends' : 'Get this in your email'), h('p', null, D.aiOn ? "I'll ask AI the questions your customers would ask, show you who it names, and send you the link to this page." : "I'll send you the searches you're missing and what to do first, with the link to come back to the rest."));
  const F = [...(D.ready ? [] : [['sell', 'What do you sell?', 'e.g. leather bags for women', 100], ['place', 'Where are your customers?', 'e.g. Lagos, Nigeria', 80]]), ['email', 'Your email', 'Your email', 160]], el = {};
  const box = h('div', D.ready ? 'ask1' : 'g2'), err = h('p', 'err hidden'); err.setAttribute('role', 'alert'); err.style.marginTop = '14px';
  F.forEach(([k, l, ph, m]) => { const i = h('input'); i.id = 'd_' + k; i.type = k === 'email' ? 'email' : 'text'; i.placeholder = ph; i.maxLength = m; if (k === 'email') i.autocomplete = 'email'; el[k] = i; if (D.ready) { i.setAttribute('aria-label', l); box.append(i); } else { const lb = h('label', 'ql', l); lb.htmlFor = i.id; box.append(h('div', 'q', lb, i)); } });
  const go = h('button', 'go', D.aiOn ? 'Ask AI' : 'Send it to me'), f = h('form', null, box, err); f.noValidate = true; (D.ready ? box : f).append(go);
  f.addEventListener('submit', async (e) => {
    e.preventDefault(); err.classList.add('hidden'); const label = go.textContent;
    for (const [k, m] of [['sell', 'Please add what you sell.'], ['place', 'Please add where your customers are.']]) if (el[k] && !el[k].value.trim()) { say(err, m); return el[k].focus(); }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(el.email.value.trim())) { say(err, 'Please check your email address.'); return el.email.focus(); }
    go.disabled = true; go.textContent = 'Sending'; const was = D.ready;
    try {
      await api('/api/seo-check', { id, price: D.price, currency: D.currency, ...Object.fromEntries(Object.entries(el).map(([k, i]) => [k, i.value.trim()])) }); await refresh();
      if (!was) { draw(); window.scrollTo(0, 0); } else { const done = h('section', 'part panel1', h('h2', 'serif', "It's on its way"), h('p', null, 'Check your email for the link. If you can\'t see it, look in spam.')); done.id = 'you'; s.replaceWith(...(showAi() ? [aiCard()] : []), done); }
      slow();
    } catch (x) { say(err, x.message); go.disabled = false; go.textContent = label; }
  });
  s.append(f); return s;
}

function problems() {
  const list = plan().then; if (!list.length && !D.good.length) return null;
  const s = h('section', 'part'); s.id = 'problems';
  if (list.length) s.append(h('h2', 'serif', 'After that'), h('p', null, 'Smaller jobs that help once the first ones are done. Tap one to see why it matters.'));
  list.forEach((f) => {
    if (f.page) { s.append(step(f, 3)); return; }
    const d = h('div', 'pin', h('p', null, f.why));
    if (f.seen) d.append(h('p', 'seen', f.seen));
    d.append(f.fix ? h('div', 'fix', h('b', null, 'How to do it'), h('ul', null, ...f.fix.map((x) => h('li', null, x)))) : h('p', 'small', D.selling ? 'The steps for this are in the full report.' : 'I can take you through this one on a call.'));
    if (f.pages && f.pages.length > 1) d.append(h('details', 'pg', h('summary', null, `See the ${f.pages.length} pages`), ...f.pages.map(visit)));
    s.append(h('details', 'p1', h('summary', null, h('h3', null, doing(f))), d));
  });
  if (D.good.length) s.append(h('details', 'p1', h('summary', null, tick(), h('h3', null, `What you already have right (${D.good.length})`)), h('div', 'pin', h('ul', 'good', ...D.good.map((g) => h('li', null, tick(), h('span', null, g)))))));
  return s;
}

function aiCard() {
  const s = h('section', 'part panel1'); s.id = 'ai';
  s.append(title('Does AI', 'recommend you?'));
  const a = D.ai;
  if (!a) { const w = h('p', 'wait', h('i'), h('span', null, 'Asking AI the questions your customers would ask. This takes about a minute.')); w.setAttribute('role', 'status'); s.append(w); return s; }
  if (!a.ok) { s.append(h('p', null, "We couldn't get answers from AI this time, so this part is left out. Everything else on this page is complete.")); return s; }
  s.append(h('p', 'lead', `I asked ${a.engine} ${a.byQ.length} questions a customer would ask, a few times each, without mentioning you.`));
  s.append(h('p', 'score', h('strong', 'serif', String(a.you)), h('b', null, `of ${a.answers} answers named ${D.business}`)));
  const max = a.answers, bar = (n, v, me) => { const u = h('u'); u.style.width = Math.max(v ? 3 : 0, v / max * 100) + '%'; return h('div', 'bar' + (me ? ' me' : ''), h('span', null, h('b', null, n), h('em', null, `${v} of ${max}`)), h('i', null, u)); };
  if (a.others.length) s.append(h('h3', null, 'How often each business came up'), h('div', 'bars', bar(D.business, a.you, true), ...a.others.map((o) => bar(o.name, o.n))));
  s.append(h('h3', null, 'What I asked'), h('ul', 'qs', ...a.byQ.map((q) => h('li', null, h('span', null, q.q), h('em', null, q.you ? `Named ${q.you} of ${q.asked}` : 'Not named')))));
  if (a.sites.length) s.append(h('h3', null, 'Websites AI got its answers from'), h('p', 'small', 'Getting your business listed or written about on these gives AI more reason to name you.'), h('ul', 'good', ...a.sites.map((x) => h('li', null, tick(), visit('https://' + x.site)))), a.moreSites ? h('p', 'small', `And ${a.moreSites} more in the full report.`) : '');
  const note = h('p', 'small', "AI gives different answers each time, so this shows how often you come up. It isn't a ranking, and nobody can promise you a spot."); note.style.marginTop = '16px'; s.append(note);
  return s;
}

function copyBox(label, text, code) {
  const b = btn('Copy', async () => {
    try { await navigator.clipboard.writeText(text); } catch { const t = h('textarea'); t.value = text; document.body.append(t); t.select(); document.execCommand('copy'); t.remove(); }
    b.textContent = 'Copied'; setTimeout(() => { b.textContent = 'Copy'; }, 1500);
  });
  b.setAttribute('aria-label', 'Copy ' + label);
  return h('div', 'cp', h('div', 'h', h('span', null, label), b), code ? h('pre', null, text) : h('p', 't', text));
}
function written() {
  const s = h('section', 'card'); s.id = 'written';
  s.append(title('Your fixes,', 'written for you'));
  const w = D.written;
  if (!w) {
    const box = h('p', 'wait', h('i'), h('span', null, 'Writing your fixes. This takes 1 to 3 minutes, and you can leave and come back to this link.')); box.setAttribute('role', 'status'); s.append(box); return s;
  }
  s.append(h('p', 'lead', 'Copy each one and paste it into your website. Anything in [square brackets] needs a detail from you. Read each one before you publish it.'));
  const sec = (t, sub) => { const x = h('h3', null, t); x.style.margin = '26px 0 ' + (sub ? '4px' : '12px'); s.append(x); if (sub) s.append(h('p', 'small', sub)); };
  sec('Page titles, descriptions and headings');
  w.pages.forEach((p) => s.append(h('div', 'w', h('p', 'u', visit(p.url), p.was ? ` Now: "${p.was}"` : ' Has no title now'), copyBox('Title', p.title), copyBox('Description', p.description), copyBox('Main heading', p.heading))));
  sec('Text for your homepage'); s.append(h('div', 'w', copyBox('About your business', w.about)));
  sec('Questions and answers', 'Add these to a product, service or help page.'); s.append(h('div', 'w', copyBox('All of them', w.faqs.map((f) => f.q + '\n' + f.a).join('\n\n'))));
  sec('Pages to write next', 'One a week is enough to start.');
  w.ideas.forEach((i) => s.append(h('div', 'w', h('p', 'u', `Someone searches: "${i.search}"`), h('h3', null, i.title), h('p', null, i.cover))));
  sec('Business details code', 'Paste it just above </head> on your homepage. Check the details are right first. If this looks unfamiliar, send it to whoever built your site.'); s.append(h('div', 'w', copyBox('Code', w.code, true)));
  return s;
}
function last() {
  if (D.open) {
    const s = h('section', 'blk butter noprint'), err = h('p', 'err hidden'); err.style.marginTop = '14px'; err.setAttribute('role', 'alert');
    s.append(title("Made", 'the changes?'), h('p', null, D.rechecksLeft ? `Check your site again to see what's fixed. You have ${D.rechecksLeft} repeat ${D.rechecksLeft === 1 ? 'check' : 'checks'} left. Google can take a few weeks to catch up with changes.` : "You've used all your repeat checks. Google can take a few weeks to catch up with changes."));
    if (D.rechecksLeft) s.append(btn('Check my site again', async (b) => { b.disabled = true; b.textContent = 'Checking your site'; err.classList.add('hidden'); try { await api('/api/seo-check', { again: id }); await load(); window.scrollTo(0, 0); } catch (e) { say(err, e.message); b.disabled = false; b.textContent = 'Check my site again'; } }, 'go'), err);
    return s;
  }
  const s = h('section', 'blk butter');
  if (!D.selling) { s.append(title('Want me to go through this', 'with you?'), h('p', null, "Book a call. We'll look at your results together and you'll leave knowing what to do and in what order."), link('Book a call', '/letstalk', 'go')); return s; }
  s.append(title('The', 'full report'), h('p', null, `Everything written for ${D.host}, ready to paste in. One payment, no subscription.`),
    h('ul', 'good', ...['How to fix all ' + D.found.length + ' problems, step by step' + (D.platform && !/Custom/.test(D.platform) ? ' for ' + D.platform : ''), 'New titles, descriptions and headings for your pages', 'Homepage text, questions and answers, and your business details code', '6 pages to write next, based on what customers search', 'A bigger AI check: 10 questions, 30 answers', '3 repeat checks after you make the changes'].map((t) => h('li', null, tick(), h('span', null, t)))), h('p', 'small', "It can't promise a position on Google or a mention by AI. It shows you what's in the way and how to fix it."));
  s.querySelector('.good').style.marginBottom = '16px'; s.append(cta()); return s;
}

// The AI part only takes space when there is something to show or it is on its way.
const showAi = () => D.ready && (D.mailed || D.open) && (D.ai ? D.ai.ok || D.aiOn : D.aiOn);
const draw = () => out.replaceChildren(...[intro(), searchList(), firstThree(), loss(), D.listings.length ? google() : null, problems(), D.access ? reach() : null, D.stats ? compare() : null, showAi() ? aiCard() : null, D.ready && (D.mailed || D.open) ? null : you(), D.open && D.ready ? written() : null, last()].filter(Boolean));
// A price typed on the page survives a refresh of the results.
async function refresh() { const p = D && [D.price, D.currency]; D = await api('/api/seo-report?id=' + encodeURIComponent(id)); if (p && !D.price) [D.price, D.currency] = p; }
async function load() { await refresh(); draw(); }
function message(t, sub, again) { const s = h('section', 'hero', h('h1', 'serif', t), h('p', 'lead', sub)); s.append(again ? btn('Try again', () => location.reload(), 'go') : link('Check a website', '/seo-check', 'go')); out.replaceChildren(s); }

(async () => {
  try { await load(); } catch (e) { return /find that report/.test(e.message) ? message("We couldn't find that report", 'Check the link in your email, or run a new check.') : message("Your results didn't open", 'Check your connection and try again.', true); }
  // Back from paying: Bachs can take a few seconds to confirm.
  if (new URLSearchParams(location.search).get('paid') && !D.open) {
    const note = h('section', 'blk butter', h('p', 'wait', h('i'), h('span', null, 'Confirming your payment'))); out.prepend(note);
    for (let i = 0; i < 15 && !D.open; i++) { await wait(4000); try { await load(); } catch {} if (!D.open) out.prepend(note); }
    if (!D.open) note.replaceChildren(h('p', null, "Your payment hasn't come through to us yet. We'll email you this link as soon as it does. If you were charged and hear nothing in 30 minutes, reply to your results email."));
  }
  slow();
})();

// The slower part runs on the server. If the phone drops the connection, we just keep looking for the result.
async function slow() {
  const need = () => D.ready && (D.mailed || D.open) && (D.open ? !D.written : !D.ai);
  if (!need()) return;
  let failed = false; api('/api/seo-ai', { id }).catch((e) => { failed = /didn't finish/.test(e.message); });
  for (let i = 0; i < 70 && need() && !failed; i++) {
    await wait(5000);
    try {
      const had = !!D.ai; await refresh(); const el = document.getElementById('ai');
      if (!had && D.ai) { if (showAi()) el ? el.replaceWith(aiCard()) : document.getElementById('compare')?.after(aiCard()); else if (el) el.remove(); }
      if (D.written && D.open) document.getElementById('written')?.replaceWith(written());
    } catch {}
  }
  if (need()) { const w = document.querySelector((D.open ? '#written' : '#ai') + ' .wait'); if (w) { w.classList.remove('wait'); w.replaceChildren(`This part didn't finish. `, btn('Try again', () => location.reload())); } }
}
