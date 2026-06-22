# 养火 当前执行计划（v2）

> 最后更新：2026-06-21
> Phase 0-1 已完成，当前执行 Phase 2-6

---

## 设计约束（所有Step必须遵守）

> 完整设计系统见 `docs/DESIGN.md`

- **色彩**: warm-gray 中性色（`warm-50` #faf7f5 页面背景，`warm-900` #1c1917 正文），orange-500 #f97316 唯一强调色
- **禁止**: 冷灰色 `gray-*`、纯黑 `#000000`、纯白 `#ffffff`、Inter字体、卡片阴影、AI紫蓝霓虹渐变、emoji在按钮/标签/徽章中
- **排版**: Noto Sans SC（CJK优先），JetBrains Mono（代码），层级用字重不用字号
- **组件**: 卡片用 `border border-warm-200` 不用阴影，徽章用药丸形 `rounded-full`，焦点 `ring-2 ring-accent/30`
- **布局**: 禁止 `h-screen` 用于内容区（用 `min-h-[100dvh]`），CSS Grid 不用 `calc()`

## OSS组件使用

| Phase | 组件 | npm包 | 用途 | 状态 |
|-------|------|-------|------|------|
| 0-1 | Markdown渲染 | `react-markdown` + `remark-gfm` | AI回答渲染 | ✅ 已安装 |
| 0-1 | 代码高亮 | `react-shiki` | 代码块语法高亮 | ✅ 已安装 |
| 5 | 富文本编辑 | `@tiptap/react` + starter-kit | 笔记编辑器 | ⬜ Phase 5安装 |
| — | 流式聊天 | 手动 fetch+ReadableStream | 流式对话 | ✅ 自实现 |

---

## 架构总览

```
┌──────────────────────────────────────────────────────┐
│              养火 App（本地运行，无后端）                │
│                                                      │
│  ┌────────────┐  ┌─────────────┐  ┌──────────────┐  │
│  │ React UI   │  │ SQLite DB   │  │ 文件系统      │  │
│  │ (Capacitor)│  │ + FTS5      │  │ (Capacitor)   │  │
│  └────────────┘  └─────────────┘  └──────────────┘  │
│                                                      │
│  ┌──────────────────────────────────────────────────┐ │
│  │           App内服务层                             │ │
│  │  LLM调用 / 搜索编排(14源) / 归档抽取             │ │
│  └──────────────────────────────────────────────────┘ │
│                                                      │
│  ┌─────────────────┐  ┌────────────────────────────┐ │
│  │ 免费API（直连）  │  │ 需Key API（用户填Key）     │ │
│  │ Wikipedia        │  │ DeepSeek API              │ │
│  │ 百度百科         │  │ OpenAI API                │ │
│  │ Semantic Scholar │  │ Claude API                │ │
│  │ alphaXiv         │  │ Tavily API                │ │
│  │ arXiv API        │  │ Brave Search API          │ │
│  │ OpenAlex         │  │ Wolfram Alpha API         │ │
│  │ CORE             │  │ GitHub API(可选)          │ │
│  │ Stack Exchange   │  │                           │ │
│  │ Hacker News      │  │                           │ │
│  │ Reddit           │  │                           │ │
│  └─────────────────┘  └────────────────────────────┘ │
└──────────────────────────────────────────────────────┘
```

---

## 技术栈

| 层 | 技术 | 说明 |
|----|------|------|
| 框架 | React 19 + TypeScript + Vite 8 | |
| UI | Tailwind CSS v4 | 无shadcn/ui，直接用Tailwind |
| 状态 | Zustand 5 | |
| 数据库 | @capacitor-community/sqlite + Drizzle ORM | 本地SQLite |
| 文件系统 | @capacitor/filesystem | |
| 全文搜索 | SQLite FTS5 | 关键词模糊搜索 |
| 打包 | Capacitor | Web + Android |
| LLM | DeepSeek/OpenAI/Claude（用户填Key） | App直连，fetch+ReadableStream |
| 搜索 | Tavily/Brave/Wikipedia/百度百科/Semantic Scholar/alphaXiv/arXiv/OpenAlex/CORE/Stack Exchange/Hacker News/Reddit/GitHub/Wolfram Alpha（14源） | App直连 |
| Markdown | react-markdown + remark-gfm | AI回答渲染 |
| 代码高亮 | react-shiki | 代码块语法高亮 |

