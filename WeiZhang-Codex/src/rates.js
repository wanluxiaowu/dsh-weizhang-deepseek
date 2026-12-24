// Versioned reference rates, not an invoice. Amounts use 10^-8 yuan per token.
export const TABLE = '2026-12-24';
const holidays = [
  '0101-0103 0215-0223 0404-0406 0501-0505 0619-0621 0925-0927 1001-1007',
  '0101-0103 0205-0213 0403-0405 0501-0505 0609-0609 0915-0915 1001-1007',
].map((x) => x.split(' ').map((y) => y.split('-')));
export const day = (at) => new Date(at + 8 * 36e5).toISOString().slice(0, 10);
export function period(at) {
  const d = new Date(at + 8 * 36e5),
    h = d.getUTCHours(),
    w = d.getUTCDay();
  if (!w || w === 6 || !((h >= 9 && h < 12) || (h >= 14 && h < 18))) return 0;
  const md = day(at).slice(5).replace('-', ''),
    ranges = holidays[d.getUTCFullYear() - 2026];
  return !ranges ? null : +!ranges.some(([a, b]) => a <= md && md <= b);
}
export function label(model) {
  if (['deepseek-flash', 'deepseek-v4-flash', 'deepseek-v4-flash-vision-exp'].includes(model))
    return 'Flash';
  return model === 'deepseek-v4-pro' ? 'Pro' : model || '未知模型';
}
export function rates(r) {
  if (!['deepseek-account', 'deepseek-official'].includes(r.provider) || r.table !== TABLE) return null;
  const k = period(r.at);
  if (k === null || day(r.at) < TABLE || day(r.at) > '2027-12-31') return null;
  if (['deepseek-flash', 'deepseek-v4-flash', 'deepseek-v4-flash-vision-exp'].includes(r.model))
    return k ? [4, 200, 800] : [2, 100, 400];
  return r.model === 'deepseek-v4-pro' ? (k ? [30, 900, 2700] : [15, 450, 1350]) : null;
}
export function price(r) {
  const a = rates(r);
  if (!a || r.gap) return null;
  const v = r.h * a[0] + r.m * a[1] + r.o * a[2];
  return Number.isSafeInteger(v) ? v : null;
}
