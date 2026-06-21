const { app, BrowserWindow, ipcMain, session, shell, dialog } = require('electron');
const path = require('path');
const fs = require('fs');

let mainWindow;

// Paths for local JSON databases
const getDbPath = (filename) => path.join(app.getPath('userData'), filename);

// Helper to read JSON DB
const readDb = (filename, defaultVal = []) => {
  const dbPath = getDbPath(filename);
  try {
    if (!fs.existsSync(dbPath)) {
      fs.writeFileSync(dbPath, JSON.stringify(defaultVal, null, 2), 'utf-8');
      return defaultVal;
    }
    const data = fs.readFileSync(dbPath, 'utf-8');
    return JSON.parse(data);
  } catch (error) {
    console.error(`Error reading DB ${filename}:`, error);
    return defaultVal;
  }
};

// Helper to write JSON DB
const writeDb = (filename, data) => {
  const dbPath = getDbPath(filename);
  try {
    fs.writeFileSync(dbPath, JSON.stringify(data, null, 2), 'utf-8');
    return true;
  } catch (error) {
    console.error(`Error writing DB ${filename}:`, error);
    return false;
  }
};

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 850,
    minWidth: 800,
    minHeight: 600,
    titleBarStyle: 'hidden', // Clean custom title bar if needed, or default
    titleBarOverlay: {
      color: '#0a0a0a',
      symbolColor: '#f2f2f0',
      height: 38
    },
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: false,
      webviewTag: true, // Crucial for embedding third-party pages
    },
  });

  // In development, load the Vite dev server URL
  const devUrl = 'http://localhost:5173';
  if (app.isPackaged) {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  } else {
    mainWindow.loadURL(devUrl);
    // Open dev tools in dev mode if needed
    // mainWindow.webContents.openDevTools();
  }

  // Handle external link clicks
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// IPC Handlers for database operations
ipcMain.handle('db:get-chats', () => readDb('chats.json', []));
ipcMain.handle('db:save-chats', (event, chats) => writeDb('chats.json', chats));

ipcMain.handle('db:get-memory', () => readDb('memory.json', []));
ipcMain.handle('db:save-memory', (event, memory) => writeDb('memory.json', memory));

ipcMain.handle('db:get-settings', () => {
  const defaultSettings = {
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
  return readDb('settings.json', defaultSettings);
});
ipcMain.handle('db:save-settings', (event, settings) => writeDb('settings.json', settings));

// Clear cache and session partition cookies
ipcMain.handle('app:clear-cache', async (event, providerId) => {
  const partitionName = `persist:${providerId}`;
  const s = session.fromPartition(partitionName);
  await s.clearStorageData({
    storages: ['appcache', 'cookies', 'filesystem', 'indexdb', 'localstorage', 'shadercache', 'websql', 'serviceworkers', 'cachestorage']
  });
  return true;
});

ipcMain.handle('app:update-theme', (event, theme) => {
  if (mainWindow) {
    mainWindow.setTitleBarOverlay({
      color: theme === 'dark' ? '#0a0a0a' : '#f7f7f5',
      symbolColor: theme === 'dark' ? '#f2f2f0' : '#1a1a1a',
      height: 38
    });
  }
});

// Export Data (JSON & Markdown)
ipcMain.handle('app:export', async () => {
  const chats = readDb('chats.json', []);
  const memory = readDb('memory.json', []);
  const settings = readDb('settings.json', {});

  const exportPayload = {
    chats,
    memory,
    settings,
    exportedAt: new Date().toISOString()
  };

  const { filePath } = await dialog.showSaveDialog({
    title: 'Export Quip Data',
    defaultPath: 'quip-export.json',
    filters: [{ name: 'JSON Files', extensions: ['json'] }]
  });

  if (filePath) {
    fs.writeFileSync(filePath, JSON.stringify(exportPayload, null, 2), 'utf-8');
    return { success: true, filePath };
  }
  return { success: false };
});

// Import Data
ipcMain.handle('app:import', async (event, jsonData) => {
  try {
    const data = JSON.parse(jsonData);
    if (data.chats) writeDb('chats.json', data.chats);
    if (data.memory) writeDb('memory.json', data.memory);
    if (data.settings) writeDb('settings.json', data.settings);
    return { success: true };
  } catch (error) {
    console.error('Import error:', error);
    return { success: false, error: error.message };
  }
});

// App Lifecycle
app.whenReady().then(() => {
  // Set up custom security headers and UA overrides for guest webviews
  session.defaultSession.webRequest.onBeforeSendHeaders((details, callback) => {
    // Modify requests if needed
    callback({ cancel: false, requestHeaders: details.requestHeaders });
  });

  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
