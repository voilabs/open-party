/** A text written in several languages: <tr-TR>…</tr-TR><en-GB>…</en-GB>, or plain text for everyone. */
export function langParts(s: string): string[] { const m = [...s.matchAll(/<([a-z]{2,3}-[A-Z]{2})>([\s\S]*?)<\/\1>/g)]; return m.length ? m.map((x) => x[2]) : [s]; }
/** Every language's text passes the test, and nothing sits outside the tags. */
export function eachLang(s: string, ok: (part: string) => boolean) { const parts = langParts(s); const rest = s.replace(/<([a-z]{2,3}-[A-Z]{2})>[\s\S]*?<\/\1>/g, ''); return (parts.length === 1 || !rest.trim()) && parts.every(ok); }
/** The reader's text: theirs, else English (the default), else Türkçe, else the first; text without tags as it is. */
export function pickLang(s: string, locale: string) {
  const m = new Map([...s.matchAll(/<([a-z]{2,3}-[A-Z]{2})>([\s\S]*?)<\/\1>/g)].map((x) => [x[1], x[2]] as const)); if (!m.size) return s;
  return m.get(locale) || m.get('en-GB') || m.get('tr-TR') || [...m.values()][0] || '';
}

/** A message for the app with values in it: the key and the values, read by say() in the app as tt(key, ...values). */
export const msg = (key: string, ...args: unknown[]) => (args.length ? key + JSON.stringify(args.map(String)) : key);
