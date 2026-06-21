const { contextBridge, ipcRenderer } = require('electron');
const path = require('path');

contextBridge.exposeInMainWorld('api', {
  providerPreloadPath: `file://${path.join(__dirname, 'preload-provider.js').replace(/\\/g, '/')}`,
  // Database Operations
  db: {
    getChats: () => ipcRenderer.invoke('db:get-chats'),
    saveChats: (chats) => ipcRenderer.invoke('db:save-chats', chats),
    getMemory: () => ipcRenderer.invoke('db:get-memory'),
    saveMemory: (memory) => ipcRenderer.invoke('db:save-memory', memory),
    getSettings: () => ipcRenderer.invoke('db:get-settings'),
    saveSettings: (settings) => ipcRenderer.invoke('db:save-settings', settings),
  },
  
  // App Control Actions
  app: {
    exportData: () => ipcRenderer.invoke('app:export'),
    importData: (jsonData) => ipcRenderer.invoke('app:import', jsonData),
    clearCache: (providerId) => ipcRenderer.invoke('app:clear-cache', providerId),
    updateTheme: (theme) => ipcRenderer.invoke('app:update-theme', theme),
  },

  // Webview Preload Messaging helpers
  providers: {
    onMessage: (callback) => {
      const subscription = (event, payload) => callback(payload);
      ipcRenderer.on('provider-ipc-message', subscription);
      return () => {
        ipcRenderer.removeListener('provider-ipc-message', subscription);
      };
    },
    sendMessage: (providerId, action, payload) => {
      ipcRenderer.send('provider-ipc-send', { providerId, action, payload });
    }
  }
});
