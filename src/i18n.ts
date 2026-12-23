import { ko } from './i18n/ko.ts';
import { en } from './i18n/en.ts';
import { ja } from './i18n/ja.ts';
import { es } from './i18n/es.ts';
export { ko };
export type Messages = { [K in keyof typeof ko]: string };
export type Locale = 'ko' | 'en' | 'ja' | 'es';
export const messages: Record<Locale, Messages> = { ko, en, ja, es };
export const locales: Locale[] = ['ko', 'en', 'ja', 'es'];
