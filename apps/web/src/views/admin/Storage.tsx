"use client";
// Where uploaded pictures (avatars, chat pictures) are kept: this server, an S3-compatible bucket or Vercel Blob.
// Keys are write-only: the page only learns whether one is set and its last four characters.
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { AnimatePresence, motion } from 'motion/react';
import { CheckmarkCircle02Icon, CloudServerIcon, HardDriveIcon, Alert02Icon, TriangleIcon } from '@hugeicons/core-free-icons';
import { say, tt } from '@/i18n';
import { Button, Icon, Input } from '@/components/ui';
import { AutoHeight, Fade } from '@/components/Motion';
import { api, cn } from '@/lib/utils';
import { Card, Failed, Line, Loading, Page, usePoll } from './kit';

type Driver = 'local' | 's3' | 'vercel';
type Secret = { set: boolean; hint: string };
type S = { driver: Driver; endpoint: string; region: string; bucket: string; accessKeyId: string; publicUrl: string; prefix: string; secretAccessKey: Secret; blobToken: Secret; blobBase: string; local: number };
type Step = { key: string; ok: boolean; text: string };

const DRIVERS: [Driver, string, string, any][] = [
  ['local', tt('admin.storage.this_server'), tt('admin.storage.files_sit_on_the_servers'), HardDriveIcon],
  ['s3', tt('admin.storage.s3_compatible'), tt('admin.storage.aws_s3_cloudflare_r2_minio'), CloudServerIcon],
  ['vercel', tt('admin.storage.vercel_blob'), tt('admin.storage.vercels_file_store_with_a'), TriangleIcon],
];
/** Ready-made values for the common S3 services, so only the keys are left to fill. */
const PRESETS: [string, Partial<Record<'endpoint' | 'region', string>>][] = [
  ['AWS S3', { endpoint: '', region: 'eu-central-1' }], ['Cloudflare R2', { endpoint: 'https://', region: 'auto' }],
  ['Backblaze B2', { endpoint: 'https://s3.eu-central-003.backblazeb2.com', region: 'eu-central-003' }], ['MinIO', { endpoint: 'http://minio:9000', region: 'us-east-1' }]];

function Field({ label, hint, children }: { label: string; hint?: React.ReactNode; children: React.ReactNode }) {
  return <Line className="items-start py-3.5"><div className="w-full min-w-0 sm:w-56 sm:shrink-0"><div className="text-[13.5px] font-medium">{label}</div>{hint && <div className="mt-0.5 text-[12.5px] leading-snug text-[var(--muted)]">{hint}</div>}</div><div className="min-w-0 flex-1">{children}</div></Line>;
}

