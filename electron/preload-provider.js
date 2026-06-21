const { ipcRenderer } = require('electron');

// We run this when the DOM is ready to inject the fetch/XHR interceptor in the page main world
window.addEventListener('DOMContentLoaded', () => {
  injectScript();
  setupIPCListeners();
});

// Inject script to override fetch and XMLHttpRequest in the main world context
function injectScript() {
  const script = document.createElement('script');
  script.textContent = `
    (function() {
      // Intercept window.fetch
      const originalFetch = window.fetch;
      window.fetch = async function(...args) {
        const response = await originalFetch(...args);
        try {
          const url = typeof args[0] === 'string' ? args[0] : (args[0] && args[0].url);
          if (url && (
            url.includes('/backend-api/conversations') || 
            url.includes('/backend-api/conversation/') ||
            url.includes('/api/organizations/') && url.includes('/chat_conversations')
          )) {
            const clone = response.clone();
            const text = await clone.text();
            window.postMessage({ type: 'QUIP_NETWORK_INTERCEPT', url, text }, '*');
          }
        } catch (e) {
          // Fail silently to prevent interrupting host app
        }
        return response;
      };

      // Intercept XMLHttpRequest
      const originalOpen = XMLHttpRequest.prototype.open;
      const originalSend = XMLHttpRequest.prototype.send;
      XMLHttpRequest.prototype.open = function(method, url) {
        this._url = url;
        return originalOpen.apply(this, arguments);
      };
      XMLHttpRequest.prototype.send = function() {
        this.addEventListener('load', function() {
          try {
            const url = this._url;
            if (url && (
              url.includes('/backend-api/conversations') || 
              url.includes('/backend-api/conversation/') ||
              url.includes('/api/organizations/') && url.includes('/chat_conversations')
            )) {
              window.postMessage({ type: 'QUIP_NETWORK_INTERCEPT', url, text: this.responseText }, '*');
            }
          } catch(e) {}
        });
        return originalSend.apply(this, arguments);
      };
    })();
  `;
  (document.head || document.documentElement).appendChild(script);
  script.remove();
}

// Receive messages from the injected script and forward them to the host window
window.addEventListener('message', (event) => {
  if (event.source !== window) return;
  if (event.data && event.data.type === 'QUIP_NETWORK_INTERCEPT') {
    ipcRenderer.sendToHost('provider-network-data', {
      url: event.data.url,
      text: event.data.text
    });
  }
});

// Setup listeners for commands from the React host app
function setupIPCListeners() {
  ipcRenderer.on('send-prompt', (event, { text }) => {
    sendPromptToPage(text);
  });

  ipcRenderer.on('start-new-chat', () => {
    startNewChatOnPage();
  });
}

// React-safe DOM input value setting
function setNativeValue(element, value) {
  const valueSetter = Object.getOwnPropertyDescriptor(element, 'value')?.set;
  const prototype = Object.getPrototypeOf(element);
  const prototypeValueSetter = Object.getOwnPropertyDescriptor(prototype, 'value')?.set;
  
  if (prototypeValueSetter && valueSetter !== prototypeValueSetter) {
    prototypeValueSetter.call(element, value);
  } else if (valueSetter) {
    valueSetter.call(element, value);
  } else {
    element.value = value;
  }
}

// Injects prompt into input field and triggers send click
function sendPromptToPage(text) {
  // Selectors for ChatGPT, Claude, and Gemini
  const inputSelectors = [
    '#prompt-textarea', // ChatGPT
    'div[contenteditable="true"]', // Claude & Gemini
    'textarea', // Fallback
  ];

  let inputEl = null;
  for (const selector of inputSelectors) {
    inputEl = document.querySelector(selector);
    if (inputEl) break;
  }

  if (!inputEl) {
    ipcRenderer.sendToHost('error', 'Input field not found on provider page.');
    return;
  }

  // Set the text contents
  if (inputEl.tagName === 'TEXTAREA' || inputEl.tagName === 'INPUT') {
    setNativeValue(inputEl, text);
    inputEl.dispatchEvent(new Event('input', { bubbles: true }));
    inputEl.dispatchEvent(new Event('change', { bubbles: true }));
  } else if (inputEl.getAttribute('contenteditable') === 'true') {
    inputEl.focus();
    // For rich editors, insert text using Document Exec Command or innerHTML
    document.execCommand('insertText', false, text);
    inputEl.dispatchEvent(new Event('input', { bubbles: true }));
  }

  // Click the send button after a tiny delay
  setTimeout(() => {
    const sendButtonSelectors = [
      'button[data-testid="send-button"]', // ChatGPT
      'button[aria-label="Send Message"]', // Claude
      'button[aria-label="Send message"]', // Gemini
      'button.absolute.right-2', // general fallback
      'button[type="submit"]',
    ];

    let sendBtn = null;
    for (const selector of sendButtonSelectors) {
      sendBtn = document.querySelector(selector);
      if (sendBtn && !sendBtn.disabled) break;
    }

    if (sendBtn) {
      sendBtn.click();
      ipcRenderer.sendToHost('prompt-submitted');
      startStreamingObserver();
    } else {
      // Try hitting Enter key if send button is not found/clickable
      const enterEvent = new KeyboardEvent('keydown', {
        key: 'Enter',
        code: 'Enter',
        keyCode: 13,
        which: 13,
        bubbles: true,
        cancelable: true
      });
      inputEl.dispatchEvent(enterEvent);
      ipcRenderer.sendToHost('prompt-submitted');
      startStreamingObserver();
    }
  }, 100);
}

