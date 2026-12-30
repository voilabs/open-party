// The room's picture is as tall as this window, so a taller video only costs: it is decoded and then shrunk, on a server that
// has better things to do. Sites ask the browser which sizes it can play; a larger one than anybody can see is answered no.
// Same as ../newtab/fit.js, for a browser that runs it in the page itself.
(() => {
  // No site offers itself as an app: without its manifest there is no Install button in the address bar.
  const drop = () => { for (const l of document.querySelectorAll('link[rel~="manifest"]')) l.remove(); };
  if (window === top) { new MutationObserver(drop).observe(document, { childList: true, subtree: true }); addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); e.stopImmediatePropagation(); }, true); }
  const tallest = () => { const h = window.outerHeight; return !h ? Infinity : h <= 500 ? 480 : h <= 800 ? 720 : h <= 1100 ? 1080 : Infinity; };
  const tooBig = (w, h) => w > 0 && h > 0 && Math.min(w, h) > tallest() + 16;
  const MS = window.MediaSource;
  if (MS) {
    const asked = MS.isTypeSupported.bind(MS);
    MS.isTypeSupported = (type) => {
      const n = (k) => Number(new RegExp(k + '\\s*=\\s*"?(\\d+)', 'i').exec(type)?.[1]) || 0;
      return !tooBig(n('width'), n('height')) && asked(type);
    };
  }
  const MC = window.MediaCapabilities?.prototype;
  if (MC) {
    const info = MC.decodingInfo;
    MC.decodingInfo = function (config) {
      return tooBig(Number(config?.video?.width), Number(config?.video?.height)) ? Promise.resolve({ supported: false, smooth: false, powerEfficient: false }) : info.call(this, config);
    };
  }
})();
