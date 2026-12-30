"use client";
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { AnimatePresence, motion } from 'motion/react';
import { Copy01Icon, Download04Icon, LaptopIcon, SecurityCheckIcon, SmartPhone01Icon } from '@hugeicons/core-free-icons';
import QRCode from 'react-qr-code';
import { ask } from '@/components/ask';
import { locale, tt } from '@/i18n';
import { authClient, useSession } from '@/lib/auth';
import { Button, Dialog, Icon, Input } from '@/components/ui';
import { api } from '@/lib/utils';
import { EASE } from '@/components/Motion';
import { Badge, Group, PageHead, Row, Skel } from './kit';

/** "Firefox · Windows" from a user agent. */
function device(ua?: string) {
  if (!ua) return { name: tt('common.unknown_device'), phone: false };
  const b = /CriOS/.test(ua) ? 'Chrome' : /FxiOS/.test(ua) ? 'Firefox' : /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : /curl/i.test(ua) ? 'curl' : tt('settings.security.browser');
  const o = /Windows/.test(ua) ? 'Windows' : /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS' : /Mac OS/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : '';
  return { name: o ? `${b} · ${o}` : b, phone: /Android|iPhone|iPad/.test(ua) };
}
const ago = (d: string) => { const m = Math.round((Date.now() - +new Date(d)) / 60000); return m < 1 ? tt('settings.security.just_now') : m < 60 ? tt('settings.security.min_ago', m) : m < 1440 ? tt('settings.security.h_ago', Math.round(m / 60)) : new Date(d).toLocaleDateString(locale); };

export default function Security() {
  const { data } = useSession(); const [pw, setPw] = useState({ cur: '', next: '' }); const [busy, setBusy] = useState(false);
  const [sessions, setSessions] = useState<any[] | null>(null);
  const load = () => authClient.listSessions().then((r) => setSessions(r.data || []));
  useEffect(() => { load(); }, []);
  const mine = data?.session.token;
  const list = [...(sessions ?? [])].sort((a, b) => +(b.token === mine) - +(a.token === mine));
  const change = async () => { setBusy(true);
    const res = await authClient.changePassword({ currentPassword: pw.cur, newPassword: pw.next, revokeOtherSessions: true }).finally(() => setBusy(false));
    if (res.error) toast.error(res.error.message); else { toast.success(tt('settings.security.password_changed_sessions_on_other')); setPw({ cur: '', next: '' }); load(); } };
  return <>
    <PageHead title={tt('common.security_and_devices')} desc={tt('settings.security.your_password_and_the_devices')} />
    <Group title={tt('common.password')} desc={tt('settings.security.changing_your_password_signs_you')}>
      <form className="grid gap-3 @lg:grid-cols-[1fr_1fr_auto] @lg:items-end" onSubmit={(e) => { e.preventDefault(); if (pw.cur && pw.next.length >= 10) change(); }}>
        <label className="space-y-1.5 text-[13px]"><span className="text-[var(--muted)]">{tt('settings.security.current_password')}</span><Input type="password" autoComplete="current-password" value={pw.cur} onChange={(e) => setPw({ ...pw, cur: e.target.value })} className="h-10" /></label>
        <label className="space-y-1.5 text-[13px]"><span className="text-[var(--muted)]">{tt('common.new_password')}</span><Input type="password" autoComplete="new-password" minLength={10} value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} className="h-10" /></label>
        <Button className="h-10" disabled={!pw.cur || pw.next.length < 10 || busy}>{busy ? tt('settings.security.changing') : tt('settings.security.change_password')}</Button>
      </form>
      <p className="mt-2 text-[12px] text-[var(--muted)]">{tt('settings.security.at_least_10_characters')}</p>
    </Group>
    <TwoFactor />
    <Apps />
    <Group title={tt('settings.security.devices')} desc={tt('settings.security.if_you_see_a_device')}
      action={sessions && sessions.length > 1 ? <Button size="sm" variant="outline" onClick={async () => { const res = await authClient.revokeOtherSessions(); if (res.error) toast.error(res.error.message); else toast.success(tt('settings.security.signed_out_on_your_other')); load(); }}>{tt('settings.security.sign_out_of_the_others')}</Button> : undefined}>
      {!sessions ? <Skel rows={2} h={56} /> : <div><AnimatePresence initial={false}>{list.map((s) => { const d = device(s.userAgent), here = s.token === mine;
        return <motion.div key={s.id} layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 24, transition: { duration: 0.2 } }} transition={{ duration: 0.28, ease: EASE }}>
          <Row label={<span className="flex items-center gap-2">{d.name}{here && <Badge tone="brand">{tt('settings.security.this_device')}</Badge>}</span>} hint={<span title={new Date(s.updatedAt).toLocaleString(locale)}>{tt('common.last_active', ago(s.updatedAt))}</span>}>
            <span className="order-first mr-auto grid size-10 place-items-center rounded-xl bg-[var(--fg)]/[.06] text-[var(--muted)] sm:hidden"><Icon icon={d.phone ? SmartPhone01Icon : LaptopIcon} size={18} /></span>
            {!here && <Button size="sm" variant="ghost" onClick={async () => { await authClient.revokeSession({ token: s.token }); load(); }}>{tt('common.sign_out')}</Button>}
          </Row></motion.div>; })}</AnimatePresence></div>}
    </Group>
  </>;
}

