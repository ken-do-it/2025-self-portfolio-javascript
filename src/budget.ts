import {el,label} from './dom.ts';
import {admission} from './pricing.ts';
import {read,write} from './preferences.ts';
import type {Locale} from './i18n.ts';
import type {CultureEvent} from './events.ts';
export function expense(row:(number|null)[]){
 return row.slice(8).some(n=>n!=null)?row.slice(8).reduce<number>((n,v)=>n+Number(v),0):row[5];
}
export function budget(date:string,rows:(CultureEvent|undefined)[],lang:Locale){
 const [title,...fields]={
 ko:'일별 예산|인원|입장료 합계 직접 입력|식비|교통비|기타|실제 지출|차액',
 ja:'日別予算|人数|入場料合計を指定|食費|交通費|その他|実費|差額',
 en:'Daily budget|People|Override total tickets|Meals|Transit|Other|Actual spend|Difference',
 es:'Presupuesto diario|Personas|Total manual de entradas|Comidas|Transporte|Otros|Gasto real|Diferencia'
 }[lang].split('|');
 const box=el('details','daily'),summary=el('summary'),result=el('output');
 box.append(summary);
 const key='hiken:budget:'+date,stored=read(key);
 let snapshot=JSON.stringify(stored);
 const names=fields.slice(0,6);
 names[0]={ko:'성인',ja:'大人',en:'Adults',es:'Adultos'}[lang];
 names.push({ko:'어린이',ja:'子供',en:'Children',es:'Niños'}[lang]);
 names.push({ko:'청소년',ja:'青少年',en:'Youth',es:'Jóvenes'}[lang],...['🎟',...fields.slice(2,5)].map(v=>fields[5]+' · '+v));
 const inputs=names.map((name,i)=>{
   const node=el('input');node.type='number';node.min=i?'0':'1';node.max=i!==0&&i!==6&&i!==7?'999999999':'100';
   if(Array.isArray(stored)&&Number.isInteger(stored[i]))node.value=String(stored[i]);
   else if(!i)node.value='1';
   node.oninput=()=>refresh(true);const field=label(name,node);field.firstElementChild!.className='';box.append(field);return node;
 });
 let manualTotal=inputs[5]!.value;
 function refresh(save=false){
   if(inputs.some(n=>!n.validity.valid)||!inputs[0]!.value){result.textContent='—';summary.textContent=title!;return;}
   if(!inputs[5]!.disabled)manualTotal=inputs[5]!.value;
   inputs[5]!.value=manualTotal;
   const values=inputs.map(n=>n.value===''?null:Number(n.value));

   const actual=expense(values);
   inputs[5]!.disabled=values.slice(8).some(n=>n!==null);
   if(inputs[5]!.disabled)inputs[5]!.value=String(actual);else inputs[5]!.value=String(values[5]??'');

   const {sum,flag}=estimate(rows,values);
   const range=(a:number,b:number)=>a.toLocaleString(lang)+(a===b?'':' – '+b.toLocaleString(lang))+' KRW';

   summary.textContent=title+' · '+range(sum('min'),sum('max'))+flag;
   result.textContent=actual==null?'':fields[6]+' · '+range(actual-sum('max'),actual-sum('min'))+(flag?' (?)':'');
   if(save){
     if(snapshot!==JSON.stringify(read(key))||!write(key,values)){result.textContent='⚠ '+{ko:'저장 실패 · 새로고침',ja:'保存失敗・再読み込み',en:'Not saved · reload',es:'No guardado · recarga'}[lang];return;}
     snapshot=JSON.stringify(values);
   }
 }
 for(const i of [0,7,6,1,2,3,4,8,9,10,11,5])box.append(inputs[i]!.parentElement!);
 box.append(result);refresh();return box;
}

export function estimate(rows:(CultureEvent|undefined)[],values:(number|null)[]){
   const [people,manual,food,transport,misc,,kids,youth]=values;
   const other=Number(food)+Number(transport)+Number(misc);
   const fees=rows.map(e=>e&&admission(e));
   const group=(i:number,adult:boolean|null,k:'min'|'max')=>{
     const raw=rows[i]?.fee?.replaceAll(',','');
     const amount=raw?.match(adult===null?/(?:청소년|학생)\s*[:：]?\s*(\d+)\s*원/:adult?/(?:성인|일반)\s*[:：]?\s*(\d+)\s*원/ : /(?:어린이|아동)\s*[:：]?\s*(\d+)\s*원/);
     return fees[i]&&amount?Number(amount[1]):fees[i]?.[k]||0;
   };
   const sum=(k:'min'|'max')=>other+(manual??fees.reduce((a,_,i)=>a+Number(people)*group(i,true,k)+Number(kids)*group(i,false,k)+Number(youth)*group(i,null,k),0));
 return {sum,flag:manual==null&&fees.some(f=>!f||f.extra)?' + ?':''};
}
