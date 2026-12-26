"use client";
// Notifications on this browser: on or off, and for what. Each phone or computer decides for itself.
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { tt } from '@/i18n';
import { Switch } from '@/components/ui';
import { canPush, pushOff, pushOn, pushState, pushWants, type Can, type Wants } from '@/lib/push';
import { Group, Row, Skel } from './kit';

export function Notifications() {
  const [can, setCan] = useState<Can | null>(null); const [on, setOn] = useState<Wants | null>(null); const [busy, setBusy] = useState(false);
  useEffect(() => { const c = canPush(); if (c !== 'yes') { setCan(c); return; } pushState().then(setOn, () => {}).finally(() => setCan(c)); }, []);
  const run = async (f: () => Promise<Wants | null | void>) => { if (busy) return; setBusy(true); try { setOn((await f()) ?? null); } catch (e) { toast.error((e as Error).message); } setCan(canPush()); setBusy(false); };
  return <Group title={tt('push.notifications')} desc={tt('push.for_this_phone_or_computer')}>
    {!can ? <Skel rows={1} /> : can !== 'yes' ? <p className="text-[14px] leading-relaxed text-[var(--muted)]">{can === 'install' ? tt('push.on_an_iphone_first_add') : can === 'blocked' ? tt('push.your_browser_is_blocking_notifications') : tt('push.this_browser_cant_show_notifications')}</p> : <>
      <Row label={tt('push.notify_me_on_this_device')} hint={tt('push.also_while_the_app_is')}><Switch checked={!!on} disabled={busy} onCheckedChange={(v) => void run(() => (v ? pushOn({ rooms: true, nights: true }) : pushOff()))} /></Row>
      {on && <><Row label={tt('push.when_a_room_opens')} hint={tt('push.a_friend_opens_a_room')}><Switch checked={on.rooms} disabled={busy} onCheckedChange={(rooms) => void run(() => pushWants({ ...on, rooms }))} /></Row>
        <Row label={tt('admin.settings.film_nights')} hint={tt('push.when_one_is_planned_and')}><Switch checked={on.nights} disabled={busy} onCheckedChange={(nights) => void run(() => pushWants({ ...on, nights }))} /></Row></>}
    </>}
  </Group>;
}
