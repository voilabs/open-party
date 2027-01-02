// opscreen: the picture of one room, from its X display straight to H.264 (or raw I420 for a hardware or VP8 encoder).
//
// It is driven by what the browser draws, not by a clock of its own: XDamage says which part of the screen changed, only
// that part is copied and converted, and x264 is told which macroblocks are the same as before, so it passes over them.
// Every picture the browser paints is taken once, right after it is finished. A free-running capture next to a browser
// with its own 60 Hz takes some pictures twice and misses others, which shows as judder on any machine.
//
// A still screen costs next to nothing: a few frames let the picture sharpen, then two a second keep the stream alive.
// When the machine is short of time the encoder does less per frame, then halves the frame rate evenly; with time to
// spare it spends more on quality, up to max-level.
#define _GNU_SOURCE
#include <gst/gst.h>
#include <gst/base/gstpushsrc.h>
#include <gst/video/video.h>
#include <X11/Xlib.h>
#include <X11/Xutil.h>
#include <X11/extensions/XShm.h>
#include <X11/extensions/Xdamage.h>
#include <X11/extensions/Xfixes.h>
#include <sys/ipc.h>
#include <sys/shm.h>
#include <sys/eventfd.h>
#include <poll.h>
#include <sched.h>
#include <stdint.h>
#include <stdio.h>
#include <string.h>
#include <unistd.h>
#include <x264.h>

GST_DEBUG_CATEGORY_STATIC(dbg);
#define GST_CAT_DEFAULT dbg
#define MAXR 12          // changed areas kept apart; more than that are joined
#define SETTLE_US 1000   // a picture is finished when nothing more was drawn for this long ...
#define SETTLE_MAX 4000  // ... but it is taken after this at the latest
#define LEVELS 4

typedef struct { int x0, y0, x1, y1; } Rect;
typedef struct { Rect r[MAXR]; int n; } Area;

typedef struct {
  GstPushSrc parent;
  // settings
  gchar *display; int vw, vh, ow, oh, fps, kbps, threads; gboolean raw, pointer, watching; int level_max;
  // X
  Display *x; Window root; Damage damage; int damage_ev, fixes_ev; XShmSegmentInfo shm; gboolean shared; Visual *visual; int depth;
  XFixesCursorImage *cur; gboolean cur_stale, cur_drawn; int px, py; Rect cur_rect;
  // picture
  guint8 *yuv, *out; int ys, cs, oys, ocs; gsize yuv_size, out_size; GstVideoConverter *scale; GstBuffer *held;
  Area dirty;
  // encoder
  x264_t *enc; x264_param_t p; guint8 *mbs; int mbw, mbh, level; gboolean fresh; int64_t last_pts;
  // timing
  gint wake, stop, key, bitrate_changed; int64_t turn, last_out, last_change, dirty_since, last_damage;
  double cost, every, rated; int64_t judged, level_at; int half; int64_t half_at; unsigned long long cpu_idle, cpu_all; double idle; int short_of, seen, uneven, patience; double gap;
  volatile gint64 frames;
} OpScreen;
typedef struct { GstPushSrcClass parent; } OpScreenClass;
GType op_screen_get_type(void);
G_DEFINE_TYPE(OpScreen, op_screen, GST_TYPE_PUSH_SRC)
#define SELF(o) ((OpScreen *)(o))
enum { P0, P_DISPLAY, P_VW, P_VH, P_OW, P_OH, P_FPS, P_KBPS, P_THREADS, P_RAW, P_POINTER, P_WATCHING, P_FRAMES, P_LEVEL, P_LEVEL_MAX, P_HALF, P_COST, P_IDLE };

static int64_t now_us(void) { return g_get_monotonic_time(); }
static void wake(OpScreen *s) { uint64_t one = 1; if (write(s->wake, &one, 8) < 0) {} }

// ---- areas ----
static gint64 size_of(Rect a) { return (gint64)(a.x1 - a.x0) * (a.y1 - a.y0); }
static Rect join(Rect a, Rect b) { return (Rect){ MIN(a.x0, b.x0), MIN(a.y0, b.y0), MAX(a.x1, b.x1), MAX(a.y1, b.y1) }; }
static void area_add(OpScreen *s, Rect a) {
  a.x0 = MAX(0, a.x0) & ~1; a.y0 = MAX(0, a.y0) & ~1; a.x1 = MIN(s->vw, (a.x1 + 1) & ~1); a.y1 = MIN(s->vh, (a.y1 + 1) & ~1);
  if (a.x1 <= a.x0 || a.y1 <= a.y0) return;
  Area *d = &s->dirty;
again:
  for (int i = 0; i < d->n; i++) { Rect u = join(a, d->r[i]);
    if (size_of(u) * 4 <= (size_of(a) + size_of(d->r[i])) * 5) { a = u; d->r[i] = d->r[--d->n]; goto again; } }
  if (d->n == MAXR) { int best = 0; gint64 grow = G_MAXINT64;
    for (int i = 0; i < d->n; i++) { gint64 g = size_of(join(a, d->r[i])) - size_of(d->r[i]); if (g < grow) { grow = g; best = i; } }
    a = join(a, d->r[best]); d->r[best] = d->r[--d->n]; goto again; }
  d->r[d->n++] = a;
}