---

## Phase 0-1：骨架 + 对话 ✅ 已完成

### 已创建文件

```
src/
├── types/index.ts                       # 核心类型定义
├── db/schema.ts                         # Drizzle ORM Schema（6表+FTS5）
├── db/client.ts                         # DB初始化（CapacitorSQLite）
├── stores/sparkStore.ts                 # 火花CRUD + 筛选
├── stores/settingsStore.ts              # 设置持久化
├── stores/discussionStore.ts            # 对话管理 + 流式聊天
├── components/spark/SparkStatusBadge.tsx # 状态/类型标签
├── components/spark/SparkCard.tsx       # 火花卡片 + QuickInput
├── components/spark/SparkList.tsx       # 火花列表（筛选+快速输入）
├── components/layout/AppLayout.tsx      # 主布局（侧边栏+主区域+设置）
├── components/settings/SettingsPage.tsx  # API Key配置+深度选择
├── components/discussion/DiscussionView.tsx # AI对话（流式+深度+Markdown）
├── components/shared/MarkdownRenderer.tsx  # Markdown渲染（react-markdown+Shiki）
├── services/llm.ts                      # LLM调用（fetch+ReadableStream）
├── services/highlighter.ts             # Shiki代码高亮实例
├── services/fileSystem.ts              # Capacitor文件系统抽象
├── services/httpClient.ts              # Capacitor HTTP（CORS绕过）
├── hooks/usePlatform.ts                # 平台+尺寸检测
├── App.tsx                              # DB初始化 + AppLayout
├── main.tsx                             # React入口
└── index.css                            # Tailwind v4 + warm-gray CSS变量
```

### 验证

```bash
npx tsc --noEmit   # ✅ 通过
npx vite build     # ✅ 通过（~591KB JS, ~22KB CSS）
```

---

## Phase 2：关联 + 搜索 + 本地RAG（3.5天）

### Step 2.1：火花关联（1天）

**产出**：可关联两个火花，查看关联列表

- [ ] 创建 RelateModal 组件（选择火花 + 关联类型）
- [ ] 关联类型选择器：
  - 知识型：衍生自、相关于、对比于
  - 创意型：叙事因果、角色关系、设定依赖
- [ ] spark_relations 表 CRUD（store + DB同步）
- [ ] 关联列表展示（火花详情页）
- [ ] 验证：创建两个火花 → 关联 → 列表显示关联

### Step 2.2：FTS5全文搜索（1天）

**产出**：可搜索火花标题和内容

- [ ] 创建 SearchBar 组件（全局搜索框）
- [ ] FTS5查询封装（前缀匹配、分词、结果排序）
- [ ] 搜索结果高亮匹配关键词
- [ ] 火花列表筛选增强（按状态/类型/标签组合筛选）
- [ ] 验证：搜索"量子" → 返回匹配火花 → 关键词高亮

### Step 2.3：本地知识库注入AI上下文（1天）

**产出**：对话时，AI自动引用用户已有的相关火花和参考资料

- [ ] 创建 `services/localContext.ts`
  - FTS5搜索火花（标题、标签） + 内容卡片
  - 返回Top-K最相关的本地内容（火花 + 参考资料卡片）
  - 作为附加上下文注入LLM system prompt
- [ ] 对话时自动触发：发送消息前，搜索本地知识库
- [ ] 本地引用展示：在对话消息中标注"参考了你的火花：xxx"
- [ ] 开关：对话区可切换是否引用本地知识库
- [ ] 验证：创建"量子纠缠"火花并添加参考资料 → 对话"量子有什么应用" → AI回答引用本地火花

