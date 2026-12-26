import { useEffect, useState } from 'react';
import { api } from './utils';

/** What the admin allows right now. Asked again whenever a page needs it, with the last answer shown meanwhile. */
export type Config = { staff?: boolean; registrationOpen: boolean; roomCreationEnabled: boolean; avatarUploads: boolean; announcement: string; roomMaxMembers: number; maxQuality: number; locked: string[]; features: Record<string, boolean>; [k: string]: any };
let last: Config | null = null;
export function useConfig() { const [c, setC] = useState(last); useEffect(() => { let on = true; api<Config>('/config').then((r) => { last = r; if (on) setC(r); }).catch(() => {}); return () => { on = false; }; }, []); return c; }