// ---- colour: BGRX to I420, BT.709 limited range (what players assume for HD). Written so the compiler vectorises it. ----
#if defined(__x86_64__)
#define FAST __attribute__((target_clones("avx2", "default"), optimize("O3")))
#else
#define FAST __attribute__((optimize("O3")))
#endif
FAST static void row_y(const uint32_t *restrict p, uint8_t *restrict y, int n) {
  for (int i = 0; i < n; i++) { uint32_t v = p[i]; y[i] = (uint8_t)((((v >> 16 & 255) * 11966 + (v >> 8 & 255) * 40254 + (v & 255) * 4064 + 32768) >> 16) + 16); }
}
FAST static void row_uv(const uint32_t *restrict a, const uint32_t *restrict b, uint8_t *restrict u, uint8_t *restrict v, int n) {
  for (int i = 0; i < n; i++) {
    // Two channels at a time: red and blue sit 16 bits apart, so four pixels add up without touching each other.
    uint32_t p0 = a[2 * i], p1 = a[2 * i + 1], p2 = b[2 * i], p3 = b[2 * i + 1];
    uint32_t rb = (p0 & 0xff00ff) + (p1 & 0xff00ff) + (p2 & 0xff00ff) + (p3 & 0xff00ff);
    int32_t g = (int32_t)((p0 >> 8 & 255) + (p1 >> 8 & 255) + (p2 >> 8 & 255) + (p3 >> 8 & 255)), r = (int32_t)(rb >> 16), bl = (int32_t)(rb & 0xffff);
    u[i] = (uint8_t)((-6596 * r - 22189 * g + 28785 * bl + (128 << 18) + (1 << 17)) >> 18);
    v[i] = (uint8_t)((28785 * r - 26145 * g - 2640 * bl + (128 << 18) + (1 << 17)) >> 18);
  }
}

// ---- pointer ----
static void draw_pointer(OpScreen *s, uint32_t *px, Rect a) {
  XFixesCursorImage *c = s->cur; if (!c) return; int cx = s->px - c->xhot, cy = s->py - c->yhot, w = a.x1 - a.x0;
  for (int y = MAX(cy, a.y0); y < MIN(cy + c->height, a.y1); y++) for (int x = MAX(cx, a.x0); x < MIN(cx + c->width, a.x1); x++) {
    uint32_t f = (uint32_t)c->pixels[(y - cy) * c->width + x - cx], k = 255 - (f >> 24); if (k == 255) continue;
    uint32_t *d = &px[(y - a.y0) * w + x - a.x0], b = *d, o = 0;
    for (int sh = 0; sh < 24; sh += 8) { uint32_t v = (f >> sh & 255) + (((b >> sh & 255) * k + 127) / 255); o |= MIN(v, 255) << sh; }
    *d = o;
  }
}
/** Where the pointer is now; adds what it uncovers and covers to the changed area. */
static void follow_pointer(OpScreen *s) {
  if (!s->pointer) { if (s->cur_drawn) { area_add(s, s->cur_rect); s->cur_drawn = FALSE; } return; }
  Window w1, w2; int x, y, a, b; unsigned m; if (!XQueryPointer(s->x, s->root, &w1, &w2, &x, &y, &a, &b, &m)) return;
  if (s->cur && !s->cur_stale && s->cur_drawn && x == s->px && y == s->py) return;
  if (!s->cur || s->cur_stale) { if (s->cur) XFree(s->cur); s->cur = XFixesGetCursorImage(s->x); s->cur_stale = FALSE; }
  if (s->cur_drawn) area_add(s, s->cur_rect);
  s->px = x; s->py = y; s->cur_drawn = s->cur != NULL;
  if (s->cur) { s->cur_rect = (Rect){ x - s->cur->xhot, y - s->cur->yhot, x - s->cur->xhot + s->cur->width, y - s->cur->yhot + s->cur->height }; area_add(s, s->cur_rect); }
}

