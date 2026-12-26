import { useSetQuery } from './kit';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { ArrowLeft02Icon, ArrowRight01Icon } from '@hugeicons/core-free-icons';
import { say, tt } from '@/i18n';
import { confirmAsk } from '@/components/ask';
import { Avatar, Button, Dialog, Field, Icon, Input, Select } from '@/components/ui';
import { authClient, useSession } from '@/lib/auth';
import { api } from '@/lib/utils';
import { hours } from '@/lib/billing';
import { Back, ListBar, ago, Card, day, Empty, Facts, Failed, Line, Loading, num, Page, Pager, Pills, RoleTag, SearchBox, Table, Tag, Td, Tr, usePoll, when, DataList } from './kit';
import { can, useMe } from '.';

type U = { id: string; name: string; email: string; username: string | null; image: string | null; role: string | null; banned: boolean | null; emailVerified: boolean; createdAt: string; seen: string | null; roles?: { id: string; name: string; color: string }[] };
type Show = 'all' | 'admins' | 'premium' | 'banned' | 'unverified';
const Tags = ({ u }: { u: Pick<U, 'role' | 'banned' | 'emailVerified' | 'roles'> }) => <>{u.role === 'admin' && <Tag tone="brand">{tt('common.admin')}</Tag>}{Array.isArray(u.roles) && u.roles.filter((r: any) => !r.base).map((r: any) => <RoleTag key={r.id} name={r.name} badge={r.badge} />)}{Array.isArray(u.roles) && !u.roles.length && u.role !== 'admin' && <Tag tone="bad" title={tt('admin.users.no_role_cant_open_or')}>{tt('admin.users.no_role')}</Tag>}{u.banned && <Tag tone="bad">{tt('common.banned')}</Tag>}{!u.emailVerified && <Tag tone="warn">{tt('common.email_not_verified')}</Tag>}</>;

export function Users() {
  const meP = useMe(); const router = useRouter(); const qs = useSearchParams(); const setQs = useSetQuery(); const role = qs.get('role') ?? '';
  const [text, setText] = useState(''); const [f, setF] = useState({ q: '', show: 'all' as Show, sort: 'new', page: 0 });
  const { data: roles } = usePoll<{ id: string; name: string; color: string }[]>(() => api('/admin/roles'), 0);
  useEffect(() => { const t = setTimeout(() => setF((o) => (o.q === text.trim() ? o : { ...o, q: text.trim(), page: 0 })), 300); return () => clearTimeout(t); }, [text]);
  const { data, err, load } = usePoll<{ users: U[]; total: number; limit: number }>(() => api(`/admin/users?${new URLSearchParams({ q: f.q, show: f.show, sort: f.sort, page: String(f.page), ...(role ? { role } : {}) })}`), 0, [f, role]);
  return <Page wide title={tt('common.users_2')} meta={data && <span className="text-[13px] text-[var(--muted)]">{num(data.total)}</span>}
    actions={meP.admin && <Link href="/admin/roles" className="inline-flex h-[30px] items-center rounded-md border border-[var(--edge)] bg-[var(--pop)] px-3 text-[13px] font-[500] hover:bg-[var(--sel)]">{tt('common.roles_and_permissions')}</Link>}>
    <DataList label={tt('common.users_2')} rows={data?.users} err={err} retry={load} skeleton={10} per={0}
      tabs={<Pills<Show> label={tt('admin.users.filter_users')} value={f.show} onChange={(show) => setF({ ...f, show, page: 0 })} options={[['all', tt('common.all')], ['admins', tt('admin.users.admins')], ['premium', tt('admin.users.with_a_role')], ['banned', tt('common.banned_2')], ['unverified', tt('admin.users.unverified')]]} />}
      bar={<><SearchBox value={text} onChange={setText} label={tt('admin.users.search_by_name_email_or')} />
        {roles && roles.length > 0 && <Select aria-label={tt('common.role')} value={role} onChange={(v) => { setQs(v ? { role: v } : {}); setF({ ...f, page: 0 }); }} options={[['', tt('admin.users.any_role')], ...roles.map((r) => [r.id, r.name] as [string, string])]} />}
        <Select aria-label={tt('admin.users.sort_by')} value={f.sort} onChange={(sort) => setF({ ...f, sort, page: 0 })} options={[['new', tt('admin.users.newest')], ['old', tt('admin.users.oldest')], ['seen', tt('admin.users.last_seen')], ['name', tt('admin.users.by_name')]]} /></>}
      empty={f.q ? tt('admin.users.no_users_match', f.q) : tt('admin.users.no_users_match_this_filter')}
      head={[[tt('common.users')], [tt('common.email'), 'max-xl:hidden'], [tt('admin.users.roles_and_status'), 'max-md:hidden'], [tt('admin.users.last_seen_2'), 'max-lg:hidden'], [tt('common.joined'), 'max-lg:hidden text-right']]}
      row={(u) => <Tr key={u.id} go={() => router.push(`/admin/users/${u.id}`)}>
        <Td><Link href={`/admin/users/${u.id}`} className="flex min-w-0 items-center gap-2.5 outline-none focus-visible:underline"><Avatar src={u.image} name={u.name} size={28} /><span className="min-w-0"><span className="block truncate font-[600]">{u.name}</span><span className="block truncate text-[12px] text-[var(--muted)] xl:hidden">{u.email}</span>{u.username && <span className="block truncate text-[12px] text-[var(--muted)] max-xl:hidden">@{u.username}</span>}</span></Link></Td>
        <Td className="max-w-[260px] truncate text-[var(--muted)] max-xl:hidden">{u.email}</Td>
        <Td className="max-md:hidden"><span className="flex flex-wrap gap-1">{(u.role === 'admin' || u.roles?.some((r: any) => !r.base) || !u.roles?.length || u.banned || !u.emailVerified) ? <Tags u={u} /> : <span className="text-[var(--subtle)]">–</span>}</span></Td>
        <Td className="whitespace-nowrap text-[var(--muted)] max-lg:hidden">{u.seen ? ago(u.seen) : tt('admin.users.never_signed_in')}</Td>
        <Td className="whitespace-nowrap text-right text-[var(--muted)] max-lg:hidden">{day(u.createdAt)}</Td></Tr>}
      footer={data && <Pager page={f.page} last={Math.ceil(data.total / data.limit) - 1} go={(page) => setF({ ...f, page })} total={data.total} per={data.limit} />} />
  </Page>;
}

export { User } from './UserDetail';
