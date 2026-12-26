"use client";
// Languages and the interface's words, kept by OILang on the server. The app ships its words built in; what is saved here is laid over
// them on the next page load. A word left empty falls back to the built-in one.
import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { toast } from 'sonner';
import { Add01Icon, Delete02Icon, Download04Icon, PencilEdit02Icon, StarIcon, Tick02Icon, Undo02Icon, Upload04Icon } from '@hugeicons/core-free-icons';
import { say, tt } from '@/i18n';
import { confirmAsk } from '@/components/ask';
import { Button, Dialog, Field, Icon, Input } from '@/components/ui';
import { api, cn, oil } from '@/lib/utils';
import { Card, Empty, Failed, Loading, Page, Pager, Pills, SearchBox, Tag, num, usePoll } from './kit';

type L = { code: string; name: string; english: string; default: boolean; percent: number | null; total: number | null };
type W = { key: string; ref: string; value: string | null };
type Show = 'all' | 'missing' | 'done';
const PER = 12;
const CODE = /^[a-z]{2,3}-[A-Z]{2}$/;

// ---------- JSON in and out ----------
const save = (name: string, data: unknown) => { const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2) + '\n'], { type: 'application/json' }));
  Object.assign(document.createElement('a'), { href: url, download: name }).click(); setTimeout(() => URL.revokeObjectURL(url), 5000); };
const words = (code: string) => oil<Record<string, string>>(`/translations/${code}`).catch(() => ({} as Record<string, string>));
/** Any of: { "key": "word" }, nested objects (keys joined with dots), [{ key, value }], or { "de-DE": { … }, "fr-FR": { … } } for several languages. */
function read(raw: unknown, into: string): Record<string, Record<string, string>> {
  const flat = (o: unknown, pre = '', out: Record<string, string> = {}) => {
    if (Array.isArray(o)) { for (const x of o) if (x && typeof x === 'object' && typeof (x as any).key === 'string' && typeof (x as any).value === 'string') out[(x as any).key] = (x as any).value; return out; }
    if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) { const key = pre ? `${pre}.${k}` : k; if (typeof v === 'string') out[key] = v; else if (v && typeof v === 'object') flat(v, key, out); }
    return out; };
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) { const e = Object.entries(raw);
    if (e.length && e.every(([k, v]) => CODE.test(k) && v && typeof v === 'object')) return Object.fromEntries(e.map(([k, v]) => [k, flat(v)])); }
  return { [into]: flat(raw) };
}
type Plan = { code: string; add: [string, string][]; change: [string, string][]; same: number; unknown: number; missing: boolean }[];
async function plan(files: Record<string, Record<string, string>>, known: Set<string>, langs: string[]): Promise<Plan> {
  return Promise.all(Object.entries(files).map(async ([code, d]) => { const cur = langs.includes(code) ? await words(code) : {};
    const p = { code, add: [] as [string, string][], change: [] as [string, string][], same: 0, unknown: 0, missing: !langs.includes(code) };
    for (const [k, v] of Object.entries(d)) { if (!v.trim()) continue; if (!known.has(k)) { p.unknown++; continue; }
      if (cur[k] === undefined) p.add.push([k, v]); else if (cur[k] !== v) p.change.push([k, v]); else p.same++; }
    return p; }));
}
async function apply(p: Plan) {
  for (const l of p) { if (l.missing) continue;
    for (const [method, rows] of [['POST', l.add], ['PUT', l.change]] as const) for (let i = 0; i < rows.length; i += 200)
      await oil(`/translations/${l.code}`, { method, json: { translations: rows.slice(i, i + 200).map(([key, value]) => ({ key, value })) } }); }
}