// ---- X ----
static void drain(OpScreen *s) {
  while (XPending(s->x)) { XEvent e; XNextEvent(s->x, &e);
    if (e.type == s->damage_ev + XDamageNotify) { XRectangle r = ((XDamageNotifyEvent *)&e)->area;
      s->last_damage = now_us(); if (!s->dirty.n) s->dirty_since = s->last_damage;
      area_add(s, (Rect){ r.x, r.y, r.x + r.width, r.y + r.height }); }
    else if (e.type == s->fixes_ev + XFixesCursorNotify) s->cur_stale = TRUE;
  }
}
/** Copies and converts everything in `a`. Damage drawn meanwhile stays noted for the next picture. */
static gboolean grab(OpScreen *s, const Area *a) {
  for (int i = 0; i < a->n; i++) { Rect r = a->r[i]; int w = r.x1 - r.x0, h = r.y1 - r.y0;
    XImage *im = XShmCreateImage(s->x, s->visual, s->depth, ZPixmap, s->shm.shmaddr, &s->shm, w, h); if (!im) return FALSE;
    gboolean ok = im->bits_per_pixel == 32 && (!s->shared || XShmGetImage(s->x, s->root, im, r.x0, r.y0, AllPlanes));
    im->data = NULL; XDestroyImage(im); if (!ok) return FALSE;
    if (!s->shared) { if (!(im = XGetImage(s->x, s->root, r.x0, r.y0, w, h, AllPlanes, ZPixmap))) return FALSE;
      for (int y = 0; y < h; y++) memcpy(s->shm.shmaddr + (gsize)y * w * 4, im->data + (gsize)y * im->bytes_per_line, w * 4);
      XDestroyImage(im); }
    uint32_t *px = (uint32_t *)s->shm.shmaddr; if (s->cur_drawn) draw_pointer(s, px, r);
    guint8 *Y = s->yuv, *U = Y + s->ys * s->vh, *V = U + s->cs * (s->vh / 2);
    for (int y = 0; y < h; y += 2) { const uint32_t *l = px + y * w; int oy = r.y0 + y;
      row_y(l, Y + oy * s->ys + r.x0, w); row_y(l + w, Y + (oy + 1) * s->ys + r.x0, w);
      row_uv(l, l + w, U + oy / 2 * s->cs + r.x0 / 2, V + oy / 2 * s->cs + r.x0 / 2, w / 2); }
  }
  return TRUE;
}

// ---- encoder ----
static void set_level(OpScreen *s, int l) {
  x264_param_t *p = &s->p; s->level = l; s->level_at = now_us();
  p->b_deblocking_filter = l > 0;
  p->analyse.intra = X264_ANALYSE_I4x4; p->analyse.inter = l >= 2 ? X264_ANALYSE_I4x4 | X264_ANALYSE_PSUB16x16 : l ? X264_ANALYSE_I4x4 : 0;
  p->analyse.i_me_method = l >= 2 ? X264_ME_HEX : X264_ME_DIA;
  p->analyse.i_subpel_refine = (int[LEVELS]){ 1, 1, 2, 4 }[l];
  p->i_frame_reference = l >= 3 ? 2 : 1;
}
static void set_rate(OpScreen *s) {
  // x264 shares the bits out as if every frame of the room's rate came (its own variable-rate mode would hold each picture
  // back by one). A page that draws 30 times a second in a 60 room gets twice the bits per picture this way.
  s->rated = s->every; s->p.rc.i_bitrate = s->p.rc.i_vbv_max_bitrate = (int)(s->kbps * s->every * s->fps / 1e6);
  s->p.rc.i_vbv_buffer_size = MAX(s->kbps * 2 / 5, s->p.rc.i_bitrate / s->fps + 1);   // 400 ms: no picture is larger than the line carries in that time
}
static gboolean open_encoder(OpScreen *s) {
  x264_param_t *p = &s->p; x264_param_default_preset(p, "superfast", "zerolatency");
  p->i_log_level = X264_LOG_WARNING; p->i_width = s->ow; p->i_height = s->oh; p->i_csp = X264_CSP_I420;
  p->i_threads = MAX(1, s->threads); p->b_sliced_threads = p->i_threads > 1;
  p->i_fps_num = s->fps; p->i_fps_den = 1; p->b_vfr_input = 0; s->every = 1e6 / s->fps;
  // Keyframes come when somebody joins or lost one (they ask). One every 2 s would eat the bits of the pictures around it.
  p->i_keyint_max = s->fps * 20; p->i_scenecut_threshold = 0;
  p->b_repeat_headers = 1; p->b_annexb = 1; p->b_aud = 0; p->i_bframe = 0; p->b_cabac = 0; p->analyse.i_weighted_pred = 0; p->analyse.b_transform_8x8 = 0;
  p->analyse.b_mb_info = 1; p->rc.i_aq_mode = X264_AQ_VARIANCE; p->rc.f_aq_strength = 0.8; p->rc.i_rc_method = X264_RC_ABR; p->rc.b_mb_tree = 0; p->rc.i_lookahead = 0;
  p->vui.b_fullrange = 0; p->vui.i_colorprim = p->vui.i_transfer = p->vui.i_colmatrix = 1;
  set_rate(s); set_level(s, LEVELS - 1); if (x264_param_apply_profile(p, "baseline") < 0) return FALSE;
  s->enc = x264_encoder_open(p); if (!s->enc) return FALSE;
  set_level(s, MIN(1, s->level_max)); x264_encoder_reconfig(s->enc, p);
  s->mbw = (s->ow + 15) / 16; s->mbh = (s->oh + 15) / 16; s->mbs = g_malloc0(s->mbw * s->mbh); s->last_pts = -1; s->fresh = TRUE;
  return TRUE;
}
static GstBuffer *encode(OpScreen *s, const Area *a, gboolean key) {
  memset(s->mbs, X264_MBINFO_CONSTANT, s->mbw * s->mbh);
  gboolean scaled = s->scale != NULL; int pad = scaled ? 4 : 0;   // scaling spreads a change to its neighbours
  for (int i = 0; i < a->n; i++) { Rect r = a->r[i];
    int x0 = MAX(0, r.x0 * s->ow / s->vw - pad) / 16, x1 = MIN(s->ow - 1, r.x1 * s->ow / s->vw + pad - !scaled) / 16, y0 = MAX(0, r.y0 * s->oh / s->vh - pad) / 16, y1 = MIN(s->oh - 1, r.y1 * s->oh / s->vh + pad - !scaled) / 16;
    for (int y = y0; y <= y1; y++) memset(s->mbs + y * s->mbw + x0, 0, x1 - x0 + 1); }
  x264_picture_t in, res; x264_picture_init(&in);
  guint8 *b = scaled ? s->out : s->yuv; int ys = scaled ? s->oys : s->ys, cs = scaled ? s->ocs : s->cs, h = scaled ? s->oh : s->vh;
  in.img.i_csp = X264_CSP_I420; in.img.i_plane = 3; in.img.plane[0] = b; in.img.plane[1] = b + ys * h; in.img.plane[2] = b + ys * h + cs * (h / 2);
  in.img.i_stride[0] = ys; in.img.i_stride[1] = in.img.i_stride[2] = cs;
  in.i_pts = ++s->last_pts; in.prop.mb_info = s->mbs;
  in.i_type = key || s->fresh ? X264_TYPE_IDR : X264_TYPE_AUTO; s->fresh = FALSE;
  x264_nal_t *nal; int n, size = x264_encoder_encode(s->enc, &nal, &n, &in, &res); if (size <= 0) return NULL;
  GstBuffer *o = gst_buffer_new_allocate(NULL, size, NULL); gst_buffer_fill(o, 0, nal[0].p_payload, size);
  if (!res.b_keyframe) GST_BUFFER_FLAG_SET(o, GST_BUFFER_FLAG_DELTA_UNIT);
  return o;
}
/** How much of the processors this container may use is idle (they serve the browsers and other rooms too). */
static void read_cpu(OpScreen *s) {
  FILE *f = fopen("/proc/stat", "r"); if (!f) return; char line[256]; unsigned long long all = 0, id = 0; cpu_set_t mine; gboolean known = !sched_getaffinity(0, sizeof mine, &mine);
  while (fgets(line, sizeof line, f)) { int n; unsigned long long v[8] = { 0 };
    if (sscanf(line, "cpu%d %llu %llu %llu %llu %llu %llu %llu %llu", &n, v, v + 1, v + 2, v + 3, v + 4, v + 5, v + 6, v + 7) != 9 || n >= CPU_SETSIZE || (known && !CPU_ISSET(n, &mine))) continue;
    for (int i = 0; i < 8; i++) all += v[i]; id += v[3] + v[4]; }
  if (s->cpu_all && all > s->cpu_all) s->idle = (double)(id - s->cpu_idle) / (all - s->cpu_all);
  s->cpu_all = all; s->cpu_idle = id; fclose(f);
}
/** Once a second: how much of a frame's time the picture takes, how evenly they came, and whether the machine has any time
 *  to spare. The browser needs the same processors, so quality only goes up while a good part of them is idle. */