/** Computers whose desktop app is linked. Nothing is shown until there is one. */
function Apps() {
  const [list, setList] = useState<{ id: string; name: string; lastSeenAt: string }[]>([]);
  useEffect(() => { api<typeof list>('/me/desktop').then(setList).catch(() => {}); }, []);
  if (!list.length) return null;
  const off = async (id: string) => { try { await api(`/me/desktop/${id}`, { method: 'DELETE' }); setList((l) => l.filter((x) => x.id !== id)); } catch (e) { toast.error((e as Error).message); } };
  return <Group title={tt('settings.security.desktop_app')} desc={tt('settings.security.computers_that_can_list_your')}>
    <AnimatePresence initial={false}>{list.map((d) => <motion.div key={d.id} layout exit={{ opacity: 0, x: 24, transition: { duration: 0.2 } }} transition={{ duration: 0.28, ease: EASE }}>
      <Row label={d.name} hint={tt('common.last_active', ago(d.lastSeenAt))}><Button size="sm" variant="ghost" onClick={() => void off(d.id)}>{tt('common.sign_out')}</Button></Row></motion.div>)}</AnimatePresence>
  </Group>;
}

/** Two-step sign-in: turn on with the password, scan the code into an authenticator app, confirm with a code, keep the backup codes. */
function TwoFactor() {
  const { data, refetch } = useSession() as any; const on = !!data?.user?.twoFactorEnabled;
  const [step, setStep] = useState<null | { uri: string; codes: string[]; stage: 'scan' | 'codes' }>(null); const [code, setCode] = useState(''); const [busy, setBusy] = useState(false); const [codes, setCodes] = useState<string[] | null>(null);
  const pass = (title: string, confirm: string, danger?: boolean) => ask({ title, description: tt('settings.security.type_your_password_to_continue'), confirm, danger, input: { label: tt('common.password'), type: 'password' } });
  const start = async () => { const p = await pass(tt('settings.security.turn_on_two_step_verification'), tt('common.continue')); if (!p) return; setBusy(true);
    const r = await authClient.twoFactor.enable({ password: p, issuer: 'open party' }); setBusy(false);
    if (r.error) return toast.error(r.error.code === 'INVALID_PASSWORD' ? tt('common.wrong_password') : r.error.message || tt('settings.security.couldnt_turn_it_on'));
    if (r.data.method !== 'totp') return toast.error(tt('settings.security.couldnt_turn_it_on')); setCode(''); setStep({ uri: r.data.totpURI, codes: r.data.backupCodes, stage: 'scan' }); };
  const confirm = async (e: React.FormEvent) => { e.preventDefault(); if (!step || busy) return; setBusy(true); const r = await authClient.twoFactor.verifyTotp({ code: code.replace(/\s/g, '') }); setBusy(false);
    if (r.error) return toast.error(tt('settings.security.wrong_code_enter_the_current')); setStep({ ...step, stage: 'codes' }); refetch?.(); };
  const off = async () => { const p = await pass(tt('settings.security.turn_off_two_step_verification'), tt('common.close'), true); if (!p) return; const r = await authClient.twoFactor.disable({ password: p });
    if (r.error) toast.error(r.error.code === 'INVALID_PASSWORD' ? tt('common.wrong_password') : r.error.message || tt('settings.security.couldnt_turn_it_off')); else { toast.success(tt('settings.security.two_step_verification_turned_off')); refetch?.(); } };
  const renew = async () => { const p = await pass(tt('settings.security.create_new_backup_codes'), tt('common.create')); if (!p) return; const r = await authClient.twoFactor.generateBackupCodes({ password: p });
    if (r.error) toast.error(r.error.code === 'INVALID_PASSWORD' ? tt('common.wrong_password') : r.error.message || tt('settings.security.couldnt_create_them')); else setCodes(r.data.backupCodes); };
  const secret = step ? new URL(step.uri).searchParams.get('secret') ?? '' : '';
  const CodeList = ({ list }: { list: string[] }) => <div><div className="grid grid-cols-2 gap-2 rounded-2xl bg-[var(--fg)]/[.05] p-4 font-mono text-[14px]">{list.map((c) => <span key={c} className="text-center tracking-wider">{c}</span>)}</div>
    <div className="mt-3 flex gap-2"><Button size="sm" variant="outline" onClick={() => { void navigator.clipboard.writeText(list.join('\n')); toast.success(tt('common.copied')); }}><Icon icon={Copy01Icon} size={14} />{tt('common.copy')}</Button>
      <Button size="sm" variant="outline" onClick={() => { const url = URL.createObjectURL(new Blob([list.join('\n')], { type: 'text/plain' })); Object.assign(document.createElement('a'), { href: url, download: 'open-party-yedek-kodlar.txt' }).click(); setTimeout(() => URL.revokeObjectURL(url), 5000); }}><Icon icon={Download04Icon} size={14} />{tt('common.download')}</Button></div></div>;
  return <Group title={tt('common.two_step_verification')} desc={tt('settings.security.when_you_sign_in_youre')}>
    <Row label={<span className="flex items-center gap-2"><Icon icon={SecurityCheckIcon} size={16} className={on ? 'text-emerald-400' : 'text-[var(--muted)]'} />{on ? tt('common.light') : tt('common.off')}</span>} hint={on ? tt('settings.security.a_code_is_asked_for') : tt('settings.security.your_account_is_protected_only')}>
      {on ? <div className="flex flex-wrap gap-2"><Button size="sm" variant="outline" onClick={renew}>{tt('settings.security.new_backup_codes')}</Button><Button size="sm" variant="ghost" onClick={off}>{tt('common.close')}</Button></div>
        : <Button size="sm" disabled={busy} onClick={start}>{tt('common.open')}</Button>}</Row>
    <Dialog open={!!step} onOpenChange={(v) => { if (!v) setStep(null); }} title={step?.stage === 'codes' ? tt('settings.security.keep_your_backup_codes') : tt('settings.security.connect_your_authenticator_app')}
      description={step?.stage === 'codes' ? tt('settings.security.if_you_cant_reach_your') : tt('settings.security.press_add_account_in_the')}>
      <AnimatePresence mode="wait" initial={false}>{step?.stage === 'scan' ? <motion.form key="scan" initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} onSubmit={confirm} className="space-y-4">
        <div className="mx-auto w-fit rounded-2xl bg-white p-4"><QRCode value={step.uri} size={176} /></div>
        <p className="text-center text-[12px] text-[var(--muted)]">{tt('settings.security.cant_scan_it_enter_this')}<br /><code className="mt-1 inline-block select-all break-all font-mono text-[13px] text-[var(--fg)]">{secret}</code></p>
        <Input autoFocus value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" autoComplete="one-time-code" maxLength={8} placeholder="123456" className="h-12 text-center font-mono text-[20px] tracking-[.3em]" />
        <Button className="w-full" disabled={busy || code.replace(/\s/g, '').length < 6}>{busy ? tt('settings.security.verifying') : tt('settings.security.verify_and_turn_on')}</Button></motion.form>
      : step ? <motion.div key="codes" initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} className="space-y-4"><CodeList list={step.codes} /><Button className="w-full" onClick={() => { setStep(null); toast.success(tt('settings.security.two_step_verification_is_on')); }}>{tt('settings.security.saved_them_done')}</Button></motion.div> : null}</AnimatePresence>
    </Dialog>
    <Dialog open={!!codes} onOpenChange={(v) => !v && setCodes(null)} title={tt('settings.security.your_new_backup_codes')} description={tt('settings.security.the_old_codes_no_longer')}>{codes && <div className="space-y-4"><CodeList list={codes} /><Button className="w-full" onClick={() => setCodes(null)}>{tt('common.ok')}</Button></div>}</Dialog>
  </Group>;
}
