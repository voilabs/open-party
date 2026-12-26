// Income and costs: revenue from Polar's metrics against running costs the admin enters by hand.
// Amounts are in the smallest unit of the Polar currency (cents). Polar's own cut (gross revenue minus its net) is shown as a cost.
// A yearly cost is spread over its twelve months so each month shows what it really costs; a one-off cost lands in its month.
import { desc, eq } from 'drizzle-orm';
import { db, schema } from './db';
import { canSeeRevenue, metrics } from './billing';

export class FinanceError extends Error { constructor(public status: number, msg: string) { super(msg); } }
export const CATEGORIES = ['server', 'domain', 'mail', 'software', 'marketing', 'staff', 'other'] as const;
const EVERY = ['month', 'year', 'once'] as const;
const E = schema.expenses;
type Input = { name?: string; category?: string; amount?: number; every?: string; startsOn?: string; endsOn?: string | null; note?: string | null };

const DAY = /^\d{4}-\d{2}-\d{2}$/;
function clean(p: Input, whole: boolean) {
  const out: Partial<typeof E.$inferInsert> = {};
  if (whole || p.name !== undefined) { const n = (p.name ?? '').trim(); if (!n || n.length > 60) throw new FinanceError(400, 'server.cost_name_must_be_1'); out.name = n; }
  if (whole || p.category !== undefined) { if (!(CATEGORIES as readonly string[]).includes(p.category ?? '')) throw new FinanceError(400, 'server.invalid_cost_type'); out.category = p.category; }
  if (whole || p.amount !== undefined) { if (!Number.isInteger(p.amount) || p.amount! < 1 || p.amount! > 1e9) throw new FinanceError(400, 'server.invalid_amount'); out.amount = p.amount; }
  if (whole || p.every !== undefined) { if (!(EVERY as readonly string[]).includes(p.every ?? '')) throw new FinanceError(400, 'server.invalid_repeat'); out.every = p.every; }
  if (whole || p.startsOn !== undefined) { if (!DAY.test(p.startsOn ?? '') || Number.isNaN(+new Date(p.startsOn!))) throw new FinanceError(400, 'server.invalid_start_date'); out.startsOn = p.startsOn; }
  if (p.endsOn !== undefined) { if (p.endsOn !== null && (!DAY.test(p.endsOn) || Number.isNaN(+new Date(p.endsOn)))) throw new FinanceError(400, 'server.invalid_end_date'); out.endsOn = p.endsOn; }
  if (p.note !== undefined) { const t = (p.note ?? '').trim(); if (t.length > 200) throw new FinanceError(400, 'server.note_can_be_at_most'); out.note = t || null; }
  return out;
}
export const listExpenses = () => db.select().from(E).orderBy(desc(E.startsOn), desc(E.createdAt));
export async function addExpense(p: Input, by: string) {
  const v = clean(p, true); if (v.endsOn && v.endsOn < v.startsOn!) throw new FinanceError(400, 'server.end_date_cant_be_before');
  const [r] = await db.insert(E).values({ ...(v as typeof E.$inferInsert), by }).returning(); return r;
}
export async function updateExpense(id: string, p: Input) {
  const [cur] = await db.select().from(E).where(eq(E.id, id)); if (!cur) throw new FinanceError(404, 'server.cost_not_found');
  const v = clean(p, false), start = v.startsOn ?? cur.startsOn, end = v.endsOn === undefined ? cur.endsOn : v.endsOn; if (end && end < start) throw new FinanceError(400, 'server.end_date_cant_be_before');
  const [r] = await db.update(E).set(v).where(eq(E.id, id)).returning(); return r;
}
export async function deleteExpense(id: string) { const [r] = await db.delete(E).where(eq(E.id, id)).returning(); if (!r) throw new FinanceError(404, 'server.cost_not_found'); return r; }

/** What one cost adds to the month that starts on `m` (YYYY-MM). */
function costIn(e: typeof E.$inferSelect, m: string) {
  const first = `${m}-01`, last = `${m}-31`;  // string compare on ISO dates; 31 is past every month's end
  if (e.every === 'once') return e.startsOn.slice(0, 7) === m ? e.amount : 0;
  if (e.startsOn > last || (e.endsOn && e.endsOn < first)) return 0;
  return e.every === 'year' ? Math.round(e.amount / 12) : e.amount;
}
const monthsBack = (n: number) => { const now = new Date(); return Array.from({ length: n }, (_, i) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (n - 1 - i), 1)).toISOString().slice(0, 7)); };

/** The last six months, oldest first: revenue (when the Polar token may read metrics), Polar's cut, costs by category, and what is left. */
export async function finance() {
  const months = monthsBack(6); const rows = await listExpenses();
  let currency = 'usd', revenue: Record<string, { gross: number; fee: number | null }> | null = null, why: string | null = null;
  if (await canSeeRevenue().catch(() => false)) {
    try { const r = await metrics(); currency = r.currency; revenue = {};
      for (const p of r.periods) { const m = String(p.at).slice(0, 7); revenue[m] = { gross: p.revenue ?? 0, fee: p.net === null || p.net === undefined ? null : Math.max(0, (p.revenue ?? 0) - p.net) }; } }
    catch (e) { why = (e as Error).message; revenue = null; }
  } else why = 'server.the_polar_token_lacks_metrics';
  const table = months.map((m) => {
    const byCat: Record<string, number> = {}; for (const e of rows) { const c = costIn(e, m); if (c) byCat[e.category] = (byCat[e.category] ?? 0) + c; }
    const r = revenue?.[m], fee = r?.fee ?? 0, costs = Object.values(byCat).reduce((a, b) => a + b, 0) + fee, gross = revenue ? r?.gross ?? 0 : null;
    return { m, revenue: gross, fee: revenue ? fee : null, costs, byCat, net: gross === null ? null : gross - costs };
  });
  return { currency, revenue: !!revenue, why, months: table, expenses: rows, categories: CATEGORIES };
}
