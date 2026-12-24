import type { CultureEvent } from './events.ts';
import type { Locale } from './i18n.ts';

export const translationFields = ['title', 'place', 'description', 'fee', 'audience', 'time'] as const;
export type TranslationField = typeof translationFields[number];
export type Translation = Partial<Record<TranslationField, string>>;
export type TranslationMap = Map<string, Translation>;
export type TargetLanguage = Exclude<Locale, 'ko'>;
export function isTargetLanguage(value: unknown): value is TargetLanguage {
  return value === 'en' || value === 'ja' || value === 'es';
}
export function validFields(value: unknown): value is Translation {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  return Object.entries(value).every(([key, text]) => translationFields.includes(key as TranslationField) && typeof text === 'string' && text.length <= 16000);
}
export function readTranslations(value: unknown): TranslationMap {
  const result: TranslationMap = new Map();
  if (!Array.isArray(value) || value.length > 30000) return result;
  for (const row of value) {
    if (row && typeof row.id === 'string' && validFields(row.fields)) result.set(row.id, row.fields);
  }
  return result;
}
export function displayEvent(event: CultureEvent, fields?: Translation): CultureEvent {
  return { ...event, ...fields };
}
export function translationComplete(event: CultureEvent, fields: Translation = {}): boolean {
  return translationFields.every(key => !/[가-힣]/.test(event[key] || '') || !!fields[key]?.trim());
}
export const translationCopy = {
  ko: {"pending": "번역 대기 · 한국어 원문 표시", "coverage": "한국어 원문과 번역을 함께 검색합니다.", "notice": "공개 행사만 MyMemory로 번역하고 Supabase에 저장합니다. 오역에 유의하세요.", "privacy": "저장·언어·조회 기록은 브라우저에만 남습니다. 공개 행사와 번역은 Supabase에 저장하며 공개 문구만 MyMemory에 보냅니다.", "note": "서울시 제공 · 일정과 요금은 주최 측에 확인하세요."},
  en: {"pending": "Pending · Korean original", "coverage": "Search covers Korean and translations.", "notice": "Public event text goes to MyMemory and Supabase. Translations may contain errors.", "privacy": "Saved events, language and history stay in your browser. Supabase stores public events and translations. Only public text goes to MyMemory.", "note": "Seoul data · Confirm dates and prices with the organizer."},
  ja: {"pending": "翻訳待ち・韓国語で表示", "coverage": "原文と翻訳を検索します。", "notice": "公開情報をMyMemoryで翻訳しSupabaseに保存します。誤訳にご注意ください。", "privacy": "保存・言語・履歴はブラウザ内のみ。公開情報と訳文はSupabaseに保存し、公開文のみMyMemoryに送信します。", "note": "ソウル市提供・日程と料金は主催者にご確認ください。"},
  es: {"pending": "Pendiente · Original coreano", "coverage": "Busca en coreano y en las traducciones.", "notice": "MyMemory traduce textos públicos y Supabase los guarda. Puede haber errores.", "privacy": "Favoritos, idioma e historial quedan en tu navegador. Supabase guarda eventos públicos y traducciones. Solo se envía texto público a MyMemory.", "note": "Datos de Seúl · Confirma fechas y precios con el organizador."},
} as const;
