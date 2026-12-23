import {readFile} from 'node:fs/promises';
import {isCultureEvent,seoulToday,safeUrl,type CultureEvent} from '../src/events.ts';
import {hoursOn} from '../src/hours.ts';
import {translationComplete,readTranslations} from '../src/translations.ts';
const live=process.argv.includes('--live');
const snapshot=JSON.parse(await readFile('data/events.snapshot.json','utf8'));
for(const lang of live?['ko','en','ja','es']:['ko']){
 const payload=live?await (await fetch('https://www.hiken.org/api/getEvents?lang='+lang,{signal:AbortSignal.timeout(20000)})).json() as typeof snapshot:snapshot;
 const today=seoulToday();
 const valid:CultureEvent[]=payload.events.filter(isCultureEvent);
 const list=valid.filter(e=>e.end>=today);
 const tr=readTranslations(payload.translations);
 const count=(fn:(e:CultureEvent)=>boolean)=>list.filter(fn).length;
 console.table({lang,source:live?'live':'snapshot',updatedAt:payload.updatedAt,stale:payload.stale,partial:payload.partial,
   current:list.length,invalid:payload.events.length-valid.length,free:count(e=>e.free),
   possibleDuplicates:list.length-new Set(list.map(e=>[e.title,e.start,e.place].join('|').replace(/\s/g,''))).size,
   suspectedChanges:count(e=>/취소|연기|일정 변경/.test(e.title)),
   descriptionMissingPct:Math.round(count(e=>!e.description)*100/Math.max(1,list.length)),
   hoursKnownPct:Math.round(count(e=>hoursOn(e,e.start>today?e.start:today).start!==undefined)*100/Math.max(1,list.length)),
   checkHours:count(e=>hoursOn(e,e.start>today?e.start:today).start===undefined),weeklyClosures:count(e=>!!hoursOn(e,e.start>today?e.start:today).closed.size),
   noDescription:count(e=>!e.description),missingPlace:count(e=>!e.place),missingCoordinates:count(e=>!e.latitude||!e.longitude),
   missingFee:count(e=>!e.free&&!e.fee),missingOrInvalidImageURL:count(e=>!safeUrl(e.image,true)),
   residualKorean:lang==='ko'?0:count(e=>Object.values(tr.get(e.id)||{}).some(s=>/[가-힣]/.test(s))),
   pending:lang==='ko'?0:count(e=>!translationComplete(e,tr.get(e.id)))});
}
