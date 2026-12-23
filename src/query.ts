import {districts} from './districts.ts';
import type {Filters,CultureEvent} from './events.ts';
import { addDays, weekend } from './dates.ts';
const normalize = (value: string) => value.normalize('NFKC').replace(/[ぁ-ゖ]/g,c=>String.fromCharCode(c.charCodeAt(0)+96)).toLocaleLowerCase().normalize('NFD').replace(/([a-z])\p{M}+/gu, '$1').normalize('NFC');
const subtypes=[
 /콘서트|음악회|연주회|concerts?|コンサート|conciertos?/,
 /뮤지컬|musicals?|ミュージカル|musicales/,
 /연극|theatre|theater|演劇|teatro/,
 /어린이|가족|아동|children|family|子供|コドモ|親子|familia|ninos/,
 /경복궁|gyeongbokgung|景福宮/, /홍대|hongdae|弘大/, /명동|myeongdong|明洞/, /인사동|insadong|仁寺洞/
];
const topicMatchers=subtypes.map(r=>new RegExp('^(?:'+r.source+')$'));
const splitArea=new RegExp('^('+[...districts.keys()].flatMap(k=>[k,...(k.length>2?[k.slice(0,-1)]:[])]).join('|')+')(?=무료|유료|전시|공연|축제|콘서트|연극|뮤지컬)');
function words(input:string){
 return normalize(input.trim()).replace(/서울(?=이번|오늘|내일)/g,'').replace(/아이와\s*갈\s*만한\s*곳/g,'가족')
   .replace(/(내일|오늘)\s*갈\s*만한\s*곳/g,'$1').replace(/이번\s*주말|this weekend|(?:este )?fin de semana|今週末/g,' weekend ')
   .replace(/entrada(s)? gratis|entradas? gratuitas?/g,'gratis')
   .replace(/(무료|유료|無料|有料)(公演|전시|공연|축제|展示|コンサート|콘서트|뮤지컬|연극)/g,'$1 $2')
   .split(/\s+/).flatMap(w=>w.replace(splitArea,'$1 ').split(' ')).filter(Boolean)
   .map(w=>w==='exibition'?'exhibition':w==='gangam'?'gangnam':w);
}
export function queryRange(query:string,today:string){
 const tokens=words(query);
 if(tokens.includes('weekend')||tokens.includes('주말')||tokens.includes('週末'))return weekend(today);
 const day=tokens.some(w=>/^(today|오늘|今日|hoy)$/.test(w))?today:tokens.some(w=>/^(tomorrow|내일|明日|manana)$/.test(w))?addDays(today,1):'';
 return {date:day,until:day};
}
export function conflictingDate(f:Filters,today:string){
 const range=queryRange(f.query,today);
 return !!(f.date && range.date && (range.date>(f.until||f.date)||range.until<f.date));
}
const index = new WeakMap<CultureEvent, { fields?: Partial<CultureEvent>; text: string }>();
function searchText(e: CultureEvent, fields?: Partial<CultureEvent>) {
  const hit = index.get(e);
  if (hit && hit.fields === fields) return hit.text;
  const text = normalize([e.title,e.place,districts.get(e.district)?.aliases || e.district,e.description,fields?.title,fields?.place,fields?.description].join(' '));
  const compact = text + ' ' + text.replace(/\s+/g,'');
  index.set(e,{ fields, text:compact }); return compact;
}
export function queryEvents(events: CultureEvent[], filters: Filters, saved: ReadonlySet<string>, today:string, translated: ReadonlyMap<string, Partial<CultureEvent>> = new Map(),includePast=false): CultureEvent[] {
  const key=normalize(filters.query.trim());
  const shortcut=/^(7일 안에 종료|ending within 7 days|7日以内に終了|terminan en 7 dias)$/.test(key)?'end':
    /^(7일 안에 시작|starting within 7 days|7日以内に開始|empiezan en 7 dias)$/.test(key)?'start':'';
  const limit=addDays(today,7);
  if(conflictingDate(filters,today))return [];
  const terms = shortcut?[]:words(key);
  const tests = terms.map(word => {
    if (/^(무료|free|無料|gratis|gratuitos?|gratuitas?)$/.test(word)) return (e:CultureEvent)=>e.free;
    if (/^(유료|paid|有料|pago)$/.test(word)) return (e:CultureEvent)=>!e.free && !!e.fee;
    if(terms.length>1 && /^(in|de|en|서울|seoul|ソウル|seul)$/.test(word))return ()=>true;
    const topic=subtypes[topicMatchers.findIndex(r=>r.test(word))];
    if(topic)return (e:CultureEvent)=>topic.test(searchText(e,translated.get(e.id))+' '+normalize(e.audience));
    const category = /^(전시회?|exhibitions?|展覧会|展示|exposicion|exposiciones)$/.test(word) ? 'exhibition'
      : /^(공연|콘서트|performances?|concerts?|公演|コンサート|conciertos?|espectaculos?)$/.test(word) ? 'performance'
      : /^(축제|festivals?|祭り|フェスティバル)$/.test(word) ? 'festival' : '';
    if(category) return (e:CultureEvent)=>e.category===category || (terms.length===1 && searchText(e,translated.get(e.id)).includes(word));
    const day = /^(today|오늘|今日|hoy)$/.test(word)?today:/^(tomorrow|내일|明日|manana)$/.test(word)?addDays(today,1):'';
    const range = /^(weekend|주말|週末)$/.test(word)?weekend(today):{date:day,until:day};
    if(range.date) return (e:CultureEvent)=>e.start<=range.until && e.end>=range.date;
    const district = areaKeys.get(word);
    if(district) return (e:CultureEvent)=>e.district===district;
    return (e:CultureEvent)=>searchText(e,translated.get(e.id)).includes(word);
  });
  return events.filter(e => (!filters.date ? includePast || filters.saved || e.end >= today : e.start <= (filters.until || filters.date) && e.end >= filters.date)
    && (!filters.ongoing || e.start <= today && e.end >= today)
    && (filters.category === 'all' || e.category === filters.category)
    && (!filters.district || e.district === filters.district)
    && (!filters.free || e.free) && (!filters.saved || saved.has(e.id))
    && (!shortcut || (e[shortcut]>=today && e[shortcut]<=limit)) && tests.every(test=>test(e)));
}

const areaKeys = new Map<string,string>();
for(const [key,area] of districts) {
  for(const token of area.aliases.split(' ')) if(token.length>1) areaKeys.set(normalize(token),key);
  if(key.length>2) areaKeys.set(key.slice(0,-1),key);
}
