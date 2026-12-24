export const stays=[30,45,60,90,120];
export function duration<T extends {query:string,stay?:number}>(filters:T):T & {stay?:number}{
 if(/(?:up to|hasta)\s+\d+\s*min|\d+\s*(?:분\s*(?:이내|이하)|分以内)/i.test(filters.query))return filters;
 const raw=filters.query.normalize('NFKC').replace(/(전시회?|공연|축제|展示|公演|展覧会|祭り)(?=\d)/g,'$1 ')
   .replace(/1\s*시간\s*반|1\s*時間半|(?:an?|one|1) hour and a half|(?:una|1) hora y media|1[.,]5\s*(?:hours?|horas?|h|시간|時間)/gi,'90 min');
 const match=/(?:^|\s)(1\s*(?:시간|時間|hours?|horas?|h)\s*(?:y\s*)?30\s*(?:분|分|min(?:utes|utos)?)?|[12]\s*(?:시간|時間|hours?|horas?|h)|(?:30|45|60|90|120)\s*(?:분|分|min(?:utes|utos)?))(?=\s|$)/i.exec(raw);
 if(!match||/\d\s*(?:시|時|:)\s*$/.test(raw.slice(0,match.index)))return filters;
 const value=match[1]!;
 const stay=/^1\D+30/.test(value)?90:parseInt(value);
 return {...filters,stay:stay<3?stay*60:stay,query:raw.replace(match[0],'').trim()};
}

export function withinDuration(time:string,max:number){
 const explicit=time.match(/(?:소요\s*시간|공연\s*시간|러닝\s*타임|상영\s*시간)\s*[:：]?\s*(\d{1,3})\s*분/);
 return !!explicit&&Number(explicit[1])>0&&Number(explicit[1])<=max;
}

export const limitMatch=(text:string)=>text.match(/(?:^|\s)(?:(?:up to|hasta)\s+(\d{1,3})\s*min(?:utes|utos)?|(\d{1,3})\s*(?:분\s*(?:이내|이하)|分以内))(?=\s|$)/i);
export function searchInput<T extends {query:string;stay?:number;autoStay?:boolean}>(base:T){
 const next=duration(base);
 return next===base?base:{...next,autoStay:true};
}
export function changeQuery(query:string,previous:{stay?:number;autoStay?:boolean}){
 return searchInput({query,stay:previous.autoStay?undefined:previous.stay,autoStay:false});
}
