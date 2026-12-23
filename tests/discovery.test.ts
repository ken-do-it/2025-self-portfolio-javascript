import test from 'node:test';
import assert from 'node:assert/strict';
import { recentKeys,recommend,discovery } from '../src/discovery.ts';
import { boundaries } from '../src/boundaries.ts';
import { districts } from '../src/districts.ts';
import { point, cluster } from '../src/event-map.ts';
import { normalizeRows } from '../src/events.ts';
import { homePath } from '../src/share.ts';
test('returning from a discovery detail preserves even an explicit Korean locale on reload', () => {
  for (const locale of ['ko', 'en', 'ja', 'es'] as const) {
    const url = new URL(homePath(locale), 'https://www.hiken.org');
    assert.equal(url.pathname, '/');
    assert.equal(url.searchParams.get('lang'), locale);
  }
});
const events=normalizeRows(['마포구','종로구','서초구','마포구','강남구','강동구'].map((district,i)=>({
  TITLE:'행사'+i,GUNAME:district,STRTDATE:'2026-11-01',END_DATE:i===5?'2026-11-02':'2026-11-30',
  CODENAME:i===1?'전시':i===2?'축제':'공연'
})));
test('recommendations favor local interests, span categories and omit expired and seen events when possible',()=>{
  const picks=recommend(events,new Set([events[0]!.id]),[],'2026-11-10');
  assert.equal(picks[0]?.district,'마포구');
  assert.equal(new Set(picks.map(e=>e.category)).size,3);
  assert.equal(picks.length,4);
  assert.ok(!picks.includes(events[0]!)&&!picks.includes(events[5]!));
  assert.equal(recommend(events,new Set(),[events[0]!],'2026-11-10')[0],picks[0]);
});
test('history ignores invalid entries, moves re-opened items first and limits to twelve',()=>{
  const keys=Array.from({length:15},(_,i)=>String(i).padStart(16,'0'));
  const list=recentKeys([{},'bad',...keys],keys[4]);
  assert.equal(list[0],keys[4]);assert.equal(new Set(list).size,12);assert.equal(list.length,12);
  assert.deepEqual(recentKeys(null),[]);
});
test('all districts are mapped and invalid locations are not projected',()=>{
  assert.deepEqual(Object.keys(boundaries).sort(),[...districts.keys()].sort());
  assert.ok(point({...events[0]!,latitude:37.55,longitude:126.98}));
  assert.equal(point(events[0]!),undefined);
  assert.equal(point({...events[0]!,latitude:35,longitude:128}),undefined);
  for(const labels of Object.values(discovery)) assert.deepEqual(Object.keys(labels),Object.keys(discovery.ko));
});

test('dense venue markers group without dropping events or hiding distant venues',()=>{
  const items=[126.98,126.9801,127.03].map((longitude,i)=>({...events[i]!,latitude:37.56,longitude}));
  const groups=cluster(items,185);
  assert.deepEqual(groups.map(g=>g.events.length),[2,1]);
  assert.equal(new Set(groups.flatMap(g=>g.events)).size,3);
});

import { filterEvents } from '../src/events.ts';
test('combined district, weekend, fee and multilingual category search',()=>{
 const list=[{...events[1]!,free:true,district:'마포구'}, {...events[1]!,free:false}];
 for(const query of ['마포구 전시','무료전시','Free exhibition','無料 展示','Exposición gratuita','이번 주말 마포']){
   assert.equal(filterEvents(list,{query,category:'all',district:'',date:'',free:false,saved:false,ongoing:false},new Set(),'2026-11-06').length,1);
 }
});

import { slug } from '../src/share.ts';
test('hidden picks stay out of the fallback too',()=>{
 const hidden=events.slice(0,4).map(slug);
 assert.deepEqual(recommend(events,new Set(),[],'2026-11-10',hidden),[events[4]]);
});

import {parseState,searchPath} from '../src/navigation.ts';
test('shareable map filters survive reload and ignore invalid input',()=>{
 const s=parseState('?district=mapo&free=1&view=map&q=전시&date=invalid');
 assert.equal(s.filters.district,'마포구');assert.equal(s.filters.date,'');
 assert.deepEqual(parseState(searchPath(s,'ja').slice(1)),s);
 assert.equal(parseState('?view=other&page=-9').page,1);
});

import { messages } from '../src/i18n.ts';
test('suggestions from the four menus are valid queries',()=>{
 for(const m of Object.values(messages)){
   const list=events.map(e=>({...e,free:true}));
   const filters={...parseState('').filters,query:m.free+' '+m.performance};
   assert.deepEqual(filterEvents(list,filters,new Set(),'2026-11-10'),list.filter(e=>e.category==='performance'&&e.end>='2026-11-10'));
   assert.deepEqual(Object.keys(m).sort(),Object.keys(messages.ko).sort());
 }
});
