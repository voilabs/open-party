import { tt } from '@/i18n';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '@/components/ui';

export const TOUR_KEY = (uid: string) => `ow:room-tour:v1:${uid}`;
export function tourDone(uid?: string) { try { return !uid || localStorage.getItem(TOUR_KEY(uid)) === '1'; } catch { return true; } }

type Step = { sel: string; title: string; body: string };

/** First-run room tour: a small card next to each highlighted part of the room. Esc / skip ends it for good. */
export default function RoomTour({ uid, mod, touch, onClose }: { uid: string; mod: boolean; touch: boolean; onClose: () => void }) {
  const steps: Step[] = [
    { sel: '[data-tour=surface]', title: tt('common.the_shared_browser'), body: tt('room.this_is_a_shared_browser') },
    { sel: '[data-tour=bar]', title: tt('room.control_and_sound'), body: touch ? tt('room.one_person_drives_at_a') : tt('room.one_person_drives_at_a_2') },
    { sel: '[data-tour=panel]', title: tt('room.chat_queue_people'), body: tt('room.chat_add_links_to_the') },
    { sel: `[data-tour=invite], [aria-label="${tt('room.invite')}"]`, title: tt('room.bring_your_friends'), body: tt('room.create_an_invite_link_and') },
  ];
  // Only anchors that are on screen now; recomputed every render so a lost role or closed panel can't strand the index.
  const visible = (sel: string) => [...document.querySelectorAll(sel)].find((e) => (e as HTMLElement).offsetParent !== null) as HTMLElement | undefined;
  const avail = steps.filter((x) => visible(x.sel)); const n = avail.length; const nRef = useRef(n); nRef.current = n;
  const [i, setI] = useState(0); const [box, setBox] = useState<DOMRect | null>(null); const card = useRef<HTMLDivElement>(null);
  const prevFocus = useRef<Element | null>(document.activeElement);
  const finish = () => { try { localStorage.setItem(TOUR_KEY(uid), '1'); } catch {} onClose(); (prevFocus.current as HTMLElement | null)?.focus?.(); };
  const step = avail[Math.min(i, n - 1)];
  useLayoutEffect(() => {
    const el = step && visible(step.sel);
    if (!el) { finish(); return; }
    const upd = () => setBox(el.getBoundingClientRect()); upd();
    addEventListener('resize', upd); return () => removeEventListener('resize', upd);
  }, [i, step?.sel]);
  useEffect(() => { card.current?.focus(); }, [i]);
  useEffect(() => {
    // Capture phase: these keys must not reach the remote browser while the tour is open.
    const k = (e: KeyboardEvent) => { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); finish(); } else if (e.key === 'ArrowRight') setI((x) => Math.min(x + 1, nRef.current - 1)); else if (e.key === 'ArrowLeft') setI((x) => Math.max(x - 1, 0)); };
    addEventListener('keydown', k, true); return () => removeEventListener('keydown', k, true);
  }, []);
  if (!box) return null;
  const W = Math.min(320, innerWidth - 24), below = box.bottom + 180 < innerHeight;
  const top = below ? Math.min(box.bottom + 12, innerHeight - 200) : Math.max(12, box.top - 12 - 190);
  const left = Math.max(12, Math.min(box.left + box.width / 2 - W / 2, innerWidth - W - 12));
  return createPortal(<div className="fixed inset-0 z-[60]" aria-hidden={false}>
    <div className="absolute inset-0" onClick={finish} />
    <div className="pointer-events-none absolute rounded-[18px] transition-all duration-300 motion-reduce:transition-none" style={{ left: box.left - 6, top: box.top - 6, width: box.width + 12, height: box.height + 12, boxShadow: '0 0 0 2px #4F97C8, 0 0 0 9999px rgba(0,0,0,.55)' }} />
    <div ref={card} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="tour-t" aria-describedby="tour-b"
      className="absolute rounded-[20px] border border-[var(--line)] bg-[var(--panel)] p-5 shadow-2xl outline-none" style={{ left, top, width: W }}>
      <div className="text-xs text-[var(--muted)]">{Math.min(i, n - 1) + 1} / {n}</div>
      <h2 id="tour-t" className="mt-1 text-base font-semibold tracking-tight">{step.title}</h2>
      <p id="tour-b" className="mt-1.5 text-sm leading-relaxed text-[var(--muted)]">{step.body}</p>
      <div className="mt-4 flex items-center gap-2">
        <button className="mr-auto text-sm text-[var(--muted)] hover:text-[var(--fg)]" onClick={finish}>{tt('room.skip')}</button>
        {i > 0 && <Button size="sm" variant="ghost" onClick={() => setI(i - 1)}>{tt('common.back')}</Button>}
        <Button size="sm" onClick={() => (i < n - 1 ? setI(i + 1) : finish())}>{i < n - 1 ? tt('room.next_2') : tt('common.done')}</Button>
      </div>
    </div>
  </div>, document.body);
}
