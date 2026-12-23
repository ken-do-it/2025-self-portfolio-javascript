import test from 'node:test';
import assert from 'node:assert/strict';
import { reconcileSaved } from '../src/saved.ts';
import { normalizeRows } from '../src/events.ts';
import { createEventService } from '../server/events.ts';
const row = { TITLE: '전시', STRTDATE: '2026-11-01', END_DATE: '2026-11-30', PLACE: '서울' };
test('extension preserves saves and ambiguous matches are kept intact', () => {
  const old = normalizeRows([row])[0]!;
  const saved = new Set([old.id]);
  const next = normalizeRows([{ ...row, END_DATE: '2026-12-01' }]);
  assert.equal(reconcileSaved(saved, [...next, ...next]), false);
  assert.ok(reconcileSaved(saved, next)); assert.ok(saved.has(next[0]!.id));
});
test('100 to 1 valid rows cannot replace the last good snapshot', async () => {
  let time = Date.parse('2026-11-03'), n = 100;
  const get = createEventService({ now: () => time, read: async () => undefined, write: async () => {},
    fetch: async () => Response.json({ DATA: Array.from({length:n}, (_, i) => ({...row,TITLE: String(i)})) }) });
  await get(); n = 1; time += 7 * 3600000;
  const result = await get(); assert.equal(result.stale,true); assert.equal(result.events.length,100);
});

import { filterEvents } from '../src/events.ts';
import { districts } from '../src/districts.ts';
import { weekend } from '../src/dates.ts';
test('all districts are searchable across languages and weekends include overlaps only', () => {
  assert.equal(districts.size,25);
  const filters = {category:'all' as const, district:'',free:false,ongoing:false,saved:false,...weekend('2026-11-04')};
  assert.deepEqual(filters.until,'2026-11-08');
  assert.equal(weekend('2026-11-08').date,'2026-11-08');
  for(const [key,names] of districts) {
    const events = normalizeRows([{...row,GUNAME:key},{...row,GUNAME:key,END_DATE:'2026-11-06'}]);
    for(const query of [key,names.en,names.ja,names.es]) assert.equal(filterEvents(events,{...filters,query},new Set()).length,1);
  }
});

import { calendarLinks,slug } from '../src/share.ts';
test('calendar end exclusive, ICS escapes newlines and folds UTF-8, links survive extensions',()=>{
  const event = normalizeRows([row])[0]!;
  const links = calendarLinks({...event,title:'서울'.repeat(90)+'\nEND:VEVENT'},'https://www.hiken.org/');
  assert.ok(links.ics.includes('DTEND;VALUE=DATE:20261201'));
  assert.ok(links.ics.split('\r\n').every(line => Buffer.byteLength(line)<=75));
  assert.equal(links.ics.split('\r\n').filter(line=>line==='END:VEVENT').length,1);
  assert.equal(slug(event),slug({...event,end:'2026-12-15'}));
});

import { eventPage } from '../api/eventPage.ts';
import { readFile } from 'node:fs/promises';
test('event metadata escapes markup and JSON script terminators',async()=>{
  const event={...normalizeRows([row])[0]!,title:'</script><img src=x> $&'};
  const html=eventPage(event,await readFile('public/index.html','utf8'));
  assert.ok(!html.includes('<img src=x>')); assert.ok(html.includes('/events/'+slug(event)));
  assert.equal(JSON.parse(html.match(/ld\+json">(.+?)<\/script>/)![1]!).name,event.title);
});
