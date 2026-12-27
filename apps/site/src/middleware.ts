// Every page is rendered in the reader's language, with the words the panel has right now.
import { defineMiddleware } from 'astro:middleware';
import { inLanguage } from './lib/i18n';
import { locales, pick } from './lib/locales';

export const onRequest = defineMiddleware(async ({ request, url }, next) => {
  const { languages, words } = await locales(), language = pick(languages, request, url.searchParams.get('lang'));
  return inLanguage({ language, languages, words }, async () => {
    const page = await next();
    if (!page.headers.get('content-type')?.startsWith('text/html')) return page;
    // Read to the end in here: the parts of a page are rendered while it is being read, and they ask for the language too.
    const html = await page.text(), headers = new Headers(page.headers);
    headers.set('content-type', 'text/html; charset=utf-8'); headers.set('content-language', language.short); headers.set('vary', 'Cookie, Accept-Language'); headers.set('cache-control', 'no-cache');
    return new Response(html, { status: page.status, headers });
  });
});
