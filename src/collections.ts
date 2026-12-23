import {button,el} from './dom.ts';
import type {Locale} from './i18n.ts';
export function collectionsPanel(locale:Locale,choose:(theme:string,name:string)=>void,openPlan:()=>void){
  const collections=el('section','collections');
  const namesByLocale={
    ko:['오늘의 서울','무료 문화생활','이번 주말','7일 안에 종료','7일 안에 시작','전체 행사 보기'],
    en:['Today in Seoul','Free events','This weekend','Ending within 7 days','Starting within 7 days','Explore all'],
    ja:['今日のソウル','無料イベント','今週末','7日以内に終了','7日以内に開始','すべて見る'],
    es:['Hoy en Seúl','Eventos gratis','Este fin de semana','Terminan en 7 días','Empiezan en 7 días','Ver todos']
  } as const;
  const themes=['today','free','weekend','ending','starting',''] as const;
  themes.forEach((theme,i)=>{
    const b=button(namesByLocale[locale][i]!,()=>choose(theme,namesByLocale[locale][i]!));
    b.append(el('span','',' ↗'));collections.append(b);
  });
  collections.append(button({ko:'문화 코스 만들기',en:'Plan a route',ja:'コース作成',es:'Crear ruta'}[locale],openPlan,'plan-route'));
  return collections;
}
