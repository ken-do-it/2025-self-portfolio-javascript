import {weekend,addDays} from '../src/dates.ts';
import { glossary } from '../src/glossary.ts';
import { createHash } from 'node:crypto';
import { seoulToday } from '../src/events.ts';
import type { CultureEvent } from '../src/events.ts';
import { translationFields } from '../src/translations.ts';
import type { TargetLanguage, Translation, TranslationField } from '../src/translations.ts';
import { databaseRpc } from './database.ts';
import type { Payload } from './events.ts';

export const eventKey = (id: string) => createHash('sha256').update(id).digest('hex');
export const sourceHash = (text: string, locale: TargetLanguage) => createHash('sha256').update(JSON.stringify([locale, text])).digest('hex');
export function syncArguments(payload: Payload, today = seoulToday()) {
  const soon=addDays(today,3), tomorrow=addDays(today,1), last=weekend(today).until;
  const hashes=new Map<string,string>();
  const known=new Map<string,string|null>();
  function local(text:string,locale:TargetLanguage){
    const key=locale+text;
    if(!known.has(key))known.set(key,glossary(text,locale) ?? (/[가-힣]/.test(text)?null:text));
    return known.get(key)!;
  }
  function hash(text:string,locale:TargetLanguage){
    const key=locale+text;
    if(!hashes.has(key))hashes.set(key,sourceHash(text,locale));
    return hashes.get(key)!;
  }
  return {
    p_events: payload.events.map(event => ({ event_key: eventKey(event.id), payload: event })),
    p_jobs: payload.events.filter(event => event.end >= today).flatMap(event => (['en', 'ja', 'es'] as const).flatMap(locale => translationFields.map(field => {
      const text = event[field] || '';
      return { event_key: eventKey(event.id), locale, field, source_hash: hash(text, locale), source_text: text,
        translated_text: local(text,locale),
        priority: (field==='fee'&&event.end<=tomorrow) || field === 'title' || (field==='place' && (event.end<=soon || (event.start>=today&&event.start<=last&&event.end<=addDays(last,2)))) ||
          (field==='time' && (event.end<=tomorrow || (event.start>=today && event.start<=tomorrow && event.end<=soon))) ? 0 : 1 };
    }))),
    p_updated: payload.updatedAt, p_partial: payload.partial
  };
}
export function matchTranslations(events: CultureEvent[], locale: TargetLanguage, rows: unknown): { id: string; fields: Translation }[] {
  if (!Array.isArray(rows)) return [];
  const sources = new Map(events.map(event => [event.id, event]));
  const result = new Map<string, Translation>();
  for (const row of rows) {
    if (!row || typeof row.id !== 'string' || !translationFields.includes(row.field) || typeof row.text !== 'string' || row.text.length > 16000) continue;
    const event = sources.get(row.id), field = row.field as TranslationField;
    // A changed source field must never show its old translation, even between syncs.
    if (!event || !row.text.trim() || (/[가-힣]/.test(row.text)&&row.text.trim()===event[field]?.trim()) || row.source_hash !== sourceHash(event[field] || '', locale)) continue;
    const fields = result.get(row.id) || {};
    fields[field] = row.text; result.set(row.id, fields);
  }
  const terms=new Map<string,string|undefined>();
  for(const e of events){
    const fields=result.get(e.id) || {};
    for(const field of translationFields){
      const value=e[field];if(!value)continue;
      if(!terms.has(value))terms.set(value,glossary(value,locale));
      const term=terms.get(value);
      if(term) fields[field]=term;
    }
    if(Object.keys(fields).length)result.set(e.id,fields);
  }
  return [...result].map(([id, fields]) => ({ id, fields }));
}
type Localized={translations:ReturnType<typeof matchTranslations>;translationStatus:'ready'|'unavailable'};
export function translationReader(rpc:typeof databaseRpc,now=Date.now){
 // Event arrays are immutable snapshots. A new snapshot cannot reuse stale fields.
 const cache=new WeakMap<CultureEvent[],Map<TargetLanguage,{until:number;data:Promise<Localized>}>>();
 return async function read(events:CultureEvent[],locale:TargetLanguage):Promise<Localized>{
   const load=async():Promise<Localized>=>{
     try{
       const rows=events.length===1?await rpc('hiken_detail',{p_locale:locale,p_key:eventKey(events[0]!.id)}):await rpc('hiken_read',{p_locale:locale});
       if(Array.isArray(rows))return {translations:matchTranslations(events,locale,rows),translationStatus:'ready'};
     }catch{/* Serve verified local terms even when the database is offline. */}
     return {translations:matchTranslations(events,locale,[]),translationStatus:'unavailable'};
   };
   if(events.length<=1)return load();
   const byLang=cache.get(events)??new Map<TargetLanguage,{until:number;data:Promise<Localized>}>();
   cache.set(events,byLang);
   const hit=byLang.get(locale);
   if(hit&&hit.until>now())return hit.data;
   const entry={until:Infinity,data:load()};
   byLang.set(locale,entry);
   try{
     const result=await entry.data;
     entry.until=now()+(result.translationStatus==='ready'?300000:5000);
     return result;
   }catch(error){byLang.delete(locale);throw error;}
 };
}
export const getLocalizations=translationReader(databaseRpc);
