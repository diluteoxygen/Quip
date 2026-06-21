import React, { useState, useEffect, useRef } from 'react';
import MarkdownRenderer from './MarkdownRenderer';
import '../styles/Chat.css';

export default function ChatArea({
  activeProvider,
  activeChat,
  onSendMessage,
  isGenerating,
  memoryItems,
  onOpenLoginModal,
  isChatListOpen,
  setIsChatListOpen
}) {
  const [inputText, setInputText] = useState('');
  const [showMemDropdown, setShowMemDropdown] = useState(false);
  const messagesEndRef = useRef(null);
  const composerRef = useRef(null);

  // Auto Scroll to bottom on new messages
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [activeChat?.messages, isGenerating]);

  const handleSend = (e) => {
    e?.preventDefault();
    if (!inputText.trim()) return;

    onSendMessage(inputText);
    setInputText('');
    setShowMemDropdown(false);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleInjectMemory = (fact) => {
    setInputText(prev => prev ? `${prev}\n${fact}` : fact);
    setShowMemDropdown(false);
  };

  // ponytail: select greeting and subtitle on mount/provider change to avoid flashing on render
  const { greeting, subtitle } = React.useMemo(() => {
    const username = 'Oxy';
    const hour = new Date().getHours();
    let options = [];
    if (hour >= 4 && hour < 7) {
      options = [`Up with the sun, ${username}?`, `Rise and shine, ${username}`];
    } else if (hour >= 7 && hour < 12) {
      options = [`Good morning, ${username}! Let's make it a good one`, `Morning, ${username} — coffee first or jump right in?`];
    } else if (hour >= 12 && hour < 17) {
      options = [`Hey ${username}, hope the day's treating you well`, `Afternoon, ${username}! How's it going?`];
    } else if (hour >= 17 && hour < 21) {
      options = [`Evening, ${username}`, `Hey ${username}, winding down or just getting started?`];
    } else if (hour >= 21 || hour < 1) {
      options = [`Hello, night owl ${username}`, `Burning the midnight oil, ${username}?`];
    } else {
      options = [`Still up, ${username}? Respect`, `Can't sleep, ${username}? I'm here`];
    }
    const subtitles = [
      "What should we get cracking on?",
      "How can I help you today?",
      "What's on your mind?",
      "Where do you want to start?",
      "Let's figure something out together",
      "What are we building today?",
      "Ready when you are",
      "What can I take off your plate?"
    ];
    const chosenGreeting = options[Math.floor(Math.random() * options.length)];
    const chosenSubtitle = subtitles[Math.floor(Math.random() * subtitles.length)];
    return { greeting: chosenGreeting, subtitle: chosenSubtitle };
  }, [activeProvider?.id]);

  const activeMessages = activeChat?.messages || [];

  return (
    <div className="chat-container">
      {/* Top Toolbar */}
      <div className="workspace-toolbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <span style={{ fontWeight: 500, fontSize: '13px', color: 'var(--text-secondary)', letterSpacing: '0' }}>
            {activeProvider?.name}
          </span>
          <span className={`webview-status-indicator success`}>
            Connected
          </span>
        </div>

        <div className="toolbar-actions">
          {/* Sign In Overlay toggle */}
          {activeProvider && (
            <button
              className="action-btn-secondary"
              onClick={() => onOpenLoginModal(activeProvider.id)}
            >
              Sign In / Browser View
            </button>
          )}
        </div>
      </div>

      {/* Main Single Feed */}
      <div className="chat-split-container">
        <div className="split-pane">
          <div className="messages-pane">
            {activeMessages.length > 0 ? (
              activeMessages.map((msg, idx) => (
                <MessageBubble 
                  key={idx} 
                  message={msg} 
                  provider={activeProvider?.id} 
                  isStreaming={isGenerating && idx === activeMessages.length - 1}
                />
              ))
            ) : (
              <div className="hero-empty-state">
                <h1 className="hero-headline">{greeting}</h1>
                <p className="hero-subtitle">{subtitle}</p>
              </div>
            )}
            {isGenerating && <TypingIndicator />}
            <div ref={messagesEndRef} />
          </div>
        </div>
      </div>

      {/* Composer Input Area */}
      <div className="composer-area">
        <form onSubmit={handleSend} className="composer-input-wrapper">
          <textarea
            className="composer-textarea"
            placeholder={`Send a message to ${activeProvider?.name}...`}
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={handleKeyDown}
          />

          <div className="composer-footer">
            <div className="composer-tools">
              {/* Quick Memory Injection Dropdown trigger */}
              <div style={{ position: 'relative' }}>
                <button
                  type="button"
                  className={`composer-tool-btn ${showMemDropdown ? 'active' : ''}`}
                  onClick={() => setShowMemDropdown(!showMemDropdown)}
                >
                  <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor">
                    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z" />
                  </svg>
                  Inject Context
                </button>
                {showMemDropdown && (
                  <div
                    style={{
                      position: 'absolute',
                      bottom: '100%',
                      left: 0,
                      backgroundColor: 'var(--bg-secondary)',
                      border: '1px solid var(--border-color)',
                      borderRadius: '8px',
                      padding: '8px',
                      width: '260px',
                      maxHeight: '200px',
                      overflowY: 'auto',
                      zIndex: 10,
                      boxShadow: 'var(--shadow-lg)'
                    }}
                  >
                    <div style={{ fontSize: '11px', fontWeight: 'bold', padding: '4px', color: 'var(--text-muted)' }}>
                      Quick Memory Select
                    </div>
                    {memoryItems.length > 0 ? (
                      memoryItems.map(item => (
                        <div
                          key={item.id}
                          style={{
                            padding: '6px',
                            cursor: 'pointer',
                            borderRadius: '4px',
                            fontSize: '12px',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap'
                          }}
                          onClick={() => handleInjectMemory(item.content)}
                          onMouseEnter={(e) => e.target.style.backgroundColor = 'var(--bg-tertiary)'}
                          onMouseLeave={(e) => e.target.style.backgroundColor = ''}
                        >
                          {item.content}
                        </div>
                      ))
                    ) : (
                      <div style={{ fontSize: '11px', padding: '8px', color: 'var(--text-muted)' }}>
                        No memory items found.
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            <button type="submit" className="send-btn" disabled={!inputText.trim() || isGenerating}>
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 19V5M5 12l7-7 7 7" />
              </svg>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// Bubble subcomponent
const MessageBubble = React.memo(function MessageBubble({ message, provider, isStreaming }) {
  const isUser = message.role === 'user';
  const displayProvider = message.provider || provider;
  const providerLabel = isUser ? 'You' : (displayProvider === 'chatgpt' ? 'ChatGPT' : displayProvider?.charAt(0).toUpperCase() + displayProvider?.slice(1));
  return (
    <div className={`message-row ${isUser ? 'user' : 'assistant'}`}>
      <div className="message-meta">
        <span className="message-provider-tag">
          {providerLabel}
        </span>
        <span>{new Date(message.timestamp || Date.now()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
      </div>
      <div className={`message-bubble ${isStreaming ? 'streaming' : ''}`}>
        <MarkdownRenderer content={message.content} />
        {isStreaming && !isUser && <span className="streaming-cursor">▌</span>}
      </div>
    </div>
  );
});

// Typing indicator subcomponent
function TypingIndicator() {
  return (
    <div className="message-row assistant">
      <div className="message-bubble" style={{ padding: '8px 12px' }}>
        <div className="typing-indicator">
          <div className="typing-dot"></div>
          <div className="typing-dot"></div>
          <div className="typing-dot"></div>
        </div>
      </div>
    </div>
  );
}
