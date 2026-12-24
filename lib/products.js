// The paid calls on the site. Price is in naira.
export const PRODUCTS = {
  consult: {
    price: '100000.00', name: '1-hour growth consultation', short: '1-hour consultation',
    cal: 'https://cal.com/kokochidozie/1hourconsultation', page: '/letstalk'
  },
  chat: {
    price: '30000.00', name: '15-minute chat', short: '15-min chat',
    cal: 'https://cal.com/kokochidozie/15min', page: '/chat'
  }
};
export const product = (k) => PRODUCTS[k] || PRODUCTS.consult;

// Discount codes. "ends" is the moment the code stops working (Lagos time).
const CODES = { XMAS25: { off: 25, ends: '2027-01-01T00:00:00+01:00', until: '31 December' } };
export function discount(raw) {
  const code = String(raw || '').trim().toUpperCase();
  const c = Object.hasOwn(CODES, code) ? CODES[code] : null;
  return c && Date.now() < Date.parse(c.ends) ? { code, off: c.off, until: c.until } : null;
}
export const priceOf = (kind, d) => (Number(product(kind).price) * (100 - (d ? d.off : 0)) / 100).toFixed(2);
