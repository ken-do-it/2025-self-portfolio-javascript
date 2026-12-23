import test from 'node:test';
import assert from 'node:assert/strict';
import { filterEvents,normalizeRows } from '../src/events.ts';
import { parseState } from '../src/navigation.ts';
const today='2026-12-23';
const events=normalizeRows(['강남구','마포구','마포구'].map((GUNAME,i)=>({
 GUNAME,TITLE:['겨울 콘서트','여름 전시','작은 연극'][i],CODENAME:i===1?'전시':'공연',IS_FREE:'무료',
 STRTDATE:today,END_DATE:i===2?today:'2026-12-25',PLACE:'서울'
})));
const search=(query:string,date='')=>filterEvents(events,{...parseState('').filters,query,date},new Set(),today);
test('query intent survives accents, inflection, spaces and kana',()=>{
 for(const q of ['강남무료공연','Free concerts in Gangnam','콘서트','마포구전시','exposiciones gratuitas','まぽ 展示'])assert.equal(search(q).length,1,q);
 assert.deepEqual(search('mañana'),search('tomorrow'));
 assert.equal(search('mañana').length,2);
 assert.equal(search('today','2026-12-24').length,0);
});

import {summary} from '../src/event-detail.ts';
test('fallback summaries use supplied fields and localized fee',()=>{
 for(const [l,fee] of [['ko','무료'],['en','Free'],['es','Gratis'],['ja','無料']] as const){
   const text=summary(events[0]!,l);assert.ok(text.includes(fee)&&text.includes('서울')&&!text.includes('undefined'));
 }
});

import {recommend} from '../src/discovery.ts';
test('translated picks take priority when available',()=>{
 const a=Array.from({length:8},(_,i)=>({...events[0]!,id:String(i)}));
 const map=new Map(a.slice(4).map(e=>[e.id,{title:'Art'}]));
 assert.ok(recommend(a,new Set(),[],today,[],map).every(e=>map.has(e.id)));
});

import {distance} from '../src/distance.ts';
test('distance uses km and sends absent venues to end',()=>{
 const a={latitude:37.5,longitude:127};
 assert.equal(distance(a,a),0);assert.equal(distance(a,{}),Infinity);
 assert.ok(Math.abs(distance(a,{...a,latitude:37.51})-1.112)<0.01);
});

import {parseVisits,overlaps} from '../src/itinerary.ts';
import {calendarLinks} from '../src/share.ts';
test('safe shared visits, conflicts and KST calendar export',()=>{
 const v={id:'ab'.repeat(8),date:today,time:'10:00'};
 assert.deepEqual(parseVisits([v,v,null,{...v,time:'26:00'}]),[v]);
 assert.ok(overlaps(v,{...v,time:'10:30'}));
 assert.ok(!overlaps(v,{...v,time:'11:00'}));
 assert.match(calendarLinks(events[0]!,'https://www.hiken.org',v).ics,/DTSTART:20261223T010000Z/);
});

import {matchesTopic} from '../src/discovery.ts';
test('theme selection uses actual subject and title availability',()=>{
 assert.ok(matchesTopic({...events[0]!,title:'가족 국악 체험'},4,new Map()));
 assert.ok(!matchesTopic(events[0]!,5,new Map()));
});

test('calendar includes past events while date queries use the real day',()=>{
 const past={...events[0]!,end:'2026-12-22',start:'2026-12-21'};
 assert.equal(filterEvents([past],parseState('').filters,new Set(),today,new Map(),true).length,1);
 assert.equal(filterEvents([past],parseState('?q=tomorrow').filters,new Set(),today,new Map(),true).length,0);
});

import {eventPage} from '../api/eventPage.ts';
import {readFile} from 'node:fs/promises';
test('language-specific event metadata keeps the original identifier',async()=>{
 const html=eventPage(events[0]!,await readFile('public/index.html','utf8'),'es',{title:'Concierto & arte'});
 assert.ok(html.includes('Concierto &amp; arte')&&html.includes('?lang=es'));
 assert.equal(html.split('hreflang=').length,5);
});
