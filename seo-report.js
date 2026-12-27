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
  if (!D.selling) return link('Talk to me about fixing it', '/letstalk', 'go');
  if (!D.ready) return link(`Get every fix written for you, ₦${D.full.toLocaleString('en')}`, '#you', 'go');
  const err = h('p', 'err hidden'); err.setAttribute('role', 'alert'); err.style.marginTop = '14px';
  return h('div', null, btn(`Get every fix written for you, ₦${D.full.toLocaleString('en')}`, async (b) => {
    b.disabled = true; err.classList.add('hidden');
    try { const j = await api('/api/seo-pay', { id }); if (j.url) location.href = j.url; else location.reload(); }
    catch (e) { say(err, e.message); b.disabled = false; }
  }, 'go'), err);
}
function ring() {
  const c = 2 * Math.PI * 44, part = D.passed / D.total, t = document.createElement('template');
  t.innerHTML = `<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="44" fill="none" stroke="#E3E5F2" stroke-width="11"/><circle cx="50" cy="50" r="44" fill="none" stroke="#2E45F5" stroke-width="11" stroke-linecap="round" stroke-dasharray="${c * part} ${c}"/></svg>`;
  return h('div', 'ring', t.content.firstChild, h('div', null, h('strong', 'serif', String(D.passed)), h('span', null, `of ${D.total} checks`), h('span', null, 'passed')));
}
function intro() {
  const n = D.found.length, top = D.found.filter((f) => f.level === 1).length, x = h('div');
  x.append(h('h1', 'serif', n && !top ? `${n} ${n === 1 ? 'thing' : 'things'} to fix on ${D.host}` : n ? `${n} ${n === 1 ? 'thing is' : 'things are'} holding ${D.host} back` : `We found nothing big holding ${D.host} back`));
  x.append(h('p', 'lead', n ? (top ? `${top === 1 ? '1 needs' : top + ' need'} fixing first. ` : '') + `We read ${D.read === 1 ? 'one page' : D.read + ' pages'} of your site.` : `We read ${D.read === 1 ? 'one page' : D.read + ' pages'} and the basics are in place. To rank higher from here, you need more useful pages and other websites linking to you.`));
  const row = h('div', 'row noprint'); row.append(link(D.open && D.ready ? 'Go to my written fixes' : 'See what to fix', D.open && D.ready ? '#written' : n ? '#problems' : '#google', 'go')); if (D.open) row.append(btn('Save as PDF', () => print())); x.append(row);
  if (D.fixed) x.append(h('p', 'fix', D.fixed.length ? `Fixed since your first check: ${D.fixed.join('. ')}.` : "Nothing from your first check has changed yet. If you've just made a change, give it a few minutes and check again."));
  const s = h('section', 'hero' + (D.total ? ' sum1' : ''), x, D.total ? ring() : null); s.id = 'top'; return s;
}

