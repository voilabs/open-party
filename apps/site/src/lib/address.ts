import type { Language } from './locales';
export const ORIGIN = () => (process.env.SITE_URL || 'http://openparty.localhost:8080').trim().replace(/\/$/, '');
/** A page has one address; search engines get one per language, and the panel's default language has the plain one. */
export const addressOf = (path: string, l: Language) => `${ORIGIN()}${path}${l.main ? '' : `?lang=${l.short}`}`;
