const names='일월화수목금토';
function weekdays(label:string){
 const result=new Set<number>();
 for(const part of label.replace(/요일/g,'').replace(/평일|주중/g,'월-금').replace(/주말/g,'토,일').split(/[,·.]/)){
   if(!part)continue;
   const a=names.indexOf(part[0]!),b=names.indexOf(part.at(-1)!);
   if(a<0||b<0)continue;
   for(let i=a;;i=(i+1)%7){result.add(i);if(i===b)break;}
 }
 return result;
}
export function weekly(text:string){
 if(/격주|첫째|변동|예외|동절기|하절기|조정|부터|연장|상이|미정/.test(text))return;
 const clean=text.replace(/\((토,일|월-금)\)/g,'$1').replace(/\d회차\s*(?=\d\d:)/g,'')
   .replace(/^10:00~18:00 \(평일, 주말 동일\) 매주 금요일 21:00까지$/,'토-목 10:00~18:00 / 금 10:00~21:00')
   .replace(/^화 - 일 10:00~18:00 ※월요일 휴관, 금요일 21:00 까지 야간개관$/,'화-목 10:00~18:00 / 금 10:00~21:00 / 토,일 10:00~18:00')
   .replace(/^\(([토일])\)\s*(\d\d:\d\d)\s*\/\s*\(([토일])\)\s*(\d\d:\d\d)$/,'$1$2/$3$4')
   .replace(/입장마감\s*[:：]\s*/g,'입장마감').replace(/평일\s*\(([화월][-~]금)\)/g,'$1').replace(/\s+/g,'').replace(/매주/g,'').replace(/주말,?공휴일휴[관무]/g,'')
   .replace(/(?:및|[.,·])공휴일/g,'').replace(/(?:※|\()?(?:[일월화수목금토](?:요일)?[,·]?)+(?:휴관|휴무|휴장)\)?/g,'')
   .replace(/\(상세[^)]*\)|[*※]상세.*$/g,'').replace(/요일/g,'');
 const slots=new Map<number,string>();
 const rest=clean.replace(/((?:평일|주중|주말|[월화수목금토일](?:[-~][월화수목금토일])?)(?:[·.,][월화수목금토일])*)[,|:]?(\d\d:\d\d(?:[~–-]\d\d:\d\d|(?:,\d\d:\d\d)*)(?:\(입장마감\d\d:\d\d\))?)/g,(_,days:string,time:string)=>{
   for(const day of weekdays(days)){
     if(slots.has(day))return 'duplicate';
     slots.set(day,time);
   }
   return '';
 });
 if(slots.size&&!rest.replace(/[,/|]/g,''))return slots;
}
