import {duration,withinDuration} from './duration.ts';
import {suggest} from './visits.ts';
import {setting,outing} from './intent.ts';
import {admission,won} from './pricing.ts';
import {available,firstDay,status,hours,hoursOn} from './hours.ts';
import {districts} from './districts.ts';
import type {Filters,CultureEvent} from './events.ts';
import { addDays, weekend } from './dates.ts';
const normalize = (value: string) => value.normalize('NFKC').replace(/[ぁ-ゖ]/g,c=>String.fromCharCode(c.charCodeAt(0)+96)).toLocaleLowerCase().normalize('NFD').replace(/([a-z])\p{M}+/gu, '$1').normalize('NFC');
const subtypes=[
 /콘서트|음악회|연주회|recital|concerts?|コンサート|conciertos?/,
 /뮤지컬|musicals?|ミュージカル|musicales/,
 /연극|plays|theatre|theater|演劇|teatro/,
 /어린이|가족|아동|kids|children|family|子供|コドモ|親子|familia|ninos/,
 /경복궁|gyeongbokgung|景福宮/, /홍대|hongdae|弘大/, /명동|myeongdong|明洞/, /인사동|insadong|仁寺洞/
];
const topicMatchers=subtypes.map(r=>new RegExp('^(?:'+r.source+')$'));
const splitArea=new RegExp('^('+[...districts.keys()].flatMap(k=>[k,...(k.length>2?[k.slice(0,-1)]:[])]).join('|')+')(?=무료|유료|전시|공연|축제|콘서트|연극|뮤지컬)');
export const nearbyQuery=(q:string)=>/near me|내 주변|現在地周辺|cerca de mi/i.test(normalize(q));
export function relevance(query:string,fields:ReadonlyMap<string,Partial<CultureEvent>>){
 const terms=words(query),key=normalize(query.trim()),scores=new WeakMap<CultureEvent,number>();
 function rank(e:CultureEvent){
  const hit=scores.get(e);if(hit!==undefined)return hit;
  const title=[e.title,fields.get(e.id)?.title||''].map(normalize);
  const place=normalize(e.place+' '+(fields.get(e.id)?.place||''));
  const score=title.includes(key)?1000:terms.reduce((n,w)=>n+(title.some(s=>s.includes(w))?4:place.includes(w)?2:0),0);
  scores.set(e,score);return score;
 }
 return (a:CultureEvent,b:CultureEvent)=>rank(b)-rank(a);
}
function initials(s:string){
 return [...s].map(c=>/[가-힣]/.test(c)?'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'[Math.floor((c.charCodeAt(0)-44032)/588)]:c).join('').replace(/\s/g,'');
}
export function afterMinute(query:string){
 return Math.max(0,...words(query).map(threshold));
}
export function matchingDay(e:CultureEvent,from:string,to:string|undefined,min:number){
 const start=from>e.start?from:e.start;
 for(let i=0;i<7;i++){
   const date=i?addDays(start,i):start;
   if(date>e.end||to&&date>to)break;
   if(!available(e,date))continue;
   const h=hoursOn(e,date);
   if(h.sessions.length?h.sessions.some(t=>t>=min):h.start!==undefined&&(h.end===undefined?h.start>=min:Math.min(h.end,h.cutoff??1440)>Math.max(min,h.start)))return date;
 }
 return '';
}
function threshold(token:string){
 const match=token.match(/^after([01]?\d|2[0-3])(?:m([0-5]\d))?$/);
 return match?Number(match[1])*60+Number(match[2]||0):-1;
}
function words(input:string){
 return normalize(input.trim())
   .replace(/(오전|오후)\s*(1[0-2]|[1-9])\s*시\s*([0-5]?\d)\s*분\s*이후/g,(_,ap,h,m)=>' after'+(Number(h)%12+(ap==='오후'?12:0))+'m'+m.padStart(2,'0')+' ')
   .replace(/after\s*(1[0-2]|[1-9]):([0-5]\d)\s*(am|pm)/g,(_,h,m,ap)=>' after'+(Number(h)%12+(ap==='pm'?12:0))+'m'+m+' ')
   .replace(/(?:after\s*|despues de las\s*)([01]?\d|2[0-3]):([0-5]\d)|([01]?\d|2[0-3])(?:時|:)([0-5]\d)(?:分)?(?:以降|\s*이후)/g,(_,a,b,c,d)=>' after'+(a||c)+'m'+(b||d)+' ')
   .replace(/(?:비\s*오는\s*날\s*(?:가기\s*좋은\s*곳)?|(?:things to do )?(?:on a )?rainy day|雨ノ日|dia de lluvia)/g,' indooronly ')
   .replace(/(강남|마포|종로|송파|강북|중구|용산|성동|강서|영등포)(?:구)?에서/g,' $1 ')
   .replace(/전\s+시(?=\s|$)/g,'전시').replace(/공\s+연(?=\s|$)/g,'공연')
   .replace(/(\d)[,.](?=\d{3}(?:\D|$))/g,'$1')
   .replace(/(\d+\s*만\s*\d천|\d천)\s*원\s*이하/g,(_,value)=>' cap'+won(value)+' ')
   .replace(/(\d+)万ウォン以下/g,(_,n)=>' cap'+Number(n)*10000+' ')
   .replace(/(\d+(?:\.\d+)?)\s*(만)?\s*(?:원|ウォン)\s*(?:이하|以下)/g,(_,n,man)=>' cap'+Number(n)*(man?10000:1)+' ')
   .replace(/(?:up to|hasta)\s*(\d+)\s*(?:krw|wones|won)/g,' cap$1 ')
   .replace(/under\s*(\d+)\s*(?:krw|won)/g,(_,n)=>' cap'+Math.max(0,Number(n)-1)+' ')
   .replace(/혼자\s*보기\s*좋은|solo friendly|一人デ|para ir solo/g,' soloonly ')
   .replace(/아이와\s*갈\s*만한(?:\s*곳)?|con peques|子供ト/g,' family ')
   .replace(/(실내|야외)\s*(?:행사|이벤트)/g,' $1 ')
   .replace(/야외|outdoors?|屋外|al aire libre/g,' outsideonly ')
   .replace(/イベント|(?:^|\s)(?:행사|events?|eventos?)(?=\s|$)/g,' ')
   .replace(/국립중앙박물관|national museum of korea|国立中央博物館|museo nacional de corea/g,'국립중앙박물관')
   .replace(/seoul museum of art|ソウル市立美術館|museo de arte de seul/g,'서울시립미술관')
   .replace(/경복궁역|gyeongbokgung station/g,'경복궁')
   .replace(/(?:오후\s*(1[0-2]|[1-9])시\s*이후|after\s*(1[0-2]|[1-9])\s*pm)/g,(_,ko,en)=>' after'+(Number(ko||en)%12+12)+' ')
   .replace(/(?:after\s*|despues de las\s*)([01]?\d|2[0-3])(?::00)?\b|([01]?\d|2[0-3])時以降/g,(_,a,b)=>' after'+(a||b)+' ')
   .replace(/오늘\s*저녁|tonight|今夜|esta noche/g,' today after18 ')
   .replace(/저녁|evening|夕方|por la noche/g,' after18 ')
   .replace(/아이와\s*갈\s*(?:만한\s*)?곳|with kids|子連レ|con ninos/g,' family ')
   .replace(/실내|indoors?(?!only)|屋内|en interiores/g,' indooronly ')
   .replace(/북촌한옥마을|bukchon hanok village|北村韓屋村/g,'북촌')
   .replace(/홍대\s*(?:근처|인근|주변)/g,'마포구').replace(/(무료|유료)(?=전시|공연|축제)/g,'$1 ')
   .replace(/전시전|기획전|展覧會|展示会|exhibitons?|exibición|exhibicion(?:es)?/g,' exhibition ')
   .replace(/전싀|전시히|exibitions?|exhibiton|exposicones|exposicioness/g,'exhibition')
   .replace(/공엿|perfromance|espectaclo/g,'performance')
   .replace(/(?:for kids|para familias|子供向ケ|아이랑|아이와|가족끼리)/g,' family ')
   .replace(/(?:en pareja|デート|데이트|date ideas?|(?:^|\s)date(?=\s|$)|en dias de lluvia)/g,word=>word.includes('lluvia')?' indooronly ':' coupleonly ')
   .replace(/친구와|친구랑|with friends|友達ト|con amigos/g,' friendsgroup ')
   .replace(/(?:갈 만한 곳|갈만한 곳|places to go)/g,' ')
   .replace(/things to do|near me|내 주변|現在地周辺|cerca de mi/g,' ')
   .replace(/(오늘|내일|今日|明日|今週末|週末|無料|有料)(?:ノ)?(?=\S)/g,'$1 ')
   .replace(/(今日|明日|今週末|週末|無料|有料) ノ/g,'$1 ')
   .replace(/(지금 열려 있는|지금 운영 중|open now|営業中|abierto ahora)/g,' opennow ')
   .replace(/\b(para|del|los|las)\b/g,' ')
   .replace(/강남역|gangnam station|江南駅/g,'강남구').replace(/홍대입구역|hongik university station/g,'홍대')
   .replace(/서울(?=이번|오늘|내일)/g,'').replace(/아이와\s*갈\s*만한\s*곳/g,'가족')
   .replace(/(내일|오늘)\s*갈\s*만한\s*곳/g,'$1').replace(/이번\s*주말|this weekend|(?:este )?fin de semana|今週末/g,' weekend ')
   .replace(/entrada(s)? gratis|entradas? gratuitas?/g,'gratis')
   .replace(/(무료|유료|無料|有料)(公演|전시|공연|축제|展示|コンサート|콘서트|뮤지컬|연극)/g,'$1 $2')
   .split(/\s+/).flatMap(w=>w.replace(splitArea,'$1 ').split(' ')).filter(Boolean)
   .map(w=>w==='exibition'?'exhibition':w==='gangam'?'gangnam':w);
}
export function queryRange(query:string,today:string){
 const tokens=words(query);
 if(tokens.includes('weekend')||tokens.includes('주말')||tokens.includes('週末'))return weekend(today);
 if(tokens.some(w=>/^(today|오늘|今日|hoy)$/.test(w)) && tokens.some(w=>/^(tomorrow|내일|明日|manana)$/.test(w)))return {date:today,until:addDays(today,1)};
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

  const maximum=filters.query.match(/(?:^|\s)(?:(?:up to|hasta)\s+(\d{1,3})\s*min(?:utes|utos)?|(\d{1,3})\s*(?:분\s*(?:이내|이하)|分以内))(?=\s|$)/i);
  filters=duration(maximum?{...filters,query:filters.query.replace(maximum[0],'').trim()}:filters);
  const key=normalize(filters.query.trim());
  const shortcut=/^(7일 안에 종료|ending within 7 days|7日以内に終了|terminan en 7 dias)$/.test(key)?'end':
    /^(7일 안에 시작|starting within 7 days|7日以内に開始|empiezan en 7 dias)$/.test(key)?'start':'';
  const limit=addDays(today,7);
  if(conflictingDate(filters,today))return [];
  const terms = shortcut?[]:words(key);
  const range=queryRange(key,today);
  const from=[filters.date,range.date].sort().at(-1)!;
  const to=[filters.until||filters.date,range.until].filter(Boolean).sort()[0];
  const minVisit=afterMinute(key);
  const tests = terms.map(word => {
    if(/^cap\d+$/.test(word))return (e:CultureEvent)=>{
      const p=admission(e);return !!p&&!p.extra&&p.max<=Number(word.slice(3));
    };
    if(word==='coupleonly')return outing;
    if(word==='friendsgroup')return (e:CultureEvent)=>outing(e)||e.category==='festival';
    if(word==='outsideonly')return (e:CultureEvent)=>setting(e)==='outside';
    if(word==='soloonly')return (e:CultureEvent)=>e.category==='exhibition'||/독서|미술관|박물관/.test(e.place+' '+e.title);
    if(word==='indooronly')return (e:CultureEvent)=>setting(e)==='inside';
    if(threshold(word)>=0){
      const min=threshold(word);
      return (e:CultureEvent)=>{
        return !!matchingDay(e,from||today,to,min);
      };
    }
    if (/^(무료|free|無料|gratis|gratuitos?|gratuitas?)$/.test(word)) return (e:CultureEvent)=>e.free;
    if (/^(유료|paid|有料|pago)$/.test(word)) return (e:CultureEvent)=>!e.free && !!e.fee;
    if((terms.length>1 || /things to do/i.test(key)) && /^(in|de|en|서울|seoul|ソウル|seul)$/.test(word))return ()=>true;
    if(word==='opennow')return (e:CultureEvent)=>['open','soon'].includes(status(e,today));
    if(/^[ᄀ-ᄒ]{2,}$/.test(word))return (e:CultureEvent)=>normalize(initials(e.title+' '+e.place)).includes(word);
    const topic=subtypes[topicMatchers.findIndex(r=>r.test(word))];
    if(topic)return (e:CultureEvent)=>topic.test(searchText(e,translated.get(e.id))+' '+normalize(e.audience));
    const category = /^(전시회?|exhibitions?|展覧会|展示|exposicion|exposiciones)$/.test(word) ? 'exhibition'
      : /^(공연|콘서트|performances?|recital|concerts?|公演|コンサート|conciertos?|espectaculos?)$/.test(word) ? 'performance'
      : /^(축제|festivals?|祭り|フェスティバル)$/.test(word) ? 'festival' : '';
    if(category) return (e:CultureEvent)=>e.category===category||(!filters.stay&&terms.length===1&&normalize(e.title+" "+(translated.get(e.id)?.title||"")).includes(word));
    const day = /^(today|오늘|今日|hoy)$/.test(word)?today:/^(tomorrow|내일|明日|manana)$/.test(word)?addDays(today,1):'';
    const range = /^(weekend|주말|週末)$/.test(word)?weekend(today):{date:day,until:day};
    if(range.date) return ()=>true;
    const district = areaKeys.get(word);
    if(district) return (e:CultureEvent)=>e.district===district;
    return (e:CultureEvent)=>searchText(e,translated.get(e.id)).includes(word);
  });
  return events.filter(e => (!from ? includePast || filters.saved || !!firstDay(e,today) : !!firstDay(e,from,to))
    && (!maximum||withinDuration(e.time||'',Number(maximum[1]||maximum[2])))
    && (!filters.stay||!!suggest(e,from||today,[],today,undefined,minVisit,filters.stay,to||e.end))
    && (!filters.ongoing || e.start <= today && e.end >= today)
    && (filters.category === 'all' || e.category === filters.category)
    && (!filters.areas?.length || filters.areas.includes(e.district))
    && (!filters.open || ['open','soon'].includes(status(e,today)))
    && (!filters.walk || (hours(e).walkIn && !hours(e).booking))
    && (!filters.paid || (!e.free && !!e.fee))
    && (!filters.district || e.district === filters.district)
    && (!filters.free || e.free) && (!filters.saved || saved.has(e.id))
    && (!shortcut || (e[shortcut]>=today && e[shortcut]<=limit)) && tests.every(test=>test(e)));
}

const areaKeys = new Map<string,string>();
for(const [key,area] of districts) {
  for(const token of area.aliases.split(' ')) if(token.length>1) areaKeys.set(normalize(token),key);
  if(key.length>2) areaKeys.set(key.slice(0,-1),key);
}

export function visitWindow(f:Filters,today:string){
 const range=queryRange(f.query,today);
 const from=[today,f.date,range.date].sort().at(-1)!;
 const until=[f.until||f.date,range.until].filter(Boolean).sort()[0];
 return {from,until};
}
export function visitDay(e:CultureEvent,f:Filters,today:string,{from,until}=visitWindow(f,today),min=afterMinute(f.query)){
 if(f.stay)return suggest(e,from,[],today,undefined,min,f.stay,until||e.end)?.date||'';
 return min?matchingDay(e,from,until,min):firstDay(e,from,until);
}
