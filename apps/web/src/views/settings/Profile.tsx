"use client";
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { AnimatePresence, motion } from 'motion/react';
import { Camera01Icon, CheckmarkBadge01Icon, Delete02Icon } from '@hugeicons/core-free-icons';
import { tt } from '@/i18n';
import { authClient, useSession } from '@/lib/auth';
import { Avatar, Button, Icon, Input } from '@/components/ui';
import { EASE } from '@/components/Motion';
import { api, cn } from '@/lib/utils';
import { Badge, Group, PageHead, Row, Skel } from './kit';
import { VerifyMail } from './VerifyMail';

export default function Profile() {
  const { data, refetch } = useSession(); const u: any = data?.user;
  const [name, setName] = useState(''); const [username, setUsername] = useState(''); const [saving, setSaving] = useState(false); const [up, setUp] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  useEffect(() => { if (u) { setName(u.name); setUsername(u.username || ''); } }, [u?.id]);
  if (!u) return <><PageHead title={tt('common.profile')} /><Group><Skel rows={3} /></Group></>;
  const dirty = name !== u.name || username.toLowerCase() !== (u.username || '');
  const photo = u.image && !/^\/avatars\/\d\.svg$/.test(u.image);
  const upload = async (f: File) => { if (f.size > 1024 * 1024) { toast.error(tt('settings.profile.the_photo_can_be_up')); return; }
    const fd = new FormData(); fd.append('file', f); setUp(true);
    try { await api('/me/avatar', { method: 'POST', body: fd }); toast.success(tt('settings.profile.photo_updated')); refetch(); } catch (e) { toast.error((e as Error).message); } finally { setUp(false); } };
  const save = async () => { setSaving(true);
    try { const res = await authClient.updateUser((username ? { name, username } : { name }) as any); if (res.error) toast.error(res.error.message); else { toast.success(tt('settings.profile.profile_saved')); setUsername((x) => x.toLowerCase()); refetch(); } }
    finally { setSaving(false); } };
  return <>
    <PageHead title={tt('common.profile')} desc={tt('settings.profile.what_other_people_see_in')} />
    <Group>
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
        <button type="button" onClick={() => file.current?.click()} disabled={up} aria-label={tt('settings.profile.upload_photo')} className="group relative size-24 shrink-0 overflow-hidden rounded-full outline-none ring-offset-2 ring-offset-[var(--panel)] focus-visible:ring-2 focus-visible:ring-brand">
          <AnimatePresence mode="popLayout" initial={false}><motion.span key={u.image ?? 'none'} className="block" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 1.05 }} transition={{ duration: 0.3, ease: EASE }}>
            <Avatar src={u.image} name={u.name} size={96} /></motion.span></AnimatePresence>
          <span className={cn('absolute inset-0 grid place-items-center bg-black/45 text-white transition-opacity', up ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100')}>
            {up ? <span className="size-5 animate-spin rounded-full border-2 border-white/30 border-t-white" /> : <Icon icon={Camera01Icon} size={22} />}</span>
        </button>
        <input ref={file} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) upload(f); }} />
        <div className="min-w-0 flex-1">
          <div className="text-[18px] font-semibold">{u.name}</div>
          <div className="text-[14px] text-[var(--muted)]">{u.username ? `@${u.username}` : u.email}</div>
          <div className="mt-3 flex flex-wrap gap-2"><Button size="sm" variant="outline" disabled={up} onClick={() => file.current?.click()}><Icon icon={Camera01Icon} size={16} />{photo ? tt('settings.profile.change_photo') : tt('settings.profile.upload_photo')}</Button>
            {photo && <Button size="sm" variant="ghost" onClick={async () => { try { await api('/me/avatar', { method: 'DELETE' }); toast.success(tt('settings.profile.photo_removed')); refetch(); } catch (e) { toast.error((e as Error).message); } }}><Icon icon={Delete02Icon} size={16} />{tt('common.remove')}</Button>}</div>
          <p className="mt-2 text-[12px] text-[var(--muted)]">{tt('settings.profile.png_jpeg_or_webp_up')}</p>
        </div>
      </div>
      <div className="mt-5 border-t border-[var(--line)] pt-4">
        <div className="mb-2.5 text-[13px] text-[var(--muted)]">{tt('settings.profile.or_pick_a_ready_made')}</div>
        <div role="radiogroup" aria-label={tt('settings.profile.ready_made_avatars')} className="flex flex-wrap gap-2.5">
          {[1, 2, 3, 4, 5].map((n) => { const on = u.image === `/avatars/${n}.svg`;
            return <motion.button key={n} role="radio" aria-checked={on} aria-label={tt('settings.profile.avatar', n)} whileHover={{ y: -2 }} whileTap={{ scale: 0.92 }} transition={{ type: 'spring', stiffness: 500, damping: 28 }}
              onClick={async () => { if (on) return; try { await api('/me/avatar/default', { method: 'PUT', json: { n } }); refetch(); } catch (e) { toast.error((e as Error).message); } }}
              className={cn('relative size-12 rounded-full transition-opacity', on ? 'opacity-100' : 'opacity-70 hover:opacity-100')}>
              <Avatar src={`/avatars/${n}.svg`} name="" size={48} />
              {on && <motion.span layoutId="avatar-ring" transition={{ type: 'spring', bounce: 0.25, duration: 0.45 }} className="absolute -inset-1 rounded-full ring-2 ring-brand" />}</motion.button>; })}
        </div>
      </div>
    </Group>
    <Group title={tt('common.details')}>
      <Row label={tt('common.name')} hint={tt('settings.profile.the_name_shown_in_rooms')}><Input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} className="h-10 @lg:w-72" /></Row>
      <Row label={tt('common.username_2')} hint={tt('settings.profile.your_friends_find_you_with')}><div className="relative w-full @lg:w-72"><span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]">@</span><Input value={username} maxLength={30} onChange={(e) => setUsername(e.target.value)} className="h-10 pl-7" /></div></Row>
      <Row label={tt('common.email')} hint={u.email}>{u.emailVerified ? <Badge tone="good"><Icon icon={CheckmarkBadge01Icon} size={14} />{tt('common.verified')}</Badge> : <Badge tone="warn">{tt('common.not_verified')}</Badge>}</Row>
      <AnimatePresence initial={false}>{!u.emailVerified && <VerifyMail key="verify" email={u.email} onDone={refetch} />}</AnimatePresence>
      <AnimatePresence initial={false}>{dirty && <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }} transition={{ duration: 0.22, ease: EASE }}
        className="mt-4 flex items-center justify-between gap-3 rounded-2xl bg-[var(--fg)]/[.05] px-4 py-3">
        <span className="text-[13px] text-[var(--muted)]">{tt('settings.profile.there_are_unsaved_changes')}</span>
        <div className="flex gap-2"><Button size="sm" variant="ghost" onClick={() => { setName(u.name); setUsername(u.username || ''); }}>{tt('common.cancel')}</Button>
          <Button size="sm" disabled={saving || !name.trim() || (!!u.username && !username.trim())} onClick={save}>{saving ? tt('common.saving') : tt('common.save')}</Button></div>
      </motion.div>}</AnimatePresence>
    </Group>
  </>;
}
