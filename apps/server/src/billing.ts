// Subscriptions through Polar (merchant of record: Polar takes the payment, handles tax and holds the card details). Each Polar
// product is linked to a role in the panel; a paid subscription to it gives the account that role. This server keeps only the
// Polar customer and subscription ids, the product, the status and the period end, in user_plans. A role turns on and off only
// from a webhook whose signature checks out, never from the browser's return to success_url.
import { msg } from './langs';
import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { and, desc, eq, inArray, isNotNull, isNull, lt, or, sql } from 'drizzle-orm';
import { db, schema } from './db';
import { env } from './env';
import { open, seal } from './seal';
import { getSettings, onForget, type Settings } from './settings';
import { allRoles, limitsFor, planOf, type Limits, type Plan, type Role } from './plans';
import { planChanged } from './sessions';
import { usageOf } from './usage';

export class BillingError extends Error { constructor(public status: number, msg: string) { super(msg); } }

// ---------- connection settings ----------
// Set in the panel or in .env; a value saved in the panel wins. The token and the webhook secret are stored sealed (seal.ts)
// and never leave the server: the panel only learns whether they are set, where from, and the token's last four characters.
const KEYS = { token: 'polar.token', webhookSecret: 'polar.webhookSecret', productId: 'polar.productId', server: 'polar.server', webhookUrl: 'polar.webhookUrl' } as const;
type Field = keyof typeof KEYS; type Src = 'panel' | 'env' | null;
export type PolarCfg = { token: string; webhookSecret: string; productId: string; sandbox: boolean; api: string; webhookUrl: string; from: Record<Field, Src> };
let cfgCache: { at: number; v: PolarCfg } | null = null;
onForget(() => { cfgCache = null; });  // a change on any replica reaches every replica through the settings channel
export async function polarCfg(): Promise<PolarCfg> {
  if (cfgCache && Date.now() - cfgCache.at < 10_000) return cfgCache.v;
  const rows = await db.select().from(schema.systemSettings).where(inArray(schema.systemSettings.key, Object.values(KEYS)));
  const m = new Map(rows.map((r) => [r.key, r.value]));
  const secret = (k: string) => { const v = m.get(k); if (typeof v !== 'string') return null; try { return open(v); } catch { console.error('[billing] a stored Polar secret cannot be decrypted (DATA_KEY changed?)'); return null; } };
  const plain = (k: string) => { const v = m.get(k); return typeof v === 'string' ? v : null; };
  const pick = (panel: string | null, envv: string) => (panel !== null ? [panel, 'panel'] : envv ? [envv, 'env'] : ['', null]) as [string, Src];
  const [token, ft] = pick(secret(KEYS.token), env.polar.token), [webhookSecret, fw] = pick(secret(KEYS.webhookSecret), env.polar.webhookSecret), [productId, fp] = pick(plain(KEYS.productId), env.polar.productId);
  const srv = plain(KEYS.server), sandbox = srv ? srv !== 'production' : env.polar.sandbox;
  // The webhook goes to PUBLIC_URL unless the panel names another address (a tunnel while developing, a separate host).
  const hook = plain(KEYS.webhookUrl);
  const v: PolarCfg = { token, webhookSecret, productId, sandbox, api: sandbox ? 'https://sandbox-api.polar.sh' : 'https://api.polar.sh', webhookUrl: hook || `${env.apiUrl}/api/billing/webhook`, from: { token: ft, webhookSecret: fw, productId: fp, server: srv ? 'panel' : process.env.POLAR_SERVER ? 'env' : null, webhookUrl: hook ? 'panel' : null } };
  cfgCache = { at: Date.now(), v }; return v;
}
/** Roles on sale as plans, in role order. A product may give several roles: it is sold under the first of them, and the
 *  others come with it as extras (an "Early Subscriber" badge, say), never offered as plans of their own.
 *  polar.productId is read only by migrate.ts now, which moved it onto the Premium role. */
const sold = (roles: Role[]) => { const seen = new Set<string>();
  return roles.filter((r) => { const own = r.products.some((p) => !seen.has(p)); r.products.forEach((p) => seen.add(p)); return own; }); };
const ready = (c: PolarCfg, sc: Scopes | null, roles: Role[]) => !!(c.token && c.webhookSecret && sold(roles).length) && sc?.['checkouts:write'] !== false;
export const billingEnabled = async () => { const c = await polarCfg(); return ready(c, c.token ? await scopesOf(c) : null, await allRoles()); };

/** Whether a role somebody can buy right now lets its holders pick the server region. */
export const regionOnSale = async () => { if (!(await billingEnabled())) return false; const [roles, st] = await Promise.all([allRoles(), getSettings()]); return sold(roles).some((r) => limitsFor([r.id], st, roles).s.regionChoice); };

// ---------- what the token may do ----------
// Polar has no way to list an organization token's scopes, so each one is tried with a request that changes nothing: a read
// lists one item, a write sends an empty body. Polar checks the scope before the body, so a missing scope answers 403 and a
// granted one 422 (fields missing) or 404 (made-up id). The panel shows only what the token allows.
export const SCOPES = ['organizations:read', 'products:read', 'products:write', 'webhooks:read', 'webhooks:write', 'metrics:read', 'subscriptions:read', 'subscriptions:write', 'checkouts:write', 'customer_sessions:write', 'orders:read', 'customers:read'] as const;
export type Scopes = Record<(typeof SCOPES)[number], boolean>;
const PROBE: Record<(typeof SCOPES)[number], [string, () => string, object?]> = {
  'organizations:read': ['GET', () => '/v1/organizations/?limit=1'], 'products:read': ['GET', () => '/v1/products/?limit=1'], 'products:write': ['POST', () => '/v1/products/', {}],
  'webhooks:read': ['GET', () => '/v1/webhooks/endpoints?limit=1'], 'webhooks:write': ['POST', () => '/v1/webhooks/endpoints', {}], 'metrics:read': ['GET', () => '/v1/metrics/limits'],
  'subscriptions:read': ['GET', () => '/v1/subscriptions/?limit=1'], 'subscriptions:write': ['PATCH', () => `/v1/subscriptions/${randomUUID()}`, {}],
  'checkouts:write': ['POST', () => '/v1/checkouts/', {}], 'customer_sessions:write': ['POST', () => '/v1/customer-sessions/', {}],
  'orders:read': ['GET', () => '/v1/orders/?limit=1'], 'customers:read': ['GET', () => '/v1/customers/?limit=1'] };
