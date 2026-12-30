import { PERM_LABEL } from './Roles';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { tt } from '@/i18n';
import { Button } from '@/components/ui';
import { api } from '@/lib/utils';
import { Page, when, DataList, Tr, Td } from './kit';
import { settingName, settingValue } from './Settings';

type E = { id: string; action: string; admin: string | null; adminId: string | null; target: string | null; targetName: string | null; detail: any; createdAt: string };
/** One plain sentence per entry. */
function what(e: E): React.ReactNode {
  const who = e.targetName ? <Link key="u" href={`/admin/users/${e.target}`} className="font-medium hover:underline">{e.targetName}</Link> : tt('common.a_deleted_account'); const id = e.target?.slice(0, 8);
  switch (e.action) {
    case 'user.role': return e.detail?.role === 'admin' ? tt('admin.log.was_made_an_admin', who) : tt('admin.log.was_removed_as_admin', who);
    case 'user.ban': return e.detail?.days ? tt('admin.log.was_banned_for_days', who, e.detail.days) : tt('admin.log.was_banned_with_no_end', who);
    case 'user.unban': return tt('admin.log.ban_lifted_for', who);
    case 'user.delete': return tt('admin.log.an_account_was_deleted');
    case 'user.signout': return tt('admin.log.was_signed_out_on_every', who);
    case 'room.end': return tt('admin.log.room_was_ended', id);
    case 'session.stop': return tt('admin.log.the_session_of_room_was', id);
    case 'report.resolve': return tt('admin.log.a_report_was_closed');
    case 'room.review': return tt('admin.log.reported_room_reviewed', id);
    case 'worker.add': return tt('admin.log.server_was_added', e.target);
    case 'worker.edit': return typeof e.detail?.enabled === 'boolean' ? (e.detail.enabled ? tt('admin.log.server_started_taking_new_sessions', e.target) : tt('admin.log.server_stopped_taking_new_sessions', e.target)) : tt('admin.log.most_sessions_on_server_set', e.target, e.detail?.maxSessions);
    case 'worker.code': return e.detail?.kind === 'turn' ? tt('admin.log.turn_code_made') : tt('admin.log.server_code_made');
    case 'machine.update': return tt('admin.log.machines_updated', ((e.detail?.ids ?? []) as string[]).map((x) => (x === 'main' ? tt('admin.updates.main_server') : x)).join(', '));
    case 'mail.config': return tt('admin.log.mail_settings_changed'); case 'mail.template': return tt('admin.log.mail_template_changed'); case 'mail.test': return tt('admin.log.mail_tested');
    case 'turn.config': return tt('admin.log.turn_changed');
    case 'exit.config': return tt('admin.log.exit_changed', ({ tor: tt('admin.exit.tor'), direct: tt('admin.exit.direct'), warp: tt('admin.exit.warp'), proxy: tt('admin.exit.proxy'), turn: tt('admin.exit.turn') } as Record<string, string>)[e.detail?.mode] ?? '');
    case 'worker.remove': return tt('admin.log.server_was_removed', e.target);
    case 'billing.config': return tt('admin.log.polar_connection_changed', ((e.detail?.fields ?? []) as string[]).map((f) => ({ token: tt('admin.log.access_token'), webhookSecret: tt('admin.log.signing_secret'), productId: tt('admin.log.premium_product'), server: tt('admin.log.environment'), webhookUrl: tt('admin.log.webhook_address') } as Record<string, string>)[f] ?? f).join(', '));
    case 'billing.product': return tt('admin.log.product_created_in_polar', e.detail?.name);
    case 'billing.webhook': return tt('admin.log.polar_webhook_connected');
    case 'billing.retry': return tt('admin.log.a_payment_event_was_applied');
    case 'user.roles': return [e.detail?.added?.length && tt('admin.log.was_given_the_role', who, e.detail.added.join(', ')), e.detail?.removed?.length && tt('admin.log.lost_the_role', who, e.detail.removed.join(', '))].filter(Boolean).join('; ') || tt('admin.log.s_roles_changed', who);
    case 'role.create': return tt('admin.log.role_created', e.detail?.name);
    case 'role.delete': return tt('admin.log.role_deleted', e.detail?.name);
    case 'user.ban': return e.detail?.days ? tt('admin.log.was_banned_for_days', who, e.detail.days) : tt('admin.log.was_banned_with_no_end', who);
    case 'user.unban': return tt('admin.log.was_unbanned', who);
    case 'user.signout': return tt('admin.log.was_signed_out_on_all', who);
    case 'expense.add': return tt('admin.log.cost_added', e.detail?.name);
    case 'expense.update': return tt('admin.log.cost_updated', e.detail?.name);
    case 'expense.delete': return tt('admin.log.cost_deleted', e.detail?.name);
    case 'role.update': return e.detail?.perms ? tt('admin.log.a_roles_admin_permissions_changed', ((e.detail.perms as string[]).map((p) => PERM_LABEL[p] ?? p).join(', ')) || tt('admin.log.none')) : e.detail?.overrides ? tt('admin.log.a_roles_values_changed', (e.detail.overrides as string[]).map(settingName).join(', ')) : e.detail?.products ? tt('admin.log.a_roles_polar_products_changed') : tt('admin.log.a_roles_name_or_colour');
    case 'user.plan': return e.detail?.plan ? tt('admin.log.set_to_by_hand', who, e.detail.plan === 'premium' ? 'Premium' : tt('common.free')) : tt('admin.log.follows_their_subscription_again', who);
    case 'settings': return tt('admin.log.settings_changed'); default: return e.action;
  }
}
export function Log() {
  const [rows, setRows] = useState<E[] | null>(null); const [next, setNext] = useState<string | null>(null); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const load = () => { setErr(''); api<{ items: E[]; next: string | null }>('/admin/log').then((r) => { setRows(r.items); setNext(r.next); }).catch((e) => setErr(e.message)); }; useEffect(load, []);
  const more = async () => { setBusy(true); try { const r = await api<{ items: E[]; next: string | null }>(`/admin/log?before=${encodeURIComponent(next!)}`); setRows((o) => [...(o ?? []), ...r.items]); setNext(r.next); } catch (e) { toast.error((e as Error).message); } setBusy(false); };
  return <Page title={tt('common.activity_log')} desc={tt('admin.log.what_admins_did_in_this')}>
    <DataList label={tt('common.activity_log')} rows={rows} err={err} retry={load} skeleton={8} empty={tt('admin.log.nothing_here_yet')}
      head={[[tt('admin.log.action')], [tt('common.admin'), 'max-md:hidden'], [tt('common.time'), 'text-right']]}
      row={(e) => <Tr key={e.id}>
        <Td><p className="[overflow-wrap:anywhere]">{what(e)}</p>{e.action === 'settings' && e.detail && <ul className="mt-1 space-y-0.5 text-[12px] text-[var(--muted)]">{Object.entries(e.detail as Record<string, [unknown, unknown]>).map(([k, [a, b]]) => <li key={k} className="[overflow-wrap:anywhere]">{tt('admin.log.from_to', settingName(k), settingValue(k, a), settingValue(k, b))}</li>)}</ul>}<span className="block text-[12px] text-[var(--muted)] md:hidden">{e.admin ?? tt('common.deleted_account')}</span></Td>
        <Td className="whitespace-nowrap max-md:hidden">{e.admin ?? <span className="text-[var(--muted)]">{tt('common.deleted_account')}</span>}</Td>
        <Td className="whitespace-nowrap text-right text-[var(--muted)]">{when(e.createdAt)}</Td></Tr>}
      footer={next && <div className="flex justify-center pb-2 pt-3"><Button variant="outline" size="sm" disabled={busy} onClick={more}>{tt('common.older')}</Button></div>} /></Page>;
}
