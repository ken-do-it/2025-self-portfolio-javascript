import {el,label} from './dom.ts';
import {admission} from './pricing.ts';
import {read,write} from './preferences.ts';
import type {Locale} from './i18n.ts';
import type {CultureEvent} from './events.ts';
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
 const inputs=fields.slice(0,6).map((name,i)=>{
   const node=el('input');node.type='number';node.min=i?'0':'1';node.max=i?'999999999':'100';
   if(Array.isArray(stored)&&Number.isInteger(stored[i]))node.value=String(stored[i]);
   else if(!i)node.value='1';
   node.oninput=()=>refresh(true);box.append(label(name,node));return node;
 });
 function refresh(save=false){
   if(inputs.some(n=>!n.validity.valid)||!inputs[0]!.value){result.textContent='—';summary.textContent=title!;return;}
   const values=inputs.map(n=>n.value===''?null:Number(n.value));
   const [people,manual,food,transport,misc,actual]=values;
   const other=Number(food)+Number(transport)+Number(misc);
   const fees=rows.map(e=>e&&admission(e));
   const sum=(k:'min'|'max')=>other+(manual??Number(people)*fees.reduce((a,f)=>a+(f?.[k]||0),0));
   const range=(a:number,b:number)=>a.toLocaleString(lang)+(a===b?'':' – '+b.toLocaleString(lang))+' KRW';
   const flag=manual==null&&fees.some(f=>!f||f.extra)?' + ?':'';
   summary.textContent=title+' · '+range(sum('min'),sum('max'))+flag;
   result.textContent=actual==null?'':fields[6]+' · '+range(actual-sum('max'),actual-sum('min'))+(flag?' (?)':'');
   if(save&&!write(key,values))result.textContent='⚠';
 }
 box.append(result);refresh();return box;
}