const scopeCache = new Map<string, { at: number; v: Scopes | null }>(); const probing = new Map<string, Promise<Scopes | null>>();
/** The token's scopes, tried at most every ten minutes per token. null: Polar could not be asked (the panel then hides nothing). */
export async function scopesOf(c: PolarCfg, fresh = false): Promise<Scopes | null> {
  if (!c.token) return null; const id = `${c.api}|${c.token}`, hit = scopeCache.get(id);
  if (hit && !fresh && Date.now() - hit.at < (hit.v ? 600_000 : 60_000)) return hit.v;
  const busy = probing.get(id); if (busy) return busy;  // many requests at once share one round of probes
  const p = probe(c, id).finally(() => probing.delete(id)); probing.set(id, p); return p;
}
async function probe(c: PolarCfg, id: string): Promise<Scopes | null> {
  const codes = await Promise.all(SCOPES.map(async (k) => { const [m, path, body] = PROBE[k];
    try { const r = await fetch(`${c.api}${path()}`, { method: m, body: body && JSON.stringify(body), signal: AbortSignal.timeout(10_000), headers: { authorization: `Bearer ${c.token}`, 'content-type': 'application/json', 'polar-version': process.env.POLAR_API_VERSION || '2026-10' } }); await r.body?.cancel(); return r.status; } catch { return 0; } }));
  const v = codes.some((x) => x === 0 || x >= 500 || x === 429) ? null : codes.every((x) => x === 401) ? Object.fromEntries(SCOPES.map((k) => [k, false])) as Scopes
    : Object.fromEntries(SCOPES.map((k, i) => [k, codes[i] !== 401 && codes[i] !== 403])) as Scopes;
  scopeCache.clear(); scopeCache.set(id, { at: Date.now(), v }); return v;  // one token at a time: an old token's answer never lingers
}
/** For the menu: whether the revenue page can show anything. Uses the cached answer when there is one. */
/** Products taken off sale from the panel: still give their roles to those who hold them, but are not offered or bought. */
const HIDDEN = 'polar.hiddenProducts';
let hiddenCache: { at: number; v: Set<string> } | null = null;
onForget(() => { hiddenCache = null; });
export async function hiddenProducts(): Promise<Set<string>> {
  if (hiddenCache && Date.now() - hiddenCache.at < 10_000) return hiddenCache.v;
  const [row] = await db.select().from(schema.systemSettings).where(eq(schema.systemSettings.key, HIDDEN));
  const v = new Set(Array.isArray(row?.value) ? (row!.value as unknown[]).filter((x): x is string => typeof x === 'string') : []); hiddenCache = { at: Date.now(), v }; return v;
}
export async function setListed(productId: string, on: boolean, by: string) {
  if (!VALID.productId.test(productId)) throw new BillingError(400, 'common.invalid_product_id');
  const h = new Set(await hiddenProducts()); if (on) h.delete(productId); else h.add(productId);
  const value = [...h];
  await db.insert(schema.systemSettings).values({ key: HIDDEN, value, updatedBy: by }).onConflictDoUpdate({ target: schema.systemSettings.key, set: { value, updatedAt: new Date(), updatedBy: by } });
  hiddenCache = null; plansCache = null; const { redis } = await import('./redis'); await redis.publish('ow:settings', '1');
  return { id: productId, listed: on };
}
export async function canSeeRevenue() { const c = await polarCfg(); return !!c.token && (await scopesOf(c))?.['metrics:read'] !== false; }

export type CfgPatch = Partial<Record<Field, string | null>>;
const VALID: Record<Field, RegExp> = { token: /^polar_[a-z]{2,8}_[A-Za-z0-9_-]{16,256}$/, webhookSecret: /^\S{8,300}$/, productId: /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, server: /^(sandbox|production)$/, webhookUrl: /^https:\/\/[a-z0-9.-]+(:\d+)?\/api\/billing\/webhook$/i };
/** Save what the panel sent. null removes the panel's value, so the .env value applies again. Returns the fields that changed. */
export async function setPolarCfg(patch: CfgPatch, by: string) {
  const todo = Object.entries(patch).filter(([k]) => k in KEYS) as [Field, string | null][];
  for (const [k, v] of todo) if (v !== null && !VALID[k].test(v.trim())) throw new BillingError(400, k === 'token' ? 'server.this_does_not_look_like' : k === 'productId' ? 'common.invalid_product_id' : k === 'server' ? 'server.invalid_environment' : k === 'webhookUrl' ? 'server.the_webhook_address_must_start' : 'server.invalid_signing_secret');
  await db.transaction(async (tx) => {
    for (const [k, v] of todo) {
      if (v === null) { await tx.delete(schema.systemSettings).where(eq(schema.systemSettings.key, KEYS[k])); continue; }
      const value = k === 'token' || k === 'webhookSecret' ? seal(v.trim()) : v.trim();
      await tx.insert(schema.systemSettings).values({ key: KEYS[k], value, updatedBy: by }).onConflictDoUpdate({ target: schema.systemSettings.key, set: { value, updatedAt: new Date(), updatedBy: by } });
    }
  });
  const { redis } = await import('./redis'); cfgCache = null; await redis.publish('ow:settings', '1');
  return todo.map(([k]) => k);
}

/** One Polar request. `admin` keeps Polar's own explanation, for the panel; customers get a plain sentence. */
async function polar<T>(method: string, path: string, body?: object, o: { admin?: boolean; cfg?: PolarCfg; bearer?: string; explain?: (status: number, text: string) => string | undefined } = {}): Promise<T> {
  const c = o.cfg ?? (await polarCfg()); if (!c.token) throw new BillingError(409, 'server.the_polar_access_token_is');
  let r: Response;
  try {
    r = await fetch(`${c.api}${path}`, { method, body: body && JSON.stringify(body), signal: AbortSignal.timeout(15_000),
      headers: { authorization: `Bearer ${o.bearer ?? c.token}`, 'content-type': 'application/json', 'polar-version': process.env.POLAR_API_VERSION || '2026-10' } });
  } catch (e) { console.warn('[billing] polar unreachable', (e as Error).message); throw new BillingError(502, 'server.could_not_reach_the_payment'); }
  if (!r.ok) {
    const text = (await r.text()).slice(0, 600); console.warn('[billing] polar', method, path, r.status, text.slice(0, 300));
    const told = o.explain?.(r.status, text); if (told) throw new BillingError(r.status >= 500 ? 502 : r.status, told);
    if (!o.admin) throw new BillingError(r.status === 404 ? 404 : 502, 'server.the_payment_provider_refused_the');
    let detail = ''; try { const j = JSON.parse(text); detail = typeof j.detail === 'string' ? j.detail : Array.isArray(j.detail) ? j.detail.map((d: any) => `${(d.loc ?? []).slice(1).join('.')}: ${d.msg}`).join('; ') : j.error ?? ''; } catch { detail = text.slice(0, 200); }
    throw new BillingError(r.status, r.status === 401 ? 'server.the_polar_token_is_invalid'
      : r.status === 403 ? msg(detail ? 'server.polar_forbidden_detail' : 'server.polar_forbidden', detail) : r.status === 404 ? 'server.not_found_in_polar' : msg('server.polar_refused', r.status, detail ? `: ${detail}` : ''));
  }
  return (r.status === 204 ? null : await r.json()) as T;
}

const rowOf = async (uid: string) => (await db.select().from(schema.userPlans).where(eq(schema.userPlans.userId, uid)))[0];
const PAID = new Set(['active', 'trialing', 'past_due']);

/** Limits as rooms really get them: a value fixed for every room replaces the limit, so the comparison never promises what
 *  no role can have. `s` (every setting) stays on the server. */
const shown = ({ s, ...l }: Limits) => ({ ...l, maxQuality: s.lockQuality ? Math.min(s.lockQuality, s.maxQuality) : l.maxQuality, maxFps: s.lockFps ? Math.min(s.lockFps, s.maxFps) : l.maxFps });
/** What the subscription section shows: the account's roles and limits, what each role on sale gives, and the subscription
 *  as Polar last reported it. `plans` keeps the older shape for the room screens: without roles, and with every role on sale. */
