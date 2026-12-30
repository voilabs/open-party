// Runs before every page, in every frame. build.ts puts ../chromium/fit.js in FIT: no taller video than the room can show.
const { contextBridge, ipcRenderer, webFrame } = require('electron');
const ask = (kind, text, def) => ipcRenderer.sendSync('ask', kind, String(text ?? ''), def == null ? '' : String(def));
contextBridge.executeInMainWorld({ args: [ask], func: (ask) => {
  const put = (name, f) => { Object.defineProperty(f, 'name', { value: name }); try { Object.defineProperty(window, name, { value: f, writable: true, configurable: true, enumerable: true }); } catch {} };
  put('alert', (text) => { ask('alert', text); }); put('confirm', (text) => ask('confirm', text) === true); put('prompt', (text, def) => ask('prompt', text, def)); put('print', () => {});
} });
webFrame.executeJavaScript(FIT);
