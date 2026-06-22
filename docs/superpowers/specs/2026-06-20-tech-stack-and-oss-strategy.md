# 养火 — 技术方案与开源粘合策略

> 调研日期：2026-06-20
> 原则：优先粘合成熟开源项目，避免重复造轮子

---

## 一、技术栈总览

```
┌─────────────────────────────────────────────────────────┐
│                    养火 App 架构（本地优先）              │
├─────────────────────────────────────────────────────────┤
│  前端即整个App：React + TypeScript + Tailwind + shadcn/ui│
│  打包：Capacitor（PC浏览器 + 安卓App）                    │
│  状态：Zustand                                          │
│  编辑器：Tiptap（富文本）                                │
│  图谱：React Flow（第二阶段）                            │
│  协作：Yjs + Hocuspocus（第二阶段）                      │
├─────────────────────────────────────────────────────────┤
│  本地存储（全部在App内）                                  │
│  数据库：@capacitor-community/sqlite + Drizzle ORM       │
│  文件系统：@capacitor/filesystem（主题文件夹）            │
│  离线可用：所有数据本地，仅AI搜索需网络                   │
├─────────────────────────────────────────────────────────┤
│  App直连API（用户填写Key）                               │
│  DeepSeek / OpenAI / Claude（用户在设置页填Key）          │
│  Tavily / Brave Search（用户填Key）                       │
│  Semantic Scholar / OpenAlex / arXiv / Wikipedia（免费）   │
│  Ollama本地模型（无需Key）                                │
├─────────────────────────────────────────────────────────┤
│  云端代理（第二阶段，MVP不需要）                          │
│  Vercel Edge Functions / Cloudflare Workers               │
│  → 自动配发DeepSeek Key + 限流 + 用量统计                 │
│  → MVP阶段：用户自己填Key，App直连                        │
└─────────────────────────────────────────────────────────┘
```

---

## 二、开源粘合方案（按模块）

### 模块1：AI对话搜索

| 功能 | 开源项目 | npm包 | 大小(gz) | 许可证 | 粘合方式 | 说明 |
|------|----------|-------|---------|--------|----------|------|
| Markdown渲染 | react-markdown | `react-markdown` + `remark-gfm` | ~25KB | MIT | NPM包集成 | 替换对话中的 whitespace-pre-wrap |
| 代码高亮 | react-shiki | `react-shiki/web` | ~12KB(核心) | MIT | NPM包集成 | AI回答代码块语法高亮，按需加载语言 |
| 流式聊天Hook | Vercel AI SDK | `ai` + `@ai-sdk/react` | ~50KB | MIT | NPM包集成 | useChat Hook，流式状态管理 |
| AI对话UI参考 | Lobe Chat | — | — | Apache 2.0 | 参考架构+复用组件 | 78k stars，多模型支持，插件SDK |
| RAG管道 | LlamaIndex | — | — | MIT | SDK集成 | 100+数据连接器 |
| Agent编排 | LangChain | — | — | MIT | SDK集成 | 多步骤Agent工作流 |
| 网页搜索 | Tavily | — | — | MIT | App直连API | AI优化搜索，1000次/月免费 |
| 网页搜索 | Brave Search | — | — | MIT | App直连API | $5/千次，1 req/s免费 |
| 搜索UI参考 | Perplexica | — | — | MIT | 参考UI+搜索模式 | 6种聚焦模式，引用系统 |

**级别选择回答实现方案**：
```python
# 用户每次提问选择一个级别，AI只生成对应级别的回答
DEPTH_PROMPTS = {
    "eli5": """用5岁小孩能懂的语言解释。善用生活中的类比，
               避免专业术语。控制在200字以内。""",
    
    "textbook": """用本科教材的风格解释。包含关键术语定义、
                   结构化概述、2-3个示例。500-800字。""",
    
    "research": """用研究生论文综述的风格解释。包含技术深度、
                   关键论文引用、当前研究前沿与局限。1000字+。"""
}

# 对话归档时，AI自动抽取核心内容生成参考资料
ARCHIVE_PROMPT = """从以下对话中抽取核心知识点，生成结构化参考资料：
- 概述（2-3句话）
- 关键概念（列表）
- 来源链接（从对话中提取）
- 讨论来源路径
"""
```

### 模块2：编辑器与内容管理