export async function billingOf(uid: string) {
  const [r, st, c, roles, mine] = await Promise.all([rowOf(uid), getSettings(), polarCfg(), allRoles(), planOf(uid)]); const sc = c.token ? await scopesOf(c) : null; const on = ready(c, sc, roles);
  const lim = limitsFor(mine, st, roles), offers = sold(roles).map((x) => ({ id: x.id, name: x.name, color: x.color, limits: shown(limitsFor([x.id], st, roles)), owned: !!r?.productId && x.products.includes(r.productId) }));
  // the plan is what can be bought: staff roles and roles nobody sells are not part of its name
  const sellable = new Set(roles.filter((x) => x.products.length && !x.perms?.length && !x.system).map((x) => x.id));
  return { plan: lim.plan, roles: lim.roles, planRoles: lim.roles.filter((x) => sellable.has(x.id)), mine: shown(lim), offers, enabled: on, portal: on && sc?.['customer_sessions:write'] !== false, sandbox: c.sandbox, manual: null,
    plans: { free: shown(limitsFor(roles.filter((x) => x.base).map((x) => x.id), st, roles)), premium: shown(limitsFor((on ? sold(roles).map((x) => x.id) : []).concat(mine), st, roles)) },  // nothing for sale: nothing above your own
    subscription: r?.subscriptionId ? { status: r.status, periodEnd: r.periodEnd, cancelAtPeriodEnd: r.cancelAtPeriodEnd,
      graceUntil: r.status === 'past_due' && r.pastDueSince ? new Date(+r.pastDueSince + st.pastDueGraceDays * 86_400_000) : null } : null,
    customer: !!r?.customerId, usage: await usageOf(uid) };
}

/** A Polar checkout for a role's product, tied to this account by external_customer_id (the account id, nothing else).
 *  With a product: only that one (the cycle picked on the plans page); without: all of the role's. Without a role: the first on sale. */
export async function checkout(user: { id: string; email: string; name: string }, roleId?: string, productId?: string) {
  const c = await polarCfg(); if (!(await billingEnabled())) throw new BillingError(503, 'server.payments_are_not_set_up');
  const roles = sold(await allRoles()), role = productId ? roles.find((x) => x.products.includes(productId)) : roleId ? roles.find((x) => x.id === roleId) : roles[0]; if (!role) throw new BillingError(404, 'server.this_role_cannot_be_bought');
  const r = await rowOf(user.id);
  if (r?.subscriptionId && PAID.has(r.status ?? '')) throw new BillingError(409, 'server.you_already_have_a_subscription');
  const h = await hiddenProducts(), on = role.products.filter((p) => !h.has(p) && (!productId || p === productId)); if (!on.length) throw new BillingError(404, 'server.this_role_isnt_on_sale');
  const co = await polar<{ url: string }>('POST', '/v1/checkouts/', { products: on, external_customer_id: user.id, customer_email: user.email, customer_name: user.name,
    success_url: `${env.publicUrl}/settings/subscription?billing=done`, return_url: `${env.publicUrl}/settings/subscription`, metadata: { uid: user.id } }, { cfg: c });
  return { url: co.url };
}

/** Polar's customer portal (cancel, card, invoices), for an account that has paid before. */
export async function portal(uid: string) {
  if (!(await billingEnabled())) throw new BillingError(503, 'server.payments_are_not_set_up');
  const r = await rowOf(uid); if (!r?.customerId) throw new BillingError(404, 'server.this_account_has_no_subscription');
  const s = await polar<{ customer_portal_url: string }>('POST', '/v1/customer-sessions/', { customer_id: r.customerId, return_url: `${env.publicUrl}/settings/subscription` });
  return { url: s.customer_portal_url };
}

/** Account deleted: its subscription ends now, so nobody keeps paying for an account that is gone. */
export async function revokeFor(uid: string) {
  const r = await rowOf(uid); if (!(await billingEnabled()) || !r?.subscriptionId || r.status === 'revoked') return;
  await polar('DELETE', `/v1/subscriptions/${encodeURIComponent(r.subscriptionId)}`).catch((e) => console.warn('[billing] revoke on delete failed', uid, (e as Error).message));
}

// ---------- webhook (Standard Webhooks: webhook-id, webhook-timestamp, webhook-signature "v1,<base64>") ----------
/** HMAC keys to try. A Standard Webhooks secret is base64 after "whsec_"; Polar's older endpoints sign with the UTF-8 bytes
 *  of the whole "whsec_…" string. Both are accepted, as Polar's own SDK does. */
function keys(secret: string) {
  const out: Buffer[] = [];
  if (secret.startsWith('whsec_')) { const b = Buffer.from(secret.slice(6), 'base64'); if (b.length) out.push(b); }
  out.push(Buffer.from(secret, 'utf8'));
  return out;
}
export function verifySignature(secret: string, id: string, ts: string, body: string, header: string, now = Date.now()) {
  if (!id || !/^\d{1,12}$/.test(ts) || Math.abs(now / 1000 - Number(ts)) > 300) return false;  // 5 minutes, as Polar documents: no replays
  const given = header.split(' ').map((p) => p.split(',')).filter(([v, s]) => v === 'v1' && s).map(([, s]) => Buffer.from(s, 'base64'));
  const content = `${id}.${ts}.${body}`;
  return keys(secret).some((k) => { const want = createHmac('sha256', k).update(content).digest(); return given.some((g) => g.length === want.length && timingSafeEqual(g, want)); });
}

type SubEvent = { type: string; timestamp?: string; data: { id: string; status: string; product_id: string; customer_id: string; current_period_end?: string | null;
  cancel_at_period_end?: boolean; customer?: { external_id?: string | null }; metadata?: Record<string, unknown> } };

export async function polarWebhook(req: Request): Promise<Response> {
  const res = (status: number, msg = '') => new Response(msg, { status });
  const c = await polarCfg(); if (!c.webhookSecret) return res(503, 'payments not configured');
  const body = await req.text(); const h = req.headers;
  const id = h.get('webhook-id') ?? '';
  if (!verifySignature(c.webhookSecret, id, h.get('webhook-timestamp') ?? '', body, h.get('webhook-signature') ?? '')) return res(403, 'bad signature');
  let ev: SubEvent; try { ev = JSON.parse(body); } catch { return res(400, 'bad json'); }
  try { return res(200, (await processEvent(id, ev)) ? 'ok' : 'duplicate'); } catch { return res(500, 'retry'); }
}

/** Record and apply one delivery in one transaction, keyed by its id: Polar's retries apply it once, and a crash halfway rolls
 *  both back, so the retry finds nothing applied and applies it then. False: it was applied before. Throws when it fails,
 *  after storing why (the panel shows it, and Polar's retry or the panel's button applies it later). */
