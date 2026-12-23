import {readFile} from 'node:fs/promises';
import {isCultureEvent,seoulToday,safeUrl,type CultureEvent} from '../src/events.ts';
import {hours} from '../src/hours.ts';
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
   checkHours:count(e=>hours(e).start===undefined),weeklyClosures:count(e=>!!hours(e).closed.size),
   noDescription:count(e=>!e.description),missingPlace:count(e=>!e.place),missingCoordinates:count(e=>!e.latitude||!e.longitude),
   missingFee:count(e=>!e.free&&!e.fee),missingOrInvalidImageURL:count(e=>!safeUrl(e.image,true)),
   pending:lang==='ko'?0:count(e=>!translationComplete(e,tr.get(e.id)))});
}
