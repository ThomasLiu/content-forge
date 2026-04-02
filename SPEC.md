# Content Forge - 全自动 AI 写作流水线

## 1. 项目概述

**项目名称：** Content Forge（内容锻造厂）

**项目类型：** AI 全自动写作流水线

**核心功能：** 从信息搜集到草稿上传，端到端自动化，只需一条命令即可完成技术公众号文章的完整创作流程。

**目标用户：**
- 技术公众号作者
- 内容创作者
- 博客作者
- Newsletter 编辑

## 2. 核心功能需求

### 2.1 信息搜集模块
- **Hacker News 采集**：通过 Firebase API 并发拉取 Top N 帖子
- **GitHub Trending 采集**：爬取趋势页面，支持按语言筛选
- **RSS 订阅源采集**：解析任意 RSS Feed
- **三源并行**：使用 ThreadPoolExecutor 并发请求

### 2.2 智能选题模块
- **LLM 批量评分**：对所有条目进行 0-10 评分
- **评分维度**：时效性、实用性、深度、受众匹配度
- **选题决策**：综合考虑多维度选出最佳主题
- **SQLite 存储**：主题池数据库持久化

### 2.3 深度调研模块
- **搜索关键词生成**：LLM 生成 3-5 个精准搜索词
- **多源搜索抓取**：DuckDuckGo 搜索 + 页面内容抓取
- **结构化报告**：整理成包含项目简介、特性、安装命令、代码示例的报告
- **降级容错**：搜索失败时自动降级到 Wikipedia API

### 2.4 AI 写作模块
- **DeerFlow 风格 Prompt**：真实性优先、实用性强、深度分析
- **事实校验**：验证文章内容准确性
- **代码沙箱验证**：验证代码示例可执行性

### 2.5 排版发布模块
- **标题摘要提取**：LLM 提取
- **微信 HTML 转换**：format_article 转微信兼容格式
- **封面图生成**：AI 生成封面
- **草稿箱上传**：上传到微信公众号草稿箱

## 3. 技术架构

### 3.1 技术栈
- **运行时**：Node.js (Next.js)
- **包管理**：pnpm
- **数据库**：SQLite (better-sqlite3)
- **测试**：Vitest + Playwright
- **样式**：TailwindCSS
- **代码规范**：ESLint + Prettier
- **LLM 支持**：支持多 Provider (OpenAI, Claude, Gemini 等)

### 3.2 DDD 分层架构
```
src/
├── domain/           # 领域层 - 核心业务逻辑
│   ├── entities/     # 实体
│   ├── value-objects/# 值对象
│   ├── services/     # 领域服务
│   └── repositories/ # 仓储接口
├── application/      # 应用层 - 用例编排
│   ├── use-cases/    # 用例
│   ├── commands/     # 命令
│   └── queries/      # 查询
├── infrastructure/   # 基础设施层
│   ├── persistence/   # 持久化实现
│   ├── external/     # 外部服务(LLM, 搜索等)
│   └── adapters/     # 适配器
└── interfaces/       # 接口层 - API/CLI
    ├── api/          # REST API
    └── cli/          # 命令行
```

### 3.3 流水线流程
```
信息搜集 → LLM筛选评分 → 智能选题 → 深度调研 → AI写作
    ↓                                           ↓
上传草稿 ← 生成封面 ← HTML排版 ← 事实校验 ← 提取标题摘要
```

## 4. 数据模型

### 4.1 Topic（主题）
```typescript
interface Topic {
  id: string;
  title: string;
  url: string;
  source: 'hackernews' | 'github' | 'rss';
  summary: string;
  score: number;
  insight: string;
  category: string;
  status: 'pending' | 'selected' | 'researched' | 'published';
  createdAt: Date;
  updatedAt: Date;
}
```

### 4.2 Article（文章）
```typescript
interface Article {
  id: string;
  topicId: string;
  title: string;
  content: string;       // Markdown
  html: string;         // 微信 HTML
  digest: string;        // 摘要
  coverPath?: string;
  status: 'draft' | 'published';
  createdAt: Date;
  updatedAt: Date;
}
```

### 4.3 ResearchReport（调研报告）
```typescript
interface ResearchReport {
  id: string;
  topicId: string;
  keywords: string[];
  sources: { title: string; url: string; content: string }[];
  report: string;        // 结构化报告
  createdAt: Date;
}
```

## 5. CLI 接口

### 5.1 核心命令
```bash
# 运行完整流水线
content-forge run

# 仅信息搜集
content-forge gather

# 仅选题
content-forge select

# 仅调研
content-forge research --topic <id>

# 仅写作
content-forge write --topic <id>

# 发布到微信
content-forge publish --article <id>
```

### 5.2 配置项
```typescript
interface Config {
  llm: {
    provider: 'openai' | 'anthropic' | 'gemini';
    apiKey: string;
    model: string;
  };
  sources: {
    hackernews: { enabled: boolean; topN: number };
    github: { enabled: boolean; languages: string[] };
    rss: { enabled: boolean; feeds: string[] };
  };
  wechat: {
    appId: string;
    appSecret: string;
  };
}
```

## 6. 测试策略

### 6.1 TDD 流程
1. **RED**：先写测试，验证功能需求
2. **GREEN**：实现最小代码让测试通过
3. **REFACTOR**：重构优化

### 6.2 测试分层
- **单元测试**：Vitest 测试核心业务逻辑
- **集成测试**：测试模块间交互
- **E2E 测试**：Playwright 端到端测试

## 7. 决策记录

| 问题 | 决策 | 理由 |
|------|------|------|
| 微信发布 | 仅生成 HTML 格式 | 微信 API 需要公众号资质，暂不实现 |
| LLM Provider | 抽象接口 + Claude 默认 + OpenAI/MiniMax 支持 | 灵活性优先 |
| 数据持久化 | SQLite | 支持历史主题查询 |
| 部署形态 | CLI 工具 + Web 界面 | 本地 CLI 为主，Web 为辅 |
| 封面图 | 纯色占位图 | 默认不调用 AI 作图，节省成本 |

## 8. 参考项目

- [DeerFlow](https://github.com/nicklsy/deerflow) - Multi-Agent Research Pipeline
- [AI-Research-SKILLs](https://github.com/Orchestra-Research/AI-Research-SKILLs) - AI Research Skills
- [on-page-agent](https://github.com/gbessoni/on-page-agent) - SEO Page Agent