async function processEvent(id: string, ev: SubEvent, c?: PolarCfg): Promise<boolean> {
  let changed: { uid: string; was: Plan } | null = null, dup = false;
  try {
    await db.transaction(async (tx) => {
      const [fresh] = await tx.insert(schema.billingEvents).values({ eventId: id, type: ev?.type ?? null, payload: ev as any }).onConflictDoNothing().returning({ id: schema.billingEvents.eventId });
      if (!fresh) { const [old] = await tx.select().from(schema.billingEvents).where(eq(schema.billingEvents.eventId, id)).for('update'); if (old?.processedAt) { dup = true; return; } }
      changed = await apply(ev, tx, c ?? (await polarCfg()));
      await tx.update(schema.billingEvents).set({ processedAt: new Date(), error: null }).where(eq(schema.billingEvents.eventId, id));
    });
  } catch (e) {
    const msg = (e as Error).message.slice(0, 500); console.warn('[billing] webhook failed', id, msg);
    await db.insert(schema.billingEvents).values({ eventId: id, type: ev?.type ?? null, payload: ev as any, error: msg }).onConflictDoUpdate({ target: schema.billingEvents.eventId, set: { error: msg } }).catch(() => {});
    throw e;
  }
  if (dup) return false;
  const ch = changed as { uid: string; was: Plan } | null;
  if (ch) await planChanged(ch.uid, ch.was).catch((e) => console.warn('[billing] plan change', (e as Error).message));  // forgets the cached plan everywhere, gives the owner's rooms their new limits
  return true;
}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
async function apply(ev: SubEvent, tx: Tx, c: PolarCfg): Promise<{ uid: string; was: Plan } | null> {
  if (!ev?.type?.startsWith('subscription.') || !ev.data?.id) return null;
  const d = ev.data, roles = await allRoles();
  const uid = d.customer?.external_id ?? (typeof d.metadata?.uid === 'string' ? d.metadata.uid : null); if (!uid) return null;
  const [u] = await tx.select({ id: schema.user.id }).from(schema.user).where(eq(schema.user.id, uid)); if (!u) return null;  // account deleted meanwhile
  const at = ev.timestamp ? new Date(ev.timestamp) : new Date(), status = ev.type === 'subscription.revoked' ? 'revoked' : String(d.status);
  const [cur] = await tx.select().from(schema.userPlans).where(eq(schema.userPlans.userId, uid)).for('update');
  // Deliveries can arrive out of order: an older event for the same subscription never overwrites a newer one, and the end
  // of an old subscription never overwrites a newer one that is paid.
  if (cur?.subscriptionId === d.id && cur.eventAt && +cur.eventAt > +at) return null;
  if (cur?.subscriptionId && cur.subscriptionId !== d.id && PAID.has(cur.status ?? '') && !PAID.has(status)) return null;
  // Another product of the same organization, that no role gives: not ours, unless it is the subscription this account has.
  if (!roles.some((x) => x.products.includes(d.product_id)) && cur?.subscriptionId !== d.id) return null;
  const was = await planOf(uid);
  // The grace period runs from the first failed payment, not from each retry's event.
  const pastDueSince = status === 'past_due' ? (cur?.status === 'past_due' && cur.pastDueSince ? cur.pastDueSince : at) : null;
  const v = { customerId: d.customer_id, subscriptionId: d.id, productId: d.product_id ?? cur?.productId ?? null, status, pastDueSince, periodEnd: d.current_period_end ? new Date(d.current_period_end) : null, cancelAtPeriodEnd: !!d.cancel_at_period_end, eventAt: at, updatedAt: new Date() };
  await tx.insert(schema.userPlans).values({ userId: uid, ...v }).onConflictDoUpdate({ target: schema.userPlans.userId, set: v });
  console.log(`[billing] ${ev.type} ${d.id}: ${status}`);
  return { uid, was };
}


// ---------- admin panel ----------
/** Polar must reach the webhook from the internet: an https address that is not this machine. */
const reachable = (url: string) => { try { const u = new URL(url); return u.protocol === 'https:' && !/^(localhost|127\.|10\.|192\.168\.|\[::1\])|\.(localhost|local|test|internal)$/i.test(u.hostname); } catch { return false; } };
export const SUB_EVENTS = ['subscription.created', 'subscription.updated', 'subscription.active', 'subscription.canceled', 'subscription.uncanceled', 'subscription.revoked', 'subscription.past_due'];
const UP = schema.userPlans;

/** Everything the payments page needs from this server, without calling Polar (that is check()). */
export async function adminBilling() {
  const [c, st, roles] = await Promise.all([polarCfg(), getSettings(), allRoles()]); const grace = st.pastDueGraceDays;
  const [counts] = (await db.execute(sql`select
      count(*) filter (where status in ('active', 'trialing') and not cancel_at_period_end)::int as active,
      count(*) filter (where status in ('active', 'trialing') and cancel_at_period_end)::int as canceling,
      count(*) filter (where status = 'past_due' and past_due_since > now() - make_interval(days => ${grace}))::int as grace,
      count(*) filter (where status = 'past_due' and past_due_since <= now() - make_interval(days => ${grace}))::int as lapsed,
      (select count(distinct user_id) from user_roles where expires_at is null or expires_at > now())::int as manual,
      count(*) filter (where status in ('revoked', 'canceled'))::int as ended
    from user_plans where subscription_id is not null`)) as any as any[];
  const [ev] = (await db.execute(sql`select max(received_at) as last, count(*) filter (where processed_at is null and error is not null)::int as failed, count(*) filter (where received_at > now() - interval '30 days')::int as month from billing_events`)) as any as any[];
  const [saved] = await Promise.all([db.select({ k: schema.systemSettings.key, at: schema.systemSettings.updatedAt, by: schema.user.name }).from(schema.systemSettings).leftJoin(schema.user, eq(schema.user.id, schema.systemSettings.updatedBy)).where(inArray(schema.systemSettings.key, Object.values(KEYS)))]);
  const when = Object.fromEntries(Object.entries(KEYS).map(([f, k]) => { const s = saved.find((x) => x.k === k); return [f, s ? { at: s.at, by: s.by } : null]; }));
  const scopes = c.token ? await scopesOf(c) : null;
  return { enabled: ready(c, scopes, roles), roles: roles.filter((r) => !r.base && !r.system && !r.perms.length).map((r) => ({ id: r.id, name: r.name, color: r.color, badge: r.badge, products: r.products })), scopes, sandbox: c.sandbox, webhookUrl: c.webhookUrl, webhookCustom: c.from.webhookUrl === 'panel', defaultWebhookUrl: `${env.publicUrl}/api/billing/webhook`, reachable: reachable(c.webhookUrl), dashboard: c.sandbox ? 'https://sandbox.polar.sh/dashboard' : 'https://polar.sh/dashboard',
    token: { set: !!c.token, from: c.from.token, hint: c.token ? `…${c.token.slice(-4)}` : null, saved: when.token }, webhookSecret: { set: !!c.webhookSecret, from: c.from.webhookSecret, saved: when.webhookSecret },
    productId: { value: c.productId || null, from: c.from.productId, saved: when.productId }, server: { from: c.from.server, saved: when.server },
    counts, events: { last: ev?.last ?? null, failed: ev?.failed ?? 0, month: ev?.month ?? 0 } };
}

type Price = { amount_type: string; price_amount?: number; price_currency?: string; is_archived?: boolean };
type Product = { id: string; name: string; description: string | null; is_recurring: boolean; recurring_interval: string | null; recurring_interval_count?: number; is_archived: boolean; prices: Price[] };
const productView = (p: Product) => { const f = p.prices?.find((x) => x.amount_type === 'fixed' && !x.is_archived);
  return { id: p.id, name: p.name, interval: p.recurring_interval, every: p.recurring_interval_count ?? 1, archived: p.is_archived, price: f ? { amount: f.price_amount ?? 0, currency: (f.price_currency ?? 'usd').toLowerCase() } : null, other: !f && p.prices?.length ? p.prices[0].amount_type : null }; };

