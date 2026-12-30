// The system's own windows (print, open a file, save as) never show in a room: whoever asks for one is told "cancelled" at once.
// The engine has no switch for the print window, and a page can reach it through an empty frame, before any script of ours is
// there. Loaded in front of the browser (LD_PRELOAD); it steps in where a GTK dialog would be shown.
#define _GNU_SOURCE
#include <dlfcn.h>
#include <stddef.h>
#include <string.h>
#if defined(__aarch64__)
#define FIRST "GLIBC_2.17"
#else
#define FIRST "GLIBC_2.2.5"
#endif
typedef void *(*Find)(void *, const char *);
static void *real(void *lib, const char *name) { static Find f; if (!f) f = (Find)dlvsym(RTLD_NEXT, "dlsym", FIRST); return f(lib, name); }
static void *gtk(const char *name) { static void *lib; if (!lib) lib = dlopen("libgtk-3.so.0", RTLD_LAZY); return real(lib, name); }

static int cancel(void *w) { ((void (*)(void *, int))gtk("gtk_dialog_response"))(w, -6 /* GTK_RESPONSE_CANCEL */); ((void (*)(void *))gtk("g_object_unref"))(w); return 0; }
static int dialog(void *w) {
  if (!w || !((int (*)(void *, unsigned long))gtk("g_type_check_instance_is_a"))(w, ((unsigned long (*)(void))gtk("gtk_dialog_get_type"))())) return 0;
  ((void *(*)(void *))gtk("g_object_ref"))(w); ((unsigned (*)(int (*)(void *), void *))gtk("g_idle_add"))(cancel, w); return 1;
}
#define INSTEAD(name) void name(void *w) { if (!dialog(w)) ((void (*)(void *))gtk(#name))(w); }
INSTEAD(gtk_widget_show) INSTEAD(gtk_widget_show_all) INSTEAD(gtk_window_present)
void gtk_window_present_with_time(void *w, unsigned t) { if (!dialog(w)) ((void (*)(void *, unsigned))gtk("gtk_window_present_with_time"))(w, t); }
int gtk_dialog_run(void *w) { (void)w; return -6; }
void gtk_native_dialog_show(void *w) { ((void (*)(void *, const char *, ...))gtk("g_signal_emit_by_name"))(w, "response", -6); }
int gtk_native_dialog_run(void *w) { (void)w; return -6; }

// The engine looks the toolkit's functions up by name as well.
void *dlsym(void *lib, const char *name) {
  static const struct { const char *name; void *f; } ours[] = { { "gtk_widget_show", gtk_widget_show }, { "gtk_widget_show_all", gtk_widget_show_all }, { "gtk_window_present", gtk_window_present }, { "gtk_window_present_with_time", gtk_window_present_with_time },
    { "gtk_dialog_run", gtk_dialog_run }, { "gtk_native_dialog_show", gtk_native_dialog_show }, { "gtk_native_dialog_run", gtk_native_dialog_run } };
  if (!strncmp(name, "gtk_", 4)) for (size_t i = 0; i < sizeof ours / sizeof *ours; i++) if (!strcmp(name, ours[i].name)) return ours[i].f;
  return real(lib, name);
}
