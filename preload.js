const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('focusAPI', {
  startFocus: (minutes, taskName) => ipcRenderer.invoke('start-focus', minutes, taskName),
  focusComplete: () => ipcRenderer.invoke('focus-complete'),
  getSessionData: () => ipcRenderer.invoke('get-session-data'),
  resetSession: () => ipcRenderer.invoke('reset-session'),
  clearBrokenSession: () => ipcRenderer.invoke('clear-broken-session'),
  onBlurWarning: (callback) => {
    ipcRenderer.on('show-blur-warning', () => callback());
  }
});

contextBridge.exposeInMainWorld('electronAPI', {
  closeApp: () => ipcRenderer.invoke('close-app')
});
