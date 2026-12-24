import {seoulTerms} from './seoul-terms.ts';
import {normalizeTime} from './hours.ts';
import type { TargetLanguage } from './translations.ts';

const terms:Record<string,[string,string,string]>={
  '공연별 상이':['Varies by performance','公演ごとに異なります','Varía según la función'],
  '프로그램별 상이 (상세 내용 참조)':['Varies by program · see details','プログラムごとに異なります・詳細参照','Varía según el programa · consulta los detalles'],
  '상세정보 시간내용 참조':['See schedule in details','詳細の時間をご確認ください','Consulta el horario en los detalles'],
  '도서관 개관시간 내':['During library hours','図書館の開館時間内','Durante el horario de la biblioteca'],
  '상설운영':['Ongoing program','常設','Programa permanente'],
  '제한 없음':['No restrictions','制限なし','Sin restricciones'],
  '상시모집 ※ 단, 예산 소진시 마감':['Rolling applications until funds run out','予算終了まで随時募集','Inscripción abierta hasta agotar el presupuesto'],
  '국립중앙박물관':['National Museum of Korea','国立中央博物館','Museo Nacional de Corea'],
  '서울역사박물관':['Seoul Museum of History','ソウル歴史博物館','Museo de Historia de Seúl'],
  '서울공예박물관':['Seoul Museum of Craft Art','ソウル工芸博物館','Museo de Artesanía de Seúl'],
  '마포아트센터':['Mapo Art Center','麻浦アートセンター','Centro de Arte de Mapo'],
  '서울시립 사진미술관':['Photography Seoul Museum of Art','ソウル市立写真美術館','Museo de Fotografía de Seúl'],
  '서울로봇인공지능과학관':['Seoul Robot & AI Museum','ソウルロボット人工知能科学館','Museo de Robótica e IA de Seúl'],
  '서울시립 북서울미술관':['Buk-Seoul Museum of Art','ソウル市立北ソウル美術館','Museo de Arte del Norte de Seúl'],
  '초등학생 이상':['Elementary school age and up','小学生以上','Desde primaria'],
  '사전예약 필수':['Advance booking required','事前予約必須','Reserva previa obligatoria'],
  '마포아트센터 아트홀맥':['Mapo Art Center · Art Hall MAC','麻浦アートセンター・アートホールMAC','Centro de Arte de Mapo · Sala MAC'],
  '세종문화회관 세종대극장':['Sejong Center · Grand Theater','世宗文化会館・世宗大劇場','Centro Sejong · Gran Teatro'],
  '롯데콘서트홀':['Lotte Concert Hall','ロッテコンサートホール','Sala de Conciertos Lotte'],
  '국립고궁박물관':['National Palace Museum of Korea','国立古宮博物館','Museo Nacional del Palacio de Corea'],
  '국립고궁박물관 2층 기획전시실Ⅱ':['National Palace Museum of Korea · Special Exhibition Hall II, 2F','国立古宮博物館 2階 企画展示室Ⅱ','Museo Nacional del Palacio de Corea · Sala temporal II, planta 2'],
  '세종체임버홀':['Sejong Chamber Hall','世宗チェンバーホール','Sala de Cámara Sejong'],
  '서울로봇인공지능과학관 기획전시실 4F':['Seoul Robot & AI Museum · Special Exhibition Hall, 4F','ソウルロボット人工知能科学館 4階 企画展示室','Museo de Robótica e IA de Seúl · Sala temporal, planta 4'],
  '시민 누구나':['All residents','市民の皆様','Toda la ciudadanía'],
  '성인':['Adults','成人','Adultos'],
  '초등학생 이상 관람가':['Elementary school age and up','小学生以上','Desde primaria'],
  '입장료 별도':['Admission charged separately','入場料別途','Entrada aparte'],
  '상세정보 참조':['See details','詳細参照','Ver detalles'],
  '교육별 상이':['Varies by class','講座により異なります','Varía según el curso'],
  '현장 접수':['On-site registration','当日受付','Inscripción presencial'],
  '선착순':['First come, first served','先着順','Por orden de llegada'],
  '관람료 무료':['Free admission','入場無料','Entrada gratuita'],
  '매주 화요일 휴관':['Closed Tuesdays','毎週火曜休館','Cerrado los martes'],
  '국립한글박물관':['National Hangeul Museum','国立ハングル博物館','Museo Nacional del Hangeul'],
  '서울생활사박물관':['Seoul Museum of Everyday Life','ソウル生活史博物館','Museo de la Vida Cotidiana de Seúl'],
  '청와대 사랑채':['Cheongwadae Sarangchae','青瓦台サランチェ','Cheongwadae Sarangchae'],
  '구립은평뉴타운도서관':['Eunpyeong New Town Library','区立恩平ニュータウン図書館','Biblioteca de Eunpyeong New Town'],
  '소마미술관':['SOMA Museum of Art','ソマ美術館','Museo de Arte SOMA'],
  '전연령 관람가':['All ages','全年齢対象','Todas las edades'],
  '매주 월요일 휴관':['Closed Mondays','毎週月曜休館','Cerrado los lunes'],
  '서울도서관':['Seoul Metropolitan Library','ソウル図書館','Biblioteca Metropolitana de Seúl'],
  '서울문화재단':['Seoul Foundation for Arts and Culture','ソウル文化財団','Fundación de Artes y Cultura de Seúl'],
  '국립극장':['National Theater of Korea','韓国国立劇場','Teatro Nacional de Corea'],
  '전연령':['All ages','全年齢','Todas las edades'],
  '서울시청':['Seoul City Hall','ソウル市庁','Ayuntamiento de Seúl'],
  '서울식물원':['Seoul Botanic Park','ソウル植物園','Jardín Botánico de Seúl'],
  '서울시립과학관':['Seoul Science Center','ソウル市立科学館','Museo de Ciencias de Seúl'],
  '국립현대미술관 서울':['MMCA Seoul','国立現代美術館ソウル','MMCA Seúl'],
  '서울시립교향악단':['Seoul Philharmonic Orchestra','ソウル市立交響楽団','Orquesta Filarmónica de Seúl'],
  '온라인 사전예약':['Book online in advance','オンライン事前予約','Reserva previa en línea'],
  '무료 관람':['Free admission','入場無料','Entrada gratuita'],
  '무료':['Free','無料','Gratis'],
  '유료':['Paid','有料','De pago'],
  '전 연령':['All ages','全年齢','Todas las edades'],
  '누구나':['Everyone','どなたでも','Todo público'],
  '전체관람가':['All ages','全年齢','Todas las edades'],
  '서울시립미술관':['Seoul Museum of Art','ソウル市立美術館','Museo de Arte de Seúl'],
  '세종문화회관':['Sejong Center','世宗文化会館','Centro Sejong'],
  '서울광장':['Seoul Plaza','ソウル広場','Plaza de Seúl'],
  '예술의전당':['Seoul Arts Center','芸術の殿堂','Centro de Artes de Seúl'],
};
export function glossary(text:string,language:TargetLanguage):string|undefined{
  const normalized=text.trim().replace(/\s+/g,' ').replace(/사전\s*예약/g,'사전예약');
  const i={en:0,ja:1,es:2}[language];
  if(/^프로그램\s*별\s*상이$/.test(normalized))return ['Varies by program','プログラムにより異なります','Varía según el programa'][i];
  if(/^홈페이지 (?:참고|참조)$/.test(normalized))return ['See official website','公式サイト参照','Consulta el sitio oficial'][i];
  const session=normalizeTime(normalized).match(/^1회차\s*:?(\s*\d\d:\d\d)\s*\/\s*2회차\s*:?\s*(\d\d:\d\d)$/);
  if(session)return session[1]!.trim()+' / '+session[2];
  if(language==='ja'){
    if(normalized==='[미래한강본부] 2026 한강플플 크리스마스 캔디케인')return '[未来漢江本部] 2026 ハンガン・プルプル クリスマスキャンディケーン';
    if(normalized==='[삼각산금암미술관] 빚음, 이음: 손이 지나간 자리')return '[三角山金岩美術館] 形づくる、つなぐ ― 手が触れた跡';
  }
  if(Object.hasOwn(seoulTerms,normalized))return seoulTerms[normalized]![i];
  if(/^(?:(?:VIP|[RSABC])석?\s+\d{1,3}(?:,\d{3})*원(?:\s*[,/]\s*|\s+|$)){2,6}$/.test(normalized))
    return normalized.replace(/석/g,language==='ja'?'席':'').replace(/원/g,language==='ja'?'ウォン':' KRW');
  if(Object.hasOwn(terms,normalized))return terms[normalized]?.[i];
  const schedule=normalizeTime(normalized);
  const range=schedule.match(/^([01]\d:\d\d|2[0-3]:\d\d)\s*[~–-]\s*([01]\d:\d\d|2[0-3]:\d\d)$/);
  if(range&&/[가-힣]/.test(normalized))return range[1]+' – '+range[2];
  const last=schedule.match(/^입장\s*마감\s*:?\s*((?:[01]\d|2[0-3]):[0-5]\d)$/);
  if(last)return ['Last entry ','最終入場 ','Último acceso '][i]!+last[1];
  const seat=normalized.match(/^전석\s*(\d{1,3}(?:,\d{3})*|\d+)\s*원$/);
  if(seat)return ['All seats ','全席 ','Todas las localidades '][i]!+seat[1]+[' KRW','ウォン',' KRW'][i]!;
  const age=normalized.match(/^(?:만\s*)?(\d{1,2})세\s*이상$/);
  if(age)return ['Ages '+age[1]+'+',age[1]+'歳以上','A partir de '+age[1]+' años'][i];
  const per=normalized.match(/^인당\s*(\d{1,3}(?:,\d{3})*|\d+)\s*원$/);
  if(per)return per[1]+[' KRW per person','ウォン／人',' KRW por persona'][i]!;
  const hours=schedule.match(/^(\d\d:\d\d)\s*~\s*(\d\d:\d\d)\s*매주 월요일 휴관$/);
  if(hours)return hours[1]+' – '+hours[2]+' · '+glossary('매주 월요일 휴관',language);
  const length=schedule.match(/^(\d\d:\d\d)\s*\(소요시간:\s*(\d{1,3})분\)$/);
  if(length)return length[1]+' · '+length[2]+(language==='ja'?'分':' min');
  const adult=normalized.match(/^성인\s*(\d{1,3}(?:,\d{3})*|\d+)\s*원$/);
  if(adult)return ['Adults ','大人 ','Adultos '][i]!+adult[1]+[' KRW','ウォン',' KRW'][i]!;
  const room=normalized.match(/^(.+?)\s+(?:(본관|별관|신관)\s+)?(?:(지하)?([1-9]\d?)층\s+)?(전시실|기획전시실|대강당|소강당|교육실|로비|공연장)\s*(\d{0,3})$/);
  if(room&&Object.hasOwn(terms,room[1]!)){
    const wing=['본관','별관','신관'].indexOf(room[2]||'');
    const hall=['전시실','기획전시실','대강당','소강당','교육실','로비','공연장'].indexOf(room[5]!);
    return [terms[room[1]!]![i],['Main|Annex|New wing','本館|別館|新館','Principal|Anexo|Ala nueva'][i]!.split('|')[wing],
      room[4]?(room[3]?'B':'')+room[4]+'F':'',
      ['Gallery|Special exhibition hall|Auditorium|Small auditorium|Classroom|Lobby|Performance hall','展示室|企画展示室|大講堂|小講堂|講習室|ロビー|公演場','Sala|Sala temporal|Auditorio|Sala pequeña|Aula|Vestíbulo|Sala de espectáculos'][i]!.split('|')[hall]+(room[6]?' '+room[6]:'')].filter(Boolean).join(' · ');
  }
  const ticket=normalized.match(/^(성인|일반|어린이|아동|청소년)\s*:?\s*(\d{1,3}(?:,\d{3})*|\d+)\s*원$/);
  if(ticket){
    const kind=['성인','일반','어린이','아동','청소년'].indexOf(ticket[1]!);
    return ['Adults|General|Children|Children|Youth','大人|一般|子供|子供|青少年','Adultos|General|Niños|Niños|Jóvenes'][i]!.split('|')[kind]+' '+ticket[2]+[' KRW','ウォン',' KRW'][i]!;
  }
  const floor=normalized.match(/^(.+?)\s+([1-9]\d?)층$/);
  if(floor&&Object.hasOwn(terms,floor[1]!))return terms[floor[1]!]![i]+[' · Floor '+floor[2],'・'+floor[2]+'階',' · Planta '+floor[2]][i]!;
  const closed=normalized.match(/^매주\s*([일월화수목금토])요일\s*휴관$/);
  if(closed){
    const day='일월화수목금토'.indexOf(closed[1]!);
    return ['Closed on '+['Sundays','Mondays','Tuesdays','Wednesdays','Thursdays','Fridays','Saturdays'][day],
      '毎週'+'日月火水木金土'[day]+'曜休館','Cerrado los '+['domingos','lunes','martes','miércoles','jueves','viernes','sábados'][day]][i];
  }
  const price=normalized.match(/^(\d{1,3}(?:,\d{3})*|\d+)\s*원$/);
  if(price)return price[1]!+[' KRW','ウォン',' KRW'][i]!;
}
