"use client";
import { useRef, useState, useEffect } from 'react';
import { toast } from 'sonner';
import { LANGS, locale, percent, setLang, tt } from '@/i18n';
import { useLocks } from '@/components/OperatorLimits';
import { Select, Switch } from '@/components/ui';
import { Swap } from '@/components/Motion';
import { qualityOptions, useBilling } from '@/lib/billing';
import { api, setTheme } from '@/lib/utils';
import { Group, PageHead, Row, Skel, useApi } from './kit';
import { Notifications } from './Notifications';

export default function Preferences() {
  const { data: prefs, set } = useApi<any>('/me/preferences'); const locks = useLocks(); const { billing } = useBilling();
  // Saves run one after another; a failure rolls back only its own fields.
  const chain = useRef(Promise.resolve()); const ref = useRef<any>(null); ref.current = prefs;
  const save = (p: any) => { const before = Object.fromEntries(Object.keys(p).map((k) => [k, ref.current?.[k]])); set({ ...ref.current, ...p }); if (p.theme) setTheme(p.theme);
    chain.current = chain.current.then(async () => { const { userId, updatedAt, ...body } = { ...ref.current, ...p };
      try { await api('/me/preferences', { method: 'PUT', json: body }); toast.success(tt('settings.preferences.preference_saved'), { id: 'pref' }); }
      catch (e) { set({ ...ref.current, ...before }); if (p.theme) setTheme(before.theme); toast.error((e as Error).message); } }); };
  return <>
    <PageHead title={tt('common.preferences')} desc={tt('settings.preferences.changes_are_saved_right_away')} />
    <Group title={tt('settings.preferences.language')}>
      <Row label={tt('settings.preferences.app_language')} hint={tt('settings.preferences.the_site_and_the_app')}><Select className="w-48" value={locale} onChange={(v) => void setLang(v)} options={LANGS} /></Row>
    </Group>
    <Notifications />
    <Group title={tt('common.rooms')} desc={tt('settings.preferences.used_when_opening_a_new')}>
      {!prefs ? <Skel rows={4} /> : <>
        {!locks?.quality && <Row label={tt('settings.preferences.default_quality')}><Select className="w-48" value={prefs.defaultQuality} onChange={(v) => save({ defaultQuality: +v })} options={qualityOptions(billing?.plan === 'free' ? billing.plans.free.maxQuality : undefined, billing?.plans.premium.maxQuality)} /></Row>}
        {!locks?.viewport && <Row label={tt('settings.preferences.default_screen')}><Select className="w-48" value={prefs.defaultViewport} onChange={(v) => save({ defaultViewport: v })} options={[['desktop', tt('common.desktop')], ['mobile', tt('common.mobile')]]} /></Row>}
        <Row label={tt('settings.preferences.start_with_the_chat_panel')}><Switch checked={prefs.chatPanelOpen} onCheckedChange={(v) => save({ chatPanelOpen: v })} /></Row>
      </>}
    </Group>
    <Group title={tt('settings.preferences.playback')} desc={tt('settings.preferences.applied_when_you_join_a')}>
      {!prefs ? <Skel rows={2} /> : <>
        <Row label={tt('settings.preferences.starting_volume')}><Volume value={prefs.defaultVolume ?? 100} onSave={(v) => save({ defaultVolume: v })} /></Row>
        <Row label={tt('settings.preferences.enter_rooms_muted')}><Switch checked={!!prefs.startMuted} onCheckedChange={(v) => save({ startMuted: v })} /></Row>
      </>}
    </Group>
  </>;
}

/** Saves once on release, with the live value rolling beside it. */
function Volume({ value, onSave }: { value: number; onSave: (v: number) => void }) {
  const [v, setV] = useState(value); useEffect(() => setV(value), [value]); const commit = () => { if (v !== value) onSave(v); };
  return <div className="flex items-center gap-3"><input type="range" min={0} max={100} step={5} value={v} aria-label={tt('settings.preferences.starting_volume')} aria-valuetext={percent(v)} onChange={(e) => setV(+e.target.value)} onPointerUp={commit} onKeyUp={commit} onBlur={commit} className="w-44 accent-[#4F97C8]" />
    <Swap k={v} className="w-11 justify-end text-right text-[14px] tabular-nums text-[var(--muted)]">{percent(v)}</Swap></div>;
}
