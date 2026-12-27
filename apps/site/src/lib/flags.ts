import * as FLAGS from 'country-flag-icons/string/3x2';
/** The flag of a language code's country: pt-BR -> Brazil. Nothing when it names none we know. */
export const flagOf = (code = '') => (FLAGS as Record<string, string>)[code.split('-')[1] ?? ''] ?? '';
