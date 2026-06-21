import React, { useState, useEffect, useRef } from 'react';
import Sidebar from './components/Sidebar';
import ChatList from './components/ChatList';
import ChatArea from './components/ChatArea';
import MemoryPanel from './components/MemoryPanel';
import SettingsModal from './components/SettingsModal';
import { dbService } from './services/db';

import './styles/Layout.css';

const DEFAULT_WORKSPACES = [
  { id: 'w-default', name: 'General AI' },
  { id: 'w-dev', name: 'Development' }
];

const PROVIDERS = [
  { id: 'chatgpt', name: 'ChatGPT', url: 'https://chatgpt.com' },
  { id: 'claude', name: 'Claude', url: 'https://claude.ai' },
  { id: 'gemini', name: 'Gemini', url: 'https://gemini.google.com' },
  { id: 'zlm', name: 'ZLM', url: 'https://zlm.ai' },
  { id: 'grok', name: 'Grok', url: 'https://grok.com' }
];

export default function App() {
  // Workspaces state
  const [workspaces, setWorkspaces] = useState(DEFAULT_WORKSPACES);
  const [activeWorkspace, setActiveWorkspace] = useState(DEFAULT_WORKSPACES[0]);

  // Settings state
  const [settings, setSettings] = useState({
    theme: 'dark',
    accentColor: '#6366f1',
    autoInjectMemory: true,
    providersEnabled: { chatgpt: true, claude: true, gemini: false, zlm: false, grok: false }
  });

  // Providers list based on settings
  const enabledProviders = PROVIDERS.filter(p => settings.providersEnabled[p.id]);
  const [activeProvider, setActiveProvider] = useState(PROVIDERS[0]);

  // Chats & Messages state
  const [chats, setChats] = useState([]);
  const [activeChatId, setActiveChatId] = useState(() => localStorage.getItem('ui_activeChatId'));
  const [activeChat, setActiveChat] = useState(null);

  useEffect(() => {
    if (activeChat) {
      setActiveChatId(activeChat.id);
      localStorage.setItem('ui_activeChatId', activeChat.id);
    } else {
      localStorage.removeItem('ui_activeChatId');
    }
  }, [activeChat]);
  // Memory state
  const [memoryItems, setMemoryItems] = useState([]);
  const [isMemoryOpen, setIsMemoryOpen] = useState(() => {
    const val = localStorage.getItem('ui_isMemoryOpen');
    return val !== null ? JSON.parse(val) : false;
  });

  // Settings Modal state
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  // Login Modal / Browser visible state
  const [loginProviderId, setLoginProviderId] = useState(null);

  // Custom UI Search / Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTag, setSelectedTag] = useState(null);

  // Layout states
  const [isChatListOpen, setIsChatListOpen] = useState(() => {
    const val = localStorage.getItem('ui_isChatListOpen');
    return val !== null ? JSON.parse(val) : true;
  });
  const [isGenerating, setIsGenerating] = useState(false);

  useEffect(() => { localStorage.setItem('ui_isMemoryOpen', JSON.stringify(isMemoryOpen)); }, [isMemoryOpen]);
  useEffect(() => { localStorage.setItem('ui_isChatListOpen', JSON.stringify(isChatListOpen)); }, [isChatListOpen]);

  const webviewsRef = useRef({});
  const saveTimer = useRef(null);

  // Debounced global save for chats
  useEffect(() => {
    if (chats.length === 0) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      dbService.saveChats(chats);
    }, 1000);
    return () => clearTimeout(saveTimer.current);
  }, [chats]);

  // 1. Initial Load from Local DB files
  useEffect(() => {
    async function loadData() {
      const loadedSettings = await dbService.getSettings();
      setSettings(loadedSettings);
      
      const loadedMemory = await dbService.getMemory();
      setMemoryItems(loadedMemory);

      const loadedChats = await dbService.getChats();
      if (loadedChats.length > 0) {
        setChats(loadedChats);
      } else {
        // Seed initial welcome chats if database is empty
        const welcomeChats = getWelcomeSeedChats();
        setChats(welcomeChats);
        await dbService.saveChats(welcomeChats);
      }
    }
    loadData();
  }, []);

  // 2. Set Active Provider based on selection
  useEffect(() => {
    if (enabledProviders.length > 0 && (!activeProvider || !settings.providersEnabled[activeProvider.id])) {
      setActiveProvider(enabledProviders[0]);
    }
  }, [settings.providersEnabled]);

  // 3. Apply Themes and Accent Color to CSS variables dynamically
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.remove('light-theme');
    } else {
      root.classList.add('light-theme');
    }

    if (window.api?.app?.updateTheme) {
      window.api.app.updateTheme(settings.theme);
    }

    // Set accent colors
    root.style.setProperty('--accent-color', settings.accentColor);
    // Darken accent hover color slightly
    root.style.setProperty('--accent-hover', adjustColorBrightness(settings.accentColor, -15));
    root.style.setProperty('--accent-light', `${settings.accentColor}26`); // 15% opacity hex
  }, [settings.theme, settings.accentColor]);

  // 4. Update the active chat whenever workspace or chats update (unified chat list)
  useEffect(() => {
    const workspaceChats = chats.filter(c => c.workspace_id === activeWorkspace.id);
    if (workspaceChats.length > 0) {
      // Find the last updated chat or stay on current if valid
      let targetChat = workspaceChats.find(c => activeChat && c.id === activeChat.id);
      if (!targetChat && activeChatId) {
        targetChat = workspaceChats.find(c => c.id === activeChatId);
      }
      if (targetChat) {
        setActiveChat(targetChat);
      } else {
        setActiveChat(workspaceChats[0]);
      }
    } else {
      setActiveChat(null);
    }
  }, [activeWorkspace, chats]);

  // Auto-select active provider based on active chat
  useEffect(() => {
    if (activeChat && activeChat.provider) {
      const chatProvider = PROVIDERS.find(p => p.id === activeChat.provider);
      if (chatProvider && activeProvider?.id !== chatProvider.id) {
        setActiveProvider(chatProvider);
      }
    }
  }, [activeChat?.id, activeChat?.provider]);

  // Sync provider change in sidebar with the active chat
  useEffect(() => {
    if (activeProvider && activeChat && activeChat.provider !== activeProvider.id) {
      setChats(prev => {
        const updated = prev.map(c => c.id === activeChat.id ? { ...c, provider: activeProvider.id } : c);
        dbService.saveChats(updated);
        return updated;
      });
      setActiveChat(prev => prev ? { ...prev, provider: activeProvider.id } : null);
    }
  }, [activeProvider?.id]);

  // 5. Connect Webviews for Interception & Automation
  useEffect(() => {
    // We bind events to webviews after they mount
    const cleanupFns = [];
    
    enabledProviders.forEach(p => {
      const el = document.getElementById(`webview-${p.id}`);
      if (el) {
        webviewsRef.current[p.id] = el;

        const handleIPCMessage = (event) => {
          const { channel, args } = event;
          
          if (channel === 'provider-network-data') {
            const { url, text } = args[0];
            handleNetworkInterception(p.id, url, text);
          } else if (channel === 'response-chunk') {
            const { text, isDone } = args[0];
            handleResponseChunk(p.id, text, isDone);
          } else if (channel === 'prompt-submitted') {
            setIsGenerating(true);
          } else if (channel === 'error') {
            console.error(`Webview error for ${p.id}:`, args[0]);
            setIsGenerating(false);
          }
        };

        const handleNavigate = (event) => {
          const url = event.url;
          let conversationId = null;
          if (p.id === 'chatgpt' && url.includes('/c/')) {
            conversationId = url.split('/c/').pop().split('?')[0];
          } else if (p.id === 'claude' && url.includes('/chat/')) {
            conversationId = url.split('/chat/').pop().split('?')[0];
          }

          if (conversationId && activeChat && activeChat.id.startsWith('local-')) {
            setChats(prev => {
              const updated = prev.map(c => c.id === activeChat.id ? { ...c, id: conversationId } : c);
              dbService.saveChats(updated);
              return updated;
            });
            setActiveChat(prev => prev ? { ...prev, id: conversationId } : null);
          }
        };

        const handleTitleUpdate = (event) => {
          let newTitle = event.title;
          if (!newTitle) return;
          newTitle = newTitle.replace(/\s*-\s*ChatGPT$/i, '')
                             .replace(/\s*-\s*Claude$/i, '')
                             .replace(/\s*-\s*Gemini$/i, '')
                             .replace(/^ChatGPT\s*/i, '')
                             .replace(/^Claude\s*/i, '');
          
          const clean = newTitle.trim();
          if (clean && clean !== 'ChatGPT' && clean !== 'Claude' && clean !== 'Gemini' && clean !== 'New chat' && clean !== 'New Chat') {
            setChats(prev => {
              const updated = prev.map(c => {
                if (activeChat && c.id === activeChat.id && p.id === activeChat.provider) {
                  return { ...c, title: clean };
                }
                return c;
              });
              dbService.saveChats(updated);
              return updated;
            });
          }
        };

        el.addEventListener('ipc-message', handleIPCMessage);
        el.addEventListener('did-navigate-in-page', handleNavigate);
        el.addEventListener('did-navigate', handleNavigate);
        el.addEventListener('page-title-updated', handleTitleUpdate);

        cleanupFns.push(() => {
          el.removeEventListener('ipc-message', handleIPCMessage);
          el.removeEventListener('did-navigate-in-page', handleNavigate);
          el.removeEventListener('did-navigate', handleNavigate);
          el.removeEventListener('page-title-updated', handleTitleUpdate);
        });
      }
    });

    return () => cleanupFns.forEach(fn => fn());
  }, [enabledProviders, chats, activeChat]);

  // 6. Hook Keyboard Shortcuts
  useEffect(() => {
    const handleGlobalKeys = (e) => {
      // Check Cmd/Ctrl key combinations
      if ((e.ctrlKey || e.metaKey)) {
        if (e.key.toLowerCase() === 'f') {
          e.preventDefault();
          const searchInput = document.querySelector('.search-input');
          searchInput?.focus();
        } else if (e.key.toLowerCase() === 'n') {
          e.preventDefault();
          handleNewChat();
        } else if (e.key.toLowerCase() === 'b') {
          e.preventDefault();
          const innerSidebar = document.querySelector('.inner-sidebar');
          innerSidebar?.classList.toggle('collapsed');
        }
      }
    };

    window.addEventListener('keydown', handleGlobalKeys);
    return () => window.removeEventListener('keydown', handleGlobalKeys);
  }, [activeProvider, activeWorkspace, chats]);

  // --- Network API Interceptors ---
  const handleNetworkInterception = async (providerId, url, jsonText) => {
    if (providerId === 'chatgpt') {
      // 1. ChatGPT Chats List
      if (url.includes('/backend-api/conversations')) {
        try {
          const res = JSON.parse(jsonText);
          const items = res.items || [];
          
          // Merge incoming chats metadata with local DB
          setChats(prev => {
            const updated = [...prev];
            items.forEach(item => {
              const existingIdx = updated.findIndex(c => c.id === item.id);
              if (existingIdx > -1) {
                updated[existingIdx] = {
                  ...updated[existingIdx],
                  title: item.title || updated[existingIdx].title,
                  updated_at: item.update_time || new Date().toISOString()
                };
              } else {
                updated.push({
                  id: item.id,
                  provider: 'chatgpt',
                  workspace_id: activeWorkspace.id,
                  title: item.title || 'ChatGPT conversation',
                  created_at: item.create_time || new Date().toISOString(),
                  updated_at: item.update_time || new Date().toISOString(),
                  messages: [],
                  tags: [],
                  pinned: false
                });
              }
            });
            dbService.saveChats(updated);
            return updated;
          });
        } catch (e) {
          console.error('Error parsing ChatGPT conversations list:', e);
        }
      } 
      // 2. ChatGPT Chat Message History
      else if (url.includes('/backend-api/conversation/')) {
        const conversationId = url.split('/').pop().split('?')[0];
        const parsedMessages = parseChatGPTConversation(jsonText);
        
        if (parsedMessages.length > 0) {
          updateChatMessages(conversationId, parsedMessages);
        }
      }
    } 
    else if (providerId === 'claude') {
      // 1. Claude Chats List
      if (url.includes('/chat_conversations') && !url.includes('/chat_conversations/')) {
        try {
          const items = JSON.parse(jsonText);
          setChats(prev => {
            const updated = [...prev];
            items.forEach(item => {
              const existingIdx = updated.findIndex(c => c.id === item.uuid);
              if (existingIdx > -1) {
                updated[existingIdx] = {
                  ...updated[existingIdx],
                  title: item.name || updated[existingIdx].title,
                  updated_at: item.updated_at || new Date().toISOString()
                };
              } else {
                updated.push({
                  id: item.uuid,
                  provider: 'claude',
                  workspace_id: activeWorkspace.id,
                  title: item.name || 'Claude conversation',
                  created_at: item.created_at || new Date().toISOString(),
                  updated_at: item.updated_at || new Date().toISOString(),
                  messages: [],
                  tags: [],
                  pinned: false
                });
              }
            });
            dbService.saveChats(updated);
            return updated;
          });
        } catch (e) {}
      } 
      // 2. Claude Chat Message History
      else if (url.includes('/chat_conversations/')) {
        const conversationId = url.split('/').pop().split('?')[0];
        const parsedMessages = parseClaudeConversation(jsonText);
        if (parsedMessages.length > 0) {
          updateChatMessages(conversationId, parsedMessages);
        }
      }
    }
  };

  const updateChatMessages = (chatId, messages) => {
    setChats(prev => {
      const idx = prev.findIndex(c => c.id === chatId);
      if (idx > -1) {
        const updated = [...prev];
        updated[idx] = {
          ...updated[idx],
          messages,
          updated_at: new Date().toISOString()
        };
        dbService.saveChats(updated);
        return updated;
      }
      return prev;
    });
  };

  // --- Automation response streaming ---
  const handleResponseChunk = (providerId, text, isDone) => {
    // Single view active chat updates
    if (!activeChat) return;

    setChats(prev => {
      const idx = prev.findIndex(c => c.id === activeChat.id);
      if (idx > -1) {
        const updated = [...prev];
        const msgs = [...(updated[idx].messages || [])];

        if (msgs.length > 0 && msgs[msgs.length - 1].role === 'assistant') {
          msgs[msgs.length - 1] = {
            ...msgs[msgs.length - 1],
            content: text,
            provider: providerId,
            timestamp: Date.now()
          };
        } else {
          msgs.push({
            role: 'assistant',
            content: text,
            provider: providerId,
            timestamp: Date.now()
          });
        }

        updated[idx] = {
          ...updated[idx],
          messages: msgs,
          updated_at: new Date().toISOString()
        };

        return updated;
      }
      return prev;
    });

    if (isDone) {
      setIsGenerating(false);
    }
  };

  // --- Action Handlers ---

  const handleSendMessage = (text) => {
    if (!activeProvider || !activeChat) return;

    let finalPrompt = text;
    // Auto-inject memories if enabled
    if (settings.autoInjectMemory && memoryItems.length > 0) {
      const memoryRulesText = memoryItems.map(m => `- ${m.content}`).join('\n');
      finalPrompt = `${text}\n\n[System Context Memory (Keep in mind during response)]:\n${memoryRulesText}`;
    }

    // 1. Add User message to local chat
    const userMsg = { role: 'user', content: text, timestamp: Date.now() };
    setChats(prev => {
      const idx = prev.findIndex(c => c.id === activeChat.id);
      if (idx > -1) {
        const updated = [...prev];
        updated[idx] = {
          ...updated[idx],
          messages: [...(updated[idx].messages || []), userMsg],
          updated_at: new Date().toISOString()
        };
        dbService.saveChats(updated);
        return updated;
      }
      return prev;
    });

    // 2. Automate background webview
    const webview = webviewsRef.current[activeProvider.id];
    if (webview) {
      setIsGenerating(true);
      webview.send('send-prompt', { text: finalPrompt });
    } else {
      alert(`Provider webview for ${activeProvider.name} is not loaded yet.`);
    }
  };



  const handleNewChat = () => {
    if (!activeProvider) return;

    // Check if an empty chat already exists in this workspace
    const existingEmpty = chats.find(
      c => c.workspace_id === activeWorkspace.id &&
           (!c.messages || c.messages.length === 0)
    );
    if (existingEmpty) {
      if (existingEmpty.provider !== activeProvider.id) {
        setChats(prev => {
          const updated = prev.map(c => c.id === existingEmpty.id ? { ...c, provider: activeProvider.id } : c);
          dbService.saveChats(updated);
          return updated;
        });
      }
      setActiveChat({ ...existingEmpty, provider: activeProvider.id });

      const webview = webviewsRef.current[activeProvider.id];
      if (webview) {
        webview.send('start-new-chat');
      }
      return;
    }

    // Create a local placeholder chat first
    const newChatId = `local-${Date.now()}`;
    const newChat = {
      id: newChatId,
      provider: activeProvider.id,
      workspace_id: activeWorkspace.id,
      title: 'New Chat',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      messages: [],
      tags: [],
      pinned: false
    };

    setChats(prev => {
      const updated = [newChat, ...prev];
      dbService.saveChats(updated);
      return updated;
    });
    setActiveChat(newChat);

    // Tell webview to create a new chat in the session
    const webview = webviewsRef.current[activeProvider.id];
    if (webview) {
      webview.send('start-new-chat');
    }
  };

  const handlePinChat = (chatId) => {
    setChats(prev => {
      const idx = prev.findIndex(c => c.id === chatId);
      if (idx > -1) {
        const updated = [...prev];
        updated[idx] = { ...updated[idx], pinned: !updated[idx].pinned };
        dbService.saveChats(updated);
        return updated;
      }
      return prev;
    });
  };

  const handleDeleteChat = (chatId) => {
    setChats(prev => {
      const updated = prev.filter(c => c.id !== chatId);
      dbService.saveChats(updated);
      return updated;
    });
  };

  // Add workspace
  const handleAddWorkspace = () => {
    const name = prompt('Enter workspace name:');
    if (!name) return;
    const newWs = { id: `w-${Date.now()}`, name };
    setWorkspaces(prev => [...prev, newWs]);
  };

  // Memory Layer Operations
  const handleAddMemory = (content, tags) => {
    const newItem = {
      id: `mem-${Date.now()}`,
      content,
      tags
    };
    setMemoryItems(prev => {
      const updated = [newItem, ...prev];
      dbService.saveMemory(updated);
      return updated;
    });
  };

  const handleUpdateMemory = (id, content, tags) => {
    setMemoryItems(prev => {
      const updated = prev.map(item => item.id === id ? { ...item, content, tags } : item);
      dbService.saveMemory(updated);
      return updated;
    });
  };

  const handleDeleteMemory = (id) => {
    setMemoryItems(prev => {
      const updated = prev.filter(item => item.id !== id);
      dbService.saveMemory(updated);
      return updated;
    });
  };

  const handleInjectMemoryIntoComposer = (content) => {
    // We can dispatch this text directly into the active prompt composer
    const textarea = document.querySelector('.composer-textarea');
    if (textarea) {
      // Triggering react input text update
      const event = new Event('input', { bubbles: true });
      textarea.value = textarea.value ? `${textarea.value}\n${content}` : content;
      textarea.dispatchEvent(event);
      // Fallback fallback setting
      const composerEl = document.querySelector('.composer-textarea');
      if (composerEl) {
        // Set focus
        composerEl.focus();
      }
    }
  };

  // Settings
  const handleSaveSettings = async (newSettings) => {
    setSettings(newSettings);
    await dbService.saveSettings(newSettings);
  };

  const handleClearCache = async (providerId) => {
    const confirmed = confirm(`Are you sure you want to clear session cache and log out of ${providerId}?`);
    if (confirmed) {
      await dbService.clearCache(providerId);
      alert(`${providerId} session cleared. Please reload or sign in again.`);
    }
  };

  const handleExportData = async () => {
    await dbService.exportData();
  };

  const handleImportData = async (jsonText) => {
    return await dbService.importData(jsonText);
  };

  return (
    <div className="app-layout">
      {/* Outer Sidebar (Icon Strip) */}
      <Sidebar
        workspaces={workspaces}
        activeWorkspace={activeWorkspace}
        setActiveWorkspace={setActiveWorkspace}
        onAddWorkspace={handleAddWorkspace}
        providers={enabledProviders}
        activeProvider={activeProvider}
        setActiveProvider={setActiveProvider}
        onOpenSettings={() => setIsSettingsOpen(true)}
        isMemoryOpen={isMemoryOpen}
        setIsMemoryOpen={setIsMemoryOpen}
        isChatListOpen={isChatListOpen}
        setIsChatListOpen={setIsChatListOpen}
        theme={settings.theme}
      />

      {/* Inner Sidebar (Chat List & Search Filter) */}
      <ChatList
        isOpen={isChatListOpen}
        chats={chats.filter(c => c.workspace_id === activeWorkspace.id)}
        activeChat={activeChat}
        setActiveChat={setActiveChat}
        onNewChat={handleNewChat}
        onPinChat={handlePinChat}
        onDeleteChat={handleDeleteChat}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        selectedTag={selectedTag}
        setSelectedTag={setSelectedTag}
      />

      {/* Main Panel Content Feed */}
      <div className="main-workspace">
        <ChatArea
          activeProvider={activeProvider}
          activeChat={activeChat}
          onSendMessage={handleSendMessage}
          isGenerating={isGenerating}
          memoryItems={memoryItems}
          onOpenLoginModal={(id) => setLoginProviderId(id)}
          isChatListOpen={isChatListOpen}
          setIsChatListOpen={setIsChatListOpen}
        />
      </div>

      {/* Memory Layer Panel */}
      <div className={`memory-panel-container ${isMemoryOpen ? '' : 'collapsed'}`}>
        <MemoryPanel
          memoryItems={memoryItems}
          onAddMemory={handleAddMemory}
          onUpdateMemory={handleUpdateMemory}
          onDeleteMemory={handleDeleteMemory}
          onInjectMemory={handleInjectMemoryIntoComposer}
        />
      </div>

      {/* Settings Modal */}
      {isSettingsOpen && (
        <SettingsModal
          settings={settings}
          onSaveSettings={handleSaveSettings}
          onClose={() => setIsSettingsOpen(false)}
          onClearCache={handleClearCache}
          onExport={handleExportData}
          onImport={handleImportData}
        />
      )}

      {/* Login / Direct Browser Webview Overlay Modal */}
      {loginProviderId && (
        <div className="login-modal-overlay">
          <div className="login-modal-content">
            <div className="login-modal-header">
              <h3 style={{ textTransform: 'capitalize' }}>Sign in to {loginProviderId}</h3>
              <button className="action-btn-secondary" onClick={() => setLoginProviderId(null)}>
                Done (Close Browser)
              </button>
            </div>
            <div className="login-modal-webview-wrapper">
              {/* Webview is visually placed here using fixed CSS from the hidden container */}
            </div>
          </div>
        </div>
      )}

      {/* Background Webviews for actual automation (always mounted to preserve session) */}
      <div className="hidden-webview-container">
        {enabledProviders.map(p => {
          const isLoginMode = loginProviderId === p.id;
          return (
            <webview
              key={p.id}
              id={`webview-${p.id}`}
              src={p.url}
              partition={`persist:${p.id}`}
              preload={window.api ? window.api.providerPreloadPath : ''}
              style={
                isLoginMode
                  ? { position: 'fixed', top: '10%', left: '10%', width: '80%', height: '80%', zIndex: 10000, display: 'flex', border: '1px solid #333', borderRadius: '12px', background: '#fff' }
                  : { width: '1024px', height: '768px', opacity: 0, pointerEvents: 'none' }
              }
            />
          );
        })}
      </div>
    </div>
  );
}

