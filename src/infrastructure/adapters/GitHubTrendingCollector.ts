// GitHub Trending 采集器 - 爬取趋势页面
import { fetch } from '../utils/fetch';

export interface GitHubRepo {
  name: string;
  fullName: string;
  url: string;
  description: string;
  stars: number;
  language?: string;
}

export interface CollectedItem {
  title: string;
  url: string;
  source: 'github';
  summary: string;
  score: number;
  metadata: {
    language?: string;
    stars: number;
  };
}

export async function fetchGitHubTrending(
  languages: string[] = ['python', 'typescript', 'go', 'rust']
): Promise<CollectedItem[]> {
  const allRepos: CollectedItem[] = [];
  
  for (const lang of languages) {
    try {
      const repos = await fetchTrendingForLanguage(lang);
      allRepos.push(...repos);
    } catch (error) {
      console.warn(`Failed to fetch trending for ${lang}:`, error);
    }
  }
  
  // 按 star 数排序
  return allRepos.sort((a, b) => b.metadata.stars - a.metadata.stars);
}

async function fetchTrendingForLanguage(language: string): Promise<CollectedItem[]> {
  const url = `https://github.com/trending/${language}?since=daily`;
  const response = await fetch(url);
  
  if (!response.ok) {
    throw new Error(`GitHub trending failed: ${response.status}`);
  }
  
  const html = await response.text();
  return parseTrendingHTML(html, language);
}

function parseTrendingHTML(html: string, language: string): CollectedItem[] {
  const repos: CollectedItem[] = [];
  
  // 简单的 HTML 解析 - 查找 article.Box-row 模式
  // GitHub Trending 页面的结构
  const rowRegex = /<article[^>]*class="[^"]*Box-row[^"]*"[^>]*>([\s\S]*?)<\/article>/g;
  let match;
  
  while ((match = rowRegex.exec(html)) !== null && repos.length < 25) {
    const articleHtml = match[1];
    
    // 提取仓库名
    const nameMatch = articleHtml.match(/href="\/([^"]+)\/[^"]+"/);
    const fullName = nameMatch ? nameMatch[1].replace(/^\//, '') : '';
    
    // 提取标题
    const titleMatch = articleHtml.match(/<svg[^>]*>.*?<\/svg>\s*([^<]+)/);
    const title = titleMatch ? titleMatch[1].trim() : fullName;
    
    // 提取描述
    const descMatch = articleHtml.match(/<p[^>]*class="[^"]*col-9[^"]*"[^>]*>([\s\S]*?)<\/p>/);
    const description = descMatch 
      ? descMatch[1].replace(/<[^>]+>/g, '').trim() 
      : '';
    
    // 提取 stars
    const starsMatch = articleHtml.match(/(\d[\d,]*)\s*stars/);
    const stars = starsMatch 
      ? parseInt(starsMatch[1].replace(/,/g, ''), 10) 
      : 0;
    
    // 提取语言
    const langMatch = articleHtml.match(/<span[^>]*itemprop="[^"]*programmingLanguage[^"]*"[^>]*>([\s\S]*?)<\/span>/);
    const lang = langMatch ? langMatch[1].trim() : language;
    
    if (fullName && stars > 0) {
      repos.push({
        title: `${fullName.split('/')[1] || fullName} - ${title}`,
        url: `https://github.com/${fullName}`,
        source: 'github',
        summary: description,
        score: stars,
        metadata: {
          language: lang,
          stars,
        },
      });
    }
  }
  
  return repos;
}
