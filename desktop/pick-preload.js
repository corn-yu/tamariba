const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('pick', {
  on: f => ipcRenderer.on('sources', (e, l, whole) => f(l, whole)),
  choose: id => ipcRenderer.send('picked', String(id)),
});