// --- Internal Helper Parsers ---

// Flatten ChatGPT conversation message tree
function parseChatGPTConversation(jsonText) {
  try {
    const data = JSON.parse(jsonText);
    const mapping = data.mapping;
    if (!mapping) return [];
    
    let currentNodeId = data.current_node;
    const turns = [];

    while (currentNodeId) {
      const node = mapping[currentNodeId];
      if (node && node.message) {
        turns.unshift(node.message);
      }
      currentNodeId = node ? node.parent : null;
    }

    return turns
      .filter(t => t.author && (t.author.role === 'user' || t.author.role === 'assistant'))
      .map(t => ({
        role: t.author.role,
        content: t.content && t.content.parts ? t.content.parts.join('') : '',
        provider: t.author.role === 'assistant' ? 'chatgpt' : undefined,
        timestamp: t.create_time ? t.create_time * 1000 : Date.now()
      }));
  } catch (e) {
    console.error('Error parsing ChatGPT conversation:', e);
    return [];
  }
}

// Flatten Claude conversation message history
function parseClaudeConversation(jsonText) {
  try {
    const data = JSON.parse(jsonText);
    const chatMessages = data.chat_messages || [];
    return chatMessages.map(msg => ({
      role: msg.sender === 'human' ? 'user' : 'assistant',
      content: msg.text || '',
      provider: msg.sender === 'human' ? undefined : 'claude',
      timestamp: new Date(msg.created_at || Date.now()).getTime()
    }));
  } catch (e) {
    console.error('Error parsing Claude conversation:', e);
    return [];
  }
}

