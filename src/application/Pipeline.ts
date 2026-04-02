// Pipeline Orchestration - 流水线编排引擎
import { loadConfig } from '../../infrastructure/config/ConfigLoader';
import { initDatabase, topicRepository, articleRepository, researchReportRepository } from '../../infrastructure/persistence/Database';
import { createLLMProvider, type LLMProvider } from '../../infrastructure/external/LLMProvider';
import { fetchTopStories, type CollectedItem } from '../../infrastructure/adapters/HackerNewsCollector';
import { fetchGitHubTrending } from '../../infrastructure/adapters/GitHubTrendingCollector';
import { fetchMultipleRSS } from '../../infrastructure/adapters/RSSCollector';
import { createImageGenerator } from '../../infrastructure/adapters/ImageGenerator';
import { createTopic, type Topic } from '../../domain/entities/Topic';
import { createArticle, type Article } from '../../domain/entities/Article';
import { createResearchReport, type ResearchReport } from '../../domain/entities/ResearchReport';

export interface PipelineContext {
  config: ReturnType<typeof loadConfig>;
  llm: LLMProvider;
  topics: Topic[];
  selectedTopic?: Topic;
  researchReport?: ResearchReport;
  article?: Article;
}

export interface PipelineStep {
  name: string;
  execute(ctx: PipelineContext): Promise<void>;
}

// 日志颜色
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  green: '\x1b[32m',
  blue: '\x1b[34m',
  yellow: '\x1b[33m',
  red: '\x1b[31m',
};

function log(step: string, message: string, color: string = colors.reset) {
  console.log(`${colors.blue}[${new Date().toLocaleTimeString()}]${colors.reset} ${color}[${step}]${colors.reset} ${message}`);
}

// Step 1: 配置加载
export const configStep: PipelineStep = {
  name: '配置加载',
  async execute(ctx) {
    ctx.config = loadConfig();
    log(this.name, `配置文件加载成功`);
    log(this.name, `LLM Provider: ${ctx.config.llm.provider}`);
  },
};

// Step 2: 数据库初始化
export const dbStep: PipelineStep = {
  name: '数据库初始化',
  async execute(ctx) {
    initDatabase(ctx.config.database.path);
    log(this.name, `数据库初始化成功: ${ctx.config.database.path}`);
  },
};

// Step 3: LLM 初始化
export const llmStep: PipelineStep = {
  name: 'LLM 初始化',
  async execute(ctx) {
    ctx.llm = await createLLMProvider(ctx.config.llm);
    log(this.name, `LLM Provider 创建成功: ${ctx.llm.name}`);
  },
};

// Step 4: 信息采集
export async function gatherInformation(ctx: PipelineContext): Promise<CollectedItem[]> {
  const { config } = ctx;
  const allItems: CollectedItem[] = [];
  
  log('信息采集', '开始采集...', colors.yellow);
  
  // 并行执行三个数据源
  const promises: Promise<CollectedItem[]>[] = [];
  
  if (config.sources.hackernews.enabled) {
    promises.push(
      fetchTopStories(config.sources.hackernews.topN)
        .then(items => {
          log('HN采集', `获取 ${items.length} 条 HN 热门故事`);
          return items;
        })
    );
  }
  
  if (config.sources.github.enabled) {
    promises.push(
      fetchGitHubTrending(config.sources.github.languages)
        .then(items => {
          log('GitHub采集', `获取 ${items.length} 条趋势仓库`);
          return items;
        })
    );
  }
  
  if (config.sources.rss.enabled) {
    promises.push(
      fetchMultipleRSS(config.sources.rss.feeds)
        .then(items => {
          log('RSS采集', `获取 ${items.length} 条 RSS 文章`);
          return items;
        })
    );
  }
  
  const results = await Promise.allSettled(promises);
  
  for (const result of results) {
    if (result.status === 'fulfilled') {
      allItems.push(...result.value);
    } else {
      log('采集', `数据源失败: ${result.reason}`, colors.red);
    }
  }
  
  log('信息采集', `共采集 ${allItems.length} 条信息`, colors.green);
  
  return allItems;
}

