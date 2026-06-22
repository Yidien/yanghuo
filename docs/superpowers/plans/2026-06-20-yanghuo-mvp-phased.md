# 养火 MVP 分阶段计划（v2）

> 最后更新：2026-06-21
> 每个Phase 2-3天，独立可验证，逐步叠加
> 原则：先跑通核心循环，再补细节

---

## 架构

- **无后端服务器**：App即产品，Capacitor打包Web+Android
- **本地优先**：SQLite + Drizzle ORM，所有数据在本地
- **App直连API**：用户填Key，fetch+ReadableStream流式
- **技术栈**：React 19 + TypeScript + Vite 8 + Tailwind v4 + Zustand 5

---

## 设计约束（所有Phase必须遵守）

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
| P1 | 富文本编辑 | `@tiptap/react` + starter-kit | ~40KB | Phase 4安装 | 高（降级Slate.js） |
| P2 | 知识图谱 | `react-force-graph-2d` | ~46KB | Phase 7安装 | 低（d3-force标准） |
| — | 流式聊天 | 手动 fetch+ReadableStream | 0 | ✅ 自实现 | 无需npm |

**复用策略**：npm包直接装，参考项目（ChatGPT-Next-Web、LibreChat、remio、SiYuan）只学模式不抄代码——架构全不同。

---

## Phase 0-1：骨架 + 对话 ✅ 已完成

**产出**：可创建火花、与AI流式对话、配置API Key

- [x] Vite + React 19 + TypeScript + Tailwind v4 + Zustand 5 脚手架
- [x] Capacitor配置（Web + Android）
- [x] SQLite初始化 + Drizzle ORM（6表 + FTS5）
- [x] TypeScript类型定义
- [x] Spark CRUD（Zustand store + DB同步）
- [x] 设置页（多Provider API Key + 深度选择器）
- [x] 对话视图（流式聊天 + 深度选择）
- [x] Discussion store + 消息持久化
- [x] LLM服务（fetch+ReadableStream，DeepSeek默认）
- [x] Web搜索服务（Tavily/Brave）
- [x] 文件系统抽象 + HTTP客户端 + 平台检测
- [x] App布局（侧边栏 + 主区域）
- [x] Spark组件（Card、List、Badge、QuickInput）
- [x] 设计系统落地（warm-gray、Noto Sans SC、无emoji）
- [x] react-markdown + react-shiki 安装 + MarkdownRenderer

**验证**：✅ tsc + vite build 通过

---

## Phase 2：关联 + 搜索 + 本地RAG（3.5天）

**能做什么**：关联两个火花，全文搜索火花，对话时AI引用本地知识库

### Step 2.1：火花关联（1天）
- [ ] 关联弹窗：选择火花 + 选择关联类型
- [ ] 关联列表：火花详情页展示
- [ ] 关联类型：知识型（衍生自/相关于/对比于）+ 创意型（叙事因果/角色关系/设定依赖）
- [ ] spark_relations 表 CRUD

### Step 2.2：FTS5全文搜索（1天）
- [ ] 搜索框：全局搜索火花标题和内容
- [ ] FTS5查询封装（前缀匹配、分词）
- [ ] 搜索结果高亮
- [ ] 火花列表筛选增强（按状态/类型/标签）

### Step 2.3：本地知识库注入AI上下文（1天）
- [ ] `services/localContext.ts`：FTS5搜索本地火花+内容卡片 → Top-K → 注入LLM system prompt
- [ ] 对话时自动触发本地检索
- [ ] 对话消息中标注引用的本地火花
- [ ] 开关：可切换是否引用本地知识库

### Step 2.4：火花关联注入AI（0.5天）
- [ ] 当前火花的所有关联火花+内容卡片自动作为AI上下文
- [ ] 关联深度：1跳/2跳可选
- [ ] 对话中展示引用统计

**验证**：创建"量子纠缠"和"密码学" → 关联"相关于" → 搜索"量子" → 找到两个火花 → 在量子纠缠火花中对话"有哪些应用" → AI引用关联的密码学火花

---

## Phase 3：搜索编排（3天）

**能做什么**：AI对话时自动搜索14个源，回答带来源

### 搜索源总览

| 类别 | 源 | 类型 | 需要Key | 说明 |
|------|----|------|---------|------|
| 网页 | Tavily | 网页搜索 | ✅ | AI优化搜索，结果质量高 |
| 网页 | Brave Search | 网页搜索 | ✅ | 独立搜索引擎，隐私友好 |
| 百科 | Wikipedia | 百科 | ❌ | 中文+英文，概念解释 |
| 百科 | 百度百科 | 中文百科 | ❌ | 中文知识补充 |
| 论文 | Semantic Scholar | 学术论文 | ❌ | 2.25亿篇，全学科，引用图 |
| 论文 | alphaXiv | 论文深度 | 可选 | arXiv全文+AI概述+相似论文 |
| 论文 | arXiv API | 论文元数据 | ❌ | alphaXiv fallback |
| 论文 | OpenAlex | 学术目录 | ❌ | 2.5亿+作品，替代MS Academic |
| 论文 | CORE | 开放获取 | ❌ | 全球OA论文聚合，全文检索 |
| 社区 | Stack Exchange | 技术问答 | ❌ | Stack Overflow等，公开API |
| 社区 | Hacker News | 技术讨论 | ❌ | Algolia搜索API |
| 社区 | Reddit | 社区讨论 | ❌ | JSON API（.json后缀） |
| 代码 | GitHub | 代码仓库 | 可选 | 搜索代码/项目，无Key限60req/h |
| 计算 | Wolfram Alpha | 计算知识 | ✅ | 数学/科学计算、结构化数据 |

