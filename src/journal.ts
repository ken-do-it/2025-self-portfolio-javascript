import {dateKey,type CultureEvent} from './events.ts';
import {read} from './preferences.ts';
import {parseVisits} from './visits.ts';
export type Entry=Pick<CultureEvent,'title'|'category'|'district'>&{spent?:number;uid?:string;revision?:string;id:string;date:string;stars:number;note:string;folder:string};
export function entries(raw:unknown):Entry[]{
 if(!Array.isArray(raw))return [];
 return raw.slice(0,500).filter(row=>row&&typeof row.id==='string'&&/^[a-f0-9]{16}$/.test(row.id)&&
   (row.spent===undefined||Number.isSafeInteger(row.spent)&&row.spent>=0&&row.spent<=99999999)&&(row.revision===undefined||typeof row.revision==='string'&&/^[a-f0-9-]{1,64}$/.test(row.revision))&&(row.uid===undefined||typeof row.uid==='string'&&/^[a-f0-9-]{1,64}$/.test(row.uid))&&[row.title,row.district,row.date,row.note,row.folder].every(s=>typeof s==='string'&&s.length<=4000)&&
   ['performance','exhibition','festival'].includes(row.category)&&Number.isInteger(row.stars)&&row.stars>=0&&row.stars<=5&&
   (!row.date||dateKey(row.date)===row.date)).map(row=>({...row,uid:row.uid||row.id+'-'+row.date}));
}
const legacy=['saved','journal','visits','recent','hidden','omit','topic','weekend','searches','searchNames','queries','locale','compact','dark'];
const keys=[...legacy,'venues','revisions','compare'];
export function parseBackup(raw:unknown){
 if(!raw||typeof raw!=='object'||!('version' in raw)||(raw.version!=='hiken-1'&&raw.version!=='hiken-2'&&raw.version!=='hiken-3')||!('data' in raw)||!raw.data||typeof raw.data!=='object')throw Error();
 const data=raw.data as Record<string,unknown>;
 if(Object.keys(data).some(k=>k!=='budgets'&&!keys.includes(k))||!(raw.version==='hiken-1'?legacy:keys).every(k=>Object.hasOwn(data,k)))throw Error();
 if(raw.version==='hiken-3'||Object.hasOwn(data,'budgets'))validateBudgets(data.budgets);
 for(const k of keys){
   if(!Object.hasOwn(data,k))continue;
   const v=data[k];if(v===null)continue;
   if(k==='venues'||k==='compare'){
     if(!Array.isArray(v)||v.length>(k==='venues'?100:3)||v.some(s=>typeof s!=='string'||!s.trim()||s.length>2000)||new Set(v).size!==v.length)throw Error();
     continue;
   }
   if(k==='revisions'){
     if(!Array.isArray(v)||v.length>20||entries(v).length!==v.length)throw Error();
     continue;
   }
   if(k==='journal'||k==='visits'){
     const parsed=k==='journal'?entries(v):parseVisits(v);
     if(!Array.isArray(v)||parsed.length!==v.length)throw Error();
     if(k==='journal'&&new Set(entries(v).map(row=>row.uid)).size!==v.length)throw Error();
     if(k==='visits'&&v.some(row=>row.note!==undefined&&(typeof row.note!=='string'||row.note.length>160)||row.duration!==undefined&&(!Number.isInteger(row.duration)||row.duration<5||row.duration>720)))throw Error();
   }else if(k==='topic'){if(!Number.isInteger(v))throw Error();}
   else if(k==='locale'){if(!['en','ko','es','ja'].includes(String(v))||typeof v!=='string')throw Error();}
   else if(k==='searchNames'){if(!v||typeof v!=='object'||Array.isArray(v)||Object.values(v).some(s=>typeof s!=='string'))throw Error();}
   else if(['dark','weekend','compact'].includes(k)){if(typeof v!=='boolean')throw Error();}
   else if(!Array.isArray(v)||v.length>500||v.some(s=>typeof s!=='string'))throw Error();
 }
 return data;
}
export function validateBudgets(value:unknown){
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length>3660)throw Error();
 for(const [date,row] of Object.entries(value)){
   if(!date||dateKey(date)!==date||!Array.isArray(row)||![6,7,12].includes(row.length)||
      row.some((n,i)=>!(i>0&&n===null)&&(!Number.isSafeInteger(n)||n<(i?0:1)||n>(i===0||i===6||i===7?100:999999999))))throw Error();
 }
}
const budgetPrefix='hiken:budget:';
export function backup(){
 const values:Record<string,unknown>=Object.fromEntries(keys.map(k=>[k,read('hiken:'+k)]));
 let names:string[];
 try{names=Object.keys(localStorage).filter(k=>k.startsWith(budgetPrefix));}catch{return values;}
 if(names.length)values.budgets=Object.fromEntries(names.map(k=>[k.slice(budgetPrefix.length),read(k)]));
 return values;
}
export function drafts(){
 return Object.keys(localStorage).filter(k=>k.startsWith('hiken:draft:')).flatMap(k=>entries([read(k)]));
}
export function parseDrafts(raw:unknown){
 if(raw===undefined)return [];
 const result=entries(raw);
 if(!Array.isArray(raw)||raw.length!==result.length)throw Error();
 return result;
}
export function restore(data:Record<string,unknown>,incoming:Entry[]=[]){
 const before=backup();
 if('budgets' in data){validateBudgets(data.budgets);before.budgets??={};}
 function apply(values:Record<string,unknown>){
   if(values.budgets){
     for(const name of Object.keys(localStorage))if(name.startsWith(budgetPrefix))localStorage.removeItem(name);
     for(const [date,row] of Object.entries(values.budgets))localStorage.setItem(budgetPrefix+date,JSON.stringify(row));
   }
   for(const k of keys){
     if(!Object.hasOwn(values,k))continue;
     const name='hiken:'+k;
     if(values[k]===null)localStorage.removeItem(name);
     else localStorage.setItem(name,JSON.stringify(values[k]));
   }
 }
 const added:string[]=[];
 try{
   const known=new Set(drafts().map(r=>JSON.stringify(r)));
   for(const draft of incoming){
     if(known.has(JSON.stringify(draft)))continue;
     const name='hiken:draft:'+crypto.randomUUID();
     localStorage.setItem(name,JSON.stringify(draft));added.push(name);
   }
   apply(data);
 }catch{for(const name of added)localStorage.removeItem(name);apply(before);throw Error();}
}