const cutAt = (t, n) => (t.length > n ? t.slice(0, n).replace(/\s+\S*$/, '') + ' ...' : t);
function listing(p, label) {
  const url = new URL(p.url), path = url.pathname.split('/').filter(Boolean);
  return h('div', 'gres', label ? h('p', 'ex', label) : null, h('p', 'gs', h('span', 'gi', D.host[0].toUpperCase()), h('span', null, h('b', null, D.business), h('small', null, url.origin + (path.length ? ' › ' + path.join(' › ') : '')))),
    h('p', 'gt' + (p.title ? '' : ' none'), p.title ? cutAt(p.title, 60) : 'No title on this page'), h('p', 'gd' + (p.desc || p.hide ? '' : ' none'), p.hide ? '' : p.desc ? cutAt(p.desc, 155) : 'No description, so Google picks random words from your page.'));
}
function google() {
  const s = h('section', 'blk sky'); s.id = 'google';
  const box = h('div'), pick = h('div', 'row gpick noprint'), note = h('p');
  const show = (i) => {
    const p = D.listings[i], bad = []; box.replaceChildren(listing(p, 'Now'));
    if (!p.title) bad.push('has no title'); else if (p.title.length > 65) bad.push('has a title that gets cut off'); else if (p.title.length < 15) bad.push('has a title too short to say what you sell');
    if (!p.desc) bad.push('has no description'); else if (p.desc.length > 165) bad.push('has a description that gets cut off');
    note.textContent = bad.length ? `This page ${bad.join(' and ')}.` : 'The title and description on this page are a good length.';
    // With what they sell, the homepage gets a clearer title to compare against.
    if (i === 0 && D.ready && D.found.some((f) => f.id === 'title-vague' || f.id === 'title-missing')) { const base = D.sell.trim().replace(/^./, (c) => c.toUpperCase()) + ' in ' + D.place.split(',')[0].trim(), full = base + ' | ' + D.business; const g = listing({ ...p, title: full.length <= 60 ? full : base, hide: !p.desc }, 'A clearer title'); g.classList.add('gnew'); box.append(g); }
    [...pick.children].forEach((b, k) => b.setAttribute('aria-pressed', k === i));
  };
  if (D.listings.length > 1) D.listings.forEach((p, i) => pick.append(btn(i ? decodeURIComponent(new URL(p.url).pathname.split('/').filter(Boolean).pop() || 'page').replace(/[-_]/g, ' ').slice(0, 24) : 'Homepage', () => show(i))));
  s.append(h('div', 'split', h('div', null, h('h2', 'serif', 'How Google shows you'), note, h('p', 'small', "This is what your pages give Google. Sometimes Google changes the wording itself.")), h('div', null, pick, box))); show(0); return s;
}
function reach() {
  const no = D.access.filter((x) => !x.ok).map((x) => x.name), s = h('section', 'blk lime'); s.id = 'reach';
  const few = D.words < 100;
  s.append(h('div', 'split', h('div', null, h('h2', 'serif', 'Who can read your website'), h('p', null, no.length ? `Your site tells ${no.length > 1 ? no.slice(0, -1).join(', ') + ' and ' + no.at(-1) : no[0]} to stay out, so ${no.length > 1 ? 'they are' : 'it is'} less likely to send you customers.` : 'Google and the main AI tools are all allowed in.')),
    h('ul', 'eng', ...D.access.map((x) => h('li', null, h('b', null, x.name), h('span', x.ok ? 'yes' : 'no', x.ok ? 'Allowed in' : 'Blocked'))))));
  s.append(h('div', 'quote', h('b', null, few ? `They only find ${D.words} ${D.words === 1 ? 'word' : 'words'} on your homepage` : `What they read first on your homepage (${D.words.toLocaleString('en')} words in all)`), D.reads ? D.reads + (D.reads.length > 350 ? ' ...' : '') : 'Nothing. Your text only appears after extra code runs, and most AI tools never see it.'));
  return s;
}

const digits = (v) => { const [a, ...b] = v.replace(/[^\d.]/g, '').split('.'); return a.replace(/\B(?=(\d{3})+$)/g, ',') + (b.length ? '.' + b.join('').slice(0, 2) : ''); };
function loss() {
  const s = h('section', 'blk navy loss'); s.id = 'loss';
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
  s.append(h('h2', 'serif', 'What you could be missing'), h('p', 'lead', "Estimated sales from people who'd find you on Google if you ranked."),
    h('div', 'split', h('div', null, h('div', 'q', lab, h('div', 'two', cur, pr)), group('Visitors from Google in a month', [100, 300, 1000], 'v', (v) => { visitors = v; }), group('Buyers in every 100 visitors', [1, 2, 3], 'r', (v) => { rate = v; })), h('div', null, big, year, dots, sum)),
    h('p', 'small', 'This is an estimate. Most online stores average between 1 and 3 buyers in every 100 visitors, so it starts at 2. How many visitors you could get depends on how many people search for what you sell.'));
  paint(); return s;
}

