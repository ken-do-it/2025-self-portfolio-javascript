import type {CultureEvent} from './events.ts';

export function setting(e:CultureEvent){
 const text=[e.place,e.title,e.description].join(' ');
 if(/온라인 전용|비대면|온라인 강/.test(text))return '';
 if(/야외|실외|광장|야외무대|산책로|공원|옥상|마당/.test(text))return 'outside';
 if(/실내|옥내|미술관|박물관|도서관|전시실|전시장|공연장|극장|아트홀|갤러리|콘서트홀|대강당|과학관|음악당|문화회관|소극장|아트센터/.test(text))return 'inside';
 return '';
}
export function outing(e:CultureEvent){
 return !/어린이 전용|유아 전용|온라인|비대면|모집|교육생|강좌|수강생|초등학생 대상/.test(e.title+' '+e.audience)
   &&(e.category==='exhibition'||/콘서트|연주|공연|음악|연극|뮤지컬|재즈|축제|야경|빛축|영화|오페라/.test(e.title));
}
