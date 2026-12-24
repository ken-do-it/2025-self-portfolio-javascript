import test from 'node:test';
import assert from 'node:assert/strict';
import {duration,withinDuration} from '../src/duration.ts';
import {parseState} from '../src/navigation.ts';
for(const [term,variants] of Object.entries({
 전시:['1시간 반','1시간 30분','90분','1.5시간','1h30'],
 展示:['1時間半','1時間30分','90分','1.5時間','1h30'],
 exhibition:['an hour and a half','1 hour 30 minutes','90 minutes','1.5 hours','1h30'],
 exposición:['una hora y media','1 hora y 30 minutos','90 minutos','1,5 horas','1h30']
}))for(const variant of variants)for(const prefix of ['','오늘 ','무료 ','마포구 ','after 19:30 ']){
 const query=prefix+term+' '+variant;
 test(query,()=>{const state=parseState('?q='+encodeURIComponent(query));assert.equal(state.filters.stay,90);assert.equal(state.filters.query,prefix+term);});
}
test('adjacent',()=>assert.deepEqual(duration({query:'전시90분'}),{query:'전시',stay:90}));
test('running time',()=>{assert.ok(withinDuration('소요시간: 80분',90));assert.ok(!withinDuration('오후 7시 30분',90));assert.ok(!withinDuration('상영시간 100분',90));});
import {validateBudgets,restore,backup} from '../src/journal.ts';
for(const bad of [null,[],{'x':[1,null,null,null,null,null]},{'2026-02-30':[1,0,0,0,0,0]},{'2026-02-01':[1,-1,0,0,0,0]}])
 test('invalid budgets '+JSON.stringify(bad),()=>assert.throws(()=>validateBudgets(bad)));
test('restore budgets and keep old backups compatible',()=>{
 const store:Record<string,string>={};
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:Object.assign(store,{getItem:(k:string)=>store[k],setItem:(k:string,v:string)=>store[k]=v,removeItem:(k:string)=>delete store[k]})});
 try{
 const budgets={'2026-12-01':[2,null,0,0,0,3000,1]};
 restore({budgets});restore({});assert.deepEqual(backup().budgets,budgets);
 restore({budgets:{}});assert.equal(backup().budgets,undefined);
 }finally{Reflect.deleteProperty(globalThis,'localStorage');}
});
import {weekly} from '../src/weekly.ts';
test('different weekend sessions',()=>{const slots=weekly('(토) 18:00 / (일) 17:00');assert.equal(slots?.get(6),'18:00');assert.equal(slots?.get(0),'17:00');});
import {shorter} from '../src/itinerary.ts';
import type {CultureEvent} from '../src/events.ts';
import {queryEvents} from '../src/query.ts';
const date='2031-01-01';
const events=[127,127.04,127.01].map((longitude,i)=>({id:String(i),category:'exhibition',start:date,end:date,latitude:37.5,longitude,time:'09:00~18:00',title:'Seoul',place:'서울',district:'마포구',free:true} as CultureEvent));
const plan=events.map(({id},i)=>({id,date,time:(10+2*i)+':00',note:id}));
test('route preview preserves notes, order of original and start',()=>{
 const result=shorter(plan,new Map(events.map(e=>[e.id,e])));
 assert.deepEqual(result?.map(v=>v.note),['0','2','1']);assert.equal(plan[1]?.id,'1');
});
test('closed venues cannot move',()=>assert.equal(shorter(plan,new Map(events.map(e=>[e.id,{...e,time:'12:00'}]))),undefined));
for(const query of ['전시 1시간 반','전시90분','exhibition an hour and a half','展示1時間半','exposición una hora y media']){
 test('same events '+query,()=>assert.deepEqual(queryEvents(events,{...parseState('').filters,query},new Set(),'2030-12-31'),events));
}
import {seoulTerms} from '../src/seoul-terms.ts';
import {glossary} from '../src/glossary.ts';
for(const [source,values] of Object.entries(seoulTerms)){
 test('exact translation '+source,()=>{
  for(const [i,lang] of (['en','ja','es'] as const).entries()){
    assert.equal(glossary(source,lang),values[i]);assert.ok(values[i]?.trim());assert.doesNotMatch(values[i]!,/[가-힣]/);
  }
 });
}