export function comparisonUnion(before:Record<string,unknown>,incoming:Record<string,unknown>){
 return [...new Set([...(before.compare as string[]||[]),...(incoming.compare as string[]||[])])];
}
export function mergeRecords(before:Record<string,unknown>,incoming:Record<string,unknown>,chosen?:string[]){
 const combined=comparisonUnion(before,incoming);
 if(chosen?.some(id=>!combined.includes(id)))throw Error();
 const journal=entries(before.journal),visits=parseVisits(before.visits);
 const saved=[...new Set([...(before.saved as string[]||[]),...(incoming.saved as string[]||[])])];
 for(const row of entries(incoming.journal))if(!journal.some(a=>a.uid===row.uid))journal.push(row);
 for(const row of parseVisits(incoming.visits))if(!visits.some(a=>a.id===row.id&&a.date===row.date&&a.time===row.time))visits.push(row);
 const union=(key:string)=>[...new Set([...(before[key] as string[]||[]),...(incoming[key] as string[]||[])])];
 const revisions=entries(before.revisions);
 for(const row of entries(incoming.revisions))if(!revisions.some(a=>a.uid===row.uid))revisions.push(row);
 return parseBackup({version:'hiken-1',data:{...before,...(incoming.budgets?{budgets:{...incoming.budgets,...before.budgets as object}}:{}),journal,visits,saved,venues:union('venues'),compare:chosen||combined.slice(0,3),revisions}});
}

export const conflictText={ko:'다른 탭에서 변경됐습니다. 새로고침해 주세요.',en:'Changed in another tab. Reload first.',ja:'別タブで変更されました。再読み込みしてください。',es:'Cambios en otra pestaña. Vuelve a cargar.'};
