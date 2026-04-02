// HackerNews 采集器 - 通过 Firebase API 并发拉取
import { fetch } from '../utils/fetch';

const HN_API_BASE = 'https://hacker-news.firebaseio.com/v0';

export interface HNItem {
  id: number;
  title: string;
  url?: string;
  score: number;
  by: string;
  time: number;
  descendants?: number;
  type: string;
}

export interface CollectedItem {
  title: string;
  url: string;
  source: 'hackernews';
  summary: string;
  score: number;
  metadata: {
    author: string;
    comments: number;
  };
}

async function fetchItem(id: number): Promise<HNItem | null> {
  try {
    const response = await fetch(`${HN_API_BASE}/v0/item/${id}.json`);
    if (!response.ok) return null;
    return await response.json();
  } catch {
    return null;
  }
}

export async function fetchTopStories(topN: number = 10): Promise<CollectedItem[]> {
  // 获取 Top N 故事 ID 列表
  const response = await fetch(`${HN_API_BASE}/v0/topstories.json`);
  if (!response.ok) {
    throw new Error(`Failed to fetch HN top stories: ${response.status}`);
  }
  const storyIds: number[] = await response.json();
  const topIds = storyIds.slice(0, topN);
  
  // 并发获取每个故事的详情
  const items = await Promise.all(
    topIds.map(id => fetchItem(id))
  );
  
  // 转换为标准格式
  return items
    .filter((item): item is HNItem => item !== null && item.type === 'story')
    .map(item => ({
      title: item.title,
      url: item.url || `https://news.ycombinator.com/item?id=${item.id}`,
      source: 'hackernews' as const,
      summary: '',  // HN 不提供描述，我们留空让 LLM 补充
      score: item.score,
      metadata: {
        author: item.by,
        comments: item.descendants || 0,
      },
    }));
}

// 获取单个故事的详情
export async function fetchStoryById(id: number): Promise<HNItem | null> {
  return fetchItem(id);
}
