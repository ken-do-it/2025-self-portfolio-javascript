export const stays=[30,45,60,90,120];
export function duration<T extends {query:string,stay?:number}>(filters:T):T & {stay?:number}{
 const match=/(?:^|\s)(1\s*(?:시간|時間|hours?|horas?|h)\s*(?:y\s*)?30\s*(?:분|分|min(?:utes|utos)?)?|[12]\s*(?:시간|時間|hours?|horas?|h)|(?:30|45|60|90|120)\s*(?:분|分|min(?:utes|utos)?))(?=\s|$)/i.exec(filters.query);
 if(!match||/\d\s*(?:시|時|:)\s*$/.test(filters.query.slice(0,match.index)))return filters;
 const value=match[1]!;
 const stay=/^1\D+30/.test(value)?90:parseInt(value);
 return {...filters,stay:stay<3?stay*60:stay,query:filters.query.replace(match[0],'').trim()};
}