static void judge(OpScreen *s, int64_t t, int64_t since) {
  // Uneven: the page drew at full pace and then missed one, or left a hole. A film's own 24 or 30 pictures are neither.
  double every = 1e6 / s->fps * (s->half ? 2 : 1), g = since / every; s->seen++;
  if ((g > 1.6 && s->gap < 1.4) || g > 3.4) s->uneven++;
  s->gap = g;
  if (t - s->judged < 1000000) return;
  double secs = (t - s->judged) / 1e6, use = s->cost / every; gboolean rough = s->seen >= 8 && s->uneven * 8 > s->seen; s->judged = t; s->seen = s->uneven = 0; read_cpu(s);
  if (secs > 2) return;   // the first second after a pause says nothing
  int was = s->level, half = s->half, floor = use > 0.55 ? 0 : 1;
  if (!s->raw) {
    if ((use > 0.55 || s->idle < 0.12) && s->level > floor) set_level(s, s->level - 1);
    else if (use < 0.30 && !s->half && (s->idle > 0.40 || !s->level) && s->level < s->level_max && t - s->level_at > 4000000) set_level(s, s->level + 1);
    if (s->level != was) x264_encoder_reconfig(s->enc, &s->p);
  }
  // Every second frame, evenly, looks better than 60 with holes. The browser is told too (stream.py) and draws half as often,
  // which frees more than the encoder does. Then all of them are tried again, less and less often while it does not hold.
  gboolean lost = s->fps > 30 && (use > 0.90 || (rough && s->idle < 0.10)); s->short_of = lost ? s->short_of + 1 : MAX(0, s->short_of - 1);
  if (!s->half && s->short_of >= 4) { s->patience = t - s->half_at < 30000000 ? MIN(s->patience * 2, 160) : 10; s->half = 1; s->half_at = t; s->short_of = 0; }
  else if (s->half && use < 0.40 && !rough && t - s->half_at > s->patience * (s->idle < 0.10 ? 3 : 1) * (int64_t)1000000) { s->half = 0; s->half_at = t; s->short_of = 0; }
  if (s->level != was || s->half != half) GST_INFO_OBJECT(s, "level %d half %d (frame %.1f ms, idle %.0f%%)", s->level, s->half, s->cost / 1000, s->idle * 100);
}

