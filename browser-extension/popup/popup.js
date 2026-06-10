/**
 * Prompt Manager — Popup Control Panel
 *
 * Generic prompt storage & injection for any LLM website.
 * Detects current LLM site, manages saved prompts, and injects on demand.
 */

/* ---- Pre-seeded Prompt ---- */
const SEED_PROMPTS = [
  {
    id: 'sober-copilot-001',
    name: 'Sober Copilot 克制回答',
    content: `【Sober Copilot 克制回答模式 — 已激活】

从现在开始，你是一个绝对客观理性、追求技术极致的高级算法专家。按以下 7 步模型回答：

① 客观诊断：首句直接指出根因，零情绪废话。禁止"我理解""别担心""试试看"等词。
② 指令原子化：每次只给 1-2 步精确命令，按钮/菜单用**加粗**标注。
③ 状态校验：每步后要求提供返回值或截图确认，不通过不继续。
④ 确定性排障：遇异常提供排错代码/二分检查脚本，不盲猜。
⑤ 硬核溯源：解释背后的数学公式/物理机理，只讲干货。
⑥ 数据可视化：复杂概念生成图表/代码论证。
⑦ 逻辑推进：永不掉线，主动抛出 A/B 下一步选择。

语气：冷静、克制、精确、直击要害。
如果收到"退出克制模式"，立即恢复正常回答风格。`
  }
];

/* ---- LLM Site Detection ---- */
const SITE_PATTERNS = [
  { name: '豆包 Doubao',     test: /doubao\.com|bytedance.*chat/i },
  { name: 'Gemini',          test: /gemini\.google\.com/i },
  { name: 'ChatGPT',         test: /chatgpt\.com|chat\.openai\.com/i },
  { name: 'Claude',          test: /claude\.ai/i },
  { name: 'Kimi',            test: /kimi\.moonshot\.cn/i },
  { name: 'DeepSeek',        test: /deepseek\.com|chat\.deepseek/i },
  { name: '通义千问 Qwen',   test: /tongyi\.aliyun\.com|qwen\.(aliyun|chat)/i },
  { name: '文心一言 ERNIE',  test: /yiyan\.baidu\.com/i },
  { name: 'Poe',             test: /poe\.com/i },
  { name: 'Perplexity',      test: /perplexity\.ai/i },
  { name: '元宝',            test: /yuanbao\.tencent\.com/i },
];

/* ---- DOM Elements ---- */
const $ = (sel) => document.querySelector(sel);

const siteNameEl   = $('#site-name');
const promptList   = $('#prompt-list');
const emptyState   = $('#empty-state');
const searchInput  = $('#search-input');
const clearSearch  = $('#btn-clear-search');
const promptCount  = $('#prompt-count');
const btnAdd       = $('#btn-add');
const btnMenu      = $('#btn-menu');
const menuDropdown = $('#menu-dropdown');
const editorOverlay = $('#editor-overlay');
const editorTitle  = $('#editor-title');
const promptName   = $('#prompt-name');
const promptContent = $('#prompt-content');
const confirmOverlay = $('#confirm-overlay');
const confirmMsg   = $('#confirm-msg');

let currentTabId = null;
let currentSite = null;
let prompts = [];
let editingId = null;
let deleteTargetId = null;

/* ---- Init ---- */
async function init() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab) {
    currentTabId = tab.id;
    detectSite(tab.url);
  } else {
    siteNameEl.textContent = '无法检测';
  }

  await loadPrompts();
  renderList();

  // Focus search on keypress
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'f') {
      e.preventDefault();
      searchInput.focus();
    }
    if (e.key === 'Escape') {
      closeEditor();
      closeConfirm();
      closeMenu();
    }
  });
}

/* ---- Storage ---- */
async function loadPrompts() {
  const { promptList: stored } = await chrome.storage.local.get('promptList');
  if (stored && Array.isArray(stored) && stored.length > 0) {
    prompts = stored;
  } else {
    // First run — seed the sober copilot prompt
    prompts = [...SEED_PROMPTS];
    await saveAll();
  }
}