/** Try the connection the way checkout and the webhook use it, one line per part, each with what to do when it fails. */
export async function check() {
  const c = await polarCfg(); type R = { key: string; ok: boolean; text: string };
  const out: R[] = []; const err = (e: unknown) => (e as Error).message;
  if (!c.token) return { results: [{ key: 'token', ok: false, text: 'server.the_access_token_is_not' }] as R[], scopes: null };
  const scopes = await scopesOf(c, true);
  if (scopes && !scopes['checkouts:write']) out.push({ key: 'checkout', ok: false, text: 'server.polar_no_checkouts_write' });
  if (scopes && !scopes['customer_sessions:write']) out.push({ key: 'portal', ok: false, text: 'server.polar_no_sessions_write' });
  if (scopes && (!scopes['orders:read'] || !scopes['customers:read'])) out.push({ key: 'account', ok: false, text: 'server.polar_no_orders_read' });
  if (scopes && !scopes['subscriptions:write']) out.push({ key: 'revoke', ok: false, text: 'server.polar_no_subscriptions_write' });
  const links = sold(await allRoles()).flatMap((r) => r.products.map((p) => [r, p] as const));
  const [org, prods, hooks] = await Promise.allSettled([
    polar<{ items: { name: string; slug: string }[] }>('GET', '/v1/organizations/?limit=1', undefined, { admin: true, cfg: c }),
    links.length ? Promise.allSettled(links.map(([, p]) => polar<Product>('GET', `/v1/products/${encodeURIComponent(p)}`, undefined, { admin: true, cfg: c }))) : Promise.reject(new Error('server.polar_no_products_linked')),
    scopes?.['webhooks:read'] === false ? Promise.reject(new Error('server.polar_no_webhooks_read')) : polar<{ items: { url: string; secret: string; enabled: boolean; events: string[] }[] }>('GET', '/v1/webhooks/endpoints?limit=100', undefined, { admin: true, cfg: c })]);
  out.push(org.status === 'fulfilled' ? { key: 'token', ok: true, text: org.value.items[0] ? msg('server.polar_token_works_org', `${org.value.items[0].name} (${org.value.items[0].slug})`) : 'server.polar_token_works' } : { key: 'token', ok: false, text: err(org.reason) });
  if (prods.status === 'fulfilled') prods.value.forEach((res, i) => { const role = links[i][0].name;
    if (res.status === 'rejected') { out.push({ key: 'product', ok: false, text: `${role}: ${err(res.reason)}` }); return; }
    const p = productView(res.value);
    out.push(p.archived ? { key: 'product', ok: false, text: msg('server.polar_product_archived', role, p.name) } : !res.value.is_recurring ? { key: 'product', ok: false, text: msg('server.polar_product_one_time', role, p.name) } : { key: 'product', ok: true, text: msg('server.polar_product_on_sale', role, p.name) });
  });
  else out.push({ key: 'product', ok: false, text: err(prods.reason) });
  if (hooks.status === 'fulfilled') {
    const mine = hooks.value.items.find((h) => h.url === c.webhookUrl);
    if (!mine) out.push({ key: 'webhook', ok: false, text: msg('server.polar_no_webhook', c.webhookUrl) });
    else if (!mine.enabled) out.push({ key: 'webhook', ok: false, text: 'server.the_webhook_is_turned_off' });
    else if (c.webhookSecret && mine.secret && mine.secret !== c.webhookSecret) out.push({ key: 'webhook', ok: false, text: 'server.polars_signing_secret_differs_from' });  // Polar shows the secret only once, so this rarely applies
    else { const miss = ['subscription.active', 'subscription.canceled', 'subscription.revoked', 'subscription.updated'].filter((e) => !mine.events.includes(e));
      out.push(miss.length ? { key: 'webhook', ok: false, text: msg('server.polar_webhook_missing_events', miss.join(', ')) } : { key: 'webhook', ok: true, text: 'server.webhook_connected_and_sending_subscription' }); }
  } else out.push({ key: 'webhook', ok: false, text: err(hooks.reason) });
  if (!c.webhookSecret) out.push({ key: 'secret', ok: false, text: 'server.the_signing_secret_is_not' });
  if (!reachable(c.webhookUrl)) out.push({ key: 'url', ok: false, text: msg('server.polar_webhook_unreachable', c.webhookUrl) });
  return { results: out, scopes };
}

export async function products() {
  const [r, h] = await Promise.all([polar<{ items: Product[] }>('GET', '/v1/products/?is_recurring=true&is_archived=false&limit=100', undefined, { admin: true }), hiddenProducts()]);
  return r.items.map((p) => ({ ...productView(p), listed: !h.has(p.id) }));
}
/** A monthly or yearly subscription at a fixed price. With a role, buying it gives that role (roles.updateRole links it). */
export async function createProduct(b: { name: string; amount: number; currency: string; interval: 'month' | 'year' }) {
  const p = await polar<Product>('POST', '/v1/products/', { name: b.name.trim(), recurring_interval: b.interval, recurring_interval_count: 1,
    prices: [{ amount_type: 'fixed', price_amount: b.amount, price_currency: b.currency }], metadata: { app: 'open-party' } }, { admin: true });
  return productView(p);
}
/** Make Polar send subscription events here and keep the signing secret it returns. Polar shows the secret only when it
 *  creates the endpoint, so an endpoint for this address that is already there is kept (missing events added) only while
 *  this server holds a secret; `fresh`, or no secret here, deletes it and makes a new one, whose secret is then certain. */
export async function connectWebhook(by: string, fresh = false) {
  const c = await polarCfg(), url = c.webhookUrl;
  if (!reachable(url)) throw new BillingError(409, msg('server.polar_cant_reach', url));
  type EP = { id: string; url: string; secret: string; events: string[]; enabled: boolean };
  const list = await polar<{ items: EP[] }>('GET', '/v1/webhooks/endpoints?limit=100', undefined, { admin: true });
  let ep = list.items.find((h) => h.url === url);
  if (ep && (fresh || !c.webhookSecret)) { await polar('DELETE', `/v1/webhooks/endpoints/${encodeURIComponent(ep.id)}`, undefined, { admin: true }); ep = undefined; }
  if (!ep) { const made = await polar<EP>('POST', '/v1/webhooks/endpoints', { url, format: 'raw', events: SUB_EVENTS, name: 'open party' }, { admin: true });
    if (!made.secret) throw new BillingError(502, 'server.polar_created_the_webhook_but');
    await setPolarCfg({ webhookSecret: made.secret }, by); return { made: true }; }
  if (SUB_EVENTS.some((e) => !ep!.events.includes(e)) || !ep.enabled) await polar<EP>('PATCH', `/v1/webhooks/endpoints/${encodeURIComponent(ep.id)}`, { events: [...new Set([...ep.events, ...SUB_EVENTS])], enabled: true }, { admin: true });
  return { made: false };
}

/** Polar's own figures for the products roles give: the last six months, monthly, amounts in cents. */
export async function metrics() {
  const c = await polarCfg(); const now = new Date(), from = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5, 1)); const ids = sold(await allRoles()).flatMap((r) => r.products);
  const q = new URLSearchParams({ start_date: from.toISOString().slice(0, 10), end_date: now.toISOString().slice(0, 10), interval: 'month' }); for (const id of ids) q.append('product_id', id);
  const r = await polar<{ periods: Record<string, any>[]; totals: Record<string, any> }>('GET', `/v1/metrics/?${q}`, undefined, { admin: true, cfg: c });
  const pick = (p: Record<string, any>) => ({ mrr: p.monthly_recurring_revenue ?? 0, active: p.active_subscriptions ?? 0, revenue: p.revenue ?? 0, net: p.net_revenue ?? null, added: p.new_subscriptions ?? 0, canceled: p.canceled_subscriptions ?? p.churned_subscriptions ?? 0 });
  let currency = 'usd'; if (ids[0]) { const p = await polar<Product>('GET', `/v1/products/${encodeURIComponent(ids[0])}`, undefined, { admin: true, cfg: c }).catch(() => null); currency = (p && productView(p).price?.currency) || currency; }
  return { currency, periods: r.periods.map((p) => ({ at: p.timestamp, ...pick(p) })), totals: pick(r.totals ?? {}) };
}

