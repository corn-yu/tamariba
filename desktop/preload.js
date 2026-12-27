// たまり場のページに渡す、パソコンだけの機能。ページからはこの窓口しか見えない
const { contextBridge, ipcRenderer } = require('electron');
if (process.isMainFrame)
  contextBridge.exposeInMainWorld('tbPC', {
    get: () => ipcRenderer.invoke('get'),
    set: (k, v) => ipcRenderer.invoke('set', String(k), v),
    updGet: () => ipcRenderer.invoke('updGet'),
    updLook: () => ipcRenderer.invoke('updLook'),
    updNow: () => ipcRenderer.invoke('updNow'),
    timer: p => ipcRenderer.invoke('timer', String(p || '/play')),
    notify: (title, o = {}) => ipcRenderer.send('notify', { title: String(title), body: String(o.body || ''), tag: String(o.tag || ''), data: o.data }),
    badge: n => ipcRenderer.send('badge', Number(n) || 0),
    call: on => ipcRenderer.send('call', !!on),
    sound: back => ipcRenderer.send('sound', !!back),
    attention: () => ipcRenderer.send('attention'),
    on: (k, f) => {
      if (['mic', 'open', 'wake', 'upd'].includes(k)) ipcRenderer.on(k, (e, d) => f(d));
    },
  });
