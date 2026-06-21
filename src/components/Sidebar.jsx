import React from 'react';
import '../styles/Sidebar.css';

// Import SVG Assets
import chatgptDark from '../assets/chatgpt_darkmode.svg';
import chatgptLight from '../assets/chatgpt_lightmode.svg';
import claudeDark from '../assets/claude_darkmode.svg';
import claudeLight from '../assets/claude_lightmode.svg';
import geminiDark from '../assets/gemini_darkmode.svg';
import geminiLight from '../assets/gemini_lightmode.svg';
import grokDark from '../assets/grok_darkmode.svg';
import grokLight from '../assets/grok_lightmode.svg';
import zlmDark from '../assets/zlm_darkmode.svg';
import zlmLight from '../assets/zlm_lightmode.svg';

export default function Sidebar({
  workspaces,
  activeWorkspace,
  setActiveWorkspace,
  onAddWorkspace,
  providers,
  activeProvider,
  setActiveProvider,
  onOpenSettings,
  isMemoryOpen,
  setIsMemoryOpen,
  isChatListOpen,
  setIsChatListOpen,
  theme
}) {
  const getProviderIcon = (providerId) => {
    const isDark = theme === 'dark';
    switch (providerId) {
      case 'chatgpt':
        return <img src={isDark ? chatgptDark : chatgptLight} alt="ChatGPT" />;
      case 'claude':
        return <img src={isDark ? claudeDark : claudeLight} alt="Claude" />;
      case 'gemini':
        return <img src={isDark ? geminiDark : geminiLight} alt="Gemini" />;
      case 'grok':
        return <img src={isDark ? grokDark : grokLight} alt="Grok" />;
      case 'zlm':
        return <img src={isDark ? zlmDark : zlmLight} alt="ZLM" />;
      default:
        return <span style={{ fontSize: '12px', fontWeight: 'bold' }}>{providerId[0]?.toUpperCase()}</span>;
    }
  };
  return (
    <div className="outer-sidebar">
      {/* Providers Section */}
      <div className="sidebar-group" style={{ flex: 1, justifyContent: 'flex-start', marginTop: '10px' }}>
        {/* Toggle Chat History Panel */}
        <button
          className={`sidebar-icon tooltip-container ${isChatListOpen ? 'active' : ''}`}
          data-tooltip={isChatListOpen ? "Collapse Chat History" : "Expand Chat History"}
          onClick={() => setIsChatListOpen(!isChatListOpen)}
          style={{ marginBottom: '4px' }}
        >
          <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
            <path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-8 14H5V7h6v10zm8 0h-6V7h6v10z" />
          </svg>
        </button>
        <div className="workspace-divider" />

        {providers.map(p => (
          <div
            key={p.id}
            className={`sidebar-icon tooltip-container ${activeProvider && activeProvider.id === p.id ? 'active' : ''}`}
            data-tooltip={p.name}
            onClick={() => setActiveProvider(p)}
          >
            {getProviderIcon(p.id)}
          </div>
        ))}
      </div>

      {/* Bottom Utility Controls */}
      <div className="sidebar-group">
        {/* Memory Layer Toggle */}
        <button
          className={`sidebar-icon tooltip-container ${isMemoryOpen ? 'active' : ''}`}
          data-tooltip="Memory Layer"
          onClick={() => setIsMemoryOpen(!isMemoryOpen)}
        >
          <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
            <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z" />
          </svg>
        </button>

        {/* Settings Toggle */}
        <button
          className="sidebar-icon tooltip-container"
          data-tooltip="Settings"
          onClick={onOpenSettings}
        >
          <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
            <path d="M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58c.18-.14.23-.41.12-.61l-1.92-3.32c-.12-.22-.37-.29-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54c-.04-.24-.24-.41-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58c-.18.14-.23.41-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z" />
          </svg>
        </button>
      </div>
    </div>
  );
}