/** Accounts with a subscription, and accounts an admin gave a role, newest change first. */
export async function subscribers() {
  const [st, roles] = await Promise.all([getSettings(), allRoles()]); const grace = st.pastDueGraceDays; const UR = schema.userRoles;
  const tag = (ids: string[]) => roles.filter((r) => ids.includes(r.id)).map((r) => ({ id: r.id, name: r.name, color: r.color }));
  const rows = await db.select({ p: UP, name: schema.user.name, email: schema.user.email, image: schema.user.image }).from(UP).innerJoin(schema.user, eq(schema.user.id, UP.userId))
    .where(isNotNull(UP.subscriptionId)).orderBy(desc(UP.updatedAt)).limit(1000);
  const subs = rows.map(({ p, name, email, image }) => {
    const graceUntil = p.status === 'past_due' && p.pastDueSince ? new Date(+p.pastDueSince + grace * 86_400_000) : null;
    const state = p.status === 'past_due' ? (graceUntil && +graceUntil > Date.now() ? 'grace' : 'lapsed') : (p.status === 'active' || p.status === 'trialing') ? (p.cancelAtPeriodEnd ? 'canceling' : 'active') : 'ended';
    return { userId: p.userId, name, email, image, state, status: p.status, roles: tag(roles.filter((r) => p.productId && r.products.includes(p.productId)).map((r) => r.id)), periodEnd: p.periodEnd, cancelAtPeriodEnd: p.cancelAtPeriodEnd, graceUntil, updatedAt: p.updatedAt, subscriptionId: p.subscriptionId };
  });
  const given = await db.select({ uid: UR.userId, role: UR.roleId, at: UR.at, expiresAt: UR.expiresAt, name: schema.user.name, email: schema.user.email, image: schema.user.image }).from(UR).innerJoin(schema.user, eq(schema.user.id, UR.userId))
    .where(or(isNull(UR.expiresAt), sql`${UR.expiresAt} > now()`)).orderBy(desc(UR.at)).limit(1000);
  const byUser = new Map<string, typeof given>(); for (const g of given) byUser.set(g.uid, [...(byUser.get(g.uid) ?? []), g]);
  const manual = [...byUser.values()].map((gs) => ({ userId: gs[0].uid, name: gs[0].name, email: gs[0].email, image: gs[0].image, state: 'manual', status: null, roles: tag(gs.map((g) => g.role)), periodEnd: gs.find((g) => g.expiresAt)?.expiresAt ?? null, cancelAtPeriodEnd: false, graceUntil: null, updatedAt: gs[0].at, subscriptionId: null }));
  return [...subs, ...manual].sort((a, b) => +new Date(b.updatedAt) - +new Date(a.updatedAt));
}

/** Webhook deliveries, newest first, 50 at a time. Only what the panel needs from each payload. */
export async function events(q: { before?: string; failed?: boolean }) {
  const E = schema.billingEvents, at = q.before ? new Date(q.before) : null;
  const rows = await db.select().from(E).where(and(at && !Number.isNaN(+at) ? lt(E.receivedAt, at) : undefined, q.failed ? and(isNull(E.processedAt), isNotNull(E.error)) : undefined)).orderBy(desc(E.receivedAt)).limit(51);
  const uidOf = (p: any) => p?.data?.customer?.external_id ?? (typeof p?.data?.metadata?.uid === 'string' ? p.data.metadata.uid : null);
  const ids = [...new Set(rows.map((r) => uidOf(r.payload)).filter(Boolean))] as string[];
  const names = new Map(ids.length ? (await db.select({ id: schema.user.id, name: schema.user.name }).from(schema.user).where(inArray(schema.user.id, ids))).map((u) => [u.id, u.name] as const) : []);
  return { items: rows.slice(0, 50).map((r) => { const p = r.payload as any, uid = uidOf(p);
    return { id: r.eventId, type: r.type, receivedAt: r.receivedAt, processedAt: r.processedAt, error: r.error, status: p?.data?.status ?? null, amount: p?.data?.amount ?? null, currency: p?.data?.currency ?? null, userId: uid, userName: uid ? names.get(uid) ?? null : null }; }),
    next: rows.length > 50 ? rows[49].receivedAt.toISOString() : null };
}
/** Apply a stored delivery that failed, now (Polar retries on its own too). */
export async function retryEvent(id: string) {
  const [r] = await db.select().from(schema.billingEvents).where(eq(schema.billingEvents.eventId, id)); if (!r) throw new BillingError(404, 'server.event_not_found');
  if (r.processedAt) throw new BillingError(409, 'server.this_event_was_already_applied');
  try { await processEvent(id, r.payload as SubEvent); } catch (e) { throw new BillingError(422, msg('server.event_failed_again', (e as Error).message)); }
}
/** For the menu badge and the overview. */
export async function failedEvents() { const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.billingEvents).where(and(isNull(schema.billingEvents.processedAt), isNotNull(schema.billingEvents.error))); return n; }


// ---------- managing the subscription from the app ----------
// Everything a subscriber does happens here, on the account's own settings pages: cancel, resume, change plan, invoices,
// saved cards and billing details. Only adding a new card opens Polar's page (the card number must go to the processor).
// After each change Polar's answer is applied at once (the same path a webhook takes), so the page never waits for one.
type PolarSub = SubEvent['data'] & { amount?: number | null; currency?: string | null; recurring_interval?: string | null; started_at?: string | null; ends_at?: string | null;
  product?: { id: string; name: string } | null; pending_update?: { product_id?: string | null; applies_at?: string | null } | null;
  current_period_start?: string | null; discount?: { name?: string; type?: string; amount?: number; basis_points?: number; currency?: string; duration?: string; duration_in_months?: number | null } | null };
const fail = (status: number, msg: string): never => { throw new BillingError(status, msg); };
async function mine(uid: string) { if (!(await billingEnabled())) fail(503, 'server.payments_are_not_set_up'); return rowOf(uid); }
async function mySub(uid: string) { const r = await mine(uid); if (!r?.subscriptionId || r.status === 'revoked') fail(404, 'server.this_account_has_no_active'); return r!; }
async function myCustomer(uid: string) { const r = await mine(uid); if (!r?.customerId) fail(404, 'server.this_account_has_no_billing'); return r!.customerId!; }
/** Apply a subscription as Polar's API returned it: trusted (it came from Polar, not from the browser), recorded like an event. */
async function syncSub(sub: PolarSub) { await processEvent(`app-${randomUUID()}`, { type: 'subscription.updated', timestamp: new Date().toISOString(), data: sub }); }
const subView = (s: PolarSub, roles: Role[]) => ({ id: s.id, status: s.status, amount: s.amount ?? null, currency: s.currency ?? null, interval: s.recurring_interval ?? null,
  product: s.product?.name ?? null, productId: s.product_id, role: roles.find((x) => x.products.includes(s.product_id))?.id ?? null,
  periodEnd: s.current_period_end ?? null, startedAt: s.started_at ?? null, cancelAtPeriodEnd: !!s.cancel_at_period_end,
  pending: s.pending_update?.product_id ? { productId: s.pending_update.product_id, at: s.pending_update.applies_at ?? null } : null });

