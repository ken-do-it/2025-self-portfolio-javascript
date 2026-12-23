import test from 'node:test';
import assert from 'node:assert/strict';
import {hoursOn,available,status,normalizeTime} from '../src/hours.ts';
import type {CultureEvent} from '../src/events.ts';
const day='2026-12-23';
const event=(time:string)=>({start:day,end:'2027-01-30',time,title:'A',id:'a',place:'A',district:'',category:'festival',latitude:37,longitude:127} as CultureEvent);
const split=event('화-목 10:00~19:00 / 금·토 10:00~22:00 / 일·공휴일 10:00~20:00 ※ 월요일 휴관');
for(const [date,end] of [19,19,22,22,20,undefined,19].entries())test('weekday '+date,()=>assert.equal(hoursOn(split,'2026-12-'+(23+date)).end,end&&end*60));
test('closed Mon',()=>assert.equal(available(split,'2026-12-28'),false));
test('midnight',()=>assert.equal(hoursOn(event('매일 06:00~24:00'),day).end,1440));
test('sessions',()=>assert.deepEqual(hoursOn(event('1회차 14:00 / 2회차 19:00'),day).sessions,[840,1140]));
test('past performance',()=>assert.equal(status(event('11:00'),day,780),'past'));
test('spaces',()=>assert.equal(normalizeTime('10: 00'),'10:00'));
test('uncertain',()=>assert.equal(hoursOn(event('프로그램별 상이'),day).start,undefined));
test('am pm',()=>assert.equal(normalizeTime('오후 3시 30분'),'15:30'));

import {slots,suggest,selectVisit} from '../src/visits.ts';
for(const n of [30,60,90,120])test('duration '+n,()=>assert.equal(slots(event('10:00~19:00'),day,day,600,n)[0]?.duration,n));
test('no guessed time',()=>assert.equal(suggest(event('상이'),day,[],day,0),undefined));
test('past session',()=>assert.equal(slots(event('11:00'),day,day,800).length,0));
test('short visit',()=>assert.ok(selectVisit(event('10:00~19:00'),day,'18:30',day,0,30)));
test('long visit',()=>assert.equal(selectVisit(event('10:00~19:00'),day,'18:30',day,0,90),undefined));
test('cutoff on sat',()=>assert.equal(hoursOn(event('월-금,일 9:30~17:30 (입장 마감 17:00) 토 9:30~21:00 (입장 마감 20:30)'),'2026-12-26').cutoff,1230));

import {alternatives,penalty} from '../src/planner.ts';
import {slug} from '../src/share.ts';
const sample=event('10:00~18:00');
const choices=Array.from({length:12},(_,i)=>({...sample,id:String(i),place:'P'+i,longitude:127+i*0.001,free:i>5}));
for(const mode of ['near','mix','free','saved','new','taste','slow']){
 test('routes '+mode,()=>{
 const plans=alternatives(choices,day,600,180,[],60,30,'',false,{mode,saved:new Set(['3'])});
 assert.equal(plans.length,3);
 assert.equal(new Set(plans.map(p=>p.rows.map(v=>v.id).sort().join())).size,3);
 if(mode==='free')assert.ok(plans[0]?.rows.every(v=>choices.some(e=>slug(e)===v.id&&e.free)));
 });
}
test('low rating',()=>assert.ok(penalty(sample,[],{mode:'taste',saved:new Set(),ratings:new Map([[slug(sample),1]])})>0));

import {queryEvents} from '../src/query.ts';
import type {Filters} from '../src/events.ts';
const find=(query:string,fee='10,000원')=>queryEvents([{...sample,fee,title:'전시',audience:'',category:'exhibition',description:'실내 가족',district:'중구'}],{query,date:'',category:'all'} as Filters,new Set(),day).length;
for(const term of ['1만원 이하','10,000원 이하','up to 10000 won','hasta 10000 krw','10000ウォン以下','혼자 보기 좋은 전시','아이와 갈 만한 실내 행사','exibition'])test(term,()=>assert.equal(find(term),1));
test('expensive',()=>assert.equal(find('1만원 이하','20,000원'),0));
test('unknown price',()=>assert.equal(find('1만원 이하','문의'),0));

import {parseDrafts} from '../src/journal.ts';
const entry={id:'b'.repeat(16),date:day,category:'festival',title:'A',district:'',note:'',stars:4,folder:''};
for(const spent of [-1,1.1,'1000',100000000])test('bad expense '+spent,()=>assert.throws(()=>parseDrafts([{...entry,spent}])));
test('legacy draft',()=>assert.deepEqual(parseDrafts(undefined),[]));
test('expense',()=>assert.equal(parseDrafts([{...entry,spent:9000}])[0]?.spent,9000));

import {glossary} from '../src/glossary.ts';
for(const lang of ['en','ja','es'] as const){
 test('no provider '+lang,()=>assert.ok(glossary('프로그램 별 상이',lang)));
 test('session glossary '+lang,()=>assert.equal(glossary('1회차 14:00 / 2회차 19:00',lang),'14:00 / 19:00'));
}