### Step 2.4：火花关联注入AI（0.5天）

**产出**：对话时，当前火花的所有关联火花自动作为AI上下文

- [ ] 在 `localContext.ts` 中增加关联火花检索
  - 当前火花 → 查 spark_relations → 获取所有关联火花 → 连内容卡片一起注入上下文
  - 关联深度可控：直接关联（1跳）/ 间接关联（2跳）
- [ ] 对话中展示："已引用 X 个关联火花作为上下文"
- [ ] 验证：火花A关联B、C → 在A中对话 → AI回答涉及B和C的关联内容

---

## Phase 3：搜索编排（3天）

### 搜索源总览（14源）

| 类别 | 源 | Key | 说明 |
|------|----|-----|------|
| 网页 | Tavily | ✅ | AI优化搜索 |
| 网页 | Brave Search | ✅ | 独立搜索引擎 |
| 百科 | Wikipedia | ❌ | 中英文百科 |
| 百科 | 百度百科 | ❌ | 中文百科 |
| 论文 | Semantic Scholar | ❌ | 2.25亿篇，全学科 |
| 论文 | alphaXiv | 可选 | arXiv全文+AI概述 |
| 论文 | arXiv API | ❌ | alphaXiv fallback |
| 论文 | OpenAlex | ❌ | 2.5亿+学术作品 |
| 论文 | CORE | ❌ | 全球OA论文聚合 |
| 社区 | Stack Exchange | ❌ | 技术问答 |
| 社区 | Hacker News | ❌ | 技术讨论 |
| 社区 | Reddit | ❌ | 社区讨论 |
| 代码 | GitHub | 可选 | 代码搜索 |
| 计算 | Wolfram Alpha | ✅ | 计算知识 |

### Step 3.1：免费搜索源（1.5天）

**产出**：Wikipedia + 百度百科 + Semantic Scholar + alphaXiv + arXiv + OpenAlex + CORE + Stack Exchange + HN + Reddit + GitHub + Wolfram Alpha 搜索

- [ ] 创建 `services/search/wikipedia.ts`（中文+英文，免费）
- [ ] 创建 `services/search/baiduBaike.ts`（中文百科，免费）
- [ ] 创建 `services/search/semanticScholar.ts`（论文搜索，免费）
- [ ] 创建 `services/search/alphaXiv.ts`（arXiv全文+AI概述，可选Key）
- [ ] 创建 `services/search/arxiv.ts`（论文元数据，免费，alphaXiv fallback）
- [ ] 创建 `services/search/openAlex.ts`（学术目录，免费）
- [ ] 创建 `services/search/core.ts`（开放获取论文，免费）
- [ ] 创建 `services/search/stackExchange.ts`（技术问答，免费）
- [ ] 创建 `services/search/hackerNews.ts`（技术讨论，免费）
- [ ] 创建 `services/search/reddit.ts`（社区讨论，免费）
- [ ] 创建 `services/search/github.ts`（代码搜索，可选Key）
- [ ] 创建 `services/search/wolframAlpha.ts`（计算知识，需Key）
- [ ] 统一 SearchResult 格式（含 sourceType 区分来源）
- [ ] 错误处理：API不可用时返回空数组，不阻塞对话
- [ ] 验证：搜索"quantum entanglement" → 返回Wikipedia条目 + 论文 + 社区讨论

### Step 3.2：搜索编排器（1.5天）

**产出**：根据深度级别自动选择搜索源，并行搜索

- [ ] 创建 `services/search/orchestrator.ts`
  - 小白：Tavily/Brave + Wikipedia + 百度百科 + Stack Exchange
  - 教科书：小白源 + Semantic Scholar + alphaXiv + GitHub + Wolfram
  - 研究：教科书源 + OpenAlex + CORE + Reddit + Hacker News
