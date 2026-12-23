import { el, button } from './dom.ts';
import { messages } from './i18n.ts';
import type { Locale } from './i18n.ts';
import type { CultureEvent } from './events.ts';
import type { TranslationMap } from './translations.ts';
import { filterEvents, seoulToday } from './events.ts';
import type { Filters } from './events.ts';
import { formatEventDate } from './format.ts';
export function renderCalendar(host: HTMLElement, locale: Locale, events: CultureEvent[], filters: Filters,
  saved: Set<string>, translations: TranslationMap, month: Date, renderResults: () => void, choose: (day:string) => void) {
  const t = () => messages[locale], formatted = (key:string) => formatEventDate(key,locale);
  const cal = el('section', 'calendar'); const bar = el('div', 'calendar-bar');
  const title = new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'long', timeZone: 'UTC' }).format(month);
  const prev = button('←', () => { month.setUTCMonth(month.getUTCMonth() - 1); renderResults(); }); prev.setAttribute('aria-label', t().previous);
  const next = button('→', () => { month.setUTCMonth(month.getUTCMonth() + 1); renderResults(); }); next.setAttribute('aria-label', t().next);
  bar.append(prev, el('h3', '', title), next, button(t().today, () => choose(seoulToday())));
  cal.append(bar, el('p', 'muted', t().calendarHint));
  const grid = el('div', 'calendar-grid');
  for (let i = 0; i < 7; i++) grid.append(el('span', 'weekday', new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(2024, 0, 7 + i)))));
  for (let i = 0; i < month.getUTCDay(); i++) grid.append(el('span'));
  const eligible = filterEvents(events, { ...filters, date: '', ongoing: false }, saved, seoulToday(), translations,true);
  const days = new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + 1, 0)).getUTCDate();
  const counts = new Int32Array(days + 2);
  const first = month.toISOString().slice(0,10), today = seoulToday();
  const last = first.slice(0,8) + days;
  for (const e of eligible) {
    if (e.start > last || e.end < first || (filters.ongoing && (e.start > today || e.end < today))) continue;
    const start = e.start < first ? 1 : Number(e.start.slice(8));
    const end = e.end > last ? days : Number(e.end.slice(8));
    counts[start] = counts[start]! + 1; counts[end+1] = counts[end+1]! - 1;
  }
  let count = 0;
  for (let day = 1; day <= days; day++) {
    const key = `${month.toISOString().slice(0, 7)}-${String(day).padStart(2, '0')}`;
    count += counts[day]!;
    const b = button(String(day), () => choose(filters.date === key ? '' : key), `day${key >= filters.date && key <= (filters.until || filters.date) ? ' selected' : ''}${key === seoulToday() ? ' today' : ''}`);
    b.setAttribute('aria-label', `${formatted(key)} · ${count} ${t().count}`); b.setAttribute('aria-pressed', String(key >= filters.date && key <= (filters.until || filters.date)));
    if (count) b.append(el('small', '', String(count))); grid.append(b);
  }
  cal.append(grid); host.append(cal);
}
