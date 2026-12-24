import {admission} from './pricing.ts';
import type {CultureEvent} from './events.ts';
import type {Locale} from './i18n.ts';

export function prices(rows:(CultureEvent|undefined)[]){
 let amount=0,unknown=0;
 for(const row of rows){
   const p=row&&admission(row);
   if(!p||p.extra||p.min!==p.max){unknown++;continue;}
   amount+=p.min;
 }
 return {amount,unknown};
}
export function costLabel(rows:(CultureEvent|undefined)[],lang:Locale){
 let amount=0,max=0,unknown=0,extra=0;
 for(const row of rows){
   const fee=row&&admission(row);
   if(!fee){unknown++;continue;}
   amount+=fee.min;max+=fee.max;if(fee.extra)extra++;
 }
 const label={ko:'확인된 입장료 · 미확인',en:'Known admission · Unconfirmed',ja:'入場料合計 · 未確認',es:'Entradas confirmadas · Sin confirmar'}[lang].split(' · ');
 return label[0]+' '+amount.toLocaleString(lang)+(max!==amount?'–'+max.toLocaleString(lang):'')+' KRW'+(extra?' · '+{ko:'추가 비용',ja:'追加費用',en:'Extras',es:'Extras'}[lang]+' '+extra:'')+(unknown?' · '+label[1]+' '+unknown:'');
}
export function saveImage(title:string,lines:string[]){
 const canvas=document.createElement('canvas');
 canvas.width=1080;canvas.height=180+lines.length*124;
 const ctx=canvas.getContext('2d');if(!ctx)return;
 ctx.fillStyle='#f8f7f2';ctx.fillRect(0,0,canvas.width,canvas.height);
 ctx.fillStyle='#12483f';ctx.font='bold 42px sans-serif';ctx.fillText('Hiken · '+title,56,88,968);
 ctx.font='32px sans-serif';
 lines.forEach((line,i)=>{
   let first='',second='';
   for(const char of line){
     if(!second&&ctx.measureText(first+char).width<960)first+=char;
     else if(ctx.measureText(second+char).width<920)second+=char;
     else{second+='…';break;}
   }
   ctx.fillText(first,56,180+i*124);ctx.fillText(second,56,226+i*124);
 });
 canvas.toBlob(blob=>{
  if(!blob)return;
  const a=document.createElement('a');a.download='hiken.png';a.href=URL.createObjectURL(blob);a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),10000);
 });
}