export function Languages() {
  const { data: list, err, load } = usePoll<L[]>(() => oil<any[]>('/locales').then((x) => x.map((l) => ({ code: l.code, name: l.native_name, english: l.english_name, default: !!l.is_default, percent: l.percent ?? null, total: l.total_translations ?? null }))), 0);
  const [sel, setSel] = useState(''); const [form, setForm] = useState<{ code?: string; name: string; english: string; edit?: boolean } | null>(null); const [busy, setBusy] = useState(false);
  useEffect(() => { if (list?.length && !list.some((l) => l.code === sel)) setSel((list.find((l) => !l.default) ?? list[0]).code); }, [list]);
  const cur = list?.find((l) => l.code === sel);
  const [imp, setImp] = useState<Plan | null>(null); const [ver, setVer] = useState(0); const [applying, setApplying] = useState(false);
  const exportAll = async () => { if (!list) return; const all = Object.fromEntries(await Promise.all(list.map(async (l) => [l.code, await words(l.code)] as const))); save('open-party-translations.json', all); };
  const pick = (into: string) => { const i = Object.assign(document.createElement('input'), { type: 'file', accept: 'application/json,.json' });
    i.onchange = async () => { const f = i.files?.[0]; if (!f || !list) return;
      try { const raw = JSON.parse(await f.text()); const known = new Set(Object.keys(await words('en-GB')));
        const p = await plan(read(raw, into), known, list.map((l) => l.code)); if (!p.length) throw new Error(tt('admin.languages.the_file_has_no_texts')); setImp(p); }
      catch (e) { toast.error(e instanceof SyntaxError ? tt('admin.languages.the_file_isnt_valid_json') : say((e as Error).message)); } };
    i.click(); };
  const run = async (p: () => Promise<unknown>, done: string) => { setBusy(true); try { await p(); toast.success(done); load(); return true; } catch (e) { toast.error(say((e as Error).message)); return false; } finally { setBusy(false); } };
  return <Page title={tt('common.languages_and_translations')} desc={tt('admin.languages.manage_the_apps_languages_and')}
    actions={<><Button variant="outline" disabled={!list} onClick={() => pick(sel)}><Icon icon={Upload04Icon} size={15} />{tt('admin.languages.import')}</Button>
      <Button variant="outline" disabled={!list} onClick={exportAll}><Icon icon={Download04Icon} size={15} />{tt('admin.languages.export_all')}</Button>
      <Button onClick={() => setForm({ code: '', name: '', english: '' })}><Icon icon={Add01Icon} size={15} />{tt('admin.languages.add_language')}</Button></>}>
    {err ? <Card flush><Failed why={err} retry={load} /></Card> : !list ? <Card flush><Loading n={3} /></Card> :
    <div className="grid items-start gap-4 lg:grid-cols-[280px_minmax(0,1fr)]">
      <div className="a-card p-1.5 lg:sticky lg:top-6">{list.map((l) => { const on = l.code === sel;
        return <button key={l.code} type="button" onClick={() => setSel(l.code)} className={cn('relative w-full rounded-[14px] px-3.5 py-3 text-left transition-colors', !on && 'hover:bg-[var(--hover)]')}>
          {on && <motion.span layoutId="lang-sel" className="absolute inset-0 rounded-[14px] bg-[var(--sel)]" transition={{ type: 'spring', stiffness: 500, damping: 40 }} />}
          <span className="relative flex items-center gap-2"><span className="flex-1 truncate text-[13.5px] font-[600]">{l.name}</span>{l.default && <Tag tone="brand">{tt('common.default')}</Tag>}<span className="font-mono text-[11px] text-[var(--subtle)]">{l.code}</span></span>
          {l.total != null && <span className="relative mt-1 block text-[12px] text-[var(--muted)]">{tt('admin.languages.words', num(l.total))}</span>}
        </button>; })}</div>
      {cur && <Words key={`${cur.code}:${ver}`} l={cur} root={list!.find((x) => x.default)?.code ?? 'en-GB'} busy={busy}
        onEdit={() => setForm({ name: cur.name, english: cur.english, edit: true })}
        onDrop={async () => { if (await confirmAsk({ title: tt('common.delete_2', cur.name), description: tt('admin.languages.every_text_in_this_language'), confirm: tt('admin.languages.delete_language'), danger: true })) await run(() => oil(`/locales/${cur.code}`, { method: 'DELETE' }), tt('admin.languages.language_deleted')); }}
        onDefault={() => run(() => api('/admin/i18n/default', { method: 'PUT', json: { code: cur.code } }), tt('admin.languages.is_now_the_default_language', cur.name))}
        onExport={async () => save(`${cur.code}.json`, await words(cur.code))} onImport={() => pick(cur.code)}
        onChanged={load} />}
    </div>}
    <Dialog open={!!form} onOpenChange={(v) => !v && setForm(null)} title={form?.edit ? tt('admin.languages.edit_language') : tt('admin.languages.add_language')} description={form?.edit ? undefined : tt('admin.languages.its_texts_start_empty_untranslated')}>{form && <form className="space-y-4" onSubmit={async (e) => { e.preventDefault();
        const ok = form.edit ? await run(() => oil(`/locales/${cur!.code}`, { method: 'PUT', json: { native_name: form.name.trim(), english_name: form.english.trim() } }), tt('admin.languages.language_updated'))
          : await run(() => oil('/locales', { method: 'POST', json: { locale: form.code!.trim(), native_name: form.name.trim(), english_name: form.english.trim() } }), tt('admin.languages.language_added'));
        if (ok) { if (!form.edit) setSel(form.code!.trim()); setForm(null); } }}>
      {!form.edit && <Field label={tt('admin.languages.language_code')} hint={tt('admin.languages.language_and_country_de_de')}><Input autoFocus value={form.code} maxLength={10} placeholder="de-DE" onChange={(e) => setForm({ ...form, code: e.target.value })} /></Field>}
      <Field label={tt('admin.languages.name_in_its_own_language')}><Input value={form.name} maxLength={60} placeholder="Deutsch" onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
      <Field label={tt('admin.languages.english_name')}><Input value={form.english} maxLength={60} placeholder="German" onChange={(e) => setForm({ ...form, english: e.target.value })} /></Field>
      <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={() => setForm(null)}>{tt('common.cancel')}</Button><Button disabled={busy || !form.name.trim() || !form.english.trim() || (!form.edit && !/^[a-z]{2,3}-[A-Z]{2}$/.test(form.code!.trim()))}>{form.edit ? tt('common.save') : tt('common.add')}</Button></div></form>}</Dialog>
    <Dialog open={!!imp} onOpenChange={(v) => !v && !applying && setImp(null)} title={tt('admin.languages.import_translations')} description={tt('admin.languages.existing_texts_are_replaced_by')}>{imp && <div className="space-y-4">
      <div className="space-y-2">{imp.map((l, i) => { const name = list?.find((x) => x.code === l.code)?.name ?? l.code;
        return <motion.div key={l.code} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }} className="rounded-[14px] bg-[var(--soft)] px-4 py-3">
          <div className="flex items-center gap-2"><span className="flex-1 text-[13.5px] font-[600]">{name}</span><span className="font-mono text-[11px] text-[var(--subtle)]">{l.code}</span></div>
          {l.missing ? <p className="mt-1 text-[12.5px] text-[var(--red)]">{tt('admin.languages.this_language_doesnt_exist_add')}</p>
            : <div className="mt-2 flex flex-wrap gap-1.5"><Tag tone="ok">{tt('common.new_2', num(l.add.length))}</Tag><Tag tone="brand">{tt('admin.languages.will_change', num(l.change.length))}</Tag><Tag tone="off">{tt('admin.languages.unchanged', num(l.same))}</Tag>{l.unknown > 0 && <Tag tone="bad">{tt('admin.languages.not_in_the_app_skipped', num(l.unknown))}</Tag>}</div>}
        </motion.div>; })}</div>
      <div className="flex justify-end gap-2"><Button variant="ghost" disabled={applying} onClick={() => setImp(null)}>{tt('common.cancel')}</Button>
        <Button disabled={applying || !imp.some((l) => !l.missing && l.add.length + l.change.length)} onClick={async () => { setApplying(true);
          try { await apply(imp); toast.success(tt('admin.languages.texts_imported', num(imp.reduce((n, l) => n + (l.missing ? 0 : l.add.length + l.change.length), 0)))); setImp(null); load(); setVer((v) => v + 1); }
          catch (e) { toast.error(say((e as Error).message)); } setApplying(false); }}>{applying ? tt('admin.languages.importing') : tt('admin.languages.import')}</Button></div></div>}</Dialog>
  </Page>;
}

