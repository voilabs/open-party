import { siteUrl } from '@/lib/runtime';
import { tt, locale } from '@/i18n';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { toast } from 'sonner';
import { GoogleIcon, GithubIcon, ViewIcon, ViewOffIcon } from '@hugeicons/core-free-icons';
import { authClient, useSession } from '@/lib/auth';
import { Icon, Logo } from '@/components/ui';
import { LEGAL } from '@/components/Site';
import { useRoomLook } from '@/room/theme';
import { api, cn, seats } from '@/lib/utils';
import { acceptTerms, askDoor } from '@/lib/legal';
import { AgreeBox } from './Legal';
/** The API is on its own host: a relative path there would land on the API, so links back must be full app addresses. */
const app = (path: string) => new URL(path, window.location.origin).toString();
const spring = { type: 'spring', stiffness: 380, damping: 22 } as const;

/** Same-site path only: "//evil.com", "/\\evil.com" or "https://…" must never become a redirect target. */
export const safeNext = (raw: string | null) => (raw && raw.startsWith('/') && !raw.startsWith('//') && !raw.startsWith('/\\') && raw !== '/' ? raw : '/');
type Inv = { room: { name: string; owner?: string; hasPassword: boolean; members: number; maxMembers: number; live: boolean; defaultCanControl: boolean }; invite: { expiresAt: string | null; usesLeft: number | null } };
/** When the user came from an invite link, show what they were invited to through the whole sign-in/up flow. */
function useInviteFromNext(next: string) {
  const code = /^\/invite\/([A-Za-z0-9_-]{16,40})$/.exec(next)?.[1];
  const [st, setSt] = useState<{ inv?: Inv; err?: string; status?: number; loading: boolean }>({ loading: !!code });
  const load = () => { if (!code) return; setSt({ loading: true }); let live = true;
    api<Inv>(`/invites/${code}`).then((inv) => live && setSt({ inv, loading: false })).catch((e) => live && setSt({ err: e.message, status: e.status, loading: false })); return () => { live = false; }; };
  useEffect(load, [code]);
  return { code, ...st, retry: load };
}
function InviteCard({ next }: { next: string }) {
  const { code, inv, err, status, loading, retry } = useInviteFromNext(next); const router = useRouter();
  if (!code) return null;
  if (loading) return <div className="mb-6 h-[92px] animate-pulse rounded-[24px] bg-[var(--soft)]" aria-label={tt('auth.loading_invite')} />;
  if (err || !inv) return <div className="mb-6 rounded-[24px] border border-[var(--line)] p-4 text-sm">
    <p className="font-medium">{status === 404 || status === 410 || status === 403 ? tt('auth.this_invite_is_no_longer') : tt('auth.couldnt_load_the_invite')}</p><p className="mt-0.5 text-[var(--muted)]">{err}</p>
    <div className="mt-3 flex gap-3"><button className="text-brand hover:underline" onClick={retry}>{tt('common.try_again')}</button><button className="text-[var(--muted)] hover:text-[var(--fg)]" onClick={() => { const p = new URLSearchParams(location.search); p.delete('next'); router.replace(`${location.pathname}${p.size ? `?${p}` : ''}`); }}>{tt('auth.continue_without_the_invite')}</button></div></div>;
  const r = inv.room; const full = r.members >= r.maxMembers;
  return <div className="mb-6 rounded-[18px] bg-[var(--soft)] p-4">
    <div className="flex items-center gap-3"><div className="grid h-10 w-10 shrink-0 place-items-center rounded-[14px] bg-white/10 font-semibold">{r.name.slice(0, 1).toUpperCase()}</div>
      <div className="min-w-0"><p className="text-xs text-[var(--muted)]">{r.owner ? tt('auth.is_inviting_you', r.owner) : tt('auth.youve_been_invited_to_a')}</p><p className="truncate font-semibold">{r.name}</p></div></div>
    <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs text-[var(--muted)]">
      {r.live && <span className="text-brand">{tt('auth.open_right_now')}</span>}<span>{tt('common.people', seats(r.members, r.maxMembers))}</span>{r.hasPassword && <span>{tt('common.password_protected')}</span>}{r.defaultCanControl && <span>{tt('common.control_allowed')}</span>}
      {inv.invite.expiresAt && <span>{tt('common.until', new Date(inv.invite.expiresAt).toLocaleString(locale, { dateStyle: 'short', timeStyle: 'short' }))}</span>}
    </div>
    {full && <p className="mt-2 text-xs font-bold">{tt('auth.the_room_is_full_right')}</p>}
  </div>;
}

