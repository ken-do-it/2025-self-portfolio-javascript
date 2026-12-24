import test from 'node:test';
import assert from 'node:assert/strict';
import {period,durationLabel} from '../src/format.ts';
for(const l of ['ko','en','ja','es'] as const)test('compact dates '+l,()=>{
 for(const short of [false,true]){
   const s=period('2027-12-03','2027-12-24',l,short);
   assert.match(s,/3–24/);assert.ok(!s.includes(' '));
   assert.ok(period('2027-12-31','2028-01-01',l).includes('2028'));
 }
 assert.ok(durationLabel(45,l).startsWith('45'));
});

import {shorter,walkable} from '../src/itinerary.ts';
import type {CultureEvent} from '../src/events.ts';
const date='2031-01-01',rows=['a','b','c'].map((id,i)=>({id,date,time:10+2*i+':00'}));
const venues=(factor:number)=>new Map(rows.map(({id},i)=>[id,{id,start:date,end:date,latitude:37.5,longitude:127+[0,.4,.1][i]!*factor,time:'09:00~18:00'} as CultureEvent]));
test('reject shortcut beyond walking distance',()=>assert.equal(shorter(rows,venues(1)),undefined));
test('buffer and breaks count against walking time',()=>{
 const v=venues(.1);
 assert.ok(walkable(rows,v,[],0));assert.ok(!walkable(rows,v,[],10));
 assert.ok(!walkable(rows,v,[{id:'pause',time:'11:10',date,duration:30}],0));
 assert.equal(shorter(rows,v,[],new Set([rows[1]!])),undefined);
});

import {estimate,expense} from '../src/budget.ts';
test('itemized actuals supersede manual amount and never change planned costs',()=>{
 const row=[2,10000,1000,2000,0,8000,0,0,5000,1500,null,null];
 assert.equal(expense(row),6500);assert.equal(estimate([],row).sum('min'),13000);
 assert.equal(estimate([],[1,0,0,0,0,null]).sum('max'),0);
});
