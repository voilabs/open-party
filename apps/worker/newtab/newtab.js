// An address goes straight to the site; anything else is searched with Encriva.
const form = document.querySelector('form'), q = form.querySelector('input[name=q]');
form.addEventListener('submit', (e) => {
  const v = q.value.trim(); if (!v) { e.preventDefault(); return; }
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(v)) { e.preventDefault(); location.href = v; }
  else if (!/\s/.test(v) && /^[^\s/]+\.[a-z]{2,}(?::\d+)?(\/.*)?$/i.test(v)) { e.preventDefault(); location.href = 'https://' + v; }
});
q.focus();