function compare() {
  const s = h('section', 'blk butter'); s.id = 'compare'; const R = D.rival, me = D.stats;
  s.append(h('h2', 'serif', R ? `You and ${R.host}` : 'Compare with a competitor'), h('p', null, R ? 'A tick shows who is ahead on each one.' : "Add the website of someone you compete with and see what their site does that yours doesn't."));
  if (R) {
    const o = R.stats, yn = (v) => (v ? 'Yes' : 'No'), pct = (d) => d[0] / d[1];
    const rows = [['Pages listed for Google', me.pages, o.pages, (v) => (v == null ? 'No list found' : v >= 3000 ? '3,000+' : v.toLocaleString('en'))], ['Words on a typical page', me.words, o.words, (v) => v.toLocaleString('en')],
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

// What they sell sharpens the checks and, when AI is available, starts the customer questions.
function you() {
  const s = h('section', 'blk sky noprint'); s.id = 'you';
  s.append(h('h2', 'serif', D.aiOn ? 'Does AI recommend you?' : 'Check it against what customers search'), h('p', null, D.aiOn ? "Tell me what you sell and I'll ask AI the questions your customers would ask, then show you who it names." : "Tell me what you sell and I'll check if your pages use the words customers type into Google."));
  const F = [['sell', 'What do you sell?', 'e.g. leather bags for women', 100, ''], ['place', 'Where are your customers?', 'City, country', 80, ''], ['business', 'Business name', '', 80, D.business], ['email', 'Your email', "I'll send you the link to this page", 160, '']], el = {};
  const g = h('div', 'g2', ...F.map(([k, l, ph, m, v]) => { const i = h('input'); i.id = 'd_' + k; i.type = k === 'email' ? 'email' : 'text'; i.placeholder = ph; i.maxLength = m; i.value = v; if (k === 'email') i.autocomplete = 'email'; el[k] = i; const lb = h('label', 'ql', l); lb.htmlFor = i.id; return h('div', 'q', lb, i); }));
  const err = h('p', 'err hidden'); err.setAttribute('role', 'alert'); const go = h('button', 'go', D.aiOn ? 'Ask AI about my business' : 'Check my pages'); const f = h('form', null, g, err, go); f.noValidate = true;
  f.addEventListener('submit', async (e) => {
    e.preventDefault(); err.classList.add('hidden'); const label = go.textContent;
    for (const [k, m] of [['sell', 'Please add what you sell.'], ['place', 'Please add where your customers are.']]) if (!el[k].value.trim()) { say(err, m); return el[k].focus(); }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(el.email.value.trim())) { say(err, 'Please check your email address.'); return el.email.focus(); }
    go.disabled = true; go.textContent = 'Checking';
    try { await api('/api/seo-check', { id, price: D.price, currency: D.currency, ...Object.fromEntries(Object.entries(el).map(([k, i]) => [k, i.value.trim()])) }); await refresh(); draw(); document.getElementById(D.aiOn ? 'ai' : 'google').scrollIntoView(); slow(); }
    catch (x) { say(err, x.message); go.disabled = false; go.textContent = label; }
  });
  s.append(f); return s;
}

const LEVEL = { 1: 'Fix first', 2: 'Fix next', 3: 'Smaller things' };
function problems() {
  const s = h('section', 'card'); s.id = 'problems';
  s.append(h('h2', 'serif', D.found.length ? "What's stopping you from ranking" : 'Already in place'));
  let lv = 0;
  D.found.forEach((f, i) => {
    if (f.level !== lv) { lv = f.level; s.append(h('div', null, h('span', 'lvl l' + lv, LEVEL[lv]))); }
    const d = h('div', 'pin', h('p', null, f.why));
    if (f.seen) d.append(h('p', 'seen', f.seen));
    if (f.fix) d.append(h('div', 'fix', h('b', null, 'How to fix it'), h('ul', null, ...f.fix.map((x) => h('li', null, x)))));
    else d.append(h('p', 'small', D.selling ? 'The steps to fix this are in the full report.' : 'We can go through the fix together on a call.'));
    if (f.pages && f.pages.length > 1) d.append(h('details', 'pg', h('summary', null, `See the ${f.pages.length} pages`), ...f.pages.map(visit)));
    const box = h('details', 'p1', h('summary', null, cross(), h('h3', null, f.title)), d); box.open = i === 0; s.append(box);
  });
  if (D.good.length) { if (D.found.length) { const t = h('h3', null, 'Already in place'); t.style.marginTop = '26px'; s.append(t); } s.append(h('ul', 'good', ...D.good.map((g) => h('li', null, tick(), h('span', null, g))))); }
  if (!D.open && D.found.length) { const c = h('div'); c.style.marginTop = '26px'; c.append(cta()); s.append(c); }
  return s;
}

function aiCard() {
  const s = h('section', 'blk sky'); s.id = 'ai';
  s.append(title('Does AI', 'recommend you?'));
  const a = D.ai;
  if (!a) { const w = h('p', 'wait', h('i'), h('span', null, 'Asking AI the questions your customers would ask. This takes about a minute.')); w.setAttribute('role', 'status'); s.append(w); return s; }
  if (!a.ok) { s.append(h('p', null, "We couldn't get answers from AI this time, so this part is left out. Everything else on this page is complete.")); return s; }
  s.append(h('p', 'lead', `We asked ${a.engine} ${a.byQ.length} questions a customer would ask, a few times each, without mentioning you.`));
  s.append(h('p', 'score', h('strong', 'serif', String(a.you)), h('b', null, `of ${a.answers} answers named ${D.business}`)));
  const max = a.answers, bar = (n, v, me) => { const u = h('u'); u.style.width = Math.max(v ? 3 : 0, v / max * 100) + '%'; return h('div', 'bar' + (me ? ' me' : ''), h('span', null, h('b', null, n), h('em', null, `${v} of ${max}`)), h('i', null, u)); };
  if (a.others.length) s.append(h('h3', null, 'How often each business came up'), h('div', 'bars', bar(D.business, a.you, true), ...a.others.map((o) => bar(o.name, o.n))));
  s.append(h('h3', null, 'What we asked'), h('ul', 'qs', ...a.byQ.map((q) => h('li', null, h('span', null, q.q), h('em', null, q.you ? `Named ${q.you} of ${q.asked}` : 'Not named')))));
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
  if (!D.selling) { s.append(title('Want help', 'fixing this?'), h('p', null, "Book a call and we'll go through it together."), cta()); return s; }
  s.append(title('The', 'full report'), h('p', null, `Everything written for ${D.host}, ready to paste in. One payment, no subscription.`),
    h('ul', 'good', ...['How to fix all ' + D.found.length + ' problems, step by step' + (D.platform && !/Custom/.test(D.platform) ? ' for ' + D.platform : ''), 'New titles, descriptions and headings for your pages', 'Homepage text, questions and answers, and your business details code', '6 pages to write next, based on what customers search', 'A bigger AI check: 10 questions, 30 answers', '3 repeat checks after you make the changes'].map((t) => h('li', null, tick(), h('span', null, t)))), h('p', 'small', "It can't promise a position on Google or a mention by AI. It shows you what's in the way and how to fix it."));
  s.querySelector('.good').style.marginBottom = '16px'; s.append(cta()); return s;
}

// The AI part only takes space when there is something to show or it is on its way.
const showAi = () => D.ready && (D.ai ? D.ai.ok || D.aiOn : D.aiOn);
const draw = () => out.replaceChildren(...[intro(), D.listings.length ? google() : null, D.found.length || D.good.length ? problems() : null, D.access ? reach() : null, loss(), showAi() ? aiCard() : null, D.ready ? null : you(), D.stats ? compare() : null, D.open && D.ready ? written() : null, D.selling || D.open ? last() : null].filter(Boolean));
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
  const need = () => D.ready && (D.open ? !D.written : !D.ai);
  if (!need()) return;
  let failed = false; api('/api/seo-ai', { id }).catch((e) => { failed = /didn't finish/.test(e.message); });
  for (let i = 0; i < 70 && need() && !failed; i++) {
    await wait(5000);
    try {
      const had = !!D.ai; await refresh(); const el = document.getElementById('ai');
      if (!had && D.ai) { if (showAi()) el ? el.replaceWith(aiCard()) : document.getElementById('loss').after(aiCard()); else if (el) el.remove(); }
      if (D.written && D.open) document.getElementById('written')?.replaceWith(written());
    } catch {}
  }
  if (need()) { const w = document.querySelector((D.open ? '#written' : '#ai') + ' .wait'); if (w) { w.classList.remove('wait'); w.replaceChildren(`This part didn't finish. `, btn('Try again', () => location.reload())); } }
}