- [ ] 并行搜索：所有源同时请求，超时3秒自动跳过
- [ ] 搜索结果注入LLM系统Prompt
- [ ] 搜索结果展示在对话消息中（来源链接+来源类型标签）
- [ ] 搜索结果存入 content_cards 表
- [ ] 验证：选"研究"深度 → 问问题 → 回答含Wikipedia链接+论文引用+社区讨论

---

## Phase 4：归档（2天）

> ⚠️ 简化：增量归档（最近N轮），手动触发，不自动升级火花状态

### Step 4.1：归档服务（1天）

**产出**：LLM抽取核心知识点

- [ ] 创建 `services/archive.ts`
- [ ] 归档Prompt：抽取核心概念 → JSON `{title, summary, keyPoints, sources}`
- [ ] 增量归档：用户选择归档最近N轮对话
- [ ] JSON解析容错：try/catch + 降级为纯文本摘要
- [ ] 归档结果存入 content_cards（sourceType: discussion_archive）
- [ ] 验证：对话3轮 → 归档 → content_cards 新增记录

### Step 4.2：归档UI（1天）

**产出**：归档按钮 + 结果预览

- [ ] 创建 ArchiveButton 组件（对话区底部）
- [ ] 归档进度指示（loading状态）
- [ ] 归档结果预览（标题+摘要+关键点）
- [ ] 参考资料列表（火花详情页下方，按来源类型分组）
- [ ] 验证：点归档 → 看到进度 → 结果预览 → 参考资料列表更新

---

## Phase 5：笔记编辑器（2天）

> ⚠️ 拆分：先布局壳（5.1），再编辑器集成（5.2）。编辑器失败降级为textarea。

### Step 5.1：火花详情页布局（1天）

**产出**：火花详情页布局壳

- [ ] 创建 SparkDetail 组件
- [ ] 布局：顶部标题+状态+类型 → 中部笔记区 → 下部参考资料区
- [ ] 右侧对话面板（复用 DiscussionView）
- [ ] 响应式：PC并排，手机折叠（底部Tab切换）
- [ ] 笔记区先用 textarea 占位
- [ ] 验证：点击火花 → 进入详情页 → 布局正确

### Step 5.2：Tiptap集成（1天）

**产出**：富文本笔记编辑器

- [ ] 安装 `@tiptap/react` + `@tiptap/starter-kit`
- [ ] 创建 NoteEditor 组件（Markdown快捷键、自动保存）
- [ ] 笔记存入 content_cards（sourceType: manual）
- [ ] 创建 NoteList 组件
- [ ] 降级方案：Tiptap加载失败 → 纯textarea + MarkdownRenderer显示
- [ ] 验证：写笔记 → 自动保存 → 刷新后还在 → Markdown渲染正确

---

## Phase 6a：必要打磨（1天）

**产出**：不崩溃、有反馈、数据安全

- [ ] **错误处理**：
  - LLM限流(429) → "请求太频繁，稍后再试"
  - 超时 → "回答超时，请重试"
  - 网络断开 → "网络连接已断开"
  - API Key无效 → "API Key无效，请在设置中更新"
- [ ] **空状态**：无火花、无对话、无参考资料 → 引导文案+操作入口
- [ ] **加载状态**：骨架屏（火花列表）、流式加载指示器（对话）
- [ ] **API Key加密**：Web Crypto API `SubtleCrypto.encrypt` 加密存储
- [ ] **软删除**：sparkStore 加 `deletedAt` 字段，30天后清理
- [ ] **对话管理**：支持新建对话、切换对话、查看历史
- [ ] 验证：断网 → 提示 → 恢复 → 继续使用

---

## Phase 6b：体验打磨（1天）

**产出**：好看、流畅、可发布

- [ ] 过渡动画：页面切换、列表增删（仅用 transform+opacity）
- [ ] 深色模式完善（prefers-color-scheme）
- [ ] 分享功能：导出火花+关联为JSON
- [ ] 火花删除/编辑确认对话框
- [ ] 对话历史查看
- [ ] 安卓端基础测试（APK安装、软键盘、返回键）
- [ ] 验证：完整流程跑通 → 安卓端安装测试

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
