// Emoji drawn as Twemoji pictures, so they look the same on every system; the character stays in alt for copying.
import type { ReactNode } from 'react';

const CDN = 'https://cdn.jsdelivr.net/gh/jdecked/twemoji@v15.1.0/assets/svg/';
/** Twemoji file names drop the variation selector unless the emoji is a joined sequence. */
export const twemojiUrl = (e: string) => CDN + [...(e.includes('\u200d') ? e : e.replace(/\uFE0F/g, ''))].map((c) => c.codePointAt(0)!.toString(16)).join('-') + '.svg';

const PIC = /\p{Extended_Pictographic}|\p{Regional_Indicator}/u, KEYCAP = /^[#*0-9]\uFE0F?\u20E3$/;
const seg = typeof Intl !== 'undefined' && 'Segmenter' in Intl ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;
const graphemes = (t: string) => (seg ? [...seg.segment(t)].map((s) => s.segment) : [...t]);
export const isEmoji = (g: string) => PIC.test(g) || KEYCAP.test(g);

export function Emoji({ e, size = '1.3em', className }: { e: string; size?: number | string; className?: string }) {
  return <img src={twemojiUrl(e)} alt={e} draggable={false} loading="lazy" className={className ?? 'inline-block align-[-0.25em]'} style={{ width: size, height: size }}
    onError={(ev) => { const s = document.createElement('span'); s.textContent = e; ev.currentTarget.replaceWith(s); }} />;
}

/** Text with each emoji replaced by its picture. */
export function emojify(t: string, size?: number | string): ReactNode[] {
  const out: ReactNode[] = []; let buf = '';
  graphemes(t).forEach((g, i) => { if (isEmoji(g)) { if (buf) out.push(buf); buf = ''; out.push(<Emoji key={i} e={g} size={size} />); } else buf += g; });
  if (buf) out.push(buf); return out;
}

/** How many emoji a message is made of when it is nothing else (spaces aside), up to the jumbo limit; 0 otherwise. */
export function onlyEmoji(t: string, max = 27) {
  let n = 0; for (const g of graphemes(t.trim())) { if (/^\s+$/.test(g)) continue; if (!isEmoji(g)) return 0; if (++n > max) return 0; } return n;
}