type Eyes = 'open' | 'shut' | 'peek';
const link = 'font-semibold underline decoration-[var(--color-brand)] decoration-2 underline-offset-4 hover:decoration-[var(--fg)]';
const primary = 'inline-flex h-12 w-full items-center justify-center rounded-[14px] bg-white text-[15px] font-semibold text-[#0f1113] transition-[background-color,scale] duration-150 hover:bg-white/90 active:scale-[.98] disabled:opacity-60';
const soft = 'inline-flex h-12 w-full items-center justify-center gap-2.5 rounded-[14px] bg-[var(--soft)] text-[15px] font-semibold text-[var(--fg)] transition-colors duration-150 hover:bg-white/10 disabled:opacity-60';
const field = 'h-12 w-full rounded-[14px] bg-[var(--soft)] px-4 text-[16px] text-[var(--fg)] !outline-none transition-shadow duration-150 placeholder:text-[var(--muted)] focus:shadow-[inset_0_0_0_2px_var(--color-brand)] disabled:opacity-60';
const Row = ({ label, children }: { label: string; children: React.ReactNode }) => <label className="block"><span className="mb-1.5 block pl-1 text-[13px] font-medium text-[var(--muted)]">{label}</span>{children}</label>;
const Input = (p: React.ComponentProps<'input'>) => <input {...p} className={cn(field, p.className)} />;
/** Fields that come and go when the mode changes. */
const Fold = ({ show, children }: { show: boolean; children: React.ReactNode }) => <AnimatePresence initial={false}>{show && <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }} className="-mx-1.5 overflow-hidden px-1.5"><div className="pb-4 pt-1">{children}</div></motion.div>}</AnimatePresence>;
const Oops = ({ text }: { text: string }) => <div role="alert">{text && <motion.p key={text} animate={{ x: [0, -8, 7, -5, 3, 0] }} transition={{ duration: 0.4 }} className="mb-4 rounded-[14px] bg-red-500/12 px-5 py-3 text-[15px] font-medium text-red-300 leading-snug">{text}</motion.p>}</div>;

/** One card in the middle of the app's own night colours, the logo above it and the legal links below. No site bar:
 *  the marketing site has its own domain, this is the app's front door. `word` and `eyes` belonged to the old sticker cover. */
function Frame({ title, sub, next = '/', children }: { title: string; sub?: string; word?: string; eyes?: Eyes; next?: string; children: React.ReactNode }) {
  useRoomLook();
  return <MotionConfig reducedMotion="user"><div className="app-bg flex min-h-dvh flex-col items-center px-4 pb-8 pt-[max(40px,env(safe-area-inset-top))] text-[var(--fg)]">
    <div className="my-auto w-full max-w-[440px]">
      <a href={siteUrl()} aria-label={tt('auth.open_party_home_page')} className="mx-auto mb-8 flex w-fit rounded-[10px]"><Logo className="h-7" /></a>
      <main className="rounded-[24px] bg-[var(--panel)] p-6 sm:p-9">
        <h1 className="text-balance text-[26px] font-bold leading-[1.1] tracking-[-.025em] sm:text-[30px]">{title}</h1>
        {sub && <p className="mt-2 text-[15px] leading-snug text-[var(--muted)]">{sub}</p>}
        <div className="mt-7"><InviteCard next={next} />{children}</div>
      </main>
      <p className="mt-6 flex justify-center gap-5 text-[13px] text-[var(--muted)]"><a href={LEGAL.privacy} className="hover:text-[var(--fg)]">{tt('common.privacy')}</a><a href={LEGAL.terms} className="hover:text-[var(--fg)]">{tt('common.terms_of_use')}</a></p>
    </div>
  </div></MotionConfig>;
}

// Better Auth answers in English; the common ones in our own words, the rest as they come.
const SAY: Record<string, string> = { INVALID_EMAIL_OR_PASSWORD: tt('auth.wrong_email_or_password'), INVALID_USERNAME_OR_PASSWORD: tt('auth.wrong_username_or_password'), USER_ALREADY_EXISTS: tt('auth.theres_already_an_account_with'), USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: tt('auth.theres_already_an_account_with'), USERNAME_IS_ALREADY_TAKEN: tt('auth.that_username_is_taken'), USERNAME_IS_ALREADY_TAKEN_PLEASE_TRY_ANOTHER: tt('auth.that_username_is_taken'), EMAIL_NOT_VERIFIED: tt('auth.verify_your_email_first_the'), PASSWORD_TOO_SHORT: tt('auth.the_password_needs_at_least') };
const fail = (e: { code?: string; message?: string; status?: number }) => new Error((e.code && SAY[e.code]) || (e.status === 429 ? tt('auth.too_many_attempts_wait_a') : e.message) || tt('auth.that_didnt_work_try_again'));

