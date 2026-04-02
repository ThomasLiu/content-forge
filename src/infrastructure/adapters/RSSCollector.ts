// RSS 订阅源采集器
import { fetch } from '../utils/fetch';

export interface RSSItem {
  title: string;
  link: string;
  description?: string;
  pubDate?: string;
}

export interface CollectedItem {
  title: string;
  url: string;
  source: 'rss';
  summary: string;
  score: 0;  // RSS 没有评分
  metadata: {
    pubDate?: string;
  };
}

export async function fetchRSSFeed(feedUrl: string): Promise<RSSItem[]> {
  const response = await fetch(feedUrl);
  
  if (!response.ok) {
    throw new Error(`RSS fetch failed for ${feedUrl}: ${response.status}`);
  }
  
  const xml = await response.text();
  return parseRSS(xml);
}

export async function fetchMultipleRSS(feeds: string[]): Promise<CollectedItem[]> {
  const results = await Promise.allSettled(
    feeds.map(url => fetchRSSFeed(url).then(items => ({ url, items })))
  );
  
  const allItems: CollectedItem[] = [];
  
  for (const result of results) {
    if (result.status === 'fulfilled') {
      const { items } = result.value;
      allItems.push(
        ...items.map(item => ({
          title: item.title,
          url: item.link,
          source: 'rss' as const,
          summary: stripHTML(item.description || ''),
          score: 0 as const,
          metadata: {
            pubDate: item.pubDate,
          },
        }))
      );
    }
  }
  
  return allItems;
}

function parseRSS(xml: string): RSSItem[] {
  const items: RSSItem[] = [];
  
  // 尝试解析 RSS 2.0
  const itemRegex = /<item>([\s\S]*?)<\/item>/g;
  let match;
  
  while ((match = itemRegex.exec(xml)) !== null) {
    const itemXml = match[1];
    
    const title = extractTag(itemXml, 'title');
    const link = extractTag(itemXml, 'link');
    const description = extractTag(itemXml, 'description');
    const pubDate = extractTag(itemXml, 'pubDate');
    
    if (title && link) {
      items.push({ title, link, description, pubDate });
    }
  }
  
  // 尝试解析 Atom
  if (items.length === 0) {
    const entryRegex = /<entry>([\s\S]*?)<\/entry>/g;
    let match;
    
    while ((match = entryRegex.exec(xml)) !== null) {
      const entryXml = match[1];
      
      const title = extractTag(entryXml, 'title');
      const linkMatch = entryXml.match(/<link[^>]*href="([^"]+)"[^>]*>/);
      const link = linkMatch ? linkMatch[1] : '';
      const summary = extractTag(entryXml, 'summary') || extractTag(entryXml, 'content');
      const pubDate = extractTag(entryXml, 'published') || extractTag(entryXml, 'updated');
      
      if (title && link) {
        items.push({ title, link, description: summary, pubDate });
      }
    }
  }
  
  return items;
}

function extractTag(xml: string, tag: string): string {
  // 尝试多种匹配方式
  const patterns = [
    new RegExp(`<${tag}><!\[CDATA\[([\s\S]*?)\]\]><\/${tag}>`),
    new RegExp(`<${tag}>([\s\S]*?)<\/${tag}>`),
  ];
  
  for (const pattern of patterns) {
    const match = xml.match(pattern);
    if (match) {
      return match[1].trim();
    }
  }
  
  return '';
}

function stripHTML(html: string): string {
  return html
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .trim();
}