function Words({ l, root, busy, onEdit, onDrop, onDefault, onExport, onImport, onChanged }: { l: L; root: string; busy: boolean; onEdit: () => void; onDrop: () => void; onDefault: () => void; onExport: () => void; onImport: () => void; onChanged: () => void }) {
  // Every key any built-in language has, with this language's word or nothing: the missing ones are what still needs translating.
  // Every key the default language has, shown by its default-language text (the key itself is only an id), with this language's word.
  const { data, err, load } = usePoll<W[]>(async () => { const [mine, base] = await Promise.all([l.code, root].map((c) => oil<Record<string, string>>(`/translations/${c}`).catch(() => ({} as Record<string, string>))));
    return [...new Set([...Object.keys(base), ...Object.keys(mine)])].map((key) => ({ key, ref: (l.code === root ? '' : base[key]) || key, value: mine[key] ?? null }))
      .sort((a, b) => a.ref.localeCompare(b.ref, 'en')); }, 0, [l.code, root]);
  const [q, setQ] = useState(''); const [show, setShow] = useState<Show>('all'); const [page, setPage] = useState(0);
  const all = data ?? [], missing = all.filter((w) => !w.value).length;
  const rows = useMemo(() => { const s = q.trim().toLocaleLowerCase(); return all.filter((w) => (show === 'all' || (show === 'missing' ? !w.value : !!w.value)) && (!s || w.key.toLocaleLowerCase().includes(s) || w.ref.toLocaleLowerCase().includes(s) || (w.value ?? '').toLocaleLowerCase().includes(s))); }, [all, q, show]);
  useEffect(() => setPage(0), [q, show]);
  const last = Math.max(0, Math.ceil(rows.length / PER) - 1), shown = rows.slice(page * PER, page * PER + PER);
  const saved = (key: string, value: string | null) => { load(); onChanged(); void key; void value; };
  return <section className="a-card min-w-0 overflow-hidden">
    <div className="flex flex-wrap items-center gap-3 px-5 pb-3 pt-5">
      <div className="min-w-0 flex-1"><h2 className="flex items-center gap-2 text-[16px] font-[650]">{l.name}<span className="font-mono text-[12px] font-[400] text-[var(--subtle)]">{l.code}</span></h2>
        <p className="mt-0.5 text-[13px] text-[var(--muted)]">{data ? tt('admin.languages.of_words_translated', num(all.length), num(all.length - missing)) : tt('common.loading')}</p></div>
      <Button size="sm" variant="soft" onClick={onExport}><Icon icon={Download04Icon} size={14} />JSON</Button>
      <Button size="sm" variant="soft" onClick={onImport}><Icon icon={Upload04Icon} size={14} />{tt('admin.languages.upload')}</Button>
      {!l.default && <Button size="sm" variant="soft" disabled={busy} onClick={onDefault}><Icon icon={StarIcon} size={14} />{tt('common.make_default')}</Button>}
      <Button size="sm" variant="soft" disabled={busy} onClick={onEdit}><Icon icon={PencilEdit02Icon} size={14} />{tt('common.edit')}</Button>
      {!l.default && <Button size="sm" variant="soft" disabled={busy} onClick={onDrop}><Icon icon={Delete02Icon} size={14} />{tt('common.delete')}</Button>}
    </div>
    <div className="flex flex-wrap items-center gap-2 border-b border-[var(--line)] px-5 pb-4"><div className="min-w-[220px] flex-1"><SearchBox value={q} onChange={setQ} label={tt('admin.languages.search_text')} /></div>
      <Pills value={show} onChange={setShow} label={tt('common.show')} options={[['all', tt('admin.languages.all'), all.length], ['missing', tt('admin.languages.missing'), missing], ['done', tt('admin.languages.translated'), all.length - missing]]} /></div>
    {err ? <Failed why={err} retry={load} /> : !data ? <Loading n={6} /> : !rows.length ? <Empty>{q ? tt('admin.languages.no_matching_text') : show === 'missing' ? tt('admin.languages.nothing_missing_everything_is_translated') : tt('admin.languages.no_text')}</Empty> :
      <div className="divide-y divide-[var(--line)]">{shown.map((w) => <Word key={w.key} code={l.code} w={w} onSaved={saved} />)}</div>}
    {rows.length > PER && <div className="border-t border-[var(--line)] px-3 py-2"><Pager page={page} last={last} go={setPage} total={rows.length} per={PER} /></div>}
  </section>;
}

