import test from 'node:test';
import assert from 'node:assert/strict';
import {selectVisit,suggest} from '../src/visits.ts';
import {normalizeRows} from '../src/events.ts';
import {calendarLinks} from '../src/share.ts';
const day='2026-12-23',next='2026-12-24';
const e=normalizeRows([{TITLE:'서울 전시',STRTDATE:day,END_DATE:'2027-01-10',PRO_TIME:'09:00~18:00 (화요일 휴관)',CODENAME:'전시'}])[0]!;
for(const time of ['08:59','17:01','23:59','25:00','00:60','invalid',''])test('reject '+time,()=>assert.equal(selectVisit(e,next,time,day,0),undefined));
for(const time of ['09:00','13:30','17:00'])test('choose '+time,()=>assert.equal(selectVisit(e,next,time,day,0)?.time,time));
test('closed date',()=>assert.equal(selectVisit(e,'2026-12-29','12:00',day,0),undefined));
test('next date calendar',()=>{
 const visit=suggest(e,day,[],day,1025)!;
 const links=calendarLinks(e,'https://www.hiken.org/',visit);
 assert.equal(new URL(links.google).searchParams.get('dates'),'20261224T000000Z/20261224T010000Z');
 assert.match(links.ics,/DTSTART:20261224T000000Z/);
});

import {entries,mergeRecords,backup} from '../src/journal.ts';
const row={id:'a'.repeat(16),title:'A',district:'',date:'',folder:'',stars:4,category:'festival',note:''};
test('legacy identity',()=>assert.equal(entries([row])[0]?.uid,row.id+'-'));
test('reject corrupt uid',()=>assert.equal(entries([{...row,uid:5}]).length,0));
test('repeat visits and dedup',()=>assert.equal(entries(mergeRecords({...backup(),journal:[row]},{journal:[row,{...row,uid:'b'}]}).journal).length,2));
test('reject overflow',()=>assert.throws(()=>mergeRecords(backup(),{saved:Array.from({length:501},(_,i)=>String(i))})));

import {penalty} from '../src/planner.ts';
const venue={place:'A',category:'festival',free:false,id:'a'} as import('../src/events.ts').CultureEvent;
for(const [mode,value] of [['free',100],['saved',100],['near',0],['mix',0]] as const)
 test('route '+mode,()=>assert.equal(penalty(venue,[],{mode,saved:new Set()}),value));
test('prefer a different venue',()=>assert.equal(penalty(venue,[venue]),120));
test('prefer category variety',()=>assert.equal(penalty(venue,[venue],{mode:'mix',saved:new Set()}),220));

import {matchingDay,afterMinute} from '../src/query.ts';
import {glossary} from '../src/glossary.ts';
const varied={...e,time:'평일 09:00~17:00 / 주말 10:00~21:00'};
for(const term of ['오후 6시 이후','after 6 pm','18時以降','después de las 18'])
 test('time '+term,()=>assert.equal(afterMinute(term),1080));
test('later opening day',()=>assert.equal(matchingDay(varied,day,undefined,1080),'2026-12-26'));
test('range ends early',()=>assert.equal(matchingDay(varied,day,next,1080),''));
test('last visit time',()=>assert.equal(suggest(varied,day,[],day,0,1080)?.time,'18:00'));
for(const lang of ['en','ja','es'] as const)test('booking notice '+lang,()=>assert.ok(glossary('사전예약 필수',lang)));

test('reject invalid revision',()=>assert.equal(entries([{...row,revision:{}}]).length,0));
test('fixed performance start only',()=>assert.equal(selectVisit({...e,time:'13:00, 15:00'},next,'13:30',day,0),undefined));