| 功能 | 开源项目 | npm包 | 大小(gz) | 许可证 | 粘合方式 | 说明 |
|------|----------|-------|---------|--------|----------|------|
| 富文本编辑 | Tiptap | `@tiptap/react` + `@tiptap/starter-kit` | ~40KB | MIT | NPM包集成 | 37k stars，ProseMirror内核，无头设计 |
| 块编辑器参考 | BlockSuite (AFFiNE) | — | — | MPL-2.0 | 参考架构 | 块级编辑器框架，CRDT支持 |
| 协作编辑 | Yjs + Hocuspocus | — | — | CC0/MIT | 核心库+后端 | CRDT框架，离线优先 |
| Markdown导图 | Markmap | — | — | MIT | NPM包 | Markdown→思维导图渲染 |

### 模块3：知识图谱可视化（第二阶段）

| 功能 | 开源项目 | npm包 | 大小(gz) | 许可证 | 粘合方式 | 说明 |
|------|----------|-------|---------|--------|----------|------|
| 知识图谱2D | react-force-graph | `react-force-graph-2d` | ~46KB | MIT | NPM包集成 | Canvas渲染，力导向布局 |
| 节点编辑器 | React Flow | `@xyflow/react` | — | MIT | NPM包集成 | 37k stars，节点编辑器 |
| 大规模图谱 | Sigma.js + Graphology | — | — | MIT | NPM包 | WebGL渲染，10万+节点 |
| 图谱算法 | Cytoscape.js | — | — | MIT | NPM包 | 网络分析，聚类，布局算法 |
| 手绘风格画布 | Excalidraw | — | — | MIT | NPM包 | 125k stars，自由画布 |

### 模块4：学术搜索

| API | 覆盖范围 | 许可证 | 限制 | 说明 |
|-----|----------|--------|------|------|
| **Semantic Scholar API** | 2亿+论文 | 免费（非商业） | 1000 req/s | TLDR摘要，引用图，SPECTER嵌入 |
| **OpenAlex API** | 2.5亿+作品 | CC0（公共领域） | 10 req/s | 语义搜索，全领域覆盖 |
| **arXiv API** | CS/数学/物理预印本 | 公共 | 1 req/3s | 简单查询语法 |
| **CORE API** | 4亿+开放获取文章 | 免费 | 有限流 | 全文访问 |

### 模块5：移动端打包

| 功能 | 开源项目 | 许可证 | 粘合方式 | 说明 |
|------|----------|--------|----------|------|
| 跨平台打包 | **Capacitor** | MIT | 框架集成 | React Web→安卓App |
| 移动端UI参考 | **Ionic React** | MIT | 参考组件 | 移动端适配的UI组件 |
| 项目模板 | **nextjs-tailwind-ionic-capacitor** | MIT | 模板 | 生产级PC+移动端起步模板 |

---

## 三、许可证兼容性分析

| 许可证 | 可否用于商业产品 | 粘合方式限制 |
|--------|-----------------|-------------|
| **MIT** | ✅ 完全可以 | 自由使用、修改、分发 |
| **Apache 2.0** | ✅ 完全可以 | 需保留版权声明和NOTICE |
| **MPL-2.0** | ✅ 可以 | 修改的MPL文件需开源，其他文件不受限 |
| **CC0** | ✅ 完全可以 | 公共领域，无限制 |
| **ISC** | ✅ 完全可以 | 类似MIT |
| **AGPL-3.0** | ⚠️ 有限制 | 网络服务也需开源，**不能fork**，可自托管调用API |
| **GPL-3.0** | ⚠️ 有限制 | 衍生作品需开源，**不能fork**，可参考模式 |

**关键决策**：
- SearXNG（AGPL）→ 自托管Docker，通过API调用，不fork
- Logseq/SiYuan/AppFlowy（AGPL）→ 仅参考架构模式，不集成代码
- 其他核心依赖均为MIT/Apache，可自由集成

---

## 四、MVP粘合优先级

### P0（MVP必须）