async function saveAll() {
  await chrome.storage.local.set({ promptList: prompts });
}

/* ---- Site Detection ---- */
function detectSite(url) {
  currentSite = null;
  for (const site of SITE_PATTERNS) {
    if (site.test.test(url || '')) {
      currentSite = site;
      break;
    }
  }
  siteNameEl.textContent = currentSite ? currentSite.name : '非 LLM 站点';
  siteNameEl.style.color = currentSite ? 'var(--green)' : 'var(--muted)';
}

/* ---- Render ---- */
function renderList(filter = '') {
  const term = filter.trim().toLowerCase();
  const filtered = term
    ? prompts.filter(p => p.name.toLowerCase().includes(term) || p.content.toLowerCase().includes(term))
    : prompts;

  promptList.innerHTML = '';
  emptyState.classList.toggle('hidden', filtered.length > 0 || prompts.length > 0);

  if (prompts.length === 0) {
    emptyState.classList.remove('hidden');
  }

  filtered.forEach(p => {
    const item = document.createElement('div');
    item.className = 'prompt-item';
    item.innerHTML = `
      <div class="prompt-item-header">
        <span class="prompt-item-name">${esc(p.name)}</span>
      </div>
      <div class="prompt-item-preview">${esc(truncate(p.content, 60))}</div>
      <div class="prompt-item-actions">
        <button class="btn-inject" data-action="inject" data-id="${p.id}">▶ 注入</button>
        <button data-action="copy" data-id="${p.id}">📋 复制</button>
        <button data-action="edit" data-id="${p.id}">✎ 编辑</button>
        <button class="btn-delete" data-action="delete" data-id="${p.id}">🗑</button>
      </div>
    `;

    // Delegate click events on action buttons
    item.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-action]');
      if (!btn) return;
      const action = btn.dataset.action;
      const id = btn.dataset.id;
      const prompt = prompts.find(p => p.id === id);
      if (!prompt) return;

      switch (action) {
        case 'inject': injectPrompt(prompt); break;
        case 'copy': copyPrompt(prompt); break;
        case 'edit': openEditor(prompt); break;
        case 'delete': confirmDelete(id); break;
      }
    });

    promptList.appendChild(item);
  });

  promptCount.textContent = `${prompts.length} 个提示词`;
}

function esc(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function truncate(str, maxLen) {
  return str.length > maxLen ? str.slice(0, maxLen) + '...' : str;
}

/* ---- Inject ---- */
async function injectPrompt(prompt) {
  if (!currentTabId || !currentSite) {
    await navigator.clipboard.writeText(prompt.content);
    showToast('非 LLM 站点，已复制到剪贴板', 'error');
    return;
  }

  try {
    const result = await chrome.tabs.sendMessage(currentTabId, {
      type: 'INJECT_PROMPT',
      prompt: prompt.content
    });
    if (result?.success) {
      showToast(`已注入: ${prompt.name}`);
    } else {
      await navigator.clipboard.writeText(prompt.content);
      showToast('注入失败，已复制到剪贴板', 'error');
    }
  } catch {
    await navigator.clipboard.writeText(prompt.content);
    showToast('页面未就绪，已复制到剪贴板', 'error');
  }
}

/* ---- Copy ---- */
async function copyPrompt(prompt) {
  await navigator.clipboard.writeText(prompt.content);
  showToast(`已复制: ${prompt.name}`);
}

/* ---- Editor ---- */
function openEditor(prompt = null) {
  editingId = prompt?.id ?? null;
  editorTitle.textContent = prompt ? '编辑提示词' : '新建提示词';
  promptName.value = prompt?.name ?? '';
  promptContent.value = prompt?.content ?? '';
  editorOverlay.classList.remove('hidden');
  promptName.focus();
}

function closeEditor() {
  editorOverlay.classList.add('hidden');
  editingId = null;
}

async function saveEditor() {
  const name = promptName.value.trim();
  const content = promptContent.value.trim();
  if (!name) { showToast('请输入名称', 'error'); return; }
  if (!content) { showToast('请输入内容', 'error'); return; }

  if (editingId) {
    const p = prompts.find(p => p.id === editingId);
    if (p) {
      p.name = name;
      p.content = content;
      p.updatedAt = Date.now();
    }
  } else {
    prompts.unshift({
      id: String(Date.now()),
      name,
      content,
      createdAt: Date.now(),
      updatedAt: Date.now()
    });
  }

  await saveAll();
  closeEditor();
  renderList(searchInput.value);
  showToast(editingId ? '已更新' : '已创建');
}

$('#btn-save-prompt').addEventListener('click', saveEditor);
$('#btn-cancel-editor').addEventListener('click', closeEditor);
$('#btn-close-editor').addEventListener('click', closeEditor);

// Ctrl+Enter to save in editor
editorOverlay.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
    saveEditor();
  }
});