/** One word: the source text above, this language's word in a field. Enter saves, Escape puts it back. */
function Word({ code, w, onSaved }: { code: string; w: W; onSaved: (k: string, v: string | null) => void }) {
  const [v, setV] = useState(w.value ?? ''); const [busy, setBusy] = useState(false); const [ok, setOk] = useState(false);
  useEffect(() => setV(w.value ?? ''), [w.value]);
  const dirty = v !== (w.value ?? '');
  const save = async () => { if (!dirty || busy) return; setBusy(true); try {
      if (v.trim()) await oil(`/translations/${code}`, { method: w.value ? 'PUT' : 'POST', json: { translations: [{ key: w.key, value: v }] } }); else await oil(`/translations/${code}`, { method: 'DELETE', json: { translations: [{ key: w.key }] } });
      setOk(true); setTimeout(() => setOk(false), 1400); onSaved(w.key, v || null); } catch (e) { toast.error(say((e as Error).message)); } setBusy(false); };
  const vars = (w.ref || w.key).match(/\{\d\}/g) ?? [], lost = v.trim() ? vars.filter((x) => !v.includes(x)) : [];
  return <div className={cn('grid gap-2 px-5 py-3.5 transition-colors md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] md:items-center md:gap-5', dirty && 'bg-[color-mix(in_srgb,var(--accent)_5%,transparent)]')}>
    <div className="min-w-0">{w.ref !== w.key && <p className="break-words text-[13px] text-[var(--fg)]/80">{w.ref}</p>}
      <p className={cn('break-all font-mono', w.ref !== w.key ? 'mt-0.5 text-[11px] text-[var(--subtle)]' : 'text-[12px] text-[var(--muted)]')}>{w.key}</p></div>
    <div className="flex min-w-0 items-center gap-2">
      <div className="relative min-w-0 flex-1"><Input value={v} placeholder={tt('admin.languages.not_translated')} aria-label={w.key} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void save(); } if (e.key === 'Escape') setV(w.value ?? ''); }}
        className={cn(!w.value && !v && 'placeholder:text-[var(--red)]/70', lost.length > 0 && 'shadow-[inset_0_0_0_1px_var(--red)]')} />
        {lost.length > 0 && <p className="mt-1 text-[11.5px] text-[var(--red)]">{tt('admin.languages.missing_placeholder', lost.join(' '))}</p>}</div>
      <AnimatePresence mode="popLayout" initial={false}>
        {dirty ? <motion.div key="act" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} className="flex gap-1">
          <button type="button" title={tt('common.undo')} onClick={() => setV(w.value ?? '')} className="grid size-9 place-items-center rounded-[10px] text-[var(--muted)] hover:bg-[var(--hover)]"><Icon icon={Undo02Icon} size={15} /></button>
          <Button size="iconSm" disabled={busy} onClick={save} aria-label={tt('common.save')}><Icon icon={Tick02Icon} size={15} /></Button></motion.div>
        : ok ? <motion.span key="ok" initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} className="grid size-9 place-items-center text-[var(--green)]"><Icon icon={Tick02Icon} size={16} /></motion.span> : null}
      </AnimatePresence></div></div>;
}
