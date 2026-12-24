import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeRows,filterEvents} from '../src/events.ts';
import {parseState} from '../src/navigation.ts';
import {available,hours,status,firstDay,seoulMinute} from '../src/hours.ts';
const e=normalizeRows([{TITLE:'전시',STRTDATE:'2026-12-01',END_DATE:'2026-12-31',PRO_TIME:'09:00 ~ 18:00 (화요일 휴관)'}])[0]!;
const tue='2026-12-29';
test('closed days excluded, ranges retain other days and admission cutoff is separate',()=>{
 assert.equal(available(e,tue),false);
 assert.equal(firstDay(e,tue),'2026-12-30');
 assert.equal(filterEvents([e],{...parseState('').filters,date:tue},new Set(),tue).length,0);
 assert.equal(status({...e,time:'09:00~18:00 입장마감 17:30'},tue,1050),'last');
 assert.equal(hours({...e,time:'19:30 공연'}).start,1170);
 assert.equal(available({...e,time:'매주 화, 목, 토 10:00, 14:00'},'2026-12-30'),false);
 assert.equal(seoulMinute(new Date('2026-12-29T15:00:00Z')),0);
});

test('multi-area and paid conditions survive sharing',()=>{
 const f=parseState('?areas=강서구,마포구&paid=1&open=1').filters;
 assert.equal(f.areas?.length,2);assert.ok(f.paid&&f.open);
});

test('multilingual searches match compact forms, initials and date unions',()=>{
 const sample={...e,title:'서울문화',free:true,category:'exhibition' as const};
 for(const query of ['오늘무료전시','今日の無料展示','exposiciones gratis para hoy','Free exhibitions near me','ㅅㅇㅁㅎ']){
   assert.equal(filterEvents([sample],{...parseState('').filters,query},new Set(),'2026-12-23').length,1,query);
 }
 assert.equal(filterEvents([sample],{...parseState('').filters,query:'오늘 내일'},new Set(),tue).length,1);
});

import {fits,overlaps,suggest,parseVisits} from '../src/visits.ts';
test('real visit times, return dates and duration checks',()=>{
 const v=suggest(e,tue,[])!;
 assert.equal(v.date,'2026-12-30');assert.equal(v.time,'09:00');
 assert.equal(fits(e,{...v,time:'17:45'}),false);
 assert.ok(overlaps({...v,duration:90},{...v,time:'10:15'}));
 assert.equal(parseVisits([v,suggest(e,tue,[v])]).length,2);
});

import {plan} from '../src/course.ts';
test('route uses known windows and respects closure and time budget',()=>{
 const other={...e,title:'B',latitude:37.56,longitude:126.98};
 const list=[other,{...other,title:'C'},{...other,title:'D',time:'미정'}];
 assert.equal(plan(list,tue,600,180,[]).length,0);
 assert.equal(plan(list,'2026-12-30',600,180,[]).length,2);
 assert.equal(plan(list,'2026-12-30',1060,180,[]).length,0);
});

import {glossary} from '../src/glossary.ts';
test('exact fees preserve amounts and age labels and uncertain fees stay distinct',()=>{
 assert.equal(glossary('10,000원','en'),'10,000 KRW');
 assert.equal(glossary('아동 10,000원','ja'),'子供 10,000ウォン');
 assert.equal(glossary('아동 10,000원부터','ja'),undefined);
 assert.equal(glossary('사전 예약 필수','ja'),'事前予約必須');
});

test('untrusted backup values cannot supply invalid durations or dates',()=>{
 const v={id:'a'.repeat(16),time:'23:15',date:tue,note:'x'.repeat(400),duration:-10};
 const rows=parseVisits([v,{...v,date:'2026-02-31'}]);
 assert.equal(rows.length,1);assert.equal(rows[0]?.note?.length,160);assert.equal(rows[0]?.duration,undefined);
});