// Click the "New Chat" button on the webpage to reset state
function startNewChatOnPage() {
  const newChatSelectors = [
    'a[href="/"]', // ChatGPT sidebar new chat
    'button[data-testid="new-chat-button"]',
    'a[href="/new"]',
    'div[role="button"]' // fallback list
  ];

  for (const selector of newChatSelectors) {
    const el = document.querySelector(selector);
    if (el && el.innerText.toLowerCase().includes('new chat')) {
      el.click();
      ipcRenderer.sendToHost('new-chat-created');
      return;
    }
  }
  
  // Fallback: just reload the page to clear the current chat if needed,
  // or redirect to homepage
  window.location.href = window.location.origin;
}

// Observe DOM to stream the assistant's response in real-time
let observer = null;
let streamInterval = null;

function startStreamingObserver() {
  if (observer) observer.disconnect();
  if (streamInterval) clearInterval(streamInterval);

  let lastResponseLength = 0;
  let isGenerating = true;
  let checkCounter = 0;

  // We check periodically for response updates in the DOM
  streamInterval = setInterval(() => {
    // Selectors for message turns
    // ChatGPT: data-message-author-role="assistant" or conversation-turn
    // Claude: message bubbles
    const articles = document.querySelectorAll('article, .font-claude-message, [data-testid^="conversation-turn"], [data-message-author-role="assistant"]');
    
    // DEBUG LOG
    if (checkCounter % 10 === 0) {
      ipcRenderer.sendToHost('error', `DEBUG: Polling... found ${articles.length} potential message containers.`);
    }

    if (articles.length === 0) return;

    const lastArticle = articles[articles.length - 1];
    
    // Ensure the last article is from the assistant (not user)
    let markdownContent = lastArticle.querySelector('.markdown, .prose, .font-claude-message');
    // Fallbacks if the container itself is the content
    if (!markdownContent && lastArticle.classList.contains('font-claude-message')) markdownContent = lastArticle;
    if (!markdownContent && lastArticle.getAttribute('data-message-author-role') === 'assistant') markdownContent = lastArticle;
    
    if (!markdownContent) {
      if (checkCounter % 10 === 0) {
        ipcRenderer.sendToHost('error', `DEBUG: last container matched, but no markdownContent found inside it. HTML: ${lastArticle.outerHTML.substring(0, 100)}...`);
      }
      return;
    }

    const currentText = markdownContent.innerText || '';
    
    // Check if generating is done.
    const stopButton = document.querySelector('button[data-testid="stop-button"], button[aria-label="Stop generating"], button[aria-label="Cancel"]');
    const isStopButtonVisible = !!stopButton;

    if (currentText.length > lastResponseLength) {
      ipcRenderer.sendToHost('error', `DEBUG: Sending chunk! length: ${currentText.length}`);
      ipcRenderer.sendToHost('response-chunk', {
        text: currentText,
        isDone: false
      });
      lastResponseLength = currentText.length;
      checkCounter = 0; // reset counter since we are getting active updates
    }

    // Check if we finished
    if (!isStopButtonVisible) {
      checkCounter++;
      // Wait up to 30 consecutive checks (3 seconds) for the stop button to appear or text to change before assuming completion
      if (checkCounter > 30) {
        clearInterval(streamInterval);
        ipcRenderer.sendToHost('response-chunk', {
          text: currentText,
          isDone: true
        });
      }
    }
  }, 100);
}