### Step 3.1：免费搜索源（1.5天）
- [ ] Wikipedia搜索（中文+英文，免费）
- [ ] 百度百科搜索（中文，免费）
- [ ] Semantic Scholar搜索（论文，免费）
- [ ] alphaXiv搜索（论文全文+AI概述，可选Key）
- [ ] arXiv API搜索（论文元数据，免费，alphaXiv fallback）
- [ ] OpenAlex搜索（学术目录，免费）
- [ ] CORE搜索（开放获取论文，免费）
- [ ] Stack Exchange搜索（技术问答，免费）
- [ ] Hacker News搜索（技术讨论，免费）
- [ ] Reddit搜索（社区讨论，免费）
- [ ] GitHub搜索（代码仓库，可选Key）
- [ ] Wolfram Alpha搜索（计算知识，需Key）
- [ ] 搜索结果统一格式 → SearchResult[]

### Step 3.2：搜索编排器（1.5天）
- [ ] 根据深度级别决定搜哪些源：
  - 小白：Tavily/Brave + Wikipedia + 百度百科 + Stack Exchange
  - 教科书：小白源 + Semantic Scholar + alphaXiv + GitHub + Wolfram
  - 研究：教科书源 + OpenAlex + CORE + Reddit + Hacker News
- [ ] 搜索结果注入LLM上下文
- [ ] 搜索结果展示在对话中（来源链接+来源类型标签）
- [ ] 搜索结果存入 content_cards 表
- [ ] 并行搜索：所有源同时请求，超时3秒自动跳过

**验证**：选"研究"深度 → 问"量子纠缠" → 回答含Wikipedia链接+论文引用+社区讨论

---

## Phase 4：归档（2天）

**能做什么**：对话结束后归档，AI抽取核心内容

> ⚠️ 简化策略：增量归档（归档最近N轮，非全量），手动触发，不自动升级火花状态

### Step 4.1：归档Prompt + 服务（1天）
- [ ] 归档Prompt：抽取核心知识点 → JSON
- [ ] 增量归档：用户选择归档最近N轮对话
- [ ] 归档结果存入 content_cards 表（sourceType: discussion_archive）
- [ ] JSON解析容错（try/catch + 降级为纯文本摘要）

### Step 4.2：归档UI（1天）
- [ ] 归档按钮：对话区底部
- [ ] 归档进度指示
- [ ] 归档结果预览
- [ ] 参考资料列表：火花详情页下方

**验证**：对话3轮 → 点归档 → 参考资料生成 → 火花详情页可查看

---

## Phase 5：笔记编辑器（2天）

**能做什么**：在火花里写笔记，编辑和保存

> ⚠️ 拆分策略：先做布局壳（5a），再做编辑器集成（5b）。编辑器失败降级为纯文本。

### Step 5.1：火花详情页布局（1天）
- [ ] SparkDetail页面：标题 + 状态 + 类型标签
- [ ] 布局：上方笔记区 + 下方参考资料区 + 右侧对话面板
- [ ] 响应式：PC并排，手机折叠
- [ ] 笔记区先用 textarea 占位

### Step 5.2：Tiptap集成（1天）
- [ ] 安装 `@tiptap/react` + `@tiptap/starter-kit`
- [ ] NoteEditor组件（Markdown快捷键、自动保存）
- [ ] 笔记存入SQLite content_cards表
- [ ] NoteList组件
- [ ] 降级方案：Tiptap失败 → 纯textarea + MarkdownRenderer显示

**验证**：进入火花 → 写笔记 → 自动保存 → 刷新后还在

---

## Phase 6a：必要打磨（1天）

**能做什么**：不崩溃、有反馈、数据安全

- [ ] **错误处理**：LLM限流(429)、超时、网络断开、API Key无效 → 友好提示
- [ ] **空状态**：无火花、无对话、无参考资料 → 引导文案
- [ ] **加载状态**：骨架屏、流式加载指示器
- [ ] **API Key加密**：Web Crypto API加密存储（替换明文）
- [ ] **软删除**：sparkStore加 `deletedAt` 字段，30天后真删
- [ ] **对话管理**：支持多轮对话、新建对话、切换对话

**验证**：断网 → 提示离线 → 恢复网络 → 继续使用

---

## Phase 6b：体验打磨（1天）

**能做什么**：好看、流畅、可发布

- [ ] 过渡动画：页面切换、列表增删（transform+opacity only）
- [ ] 深色模式完善
- [ ] 分享功能：导出火花+关联为JSON
- [ ] 火花删除/编辑确认
- [ ] 对话历史查看
- [ ] 安卓端基础测试

**验证**：完整流程跑通 → 安卓端安装测试

---

## 总计：约14.5天

| Phase | 天数 | 核心价值 | 状态 |
|-------|------|----------|------|
| 0-1 | 已完成 | 能对话 | ✅ |
| 2 | 3.5天 | 能关联+搜索+本地RAG | ⬜ |
| 3 | 3天 | 能搜索14源 | ⬜ |
| 4 | 2天 | 能归档 | ⬜ |
| 5 | 2天 | 能写笔记 | ⬜ |
| 6a | 1天 | 不崩溃 | ⬜ |
| 6b | 1天 | 好看 | ⬜ |

---

## 延后到二期的内容

| 功能 | 原因 |
|------|------|
| 云端API代理 | MVP用户填Key就行 |
| 知识图谱可视化（react-force-graph-2d） | Phase 2关联做完后再加 |
| 创意模式深度功能 | 先做知识轨道 |
| 语音输入 | 非核心 |
| 协作功能 | 非核心 |
| 安卓端深度优化 | Phase 6b做基础适配 |
| 数据导出/导入 | Phase 6b做JSON导出 |