export function AuthPage({ mode }: { mode: 'login' | 'register' | 'forgot' }) {
  const router = useRouter(); const q = useSearchParams(); // Only same-site paths: "//evil.com" or "https://…" must not become an open redirect.
  const next = safeNext(q.get('next')); const invited = next.startsWith('/invite/'); const nq = next !== '/' ? `?next=${encodeURIComponent(next)}` : '';
  const [verify, setVerify] = useState(''); const [eyes, setEyes] = useState<Eyes>('open'); const [err, setErr] = useState(''); const [sent, setSent] = useState(false);
  const { data } = useSession();
  const [f, setF] = useState({ name: '', username: '', email: '', password: '' }); const [busy, setBusy] = useState(false);
  const [ok, setOk] = useState(false); const [cfg, setCfg] = useState<any>(null);
  // Second step of signing in, for accounts with two-step verification: a code from the app, by email, or a backup code.
  const [two, setTwo] = useState(false); const [how, setHow] = useState<'app' | 'email' | 'backup'>('app'); const [code, setCode] = useState(''); const [trust, setTrust] = useState(true); const [mailed, setMailed] = useState(false);
  useEffect(() => { api('/config').then(setCfg).catch(() => {}); }, []);
  useEffect(() => { if (data && mode !== 'forgot') router.replace(next); }, [data]);
  useEffect(() => { setErr(''); setSent(false); setEyes('open'); }, [mode]);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => { setErr(''); setF({ ...f, [k]: e.target.value }); };
  async function submit(e: React.FormEvent) {
    e.preventDefault(); if (busy) return; setBusy(true); setErr('');
    try {
      if (mode === 'login') {
        const r = f.email.includes('@') ? await authClient.signIn.email({ email: f.email, password: f.password }) : await authClient.signIn.username({ username: f.email, password: f.password });
        if (r.error) throw fail(r.error); if ((r.data as any)?.twoFactorRedirect) { setTwo(true); return; } router.replace(next);
      } else if (mode === 'register') {
        const r = await authClient.signUp.email({ name: f.name, email: f.email, password: f.password, username: f.username, callbackURL: app(next) } as any);
        if (r.error) throw fail(r.error);
        if (!r.data?.token) setVerify(f.email);
        else { await acceptTerms(r.data.user.id).catch(() => {}); router.replace(next); }  // if saving it fails, the app asks again at the door
      } else {
        const r = await authClient.requestPasswordReset({ email: f.email, redirectTo: app(`/reset-password?next=${encodeURIComponent(next)}`) });
        if (r.error) throw fail(r.error); setSent(true);
      }
    } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  }
  const social = (provider: 'google' | 'github') => authClient.signIn.social({ provider, callbackURL: app(next), errorCallbackURL: app('/login') });
  const verifyTwo = async (e: React.FormEvent) => { e.preventDefault(); if (busy || !code.trim()) return; setBusy(true); setErr('');
    const c = code.replace(/\s/g, ''); const r = how === 'app' ? await authClient.twoFactor.verifyTotp({ code: c, trustDevice: trust }) : how === 'email' ? await authClient.twoFactor.verifyOtp({ code: c, trustDevice: trust }) : await authClient.twoFactor.verifyBackupCode({ code: c, trustDevice: trust });
    setBusy(false); if (r.error) setErr(r.error.code === 'INVALID_CODE' || r.error.code === 'INVALID_TWO_FACTOR_AUTHENTICATION' ? tt('auth.the_code_is_wrong_or') : fail(r.error).message); else router.replace(next); };
  const mailCode = async () => { setBusy(true); const r = await authClient.twoFactor.sendOtp(); setBusy(false); if (r.error) toast.error(fail(r.error).message); else { setMailed(true); toast.success(tt('auth.the_code_was_sent_to')); } };
  if (two && mode === 'login') return <Frame next={next} word={tt('auth.code')} title={tt('common.two_step_verification')} sub={how === 'app' ? tt('auth.enter_the_6_digit_code') : how === 'email' ? tt('auth.enter_the_6_digit_code_2') : tt('auth.enter_one_of_the_backup')}>
    <div role="tablist" className="mb-5 grid grid-cols-3 gap-1.5 rounded-[16px] bg-white/[.06] p-1">{([['app', tt('auth.app')], ['email', tt('common.email')], ['backup', tt('auth.backup_code')]] as const).map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={how === k} onClick={() => { setHow(k); setCode(''); setErr(''); }} className={`relative h-10 rounded-[12px] text-[14px] font-semibold transition-colors ${how === k ? 'text-white' : 'text-white/60 hover:text-white'}`}>{how === k && <motion.span layoutId="two-how" transition={spring} className="absolute inset-0 rounded-[12px] bg-white/[.12]" />}<span className="relative">{l}</span></button>)}</div>
    <form onSubmit={verifyTwo} aria-busy={busy}>
      {how === 'email' && !mailed && <button type="button" className={`${soft} mb-4`} disabled={busy} onClick={mailCode}>{tt('auth.email_me_the_code')}</button>}
      <div className="pb-4"><Row label={how === 'backup' ? tt('auth.backup_code') : tt('auth.code_2')}><Input autoFocus required value={code} onChange={(e) => { setErr(''); setCode(e.target.value); }} inputMode={how === 'backup' ? 'text' : 'numeric'} autoComplete="one-time-code" maxLength={how === 'backup' ? 24 : 8} placeholder={how === 'backup' ? 'xxxxx-xxxxx' : '123456'} className="text-center font-mono text-[20px] tracking-[.3em]" /></Row></div>
      <label className="mb-4 flex cursor-pointer items-center gap-3 text-[14px] text-white/80"><input type="checkbox" checked={trust} onChange={(e) => setTrust(e.target.checked)} className="size-4 accent-[var(--color-brand)]" />{tt('auth.dont_ask_again_on_this')}</label>
      <Oops text={err} />
      <button className={primary} disabled={busy || !code.trim()}>{busy ? tt('auth.one_moment') : tt('auth.verify_and_sign_in')}</button>
    </form>
    <p className="mt-6 text-[14px]"><button type="button" className={link} onClick={() => { setTwo(false); setCode(''); setErr(''); }}>{tt('auth.back_to_log_in')}</button></p>
  </Frame>;
  if (verify && mode === 'register') return <Frame word={tt('auth.mail')} title={tt('auth.verify_your_email')} sub={tt('auth.we_sent_a_link_to', verify, invited ? tt('auth.click_it_and_well_take') : '')} next={next}>
    <button className={soft} disabled={busy} onClick={async () => { setBusy(true); const r = await authClient.sendVerificationEmail({ email: verify, callbackURL: app(next) }); setBusy(false); r.error ? toast.error(fail(r.error).message) : toast.success(tt('auth.sent_again')); }}>{tt('auth.send_the_link_again')}</button>
    <p className="mt-6 text-[14px]"><Link className={link} href={`/login${nq}`}>{tt('auth.back_to_log_in')}</Link></p>
  </Frame>;
  return <Frame next={next} eyes={eyes} word={mode === 'login' ? tt('auth.hello') : mode === 'register' ? tt('auth.join') : tt('auth.oops')} title={mode === 'login' ? tt('auth.welcome_back') : mode === 'register' ? tt('auth.create_your_account') : tt('auth.forgot_your_password')}
    sub={mode === 'forgot' ? tt('auth.enter_your_email_and_well') : invited ? (mode === 'login' ? tt('auth.log_in_and_well_take') : tt('auth.create_your_account_and_pick')) : mode === 'login' ? tt('auth.your_rooms_are_waiting') : tt('auth.then_open_a_room_send')}>
    {mode === 'register' && cfg?.registrationOpen === false && <p role="status" className="mb-4 rounded-[14px] bg-amber-400/12 px-5 py-3 text-[15px] font-medium leading-snug text-amber-200">{tt('auth.new_sign_ups_are_closed')}</p>}
    <form onSubmit={submit} aria-busy={busy}>
      <Fold show={mode === 'register'}><div className="grid gap-4 sm:grid-cols-2"><Row label={tt('common.name')}><Input required value={f.name} onChange={set('name')} autoComplete="name" /></Row>
        <Row label={tt('common.username_2')}><Input required minLength={3} maxLength={24} pattern="[A-Za-z0-9_.]+" title={tt('auth.letters_numbers_dots_and_underscores')} value={f.username} onChange={set('username')} autoComplete="username" autoCapitalize="none" /></Row></div></Fold>
      <div className="pb-4"><Row label={mode === 'login' ? tt('auth.email_or_username') : tt('common.email')}><Input required type={mode === 'login' ? 'text' : 'email'} value={f.email} onChange={set('email')} autoComplete={mode === 'login' ? 'username' : 'email'} autoCapitalize="none" /></Row></div>
      <Fold show={mode !== 'forgot'}><Row label={tt('common.password')}><PasswordInput required minLength={mode === 'register' ? 10 : 1} value={f.password} onChange={set('password')} onEyes={setEyes} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} /></Row></Fold>
      <Fold show={mode === 'register'}><AgreeBox on={ok} set={setOk} /></Fold>
      <Oops text={err} />
      {sent && <motion.p role="status" initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={spring} className="mb-4 rounded-[14px] bg-emerald-500/12 px-5 py-3 text-[15px] font-medium text-emerald-300 leading-snug">{tt('auth.if_theres_an_account_with')}</motion.p>}
      <button className={primary} disabled={busy}>{busy ? tt('auth.one_moment') : mode === 'login' ? tt('auth.log_in') : mode === 'register' ? tt('auth.sign_up') : tt('auth.send_link')}</button>
    </form>
    {mode !== 'forgot' && (cfg?.providers.google || cfg?.providers.github) && <div className="mt-3 grid gap-3">
      {cfg.providers.google && <button className={soft} onClick={() => social('google')}><Icon icon={GoogleIcon} />{tt('auth.continue_with_google')}</button>}
      {cfg.providers.github && <button className={soft} onClick={() => social('github')}><Icon icon={GithubIcon} />{tt('auth.continue_with_github')}</button>}
    </div>}
    <div className="mt-6 flex flex-wrap justify-between gap-x-6 gap-y-3 text-[14px] text-[var(--muted)]">
      <p>{mode === 'login' ? <>{tt('auth.no_account_yet')}{' '}<Link className={link} href={`/register${nq}`}>{tt('auth.sign_up')}</Link></> : <>{tt('auth.already_have_an_account')}{' '}<Link className={link} href={`/login${nq}`}>{tt('auth.log_in')}</Link></>}</p>
      {mode === 'login' && <Link href={`/forgot${nq}`} className={link}>{tt('auth.forgot_password')}</Link>}
    </div>
  </Frame>;
}

