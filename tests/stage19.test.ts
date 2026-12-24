import test from 'node:test';
import assert from 'node:assert/strict';
import {duration,stays} from '../src/duration.ts';
import {parseState} from '../src/navigation.ts';
for(const [name,unit,hour] of [['전시','분','시간'],['exhibition',' minutes',' hour'],['展示','分','時間'],['exposición',' minutos',' hora']] as const){
 for(const stay of stays)for(const prefix of ['',name,name+' 2026-12-23',name+' Seoul',name+' 19:00']){
  const query=(prefix+' '+stay+unit).trim();
  test(query,()=>{assert.deepEqual(duration({query}),{query:prefix,stay});assert.equal(parseState('?q='+encodeURIComponent(query)).filters.stay,stay)});
 }
 for(const [expr,minutes] of [['1'+hour,60],['1'+hour+' 30'+unit,90],['2h',120]] as const)
 test(name+expr,()=>assert.equal(duration({query:name+' '+expr}).stay,minutes));
}
test('clock',()=>assert.equal(duration({query:'오후 7시 30분 이후'}).stay,undefined));
import {costLabel} from '../src/plan-export.ts';
import type {CultureEvent} from '../src/events.ts';
for(const lang of ['ko','ja','en','es'] as const)test('range '+lang,()=>{
 const label=costLabel([{fee:'성인 10000원 어린이 5000원'} as CultureEvent,undefined],lang);
 assert.ok(label.includes((5000).toLocaleString(lang)+'–'+(10000).toLocaleString(lang)+' KRW'));assert.ok(label.endsWith(' 1'));
});
import {glossary} from '../src/glossary.ts';
import {normalizeTime} from '../src/hours.ts';
for(const lang of ['en','ja','es'] as const){
 for(const phrase of ['어린이 3,000원','8세 이상','국립고궁박물관 본관 2층 전시실 3'])test(phrase+lang,()=>assert.ok(glossary(phrase,lang)));
}
test('clock variants',()=>assert.equal(normalizeTime('관람시간: 오전 9시 반∼16 : 30'),'09:30~16:30'));
