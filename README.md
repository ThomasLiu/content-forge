# Content Forge 🔥

> AI 全自动写作流水线 - 从信息搜集到草稿上传的端到端解决方案

## 核心功能

- 🔍 **三源并行采集** - Hacker News + GitHub Trending + RSS
- 🎯 **智能选题** - LLM 评分 + 多维度决策
- 📊 **深度调研** - DeerFlow 风格 Research
- ✍️ **AI 写作** - 真实性优先 + 事实校验
- 📱 **微信排版** - 自动生成微信 HTML

## 技术栈

- **运行时**: Next.js (TypeScript)
- **包管理**: pnpm
- **数据库**: SQLite
- **测试**: Vitest + Playwright
- **样式**: TailwindCSS
- **代码规范**: ESLint + Prettier

## 快速开始

```bash
# 安装依赖
pnpm install

# 运行完整流水线
pnpm run dev

# 运行测试
pnpm test

# 代码检查
pnpm lint
```

## 架构

采用 DDD (领域驱动设计) + SDD (技能驱动设计) + TDD (测试驱动开发)：

```
src/
├── domain/           # 领域层 - 核心业务逻辑
├── application/       # 应用层 - 用例编排
├── infrastructure/    # 基础设施层
└── interfaces/      # 接口层 - API/CLI
```

## 流水线

```
信息搜集 → LLM筛选评分 → 智能选题 → 深度调研 → AI写作
    ↓                                           ↓
生成草稿 ← HTML排版 ← 事实校验 ← 提取标题摘要
```

## 相关项目

- [DeerFlow](https://github.com/nicklsy/deerflow) - Multi-Agent Research Pipeline
- [AI-Research-SKILLs](https://github.com/Orchestra-Research/AI-Research-SKILLs) - AI Research Skills

## License

MIT
