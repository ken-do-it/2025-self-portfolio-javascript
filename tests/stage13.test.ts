import test from 'node:test';
import assert from 'node:assert/strict';
import {slots,suggest,visitHistory} from '../src/visits.ts';
import {normalizeRows,filterEvents} from '../src/events.ts';
import {parseState} from '../src/navigation.ts';
const day='2026-12-23';
const e=normalizeRows([{TITLE:'서울 공연',STRTDATE:day,END_DATE:'2026-12-31',PRO_TIME:'09:00~18:00',CODENAME:'공연',IS_FREE:'무료'}])[0]!;
for(const [now,want] of [[480,'09:00'],[1012,'17:00'],[1020,'17:00'],[1021,undefined],[1439,undefined]] as const)
 test('Seoul minute '+now,()=>assert.equal(slots(e,day,day,now)[0]?.time,want));
test('next available day',()=>assert.equal(suggest(e,day,[],day,1021)?.date,'2026-12-24'));
test('cutoff',()=>assert.equal(slots({...e,time:'09:00~18:00 입장마감 17:00'},day,day,1012).length,0));
test('sessions',()=>assert.deepEqual(slots({...e,time:'14시, 17시 공연'},day,day,900).map(v=>v.time),['17:00']));
test('undo with notes',()=>{
 const row=slots(e,day,day,600)[0]!;
 const stack=visitHistory([row]);
 stack.save([]);stack.save([row]);stack.save([{...row,note:'a'}],'memo');stack.save([{...row,note:'ab'}],'memo');
 assert.equal(stack.undo()[0]?.note,undefined);assert.equal(stack.redo()[0]?.note,'ab');
 stack.undo();stack.save([{...row,note:'z'}]);assert.equal(stack.canRedo,false);
});
test('filters ready',()=>assert.equal(filterEvents([e],parseState('').filters,new Set(),day).length,1));

const evening={...e,time:'18:30 공연',audience:'어린이',description:'실내'};
for(const query of ['오늘 저녁 무료 공연','free performances tonight','今夜無料公演','espectáculos gratis esta noche','오후 3시 이후','after 3 pm','15時以降','después de las 15','실내 공연','아이와 갈 곳'])
 test(query,()=>assert.equal(filterEvents([evening],{...parseState('').filters,query},new Set(),day).length,1));

import {glossary} from '../src/glossary.ts';
for(const lang of ['en','ja','es'] as const)test('free glossary '+lang,()=>{
 for(const text of ['매주 화요일 휴관','오전 10시~오후 6시','성인 10,000원','무료 관람','입장 마감 17:30','청와대 사랑채 1층'])assert.ok(glossary(text,lang),text);
 assert.equal(glossary('입장 마감 18:00 (변동)',lang),undefined);
});

import {alternatives} from '../src/course.ts';
const options=[0,1,2,3,4].map(i=>({...e,id:String(i),place:String(i),latitude:37.56,longitude:126.97+i*0.003}));
test('compare distinct routes',()=>assert.equal(alternatives(options,day,600,180,[],60,30,'',false).length,3));
test('break inserted',()=>assert.equal(alternatives(options,day,600,240,[],60,30,'',true)[0]?.rows[1]?.duration,45));
test('skip when no time',()=>assert.equal(alternatives(options,day,1079,180,[],60,30,'',false).length,0));

import {entries,parseBackup} from '../src/profile.ts';
const item={id:'0123456789abcdef',date:day,category:'festival',title:'test',note:'memo',folder:'A',district:'마포구',stars:5};
test('journal entry valid',()=>assert.equal(entries([item]).length,1));
test('journal invalid rating',()=>assert.equal(entries([{...item,stars:6}]).length,0));
test('incomplete personal backup refused',()=>assert.throws(()=>parseBackup({version:'hiken-1',data:{}})));
test('foreign storage refused',()=>assert.throws(()=>parseBackup({version:'hiken-1',data:{token:'test'}})));

import {pauseID,retime} from '../src/visits.ts';
const breaks=[{date:day,time:'10:00',duration:30,id:pauseID,note:'A'},{date:day,time:'11:00',duration:60,id:pauseID,note:'B'}];
test('move recalculates times and retains gap',()=>assert.deepEqual(retime(breaks,0,1,new Map(),day,500)?.map(r=>[r.note,r.time]),[['B','10:00'],['A','11:30']]));
test('no move to past',()=>assert.equal(retime(breaks,0,1,new Map(),day,660),undefined));

test('year change after cutoff',()=>assert.equal(suggest({...e,end:'2027-01-05'},'2026-12-31',[],'2026-12-31',1100)?.date,'2027-01-01'));
test('past day rejected',()=>assert.deepEqual(slots(e,day,'2026-12-24',0),[]));
test('last performance excluded',()=>assert.deepEqual(slots(evening,day,day,1200),[]));
test('end of day unknown hours',()=>assert.deepEqual(slots({...e,time:''},day,day,1430),[]));

import {onlineOnly} from '../src/planner.ts';
for(const [title,value] of [['온라인 북큐레이션',true],['비대면 수업',true],['온라인 사전예약',false],['온·오프라인',false]] as const)
 test(title,()=>assert.equal(onlineOnly({...e,title}),value));

for(const title of ['[미래한강본부] 2026 한강플플 크리스마스 캔디케인','[삼각산금암미술관] 빚음, 이음: 손이 지나간 자리'])
 test('Japanese title '+title,()=>{
   assert.doesNotMatch(glossary(title,'ja')! ,/[가-힣]/);
   assert.equal(glossary(title+' 2','ja'),undefined);
   assert.equal(glossary(title,'es'),undefined);
 });
