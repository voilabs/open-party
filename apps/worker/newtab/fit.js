// The room's picture is as tall as this window, so a taller video only costs: it is decoded and then shrunk, on a server that
// has better things to do. Sites ask the browser which sizes it can play; a larger one than anybody can see is answered no.
(() => {
  const page = window.wrappedJSObject; if (!page) return;
  // Read when asked, not now: a frame opened early may not know the window yet. 0: not known, so nothing is refused.
  const tallest = () => { const h = window.outerHeight; return !h ? Infinity : h <= 500 ? 480 : h <= 800 ? 720 : h <= 1100 ? 1080 : Infinity; };
  const tooBig = (w, h) => w > 0 && h > 0 && Math.min(w, h) > tallest() + 16;
  const MS = page.MediaSource;
  if (MS) {
    const asked = MS.isTypeSupported.bind(MS);
    exportFunction((type) => {
      const n = (k) => Number(new RegExp(k + '\\s*=\\s*"?(\\d+)', 'i').exec(type)?.[1]) || 0;
      return !tooBig(n('width'), n('height')) && asked(type);
    }, MS, { defineAs: 'isTypeSupported' });
  }
  const MC = page.MediaCapabilities?.prototype;
  if (MC) {
    const info = MC.decodingInfo;
    exportFunction(function (config) {
      let big = false; try { big = tooBig(Number(config?.video?.width), Number(config?.video?.height)); } catch {}
      return big ? page.Promise.resolve(cloneInto({ supported: false, smooth: false, powerEfficient: false }, page)) : info.call(this, config);
    }, MC, { defineAs: 'decodingInfo' });
  }
})();