| 优先级 | 模块 | 开源项目 | 工作量估计 |
|--------|------|----------|-----------|
| P0-1 | 前端框架 | React + Capacitor + Tailwind + shadcn/ui | 1周 |
| P0-2 | AI对话UI | 参考 Lobe Chat 架构，自建简化版 | 2周 |
| P0-3 | LLM集成 | LangChain/LlamaIndex SDK | 1周 |
| P0-4 | 三级回答 | 自定义Prompt模板 + Cross-Refine | 1周 |
| P0-5 | 网页搜索 | SearXNG Docker + API | 3天 |
| P0-6 | 学术搜索 | Semantic Scholar + OpenAlex API | 3天 |
| P0-7 | 数据存储 | @capacitor-community/sqlite + Drizzle ORM | 3天 |
| P0-8 | 模糊搜索 | SQLite FTS5 | 2天 |
| P0-9 | 语义搜索 | LLM embedding + 内存余弦相似度 | 3天 |
| P0-8 | 富文本 | Tiptap | 1周 |

### P1（MVP增强）

| 优先级 | 模块 | 开源项目 | 工作量估计 |
|--------|------|----------|-----------|
| P1-1 | 本地缓存 | SQLite已覆盖（本地文件即缓存） | — |
| P1-2 | 知识库搜索 | FTS5 + embedding语义搜索已覆盖 | — |
| P1-3 | 火花关联 | 自建（参考Graphology数据模型） | 1周 |

### P2（第二阶段）

| 优先级 | 模块 | 开源项目 | 工作量估计 |
|--------|------|----------|-----------|
| P2-1 | 知识图谱 | React Flow | 2周 |
| P2-2 | 协作编辑 | Yjs + Hocuspocus | 2周 |
| P2-3 | 手绘画布 | Excalidraw | 1周 |
| P2-4 | AI自动推荐 | 自建推荐引擎 | 2周 |

---

## 五、与竞品对比的技术差异化

| 维度 | 竞品做法 | 养火做法 | 技术实现 |
|------|----------|----------|----------|
| 级别选择回答 | 无竞品原生支持 | 用户选级别，AI给一个回答，归档时抽取核心 | 自定义Prompt + 归档抽取Prompt |
| 想法培育 | Flomo隐式回顾 | 显式养火链路 | 火花状态机 + AI推送关联 |
| 多源搜索 | Perplexity仅网页 | 网页+知识库+论文 | SearXNG + Meilisearch + 学术API |
| 知识+创意 | 完全分离 | 双轨共享机制 | 统一数据模型（火花+卡片+关联） |
| 图谱可视化 | Obsidian手动链接 | 对话优先→图谱渐进 | React Flow + 对话自动建边 |

---

## 六、风险与缓解

| 风险 | 影响 | 缓解措施 |
|------|------|----------|
| 数据库 | SQLite零安装 | 后续协作需PostgreSQL | SQLite MVP够用；Drizzle ORM支持后续切换PostgreSQL |
| 语义搜索性能 | 内存计算>1万火花时变慢 | MVP阶段数据量小足够；第二阶段切换pgvector或专用向量库 |
| SearXNG | 安卓不可用 | 改用Tavily/Brave直连 | Tavily免费1000次/月，Brave $5/千次 |
| LLM成本 | 每次只生成一个级别回答 | DeepSeek默认（成本约GPT-4的1/100）；小白版用Lite模型；缓存热门回答；本地Ollama备选 |
| 学术API限流 | Semantic Scholar 1RPS | 客户端缓存；OpenAlex备用；请求合并 |
| Capacitor性能 | 安卓WebView体验 | 对话型应用性能足够；关键路径原生插件 |
| React Flow大规模 | 1000+节点性能 | Sigma.js备选；虚拟化渲染；分页加载 |

---

## 七、零配置AI策略

### 核心问题

Obsidian等工具需要用户自己找API Key、配插件、选模型——对非技术用户（含儿童）是致命门槛。养火必须做到：打开就能用，零配置。

### 解决方案：后端代理 + DeepSeek自动配发

```
用户注册 → 后端自动创建DeepSeek API Key → 加密存储 → 用户无感使用
                                                    ↓
                              前端请求AI时 → 后端代理转发 → 用户永远不接触Key
```

### 分层模型策略

| 用户类型 | 默认模型 | 费用 | 体验 |
|----------|----------|------|------|
| 新用户 | DeepSeek（自动配发） | 免费额度/月 | 即开即用 |
| 重度用户 | DeepSeek + 自带Key | 按量付费 | 更大额度 |
| 高级用户 | OpenAI/Claude | 用户自付 | 最强模型 |
| 隐私用户 | Ollama本地 | 免费 | 完全离线 |

### 成本估算

