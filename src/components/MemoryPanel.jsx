import React, { useState } from 'react';
import '../styles/UIComponents.css';

export default function MemoryPanel({
  memoryItems,
  onAddMemory,
  onUpdateMemory,
  onDeleteMemory,
  onInjectMemory
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [editingItem, setEditingItem] = useState(null); // null if adding new
  const [textContent, setTextContent] = useState('');
  const [tagInput, setTagInput] = useState('');

  const handleStartAdd = () => {
    setEditingItem(null);
    setTextContent('');
    setTagInput('');
    setIsEditing(true);
  };

  const handleStartEdit = (item) => {
    setEditingItem(item);
    setTextContent(item.content);
    setTagInput(item.tags ? item.tags.join(', ') : '');
    setIsEditing(true);
  };

  const handleSave = () => {
    if (!textContent.trim()) return;
    
    const tags = tagInput
      .split(',')
      .map(t => t.trim().toLowerCase())
      .filter(t => t.length > 0);

    if (editingItem) {
      onUpdateMemory(editingItem.id, textContent, tags);
    } else {
      onAddMemory(textContent, tags);
    }
    
    setIsEditing(false);
    setEditingItem(null);
    setTextContent('');
    setTagInput('');
  };

  return (
    <div className="memory-panel">
      {/* Header */}
      <div className="memory-header">
        <h3>Memory Layer</h3>
        {!isEditing && (
          <button className="add-memory-btn" onClick={handleStartAdd} title="Add Memory Fact">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
              <path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z"/>
            </svg>
          </button>
        )}
      </div>

      {/* Inline Editor */}
      {isEditing && (
        <div style={{ padding: '12px', borderBottom: '1px solid var(--border-color)' }}>
          <div className="memory-editor-box">
            <textarea
              className="memory-textarea"
              placeholder="What should the AI remember? (e.g., 'My workspace directory is /documents/proj')"
              value={textContent}
              onChange={(e) => setTextContent(e.target.value)}
            />
            <input
              type="text"
              placeholder="Tags (comma-separated, optional)"
              style={{
                background: 'var(--bg-primary)',
                border: '1px solid var(--border-color)',
                padding: '6px',
                borderRadius: '4px',
                fontSize: '11px',
                color: 'var(--text-primary)'
              }}
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
            />
            <div className="memory-editor-actions">
              <button className="memory-editor-btn cancel" onClick={() => setIsEditing(false)}>Cancel</button>
              <button className="memory-editor-btn save" onClick={handleSave}>Save</button>
            </div>
          </div>
        </div>
      )}

      {/* Memory List */}
      <div className="memory-list">
        {memoryItems.length > 0 ? (
          memoryItems.map(item => (
            <div key={item.id} className="memory-item">
              <span className="memory-item-text">{item.content}</span>
              
              <div className="memory-item-footer">
                <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                  {item.tags && item.tags.map(t => (
                    <span key={t} className="memory-tag">#{t}</span>
                  ))}
                </div>

                <div className="memory-actions">
                  {/* Inject memory fact directly into prompt box */}
                  <button
                    className="memory-action-btn inject"
                    onClick={() => onInjectMemory(item.content)}
                    title="Inject into composer"
                  >
                    <svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor">
                      <path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z"/>
                    </svg>
                  </button>
                  {/* Edit */}
                  <button
                    className="memory-action-btn"
                    onClick={() => handleStartEdit(item)}
                    title="Edit fact"
                  >
                    <svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor">
                      <path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04c.39-.39.39-1.02 0-1.41l-2.34-2.34c-.39-.39-1.02-.39-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/>
                    </svg>
                  </button>
                  {/* Delete */}
                  <button
                    className="memory-action-btn"
                    onClick={() => onDeleteMemory(item.id)}
                    title="Delete fact"
                  >
                    <svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor">
                      <path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12z"/>
                    </svg>
                  </button>
                </div>
              </div>
            </div>
          ))
        ) : (
          <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-muted)' }}>
            No memory facts saved yet. Add key context items to use across your AI chats.
          </div>
        )}
      </div>
    </div>
  );
}