export function Storage() {
  const { data: s, err, load } = usePoll<S>(() => api('/admin/storage'), 60_000);
  const [driver, setDriver] = useState<Driver>('local'); const [f, setF] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false); const [steps, setSteps] = useState<Step[] | null>(null); const [testing, setTesting] = useState(false);
  useEffect(() => { if (s) { setDriver(s.driver); setF({ endpoint: s.endpoint, region: s.region, bucket: s.bucket, accessKeyId: s.accessKeyId, publicUrl: s.publicUrl, prefix: s.prefix, secretAccessKey: '', blobToken: '' }); } }, [s]);
  if (!s) return <Page title={tt('common.file_storage')}><Card flush>{err ? <Failed why={say(err)} retry={load} /> : <Loading n={3} />}</Card></Page>;

  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) => setF((o) => ({ ...o, [k]: e.target.value }));
  const plain = ['endpoint', 'region', 'bucket', 'accessKeyId', 'publicUrl', 'prefix'] as const;
  const patch: Record<string, string | null> = {};
  if (driver !== s.driver) patch.driver = driver;
  for (const k of plain) if ((f[k] ?? '') !== (s[k] ?? '')) patch[k] = f[k]?.trim() || null;
  if (f.secretAccessKey?.trim()) patch.secretAccessKey = f.secretAccessKey.trim();
  if (f.blobToken?.trim()) patch.blobToken = f.blobToken.trim();
  const dirty = Object.keys(patch).length > 0;
  const missing = driver === 's3' ? !(f.bucket?.trim() && f.accessKeyId?.trim() && (s.secretAccessKey.set || f.secretAccessKey?.trim())) : driver === 'vercel' ? !(s.blobToken.set || f.blobToken?.trim()) : false;

  const save = async () => { setBusy(true); setSteps(null);
    try { await api('/admin/storage', { method: 'PUT', json: patch }); toast.success(tt('admin.storage.storage_settings_saved')); await load(); }
    catch (e) { toast.error(say((e as Error).message)); } setBusy(false); };
  const test = async () => { setTesting(true); setSteps(null); try { setSteps(await api('/admin/storage/test', { method: 'POST' })); } catch (e) { toast.error(say((e as Error).message)); } setTesting(false); };
  const clear = async (k: 'secretAccessKey' | 'blobToken') => { try { await api('/admin/storage', { method: 'PUT', json: { [k]: null } }); toast.success(tt('admin.storage.key_removed')); await load(); } catch (e) { toast.error(say((e as Error).message)); } };
  const secret = (k: 'secretAccessKey' | 'blobToken', ph: string) => <div className="flex gap-2"><Input type="password" autoComplete="new-password" value={f[k] ?? ''} onChange={set(k)} placeholder={s[k].set ? tt('admin.storage.saved_type_a_new_one', s[k].hint) : ph} className="h-9 flex-1 font-mono text-[13px]" />
    {s[k].set && <Button variant="ghost" size="sm" onClick={() => clear(k)}>{tt('common.delete')}</Button>}</div>;

  return <Page title={tt('common.file_storage')} desc={tt('admin.storage.where_profile_photos_and_pictures')}
    actions={<><Button variant="outline" size="sm" disabled={testing || dirty || missing} onClick={test} title={dirty ? tt('common.save_first') : undefined}>{testing ? tt('common.testing') : tt('common.test_connection')}</Button>
      <Button size="sm" disabled={!dirty || busy || missing} onClick={save}>{busy ? tt('common.saving') : tt('common.save')}</Button></>}>
    <div role="radiogroup" aria-label={tt('admin.storage.storage_type')} className="grid gap-2 sm:grid-cols-3">
      {DRIVERS.map(([d, name, desc, ic]) => { const on = driver === d;
        return <button key={d} role="radio" aria-checked={on} onClick={() => { setDriver(d); setSteps(null); }} className={cn('relative rounded-[18px] border p-4 text-left transition-colors duration-150', on ? 'border-[var(--fg)]/25 bg-[var(--fg)]/[.05]' : 'border-[var(--line)] hover:bg-[var(--fg)]/[.03]')}>
          {on && <motion.span layoutId="storage-pick" transition={{ type: 'spring', bounce: 0.18, duration: 0.45 }} className="absolute inset-0 rounded-[18px] ring-1 ring-[var(--fg)]/30" />}
          <span className="flex h-6 items-center justify-between"><Icon icon={ic} size={20} className={on ? 'text-[var(--fg)]' : 'text-[var(--muted)]'} />
            <AnimatePresence>{s.driver === d && <motion.span initial={{ opacity: 0, scale: .8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11.5px] font-medium text-emerald-400">{tt('admin.storage.in_use')}</motion.span>}</AnimatePresence></span>
          <span className="mt-3 block text-[14px] font-semibold">{name}</span><span className="mt-0.5 block text-[12.5px] leading-snug text-[var(--muted)]">{desc}</span></button>; })}
    </div>

    <AutoHeight><Fade k={driver}>
      {driver === 'local' && <Card title={tt('admin.storage.this_server')}><Line><p className="text-[13px] leading-relaxed text-[var(--muted)]">{tt('admin.storage.pictures_are_in_the_uploads', s.local)}</p></Line></Card>}
      {driver === 's3' && <Card title={tt('admin.storage.s3_connection')} desc={tt('admin.storage.the_key_needs_permission_to')} side={<div className="flex flex-wrap gap-1">{PRESETS.map(([n, v]) => <button key={n} onClick={() => setF((o) => ({ ...o, ...v }))} className="rounded-full border border-[var(--line)] px-2.5 py-1 text-[12px] text-[var(--muted)] transition-colors hover:bg-[var(--fg)]/[.06] hover:text-[var(--fg)]">{n}</button>)}</div>}>
        <Field label={tt('admin.storage.endpoint')} hint={tt('admin.storage.leave_empty_for_aws')}><Input value={f.endpoint ?? ''} onChange={set('endpoint')} placeholder="https://<hesap-id>.r2.cloudflarestorage.com" className="h-9 font-mono text-[13px]" /></Field>
        <Field label={tt('common.region')}><Input value={f.region ?? ''} onChange={set('region')} placeholder="eu-central-1 / auto" className="h-9 font-mono text-[13px]" /></Field>
        <Field label={tt('admin.storage.bucket')}><Input value={f.bucket ?? ''} onChange={set('bucket')} placeholder="openparty-uploads" className="h-9 font-mono text-[13px]" /></Field>
        <Field label={tt('common.access_token')} hint="Access key ID"><Input value={f.accessKeyId ?? ''} onChange={set('accessKeyId')} autoComplete="off" className="h-9 font-mono text-[13px]" /></Field>
        <Field label={tt('admin.storage.secret_key')} hint="Secret access key">{secret('secretAccessKey', tt('admin.storage.paste_the_secret_key'))}</Field>
        <Field label={tt('admin.storage.public_address')} hint={tt('admin.storage.if_the_bucket_is_public')}><Input value={f.publicUrl ?? ''} onChange={set('publicUrl')} placeholder="https://cdn.openparty.me" className="h-9 font-mono text-[13px]" /></Field>
        <Field label={tt('admin.storage.folder')} hint={tt('admin.storage.optional_if_the_same_bucket')}><Input value={f.prefix ?? ''} onChange={set('prefix')} placeholder="openparty" className="h-9 font-mono text-[13px]" /></Field>
      </Card>}
      {driver === 'vercel' && <Card title={tt('admin.storage.vercel_blob_connection')} desc={tt('admin.storage.in_vercel_storage_blob_new')}>
        <Field label={tt('admin.storage.read_write_token')} hint="BLOB_READ_WRITE_TOKEN">{secret('blobToken', 'vercel_blob_rw_…')}</Field>
        <Field label={tt('admin.storage.folder')} hint={tt('admin.storage.optional')}><Input value={f.prefix ?? ''} onChange={set('prefix')} placeholder="openparty" className="h-9 font-mono text-[13px]" /></Field>
        {s.blobBase && <Field label={tt('admin.storage.store_address')} hint={tt('admin.storage.learned_at_the_first_upload')}><code className="block truncate pt-2 text-[12.5px] text-[var(--muted)]">{s.blobBase}</code></Field>}
      </Card>}
    </Fade></AutoHeight>

    <AnimatePresence>{steps && <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 4 }} transition={{ duration: .25, ease: [0.22, 1, 0.36, 1] }}>
      <Card title={steps.every((x) => x.ok) ? tt('admin.storage.the_connection_works') : tt('admin.storage.there_is_a_problem_with')}>
        {steps.map((x, i) => <motion.div key={x.key} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * .08 }}><Line><Icon icon={x.ok ? CheckmarkCircle02Icon : Alert02Icon} size={17} className={x.ok ? 'text-emerald-400' : 'text-[#EB5757]'} /><span className="min-w-0 flex-1 text-[13px]">{say(x.text)}</span></Line></motion.div>)}
      </Card></motion.div>}</AnimatePresence>
  </Page>;
}
