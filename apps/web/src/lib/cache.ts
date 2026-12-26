/** Last answer of each page's main request, kept while the tab is open. A page shown again draws it straight away
 *  and refreshes it in the background, instead of a skeleton on every visit. */
const mem = new Map<string, unknown>();
export const cached = <T,>(key: string) => mem.get(key) as T | undefined;
export const remember = <T,>(key: string, value: T) => { mem.set(key, value); return value; };