/** The subscription as Polar has it now, with its price; applied here too, so a missed webhook heals when the page opens. */
export async function subscriptionOf(uid: string) {
  const r = await mine(uid); if (!r?.subscriptionId) return null;
  const s = await polar<PolarSub>('GET', `/v1/subscriptions/${encodeURIComponent(r.subscriptionId)}`);
  if (s.customer?.external_id === uid || s.metadata?.uid === uid) await syncSub(s);
  return subView(s, await allRoles());
}
/** After a checkout: find this account's newest subscription by its account id and apply it, without waiting for the webhook. */
export async function refresh(uid: string) {
  if (!(await billingEnabled())) return null;
  const l = await polar<{ items: PolarSub[] }>('GET', `/v1/subscriptions/?external_customer_id=${encodeURIComponent(uid)}&limit=5&sorting=-started_at`);
  const roles = await allRoles(), s = l.items.find((x) => roles.some((r) => r.products.includes(x.product_id)));
  if (s) await syncSub(s); return s ? subView(s, roles) : null;
}

const REASONS = ['too_expensive', 'missing_features', 'switched_service', 'unused', 'customer_service', 'low_quality', 'too_complex', 'other'] as const;
export async function cancelSub(uid: string, reason?: string, comment?: string) {
  const r = await mySub(uid); const body: Record<string, unknown> = { cancel_at_period_end: true };
  if (reason && (REASONS as readonly string[]).includes(reason)) body.customer_cancellation_reason = reason;
  if (comment?.trim()) body.customer_cancellation_comment = comment.trim().slice(0, 500);
  const s = await polar<PolarSub>('PATCH', `/v1/subscriptions/${encodeURIComponent(r.subscriptionId!)}`, body, { explain: (st) => st === 403 ? 'server.sub_already_ended' : undefined });
  await syncSub(s); return subView(s, await allRoles());
}
export async function resumeSub(uid: string) {
  const r = await mySub(uid);
  const s = await polar<PolarSub>('PATCH', `/v1/subscriptions/${encodeURIComponent(r.subscriptionId!)}`, { cancel_at_period_end: false },
    { explain: (st) => st === 409 ? 'server.sub_not_scheduled_cancel' : st === 403 ? 'server.sub_ended_resubscribe' : undefined });
  await syncSub(s); return subView(s, await allRoles());
}
/** A plan change, worked out before it happens: the new price, the unused time it credits, a discount, the card it charges and whether
 *  the billing details are filled in. Polar bills the change right away ('invoice'); its per-second sums are estimated here the same way. */
export async function changePreview(uid: string, productId: string) {
  const roles = await allRoles();
  if (!roles.some((x) => x.products.includes(productId)) || (await hiddenProducts()).has(productId)) fail(404, 'server.this_plan_cant_be_bought');
  const r0 = await mine(uid);
  if (!r0?.subscriptionId || !PAID.has(r0.status ?? '')) {  // a first subscription: paid on Polar's own checkout page, with 3-D Secure where the bank asks
    const p = await polar<Product>('GET', `/v1/products/${encodeURIComponent(productId)}`), price = productView(p).price;
    return { mode: 'new' as const, currency: price?.currency ?? 'usd', sameInterval: false, from: null,
      to: { id: p.id, product: p.name, role: roles.find((x) => x.products.includes(p.id))?.name ?? null, amount: price?.amount ?? 0, interval: p.recurring_interval ?? null },
      charge: price?.amount ?? 0, credit: 0, discount: null, due: price?.amount ?? 0, renews: new Date(Date.now() + (p.recurring_interval === 'year' ? 365 : 30) * 86_400_000).toISOString(), renewAmount: price?.amount ?? 0, card: null, details: null };
  }
  const r = await mySub(uid);
  if (r.productId === productId) fail(409, 'server.youre_already_on_this_plan');
  const [s, p, cards, details] = await Promise.all([polar<PolarSub>('GET', `/v1/subscriptions/${encodeURIComponent(r.subscriptionId!)}`), polar<Product>('GET', `/v1/products/${encodeURIComponent(productId)}`),
    methodsOf(uid).catch(() => []), billingDetails(uid).catch(() => null)]);
  const price = productView(p).price?.amount ?? 0, old = s.amount ?? 0, now = Date.now();
  const start = s.current_period_start ? +new Date(s.current_period_start) : now, end = s.current_period_end ? +new Date(s.current_period_end) : now;
  const total = Math.max(1, end - start), left = Math.min(total, Math.max(0, end - now)), same = (s.recurring_interval ?? 'month') === (p.recurring_interval ?? 'month');
  const credit = Math.round(old * left / total), charge = same ? Math.round(price * left / total) : price;
  const d = s.discount, off = !d ? 0 : d.type === 'percentage' ? Math.round(charge * (d.basis_points ?? 0) / 10_000) : Math.min(charge, d.amount ?? 0);
  const renews = same ? s.current_period_end ?? null : new Date(now + (p.recurring_interval === 'year' ? 365 : 30) * 86_400_000).toISOString();
  const card = cards.find((c) => c.isDefault) ?? cards[0] ?? null, a = details?.address;
  return { mode: 'change' as const, currency: s.currency ?? productView(p).price?.currency ?? 'usd', sameInterval: same,
    from: { product: s.product?.name ?? null, role: roles.find((x) => x.products.includes(s.product_id))?.name ?? null, amount: old, interval: s.recurring_interval ?? null, periodEnd: s.current_period_end ?? null },
    to: { id: p.id, product: p.name, role: roles.find((x) => x.products.includes(p.id))?.name ?? null, amount: price, interval: p.recurring_interval ?? null },
    charge, credit, discount: d ? { name: d.name ?? null, off, percent: d.type === 'percentage' ? (d.basis_points ?? 0) / 100 : null, duration: d.duration ?? null } : null,
    due: charge - off - credit, renews, renewAmount: price,
    card: card && { brand: card.brand, last4: card.last4, wallet: card.wallet, expMonth: card.expMonth, expYear: card.expYear },
    details: details && { name: details.name, email: details.email, taxId: details.taxId, address: a ?? null, complete: !!(details.name && a?.line1 && a.city && a.country) } };
}
/** Move to another product on sale. Polar bills the difference right away ('invoice'); if the payment fails or the bank wants the
 *  customer to confirm it (3-D Secure can't happen off-session), Polar keeps the old plan and says why. */
export async function changePlan(uid: string, productId: string) {
  const r = await mySub(uid), roles = await allRoles();
  if (!roles.some((x) => x.products.includes(productId)) || (await hiddenProducts()).has(productId)) fail(404, 'server.this_plan_cant_be_bought');
  if (r.productId === productId) fail(409, 'server.youre_already_on_this_plan');
  const s = await polar<PolarSub>('PATCH', `/v1/subscriptions/${encodeURIComponent(r.subscriptionId!)}`, { product_id: productId, proration_behavior: 'invoice' },
    { explain: (st, t) => st === 402 ? (/action|authenticat|3d/i.test(t) ? 'server.payment_needs_authentication' : 'server.payment_failed_check_card') : st === 409 ? 'server.sub_updating' : st === 403 ? 'server.sub_cant_change' : undefined });
  await syncSub(s); return subView(s, roles);
}

