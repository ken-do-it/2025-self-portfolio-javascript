import test from 'node:test';
import assert from 'node:assert/strict';
import {glossary} from '../src/glossary.ts';
for(const locale of ['en','ja','es'] as const){
 for(const text of ['마포아트센터','서울시립 사진미술관','서울로봇인공지능과학관','서울시립 북서울미술관','초등학생 이상','사전예약 필수','전석 25,000원','만 7세 이상']){
   test(locale+' dictionary '+text,()=>assert.ok(glossary(text,locale)&&!/[가-힣]/.test(glossary(text,locale)!)));
 }
}

import {compactTerm} from '../src/autocomplete.ts';
for(const [raw,key] of [['서울 시립','서울시립'],['SeÚl','seul'],['ＭＡＣ','mac'],[' 展 示 ','展示'],['Seoul Art','seoulart'],['Niños','ninos']])test('autocomplete '+raw,()=>assert.equal(compactTerm(raw!),key));

import {parseBackup,mergeRecords,restore,backup} from '../src/journal.ts';
const old=Object.fromEntries('saved journal visits recent hidden omit topic weekend searches searchNames queries locale compact dark'.split(' ').map(k=>[k,null]));
const data={...old,venues:['강서구'],compare:['abc'],revisions:[]};
test('v1 still works',()=>assert.deepEqual(parseBackup({version:'hiken-1',data:old}),old));
test('v2 preserves venues',()=>assert.deepEqual(parseBackup({version:'hiken-2',data}),data));
test('v2 merge places',()=>assert.deepEqual(mergeRecords(data,{...data,venues:['강서구','마포구']}).venues,['강서구','마포구']));
for(const key of ['venues','revisions','compare'])for(const invalid of [false,{},'',0,[''],[null],Array(101).fill('invalid')]){
 test('reject '+key+' '+JSON.stringify(invalid).slice(0,10),()=>assert.throws(()=>parseBackup({version:'hiken-2',data:{...data,[key]:invalid}})));
}
test('restore and legacy overlay',()=>{
 const map=new Map<string,string>();
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:(k:string)=>map.get(k),setItem:(k:string,v:string)=>map.set(k,v),removeItem:(k:string)=>map.delete(k)}});
 try{restore(data);assert.deepEqual(backup(),data);restore(old);assert.deepEqual(backup().venues,data.venues);}
 finally{Reflect.deleteProperty(globalThis,'localStorage');}
});

import {safeUrl} from '../src/events.ts';
for(const bad of ['javascript:alert(1)','data:text/html,x','file:///tmp','//host','https://user:pwd@host','http://example.com','blob:x']){
 test('reject unsafe poster '+bad,()=>assert.equal(safeUrl(bad,true),''));
}
import {matchTranslations,sourceHash} from '../server/localizations.ts';
import type {CultureEvent} from '../src/events.ts';
for(const locale of ['en','es','ja'] as const)for(const text of [' ','미번역']){
 test('incomplete '+locale+text,()=>assert.deepEqual(matchTranslations([{id:'x',title:'미번역'} as CultureEvent],locale,[{id:'x',text,field:'title',source_hash:sourceHash('미번역',locale)}]),[]));
}

import {needsHours,hoursOn} from '../src/hours.ts';
const day='2026-12-23';
const event=(time:string)=>({time,start:day,end:'2026-12-29'} as CultureEvent);
test('next open day has known hours',()=>assert.equal(needsHours(event('매주 일요일 14:00 ~ 15:30'),day),false));
test('split windows stay distinct',()=>assert.deepEqual(hoursOn(event('10:00~12:00 / 13:30~15:30'),day).sessions,[600,810]));
test('duration bound',()=>assert.equal(hoursOn(event('17:00 (소요시간: 80분)'),day).ends.get(1020),1100));
test('do not invent hours',()=>assert.ok(needsHours(event('프로그램별 상이'),day)));
