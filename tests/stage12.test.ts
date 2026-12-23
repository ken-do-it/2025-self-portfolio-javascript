import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeRows} from '../src/events.ts';
import {parseState} from '../src/navigation.ts';

const e=normalizeRows([{TITLE:'전시',STRTDATE:'2026-12-01',END_DATE:'2026-12-31',PRO_TIME:'09:00 ~ 18:00 (화요일 휴관)'}])[0]!;
const tue='2026-12-29';

import {visitDay} from '../src/query.ts';
const filters=parseState('').filters;
const today='2026-12-23';
for(const [date,until,query,want] of [
 ['2026-12-30','','','2026-12-30'],[tue,'','',''],[tue,'2026-12-31','','2026-12-30'],
 ['','','tomorrow','2026-12-24'],['','','明日','2026-12-24'],['','','mañana','2026-12-24'],
 ['','','내일','2026-12-24'],['2026-12-01','','','']
] as const)test('visit date '+date+until+query,()=>assert.equal(visitDay(e,{...filters,date,until,query},today),want));

import {hoursOn,normalizeTime} from '../src/hours.ts';
for(const [raw,want] of [['오후 2시','14:00'],['오전 12시','00:00'],['오후 12시','12:00'],['오전 10시~오후 6시','10:00~18:00'],['16시30분','16:30'],['25시','25시'],['오후 3:20','15:20']] as const)
 test('Korean clock '+raw,()=>assert.equal(normalizeTime(raw),want));
test('weekday and weekend window',()=>{
 const row={...e,time:'평일 09:00~18:00 / 주말 10:00~17:00'};
 assert.equal(hoursOn(row,today).start,540);
 assert.equal(hoursOn(row,'2026-12-26').end,1020);
});
test('separate concert times',()=>assert.deepEqual(hoursOn({...e,time:'14시, 17시 공연'},today).sessions,[840,1020]));
test('exclusion audit',()=>{
 const counts={},row={TITLE:'test',STRTDATE:today,END_DATE:today};
 normalizeRows([row,row,null,{}, {TITLE:'x'}],counts);
 assert.deepEqual(counts,{duplicate:1,invalid:1,title:1,date:1});
});

import {glossary} from '../src/glossary.ts';
for(const locale of ['en','es','ja'] as const)test('exact venue '+locale,()=>{
 assert.ok(glossary('소마미술관',locale));
 assert.equal(glossary('소마미술관 건너편',locale),undefined);
});

import {prefersFree} from '../src/discovery.ts';
const free=[1,2,3].map(i=>({...e,id:String(i),free:true}));
test('no preference from repeated visits',()=>assert.equal(prefersFree([...free.slice(0,1),...free.slice(0,1),...free.slice(0,1)]),false));
test('free preference from distinct events',()=>assert.equal(prefersFree(free),true));

import {prices} from '../src/plan-export.ts';
import {plan} from '../src/course.ts';
test('only certain amounts',()=>assert.deepEqual(prices([{...e,free:false,fee:'12,000원'},free[0],{...e,free:false,fee:'만 원부터'},undefined]),{amount:12000,unknown:2}));
const places=[0,1].map(i=>({...e,id:String(i),place:String(i),latitude:37.55,longitude:127+i*0.001}));
test('custom duration and rest',()=>assert.deepEqual(plan(places,today,600,180,[],45,20).map(v=>v.time),['10:00','11:05']));
test('course respects time budget',()=>assert.equal(plan(places,today,600,90,[],60,30).length,1));
test('course avoids repeated event',()=>{
 const first=plan(places,today,600,60,[]);
 assert.equal(plan(places,today,720,180,first).length,1);
});

import {backupRows} from '../src/visits.ts';
const legacy=[{id:'123456789abcdef0',date:today,time:'10:00'}];
test('legacy backups',()=>assert.deepEqual(backupRows(legacy),legacy));
test('v1 backups',()=>assert.deepEqual(backupRows({version:1,visits:legacy}),legacy));
test('future version protected',()=>assert.throws(()=>backupRows({version:2,visits:legacy})));
test('bad rows protected',()=>assert.throws(()=>backupRows([...legacy,null])));

test('start district does not exclude a nearby second district',()=>{
 const rows=places.map((row,i)=>({...row,district:'D'+i}));
 const route=plan(rows,today,600,180,[],60,30,'D1');
 assert.equal(route.length,2);
 assert.equal(route[0]?.id,plan([rows[1]!],today,600,180,[])[0]?.id);
});
