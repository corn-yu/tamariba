const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('pick', {
  on: f => ipcRenderer.on('sources', (e, l) => f(l)),
  choose: id => ipcRenderer.send('picked', String(id)),
});
