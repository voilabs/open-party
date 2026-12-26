"use client";
import { useState } from 'react';
import { toast } from 'sonner';
import { useRouter } from 'next/navigation';
import { Download04Icon } from '@hugeicons/core-free-icons';
import { tt } from '@/i18n';
import { ask } from '@/components/ask';
import { leaveRoom } from '@/room/live';
import { authClient } from '@/lib/auth';
import { Button, Icon } from '@/components/ui';
import { api } from '@/lib/utils';
import { Group, PageHead, Row } from './kit';

export default function Data() {
  const [busy, setBusy] = useState(false); const router = useRouter();
  const download = async () => { setBusy(true);
    try { const d = await api('/me/export'); const url = URL.createObjectURL(new Blob([JSON.stringify(d, null, 2)], { type: 'application/json' }));
      Object.assign(document.createElement('a'), { href: url, download: 'open-party-data.json' }).click(); setTimeout(() => URL.revokeObjectURL(url), 10_000); toast.success(tt('settings.data.your_data_was_downloaded')); }
    catch (e) { toast.error((e as Error).message); } finally { setBusy(false); } };
  const remove = async () => {
    const p = await ask({ title: tt('settings.data.delete_your_account'), description: tt('settings.data.your_rooms_close_your_subscription'), confirm: tt('common.delete_account'), danger: true, input: { label: tt('settings.data.your_password_to_confirm_leave'), type: 'password', optional: true } });
    if (p === null) return; const res = await authClient.deleteUser(p ? { password: p } : {});
    if (res.error) toast.error(res.error.message); else { leaveRoom(); toast.success(tt('settings.data.your_account_was_deleted')); router.replace('/login'); } };
  return <>
    <PageHead title={tt('common.data_and_account')} desc={tt('settings.data.everything_we_keep_about_you')} />
    <Group title={tt('settings.data.my_data')}>
      <Row label={tt('settings.data.download_my_data')} hint={tt('settings.data.your_profile_rooms_messages_and')}><Button variant="outline" disabled={busy} onClick={download}><Icon icon={Download04Icon} size={16} />{busy ? tt('settings.data.preparing') : tt('common.download')}</Button></Row>
    </Group>
    <Group danger title={tt('common.delete_account')}>
      <Row label={tt('settings.data.delete_your_account_permanently')} hint={tt('settings.data.your_account_rooms_memberships_sign')}><Button variant="danger" onClick={remove}>{tt('common.delete_account')}</Button></Row>
    </Group>
  </>;
}