/** Signed in, but the address isn't confirmed and has to be. The first look sends the link; then it waits for the click, which
 *  may happen on another device, and lets the person in by itself. */
const SENT = (email: string) => `verify:sent:${email}`;
export function VerifyDoor({ email, next, staff }: { email: string; next: string; staff?: boolean }) {
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(() => (/[?&]error=/.test(location.search) ? tt('auth.link_no_longer_works') : '')); const [at, setAt] = useState(() => Number(sessionStorage.getItem(SENT(email))) || 0); const [now, setNow] = useState(Date.now()); const once = useRef(false);
  const send = async (again: boolean) => { if (busy) return; setBusy(true); if (again) setErr(''); const r = await authClient.sendVerificationEmail({ email, callbackURL: app(next) }).catch(() => ({ error: { message: tt('auth.couldnt_reach_the_server_try') } })); setBusy(false);
    if (r.error) { if ((r.error as any).code === 'EMAIL_ALREADY_VERIFIED') return void askDoor().catch(() => {}); return setErr((r.error as any).status === 429 ? tt('auth.too_many_attempts_wait_a') : tt('auth.couldnt_send_the_link')); }
    const t = Date.now(); sessionStorage.setItem(SENT(email), String(t)); setAt(t); setNow(t); if (again) toast.success(tt('auth.sent_again')); };
  useEffect(() => { if (once.current) return; once.current = true; if (Date.now() - at > 600_000) void send(false); }, []);
  useEffect(() => { const look = () => { if (document.visibilityState === 'visible') askDoor().catch(() => {}); }; const t = setInterval(look, 5000), c = setInterval(() => setNow(Date.now()), 1000); document.addEventListener('visibilitychange', look); return () => { clearInterval(t); clearInterval(c); document.removeEventListener('visibilitychange', look); }; }, []);
  const wait = Math.max(0, Math.ceil((at + 60_000 - now) / 1000));
  return <Frame title={tt('auth.verify_your_email')} sub={at ? tt('auth.we_sent_a_link_to', email, '') : tt('auth.confirm_this_address_to_go_on', email)}>
    <p className="mb-5 text-[14px] leading-snug text-[var(--muted)]">{tt('auth.press_the_link_and_you_are_in')}</p>
    <Oops text={err} />
    <button className={soft} disabled={busy || wait > 0} onClick={() => send(true)}>{busy ? tt('auth.one_moment') : wait > 0 ? tt('auth.send_again_in', wait) : tt('auth.send_the_link_again')}</button>
    <p className="mt-6 flex flex-wrap gap-x-6 gap-y-3 text-[14px]"><button type="button" className={link} onClick={async () => { await authClient.signOut(); location.href = '/login'; }}>{tt('common.sign_out')}</button><Link className={link} href="/settings">{tt('common.my_account')}</Link>{staff && <Link className={link} href="/admin/mail">{tt('common.admin_2')}</Link>}</p>
  </Frame>;
}

