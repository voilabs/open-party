// Sends a Polar-style subscription webhook, signed with POLAR_WEBHOOK_SECRET, to this backend: tests the plan switch without
// a real Polar account. Run inside the backend container:
//   docker compose exec backend bun scripts/polar-webhook-test.ts <email> [active|canceled|revoked|bad-signature]
// 'canceled' is an end-of-period cancel (Premium stays until the period ends), 'revoked' ends it now.
import { createHmac } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { db, schema, sql } from '../src/db';
import { polarCfg } from '../src/billing';
const cfg = await polarCfg();

const [email, kind = 'active'] = process.argv.slice(2);
if (!email || !cfg.webhookSecret) { console.error('usage: bun scripts/polar-webhook-test.ts <email> [active|canceled|revoked|bad-signature]  (needs the webhook secret, in the panel or POLAR_WEBHOOK_SECRET)'); process.exit(2); }
const [u] = await db.select({ id: schema.user.id }).from(schema.user).where(eq(schema.user.email, email.toLowerCase()));
if (!u) { console.error('no account with that email'); process.exit(1); }

const end = new Date(Date.now() + 30 * 86400_000).toISOString();
const ev = { type: kind === 'revoked' ? 'subscription.revoked' : kind === 'canceled' ? 'subscription.canceled' : 'subscription.active', timestamp: new Date().toISOString(),
  data: { id: `sub_test_${u.id}`, status: kind === 'revoked' ? 'canceled' : 'active', product_id: cfg.productId || 'prod_test', customer_id: `cus_test_${u.id}`,
    current_period_end: end, cancel_at_period_end: kind === 'canceled', customer: { external_id: u.id }, metadata: { uid: u.id } } };
const body = JSON.stringify(ev), id = `msg_${crypto.randomUUID()}`, ts = String(Math.floor(Date.now() / 1000));
const s = cfg.webhookSecret, key = s.startsWith('whsec_') ? Buffer.from(s.slice(6), 'base64') : Buffer.from(s);
const sig = createHmac('sha256', kind === 'bad-signature' ? Buffer.from('wrong') : key).update(`${id}.${ts}.${body}`).digest('base64');
const r = await fetch('http://127.0.0.1:3000/api/billing/webhook', { method: 'POST', body, headers: { 'content-type': 'application/json', 'webhook-id': id, 'webhook-timestamp': ts, 'webhook-signature': `v1,${sig}` } });
console.log(ev.type, '→', r.status, await r.text());
const [row] = await db.select().from(schema.userPlans).where(eq(schema.userPlans.userId, u.id));
console.log('user_plans:', row ? { status: row.status, cancelAtPeriodEnd: row.cancelAtPeriodEnd, periodEnd: row.periodEnd, manualPlan: row.manualPlan } : null);
await sql.end();
