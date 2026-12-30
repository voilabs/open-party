import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { username, admin, twoFactor } from 'better-auth/plugins';
import { db, schema } from './db';
import { env } from './env';
import { localeOf, sendTemplate, verifyRequired } from './mail';
import { redis } from './redis';
import { getSettings } from './settings';
import { APIError, createAuthMiddleware, getSessionFromCtx } from 'better-auth/api';

const social: Record<string, { clientId: string; clientSecret: string }> = {};
if (env.google.id) social.google = { clientId: env.google.id, clientSecret: env.google.secret };
if (env.github.id) social.github = { clientId: env.github.id, clientSecret: env.github.secret };

/** An email from the panel's templates, in the language the site sent (x-lang). */
const mail = async (id: string, to: string, vars: Record<string, string>, req?: Request | null) => sendTemplate(id, to, vars, await localeOf(req));
// The panel deletes accounts through better-auth; everything else it does has its own route, with its own checks. The rest of the
// plugin's endpoints stay shut: they would let any Admin sign in as a Süper Admin, set their password or change their role.
const LOGGED: Record<string, string> = { '/admin/remove-user': 'user.delete' };
export const auth = betterAuth({
  baseURL: env.apiUrl,
  basePath: '/api/auth',
  secret: env.authSecret,
  trustedOrigins: [...new Set([env.publicUrl, env.apiUrl])],
  database: drizzleAdapter(db, { provider: 'pg', schema: { user: schema.user, session: schema.session, account: schema.account, verification: schema.verification, twoFactor: schema.twoFactor } }),
  // Rate limits live in Redis so they hold across backend replicas.
  secondaryStorage: {
    get: (k) => redis.get('ow:ba:' + k),
    set: async (k, v, ttl) => { if (ttl) await redis.set('ow:ba:' + k, v, 'EX', ttl); else await redis.set('ow:ba:' + k, v); },
    delete: async (k) => { await redis.del('ow:ba:' + k); },
    getAndDelete: (k) => redis.getdel('ow:ba:' + k),
    increment: async (k, ttl) => { const n = await redis.incr('ow:ba:' + k); if (n === 1) await redis.expire('ow:ba:' + k, ttl); return n; },
  },
  // Ways an admin could become somebody else, and so walk into their private rooms. The admin page uses none of them.
  disabledPaths: ['/admin/impersonate-user', '/admin/stop-impersonating', '/admin/list-user-sessions', '/admin/set-user-password', '/admin/update-user', '/admin/create-user'],
  rateLimit: { enabled: true, storage: 'secondary-storage', window: 60, max: 100, customRules: { '/sign-in/email': { window: 60, max: 5 }, '/sign-up/email': { window: 3600, max: 5 }, '/request-password-reset': { window: 3600, max: 3 }, '/send-verification-email': { window: 600, max: 5 } } },
  advanced: {
    useSecureCookies: env.publicUrl.startsWith('https://'),
    ...(env.cookieDomain ? { crossSubDomainCookies: { enabled: true, domain: env.cookieDomain } } : {}),
    // The edge proxy sets the client address; Better Auth stores it for the "active sessions" list only.
    ipAddress: { ipAddressHeaders: ['x-real-ip'] },
  },
  session: { expiresIn: 60 * 60 * 24 * 14, updateAge: 60 * 60 * 24, storeSessionInDatabase: true },
  emailAndPassword: {
    enabled: true,
    // Set on every sign-in and sign-up from the panel's 'common.email_verification_required' switch (hooks.before below).
    requireEmailVerification: false,
    minPasswordLength: 10,
    maxPasswordLength: 128,
    sendResetPassword: async ({ user, url }, req) => mail('reset', user.email, { name: user.name, url }, req),
    revokeSessionsOnPasswordReset: true,
    onPasswordReset: async ({ user }) => { await (await import('./desktop')).dropDevices(user.id); },
  },
  emailVerification: {
    sendOnSignUp: true,
    sendOnSignIn: true,
    autoSignInAfterVerification: true,
    sendVerificationEmail: async ({ user, url }, req) => mail('verify', user.email, { name: user.name, url }, req),
  },
  // Nobody can demote, ban or delete themselves from the panel, so there is always an admin left. What does happen is written down.
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      if (/^\/sign-(in|up)\//.test(ctx.path)) ctx.context.options.emailAndPassword!.requireEmailVerification = await verifyRequired();
      if (!ctx.path.startsWith('/admin/')) return;
      if (!LOGGED[ctx.path]) throw new APIError('NOT_FOUND', { message: 'server.you_dont_have_permission' });
      const s = await getSessionFromCtx(ctx); if (!s) return; if (s.user.id === ctx.body?.userId) throw new APIError('BAD_REQUEST', { message: 'server.you_cant_do_this_to' });
      const { guardSuper } = await import('./roles'); await guardSuper(String(ctx.body?.userId ?? ''), s.user.id).catch((e) => { throw new APIError('FORBIDDEN', { message: (e as Error).message }); });
    }),
    after: createAuthMiddleware(async (ctx) => {
      if (ctx.path === '/change-password' && ctx.body?.revokeOtherSessions && !(ctx.context.returned instanceof Error)) { const s = ctx.context.session; if (s) await (await import('./desktop')).dropDevices(s.user.id); }
      const act = LOGGED[ctx.path]; if (!act || ctx.context.returned instanceof Error) return;
      const s = ctx.context.session ?? (await getSessionFromCtx(ctx).catch(() => null)); if (!s) return;
      await (await import('./admin')).logAdmin(s.user.id, act, ctx.body?.userId, null);
    }),
  },
  socialProviders: social,
  account: { accountLinking: { enabled: true, trustedProviders: ['google', 'github'] } },
  user: {
    deleteUser: { enabled: true },
    changeEmail: { enabled: true, sendChangeEmailConfirmation: async ({ user, newEmail, url }: { user: { name: string }; newEmail: string; url: string }, req?: Request) => mail('changeEmail', newEmail, { name: user.name, url }, req) },
  },
  databaseHooks: {
    // Runs for people deleting themselves and for an admin deleting them.
    user: { delete: { before: async (u) => { if (await (await import('./roles')).lastSuper(u.id)) throw new APIError('CONFLICT', { message: 'server.the_last_super_admin_cant_leave' }); await (await import('./billing')).revokeFor(u.id); await (await import('./legal')).closeRoomsOf(u.id); }, after: async (u) => { await (await import('./avatars')).dropAvatar(u.image); } }, create: { before: async (u) => {
      if (!(await getSettings()).registrationOpen && !env.adminEmails.includes(u.email.toLowerCase())) throw new APIError('FORBIDDEN', { message: 'server.sign_ups_are_closed_right' });
      return ({ data: { ...u, image: u.image || (await import('./avatars')).defaultAvatar(), role: env.adminEmails.includes(u.email.toLowerCase()) ? 'admin' : 'user' } }); },
      // Every new account gets the Kullanıcı role; without any role it could do nothing.
      after: async (u) => { const r = await import('./roles'); await r.giveBase(u.id); if (env.adminEmails.includes(u.email.toLowerCase())) await r.giveSuper(u.id); } } },
  },
  plugins: [username({ minUsernameLength: 3, maxUsernameLength: 24 }), admin({ defaultRole: 'user', adminRoles: ['admin'] }),
    // Two-step sign-in: an authenticator app (TOTP), a code by email, or one of ten backup codes.
    twoFactor({ issuer: 'open party', otpOptions: { sendOTP: async ({ user, otp }, ctx) => { await mail('twoFactor', user.email, { name: user.name, code: otp }, ctx?.request); } } })],
});

export type AuthUser = typeof auth.$Infer.Session.user;
export async function getUser(headers: Headers) {
  const s = await auth.api.getSession({ headers });
  if (!s || (s.user as any).banned) return null;
  return s.user as AuthUser & { role?: string; username?: string };
}
