import type { Locale } from './i18n.ts';
const names = `강남구 Gangnam 江南 カンナム
강동구 Gangdong 江東 カンドン
강북구 Gangbuk 江北 カンブク
강서구 Gangseo 江西 カンソ
관악구 Gwanak 冠岳 クァナク
광진구 Gwangjin 広津 クァンジン
구로구 Guro 九老 クロ
금천구 Geumcheon 衿川 クムチョン
노원구 Nowon 蘆原 ノウォン
도봉구 Dobong 道峰 トボン
동대문구 Dongdaemun 東大門 トンデムン
동작구 Dongjak 銅雀 トンジャク
마포구 Mapo 麻浦 マポ
서대문구 Seodaemun 西大門 ソデムン
서초구 Seocho 瑞草 ソチョ
성동구 Seongdong 城東 ソンドン
성북구 Seongbuk 城北 ソンブク
송파구 Songpa 松坡 ソンパ
양천구 Yangcheon 陽川 ヤンチョン
영등포구 Yeongdeungpo 永登浦 ヨンドゥンポ
용산구 Yongsan 龍山 ヨンサン
은평구 Eunpyeong 恩平 ウンピョン
종로구 Jongno 鍾路 チョンノ
중구 Jung 中 チュン
중랑구 Jungnang 中浪 チュンナン`;
export const districts = new Map(names.split('\n').map(line => {
  const [ko='', roman='', kanji='', kana=''] = line.split(' ');
  return [ko,{ko,en:roman+'-gu',ja:kanji+'区',es:roman,aliases:line+' '+roman+'-gu '+kanji+'区 '+kana+'区'}];
}));
export const districtName = (value:string, locale:Locale) => districts.get(value)?.[locale] || value;
