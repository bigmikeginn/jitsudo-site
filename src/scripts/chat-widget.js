// @ts-nocheck — window.trackEvent is a dynamic global set by tracking.js.
function initChatWidget() {
  if (document.getElementById('jitsudo-chat-root')) return;

  const config = document.getElementById('jitsudo-chat-config');
  const phone = config?.dataset.phone || '(905) 235-9119';
  const email = config?.dataset.email || 'sensei@karatenewmarket.com';

  const root = document.createElement('div');
  root.id = 'jitsudo-chat-root';
  document.body.appendChild(root);

  // Keep the browser request same-origin; the deployment proxy forwards it to the AI service.
  const API_URL = '/api/chat';
  const WELCOME =
    "Hey there! 👋 I'm the Jitsudo assistant. Whether you're curious about our classes, looking for the right fit, or just wondering what martial arts could do for you — I'm here to help! What's on your mind?";

  root.innerHTML =
    '<button id="jchat-btn" type="button" aria-label="Open chat" aria-expanded="false" aria-controls="jchat-window">🥋</button>' +
    '<div id="jchat-window" role="dialog" aria-modal="true" aria-labelledby="jchat-title" aria-hidden="true" inert>' +
    '<div id="jchat-header">' +
    '<div id="jchat-avatar" aria-hidden="true">🥋</div>' +
    '<div id="jchat-header-info"><h3 id="jchat-title">Jitsudo Assistant</h3><p>Ask me anything about our classes!</p></div>' +
    '<button id="jchat-x" type="button" aria-label="Close chat">✕</button>' +
    '</div>' +
    '<div id="jchat-msgs" aria-live="polite"></div>' +
    '<div id="jchat-input-row">' +
    '<input id="jchat-in" type="text" autocomplete="off" placeholder="Ask about classes, schedule, pricing…" maxlength="500" />' +
    '<button id="jchat-go" type="button" aria-label="Send"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg></button>' +
    '</div>' +
    '<div id="jchat-foot">Powered by Jitsudo AI</div>' +
    '</div>';

  const QUICK_REPLIES = [
    { label: '🥋 Classes offered', text: 'What classes do you offer?' },
    { label: '💰 Pricing', text: 'How much does membership cost?' },
    { label: '📅 Schedule', text: 'What is the class schedule?' },
    { label: '👧 Kids programs', text: 'Tell me about your kids programs' },
    { label: '🎁 Free trial', text: 'How do I book a free trial?' },
  ];

  let open = false;
  let loading = false;
  let history = [];
  let lastFocus = null;

  const btn = document.getElementById('jchat-btn');
  const win = document.getElementById('jchat-window');
  const xBtn = document.getElementById('jchat-x');
  const msgs = document.getElementById('jchat-msgs');
  const inp = document.getElementById('jchat-in');
  const goBtn = document.getElementById('jchat-go');

  function esc(s) {
    return s
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function fmt(text) {
    let s = esc(text);
    s = s.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
    s = s.replace(
      /\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g,
      '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>'
    );
    s = s.replace(/\n/g, '<br>');
    s = s.replace(
      /(?<![="'])https?:\/\/[^\s<>"]+/g,
      '<a href="$&" target="_blank" rel="noopener noreferrer">$&</a>'
    );
    return s;
  }

  function scroll() {
    msgs.scrollTop = msgs.scrollHeight;
  }

  function addBot(text) {
    const d = document.createElement('div');
    d.className = 'jm jbot';
    d.innerHTML = '<div class="jm-av" aria-hidden="true">🥋</div><div class="jm-b">' + fmt(text) + '</div>';
    msgs.appendChild(d);
    msgs.scrollTop = d.offsetTop - msgs.offsetTop;
  }

  function addUser(text) {
    const d = document.createElement('div');
    d.className = 'jm juser';
    d.innerHTML = '<div class="jm-b">' + esc(text) + '</div>';
    msgs.appendChild(d);
    scroll();
  }

  function showTyping() {
    const d = document.createElement('div');
    d.className = 'jtyp';
    d.id = 'jtyp';
    d.innerHTML = '<span></span><span></span><span></span>';
    msgs.appendChild(d);
    scroll();
  }

  function hideTyping() {
    const el = document.getElementById('jtyp');
    if (el) el.remove();
  }

  function addQuickReplies() {
    const d = document.createElement('div');
    d.id = 'jqr';
    QUICK_REPLIES.forEach((qr) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'jqr-btn';
      b.textContent = qr.label;
      b.addEventListener('click', () => {
        if (window.trackEvent) window.trackEvent('chat_quick_reply', { label: qr.label });
        const el = document.getElementById('jqr');
        if (el) el.remove();
        inp.value = qr.text;
        send();
      });
      d.appendChild(b);
    });
    msgs.appendChild(d);
    scroll();
  }

  function setOpen(nextOpen) {
    if (open === nextOpen) return;
    open = nextOpen;
    win.classList.toggle('jopen', open);
    btn.textContent = open ? '✕' : '🥋';
    btn.setAttribute('aria-label', open ? 'Close chat' : 'Open chat');
    btn.setAttribute('aria-expanded', String(open));
    win.setAttribute('aria-hidden', String(!open));

    if (open) {
      lastFocus = document.activeElement;
      win.removeAttribute('inert');
      if (window.trackEvent) window.trackEvent('chat_open');
      if (msgs.childElementCount === 0) {
        addBot(WELCOME);
        addQuickReplies();
      }
      window.setTimeout(() => inp.focus(), 200);
    } else {
      win.setAttribute('inert', '');
      if (lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus();
    }
  }

  async function send() {
    const text = inp.value.trim();
    if (!text || loading) return;
    inp.value = '';
    loading = true;
    goBtn.disabled = true;
    const qr = document.getElementById('jqr');
    if (qr) qr.remove();
    addUser(text);
    history.push({ role: 'user', content: text });
    showTyping();

    try {
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 12000);
      const res = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: history }),
        signal: controller.signal,
      });
      window.clearTimeout(timeout);
      hideTyping();
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || data.details || 'Unknown API error');
      }
      const reply = data.reply || "Sorry, I couldn't get a response — please try again!";
      addBot(reply);
      if (window.trackEvent) window.trackEvent('chat_response_success');
      history.push({ role: 'assistant', content: reply });
      if (history.length > 20) history = history.slice(-20);
    } catch {
      hideTyping();
      addBot(
        `Oops — something went wrong on my end! Feel free to try again, or reach us directly at ${phone} or ${email} 🥋`
      );
    } finally {
      loading = false;
      goBtn.disabled = false;
      if (open) inp.focus();
    }
  }

  btn.addEventListener('click', () => setOpen(!open));
  xBtn.addEventListener('click', () => setOpen(false));
  goBtn.addEventListener('click', send);
  inp.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && open) setOpen(false);
  });
}

// Defer until browser is idle so chat widget doesn't block LCP paint
function deferInit() {
  if ('requestIdleCallback' in window) {
    requestIdleCallback(initChatWidget, { timeout: 4000 });
  } else {
    window.setTimeout(initChatWidget, 1000);
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', deferInit, { once: true });
} else {
  deferInit();
}
