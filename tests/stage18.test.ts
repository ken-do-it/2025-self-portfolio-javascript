import test from 'node:test';
import assert from 'node:assert/strict';
import type {CultureEvent} from '../src/events.ts';
import {parseState} from '../src/navigation.ts';
import {queryEvents} from '../src/query.ts';
import {setting} from '../src/intent.ts';
const day='2026-12-23';
const event=(place:string,title='전시')=>({place,title,category:'exhibition',description:'',time:'10:00~20:00',audience:'',start:day,end:day,district:'마포구'} as CultureEvent);
const list=[event('미술관'),event('미술관 야외','수강생 모집')];
for(const query of ['데이트','date','デート','en pareja','비 오는 날','rainy day','雨の日','día de lluvia','실내','indoor','屋内','en interiores']){
 test('intent '+query,()=>assert.deepEqual(queryEvents(list,{...parseState('').filters,query},new Set(),day),list.slice(0,1)));
}
for(const name of ['미술관','과학관','아트홀','극장','박물관','갤러리','도서관','문화회관']){
 test('inside '+name,()=>assert.equal(setting(event(name)),'inside'));
 test('outdoor priority '+name,()=>assert.equal(setting(event(name+' 야외')),'outside'));
}

import {suggest} from '../src/visits.ts';
for(const stay of [30,60,90]){
 test('duration filter '+stay,()=>assert.equal(parseState('?stay='+stay).filters.stay,stay));
 for(const delta of [-15,0,15,30,60,90]){
  test('closing '+stay+' '+delta,()=>assert.equal(!!suggest(event('관'),day,[],day,1200-stay+delta,0,stay,day),delta<=0));
 }
}

import {backup,mergeRecords,comparisonUnion} from '../src/journal.ts';
for(let a=0;a<=3;a++)for(let b=0;b<=3;b++){
 test('merge '+a+' + '+b,()=>{
 const left={...backup(),compare:['A','B','C'].slice(0,a)};
 const right={compare:['D','E','F'].slice(0,b),saved:['F']};
 const pool=comparisonUnion(left,right);
 const merged=mergeRecords(left,right);
 assert.deepEqual(merged.saved,['F']);
 assert.deepEqual(merged.compare,pool.slice(0,3));
 assert.deepEqual(mergeRecords(left,right,pool.slice(-3)).compare,pool.slice(-3));
 assert.throws(()=>mergeRecords(left,right,['Z']));
 });
}

import {glossary} from '../src/glossary.ts';
for(const lang of ['en','ja','es'] as const)for(const term of ['성인','시민 누구나','전석 10,000원','인당 10,000원','마포아트센터 아트홀맥','세종문화회관 세종대극장','롯데콘서트홀','교육별 상이','17:00 (소요시간: 80분)','9:30~17:30 매주 월요일 휴관']){
 test(lang+' '+term,()=>assert.ok(glossary(term,lang)&&!/[가-힣]/.test(glossary(term,lang)!)));
}
