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
  const days = new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + 1, 0)).getUTCDate();
  const today=seoulToday();
  for (let day = 1; day <= days; day++) {
    const key = `${month.toISOString().slice(0, 7)}-${String(day).padStart(2, '0')}`;
    const count=filterEvents(events,{...filters,date:key,until:''},saved,today,translations,true).length;
    const b = button(String(day), () => choose(filters.date === key ? '' : key), `day${key >= filters.date && key <= (filters.until || filters.date) ? ' selected' : ''}${key === today ? ' today' : ''}`);
    b.setAttribute('aria-label', `${formatted(key)} · ${count} ${t().count}`); b.setAttribute('aria-pressed', String(key >= filters.date && key <= (filters.until || filters.date)));
    if (count) b.append(el('small', '', String(count))); grid.append(b);
  }
  cal.append(grid); host.append(cal);
}
