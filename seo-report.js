const out = document.getElementById('out'), id = new URLSearchParams(location.search).get('id') || '';
const h = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids.filter((k) => k != null && k !== false)); return e; };
const icon = (d, c) => { const t = document.createElement('template'); t.innerHTML = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`; return t.content.firstChild; };
const tick = () => icon('M5 13l4 4 10-10', '#2E45F5'), cross = () => icon('M6 6l12 12M18 6L6 18', '#B3261E');
const title = (a, b) => h('h2', 'serif', a + ' ', h('span', 'it', b));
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
  const err = h('p', 'err hidden'); err.setAttribute('role', 'alert'); err.style.marginTop = '14px';
  return h('div', null, btn(`Get every fix written for you, ₦${D.full.toLocaleString('en')}`, async (b) => {
    b.disabled = true; err.classList.add('hidden');
    try { const j = await api('/api/seo-pay', { id }); if (j.url) location.href = j.url; else location.reload(); }
    catch (e) { say(err, e.message); b.disabled = false; }
  }, 'go'), err);
}

function intro() {
  const n = D.found.length, top = D.found.filter((f) => f.level === 1).length;
  const s = h('section', 'card'); s.id = 'top';
  s.append(n ? h('h1', 'serif', `${n} ${n === 1 ? 'thing is' : 'things are'} holding `, h('span', 'it', D.host), ' back') : h('h1', 'serif', 'We found nothing big holding ', h('span', 'it', D.host), ' back'));
  s.append(h('p', 'lead', n ? (top ? `${top === 1 ? '1 needs' : top + ' need'} fixing first. ` : '') + `This is from the ${D.read === 1 ? 'one page' : D.read + ' pages'} we could read.` : `We read ${D.read === 1 ? 'one page' : D.read + ' pages'} and the basics are in place. To rank higher from here, you need more useful pages and other websites linking to you.`));
  if (D.open) {
    const row = h('div', 'row noprint');
    row.append(link('Go to my written fixes', '#written', 'btn'), btn('Save as PDF', () => print()));
    s.append(row);
  } else s.append(cta());
  if (D.fixed) s.append(h('p', 'fix', D.fixed.length ? `Fixed since your first check: ${D.fixed.join('. ')}.` : "Nothing from your first check has changed yet. If you've just made a change, give it a few minutes and check again."));
  return s;
}

function loss() {
  const s = h('section', 'card loss'); s.id = 'loss';
  const big = h('p', 'big serif'), sum = h('p', 'sum'), year = h('p', 'per'), dots = h('div', 'dots'); dots.setAttribute('aria-hidden', 'true');
  big.setAttribute('aria-live', 'polite');
  for (let i = 0; i < 100; i++) dots.append(h('b'));
  const paint = () => {
    const buyers = visitors * rate / 100;
    big.textContent = money(buyers * D.price); year.textContent = `a month, or about ${money(buyers * D.price * 12)} a year`;
    [...dots.children].forEach((d, i) => { d.className = i < rate ? 'y' : ''; });
    sum.textContent = `${visitors.toLocaleString('en')} visitors from Google, and ${rate} in every 100 buy. That's ${buyers} ${buyers === 1 ? 'customer' : 'customers'} at ${money(D.price)} each.`;
    s.querySelectorAll('[data-v]').forEach((b) => b.setAttribute('aria-pressed', +b.dataset.v === visitors)); s.querySelectorAll('[data-r]').forEach((b) => b.setAttribute('aria-pressed', +b.dataset.r === rate));
  };
  const group = (label, vals, key, fn) => { const r = h('div', 'row'); vals.forEach((v) => { const b = btn(v.toLocaleString('en'), () => { fn(v); paint(); }); b.dataset[key] = v; r.append(b); }); r.setAttribute('role', 'group'); r.setAttribute('aria-label', label); return h('div', 'ctl noprint', h('span', null, label), r); };
  s.append(title('What you could be', 'missing'), h('p', 'lead', "Estimated sales from people who'd find you on Google if you ranked."), big, year, dots, sum,
    group('Visitors from Google in a month', [100, 300, 1000], 'v', (v) => { visitors = v; }), group('Buyers in every 100 visitors', [1, 2, 3], 'r', (v) => { rate = v; }),
    h('p', 'small', 'This is an estimate. Most online stores average between 1 and 3 buyers in every 100 visitors, so it starts at 2. How many visitors you could get depends on how many people search for what you sell.'));
  paint(); return s;
}

const LEVEL = { 1: 'Fix first', 2: 'Fix next', 3: 'Smaller things' };
function problems() {
  const s = h('section', 'card'); s.id = 'problems';
  s.append(title("What's stopping you", 'from ranking'));
  let lv = 0;
  D.found.forEach((f) => {
    if (f.level !== lv) { lv = f.level; s.append(h('span', 'lvl l' + lv, LEVEL[lv])); }
    if (!f.why) { s.append(h('div', 'f short', cross(), h('h3', null, f.title))); return; }
    const d = h('div', 'f', h('h3', null, f.title), h('p', null, f.why));
    if (f.seen) d.append(h('p', 'seen', f.seen));
    if (f.fix) d.append(h('div', 'fix', h('b', null, 'How to fix it'), h('ul', null, ...f.fix.map((x) => h('li', null, x)))));
    if (f.pages && f.pages.length > 1) d.append(h('details', 'pg', h('summary', null, `See the ${f.pages.length} pages`), ...f.pages.map(visit)));
    s.append(d);
  });
  if (D.good.length) s.append(h('h3', null, 'Already in place'), h('ul', 'good', ...D.good.map((g) => h('li', null, tick(), h('span', null, g)))));
  const g = s.querySelector('.good'); if (g) g.previousSibling.style.marginTop = '22px';
  return s;
}

