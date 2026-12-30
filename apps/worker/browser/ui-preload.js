const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('ow', { send: (what, a) => ipcRenderer.send('ui', what, a), on: (f) => ipcRenderer.on('ui', (_, m) => f(m)) });
