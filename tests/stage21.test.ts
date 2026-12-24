import test from 'node:test';
import assert from 'node:assert/strict';
import {changeQuery,limitMatch,stays} from '../src/duration.ts';
import {parseState,searchPath} from '../src/navigation.ts';
for(const [term,unit,limit] of [['전시','분','90분 이내'],['展示','分','90分以内'],['exhibition',' minutes','up to 90 minutes'],['exposición',' minutos','hasta 90 minutos']] as const){
 test(limit,()=>assert.ok(limitMatch(term+' '+limit)));
 for(const stay of stays){
  for(const next of ['','concert','공연','公演','concierto']){
   test(term+stay+unit+' → '+next,()=>{
     const parsed=changeQuery(term+' '+stay+unit,{});
     assert.equal(parsed.stay,stay);assert.equal(changeQuery(next,parsed).stay,undefined);
     assert.equal(changeQuery(next,{stay}).stay,stay);
     const state=parseState('?q='+encodeURIComponent(term+' '+stay+unit));
     assert.ok(parseState(searchPath(state,'ko').slice(1)).filters.autoStay);
   });
  }
 }
}
import {slots} from '../src/visits.ts';
import {status} from '../src/hours.ts';
import type {CultureEvent} from '../src/events.ts';
const day='2030-02-04';
const venue={start:day,end:day,time:'09:00~18:00 (입장마감 17:30)'} as CultureEvent;
for(const now of [540,960,990,1005,1020,1050,1080])for(const duration of stays){
 test('visit '+now+'/'+duration,()=>assert.equal(!!slots(venue,day,day,now,duration).length,now<1050&&now+duration<=1080));
}
test('last entry',()=>assert.equal(status(venue,day,1050),'last'));

import {shorter} from '../src/itinerary.ts';
{
const date='2031-01-01';
const events=[127,127.4,127.1].map((longitude,i)=>({id:String(i),category:'exhibition',start:date,end:date,latitude:37.5,longitude,time:'09:00~18:00',title:'Seoul',place:'서울',district:'마포구',free:true} as CultureEvent));
const plan=events.map(({id},i)=>({id,date,time:(10+2*i)+':00',note:id}));
test('locks and pauses block route swaps',()=>{
 const index=new Map(events.map(e=>[e.id,e]));
 assert.equal(shorter(plan,index,[],new Set([plan[1]!])),undefined);
 assert.equal(shorter(plan,index,[{date,id:'break',time:'12:15'}]),undefined);
});
}

import {expense} from '../src/budget.ts';
import {validateBudgets} from '../src/journal.ts';
test('legacy totals and itemized expenses',()=>{
 const row=[1,null,null,null,null,500,0,2,0,300,400,null];
 assert.equal(expense(row.slice(0,7)),500);assert.equal(expense(row),700);
 validateBudgets({'2031-01-01':row});row[7]=101;
 assert.throws(()=>validateBudgets({'2031-01-01':row}));
});

import {weekly} from '../src/weekly.ts';
test('split sessions and Friday extension',()=>{
 assert.equal(weekly('(월-금) 14:30~16:00 (토,일) 10:30~12:00')?.get(6),'10:30~12:00');
 assert.equal(weekly('화-금 1회차 19:30 / 토-일 1회차 14:00, 2회차 18:00')?.get(0),'14:00,18:00');
 assert.equal(weekly('10:00~18:00 (평일, 주말 동일) 매주 금요일 21:00까지')?.get(5),'10:00~21:00');
});

import {translationReader} from '../server/localizations.ts';
test('coalesce public translations per snapshot and locale, retry on outage',async()=>{
 let count=0,now=0;
 const read=translationReader(async()=>{if(++count===1)throw Error();return [];},()=>now);
 const rows=['1','2'].map(id=>({id,fee:'입장권 별도'} as CultureEvent));
 const [a,b]=await Promise.all([read(rows,'en'),read(rows,'en')]);
 assert.equal(count,1);assert.equal(a,b);assert.equal(a.translationStatus,'unavailable');
 assert.equal(a.translations[0]?.fields.fee,'Separate ticket required');
 now=5001;assert.equal((await read(rows,'en')).translationStatus,'ready');
 await read(rows,'en');await read(rows,'ja');await read([...rows],'en');assert.equal(count,4);
 now+=300001;await read(rows,'en');assert.equal(count,5);
});
