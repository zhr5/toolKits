// ========== 豆包对话历史目录 终极救命版 ｜ 面板必显示 ｜ 对话必抓取 ｜ 点击必跳转 ==========
// 第一步：先创建【右侧悬浮面板】，不管任何情况，面板先显示，绝对不会消失！！
const menuBox = document.createElement('div');
menuBox.id = 'doubao-history-menu-panel';
menuBox.style.cssText = `
  position: fixed; right: 20px; top: 20px; bottom: 20px; width:320px;
  background:#fff; border:1px solid #eee; border-radius:8px; box-shadow:0 0 10px #eee;
  overflow-y:auto; z-index:999999999; padding:10px; box-sizing:border-box;
`;
document.body.appendChild(menuBox);
menuBox.innerHTML = '<div style="text-align:center;color:#999;font-size:13px;">正在加载对话...</div>';

// 豆包 万能对话节点选择器 永不失效
const getChatData_v1_backup = () => {
  const chatArr = [];
  const seenKeys = new Set();

  // 更窄的候选范围：只取“消息块”本身，避免选到外层列表容器
  let candidates = Array.from(document.body.querySelectorAll('[data-message], [data-testid*="message"], [class*="message"], [role="listitem"]'))
    .filter(el => el && !menuBox.contains(el));
  if (candidates.length === 0) {
    candidates = Array.from(document.querySelectorAll('div'))
      .filter(el => el.innerText && el.offsetHeight > 30 && !menuBox.contains(el));
  }

  const isVisible = (el) => {
    const style = getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || parseFloat(style.opacity || '1') === 0) return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0 && el.getClientRects().length > 0;
  };

  for (const node of candidates) {
    // 只使用“就近”的消息容器，不再向上提升到更外层
    const container = node.closest('[data-message], [data-testid*="message"], [class*="message"], [role="listitem"]') || node;
    if (!container || container === menuBox || menuBox.contains(container)) continue;
    if (!isVisible(container)) continue;

    const raw = container.innerText || '';
    const cleaned = raw.trim().replace(/\s+/g, ' ');
    if (!cleaned) continue;

    const rect = container.getBoundingClientRect();
    const key = container.getAttribute('data-message-id')
      || container.id
      || container.getAttribute('data-testid')
      || container.getAttribute('aria-labelledby')
      || container.getAttribute('aria-label')
      || `${Math.round(rect.top)}:${Math.round(rect.left)}:${Math.round(rect.width)}:${Math.round(rect.height)}|${cleaned.slice(0, 80)}`;

    if (seenKeys.has(key)) continue;
    seenKeys.add(key);

    const previewLen = 80;
    const text = cleaned.slice(0, previewLen) + (cleaned.length > previewLen ? '...' : '');
    const isUser = /\b(你：|你:|用户|User)\b/.test(raw) || /\b(self|user)\b/i.test(container.className);

    chatArr.push({ id: chatArr.length, text, dom: container, type: isUser ? 'user' : 'ai' });
  }

  return chatArr;
};
// 重复的顶层去重逻辑已移除（它包含了一个顶层 return，会导致 SyntaxError）。
// 现统一使用下方的 getChatData 实现。

// 选中项与渲染签名，避免滚动时面板频繁重绘导致滚轮位置丢失
let selectedId = null;
let lastSignature = '';
// 分页配置（如需分页可调整 pageSize），默认先不分页，保留滚轮体验
let currentPage = 1;
let pageSize = 1000; // 足够大，默认相当于不分页；如需分页可改成 50/100 等

