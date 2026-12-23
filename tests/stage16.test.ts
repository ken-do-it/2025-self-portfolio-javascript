import test from 'node:test';
import assert from 'node:assert/strict';
import {visitLength,suggest} from '../src/visits.ts';
import type {CultureEvent} from '../src/events.ts';
const day='2026-12-23',next='2026-12-24';
const e={id:'a',title:'A',category:'exhibition',place:'A',start:day,end:'2027-01-30',time:'10:00~18:00',audience:'',description:'',district:''} as CultureEvent;
for(const n of [5,15,30,45,60,75,90,120,720])test('duration '+n,()=>assert.equal(visitLength(String(n)),n));
for(const n of ['0','-1','721','15.5','abc',null])test('invalid '+n,()=>assert.equal(visitLength(n),60));
test('today boundary',()=>assert.equal(suggest(e,day,[],day,1080,0,60,day),undefined));
test('explicit next day',()=>assert.equal(suggest(e,day,[],day,1080,0,60,next)?.date,next));

import {parseFee,won} from '../src/pricing.ts';
for(const [raw,value] of [['전석 20,000원',20000],['전석 3만원',30000],['일반 1만 5천원',15000],['5천원',5000],['2.5만원',25000],['성인 15000원',15000]] as const)test(raw,()=>assert.equal(parseFee(raw)?.min,value));
for(const raw of ['할인 1만원','문의','성동구민 1만원','15,000원부터','무료, 재료비 별도','10%',''])test('uncertain '+raw,()=>assert.equal(parseFee(raw),null));
test('seats',()=>assert.deepEqual(parseFee('R석 10만원 / S석 7만원'),{min:70000,max:100000,extra:false}));
test('ages',()=>assert.equal(parseFee('성인 15,000원 / 어린이 5,000원')?.max,15000));
test('materials',()=>assert.equal(parseFee('재료비 별도',true)?.extra,true));
test('ten thousand',()=>assert.equal(won('1만5천'),15000));

import {hoursOn,reservation} from '../src/hours.ts';
import {slots} from '../src/visits.ts';
const multi={...e,time:'매주 수요일 17:00~18:00 / 18:00~19:00'};
test('two windows',()=>assert.equal(slots(multi,day,day,0).length,2));
test('session length',()=>assert.equal(slots(multi,day,day,0,90).length,0));
test('reverse cutoff',()=>assert.equal(hoursOn({...e,time:'9:30~17:00 (16:00 입장 마감)'},day).cutoff,960));
test('holiday warning',()=>assert.equal(hoursOn({...e,time:'10:00~19:00 (월요일, 공휴일 휴관)'},day).holiday,true));
for(const [description,label] of [['예약 필수','예약 필요'],['현장 접수','현장 접수'],['선착순','선착순'],['별도 신청','별도 신청'],['자유 관람','자유 관람']] as const)test(label,()=>assert.equal(reservation({...e,description},'ko'),label));

import {afterMinute} from '../src/query.ts';
for(const [text,n] of [['내일 오후 3시 30분 이후',930],['오전 12시 05분 이후',5],['after 6:30 pm',1110],['after 17:15',1035],['18時30分以降',1110],['después de las 18:30',1110],['18:30 이후',1110]] as const)test(text,()=>assert.equal(afterMinute(text),n));

import {affordable,penalty} from '../src/planner.ts';
for(const [fee,cap,ok] of [['전석 2만원',20000,true],['전석 2만원',19999,false],['문의',50000,false],['일반 2만원 / 어린이 1만원',10000,false],['일반 2만원 / 어린이 1만원',20000,true]] as const)test(fee+cap,()=>assert.equal(affordable([{...e,fee}],cap),ok));
test('total',()=>assert.equal(affordable([{...e,fee:'1만원'},{...e,fee:'2만원'}],25000),false));
test('taste transfers to new events',()=>assert.ok(penalty(e,[],{mode:'taste',saved:new Set(),affinity:new Map([['exhibition',45]])})<0));

import {eventPage} from '../api/eventPage.ts';
const markup=(fee:string,end='2099-12-31')=>eventPage({...e,fee,end,image:'',url:'javascript:invalid',free:false},'<head><meta name="description" content=""></head>');
test('rich result uses known prices',()=>{
 const page=markup('R석 10만원 / S석 7만원');
 assert.match(page,/"lowPrice":70000/);
 assert.match(page,/"highPrice":100000/);
 assert.ok(!page.includes('javascript:invalid'));
});
test('no offer for uncertain or past event',()=>{
 for(const page of [markup('문의'),markup('1만원','2000-01-01')])assert.ok(!page.includes('"offers"'));
});
