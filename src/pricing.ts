import type {CultureEvent} from './events.ts';
import type {Locale} from './i18n.ts';

export type Admission={min:number;max:number;extra:boolean};
const cache=new WeakMap<CultureEvent,Admission|null>();
export function admission(e:CultureEvent):Admission|null{
 if(cache.has(e))return cache.get(e)!;
 const value=parseFee(e.fee||'',e.free);
 cache.set(e,value);return value;
}
export function parseFee(raw:string,free=false):Admission|null{
 const extra=/별도|재료비|체험비|일부 유료/.test(raw);
 if(free)return {min:0,max:0,extra};
 const text=raw.normalize('NFKC').replace(/(\d),(?=\d{3}(?:\D|$))/g,'$1').trim();
 if(!text||/할인|부터|이상|이하|별도|상이|문의|예매|단체|회원|구민|무료|패키지|인당|%/.test(text))return null;
 const fees:number[]=[];
 const rest=text.replace(/(?:(?:전석|일반|성인|어린이|청소년|학생|아동|[RSABCV]|VIP)\s*석?\s*[:：]?\s*)?((?:\d{1,3}(?:\.\d)?만)?(?:\s*\d천)?(?:\s*\d{1,8})?)\s*원/gi,(_,s:string)=>{
   const value=won(s);
   if(value===undefined)return '?';
   fees.push(value);return '';
 });
 if(!fees.length||rest.replace(/[\s,·/|()]/g,''))return null;
 return {min:Math.min(...fees),max:Math.max(...fees),extra};
}
export function won(value:string){
 const parts=value.replace(/\s/g,'').match(/^(?:(\d{1,3}(?:\.\d)?)만)?(?:(\d)천)?(\d{1,8})?$/);
 if(!parts||!parts[0])return;
 return Math.round(Number(parts[1]||0)*10000)+Number(parts[2]||0)*1000+Number(parts[3]||0);
}
export function feeText(e:CultureEvent,lang:Locale){
 const price=admission(e);
 if(!price)return {ko:'요금 확인',en:'Check fee',ja:'料金要確認',es:'Consultar precio'}[lang];
 const {min,max,extra}=price;
 const amount=min===0&&max===0?{ko:'무료',en:'Free',ja:'無料',es:'Gratis'}[lang]:'₩'+min.toLocaleString(lang)+(min!==max?'–'+max.toLocaleString(lang):'');
 return amount+(extra?{ko:' · 추가 비용 확인',en:' · Check extras',ja:' · 追加料金確認',es:' · Ver extras'}[lang]:'');
}
export const priceRank=(e:CultureEvent)=>admission(e)?.min??Infinity;
