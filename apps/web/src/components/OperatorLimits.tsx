import { useEffect, useState } from 'react';
import { api } from '@/lib/utils';

export type Locks = { quality?: number; fps?: number; codec?: string; viewport?: string; viewW?: number; viewH?: number };
export function useLocks() { const [l, setL] = useState<Locks | null>(null); useEffect(() => { api<{ locks?: Locks }>('/config').then((c) => setL(c.locks || {})).catch(() => setL({})); }, []); return l; }
