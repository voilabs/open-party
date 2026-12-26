import { tt } from '@/i18n';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { api } from '@/lib/utils';
import { Button, Dialog, Field, Select } from './ui';

export const REASONS: [string, string][] = [['illegal', tt('common.illegal_content')], ['copyright', tt('common.copyright_infringement')], ['minor', tt('common.child_safety')], ['harassment', tt('common.harassment_or_hate_speech')], ['privacy', tt('common.sharing_personal_data')], ['other', tt('common.something_else')]];
let open: ((r: { id: string; name?: string }) => void) | null = null;
export const reportRoom = (id: string, name?: string) => open?.({ id, name });

/** "Report this room": goes to the people who run the site, never to the room. */
export function ReportHost() {
  const [r, setR] = useState<{ id: string; name?: string } | null>(null); const [reason, setReason] = useState('illegal'); const [detail, setDetail] = useState(''); const [busy, setBusy] = useState(false);
  useEffect(() => { open = (x) => { setReason('illegal'); setDetail(''); setR(x); }; return () => { open = null; }; }, []);
  return <Dialog open={!!r} onOpenChange={(o) => { if (!o) setR(null); }} title={tt('common.report_room')} description={`${r?.name ? tt('common.your_report_about_goes_to', r.name) : tt('common.your_report_goes_to_the')}`}>
    <form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); if (busy || !r) return; setBusy(true);
      try { await api(`/rooms/${r.id}/report`, { method: 'POST', json: { reason, detail: detail.trim() || undefined } }); toast.success(tt('common.report_received_well_look_into')); setR(null); } catch (x) { toast.error((x as Error).message); } finally { setBusy(false); } }}>
      <Field label={tt('common.whats_wrong')}><Select className="w-full" aria-label={tt('common.whats_wrong')} value={reason} onChange={setReason} options={REASONS} /></Field>
      <Field label={tt('common.anything_to_add_optional')}><textarea value={detail} onChange={(e) => setDetail(e.target.value)} maxLength={1000} rows={4} className="w-full resize-none rounded-[14px] border border-[var(--line)] bg-[var(--bg)] px-3.5 py-2.5 text-[15px] !outline-none focus:ring-[3px] focus:ring-brand/50" /></Field>
      <div className="flex justify-end gap-3"><Button type="button" variant="ghost" onClick={() => setR(null)}>{tt('common.cancel')}</Button><Button disabled={busy}>{busy ? tt('common.sending') : tt('common.report')}</Button></div>
    </form></Dialog>;
}
