// The tabs, the address bar, the menus and a page's questions. All it knows comes from main.js.
const $ = (id) => document.getElementById(id), svg = (n) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), u = document.createElementNS('http://www.w3.org/2000/svg', 'use'); u.setAttribute('href', `#${n}`); s.append(u); return s; };
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const url = $('url'), over = $('over'), tabs = new Map(); let st = { tabs: [] }, first = true;

function tab(id) {
  const e = el('div', first ? 'tab' : 'tab in'), pic = el('span', 'pic'), name = el('span', 'name'), ear = el('button', 'b ear'), shut = el('button', 'b shut'); ear.append(svg('loud')); shut.append(svg('x')); shut.setAttribute('aria-label', 'Close tab'); e.setAttribute('role', 'tab');
  e.append(pic, name, ear, shut); e.addEventListener('animationend', () => e.classList.remove('in'));
  shut.onclick = () => ow.send('close', id); ear.onclick = () => ow.send('mute', id); for (const b of [ear, shut]) b.onpointerdown = (v) => v.stopPropagation();
  e.onauxclick = (v) => v.button === 1 && ow.send('close', id);
  // Held and moved sideways: the tab goes along, the others make room.
  e.onpointerdown = (v) => { if (v.button) return; ow.send('show', id); const x = v.clientX, from = st.tabs.findIndex((t) => t.id === id), w = e.offsetWidth + 4; let to = from; e.setPointerCapture(v.pointerId);
    e.onpointermove = (m) => { const d = m.clientX - x; if (!e.classList.contains('held') && Math.abs(d) < 6) return; e.classList.add('held'); e.style.translate = `${d}px 0`; to = Math.max(0, Math.min(st.tabs.length - 1, from + Math.round(d / w)));
      st.tabs.forEach((t, i) => { if (t.id !== id) tabs.get(t.id).e.style.translate = i > from && i <= to ? `${-w}px 0` : i < from && i >= to ? `${w}px 0` : ''; }); };
    e.onpointerup = e.onpointercancel = () => { e.onpointermove = e.onpointerup = e.onpointercancel = null; e.classList.remove('held'); for (const t of tabs.values()) { t.e.style.transition = 'none'; t.e.style.translate = ''; requestAnimationFrame(() => (t.e.style.transition = '')); } if (to !== from) { const l = [...st.tabs]; l.splice(to, 0, ...l.splice(from, 1)); draw({ ...st, tabs: l }); ow.send('move', [id, to]); } }; };
  return { e, pic, name, ear, icon: null };
}
function draw(s) {
  st = s; const list = $('tabs'); list.classList.toggle('one', s.tabs.length === 1);
  for (const [id, t] of tabs) if (!s.tabs.some((x) => x.id === id)) { tabs.delete(id); t.e.classList.add('out'); setTimeout(() => t.e.remove(), 170); }
  let prev = null;
  for (const x of s.tabs) {
    let t = tabs.get(x.id); if (!t) tabs.set(x.id, t = tab(x.id));
    let next = prev ? prev.nextSibling : list.firstChild; while (next?.classList.contains('out')) next = next.nextSibling; if (next !== t.e) list.insertBefore(t.e, next); prev = t.e;
    t.e.classList.toggle('on', x.id === s.on); t.e.classList.toggle('busy', x.loading); t.e.setAttribute('aria-selected', x.id === s.on); const name = x.title || 'New Tab'; if (t.name.textContent !== name) t.name.textContent = t.e.title = name;
    if (t.icon !== (x.icon ?? '')) { t.icon = x.icon ?? ''; if (x.icon) { const i = new Image(); i.referrerPolicy = 'no-referrer'; i.onerror = () => i.replaceWith(svg('globe')); i.src = x.icon; t.pic.replaceChildren(i); } else t.pic.replaceChildren(svg('globe')); }
    t.ear.hidden = !x.loud && !x.muted; t.ear.firstChild.firstChild.setAttribute('href', x.muted ? '#mute' : '#loud'); t.ear.setAttribute('aria-label', x.muted ? 'Unmute tab' : 'Mute tab');
  }
  first = false; $('goback').disabled = !s.back; $('gofwd').disabled = !s.fwd;
  $('again').firstElementChild.firstElementChild.setAttribute('href', s.loading ? '#x' : '#reload'); $('again').setAttribute('aria-label', s.loading ? 'Stop' : 'Reload');
  const l = $('load').classList; if (s.loading) { l.remove('end'); l.add('go'); } else if (l.contains('go')) { l.remove('go'); l.add('end'); }
  if (document.activeElement !== url) address();
}
function address() {
  url.value = st.url ?? ''; const nice = $('nice'); nice.replaceChildren(); let sign = 'search';
  if (st.url) try { const u = new URL(st.url), host = u.host.replace(/^www\./, ''); sign = u.protocol === 'https:' ? 'lock' : 'open'; let rest = u.pathname + u.search; try { rest = decodeURI(rest); } catch {} nice.append(el('b', '', host), rest === '/' ? '' : rest); } catch { nice.textContent = st.url; }
  $('sign').firstElementChild.setAttribute('href', `#${sign}`);
}
$('new').onclick = () => ow.send('new'); $('goback').onclick = () => ow.send('back'); $('gofwd').onclick = () => ow.send('fwd'); $('again').onclick = () => ow.send(st.loading ? 'stop' : 'reload');
url.onfocus = () => setTimeout(() => url.select()); url.onblur = () => { getSelection().empty(); address(); }; url.onkeydown = (e) => { if (e.key === 'Escape') { url.blur(); ow.send('page'); } };
$('bar').onmousedown = (e) => { if (e.target !== url) { e.preventDefault(); url.focus(); } }; $('bar').onsubmit = (e) => { e.preventDefault(); const v = url.value; url.blur(); ow.send('go', v); };

