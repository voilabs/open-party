"use client";
// Under the email address on the profile, while it is not confirmed: sends the link, and notices by itself when it was pressed.
import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { toast } from 'sonner';
import { MailSend01Icon } from '@hugeicons/core-free-icons';
import { tt } from '@/i18n';
import { authClient } from '@/lib/auth';
import { verifySent } from '@/lib/legal';
import { Button, Icon } from '@/components/ui';
import { EASE, Swap } from '@/components/Motion';
import { api } from '@/lib/utils';

export function VerifyMail({ email, onDone }: { email: string; onDone: () => void }) {
  const [mail, setMail] = useState<boolean | null>(null); const [busy, setBusy] = useState(false); const [at, setAt] = useState(() => verifySent.at(email)); const [now, setNow] = useState(() => Date.now()); const [err, setErr] = useState('');
  const done = useRef(onDone); done.current = onDone;
  // The session a page keeps can be a moment old, so the account itself is asked.
  const look = async () => { const r = await authClient.getSession({ query: { disableCookieCache: true } }).catch(() => null); if (r?.data?.user.emailVerified) { toast.success(tt('settings.profile.email_verified')); done.current(); } };
  useEffect(() => { api<{ mail?: boolean }>('/me/terms').then((r) => setMail(!!r.mail)).catch(() => setMail(true));
    const q = new URLSearchParams(location.search); if (q.get('error')) { setErr(tt('auth.link_no_longer_works')); history.replaceState(null, '', location.pathname); } }, []);
  useEffect(() => { if (!at) return; const see = () => { if (document.visibilityState === 'visible') void look(); };
    const t = setInterval(see, 5000), c = setInterval(() => setNow(Date.now()), 1000); document.addEventListener('visibilitychange', see); return () => { clearInterval(t); clearInterval(c); document.removeEventListener('visibilitychange', see); }; }, [at]);
  const send = async () => { if (busy) return; setBusy(true); setErr('');
    const r = await authClient.sendVerificationEmail({ email, callbackURL: new URL('/settings/profile', location.origin).toString() }).catch(() => ({ error: { message: '' } })); setBusy(false);
    if (r.error) { if ((r.error as any).code === 'EMAIL_ALREADY_VERIFIED') return done.current(); return setErr((r.error as any).status === 429 ? tt('auth.too_many_attempts_wait_a') : tt('auth.couldnt_send_the_link')); }
    setAt(verifySent.now(email)); setNow(Date.now()); };
  if (mail === null) return null;
  const wait = Math.max(0, Math.ceil((at + 60_000 - now) / 1000));
  return <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }} transition={{ duration: 0.22, ease: EASE }}
    className="mt-4 flex w-full flex-col gap-3 rounded-2xl bg-[var(--fg)]/[.05] px-4 py-3 @lg:flex-row @lg:items-center @lg:justify-between">
    <div className="min-w-0 text-[13px] leading-snug text-[var(--muted)]" aria-live="polite">{!mail ? tt('settings.profile.no_mail_server') : at ? <>{tt('auth.we_sent_a_link_to', email, '')} {tt('settings.profile.press_the_link')}</> : tt('settings.profile.verify_to_keep_account')}
      {err && <p className="mt-1 text-red-400" role="alert">{err}</p>}</div>
    {mail && <Button size="sm" className="shrink-0 @max-lg:w-full" disabled={busy || wait > 0} onClick={send}><Icon icon={MailSend01Icon} size={16} /><Swap k={busy ? 'b' : wait > 0 ? 'w' : at ? 'a' : 's'}>{busy ? tt('auth.one_moment') : wait > 0 ? tt('auth.send_again_in', wait) : at ? tt('auth.send_the_link_again') : tt('auth.send_link')}</Swap></Button>}
  </motion.div>;
}
