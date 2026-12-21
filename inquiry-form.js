import { SECTIONS, QUESTIONS, shown, problems } from '/inquiry-questions.js';
const $ = (id) => document.getElementById(id);
const box = $('qs'); let n = 0;
SECTIONS.forEach(([title, qs], si) => {
  if (si) {
    // Between sections: a way out for anyone who finds the form too long.
    const k = document.createElement('div'); k.className = 'skipbox';
    k.innerHTML = '<b>Form feeling long?</b> <span>You can skip the rest and book a call with me instead.</span> <a href="/letstalk">Book a call</a>';
    box.append(k);
  }
  const h = document.createElement('p'); h.className = 'sect' + (si ? ' gap' : ''); h.textContent = title; box.append(h);
  qs.forEach((q) => {
    n++;
    const choice = q.type === 'one' || q.type === 'many';
    const w = document.createElement(choice ? 'fieldset' : 'div'); w.className = 'q'; w.dataset.q = q.id;
    const lab = document.createElement(choice ? 'legend' : 'label'); lab.className = 'ql';
    if (!choice) lab.htmlFor = 'q_' + q.id;
    lab.textContent = n + '. ' + q.label + ' ';
    if (!q.optional) { const r = document.createElement('span'); r.className = 'req'; r.setAttribute('aria-hidden', 'true'); r.textContent = '*'; lab.append(r); }
    w.append(lab);
    const hint = q.hint || (q.type === 'many' ? 'Select all that apply.' : q.type === 'one' ? 'Choose one.' : q.optional ? 'Optional.' : '');
    if (hint) { const s = document.createElement('span'); s.className = 'hint'; s.id = 'h_' + q.id; s.textContent = hint; w.append(s); }
    if (choice) {
      const c = document.createElement('div'); c.className = 'chs';
      q.options.forEach((o) => {
        const l = document.createElement('label'); l.className = 'ch';
        const i = document.createElement('input'); i.type = q.type === 'many' ? 'checkbox' : 'radio'; i.name = q.id; i.value = o;
        l.append(i, document.createTextNode(o)); c.append(l);
      });
      w.append(c);
    } else {
      const i = document.createElement(q.type === 'long' ? 'textarea' : 'input'); i.id = 'q_' + q.id; i.maxLength = q.type === 'long' ? 2000 : 300;
      if (q.type !== 'long') i.type = { email: 'email', phone: 'tel', url: 'url' }[q.type] || 'text';
      if (q.type === 'email') { i.autocomplete = 'email'; i.inputMode = 'email'; }
      if (q.type === 'phone') { i.autocomplete = 'tel'; i.inputMode = 'tel'; i.placeholder = '+234'; }
      if (q.type === 'url') { i.inputMode = 'url'; i.placeholder = 'www.yourbrand.com'; i.type = 'text'; }
      if (q.auto) i.autocomplete = q.auto;
      if (hint) i.setAttribute('aria-describedby', 'h_' + q.id);
      w.append(i);
    }
    const m = document.createElement('span'); m.className = 'msg';
    m.textContent = q.type === 'many' ? 'Please select at least one.' : q.type === 'one' ? 'Please choose one.' : q.type === 'email' ? 'Please add a valid email address.' : q.type === 'phone' ? 'Please add a phone or WhatsApp number.' : 'Please answer this question.';
    w.append(m); box.append(w);
  });
});
function answers() {
  const a = {};
  QUESTIONS.forEach((q) => {
    if (q.type === 'many') a[q.id] = [...document.querySelectorAll('input[name="' + q.id + '"]:checked')].map((x) => x.value);
    else if (q.type === 'one') a[q.id] = (document.querySelector('input[name="' + q.id + '"]:checked') || {}).value || '';
    else a[q.id] = $('q_' + q.id).value.trim();
  });
  return a;
}
function sync() { QUESTIONS.forEach((q) => { if (q.showIf) document.querySelector('[data-q="' + q.id + '"]').classList.toggle('hidden', !shown(q, answers())); }); }
document.querySelectorAll('.q').forEach((q) => { q.addEventListener('input', () => q.classList.remove('bad')); q.addEventListener('change', sync); });
sync();
const src = (() => { const p = new URLSearchParams(location.search); return p.get('utm_source') || p.get('ref') || (document.referrer && !document.referrer.includes(location.host) ? new URL(document.referrer).hostname : ''); })();
$('f').addEventListener('submit', async (e) => {
  e.preventDefault(); $('err').style.display = 'none';
  const a = answers(), bad = problems(a);
  document.querySelectorAll('.q').forEach((q) => q.classList.toggle('bad', bad.includes(q.dataset.q)));
  if (bad.length) { const f = document.querySelector('.q.bad'); f.scrollIntoView({ block: 'center' }); const i = f.querySelector('input,textarea'); if (i) i.focus({ preventScroll: true }); return; }
  const go = $('go'); go.disabled = true; go.textContent = 'Sending…';
  try {
    const r = await fetch('/api/inquiry', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ answers: a, source: src, website_url: document.querySelector('[name="website_url"]').value }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || 'Something went wrong. Please try again.');
    $('formview').classList.add('hidden'); $('intro').classList.add('hidden'); $('thanks').classList.remove('hidden');
    window.scrollTo(0, 0); $('thanks').focus();
  } catch (x) {
    $('err').textContent = x.message; $('err').style.display = 'block'; $('err').scrollIntoView({ block: 'center' });
    go.disabled = false; go.textContent = 'Send inquiry';
  }
});
