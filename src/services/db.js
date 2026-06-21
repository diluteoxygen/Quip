// Database service wrapping Electron contextBridge database APIs
// with safe mock fallbacks for testing in standard browser window contexts

const isElectron = typeof window !== 'undefined' && window.api !== undefined;

export const dbService = {
  getChats: async () => {
    if (isElectron) {
      return await window.api.db.getChats();
    }
    const local = localStorage.getItem('quip_chats');
    return local ? JSON.parse(local) : [];
  },

  saveChats: async (chats) => {
    if (isElectron) {
      return await window.api.db.saveChats(chats);
    }
    localStorage.setItem('quip_chats', JSON.stringify(chats));
    return true;
  },

  getMemory: async () => {
    if (isElectron) {
      return await window.api.db.getMemory();
    }
    const local = localStorage.getItem('quip_memory');
    return local ? JSON.parse(local) : [
      { id: 'm1', content: 'Quip is a secure desktop workspace browser.', tags: ['quip'] },
      { id: 'm2', content: 'Keep my prompt responses detailed.', tags: ['preferences'] }
    ];
  },

  saveMemory: async (memory) => {
    if (isElectron) {
      return await window.api.db.saveMemory(memory);
    }
    localStorage.setItem('quip_memory', JSON.stringify(memory));
    return true;
  },

  getSettings: async () => {
    if (isElectron) {
      return await window.api.db.getSettings();
    }
    const local = localStorage.getItem('quip_settings');
    if (local) return JSON.parse(local);

    return {
      theme: 'dark',
      accentColor: '#6366f1',
      autoInjectMemory: true,
      shortcuts: {
        search: 'Control+F',
        newChat: 'Control+N',
        toggleSidebar: 'Control+B',
        splitView: 'Control+D',
      },
      providersEnabled: {
        chatgpt: true,
        claude: true,
        gemini: false,
        zlm: false,
        grok: false
      }
    };
  },

  saveSettings: async (settings) => {
    if (isElectron) {
      return await window.api.db.saveSettings(settings);
    }
    localStorage.setItem('quip_settings', JSON.stringify(settings));
    return true;
  },

  clearCache: async (providerId) => {
    if (isElectron) {
      return await window.api.app.clearCache(providerId);
    }
    console.log(`Mock clear cache for ${providerId}`);
    return true;
  },

  exportData: async () => {
    if (isElectron) {
      return await window.api.app.exportData();
    }
    const data = {
      chats: JSON.parse(localStorage.getItem('quip_chats') || '[]'),
      memory: JSON.parse(localStorage.getItem('quip_memory') || '[]'),
      settings: JSON.parse(localStorage.getItem('quip_settings') || '{}'),
      exportedAt: new Date().toISOString()
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'quip-export.json';
    a.click();
    return { success: true };
  },

  importData: async (jsonText) => {
    if (isElectron) {
      return await window.api.app.importData(jsonText);
    }
    try {
      const data = JSON.parse(jsonText);
      if (data.chats) localStorage.setItem('quip_chats', JSON.stringify(data.chats));
      if (data.memory) localStorage.setItem('quip_memory', JSON.stringify(data.memory));
      if (data.settings) localStorage.setItem('quip_settings', JSON.stringify(data.settings));
      return { success: true };
    } catch (e) {
      return { success: false, error: e.message };
    }
  }
};
