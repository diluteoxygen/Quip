import React, { useState } from 'react';

export default function MarkdownRenderer({ content }) {
  if (!content) return null;

  // Split content into blocks (code blocks vs text blocks)
  const parseBlocks = (text) => {
    const blocks = [];
    const codeBlockRegex = /```(\w*)\n([\s\S]*?)(?:```|$)/g;
    let lastIndex = 0;
    let match;

    while ((match = codeBlockRegex.exec(text)) !== null) {
      // Add text block before code block
      if (match.index > lastIndex) {
        blocks.push({
          type: 'text',
          content: text.slice(lastIndex, match.index)
        });
      }

      // Add code block
      blocks.push({
        type: 'code',
        language: match[1] || 'plaintext',
        content: match[2].trim()
      });

      lastIndex = codeBlockRegex.lastIndex;
    }

    // Add remaining text
    if (lastIndex < text.length) {
      blocks.push({
        type: 'text',
        content: text.slice(lastIndex)
      });
    }

    return blocks;
  };

  const blocks = parseBlocks(content);

  return (
    <div className="markdown-body">
      {blocks.map((block, idx) => {
        if (block.type === 'code') {
          return (
            <CodeBlock 
              key={idx} 
              language={block.language} 
              code={block.content} 
            />
          );
        } else {
          return (
            <TextBlock 
              key={idx} 
              text={block.content} 
            />
          );
        }
      })}
    </div>
  );
}

// Code Block Component with Copy Button
function CodeBlock({ language, code }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div style={{ margin: '14px 0', borderRadius: '8px', overflow: 'hidden' }}>
      <div className="code-block-header">
        <span>{language}</span>
        <button onClick={handleCopy}>
          {copied ? 'Copied!' : 'Copy'}
        </button>
      </div>
      <pre>
        <code>{code}</code>
      </pre>
    </div>
  );
}

// Text Block Component to render headers, tables, lists, and inline formatting
function TextBlock({ text }) {
  const lines = text.split('\n');
  const renderedElements = [];
  let currentList = [];
  let listType = null; // 'ul' or 'ol'
  let tableRows = [];
  let inTable = false;

  const flushList = (key) => {
    if (currentList.length > 0) {
      const ListTag = listType;
      renderedElements.push(
        <ListTag key={`list-${key}`}>
          {currentList.map((item, index) => (
            <li key={index}>{renderInlineStyles(item)}</li>
          ))}
        </ListTag>
      );
      currentList = [];
      listType = null;
    }
  };

  const flushTable = (key) => {
    if (tableRows.length > 0) {
      const isHeader = (row) => row.type === 'header';
      renderedElements.push(
        <table key={`table-${key}`}>
          <thead>
            {tableRows.filter(isHeader).map((row, index) => (
              <tr key={index}>
                {row.cells.map((cell, cIdx) => (
                  <th key={cIdx}>{renderInlineStyles(cell)}</th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody>
            {tableRows.filter(r => !isHeader(r)).map((row, index) => (
              <tr key={index}>
                {row.cells.map((cell, cIdx) => (
                  <td key={cIdx}>{renderInlineStyles(cell)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      );
      tableRows = [];
      inTable = false;
    }
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // 1. Detect Tables
    if (line.trim().startsWith('|')) {
      flushList(i);
      inTable = true;
      const cells = line.split('|').map(c => c.trim()).filter((c, idx, arr) => idx > 0 && idx < arr.length - 1);
      
      // If it's a separator line (e.g. |---|---|), skip adding it to rows
      if (line.includes('---')) {
        continue;
      }
      
      // If it's the first row and we haven't seen a separator yet, treat it as header candidate
      const isHeader = tableRows.length === 0;
      tableRows.push({
        type: isHeader ? 'header' : 'data',
        cells
      });
      continue;
    } else {
      if (inTable) {
        flushTable(i);
      }
    }

    // 2. Detect Headers
    if (line.startsWith('# ')) {
      flushList(i);
      renderedElements.push(<h1 key={i}>{renderInlineStyles(line.slice(2))}</h1>);
    } else if (line.startsWith('## ')) {
      flushList(i);
      renderedElements.push(<h2 key={i}>{renderInlineStyles(line.slice(3))}</h2>);
    } else if (line.startsWith('### ')) {
      flushList(i);
      renderedElements.push(<h3 key={i}>{renderInlineStyles(line.slice(4))}</h3>);
    } else if (line.startsWith('#### ')) {
      flushList(i);
      renderedElements.push(<h4 key={i}>{renderInlineStyles(line.slice(5))}</h4>);
    } 
    // 3. Detect Unordered List
    else if (line.trim().startsWith('- ') || line.trim().startsWith('* ')) {
      if (listType !== 'ul') {
        flushList(i);
        listType = 'ul';
      }
      currentList.push(line.trim().slice(2));
    } 
    // 4. Detect Ordered List
    else if (/^\d+\.\s/.test(line.trim())) {
      if (listType !== 'ol') {
        flushList(i);
        listType = 'ol';
      }
      const match = line.trim().match(/^\d+\.\s(.*)/);
      currentList.push(match ? match[1] : line.trim());
    } 
    // 5. Blank Lines
    else if (line.trim() === '') {
      flushList(i);
      // Serve as separator, no element
    } 
    // 6. Paragraphs
    else {
      flushList(i);
      renderedElements.push(<p key={i}>{renderInlineStyles(line)}</p>);
    }
  }

  // Flush remaining lists or tables
  flushList(lines.length);
  flushTable(lines.length);

  return <>{renderedElements}</>;
}

// Inline styling parser: handles bold, italic, code, links
function renderInlineStyles(text) {
  if (!text) return '';
  
  const elements = [];
  let index = 0;

  // Regexes for bold, italic, code, links
  const inlineRegex = /(\*\*|__)(.*?)\1|(\*|_)(.*?)\3|(`)(.*?)\5|(\[)(.*?)\]\((.*?)\)/g;
  let match;

  while ((match = inlineRegex.exec(text)) !== null) {
    // Add text before match
    if (match.index > index) {
      elements.push(text.slice(index, match.index));
    }

    if (match[1]) {
      // Bold **text**
      elements.push(<strong key={match.index}>{match[2]}</strong>);
    } else if (match[3]) {
      // Italic *text*
      elements.push(<em key={match.index}>{match[4]}</em>);
    } else if (match[5]) {
      // Inline code `code`
      elements.push(<code key={match.index}>{match[6]}</code>);
    } else if (match[7]) {
      // Link [text](url)
      elements.push(
        <a key={match.index} href={match[9]} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent-color)', textDecoration: 'underline' }}>
          {match[8]}
        </a>
      );
    }

    index = inlineRegex.lastIndex;
  }

  if (index < text.length) {
    elements.push(text.slice(index));
  }

  return elements.length > 0 ? elements : text;
}
