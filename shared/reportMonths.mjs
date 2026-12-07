// Report calendar follows the store's business timezone, not the device/server timezone.
export const REPORT_TIME_ZONE = 'Asia/Dhaka';
export const REPORT_YEARS = Array.from({ length: 151 }, (_, index) => 2000 + index);
export const MONTH_NAMES = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const calendar = new Intl.DateTimeFormat('en-CA', { timeZone: REPORT_TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
const parts = date => Object.fromEntries(calendar.formatToParts(date).filter(p => p.type !== 'literal').map(p => [p.type, Number(p.value)]));
export const monthKey = (year, month) => `${year}-${String(month).padStart(2, '0')}`;
export function isReportMonth(value) {
  return typeof value === 'string' && value.length === 7 && /^\d{4}-(0[1-9]|1[0-2])$/.test(value) && REPORT_YEARS.includes(Number(value.slice(0,4)));
}
export function currentMonth(now = new Date()) {
  const { year, month } = parts(now);
  return monthKey(year, month);
}
export function previousMonth(now = new Date()) {
  const { year, month } = parts(now);
  return month === 1 ? monthKey(year - 1, 12) : monthKey(year, month - 1);
}
// Translate local midnight into UTC using the IANA timezone, including historical offsets.
function localMonthStart(year, month) {
  const desired = Date.UTC(year, month - 1, 1);
  let time = desired;
  for (let i = 0; i < 3; i++) {
    const p = parts(new Date(time));
    const local = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
    if (local === desired) break;
    time += desired - local;
  }
  return new Date(time);
}
export function reportMonthRange(value = currentMonth()) {
  if (!isReportMonth(value)) throw new RangeError('Choose a month between 2000-01 and 2150-12');
  const [year, month] = value.split('-').map(Number);
  return { start: localMonthStart(year, month), end: localMonthStart(month === 12 ? year + 1 : year, month === 12 ? 1 : month + 1), label: value };
}
