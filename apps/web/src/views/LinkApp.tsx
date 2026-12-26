"use client";
// The desktop app opens this page with its code: the signed-in person confirms that the code on their screen is this one.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import { say, tt } from '@/i18n';
import { useSession } from '@/lib/auth';
import { api } from '@/lib/utils';
import { Button } from '@/components/ui';
import { AutoHeight, EASE } from '@/components/Motion';

const CROWD = [2, 3, 1, 4, 5];
/** The critters bob while they wait and all jump once the app is linked. */
function Crowd({ happy }: { happy: boolean }) {
  return <div className="flex items-end justify-center" aria-hidden>{CROWD.map((n, i) =>
    <motion.img key={n} src={`/avatars/${n}.svg`} alt="" className={i === 2 ? 'z-10 -mx-2 size-24 rounded-full' : '-mx-1.5 size-16 rounded-full'}
      initial={{ y: 40, opacity: 0, scale: 0.6 }} animate={happy ? { y: [0, -34, 0, -14, 0], opacity: 1, scale: 1, rotate: [0, i % 2 ? 10 : -10, 0] } : { y: [0, -7, 0], opacity: 1, scale: 1 }}
      transition={happy ? { duration: 0.9, delay: i * 0.07, ease: 'easeOut' } : { y: { duration: 2.6, repeat: Infinity, ease: 'easeInOut', delay: i * 0.3 }, default: { type: 'spring', bounce: 0.45, duration: 0.7, delay: i * 0.06 } }} />)}</div>;
}

export default function LinkApp() {
  const code = useSearchParams().get('code') ?? ''; const { data, isPending } = useSession();
  const [info, setInfo] = useState<{ device: string; code: string } | null>(null); const [err, setErr] = useState(''); const [state, setState] = useState<'ask' | 'busy' | 'done' | 'no'>('ask');
  const signedIn = !!data;
  useEffect(() => { if (signedIn) api<{ device: string; code: string }>(`/me/desktop/link/${encodeURIComponent(code)}`).then(setInfo).catch((e) => setErr(say(e.message))); }, [code, signedIn]);
  const confirm = async () => { setState('busy'); try { await api(`/me/desktop/link/${encodeURIComponent(code)}`, { method: 'POST' }); setState('done'); } catch (e) { setErr(say((e as Error).message)); } };
  const step = err ? 'err' : state === 'done' ? 'done' : state === 'no' ? 'no' : isPending ? 'load' : !signedIn ? 'login' : info ? 'ask' : 'load';
  const title = 'text-balance text-[30px] font-semibold leading-[1.12] tracking-tight sm:text-[36px]', text = 'mx-auto mt-3 max-w-[38ch] text-[15px] leading-relaxed text-[var(--muted)]';
  return <main className="flex min-h-dvh flex-col items-center justify-center bg-[var(--bg)] px-5 py-12 text-center">
    <Crowd happy={step === 'done'} />
    <AutoHeight className="mt-9 w-full max-w-[460px]"><AnimatePresence mode="wait" initial={false}>
      <motion.div key={step} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.26, ease: EASE }} className="pb-2">
        {step === 'load' ? <div className="mx-auto h-9 w-56 animate-pulse rounded-full bg-[var(--fg)]/[.07]" aria-label={tt('common.loading')} />
          : step === 'login' ? <><h1 className={title}>{tt('link.log_in_to_link_the')}</h1><Link href={`/login?next=${encodeURIComponent(`/link?code=${code}`)}`}><Button className="mt-7 h-12 px-8">{tt('auth.log_in')}</Button></Link></>
          : step === 'err' ? <><h1 className={title}>{tt('link.this_code_doesnt_work')}</h1><p className={text}>{err}</p></>
          : step === 'done' ? <><h1 className={title}>{tt('link.your_app_is_linked')}</h1><p className={text}>{tt('link.you_can_close_this_page')}</p></>
          : step === 'no' ? <><h1 className={title}>{tt('link.not_linked')}</h1><p className={text}>{tt('link.nothing_was_changed')}</p></>
          : <><h1 className={title}>{tt('link.does_your_app_show_this')}</h1>
            <motion.div initial={{ scale: 0.86 }} animate={{ scale: 1 }} transition={{ type: 'spring', bounce: 0.5, duration: 0.7 }} className="my-6 text-[46px] font-bold tabular-nums tracking-[.04em] text-brand sm:text-[58px]">{info!.code}</motion.div>
            <p className={text}>{tt('link.it_will_be_signed_in', info!.device, data!.user.name)}</p>
            <p className={text}>{tt('link.if_someone_sent_you_this')}</p>
            <div className="mt-8 flex flex-wrap justify-center gap-2.5"><Button className="h-12 px-7" disabled={state === 'busy'} onClick={confirm}>{tt('link.yes_link_it')}</Button><Button variant="ghost" className="h-12 px-6" onClick={() => setState('no')}>{tt('link.no')}</Button></div></>}
      </motion.div></AnimatePresence></AutoHeight>
  </main>;
}
