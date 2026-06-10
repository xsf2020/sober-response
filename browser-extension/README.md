# Prompt Manager — 提示词管理器

## 概述

通用浏览器提示词管理插件。储存、管理、一键注入自定义 Prompt 到任意 LLM 网页端。

**预置提示词**: Sober Copilot 克制回答（可自由编辑/删除）

## 功能

- **📝 提示词管理** — 新建、编辑、删除、搜索提示词
- **▶ 一键注入** — 自动识别 LLM 网站输入框，一键填入提示词
- **📋 复制到剪贴板** — 非 LLM 站点也能快速复制
- **📥 导入/导出** — JSON 格式批量导入导出
- **🌐 多站点支持** — 豆包、Gemini、ChatGPT、Claude、Kimi、DeepSeek、通义千问、文心一言、Poe、Perplexity、元宝等

## 安装

```bash
# 1. 下载 vendor 依赖
bash scripts/setup-vendor.sh

# 2. 加载到浏览器
#    Chrome/Edge: chrome://extensions
#    → 开启「开发者模式」
#    → 「加载已解压的扩展程序」
#    → 选择 browser-extension/ 目录
```

## 快捷键

| 快捷键 | 功能 |
|--------|------|
| `Ctrl+Shift+K` | 唤起 Prompt Manager |
| `Ctrl+F` | 聚焦搜索框（面板内） |
| `Ctrl+Enter` | 保存（编辑器中） |
| `Esc` | 关闭编辑器/对话框 |

## 文件结构

```
browser-extension/
  ├── manifest.json              # Chrome Extension Manifest V3
  ├── README.md
  ├── icons/
  ├── popup/                     # 弹出面板
  │   ├── popup.html
  │   ├── popup.css
  │   └── popup.js
  ├── content-script/            # 页面注入脚本
  │   └── content.js
  ├── background/                # Service Worker
  │   └── background.js
  ├── lib/                       # 核心库
  │   ├── state-machine.js       # 确定性状态机
  │   ├── capture.js             # 精准数据抓取
  │   ├── renderer.js            # 数学/图表渲染
  │   ├── katex.min.js
  │   ├── katex.min.css
  │   └── echarts.min.js
  └── scripts/
      └── setup-vendor.sh
```

## 技术栈

- **Manifest V3** — Chrome Extension 最新标准
- **Vanilla JS** — 零框架依赖