/** What each plan on sale costs, for the plan picker. Products change rarely: asked from Polar at most every five minutes. */
let plansCache: { at: number; v: unknown } | null = null;
/** What every account gets without paying, for the public pricing page. */
export async function freePlan() { const [roles, st] = await Promise.all([allRoles(), getSettings()]); const { roles: _r, roleIds: _i, ...l } = shown(limitsFor(roles.filter((x) => x.base).map((x) => x.id), st, roles)); return l; }
export async function plansForSale() {
  if (plansCache && Date.now() - plansCache.at < 300_000) return plansCache.v;
  const [roles, st, h] = await Promise.all([allRoles(), getSettings(), hiddenProducts()]); const ids = [...new Set(sold(roles).flatMap((r) => r.products))].filter((id) => !h.has(id));
  type P = { id: string; name: string; is_archived?: boolean; recurring_interval?: string | null; prices?: { amount_type?: string; price_amount?: number; price_currency?: string; is_archived?: boolean }[] };
  const ps = await Promise.all(ids.map((id) => polar<P>('GET', `/v1/products/${encodeURIComponent(id)}`).catch(() => null)));
  const v = sold(roles).map((r) => ({ role: r.id, name: r.name, color: r.color, badge: r.badge ?? null, limits: shown(limitsFor([r.id], st, roles)),
    products: r.products.map((id) => ps.find((p) => p?.id === id)).filter((p): p is P => !!p && !p.is_archived).map((p) => { const pr = p.prices?.find((x) => !x.is_archived && x.amount_type === 'fixed');
      return { id: p.id, name: p.name, interval: p.recurring_interval ?? null, amount: pr?.price_amount ?? null, currency: pr?.price_currency ?? null,
        extras: roles.filter((x) => x.id !== r.id && x.products.includes(p.id)).map((x) => ({ id: x.id, name: x.name, badge: x.badge ?? null })) }; }) })).filter((x) => x.products.length);
  plansCache = { at: Date.now(), v }; return v;
}

type Order = { id: string; created_at: string; status: string; paid?: boolean; currency: string; total_amount: number; net_amount?: number; tax_amount?: number; refunded_amount?: number;
  billing_reason?: string; description?: string; product?: { name: string } | null; is_invoice_generated?: boolean; invoice_number?: string | null; customer_id: string };
export async function ordersOf(uid: string) {
  const r = await rowOf(uid); if (!r?.customerId || !(await billingEnabled())) return [];
  const l = await polar<{ items: Order[] }>('GET', `/v1/orders/?customer_id=${encodeURIComponent(r.customerId)}&limit=50&sorting=-created_at`);
  return l.items.map((o) => ({ id: o.id, at: o.created_at, status: o.status, total: o.total_amount, tax: o.tax_amount ?? 0, refunded: o.refunded_amount ?? 0, currency: o.currency,
    reason: o.billing_reason ?? null, product: o.product?.name ?? o.description ?? null, number: o.invoice_number ?? null, invoice: !!o.is_invoice_generated }));
}
/** The order's invoice PDF: made the first time it is asked for (it needs a billing name and address), then a link to it. */
export async function invoiceOf(uid: string, orderId: string) {
  const cid = await myCustomer(uid);
  const o = await polar<Order>('GET', `/v1/orders/${encodeURIComponent(orderId)}`); if (o.customer_id !== cid) fail(404, 'server.invoice_not_found');
  if (!o.is_invoice_generated) await polar('POST', `/v1/orders/${encodeURIComponent(orderId)}/invoice`, undefined, { explain: (st) =>
    st === 422 ? 'server.invoice_needs_details' : st === 409 ? 'server.invoice_unavailable' : undefined });
  for (let i = 0; i < 10; i++) {  // Polar makes it in a few seconds
    try { return await polar<{ url: string }>('GET', `/v1/orders/${encodeURIComponent(orderId)}/invoice`); } catch (e) { if ((e as BillingError).status !== 404) throw e; }
    await Bun.sleep(1000);
  }
  return fail(504, 'server.the_invoice_is_being_prepared');
}

// The card and billing-detail changes go through Polar's customer API, as the customer: a short session for this account.
async function asCustomer(uid: string) {
  const cid = await myCustomer(uid);
  return (await polar<{ token: string }>('POST', '/v1/customer-sessions/', { customer_id: cid })).token;
}
type Method = { id: string; type: string; is_default?: boolean; method_metadata?: { brand?: string; last4?: string; exp_month?: number; exp_year?: number; wallet?: string | null } };
export async function methodsOf(uid: string) {
  const r = await rowOf(uid); if (!r?.customerId || !(await billingEnabled())) return [];
  const l = await polar<{ items: Method[] }>('GET', `/v1/customers/${encodeURIComponent(r.customerId)}/payment-methods?limit=20`);
  return l.items.map((m) => ({ id: m.id, type: m.type, brand: m.method_metadata?.brand ?? null, last4: m.method_metadata?.last4 ?? null,
    expMonth: m.method_metadata?.exp_month ?? null, expYear: m.method_metadata?.exp_year ?? null, wallet: m.method_metadata?.wallet ?? null, isDefault: !!m.is_default }));
}
export async function setDefaultMethod(uid: string, id: string) {
  await polar('PATCH', '/v1/customer-portal/customers/me', { default_payment_method_id: id }, { bearer: await asCustomer(uid), explain: (st) => st === 404 || st === 422 ? 'server.card_not_found' : undefined });
  return methodsOf(uid);
}
export async function removeMethod(uid: string, id: string) {
  await polar('DELETE', `/v1/customer-portal/customers/me/payment-methods/${encodeURIComponent(id)}`, undefined, { bearer: await asCustomer(uid),
    explain: (st) => st === 400 ? 'server.card_in_use' : st === 404 ? 'server.card_not_found' : undefined });
  return methodsOf(uid);
}
/** A new card is the one step on Polar's page: its card form goes straight to the processor. It returns to the billing page. */
export async function addCardUrl(uid: string) {
  const cid = await myCustomer(uid);
  const s = await polar<{ customer_portal_url: string }>('POST', '/v1/customer-sessions/', { customer_id: cid, return_url: `${env.publicUrl}/settings/subscription?card=1` });
  return { url: s.customer_portal_url };
}

type Addr = { line1?: string | null; line2?: string | null; postal_code?: string | null; city?: string | null; state?: string | null; country: string };
type Cust = { email?: string; name?: string | null; billing_name?: string | null; billing_address?: Addr | null; tax_id?: [string, string] | string | null };
const custView = (c: Cust) => ({ email: c.email ?? null, name: c.billing_name ?? c.name ?? null, address: c.billing_address ?? null, taxId: Array.isArray(c.tax_id) ? c.tax_id[0] : c.tax_id ?? null });
export async function billingDetails(uid: string) {
  const r = await rowOf(uid); if (!r?.customerId || !(await billingEnabled())) return null;
  return custView(await polar<Cust>('GET', '/v1/customer-portal/customers/me', undefined, { bearer: await asCustomer(uid) }));
}
export async function setBillingDetails(uid: string, b: { name?: string | null; address?: Addr | null; taxId?: string | null }) {
  const body: Record<string, unknown> = {};
  if (b.name !== undefined) body.billing_name = b.name?.trim().slice(0, 256) || null;
  if (b.address !== undefined) { const a = b.address; if (a && !/^[A-Z]{2}$/.test(a.country ?? '')) fail(400, 'server.choose_a_country');
    body.billing_address = a ? Object.fromEntries(Object.entries(a).map(([k, v]) => [k, typeof v === 'string' ? (v.trim().slice(0, 200) || null) : v])) : null; }
  if (b.taxId !== undefined) body.tax_id = b.taxId?.trim() || null;
  return custView(await polar<Cust>('PATCH', '/v1/customer-portal/customers/me', body, { bearer: await asCustomer(uid),
    explain: (st, t) => st === 422 ? (/tax/i.test(t) ? 'server.tax_id_invalid' : 'server.address_invalid') : undefined }));
}