export function ResetPage() {
  const q = useSearchParams(); const router = useRouter(); const [pw, setPw] = useState(''); const [eyes, setEyes] = useState<Eyes>('open'); const [busy, setBusy] = useState(false); const lock = useRef(false); const [bad, setBad] = useState(false); const [err, setErr] = useState(''); const alive = useRef(true); useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const token = q.get('token') || ''; const n = safeNext(q.get('next')); const nq = n !== '/' ? `?next=${encodeURIComponent(n)}` : '';
  if (!token || bad) return <Frame word={tt('auth.oops')} title={tt('auth.this_link_doesnt_work')} sub={tt('auth.it_has_expired_or_was')} next={n}>
    <Link href={`/forgot${nq}`} className={primary}>{tt('auth.get_a_new_link')}</Link></Frame>;
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); if (lock.current) return; lock.current = true; setBusy(true); setErr('');  // one request, however fast the clicks / Enter
    let ok = false;
    try { const r = await authClient.resetPassword({ newPassword: pw, token }); if (r.error) { if (/token/i.test(r.error.code || '') || /token/i.test(r.error.message || '')) setBad(true); else setErr(fail(r.error).message); } else ok = true; }
    catch { setErr(tt('auth.couldnt_reach_the_server_try')); }
    finally { if (!ok) { lock.current = false; setBusy(false); } }  // on success the lock stays until we leave the page
    if (ok && alive.current) { toast.success(tt('auth.password_updated')); router.replace(`/login${nq}`); }
  };
  return <Frame word={tt('auth.done')} title={tt('auth.choose_a_new_password')} eyes={eyes} next={n}>
    <form aria-busy={busy} onSubmit={submit}>
      <div className="pb-5"><Row label={tt('common.new_password')}><PasswordInput required minLength={10} autoComplete="new-password" disabled={busy} value={pw} onEyes={setEyes} onChange={(e) => { setErr(''); setPw(e.target.value); }} /></Row></div>
      <Oops text={err} /><button className={primary} disabled={busy}>{busy ? tt('common.saving') : tt('common.save')}</button>
    </form>
  </Frame>;
}

