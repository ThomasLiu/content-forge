// Domain Entity: Topic
export interface Topic {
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

export interface TopicCreateInput {
  title: string;
  url: string;
  source: Topic['source'];
  summary: string;
}

export function createTopic(input: TopicCreateInput): Topic {
  return {
    id: crypto.randomUUID(),
    ...input,
    score: 0,
    insight: '',
    category: '',
    status: 'pending',
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}
