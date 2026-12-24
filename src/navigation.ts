import {searchInput,stays} from './duration.ts';
import { dateKey,seoulToday,type Filters } from './events.ts';
import { districts } from './districts.ts';
import type { Locale } from './i18n.ts';

export type View='list'|'map'|'calendar';
export type Sort='starting'|'ending'|'newest'|'price';
interface State {filters:Filters;view:View;sort:Sort;page:number;month:Date;showEnded:boolean}
export function parseState(search:string):State{
  const p=new URLSearchParams(search);
  const date=dateKey(p.get('date')),until=dateKey(p.get('until'));
  const name=p.get('district')?.toLowerCase();
  const district=[...districts].find(([k,d])=>k===name||d.es.toLowerCase()===name)?.[0]||'';
  const category=p.get('category'),view=p.get('view'),sort=p.get('sort');
  const day=dateKey(p.get('month')+'-01')||date||seoulToday();
  return {filters:searchInput({autoStay:p.get('auto')==='1',stay:stays.includes(Number(p.get('stay')))?Number(p.get('stay')):undefined,areas:(p.get('areas')||'').split(',').filter(a=>districts.has(a)).slice(0,25),
    paid:p.get('paid')==='1'&&p.get('free')!=='1',open:p.get('open')==='1',walk:p.get('walk')==='1',translated:p.get('translated')==='1',query:(p.get('q')||'').slice(0,120),district,date,until:date && until>=date?until:'',
    free:p.get('free')==='1',saved:p.get('saved')==='1',ongoing:false,
    category:category==='exhibition'||category==='performance'||category==='festival'?category:'all'}),
    view:view==='map'||view==='calendar'?view:'list',sort:sort==='starting'||sort==='newest'||sort==='price'?sort:'ending',
    month:new Date(day.slice(0,7)+'-01T00:00:00Z'),page:Math.max(1,Math.min(9999,Math.trunc(Number(p.get('page')))||1)),
    showEnded:p.get('ended')==='1'};
}
export function searchPath({filters:f,view,sort,page,month,showEnded}:State,lang:Locale){
  const params=new URLSearchParams({lang});
  const values={auto:f.autoStay&&f.stay&&'1',stay:f.stay&&String(f.stay),areas:f.areas?.join(','),paid:f.paid&&'1',open:f.open&&'1',walk:f.walk&&'1',translated:f.translated&&lang!=='ko'&&'1',q:f.query,district:districts.get(f.district)?.es.toLowerCase(),free:f.free&&'1',
    date:f.date,until:f.until,category:f.category!=='all'&&f.category,view:view!=='list'&&view,
    saved:f.saved&&'1',ended:f.saved&&showEnded&&'1',sort:sort!=='ending'&&sort,
    page:page>1&&String(page),month:view==='calendar'&&month.toISOString().slice(0,7)};
  for(const [k,v] of Object.entries(values)) if(v) params.set(k,v);
  return '/?'+params;
}
