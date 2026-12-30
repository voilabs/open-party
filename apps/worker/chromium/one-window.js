// The room shows one window: a second one would only cover it. Its tabs go to the first. Small windows a site opens (a sign-in,
// say) are left alone: they close by themselves and would lose the page that opened them.
chrome.windows.onCreated.addListener(async (w) => {
  if (w.type !== 'normal') return;
  const first = (await chrome.windows.getAll({ windowTypes: ['normal'] })).filter((x) => x.id !== w.id).sort((a, b) => a.id - b.id)[0]; if (!first) return;
  const tabs = await chrome.tabs.query({ windowId: w.id }); if (!tabs.length) return;
  await chrome.tabs.move(tabs.map((t) => t.id), { windowId: first.id, index: -1 }); await chrome.tabs.update(tabs[0].id, { active: true });
});
// The last tab stays. Chromium has no way to refuse closing it, so it comes straight back, on the same page. (The browser itself
// lives on meanwhile: this extension is allowed to run in the background.)
chrome.tabs.onUpdated.addListener((id, { url }) => { if (url) chrome.storage.session.set({ [id]: url }); });
let closed = Promise.resolve();
chrome.tabs.onRemoved.addListener((id) => { const key = String(id); closed = chrome.storage.session.get(key).then((got) => { chrome.storage.session.remove(key); return got[key]; }).catch(() => {}); });
chrome.windows.onRemoved.addListener(async () => {
  if ((await chrome.windows.getAll({ windowTypes: ['normal'] })).length) return;
  const url = await closed;
  await chrome.windows.create(/^https?:/.test(url ?? '') ? { url } : {}).catch(() => chrome.windows.create({}));
});