- DeepSeek定价：约GPT-4的1/100，适合作为默认模型
- 小白版回答：DeepSeek-Lite（更快更便宜）
- 教材版/前沿版：DeepSeek标准模型
- 热门回答缓存：减少30-50%重复调用
- 免费额度：每月约500次三级回答（覆盖日常使用）

### 技术实现

```typescript
// 后端代理架构
// 前端 → 后端API → DeepSeek API（用户永远不接触Key）

// 1. 用户注册时自动配发
async function provisionUserKey(userId: string) {
  const key = await deepseek.createKey({ 
    name: `user_${userId}`, 
    budget: FREE_TIER_MONTHLY 
  });
  await storeEncryptedKey(userId, key);
}

// 2. 请求代理转发
async function proxyAIRequest(userId: string, prompt: string, level: 'eli5' | 'textbook' | 'research') {
  const model = level === 'eli5' ? 'deepseek-lite' : 'deepseek-chat';
  const key = await getDecryptedKey(userId);
  return await deepseek.chat(key, { model, messages: [{ role: 'user', content: prompt }] });
}
```

---

## 八、与Obsidian的差异化定位

### 养火 ≠ PKM工具

**养火是AI知识伴侣，不是个人知识管理系统。**

| 维度 | Obsidian | 养火 |
|------|----------|------|
| 入口 | 空白笔记库 | 对话："你对什么好奇？" |
| AI | 插件拼凑，各管各的 | AI是操作系统，统一上下文 |
| 搜索范围 | 仅自己的笔记 | 网页+知识库+论文+你的火花 |
| 回答深度 | 你写什么就是什么 | 一键切换小白/教材/前沿 |
| 上手门槛 | 装插件→配主题→学语法 | 打开→说话 |
| AI Key | 用户自己找、配、付费 | 自动配发，用户无感 |
| 目标用户 | 会建系统的人 | 有好奇心的人 |

### 定位声明

> 养火是Obsidian的反面——Obsidian假设你知道要记什么，养火假设你只有好奇心。
> 
> 养火之于Obsidian，如同跟智者聊天之于逛图书馆。图书馆强大，但大多数人只想聊聊天。

### 互补而非竞争

- 养火 = 火花捕捉、探索、养育
- Obsidian = 当你准备好建自己的系统时

部分用户会从养火"毕业"到Obsidian。这没问题——大多数人不会。

---

## 九、设计原则约束

> 完整设计系统见 `docs/DESIGN.md`，以下为技术决策必须遵守的约束

### 色彩约束

- 中性色使用 `warm-*` 系列，禁止 `gray-*`/`zinc-*`/`slate-*`/`stone-*`
- 强调色唯一：`orange-500` `#f97316`，状态色/类型色为信息色非强调色
- 禁止纯黑 `#000000`（用 `warm-900` `#1c1917`）和纯白 `#ffffff`（页面背景用 `warm-50` `#faf7f5`）
- 禁止AI紫蓝霓虹渐变

### 排版约束

- 字体栈：`'Noto Sans SC', 'PingFang SC', 'Microsoft YaHei', sans-serif`（CJK优先）
- 等宽字体：`'JetBrains Mono', monospace`
- 层级通过字重（weight）而非字号（size）
- 禁止 Inter 字体

### 组件约束

- 卡片用边框 `border border-warm-200` 不用阴影
- 徽章用药丸形 `rounded-full`
- 聊天气泡：用户 `bg-warm-900 text-white`，助手 `bg-warm-100 text-warm-900`
- 动效仅用 `transform` 和 `opacity`
- 禁止 `h-screen` 用于内容区（用 `min-h-[100dvh]`）
- 禁止 `calc()` 百分比数学（用 CSS Grid）

### OSS组件安装优先级

| 优先级 | 组件 | 安装命令 | 说明 |
|--------|------|---------|------|
| P0 | Markdown渲染 | `npm i react-markdown remark-gfm` | 替换 whitespace-pre-wrap |
| P0 | 代码高亮 | `npm i react-shiki` | AI回答代码块 |
| P1 | 流式聊天 | `npm i ai @ai-sdk/react` | useChat Hook |
| P1 | 富文本编辑 | `npm i @tiptap/react @tiptap/starter-kit` | 笔记编辑器 |
| P2 | 知识图谱 | `npm i react-force-graph-2d` | 火花关联可视化 |