// Adjust colors for UI highlights (brightness helper)
function adjustColorBrightness(hex, percent) {
  let R = parseInt(hex.substring(1, 3), 16);
  let G = parseInt(hex.substring(3, 5), 16);
  let B = parseInt(hex.substring(5, 7), 16);

  R = parseInt((R * (100 + percent)) / 100);
  G = parseInt((G * (100 + percent)) / 100);
  B = parseInt((B * (100 + percent)) / 100);

  R = R < 255 ? R : 255;
  G = G < 255 ? G : 255;
  B = B < 255 ? B : 255;

  R = R > 0 ? R : 0;
  G = G > 0 ? G : 0;
  B = B > 0 ? B : 0;

  const rHex = R.toString(16).padStart(2, '0');
  const gHex = G.toString(16).padStart(2, '0');
  const bHex = B.toString(16).padStart(2, '0');

  return `#${rHex}${gHex}${bHex}`;
}

// Welcome chats to seed new databases
function getWelcomeSeedChats() {
  return [
    {
      id: 'welcome-chatgpt',
      provider: 'chatgpt',
      workspace_id: 'w-default',
      title: 'Welcome to Quip ChatGPT Workspace',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      pinned: true,
      tags: ['welcome', 'chatgpt'],
      messages: [
        {
          role: 'user',
          content: 'What is Quip and how do I start using ChatGPT?',
          timestamp: Date.now() - 3600000
        },
        {
          role: 'assistant',
          content: `# Quip AI Workspace Browser\nWelcome! Quip integrates your favorite AI models under one sleek, customizable app.\n\n### How to start:\n1. **Sign In**: Click the **Sign In / Browser View** button at the top-right to log in to your ChatGPT account normally. A browser popup will appear.\n2. **Isolated Session**: Quip uses a sandboxed partition (` + '`persist:chatgpt` ' + `), meaning your login session is fully persistent and never shared with other webviews.\n3. **Chat**: Once logged in, close the browser view. Type your queries directly in this custom interface! Quip will automate typing and stream the responses back securely.\n\n### Custom Features:\n- **Cross-chat Memory**: Save items in the right panel and inject them into prompt boxes using the **/mem** trigger.\n- **Keyboard Navigation**: Press **Ctrl+F** to search, **Ctrl+N** to open a new chat, and **Ctrl+B** to hide the list panel.`,
          timestamp: Date.now() - 3590000
        }
      ]
    },
    {
      id: 'welcome-claude',
      provider: 'claude',
      workspace_id: 'w-default',
      title: 'Welcome to Quip Claude Workspace',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      pinned: true,
      tags: ['welcome', 'claude'],
      messages: [
        {
          role: 'user',
          content: 'How do I compare Claude and ChatGPT answers?',
          timestamp: Date.now() - 1800000
        },
        {
          role: 'assistant',
          content: `# Side-by-Side Split View\nQuip allows you to compare responses from multiple AI services simultaneously.\n\n### Steps to compare:\n1. Click the **Split View** button in the top toolbar.\n2. Select **Claude** in the right column dropdown.\n3. Type your prompt in the common composer at the bottom and hit **Send**.\n4. Both ChatGPT and Claude background webviews will receive the prompt and generate answers side-by-side!`,
          timestamp: Date.now() - 1790000
        }
      ]
    }
  ];
}