function scheduleRender() {
  clearTimeout(scheduleRender._t);
  scheduleRender._t = setTimeout(() => renderMenu(), 200);
}
// 渲染目录 + 点击跳转核心逻辑（保留滚动位置与高亮）
const renderMenu = () => {
  const chatList = getChatData_v1_backup();
  const signature = chatList.map(c => c.text).join('|');
  // 如果没有变化则不重绘，避免滚轮位置抖动
  if (signature === lastSignature) return;
  lastSignature = signature;

  if (chatList.length === 0) {
    menuBox.innerHTML = '<div style="text-align:center;color:#999;font-size:13px;">暂无对话，向上滑一下页面即可</div>';
    return;
  }

  // 记录当前滚动位置
  const prevScrollTop = menuBox.scrollTop;
  menuBox.innerHTML = '';

  chatList.forEach(item => {
    const itemDom = document.createElement('div');
    itemDom.className = 'menu-item';
    itemDom.dataset.type = item.type;
    itemDom.dataset.id = String(item.id);
    itemDom.style.cssText = `
      padding:8px; margin:4px 0; border-radius:4px; cursor:pointer; font-size:13px;
      white-space:nowrap; overflow:hidden; text-overflow:ellipsis;
    `;
    // 区分提问/回答样式
    itemDom.style.background = item.type === 'user' ? '#f0f7ff' : '#f9f9f9';
    itemDom.style.color = item.type === 'user' ? '#2563eb' : '#333';
    itemDom.innerText = item.text;
    // 点击跳转+高亮（重置同级样式，再设置当前高亮）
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
    // 若之前有选中项，重绘后继续保持高亮
    if (selectedId !== null && selectedId === item.id) {
      itemDom.style.background = '#2563eb';
      itemDom.style.color = '#fff';
    }
    menuBox.appendChild(itemDom);
  });
  // 底部统计（不影响滚动位置）
  const stat = document.createElement('div');
  stat.style.cssText = 'text-align:center;color:#999;font-size:12px;margin-top:10px;';
  stat.textContent = `共 ${chatList.length} 条对话`;
  menuBox.appendChild(stat);

  // 恢复滚动位置
  menuBox.scrollTop = prevScrollTop;
};

// 定时刷新，兼容懒加载
setInterval(()=>{renderMenu()},800);
// 页面滚动也刷新
window.onscroll = ()=>{renderMenu()};
// 定时刷新改为 MutationObserver + 滚动触发的防抖刷新，减少不必要重绘
const observer = new MutationObserver(() => scheduleRender());
observer.observe(document.body, { childList: true, subtree: true });
window.addEventListener('scroll', scheduleRender, { passive: true });
// 首次渲染
scheduleRender();
// 豆包 万能对话节点选择器（修复只显示一条：最小容器选择 + 可见性过滤 + 邻近重复合并）
const getChatData = () => {
  const inPanel = (el) => !!el && (el === menuBox || menuBox.contains(el));
  const sel = '[data-message], [data-testid*="message"], [class*="message"], [role="listitem"]';

  let candidates = Array.from(document.querySelectorAll(sel)).filter(el => !inPanel(el));
  if (candidates.length === 0) {
    candidates = Array.from(document.querySelectorAll('div')).filter(el => !inPanel(el) && el.innerText && el.offsetHeight > 30);
  }

  const isVisible = (el) => {
    const s = getComputedStyle(el);
    if (s.display === 'none' || s.visibility === 'hidden' || parseFloat(s.opacity || '1') === 0) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && el.getClientRects().length > 0;
  };

  const itemsRaw = [];
  for (const node of candidates) {
    const container = node.closest(sel) || node;
    if (!container || inPanel(container) || !isVisible(container)) continue;

    const raw = container.innerText || '';
    const cleaned = raw.trim().replace(/\s+/g, ' ');
    if (!cleaned) continue;

    const rect = container.getBoundingClientRect();
    const type = /\b(你：|你:|用户|User)\b/.test(raw) || /\b(self|user)\b/i.test(container.className) ? 'user' : 'ai';
    itemsRaw.push({ dom: container, rect, text: cleaned, type });
  }

  // 选择最小消息容器，避免外层容器导致合并成一条
  itemsRaw.sort((a, b) => (a.rect.width * a.rect.height) - (b.rect.width * b.rect.height));
  const minimal = [];
  for (const it of itemsRaw) {
    if (minimal.some(m => m.dom.contains(it.dom))) continue; // 已有更小的子容器
    // 如果当前更小，替换掉已有的更大祖先
    for (let i = minimal.length - 1; i >= 0; i--) {
      const m = minimal[i];
      if (it.dom.contains(m.dom)) minimal.splice(i, 1);
    }
    minimal.push(it);
  }

  // 按垂直位置排序，并合并“近似重复”（同文本 + 垂直位置差极小）
  minimal.sort((a, b) => a.rect.top - b.rect.top);
  const final = [];
  for (const it of minimal) {
    const sig = it.text.slice(0, 100);
    const dup = final.find(f => f.text.slice(0, 100) === sig && Math.abs(f.rect.top - it.rect.top) < 8);
    if (dup) continue;
    final.push(it);
  }

  return final.map((it, idx) => {
    const previewLen = 80;
    const text = it.text.slice(0, previewLen) + (it.text.length > previewLen ? '...' : '');
    return { id: idx, text, dom: it.dom, type: it.type };
  });
};