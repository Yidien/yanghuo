# 养火 MVP 总览（v2）

> 最后更新：2026-06-21

**Goal:** 构建养火MVP——AI知识伴侣，捕捉弱想法 → 养成系统知识。本地优先，零安装。

**Architecture:** 无后端服务器。React + Capacitor 构成整个App（Web + Android）。SQLite + Drizzle ORM 本地存储。App直连LLM和搜索API。用户填Key。

**Tech Stack:** React 19, TypeScript, Vite 8, Tailwind CSS v4, Zustand 5, Capacitor, @capacitor-community/sqlite, Drizzle ORM, DeepSeek API (user-provided key), Tavily API, Brave Search API.

**OSS UI:** react-markdown + remark-gfm (Markdown渲染, ~25KB gz), react-shiki (代码高亮, ~12KB核心), @tiptap/react (富文本编辑, Phase 5, ~40KB), react-force-graph-2d (知识图谱, Phase 7, ~46KB)

---

## 设计约束

> 完整设计系统见 `docs/DESIGN.md`

- **色彩**: warm-gray 中性色（`warm-50` #faf7f5 页面背景，`warm-900` #1c1917 正文），orange-500 #f97316 唯一强调色
- **禁止**: 冷灰色 `gray-*`、纯黑 `#000000`、纯白 `#ffffff`、Inter字体、卡片阴影、AI紫蓝霓虹渐变、emoji在按钮/标签/徽章中
- **排版**: Noto Sans SC（CJK优先），JetBrains Mono（代码），层级用字重不用字号
- **组件**: 卡片用 `border border-warm-200` 不用阴影，徽章用药丸形 `rounded-full`，焦点 `ring-2 ring-accent/30`
- **布局**: 禁止 `h-screen` 用于内容区（用 `min-h-[100dvh]`），CSS Grid 不用 `calc()`

## OSS组件策略

| 优先级 | 组件 | npm包 | 大小(gz) | 状态 | 自实现风险 |
|--------|------|-------|----------|------|-----------|
| P0 | Markdown渲染 | `react-markdown` + `remark-gfm` | ~25KB | ✅ 已安装 | 中（降级marked） |
| P0 | 代码高亮 | `react-shiki` | ~12KB核心 | ✅ 已安装 | 高（降级highlight.js） |
| P1 | 富文本编辑 | `@tiptap/react` + starter-kit | ~40KB | Phase 5安装 | 高（降级Slate.js） |
| P2 | 知识图谱 | `react-force-graph-2d` | ~46KB | Phase 7安装 | 低（d3-force标准） |
| — | 流式聊天 | 手动 fetch+ReadableStream | 0 | ✅ 自实现 | 无需npm |

**复用策略**：npm包直接装，参考项目（ChatGPT-Next-Web、LibreChat、remio、SiYuan）只学模式不抄代码——架构全不同。

---

## 文件结构

```
yanghuo/
├── src/
│   ├── components/
│   │   ├── layout/
│   │   │   └── AppLayout.tsx          # 主布局：侧边栏+主区域
│   │   ├── spark/
│   │   │   ├── SparkList.tsx          # 火花列表（筛选+快速输入）
│   │   │   ├── SparkCard.tsx          # 火花卡片 + QuickInput
│   │   │   └── SparkStatusBadge.tsx   # 状态/类型标签
│   │   ├── discussion/
│   │   │   └── DiscussionView.tsx     # AI对话（流式+深度选择+Markdown渲染）
│   │   ├── settings/
│   │   │   └── SettingsPage.tsx       # API Key配置+深度选择
│   │   └── shared/
│   │       └── MarkdownRenderer.tsx   # Markdown渲染（react-markdown+Shiki）
│   ├── services/
│   │   ├── llm.ts                     # LLM调用（fetch+ReadableStream流式）
│   │   ├── highlighter.ts            # Shiki代码高亮实例
│   │   ├── fileSystem.ts             # Capacitor文件系统抽象
│   │   └── httpClient.ts             # Capacitor HTTP（CORS绕过）
│   ├── stores/
│   │   ├── sparkStore.ts             # 火花CRUD + 筛选
│   │   ├── settingsStore.ts          # 设置持久化
│   │   └── discussionStore.ts        # 对话管理 + 流式聊天
│   ├── hooks/
│   │   └── usePlatform.ts            # 平台+尺寸检测
│   ├── db/
│   │   ├── schema.ts                 # Drizzle ORM Schema（6表+FTS5）
│   │   └── client.ts                 # DB初始化（CapacitorSQLite）
│   ├── types/
│   │   └── index.ts                  # TypeScript类型定义
│   ├── App.tsx
│   ├── main.tsx
│   └── index.css                     # Tailwind v4 + warm-gray CSS变量
├── docs/
│   └── DESIGN.md                     # 设计系统（taste-skill方法论）
├── drizzle.config.ts
├── capacitor.config.ts
└── package.json
```

---

## 当前进度

### ✅ Phase 0-1：骨架 + 对话（已完成）

- Vite + React 19 + TypeScript + Tailwind v4 + Zustand 5 脚手架
- Capacitor配置（Web + Android）
- SQLite初始化 + Drizzle ORM（6表 + FTS5）
- TypeScript类型定义
- Spark CRUD（Zustand store + DB同步）
- 设置页（多Provider API Key + 深度选择器）
- 对话视图（流式聊天 + 深度选择 + Markdown渲染 + 代码高亮）
- Discussion store + 消息持久化
- LLM服务（fetch+ReadableStream，DeepSeek默认）
- Web搜索服务（Tavily/Brave）
- 文件系统抽象 + HTTP客户端 + 平台检测
- App布局（侧边栏 + 主区域）
- Spark组件（Card、List、Badge、QuickInput）
- 设计系统落地（warm-gray、Noto Sans SC、无emoji）
- react-markdown + react-shiki 安装 + MarkdownRenderer

**验证**：✅ tsc --noEmit 通过，vite build 通过（~591KB JS, ~22KB CSS）

### ⬜ Phase 2：关联 + 搜索（待开始）

- 火花关联（spark_relations CRUD + 关联弹窗）
- FTS5全文搜索（搜索框 + 结果高亮）
- 火花列表筛选增强

### ⬜ Phase 3：搜索编排（待开始）

- Wikipedia搜索（免费）
- Semantic Scholar搜索（免费）
- 搜索编排器（深度级别决定搜索源）
- 搜索结果注入LLM上下文

### ⬜ Phase 4：归档（待开始）

- 增量归档（LLM抽取核心知识点）
- 归档结果 → content_cards
- 归档UI（按钮 + 进度 + 预览）

### ⬜ Phase 5：笔记编辑器（待开始）

- 火花详情页布局
- @tiptap/react 集成（降级方案：textarea）
- 笔记自动保存

### ⬜ Phase 6a：必要打磨（待开始）

- 错误处理（限流/超时/断网/Key无效）
- 空状态 + 加载状态
- API Key加密（Web Crypto API）
- 软删除
- 多轮对话管理

### ⬜ Phase 6b：体验打磨（待开始）

- 过渡动画
- 深色模式完善
- 分享/导出
- 安卓端测试

---

## 延后内容

| 功能 | 原因 |
|------|------|
| 语义搜索（embedding） | FTS5够用 |
| 云端API代理 | MVP用户填Key |
| 知识图谱可视化 | Phase 2关联做完后 |
| 创意模式深度 | 先做知识轨道 |
| 语音输入 | 非核心 |
| 协作功能 | 非核心 |
