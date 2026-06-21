import React from 'react';
import '../styles/Sidebar.css';

export default function ChatList({
  isOpen,
  chats,
  activeChat,
  setActiveChat,
  onNewChat,
  onPinChat,
  onDeleteChat,
  searchQuery,
  setSearchQuery,
  selectedTag,
  setSelectedTag
}) {
  // Extract all unique tags from chats to build filter badges
  const allTags = Array.from(
    new Set(chats.flatMap(c => c.tags || []))
  );

  // Filter chats by search query and tag selection
  const filteredChats = chats.filter(chat => {
    const matchesSearch = 
      chat.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      chat.messages?.some(m => m.content?.toLowerCase().includes(searchQuery.toLowerCase()));
    
    const matchesTag = !selectedTag || chat.tags?.includes(selectedTag);
    
    return matchesSearch && matchesTag;
  });

  const pinnedChats = filteredChats.filter(c => c.pinned);
  const recentChats = filteredChats.filter(c => !c.pinned);

  return (
    <div className={`inner-sidebar ${isOpen ? '' : 'collapsed'}`}>
      {/* Search & Actions Header */}
      <div className="inner-sidebar-header">
        <button className="new-chat-btn" onClick={onNewChat}>
          <span>+</span> New Chat
        </button>
        <div className="search-box-wrapper">
          <input
            className="search-input"
            type="text"
            placeholder="Search all chats..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          <svg className="search-icon-svg" viewBox="0 0 24 24">
            <path d="M15.5 14h-.79l-.28-.27C15.41 12.59 16 11.11 16 9.5 16 5.91 13.09 3 9.5 3S3 5.91 3 9.5 5.91 16 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"/>
          </svg>
        </div>
      </div>

      {/* Tags Filter Bar */}
      {allTags.length > 0 && (
        <div className="tags-bar">
          <span 
            className={`tag-badge ${!selectedTag ? 'active' : ''}`}
            onClick={() => setSelectedTag(null)}
          >
            All
          </span>
          {allTags.map(tag => (
            <span
              key={tag}
              className={`tag-badge ${selectedTag === tag ? 'active' : ''}`}
              onClick={() => setSelectedTag(tag)}
            >
              #{tag}
            </span>
          ))}
        </div>
      )}

      {/* Scrollable Chats List */}
      <div className="chats-scroll-list">
        {/* Pinned List */}
        {pinnedChats.length > 0 && (
          <div>
            <div className="list-section-title">Pinned</div>
            {pinnedChats.map(chat => (
              <ChatListItem
                key={chat.id}
                chat={chat}
                isActive={activeChat && activeChat.id === chat.id}
                onSelect={() => setActiveChat(chat)}
                onPin={() => onPinChat(chat.id)}
                onDelete={() => onDeleteChat(chat.id)}
              />
            ))}
          </div>
        )}

        {/* Recents List */}
        <div>
          {pinnedChats.length > 0 && recentChats.length > 0 && (
            <div className="list-section-title">Recent</div>
          )}
          {recentChats.length > 0 ? (
            recentChats.map(chat => (
              <ChatListItem
                key={chat.id}
                chat={chat}
                isActive={activeChat && activeChat.id === chat.id}
                onSelect={() => setActiveChat(chat)}
                onPin={() => onPinChat(chat.id)}
                onDelete={() => onDeleteChat(chat.id)}
              />
            ))
          ) : (
            pinnedChats.length === 0 && (
              <div className="empty-list-text">No chats found. Start a new conversation!</div>
            )
          )}
        </div>
      </div>
    </div>
  );
}

// Subcomponent for Individual Chat Item
function ChatListItem({ chat, isActive, onSelect, onPin, onDelete }) {
  const lastMsg = chat.messages && chat.messages.length > 0 
    ? chat.messages[chat.messages.length - 1].content 
    : 'New conversation';

  const dateText = new Date(chat.updated_at).toLocaleDateString([], { month: 'short', day: 'numeric' });

  return (
    <div className={`chat-list-item ${isActive ? 'active' : ''}`} onClick={onSelect}>
      <div className="chat-item-info">
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0, marginBottom: '2px' }}>
          {chat.provider && (
            <span className={`provider-indicator ${chat.provider}`} title={chat.provider}>
              {chat.provider === 'chatgpt' ? 'GPT' : chat.provider.charAt(0).toUpperCase() + chat.provider.slice(1)}
            </span>
          )}
          <span className="chat-item-title">{chat.title || 'Untitled Chat'}</span>
        </div>
        <span className="chat-item-subtitle">{lastMsg}</span>
      </div>
      <div className="chat-item-actions" onClick={(e) => e.stopPropagation()}>
        {/* Pin button */}
        <button className="chat-action-btn" onClick={onPin} title={chat.pinned ? 'Unpin Chat' : 'Pin Chat'}>
          <svg viewBox="0 0 24 24" width="14" height="14" fill={chat.pinned ? 'var(--accent-color)' : 'currentColor'}>
            <path d="M16 12V4h1V2H7v2h1v8l-2 2v2h5.2v6h1.6v-6H18v-2l-2-2z"/>
          </svg>
        </button>
        {/* Delete button */}
        <button className="chat-action-btn" onClick={onDelete} title="Delete Chat">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor">
            <path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"/>
          </svg>
        </button>
      </div>
    </div>
  );
}
