import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { LEGAL } from '@/components/Site';
import { lang } from '@/i18n';
import { Checkbox, Button, Logo } from '@/components/ui';
import { authClient, useSession } from '@/lib/auth';
import { acceptTerms } from '@/lib/legal';

// The privacy and terms pages themselves are on the marketing site (apps/site); the app only asks for the consent.
const a = 'font-medium underline decoration-brand decoration-2 underline-offset-4';

/** Asked once per version of the terms: at sign-up, or here for accounts that came another way (Google, GitHub, before the terms existed). */
export function AgreeBox({ on, set }: { on: boolean; set: (v: boolean) => void }) {
  return <div className="text-[15px] font-medium leading-snug"><label className="flex cursor-pointer items-start gap-3"><Checkbox required checked={on} onCheckedChange={set} />
    <span className="pt-0.5">{lang === 'tr' ? <><a href={LEGAL.terms} rel="noreferrer" target="_blank" className={a}>Kullanım koşullarını</a> kabul ediyorum.</> : <>I accept the <a href={LEGAL.terms} rel="noreferrer" target="_blank" className={a}>terms of use</a>.</>}</span></label>
    <p className="mt-2.5 pl-9 text-[14px] text-[var(--muted)]">{lang === 'tr' ? 'Verilerini nasıl kullandığımız ' : 'How we use your data is in the '}<a href={LEGAL.privacy} rel="noreferrer" target="_blank" className="underline underline-offset-2">{lang === 'tr' ? 'gizlilik metninde' : 'privacy policy'}</a>.</p></div>;
}
export function Agree() {
  const tr = lang === 'tr';
  const { data } = useSession(); const router = useRouter(); const [on, setOn] = useState(false); const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  return <div className="grid min-h-full place-items-center px-5 py-10"><form className="card w-full max-w-[480px] p-6 sm:p-8" onSubmit={async (e) => { e.preventDefault(); if (!on || busy) return; setBusy(true); setErr(''); try { await acceptTerms(data!.user.id); } catch (x) { setErr((x as Error).message); setBusy(false); } }}>
    <Logo /><h1 className="mt-7 text-[28px] leading-[1.1]">{tr ? 'Girmeden önce bir onay' : 'One thing before you go in'}</h1><p className="mb-6 mt-2.5 text-[16px] text-[var(--muted)]">{tr ? 'Kullanım koşullarını ve gizlilik metnini yeniledik. Devam etmek için bir kez onaylaman yeterli.' : 'We updated the terms of use and the privacy policy. Accept them once to carry on.'}</p>
    <AgreeBox on={on} set={setOn} />{err && <p role="alert" className="mt-4 font-semibold text-red-500">{err}</p>}
    <Button className="mt-6 h-11 w-full" disabled={!on || busy}>{busy ? (tr ? 'Bir saniye…' : 'One moment…') : tr ? 'Devam et' : 'Continue'}</Button>
    <p className="mt-5 text-[14px] leading-relaxed text-[var(--muted)]">{tr ? 'Kabul etmek istemiyorsan ' : "If you don't want to accept, you can "}<Link href="/settings/data" className="font-semibold text-[var(--fg)] underline underline-offset-2">{tr ? 'verilerini indirebilir veya hesabını silebilir' : 'download your data or delete your account'}</Link>{tr ? ', ya da ' : ', or '}<button type="button" className="font-semibold text-[var(--fg)] underline underline-offset-2" onClick={async () => { await authClient.signOut(); router.push('/login'); }}>{tr ? 'çıkış yapabilirsin' : 'sign out'}</button>.</p>
  </form></div>;
}
