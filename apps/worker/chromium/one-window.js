// The room shows one window: a second one would only cover it. Its tabs go to the first. Small windows a site opens (a sign-in,
// say) are left alone: they close by themselves and would lose the page that opened them.
chrome.windows.onCreated.addListener(async (w) => {
  if (w.type !== 'normal') return;
  const first = (await chrome.windows.getAll({ windowTypes: ['normal'] })).filter((x) => x.id !== w.id).sort((a, b) => a.id - b.id)[0]; if (!first) return;
  const tabs = await chrome.tabs.query({ windowId: w.id }); if (!tabs.length) return;
  await chrome.tabs.move(tabs.map((t) => t.id), { windowId: first.id, index: -1 }); await chrome.tabs.update(tabs[0].id, { active: true });
});
