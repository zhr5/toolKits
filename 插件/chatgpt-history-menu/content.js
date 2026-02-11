// ========== ChatGPT 对话历史目录（右侧悬浮面板） ==========
(function(){
  const menuBox = document.createElement('div');
  menuBox.id = 'chatgpt-history-menu-panel';
  menuBox.style.cssText = `
    position: fixed; right: 20px; top: 20px; bottom: 20px; width:320px;
    background:#fff; border:1px solid #eee; border-radius:8px; box-shadow:0 0 10px #eee;
    overflow-y:auto; z-index:999999999; padding:10px; box-sizing:border-box;
    font-family: system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, "Apple Color Emoji", "Segoe UI Emoji";
  `;

  // 确保无论页面什么时候加载，都能把面板插进去
  function initPanel() {
    if (!document.body) return;
    if (document.getElementById('chatgpt-history-menu-panel')) return;
    document.body.appendChild(menuBox);
    menuBox.innerHTML = '<div style="text-align:center;color:#999;font-size:13px;">正在加载对话...</div>';
    // 延迟调用，等下面的 renderMenu 定义完成，避免“Cannot access 'renderMenu' before initialization”
    setTimeout(scheduleRender, 0);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initPanel);
  } else {
    initPanel();
  }

  // 选中项与渲染签名，避免滚动时抖动
  let selectedId = null;
  let lastSignature = '';
  function scheduleRender(){
    clearTimeout(scheduleRender._t);
    scheduleRender._t = setTimeout(renderMenu, 250);
  }

  // ChatGPT 消息选择器：优先 role="listitem" / data-testid / message 类名
  const msgSel = '[role="listitem"], [data-testid*="message"], [class*="message"], .markdown';
  const inPanel = (el) => !!el && (el === menuBox || menuBox.contains(el));
  const isVisible = (el) => {
    const s = getComputedStyle(el);
    if (s.display === 'none' || s.visibility === 'hidden' || parseFloat(s.opacity || '1') === 0) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && el.getClientRects().length > 0;
  };

  const getChatData = () => {
    let candidates = Array.from(document.querySelectorAll(msgSel)).filter(el => !inPanel(el));
    if (candidates.length === 0) {
      candidates = Array.from(document.querySelectorAll('div')).filter(el => !inPanel(el) && el.innerText && el.offsetHeight > 30);
    }
    const items = [];
    const seen = new Set();
    for (const node of candidates) {
      const container = node.closest(msgSel) || node;
      if (!container || inPanel(container) || !isVisible(container)) continue;
      const raw = container.innerText || '';
      const cleaned = raw.trim().replace(/\s+/g, ' ');
      if (!cleaned) continue;
      const rect = container.getBoundingClientRect();
      const key = container.getAttribute('data-message-id')
        || container.id
        || container.getAttribute('data-testid')
        || container.getAttribute('aria-labelledby')
        || container.getAttribute('aria-label')
        || `${Math.round(rect.top)}:${Math.round(rect.left)}:${Math.round(rect.width)}:${Math.round(rect.height)}|${cleaned.slice(0, 100)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const isUser = /^(You|User):/i.test(cleaned) || /\b(self|user)\b/i.test(container.className) || container.matches('form, textarea');
      items.push({ id: items.length, text: cleaned.slice(0, 90) + (cleaned.length > 90 ? '...' : ''), dom: container, type: isUser ? 'user' : 'ai' });
    }
    // 按垂直位置排序
    items.sort((a,b)=> a.dom.getBoundingClientRect().top - b.dom.getBoundingClientRect().top);
    return items;
  };

  const renderMenu = () => {
    const chatList = getChatData();
    const signature = chatList.map(c => c.text).join('|');
    if (signature === lastSignature) return;
    lastSignature = signature;

    const prevScrollTop = menuBox.scrollTop;
    menuBox.innerHTML = '';

    if (chatList.length === 0) {
      menuBox.innerHTML = '<div style="text-align:center;color:#999;font-size:13px;">暂无内容，滚动页面或稍后重试</div>';
      return;
    }

    chatList.forEach(item => {
      const itemDom = document.createElement('div');
      itemDom.className = 'menu-item';
      itemDom.dataset.type = item.type;
      itemDom.dataset.id = String(item.id);
      itemDom.style.cssText = `
        padding:8px; margin:4px 0; border-radius:4px; cursor:pointer; font-size:13px;
        white-space:nowrap; overflow:hidden; text-overflow:ellipsis;
      `;
      itemDom.style.background = item.type === 'user' ? '#f0f7ff' : '#f9f9f9';
      itemDom.style.color = item.type === 'user' ? '#2563eb' : '#333';
      itemDom.textContent = item.text;
      itemDom.onclick = () => {
        item.dom.scrollIntoView({behavior:'smooth',block:'center'});
        Array.from(menuBox.querySelectorAll('.menu-item')).forEach(el => {
          const t = el.dataset.type;
          el.style.background = t === 'user' ? '#f0f7ff' : '#f9f9f9';
          el.style.color = t === 'user' ? '#2563eb' : '#333';
        });
        itemDom.style.background = '#2563eb';
        itemDom.style.color = '#fff';
        selectedId = item.id;
      };
      if (selectedId !== null && selectedId === item.id) {
        itemDom.style.background = '#2563eb';
        itemDom.style.color = '#fff';
      }
      menuBox.appendChild(itemDom);
    });

    const stat = document.createElement('div');
    stat.style.cssText = 'text-align:center;color:#999;font-size:12px;margin-top:10px;';
    stat.textContent = `共 ${chatList.length} 条`;
    menuBox.appendChild(stat);

    menuBox.scrollTop = prevScrollTop;
  };

  const observer = new MutationObserver(() => scheduleRender());
  observer.observe(document.body, { childList: true, subtree: true });
  window.addEventListener('scroll', scheduleRender, { passive: true });
})();