const find = $('find'), what = $('what'); const seek = (fwd, fresh) => ow.send('find', [what.value, fwd, fresh]), nofind = () => { if (find.hidden) return; find.hidden = true; ow.send('findoff'); };
what.oninput = () => { $('count').textContent = ''; seek(true, true); }; what.onkeydown = (e) => { if (e.key === 'Escape') nofind(); if (e.key === 'Enter' && e.shiftKey) { e.preventDefault(); seek(false); } }; find.onsubmit = (e) => { e.preventDefault(); seek(true); }; $('prev').onclick = () => seek(false); $('nofind').onclick = nofind;

let quiet; function note(text) { const n = $('note'); n.textContent = text; n.offsetWidth; n.classList.add('on'); clearTimeout(quiet); quiet = setTimeout(() => { n.classList.remove('on'); quiet = setTimeout(() => (n.textContent = ''), 250); }, 2400); }
const shut = () => { over.hidden = true; over.className = ''; over.replaceChildren(); over.onpointerdown = over.oncontextmenu = null; };
function menu({ x, y, items }) {
  const m = el('div', 'menu'); m.setAttribute('role', 'menu'); const pick = (i) => { shut(); ow.send('pick', i); };
  items.forEach((it, i) => { if (!it.label) return m.append(el('hr')); const b = el('button', '', it.label); b.setAttribute('role', 'menuitem'); b.disabled = !!it.off; b.onclick = () => pick(i); m.append(b); });
  over.replaceChildren(m); over.className = ''; over.hidden = false; over.onpointerdown = (e) => e.target === over && pick(-1); over.oncontextmenu = (e) => { e.preventDefault(); if (e.target === over) pick(-1); };
  // The page has just grown over the window: its size is known a moment later.
  const put = () => { const r = x + m.offsetWidth > innerWidth - 8, b = y + m.offsetHeight > innerHeight - 8; m.style.left = `${Math.max(8, r ? x - m.offsetWidth : x)}px`; m.style.top = `${Math.max(8, b ? Math.max(8, y - m.offsetHeight) : y)}px`; m.style.setProperty('--from', `${b ? 'bottom' : 'top'} ${r ? 'right' : 'left'}`); }; put(); addEventListener('resize', put, { once: true });
}
function ask({ kind, host, text, def }) {
  const c = el('form', 'card'), row = el('div'), yes = el('button', 'yes', 'OK'), no = el('button', '', 'Cancel'), input = kind === 'prompt' && el('input'); no.type = 'button'; if (input) input.value = def;
  const end = (v) => { shut(); ow.send('answer', v); }, nope = () => end(kind === 'prompt' ? null : false);
  c.append(el('small', '', host ? `${host} says` : 'This page says'), el('p', '', text)); if (input) c.append(input); if (kind !== 'alert') row.append(no); row.append(yes); c.append(row);
  c.onsubmit = (e) => { e.preventDefault(); end(input ? input.value : true); }; no.onclick = nope; // While a page waits, a key reaches the button but does not press it: done here.
  c.onkeydown = (e) => { if (e.key === 'Escape') nope(); else if (e.key === 'Enter' || (e.key === ' ' && document.activeElement?.tagName === 'BUTTON')) { e.preventDefault(); if (document.activeElement === no) nope(); else c.requestSubmit(); } };
  over.replaceChildren(c); over.className = 'ask'; over.hidden = false; (input || yes).focus(); input && input.select();
}
addEventListener('keydown', (e) => { if (e.key === 'Escape' && over.firstChild?.className === 'menu') { shut(); ow.send('pick', -1); } });
ow.on((m) => { ({ state: () => draw(m), address: () => { url.focus(); url.select(); }, find: () => { find.hidden = false; what.focus(); what.select(); }, findoff: () => { find.hidden = true; }, found: () => { $('count').textContent = what.value ? `${m.at}/${m.of}` : ''; }, note: () => note(m.text), menu: () => menu(m), ask: () => ask(m), askoff: shut })[m.t]?.(); });
ow.send('ready');