// Step 5: LLM 筛选评分
export async function scoreAndFilter(ctx: PipelineContext, items: CollectedItem[]): Promise<void> {
  log('LLM评分', `开始对 ${items.length} 条信息评分...`, colors.yellow);
  
  const scoredItems = [];
  
  // 批量评分
  const batchSize = 10;
  for (let i = 0; i < items.length; i += batchSize) {
    const batch = items.slice(i, i + batchSize);
    
    const prompt = `你是一位技术内容筛选专家。对以下技术信息进行评估：

${batch.map((item, idx) => `
${idx + 1}. ${item.title}
   URL: ${item.url}
   来源: ${item.source}
   描述: ${item.summary || '无'}
   评分: ${item.score}
`).join('\n')}

对每条技术信息进行评估：
1. 用一句话总结（中文）
2. 分类：AI/架构/前端/后端/DevOps/安全/开源/其他
3. 评分：0-10（综合时效性、实用性、深度、受众匹配度）
4. 核心洞见：一句话说明这件事为什么重要

返回JSON数组格式：
${batch.map((_, idx) => `{"idx": ${idx}, "summary": "...", "category": "...", "score": 数字, "insight": "..."}`).join('\n')}`;

    try {
      const response = await ctx.llm.chat([
        { role: 'user', content: prompt }
      ]);
      
      const jsonMatch = response.content.match(/\[[\s\S]*\]/);
      if (jsonMatch) {
        const results = JSON.parse(jsonMatch[0]);
        
        for (const result of results) {
          const idx = typeof result.idx === 'number' ? result.idx : parseInt(Object.keys(result)[0]);
          const item = batch[idx] || batch[0];
          
          // 创建 Topic 并保存
          const topic = createTopic({
            title: item.title,
            url: item.url,
            source: item.source,
            summary: result.summary || item.summary || '',
          });
          topic.score = result.score || 0;
          topic.insight = result.insight || '';
          topic.category = result.category || '';
          
          topicRepository.insert(topic);
          scoredItems.push(topic);
        }
      }
    } catch (error) {
      log('LLM评分', `批次评分失败: ${error}`, colors.red);
    }
  }
  
  ctx.topics = scoredItems.filter(t => t.score >= 6.0);
  log('LLM评分', `评分完成，${ctx.topics.length} 条进入主题池 (评分>=6.0)`, colors.green);
}

// Step 6: 智能选题
export async function selectTopic(ctx: PipelineContext): Promise<void> {
  if (ctx.topics.length === 0) {
    log('智能选题', '没有可选题的主题', colors.red);
    return;
  }
  
  log('智能选题', `从 ${ctx.topics.length} 个候选中选题...`, colors.yellow);
  
  const prompt = `你是公众号的选题编辑。从候选主题中选出最适合今天发布的1个主题。

评估维度（各权重20%）：
1. 时效性 - 是否当下热点
2. 实用性 - 读者能否直接用上
3. 深度 - 能否提炼独特洞见
4. 受众匹配 - 3-10年经验的技术人是否关心
5. 差异化 - 和其他公众号是否有区别

候选主题：
${ctx.topics.map((t, idx) => `
${idx + 1}. ${t.title}
   URL: ${t.url}
   评分: ${t.score}
   核心洞见: ${t.insight}
`).join('\n')}

只返回一个JSON对象：
{"selected": 数字序号, "reason": "选择理由"}`;

  try {
    const response = await ctx.llm.chat([{ role: 'user', content: prompt }]);
    const jsonMatch = response.content.match(/\{[\s\S]*\}/);
    
    if (jsonMatch) {
      const result = JSON.parse(jsonMatch[0]);
      const selectedIdx = typeof result.selected === 'number' ? result.selected : parseInt(result.selected);
      const topic = ctx.topics[selectedIdx - 1];
      
      if (topic) {
        topic.status = 'selected';
        topicRepository.updateStatus(topic.id, 'selected');
        ctx.selectedTopic = topic;
        log('智能选题', `选中: ${topic.title}`, colors.green);
      }
    }
  } catch (error) {
    log('智能选题', `选题失败: ${error}`, colors.red);
    // 默认选择评分最高的
    ctx.selectedTopic = ctx.topics[0];
    ctx.selectedTopic.status = 'selected';
    topicRepository.updateStatus(ctx.selectedTopic.id, 'selected');
  }
}