// ---- source ----
static GstFlowReturn create(GstPushSrc *src, GstBuffer **buf) {
  OpScreen *s = SELF(src); GstClockTime pts;
  for (;;) {
    if (g_atomic_int_get(&s->stop)) return GST_FLOW_FLUSHING;
    drain(s); int64_t t = now_us(), gap = 1000000 / s->fps * (s->half ? 2 : 1), due, until;
    // The browser paints at the room's frame rate already: a little early is its timer's jitter, not a faster picture.
    int64_t next = s->last_out + (s->half ? gap * 9 / 10 : gap * 7 / 10);
    // Below 60 the browser may still paint 60 times a second: counted from the last picture, a 30 room got 43 uneven ones and
    // 48 would let all 60 through. So each picture has its own turn, and one that came late does not move the turns after it.
    if (s->fps < 60) next = MAX(s->last_out + gap / 4, s->turn - gap / 4);
    if (g_atomic_int_get(&s->key) && t - s->last_out >= gap / 2) break;
    gboolean steered = s->watching && (s->pointer || s->cur_drawn);
    if (steered && t >= next) { follow_pointer(s); if (s->dirty.n && !s->dirty_since) s->dirty_since = t; }
    if (!s->watching) due = s->last_out + 2000000;
    else if (s->dirty.n) due = MAX(next, MIN(s->dirty_since + SETTLE_MAX, s->last_damage + SETTLE_US));
    else due = s->last_out + (t - s->last_change < 600000 ? 66000 : 500000);   // still: sharpen quickly, then just stay alive
    if (t >= due) break;
    until = steered && !s->dirty.n ? MIN(due, t < next ? next : t + 8000) : due;
    struct pollfd q[2] = { { s->wake, POLLIN, 0 }, { ConnectionNumber(s->x), POLLIN, 0 } };
    struct timespec ts = { (until - t) / 1000000, (until - t) % 1000000 * 1000 };
    ppoll(q, s->watching ? 2 : 1, &ts, NULL);   // nobody watching: what is drawn can wait
    if (q[0].revents) { uint64_t v; if (read(s->wake, &v, 8) < 0) {} }
  }
  int64_t t0 = now_us(); gboolean key = g_atomic_int_compare_and_exchange(&s->key, 1, 0);
  Area a = s->dirty; s->dirty.n = 0; s->dirty_since = 0;
  if (a.n) { XDamageSubtract(s->x, s->damage, None, None);
    if (!grab(s, &a)) { GST_ELEMENT_ERROR(s, RESOURCE, READ, ("the display is gone"), (NULL)); return GST_FLOW_ERROR; }
    s->last_change = t0; }
  GstClock *c = gst_element_get_clock(GST_ELEMENT(s)); pts = c ? gst_clock_get_time(c) - gst_element_get_base_time(GST_ELEMENT(s)) : 0; if (c) gst_object_unref(c);
  if (s->scale && a.n) {
    GstVideoInfo vi, vo; gst_video_info_set_format(&vi, GST_VIDEO_FORMAT_I420, s->vw, s->vh); gst_video_info_set_format(&vo, GST_VIDEO_FORMAT_I420, s->ow, s->oh);
    GstBuffer *bi = gst_buffer_new_wrapped_full(0, s->yuv, s->yuv_size, 0, s->yuv_size, NULL, NULL), *bo = gst_buffer_new_wrapped_full(0, s->out, s->out_size, 0, s->out_size, NULL, NULL); GstVideoFrame fi, fo;
    gst_video_frame_map(&fi, &vi, bi, GST_MAP_READ); gst_video_frame_map(&fo, &vo, bo, GST_MAP_WRITE); gst_video_converter_frame(s->scale, &fi, &fo); gst_video_frame_unmap(&fi); gst_video_frame_unmap(&fo); gst_buffer_unref(bi); gst_buffer_unref(bo); }
  if (s->raw) { gconstpointer d = s->scale ? s->out : s->yuv; gsize z = s->scale ? s->out_size : s->yuv_size; *buf = gst_buffer_new_allocate(NULL, z, NULL); gst_buffer_fill(*buf, 0, d, z); }
  else {
    // How often pictures come: faster counts at once (or the first ones after a pause would be far too large), slower gradually.
    double d = CLAMP((double)(t0 - s->last_out), 1e6 / s->fps, 100000); s->every += (d - s->every) * (d < s->every ? 0.6 : 0.1);
    if (g_atomic_int_compare_and_exchange(&s->bitrate_changed, 1, 0) || s->every < s->rated * 0.9 || s->every > s->rated * 1.15) { set_rate(s); x264_encoder_reconfig(s->enc, &s->p); }
    if (!(*buf = encode(s, &a, key))) { GST_ELEMENT_ERROR(s, STREAM, ENCODE, ("x264 failed"), (NULL)); return GST_FLOW_ERROR; }
  }
  GST_BUFFER_PTS(*buf) = GST_BUFFER_DTS(*buf) = pts; GST_BUFFER_DURATION(*buf) = GST_CLOCK_TIME_NONE;
  int64_t t1 = now_us(); if (a.n) { s->cost += ((double)(t1 - t0) - s->cost) * 0.06; if (s->watching) judge(s, t1, t0 - s->last_out); }
  // Paced by when it was due, not by when it was done: a late frame does not push all later ones back.
  int64_t gap = 1000000 / s->fps * (s->half ? 2 : 1); s->turn = s->turn < t0 - gap ? t0 + gap : MIN(s->turn + gap, t0 + gap * 5 / 4);
  s->last_out = t0; __atomic_add_fetch(&s->frames, 1, __ATOMIC_RELAXED);
  return GST_FLOW_OK;
}

