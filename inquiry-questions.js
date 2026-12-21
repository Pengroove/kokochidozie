// The "Work with me" questions. Used by the page (/work-with-me) and the server, so both always match.
// type: text | long | email | phone | url | one (pick one) | many (pick any)
export const SECTIONS = [
  ['About you and your business', [
    { id: 'business', type: 'long', label: 'What is your business name and what do you sell or offer?' },
    { id: 'name', type: 'text', label: 'What is your first and last name?', auto: 'name' },
    { id: 'phone', type: 'phone', label: 'What is your phone or WhatsApp number?', hint: 'Include your country code, e.g. +234.' },
    { id: 'email', type: 'email', label: 'What is your email address?' },
    { id: 'website', type: 'url', label: 'Add the link to your website', hint: "No website yet? Share your Instagram or main social page instead." },
    { id: 'industry', type: 'long', label: 'What industry are you in and who is your target customer?' },
    { id: 'benchmarks', type: 'long', label: 'What are 3 benchmark brands that you have?' },
    { id: 'years', type: 'text', label: 'How long have you been in business?' }
  ]],
  ['Where you are now', [
    { id: 'revenue', type: 'text', label: 'What is your current monthly revenue? An approximate range is fine.', hint: 'Please state the currency.' },
    { id: 'channels', type: 'many', label: 'What marketing channels are you currently active on?', options: ['Meta (Facebook + Instagram)', 'TikTok', 'Snapchat', 'X (Twitter)', 'Email', 'Pinterest', 'SEO', 'Google', 'None'] },
    { id: 'budget', type: 'text', label: 'What is your current monthly marketing budget, excluding service fee?', hint: 'Please state the currency.' },
    { id: 'content', type: 'one', label: 'Do you have a content system in place that consistently produces 15 to 25 quality content pieces per month?', options: ['Yes, it is running well', 'Yes, but it is inconsistent', 'No, but we are working on it', 'No, and we need help with this'] },
    { id: 'agency', type: 'one', label: 'Have you previously worked with a growth marketer or agency?', options: ['Yes', 'No'] },
    { id: 'agency_how', type: 'long', label: 'What was the engagement, and how did it go? What worked, what did not, and why did it end?', showIf: ['agency', 'Yes'] }
  ]],
  ['What you want to achieve', [
    { id: 'problem', type: 'long', label: 'What is the biggest marketing problem you are trying to solve right now?' },
    { id: 'tried', type: 'long', label: 'What have you already tried to fix it and what happened?' },
    { id: 'service', type: 'many', label: 'Which service are you enquiring about?', options: ['Meta (Instagram + Facebook) Ads', 'Google Ads', 'TikTok Ads', 'Snapchat Ads', 'Search Engine Optimization (SEO)', 'Email Marketing', 'Social Marketing', 'Content Advisory', 'End-to-End Marketing Setup'] },
    { id: 'success', type: 'long', label: 'What does success look like for you in the next 90 days?' },
    { id: 'timeline', type: 'text', label: 'What is your target timeline for getting started?' },
    { id: 'heard', type: 'text', label: 'How did you hear about me?' },
    { id: 'decider', type: 'text', label: 'Are you the sole decision-maker on marketing spend, or does someone else need to approve?' },
    { id: 'open', type: 'one', label: 'Are you open to strategic recommendations that may require changes to how you are currently operating?', options: ['Yes / Mostly yes', 'Not sure', 'I want to discuss first'] },
    { id: 'else', type: 'long', label: 'Is there anything else you want me to know before our first conversation?', optional: true }
  ]]
];
export const QUESTIONS = SECTIONS.flatMap(([, qs]) => qs);
export const shown = (q, a) => !q.showIf || a[q.showIf[0]] === q.showIf[1];
// Returns the list of question numbers/labels that are missing or invalid.
export function problems(a) {
  const bad = [];
  QUESTIONS.forEach((q, i) => {
    if (!shown(q, a) || q.optional) return;
    const v = a[q.id];
    const ok = q.type === 'many' ? Array.isArray(v) && v.length > 0
      : q.type === 'one' ? q.options.includes(v)
      : q.type === 'email' ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v || '').trim())
      : q.type === 'phone' ? String(v || '').replace(/\D/g, '').length >= 7
      : String(v || '').trim().length > 0;
    if (!ok) bad.push(q.id);
  });
  return bad;
}