// Step 7: 深度调研
export async function researchTopic(ctx: PipelineContext): Promise<void> {
  if (!ctx.selectedTopic) {
    log('深度调研', '没有选中主题', colors.red);
    return;
  }
  
  log('深度调研', `开始调研: ${ctx.selectedTopic.title}`, colors.yellow);
  
  const topic = ctx.selectedTopic;
  
  // 7.1 生成搜索关键词
  const keywordPrompt = `给定以下技术选题，请生成 3-5 个适合搜索引擎的查询关键词。

选题: ${topic.title}
描述: ${topic.summary}

要求：
- 英文关键词为主（技术内容英文资源更丰富）
- 包含项目名/技术名的精确匹配
- 包含 "tutorial"、"example"、"github" 等限定词
- 返回 JSON 数组格式：["keyword1", "keyword2", ...]`;

  let keywords: string[] = [];
  try {
    const response = await ctx.llm.chat([{ role: 'user', content: keywordPrompt }]);
    const jsonMatch = response.content.match(/\[[\s\S]*\]/);
    if (jsonMatch) {
      keywords = JSON.parse(jsonMatch[0]);
    }
  } catch {
    keywords = [topic.title];
  }
  
  log('深度调研', `生成关键词: ${keywords.join(', ')}`);
  
  // 7.2 模拟搜索和页面抓取（简化版，实际应该调用 DuckDuckGo）
  // 这里我们直接使用 LLM 生成调研报告
  const researchPrompt = `你是一位技术调研专家。请根据以下选题，撰写一份结构化调研报告。

选题: ${topic.title}
核心洞见: ${topic.insight}

调研报告格式：
1. 项目简介
2. 核心特性
3. 安装/使用命令
4. 代码示例
5. 架构说明
6. 竞品对比
7. 参考资源

注意：
- 只写你确定的信息，不要编造
- 使用中文输出
- 结构清晰，便于后续写作`;

  try {
    const response = await ctx.llm.chat([{ role: 'user', content: researchPrompt }]);
    
    const report = createResearchReport({
      topicId: topic.id,
      keywords,
      sources: [],
      report: response.content,
    });
    
    researchReportRepository.insert(report);
    ctx.researchReport = report;
    topic.status = 'researched';
    topicRepository.updateStatus(topic.id, 'researched');
    
    log('深度调研', `调研报告生成完成 (${response.content.length} 字)`, colors.green);
  } catch (error) {
    log('深度调研', `调研失败: ${error}`, colors.red);
  }
}

// Step 8: AI 写作
export async function writeArticle(ctx: PipelineContext): Promise<void> {
  if (!ctx.selectedTopic || !ctx.researchReport) {
    log('AI写作', '缺少选题或调研报告', colors.red);
    return;
  }
  
  log('AI写作', `开始写作: ${ctx.selectedTopic.title}`, colors.yellow);
  
  const topic = ctx.selectedTopic;
  const research = ctx.researchReport;
  
  const writerPrompt = `你是一位技术公众号作者。请基于以下调研报告，撰写一篇技术文章。

核心理念（DeerFlow 风格）：
- 真实性优先：所有技术细节必须基于调研资料，严禁编造
- 实用性强：每篇文章都要给读者带来可操作的价值
- 深度分析：不仅讲"是什么"，更要讲"为什么"和"怎么用"

写作要求：
- 目标读者：3-10年经验的技术人
- 字数：1500-2500字
- 结构：标题 → 导语 → 正文 → 实践建议 → 一句话总结
- 使用中文输出
- 标题要有吸引力
- 多用代码示例和实际案例

调研报告：
${research.report}

标题: ${topic.title}
核心洞见: ${topic.insight}`;

  try {
    const response = await ctx.llm.chat([{ role: 'user', content: writerPrompt }]);
    
    const article = createArticle({
      topicId: topic.id,
      title: topic.title,
      content: response.content,
      html: markdownToWechatHTML(response.content),
      digest: response.content.substring(0, 100) + '...',
    });
    
    articleRepository.insert(article);
    ctx.article = article;
    topic.status = 'published';
    topicRepository.updateStatus(topic.id, 'published');
    
    log('AI写作', `文章写作完成 (${response.content.length} 字)`, colors.green);
  } catch (error) {
    log('AI写作', `写作失败: ${error}`, colors.red);
  }
}