function aiCard() {
  const s = h('section', 'card'); s.id = 'ai';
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
    const s = h('section', 'card soft noprint'), err = h('p', 'err hidden'); err.style.marginTop = '14px'; err.setAttribute('role', 'alert');
    s.append(title("Made", 'the changes?'), h('p', null, D.rechecksLeft ? `Check your site again to see what's fixed. You have ${D.rechecksLeft} repeat ${D.rechecksLeft === 1 ? 'check' : 'checks'} left. Google can take a few weeks to catch up with changes.` : "You've used all your repeat checks. Google can take a few weeks to catch up with changes."));
    if (D.rechecksLeft) s.append(btn('Check my site again', async (b) => { b.disabled = true; b.textContent = 'Checking your site'; err.classList.add('hidden'); try { await api('/api/seo-check', { again: id }); await load(); window.scrollTo(0, 0); } catch (e) { say(err, e.message); b.disabled = false; b.textContent = 'Check my site again'; } }, 'go'), err);
    return s;
  }
  const s = h('section', 'card soft');
  if (!D.selling) { s.append(title('Want help', 'fixing this?'), h('p', null, "Book a call and we'll go through it together."), cta()); return s; }
  s.append(title('The', 'full report'), h('p', null, `Everything written for ${D.host}, ready to paste in. One payment, no subscription.`),
    h('ul', 'good', ...['How to fix all ' + D.found.length + ' problems, step by step' + (D.platform && !/Custom/.test(D.platform) ? ' for ' + D.platform : ''), 'New titles, descriptions and headings for your pages', 'Homepage text, questions and answers, and your business details code', '6 pages to write next, based on what customers search', 'A bigger AI check: 10 questions, 30 answers', '3 repeat checks after you make the changes'].map((t) => h('li', null, tick(), h('span', null, t)))), h('p', 'small', "It can't promise a position on Google or a mention by AI. It shows you what's in the way and how to fix it."));
  s.querySelector('.good').style.marginBottom = '16px'; s.append(cta()); return s;
}

const draw = () => out.replaceChildren(...[intro(), D.price ? loss() : null, D.found.length || D.good.length ? problems() : null, aiCard(), D.open ? written() : null, last()].filter(Boolean));
async function load() { D = await api('/api/seo-report?id=' + encodeURIComponent(id)); draw(); }
function message(t, sub, again) { const s = h('section', 'card', h('h1', 'serif', t), h('p', 'lead', sub)); s.append(again ? btn('Try again', () => location.reload(), 'go') : link('Check a website', '/seo-check', 'go')); out.replaceChildren(s); }

(async () => {
  try { await load(); } catch (e) { return /find that report/.test(e.message) ? message("We couldn't find that report", 'Check the link in your email, or run a new check.') : message("Your results didn't open", 'Check your connection and try again.', true); }
  // Back from paying: Bachs can take a few seconds to confirm.
  if (new URLSearchParams(location.search).get('paid') && !D.open) {
    const note = h('section', 'card soft', h('p', 'wait', h('i'), h('span', null, 'Confirming your payment'))); out.prepend(note);
    for (let i = 0; i < 15 && !D.open; i++) { await wait(4000); try { await load(); } catch {} if (!D.open) out.prepend(note); }
    if (!D.open) note.replaceChildren(h('p', null, "Your payment hasn't come through to us yet. We'll email you this link as soon as it does. If you were charged and hear nothing in 30 minutes, reply to your results email."));
  }
  const need = () => (D.open ? !D.written : !D.ai);
  if (!need()) return;
  // The slow part runs on the server. If the phone drops the connection, we just keep looking for the result.
  let failed = false; api('/api/seo-ai', { id }).catch((e) => { failed = /didn't finish/.test(e.message); });
  for (let i = 0; i < 70 && need() && !failed; i++) {
    await wait(5000);
    try { const n = await api('/api/seo-report?id=' + encodeURIComponent(id)); const was = D; D = n; if (!need()) { ['ai', 'written'].forEach((k) => { const el = document.getElementById(k); if (el) el.replaceWith(k === 'ai' ? aiCard() : written()); }); } else if (!was.ai && n.ai) document.getElementById('ai').replaceWith(aiCard()); } catch {}
  }
  if (need()) { const w = document.querySelector((D.open ? '#written' : '#ai') + ' .wait'); if (w) { w.classList.remove('wait'); w.replaceChildren(`This part didn't finish. `, btn('Try again', () => location.reload())); } }
})();