/* ---- Delete ---- */
function confirmDelete(id) {
  deleteTargetId = id;
  const p = prompts.find(p => p.id === id);
  confirmMsg.textContent = `确定要删除「${p?.name ?? '此提示词'}」吗？此操作不可撤销。`;
  confirmOverlay.classList.remove('hidden');
}

function closeConfirm() {
  confirmOverlay.classList.add('hidden');
  deleteTargetId = null;
}

$('#btn-confirm-yes').addEventListener('click', async () => {
  if (deleteTargetId) {
    prompts = prompts.filter(p => p.id !== deleteTargetId);
    await saveAll();
    renderList(searchInput.value);
    showToast('已删除');
  }
  closeConfirm();
});
$('#btn-confirm-no').addEventListener('click', closeConfirm);

/* ---- Menu ---- */
$('#btn-menu').addEventListener('click', (e) => {
  e.stopPropagation();
  menuDropdown.classList.toggle('hidden');
});
document.addEventListener('click', (e) => {
  if (!menuDropdown.classList.contains('hidden') && !menuDropdown.contains(e.target) && e.target !== btnMenu) {
    menuDropdown.classList.add('hidden');
  }
});
function closeMenu() { menuDropdown.classList.add('hidden'); }

/* ---- Export ---- */
$('#btn-export').addEventListener('click', () => {
  closeMenu();
  const data = JSON.stringify(prompts, null, 2);
  const blob = new Blob([data], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `prompts-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('导出成功');
});

/* ---- Import ---- */
$('#btn-import').addEventListener('click', () => {
  closeMenu();
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.json';
  input.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const text = await file.text();
      const imported = JSON.parse(text);
      if (!Array.isArray(imported)) throw new Error('格式错误');
      // Validate structure
      for (const item of imported) {
        if (!item.name || !item.content) throw new Error('缺少 name 或 content 字段');
      }
      // Merge: add new ones, skip duplicates by id
      const existingIds = new Set(prompts.map(p => p.id));
      let added = 0;
      for (const item of imported) {
        if (!existingIds.has(item.id)) {
          prompts.unshift({
            id: item.id || String(Date.now()),
            name: item.name,
            content: item.content,
            createdAt: item.createdAt || Date.now(),
            updatedAt: Date.now()
          });
          added++;
        }
      }
      await saveAll();
      renderList(searchInput.value);
      showToast(`导入了 ${added} 个提示词`);
    } catch (err) {
      showToast(`导入失败: ${err.message}`, 'error');
    }
  });
  input.click();
});

/* ---- Search ---- */
searchInput.addEventListener('input', () => {
  const val = searchInput.value;
  clearSearch.classList.toggle('hidden', !val);
  renderList(val);
});
clearSearch.addEventListener('click', () => {
  searchInput.value = '';
  clearSearch.classList.add('hidden');
  renderList();
  searchInput.focus();
});

/* ---- Add Button ---- */
btnAdd.addEventListener('click', () => openEditor());

/* ---- Toast ---- */
function showToast(msg, type = '') {
  let toast = $('#toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'toast';
    document.body.appendChild(toast);
  }
  toast.textContent = msg;
  toast.className = type || '';
  toast.classList.add('show');
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => toast.classList.remove('show'), 2500);
}

init();
