// Hides what motion.ts is about to bring in, so it does not flash; gives up by itself if that file never comes.
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const h = document.documentElement;
  h.classList.add('anim');
  setTimeout(() => h.classList.remove('anim'), 2500);
}
