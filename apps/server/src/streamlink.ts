// This replica's control sockets to each worker's streaming engine (internal network, shared secret).
import { env } from './env';
import { listWorkers } from './workers';

type Handler = { json: (m: any) => void; bin: (room: string, frame: Uint8Array) => void; reconnected?: (worker: string) => void };
let handler: Handler = { json: () => {}, bin: () => {} };
export const setStreamHandler = (h: Handler) => { handler = h; };
const links = new Map<string, { ws?: WebSocket; url: string; queue: string[]; retry: number; was?: boolean }>();

function open(id: string) {
  const l = links.get(id)!;
  const ws = new WebSocket(l.url.replace(/^http/, 'ws') + '/ctl', { headers: { 'x-worker-secret': env.workerSecret } } as any);
  ws.binaryType = 'arraybuffer';
  l.ws = ws;
  ws.onopen = () => {
    l.retry = 0;
    // The engine forgot this link's peers and fallback viewers when it dropped: queued input/signalling is stale,
    // so it is thrown away and every viewer of this worker negotiates again from scratch.
    if (l.was) { l.queue.length = 0; handler.reconnected?.(id); } else for (const m of l.queue.splice(0)) ws.send(m);
    l.was = true;
  };
  ws.onmessage = (e) => {
    if (typeof e.data === 'string') { try { handler.json({ ...JSON.parse(e.data), worker: id }); } catch {} return; }
    const b = new Uint8Array(e.data as ArrayBuffer);
    handler.bin(new TextDecoder().decode(b.subarray(0, 36)), b.subarray(36));
  };
  ws.onclose = () => { l.ws = undefined; setTimeout(() => open(id), Math.min(10000, 500 * 2 ** l.retry++)); };
  ws.onerror = () => {};
}
export async function syncLinks() {
  for (const w of await listWorkers()) {
    const l = links.get(w.id);
    if (l) { if (l.url !== w.streamerUrl) { l.url = w.streamerUrl; l.retry = 0; l.ws?.close(); } }  // removed and added again at another address
    else if (w.enabled) { links.set(w.id, { url: w.streamerUrl, queue: [], retry: 0 }); open(w.id); }
  }
}
export function toStreamer(worker: string, room: string, m: object) {
  const l = links.get(worker); if (!l) return;
  const s = JSON.stringify({ ...m, room });
  if (l.ws?.readyState === 1) l.ws.send(s); else if (l.queue.length < 200) l.queue.push(s);
}