// Markdown 转微信 HTML（简化版）
function markdownToWechatHTML(md: string): string {
  let html = md
    // 代码块
    .replace(/```(\w*)\n([\s\S]*?)```/g, '<pre><code>$2</code></pre>')
    // 行内代码
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    // 粗体
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    // 斜体
    .replace(/\*([^*]+)\*/g, '<em>$1</em>')
    // 标题
    .replace(/^### (.+)$/gm, '<h3>$1</h3>')
    .replace(/^## (.+)$/gm, '<h2>$1</h2>')
    .replace(/^# (.+)$/gm, '<h1>$1</h1>')
    // 列表
    .replace(/^- (.+)$/gm, '<li>$1</li>')
    // 段落
    .replace(/\n\n/g, '</p><p>')
    // 换行
    .replace(/\n/g, '<br/>');
  
  return `<p>${html}</p>`;
}

// Step 9: 生成封面图
export async function generateCoverImage(ctx: PipelineContext): Promise<void> {
  if (!ctx.article) {
    log('封面图', '没有文章', colors.red);
    return;
  }
  
  log('封面图', '开始生成封面...', colors.yellow);
  
  const config = ctx.config;
  
  // 使用 MiniMax 生成封面
  const imageGen = createImageGenerator({
    provider: 'minimax',
    apiKey: config.llm.apiKey,
    baseURL: 'https://api.minimaxi.com/v1',
  });
  
  const prompt = `Create a tech blog cover image for: ${ctx.article.title}. Modern, clean design with abstract technology elements. Colors: blue and purple gradient background.`;
  
  try {
    const result = await imageGen.generate(prompt);
    
    if (result.base64) {
      // 保存 base64 图片
      const fs = await import('fs');
      const path = await import('path');
      const { mkdirSync, writeFileSync } = fs;
      
      const outputDir = path.join(process.cwd(), config.output.dir, 'covers');
      mkdirSync(outputDir, { recursive: true });
      
      const filePath = path.join(outputDir, `${ctx.article.id}.svg`);
      writeFileSync(filePath, Buffer.from(result.base64, 'base64'));
      
      ctx.article.coverPath = filePath;
      log('封面图', `封面已保存: ${filePath}`, colors.green);
    }
  } catch (error) {
    log('封面图', `封面生成失败: ${error}`, colors.red);
  }
}

// 完整流水线
export async function runPipeline(options: {
  skipGather?: boolean;
  skipResearch?: boolean;
  topicTitle?: string;
} = {}): Promise<PipelineContext> {
  const ctx: PipelineContext = {
    config: null as any,
    llm: null as any,
    topics: [],
  };
  
  try {
    // 初始化
    await configStep.execute(ctx);
    await dbStep.execute(ctx);
    await llmStep.execute(ctx);
    
    // 信息采集
    if (!options.skipGather) {
      const items = await gatherInformation(ctx);
      await scoreAndFilter(ctx, items);
      await selectTopic(ctx);
    }
    
    // 深度调研
    if (!options.skipResearch && ctx.selectedTopic) {
      await researchTopic(ctx);
      await writeArticle(ctx);
      await generateCoverImage(ctx);
    }
    
    log('流水线', '执行完成!', colors.green);
    
    return ctx;
  } catch (error) {
    log('流水线', `执行失败: ${error}`, colors.red);
    throw error;
  }
}