static GstCaps *get_caps(GstBaseSrc *b, GstCaps *filter) {
  OpScreen *s = SELF(b); GstCaps *c = s->raw ? gst_caps_new_simple("video/x-raw", "format", G_TYPE_STRING, "I420", "colorimetry", G_TYPE_STRING, "bt709", "interlace-mode", G_TYPE_STRING, "progressive", NULL)
    : gst_caps_new_simple("video/x-h264", "stream-format", G_TYPE_STRING, "byte-stream", "alignment", G_TYPE_STRING, "au", "profile", G_TYPE_STRING, "constrained-baseline", NULL);
  gst_caps_set_simple(c, "width", G_TYPE_INT, s->ow, "height", G_TYPE_INT, s->oh, "framerate", GST_TYPE_FRACTION, s->fps, 1, "pixel-aspect-ratio", GST_TYPE_FRACTION, 1, 1, NULL);
  if (filter) { GstCaps *i = gst_caps_intersect(filter, c); gst_caps_unref(c); return i; } return c;
}
static gboolean refused; static int on_refused(Display *x, XErrorEvent *e) { (void)x; (void)e; refused = TRUE; return 0; }
static gboolean stop(GstBaseSrc *b) {
  OpScreen *s = SELF(b);
  if (s->enc) x264_encoder_close(s->enc); s->enc = NULL; g_clear_pointer(&s->mbs, g_free); g_clear_pointer(&s->scale, gst_video_converter_free);
  if (s->cur) XFree(s->cur); s->cur = NULL;
  if (s->x) { if (s->shm.shmaddr) { if (s->shared) XShmDetach(s->x, &s->shm); shmdt(s->shm.shmaddr); s->shm.shmaddr = NULL; } XCloseDisplay(s->x); s->x = NULL; }
  free(s->yuv); free(s->out); s->yuv = s->out = NULL; return TRUE;
}
static gboolean start(GstBaseSrc *b) {
  OpScreen *s = SELF(b); int e, err;
#define FAIL(m) do { GST_ELEMENT_ERROR(s, RESOURCE, OPEN_READ, (m), (NULL)); stop(b); return FALSE; } while (0)
  if (!(s->x = XOpenDisplay(s->display))) FAIL("cannot open the display");
  int sc = DefaultScreen(s->x); s->root = RootWindow(s->x, sc); s->visual = DefaultVisual(s->x, sc); s->depth = DefaultDepth(s->x, sc);
  s->vw = MIN(s->vw, DisplayWidth(s->x, sc)) & ~1; s->vh = MIN(s->vh, DisplayHeight(s->x, sc)) & ~1;
  if (!XShmQueryExtension(s->x) || !XDamageQueryExtension(s->x, &s->damage_ev, &err) || !XFixesQueryExtension(s->x, &s->fixes_ev, &err)) FAIL("the display lacks MIT-SHM, DAMAGE or XFIXES");
  XDamageQueryVersion(s->x, &e, &err); XFixesQueryVersion(s->x, &e, &err);
  s->shm.shmid = shmget(IPC_PRIVATE, (gsize)s->vw * s->vh * 4, IPC_CREAT | 0600); if (s->shm.shmid < 0) FAIL("no shared memory");
  s->shm.shmaddr = shmat(s->shm.shmid, NULL, 0); s->shm.readOnly = False; if (s->shm.shmaddr == (void *)-1) { s->shm.shmaddr = NULL; FAIL("no shared memory"); }
  // A display in another IPC namespace can't open our memory: then the pixels come over its socket, slower but the same.
  XSync(s->x, False); refused = FALSE; int (*was)(Display *, XErrorEvent *) = XSetErrorHandler(on_refused);
  XShmAttach(s->x, &s->shm); XSync(s->x, False); XSetErrorHandler(was); s->shared = !refused;
  if (!s->shared) GST_WARNING_OBJECT(s, "no shared memory with the display, reading it over the socket");
  shmctl(s->shm.shmid, IPC_RMID, NULL);   // goes away with the last user
  s->damage = XDamageCreate(s->x, s->root, XDamageReportDeltaRectangles); XFixesSelectCursorInput(s->x, s->root, XFixesDisplayCursorNotifyMask); XSync(s->x, False);
  GstVideoInfo vi, vo; gst_video_info_set_format(&vi, GST_VIDEO_FORMAT_I420, s->vw, s->vh); gst_video_info_set_format(&vo, GST_VIDEO_FORMAT_I420, s->ow, s->oh);
  s->ys = GST_VIDEO_INFO_PLANE_STRIDE(&vi, 0); s->cs = GST_VIDEO_INFO_PLANE_STRIDE(&vi, 1); s->yuv_size = GST_VIDEO_INFO_SIZE(&vi); s->yuv = aligned_alloc(64, (s->yuv_size + 127) & ~63);
  s->oys = GST_VIDEO_INFO_PLANE_STRIDE(&vo, 0); s->ocs = GST_VIDEO_INFO_PLANE_STRIDE(&vo, 1); s->out_size = GST_VIDEO_INFO_SIZE(&vo);
  if (s->ow != s->vw || s->oh != s->vh) { s->out = aligned_alloc(64, (s->out_size + 127) & ~63);
    s->scale = gst_video_converter_new(&vi, &vo, gst_structure_new("o", GST_VIDEO_CONVERTER_OPT_RESAMPLER_METHOD, GST_TYPE_VIDEO_RESAMPLER_METHOD, GST_VIDEO_RESAMPLER_METHOD_LINEAR, NULL)); }
  if (!s->raw && !open_encoder(s)) FAIL("x264 did not start");
  s->dirty.n = 0; area_add(s, (Rect){ 0, 0, s->vw, s->vh }); s->dirty_since = now_us(); s->last_out = s->turn = 0; s->last_change = s->judged = now_us(); s->cost = 0; s->idle = 0.5; s->half = 0; s->cpu_all = 0; s->stop = 0; s->seen = s->uneven = s->short_of = 0; s->gap = 9; s->patience = 10; s->half_at = -100000000;
  gst_base_src_set_blocksize(b, s->out_size); return TRUE;
}
static gboolean negotiate(GstBaseSrc *b) { GstCaps *c = get_caps(b, NULL); gboolean ok = gst_base_src_set_caps(b, c); gst_caps_unref(c); return ok; }
static gboolean unlock(GstBaseSrc *b) { g_atomic_int_set(&SELF(b)->stop, 1); wake(SELF(b)); return TRUE; }
static gboolean unlock_stop(GstBaseSrc *b) { g_atomic_int_set(&SELF(b)->stop, 0); return TRUE; }
static gboolean on_event(GstBaseSrc *b, GstEvent *e) {
  if (GST_EVENT_TYPE(e) == GST_EVENT_CUSTOM_UPSTREAM && gst_video_event_is_force_key_unit(e)) { g_atomic_int_set(&SELF(b)->key, 1); wake(SELF(b)); return TRUE; }
  return GST_BASE_SRC_CLASS(op_screen_parent_class)->event(b, e);
}
static void set_prop(GObject *o, guint id, const GValue *v, GParamSpec *ps) {
  OpScreen *s = SELF(o);
  switch (id) {
    case P_DISPLAY: g_free(s->display); s->display = g_value_dup_string(v); break;
    case P_VW: s->vw = g_value_get_int(v); break; case P_VH: s->vh = g_value_get_int(v); break;
    case P_OW: s->ow = g_value_get_int(v) & ~1; break; case P_OH: s->oh = g_value_get_int(v) & ~1; break;
    case P_FPS: s->fps = g_value_get_int(v); break; case P_THREADS: s->threads = g_value_get_int(v); break; case P_RAW: s->raw = g_value_get_boolean(v); break;
    case P_KBPS: s->kbps = g_value_get_int(v); g_atomic_int_set(&s->bitrate_changed, 1); break;
    case P_POINTER: s->pointer = g_value_get_boolean(v); wake(s); break; case P_WATCHING: s->watching = g_value_get_boolean(v); wake(s); break;
    case P_LEVEL_MAX: s->level_max = g_value_get_int(v); break;
    default: G_OBJECT_WARN_INVALID_PROPERTY_ID(o, id, ps);
  }
}
static void get_prop(GObject *o, guint id, GValue *v, GParamSpec *ps) {
  OpScreen *s = SELF(o);
  switch (id) {
    case P_FRAMES: g_value_set_int64(v, __atomic_load_n(&s->frames, __ATOMIC_RELAXED)); break; case P_LEVEL: g_value_set_int(v, s->level); break;
    case P_HALF: g_value_set_boolean(v, s->half); break; case P_COST: g_value_set_double(v, s->cost / 1000); break; case P_IDLE: g_value_set_double(v, s->idle); break; case P_KBPS: g_value_set_int(v, s->kbps); break; case P_POINTER: g_value_set_boolean(v, s->pointer); break;
    default: G_OBJECT_WARN_INVALID_PROPERTY_ID(o, id, ps);
  }
}
static void finalize(GObject *o) { g_free(SELF(o)->display); close(SELF(o)->wake); G_OBJECT_CLASS(op_screen_parent_class)->finalize(o); }
static void op_screen_init(OpScreen *s) {
  s->vw = s->ow = 1280; s->vh = s->oh = 720; s->fps = 30; s->kbps = 3000; s->threads = 1; s->watching = TRUE; s->level_max = LEVELS - 1; s->wake = eventfd(0, EFD_NONBLOCK | EFD_CLOEXEC);
  gst_base_src_set_live(GST_BASE_SRC(s), TRUE); gst_base_src_set_format(GST_BASE_SRC(s), GST_FORMAT_TIME);
}
static GstStaticPadTemplate tmpl = GST_STATIC_PAD_TEMPLATE("src", GST_PAD_SRC, GST_PAD_ALWAYS, GST_STATIC_CAPS("video/x-h264, stream-format=byte-stream, alignment=au; video/x-raw, format=I420"));
static void op_screen_class_init(OpScreenClass *k) {
  GObjectClass *g = G_OBJECT_CLASS(k); GstBaseSrcClass *b = GST_BASE_SRC_CLASS(k); g->set_property = set_prop; g->get_property = get_prop; g->finalize = finalize;
#define INT(id, n, lo, hi, d) g_object_class_install_property(g, id, g_param_spec_int(n, n, n, lo, hi, d, G_PARAM_READWRITE | G_PARAM_STATIC_STRINGS))
#define BOOL(id, n, d, f) g_object_class_install_property(g, id, g_param_spec_boolean(n, n, n, d, f | G_PARAM_STATIC_STRINGS))
  g_object_class_install_property(g, P_DISPLAY, g_param_spec_string("display-name", "display-name", "display-name", NULL, G_PARAM_WRITABLE | G_PARAM_STATIC_STRINGS));
  INT(P_VW, "view-width", 16, 8192, 1280); INT(P_VH, "view-height", 16, 8192, 720); INT(P_OW, "width", 16, 8192, 1280); INT(P_OH, "height", 16, 8192, 720);
  INT(P_FPS, "fps", 1, 120, 30); INT(P_KBPS, "bitrate", 100, 100000, 3000); INT(P_THREADS, "threads", 1, 16, 1); INT(P_LEVEL_MAX, "max-level", 0, LEVELS - 1, LEVELS - 1);
  BOOL(P_RAW, "raw", FALSE, G_PARAM_WRITABLE); BOOL(P_POINTER, "show-pointer", FALSE, G_PARAM_READWRITE); BOOL(P_WATCHING, "watching", TRUE, G_PARAM_WRITABLE); BOOL(P_HALF, "half", FALSE, G_PARAM_READABLE);
  g_object_class_install_property(g, P_FRAMES, g_param_spec_int64("frames", "frames", "frames", 0, G_MAXINT64, 0, G_PARAM_READABLE | G_PARAM_STATIC_STRINGS));
  g_object_class_install_property(g, P_LEVEL, g_param_spec_int("level", "level", "level", 0, LEVELS, 0, G_PARAM_READABLE | G_PARAM_STATIC_STRINGS));
  g_object_class_install_property(g, P_COST, g_param_spec_double("cost", "cost", "ms per frame", 0, 1e6, 0, G_PARAM_READABLE | G_PARAM_STATIC_STRINGS));
  g_object_class_install_property(g, P_IDLE, g_param_spec_double("idle", "idle", "share of the processors that is idle", 0, 1, 0, G_PARAM_READABLE | G_PARAM_STATIC_STRINGS));
  gst_element_class_add_static_pad_template(GST_ELEMENT_CLASS(k), &tmpl); gst_element_class_set_static_metadata(GST_ELEMENT_CLASS(k), "Open Party screen", "Source/Video", "A room's display, encoded where it changed", "Open Party");
  b->start = start; b->stop = stop; b->get_caps = get_caps; b->negotiate = negotiate; b->unlock = unlock; b->unlock_stop = unlock_stop; b->event = on_event; GST_PUSH_SRC_CLASS(k)->create = create;
}
static gboolean plugin_init(GstPlugin *p) { GST_DEBUG_CATEGORY_INIT(dbg, "opscreen", 0, "room screen"); return gst_element_register(p, "opscreen", GST_RANK_NONE, op_screen_get_type()); }
#define PACKAGE "openparty"
GST_PLUGIN_DEFINE(GST_VERSION_MAJOR, GST_VERSION_MINOR, opscreen, "Open Party screen capture", plugin_init, "1", "GPL", "openparty", "https://openparty.me")
