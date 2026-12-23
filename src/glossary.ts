import type { TargetLanguage } from './translations.ts';

const terms:Record<string,[string,string,string]>={
  '서울도서관':['Seoul Metropolitan Library','ソウル図書館','Biblioteca Metropolitana de Seúl'],
  '서울공예박물관':['Seoul Museum of Craft Art','ソウル工芸博物館','Museo de Artesanía de Seúl'],
  '서울문화재단':['Seoul Foundation for Arts and Culture','ソウル文化財団','Fundación de Artes y Cultura de Seúl'],
  '국립극장':['National Theater of Korea','韓国国立劇場','Teatro Nacional de Corea'],
  '전연령':['All ages','全年齢','Todas las edades'],
  '무료':['Free','無料','Gratis'],
  '유료':['Paid','有料','De pago'],
  '전 연령':['All ages','全年齢','Todas las edades'],
  '누구나':['Everyone','どなたでも','Todo público'],
  '전체관람가':['All ages','全年齢','Todas las edades'],
  '서울시립미술관':['Seoul Museum of Art','ソウル市立美術館','Museo de Arte de Seúl'],
  '서울역사박물관':['Seoul Museum of History','ソウル歴史博物館','Museo de Historia de Seúl'],
  '세종문화회관':['Sejong Center','世宗文化会館','Centro Sejong'],
  '서울광장':['Seoul Plaza','ソウル広場','Plaza de Seúl'],
  '예술의전당':['Seoul Arts Center','芸術の殿堂','Centro de Artes de Seúl'],
  '국립중앙박물관':['National Museum of Korea','国立中央博物館','Museo Nacional de Corea']
};
export function glossary(text:string,language:TargetLanguage){
  if(Object.hasOwn(terms,text.trim())) return terms[text.trim()]?.[{en:0,ja:1,es:2}[language]];
}
