import React from 'react';
import '../styles/UIComponents.css';

const ACCENT_COLORS = [
  { name: 'Indigo', value: '#6366f1' },
  { name: 'Sky', value: '#0ea5e9' },
  { name: 'Emerald', value: '#10b981' },
  { name: 'Amber', value: '#f59e0b' },
  { name: 'Rose', value: '#f43f5e' },
  { name: 'Violet', value: '#8b5cf6' }
];

export default function SettingsModal({
  settings,
  onSaveSettings,
  onClose,
  onClearCache,
  onExport,
  onImport
}) {
  const toggleTheme = () => {
    onSaveSettings({
      ...settings,
      theme: settings.theme === 'dark' ? 'light' : 'dark'
    });
  };

  const selectAccent = (colorVal) => {
    onSaveSettings({
      ...settings,
      accentColor: colorVal
    });
  };

  const toggleProvider = (providerId) => {
    onSaveSettings({
      ...settings,
      providersEnabled: {
        ...settings.providersEnabled,
        [providerId]: !settings.providersEnabled[providerId]
      }
    });
  };

  const toggleAutoInject = () => {
    onSaveSettings({
      ...settings,
      autoInjectMemory: !settings.autoInjectMemory
    });
  };

  const handleImport = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      const success = await onImport(event.target.result);
      if (success) {
        alert('Data imported successfully! The application will reload.');
        window.location.reload();
      } else {
        alert('Failed to import. Please check file format.');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-container" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="modal-header">
          <h2>Quip Settings</h2>
          <button className="modal-close-btn" onClick={onClose}>
            <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
              <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/>
            </svg>
          </button>
        </div>

        {/* Body */}
        <div className="modal-body">
          {/* Theme & Personalization */}
          <div className="settings-section">
            <div className="settings-section-title">Personalization</div>
            
            <div className="settings-row">
              <div className="settings-label">
                <span className="settings-label-title">Dark Mode</span>
                <span className="settings-label-desc">Switch between light and dark themes.</span>
              </div>
              <div className="settings-control">
                <label className="switch-control">
                  <input
                    type="checkbox"
                    checked={settings.theme === 'dark'}
                    onChange={toggleTheme}
                  />
                  <span className="switch-slider"></span>
                </label>
              </div>
            </div>

            <div className="settings-row">
              <div className="settings-label">
                <span className="settings-label-title">Accent Color</span>
                <span className="settings-label-desc">Choose a brand color for highlights and active items.</span>
              </div>
              <div className="settings-control">
                <div className="accent-picker-palette">
                  {ACCENT_COLORS.map(color => (
                    <div
                      key={color.name}
                      className={`accent-color-option ${settings.accentColor === color.value ? 'selected' : ''}`}
                      style={{ backgroundColor: color.value }}
                      onClick={() => selectAccent(color.value)}
                      title={color.name}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* AI Providers Enabled */}
          <div className="settings-section">
            <div className="settings-section-title">AI Provider Workspaces</div>
            {['chatgpt', 'claude', 'gemini', 'zlm', 'grok'].map(providerId => {
              const displayNames = {
                chatgpt: 'ChatGPT',
                claude: 'Claude',
                gemini: 'Gemini',
                zlm: 'ZLM',
                grok: 'Grok'
              };
              const name = displayNames[providerId] || providerId;
              return (
                <div key={providerId} className="settings-row">
                  <div className="settings-label">
                    <span className="settings-label-title">
                      {name}
                    </span>
                    <span className="settings-label-desc">Show {name} in the sidebar workspace selection.</span>
                  </div>
                  <div className="settings-control">
                    <label className="switch-control">
                      <input
                        type="checkbox"
                        checked={!!settings.providersEnabled[providerId]}
                        onChange={() => toggleProvider(providerId)}
                      />
                      <span className="switch-slider"></span>
                    </label>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Memory Settings */}
          <div className="settings-section">
            <div className="settings-section-title">Memory Layer</div>
            <div className="settings-row">
              <div className="settings-label">
                <span className="settings-label-title">Auto-Inject Active Memories</span>
                <span className="settings-label-desc">Automatically append active memories at the end of new prompts.</span>
              </div>
              <div className="settings-control">
                <label className="switch-control">
                  <input
                    type="checkbox"
                    checked={!!settings.autoInjectMemory}
                    onChange={toggleAutoInject}
                  />
                  <span className="switch-slider"></span>
                </label>
              </div>
            </div>
          </div>

          {/* Provider Cookie & Session Isolation Management */}
          <div className="settings-section">
            <div className="settings-section-title">Security & Session Management</div>
            <div className="settings-row">
              <div className="settings-label">
                <span className="settings-label-title">Clear ChatGPT Cache & Cookies</span>
                <span className="settings-label-desc">Reset isolated login state for ChatGPT.</span>
              </div>
              <div className="settings-control">
                <button className="action-btn-danger" onClick={() => onClearCache('chatgpt')}>
                  Clear ChatGPT
                </button>
              </div>
            </div>
            <div className="settings-row">
              <div className="settings-label">
                <span className="settings-label-title">Clear Claude Cache & Cookies</span>
                <span className="settings-label-desc">Reset isolated login state for Claude.</span>
              </div>
              <div className="settings-control">
                <button className="action-btn-danger" onClick={() => onClearCache('claude')}>
                  Clear Claude
                </button>
              </div>
            </div>
          </div>

          {/* Import/Export */}
          <div className="settings-section">
            <div className="settings-section-title">Data Management</div>
            <div className="settings-row">
              <div className="settings-label">
                <span className="settings-label-title">Backup & Restore</span>
                <span className="settings-label-desc">Export or import your local chats, memories, and settings.</span>
              </div>
              <div className="settings-control">
                <div className="import-export-actions">
                  <button className="action-btn-secondary" onClick={onExport}>
                    Export Data
                  </button>
                  <label className="action-btn-secondary" style={{ cursor: 'pointer', display: 'flex', alignItems: 'center' }}>
                    Import Data
                    <input
                      type="file"
                      accept=".json"
                      onChange={handleImport}
                      style={{ display: 'none' }}
                    />
                  </label>
                </div>
              </div>
            </div>
          </div>

          {/* Keyboard Shortcuts */}
          <div className="settings-section">
            <div className="settings-section-title">Keyboard Shortcuts</div>
            <div className="settings-row">
              <span className="settings-label-title">Global Search Chats</span>
              <kbd className="shortcut-kbd">Ctrl + F</kbd>
            </div>
            <div className="settings-row">
              <span className="settings-label-title">New Conversation</span>
              <kbd className="shortcut-kbd">Ctrl + N</kbd>
            </div>
            <div className="settings-row">
              <span className="settings-label-title">Toggle Sidebar</span>
              <kbd className="shortcut-kbd">Ctrl + B</kbd>
            </div>
            <div className="settings-row">
              <span className="settings-label-title">Toggle Split Compare View</span>
              <kbd className="shortcut-kbd">Ctrl + D</kbd>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