function PasswordInput({ onEyes, ...p }: React.ComponentProps<'input'> & { onEyes: (e: Eyes) => void }) {
  const [show, setShow] = useState(false); const len = String(p.value ?? '').length; const min = p.minLength ?? 0;
  return <span className="block" onFocus={() => onEyes(show ? 'peek' : 'shut')} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) onEyes('open'); }}><span className="relative block"><Input {...p} type={show ? 'text' : 'password'} className="pr-14" />
    <button type="button" onClick={() => { setShow(!show); onEyes(show ? 'shut' : 'peek'); }} title={show ? tt('auth.hide') : tt('common.show')} aria-label={show ? tt('auth.hide_password') : tt('auth.show_password')}
      className="absolute inset-y-0 right-1 grid w-12 place-items-center rounded-full"><Icon icon={show ? ViewOffIcon : ViewIcon} size={20} /></button></span>
    {min > 1 && <span className="mt-3 flex items-center gap-3 pl-1 text-[14px] font-medium"><span className="h-2.5 w-28 shrink-0 overflow-hidden rounded-full bg-white/10"><motion.span className="block h-full origin-left" initial={false} animate={{ scaleX: Math.min(1, len / min) }} transition={{ duration: 0.2 }} style={{ background: len >= min ? '#3f9d6b' : '#4F97C8' }} /></span>{len >= min ? tt('auth.long_enough') : tt('auth.at_least_characters', min)}</span>}</span>;
}
