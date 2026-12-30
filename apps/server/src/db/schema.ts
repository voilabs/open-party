import { pgTable, text, timestamp, boolean, integer, jsonb, uuid, index, uniqueIndex, pgEnum, real, primaryKey, date } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { sealed } from '../seal';

// ---------- Better Auth (core + username + admin plugins) ----------
export const user = pgTable('user', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: boolean('email_verified').notNull().default(false),
  image: text('image'),
  username: text('username').unique(),
  displayUsername: text('display_username'),
  role: text('role').default('user'),
  banned: boolean('banned').default(false),
  banReason: text('ban_reason'),
  banExpires: timestamp('ban_expires'),
  twoFactorEnabled: boolean('two_factor_enabled').default(false),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});
// Two-step sign-in (Better Auth's twoFactor plugin): the authenticator secret and the backup codes, both encrypted by the plugin.
export const twoFactor = pgTable('two_factor', {
  id: text('id').primaryKey(),
  secret: text('secret').notNull(),
  backupCodes: text('backup_codes').notNull(),
  userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
  verified: boolean('verified').default(true),
  failedVerificationCount: integer('failed_verification_count').default(0),
  lockedUntil: timestamp('locked_until'),
}, (t) => [index('two_factor_user_idx').on(t.userId), index('two_factor_secret_idx').on(t.secret)]);
export const session = pgTable('session', {
  id: text('id').primaryKey(),
  expiresAt: timestamp('expires_at').notNull(),
  token: text('token').notNull().unique(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),
  userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
  impersonatedBy: text('impersonated_by'),
}, (t) => [index('session_user_idx').on(t.userId)]);
export const account = pgTable('account', {
  id: text('id').primaryKey(),
  accountId: text('account_id').notNull(),
  providerId: text('provider_id').notNull(),
  userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
  accessToken: text('access_token'),
  refreshToken: text('refresh_token'),
  idToken: text('id_token'),
  accessTokenExpiresAt: timestamp('access_token_expires_at'),
  refreshTokenExpiresAt: timestamp('refresh_token_expires_at'),
  scope: text('scope'),
  password: text('password'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
}, (t) => [index('account_user_idx').on(t.userId)]);
export const verification = pgTable('verification', {
  id: text('id').primaryKey(),
  identifier: text('identifier').notNull(),
  value: text('value').notNull(),
  expiresAt: timestamp('expires_at').notNull(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

// ---------- Application ----------
export const visibility = pgEnum('room_visibility', ['public', 'private']);
export const memberRole = pgEnum('member_role', ['owner', 'moderator', 'member']);
export const codec = pgEnum('video_codec', ['h264', 'vp8']);

export const rooms = pgTable('rooms', {
  id: uuid('id').primaryKey().defaultRandom(),
  ownerId: text('owner_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
  name: sealed('name').notNull(),
  visibility: visibility('visibility').notNull().default('private'),
  passwordHash: text('password_hash'),
  maxMembers: integer('max_members').notNull().default(10),
  quality: integer('quality').notNull().default(720),       // 480 | 720 | 1080
  fps: integer('fps').notNull().default(30),
  codec: codec('codec').notNull().default('h264'),
  viewport: text('viewport').notNull().default('desktop'),  // desktop | mobile
  viewW: integer('view_w').notNull().default(1920),
  viewH: integer('view_h').notNull().default(1080),
  defaultCanControl: boolean('default_can_control').notNull().default(false),
  pointer: boolean('pointer').notNull().default(true),  // people may point at a spot of the page ("look here")
  endedAt: timestamp('ended_at'),
  region: text('region'),  // the region its browser should start in (accounts that may choose one); null = any
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
}, (t) => [index('rooms_owner_idx').on(t.ownerId), index('rooms_vis_idx').on(t.visibility)]);

export const roomMembers = pgTable('room_members', {
  id: uuid('id').primaryKey().defaultRandom(),
  roomId: uuid('room_id').notNull().references(() => rooms.id, { onDelete: 'cascade' }),
  userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
  role: memberRole('role').notNull().default('member'),
  canControl: boolean('can_control').notNull().default(false),
  banned: boolean('banned').notNull().default(false),
  joinedAt: timestamp('joined_at').notNull().defaultNow(),
  pinnedAt: timestamp('pinned_at'),  // per-account dashboard pin; gone with the membership
}, (t) => [uniqueIndex('room_members_uq').on(t.roomId, t.userId)]);

/** The room's next planned film night, and who said they are coming (nights.ts). */
export const roomNights = pgTable('room_nights', {
  roomId: uuid('room_id').primaryKey().references(() => rooms.id, { onDelete: 'cascade' }),
  title: sealed('title').notNull(),
  startsAt: timestamp('starts_at').notNull(),
  createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
  remindedAt: timestamp('reminded_at'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});
export const roomNightAnswers = pgTable('room_night_answers', {
  roomId: uuid('room_id').notNull().references(() => roomNights.roomId, { onDelete: 'cascade' }),
  userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
  answer: text('answer').notNull(),  // yes | maybe | no
  createdAt: timestamp('created_at').notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.roomId, t.userId] })]);

export const roomInvites = pgTable('room_invites', {
  id: uuid('id').primaryKey().defaultRandom(),
  roomId: uuid('room_id').notNull().references(() => rooms.id, { onDelete: 'cascade' }),
  code: text('code').notNull().unique(),
  createdBy: text('created_by').notNull().references(() => user.id, { onDelete: 'cascade' }),
  maxUses: integer('max_uses'),
  uses: integer('uses').notNull().default(0),
  expiresAt: timestamp('expires_at'),
  revoked: boolean('revoked').notNull().default(false),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

/** One row per direction. A request is (me → them, pending); accepting turns it into two accepted rows. */
export const friendships = pgTable('friendships', {
  userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
  friendId: text('friend_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
  status: text('status').$type<'pending' | 'accepted'>().notNull().default('pending'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
}, (t) => [primaryKey({ name: 'friendships_pk', columns: [t.userId, t.friendId] }), index('friendships_friend_idx').on(t.friendId)]);

export const roomMessages = pgTable('room_messages', {
  id: uuid('id').primaryKey().defaultRandom(),
  roomId: uuid('room_id').notNull().references(() => rooms.id, { onDelete: 'cascade' }),
  userId: text('user_id').references(() => user.id, { onDelete: 'cascade' }),  // what a person wrote is their data: it leaves with the account
  body: sealed('body').notNull(),
  cid: text('cid'),
  replyToId: uuid('reply_to_id').references((): any => roomMessages.id, { onDelete: 'set null' }),  // sender's message id: a retried send after a lost ack is the same row, not a second one
  media: jsonb('media').$type<{ type: 'image' | 'gif' | 'sticker'; url: string; w: number; h: number }>(),  // one picture, GIF or sticker per message
  deletedAt: timestamp('deleted_at'),  // a deleted message keeps its place as a tombstone; its text and media are gone
  createdAt: timestamp('created_at').notNull().defaultNow(),
}, (t) => [index('room_messages_room_idx').on(t.roomId, t.createdAt), uniqueIndex('room_messages_cid_idx').on(t.roomId, t.userId, t.cid)]);

// Private bookmarks: only the saver ever sees them; gone with the message, the room or the user.
export const savedMessages = pgTable('saved_messages', {
  userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
  roomId: uuid('room_id').notNull().references(() => rooms.id, { onDelete: 'cascade' }),
  messageId: uuid('message_id').notNull().references(() => roomMessages.id, { onDelete: 'cascade' }),
  createdAt: timestamp('created_at').notNull().defaultNow(),
}, (t) => [uniqueIndex('saved_messages_user_msg_idx').on(t.userId, t.messageId), index('saved_messages_user_room_idx').on(t.userId, t.roomId, t.createdAt)]);

// One row per started browser. Holds lifecycle and aggregate metrics only: never URLs, screenshots, audio or keystrokes.
export const browserSessions = pgTable('browser_sessions', {
  id: uuid('id').primaryKey().defaultRandom(),
  roomId: uuid('room_id').notNull().references(() => rooms.id, { onDelete: 'cascade' }),
  startedBy: text('started_by').references(() => user.id, { onDelete: 'set null' }),
  // Whose browser time this row is: the room owner when it started. An ownership transfer closes the row and opens a new one.
  ownerId: text('owner_id').references(() => user.id, { onDelete: 'set null' }),
  accountedUntil: timestamp('accounted_until'),            // counted into usage_periods up to here; null until frames flow
  workerId: text('worker_id').notNull(),
  status: text('status').notNull().default('starting'),   // starting | running | ended | crashed
  endReason: text('end_reason'),
  encoder: text('encoder'),
  avgRttMs: real('avg_rtt_ms'),
  avgFps: real('avg_fps'),
  avgKbps: real('avg_kbps'),
  startedAt: timestamp('started_at').notNull().defaultNow(),
  endedAt: timestamp('ended_at'),
}, (t) => [index('browser_sessions_room_idx').on(t.roomId), index('browser_sessions_status_idx').on(t.status), index('browser_sessions_owner_idx').on(t.ownerId, t.status)]);

// Browser time per account and UTC calendar month. Nothing carries over; the allowance is set when the month's row is made
// and only ever raised during the month (an upgrade), never lowered or reset.
export const usagePeriods = pgTable('usage_periods', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
  startsAt: timestamp('starts_at').notNull(),
  endsAt: timestamp('ends_at').notNull(),
  allowanceSeconds: integer('allowance_seconds').notNull(),
  usedSeconds: integer('used_seconds').notNull().default(0),
  warned: integer('warned').notNull().default(0),          // highest warning sent: 1 = 80 %, 2 = 95 %, 3 = last 5 minutes, 4 = used up
}, (t) => [uniqueIndex('usage_periods_user_start_idx').on(t.userId, t.startsAt)]);

// Every Polar webhook delivery, written and applied in one transaction: a crash between the two cannot lose an event.
export const billingEvents = pgTable('billing_events', {
  eventId: text('event_id').primaryKey(),
  type: text('type'),
  payload: jsonb('payload').notNull(),
  receivedAt: timestamp('received_at').notNull().defaultNow(),
  processedAt: timestamp('processed_at'),
  error: text('error'),
});

export const userPreferences = pgTable('user_preferences', {
  userId: text('user_id').primaryKey().references(() => user.id, { onDelete: 'cascade' }),
  theme: text('theme').notNull().default('system'),
  defaultQuality: integer('default_quality').notNull().default(720),
  defaultViewport: text('default_viewport').notNull().default('desktop'),
  chatPanelOpen: boolean('chat_panel_open').notNull().default(true),
  defaultVolume: integer('default_volume').notNull().default(100),
  startMuted: boolean('start_muted').notNull().default(false),
  locale: text('locale').notNull().default('tr'),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

/** Browsers that asked for notifications (push.ts). Gone with the sign-in they were made under. */
export const pushSubscriptions = pgTable('push_subscriptions', {
  endpoint: text('endpoint').primaryKey(),
  userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
  sessionId: text('session_id').notNull().references(() => session.id, { onDelete: 'cascade' }),
  p256dh: text('p256dh').notNull(),
  auth: text('auth').notNull(),
  lang: text('lang').notNull().default('en'),
  rooms: boolean('rooms').notNull().default(true),    // a room of theirs was opened
  nights: boolean('nights').notNull().default(true),  // film nights planned and about to start
  createdAt: timestamp('created_at').notNull().defaultNow(),
}, (t) => [index('push_subscriptions_user_idx').on(t.userId)]);

// Which version of the terms / privacy notice each account accepted, and when.
export const userConsents = pgTable('user_consents', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
  version: text('version').notNull(),
  acceptedAt: timestamp('accepted_at').notNull().defaultNow(),
}, (t) => [uniqueIndex('user_consents_uq').on(t.userId, t.version)]);

export const reports = pgTable('reports', {
  id: uuid('id').primaryKey().defaultRandom(),
  roomId: uuid('room_id').references(() => rooms.id, { onDelete: 'set null' }),
  roomName: text('room_name').notNull(),  // kept so a report still says what it was about once the room is gone
  reporterId: text('reporter_id').references(() => user.id, { onDelete: 'set null' }),
  reason: text('reason').notNull(),
  detail: text('detail'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  resolvedAt: timestamp('resolved_at'),
}, (t) => [index('reports_open_idx').on(t.resolvedAt, t.createdAt)]);

export const workers = pgTable('workers', {
  id: text('id').primaryKey(),
  browserUrl: text('browser_url').notNull(),
  streamerUrl: text('streamer_url').notNull(),
  enabled: boolean('enabled').notNull().default(true),
  maxSessions: integer('max_sessions').notNull().default(4),
  // where it runs: rooms of accounts that may choose a region start on a worker of that region
  region: text('region').notNull().default(''),
  regionLabel: text('region_label').notNull().default(''),
  pingUrl: text('ping_url').notNull().default(''),  // a public address near the worker that browsers time to measure latency; '' = this site
  browser: text('browser').notNull().default('firefox'),  // party | firefox | chromium | brave | tor: every room opened on this server runs it
  roles: text('roles').array().notNull().default(sql`'{}'`),  // only owners holding one of these roles start rooms here; empty = everyone
  lastSeenAt: timestamp('last_seen_at'),
  lastHealth: jsonb('last_health'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

// What admins did in the panel: never anything from inside a room. Kept 180 days.
export const adminLog = pgTable('admin_log', {
  id: uuid('id').primaryKey().defaultRandom(),
  adminId: text('admin_id').references(() => user.id, { onDelete: 'set null' }),
  action: text('action').notNull(),
  target: text('target'),
  detail: jsonb('detail'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
}, (t) => [index('admin_log_at_idx').on(t.createdAt)]);

export const systemSettings = pgTable('system_settings', {
  key: text('key').primaryKey(),
  value: jsonb('value').notNull(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
  updatedBy: text('updated_by'),
});

// One row per account that has a plan other than the default: a Polar subscription, an admin's choice, or both.
// Holds only billing state (Polar ids, status, period end); never card details, which stay with Polar.
export const userPlans = pgTable('user_plans', {
  userId: text('user_id').primaryKey().references(() => user.id, { onDelete: 'cascade' }),
  manualPlan: text('manual_plan'),                 // no longer read: moved to user_roles by migrate.ts
  customerId: text('customer_id'),                 // Polar customer
  subscriptionId: text('subscription_id'),         // Polar subscription
  status: text('status'),                          // Polar status, or 'revoked' once access ended
  periodEnd: timestamp('period_end'),
  cancelAtPeriodEnd: boolean('cancel_at_period_end').notNull().default(false),
  pastDueSince: timestamp('past_due_since'),       // when the payment first failed: premium holds only for the grace period
  productId: text('product_id'),                   // the Polar product subscribed to: the roles that list it are granted
  eventAt: timestamp('event_at'),                  // newest webhook applied: an older one arriving late is ignored
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

// Roles: named sets of setting values. Every account gets the panel's settings; a role changes only the settings it lists
// (overrides), and an account with several roles gets the most generous value of each. A role comes from the admin
// (user_roles) or from a paid Polar subscription to one of its products.
export const roles = pgTable('roles', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  color: text('color').notNull().default('#4F97C8'),
  sort: integer('sort').notNull().default(0),
  products: text('products').array().notNull().default(sql`'{}'`),
  overrides: jsonb('overrides').notNull().default({}),
  /** Admin panel areas this role opens (see perms.ts). Only counted when the role was given by hand, never through a purchase. */
  perms: text('perms').array().notNull().default(sql`'{}'`),
  /** The one role every account gets on sign-up (Kullanıcı). Its values are the site's settings; an account with no role at all can do nothing. */
  base: boolean('base').notNull().default(false),
  /** Icon shown beside its holders' names in chat (a key of BADGES in plans.ts), '' for none. */
  badge: text('badge').notNull().default(''),
  /** Built-in staff roles that cannot be deleted: 'superadmin' or 'admin'; '' for every other role. */
  system: text('system').notNull().default(''),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});
export const userRoles = pgTable('user_roles', {
  userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
  roleId: uuid('role_id').notNull().references(() => roles.id, { onDelete: 'cascade' }),
  by: text('by'),
  at: timestamp('at').notNull().defaultNow(),
  expiresAt: timestamp('expires_at'),
}, (t) => [primaryKey({ columns: [t.userId, t.roleId], name: 'user_roles_pk' }), index('user_roles_role_idx').on(t.roleId)]);

/** Running costs the admin enters by hand (servers, domain, mail), set against Polar revenue on the finance page.
 *  `amount` in the smallest unit of the Polar currency; `every`: month, year or once. */
export const expenses = pgTable('expenses', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  category: text('category').notNull().default('other'),
  amount: integer('amount').notNull(),
  every: text('every').notNull().default('month'),
  startsOn: date('starts_on').notNull(),
  endsOn: date('ends_on'),
  note: text('note'),
  by: text('by'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

/** Desktop apps linked to an account. Only a hash of the token is kept; the token opens /api/desktop/* and nothing else. */
export const desktopDevices = pgTable('desktop_devices', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  tokenHash: text('token_hash').notNull().unique(),
  // The app's own sign-in: when that session ends, this row (and so the tunnel) goes with it. Null for apps from before 0.2.
  sessionId: text('session_id').references(() => session.id, { onDelete: 'cascade' }),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  lastSeenAt: timestamp('last_seen_at').notNull().defaultNow(),
}, (t) => [index('desktop_devices_user_idx').on(t.userId)]);
