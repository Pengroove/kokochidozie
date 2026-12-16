// Sorts a visit into a kind of bot, or null for what looks like a real browser.
const KINDS = [
  ['search', /googlebot|google-inspectiontool|bingbot|yandex(bot)?|baiduspider|duckduckbot|applebot|slurp|petalbot|seznambot/i],
  ['ai', /gptbot|chatgpt-user|oai-searchbot|claudebot|claude-user|claude-searchbot|anthropic-ai|perplexity(bot|-user)?|google-extended|ccbot|bytespider|amazonbot|meta-externalagent|cohere-ai|youbot|diffbot/i],
  ['preview', /facebookexternalhit|facebot|meta-externalfetcher|whatsapp|twitterbot|slackbot|linkedinbot|telegrambot|discordbot|pinterest|skypeuripreview|redditbot|embedly|vercel/i],
  ['tools', /ahrefs|semrush|mj12bot|dotbot|rogerbot|screaming frog|lighthouse|pagespeed|gtmetrix|uptimerobot|pingdom|statuscake|site24x7|headlesschrome|phantomjs|puppeteer|playwright|selenium|python-requests|python-urllib|aiohttp|curl\/|wget|go-http-client|axios|node-fetch|okhttp|java\//i],
  ['other', /bot\b|bot\/|crawl|spider|scrape|preview|fetcher/i]
];
export function botKind(ua, flags = {}) {
  ua = String(ua || '');
  if (!ua.trim()) return { kind: 'tools', name: 'No browser name' };
  for (const [kind, re] of KINDS) {
    const m = ua.match(re);
    if (m) return { kind, name: m[0].replace(/[\/\s]+$/, '') };
  }
  if (flags.wd) return { kind: 'tools', name: 'Automated browser' };
  return null;
}
