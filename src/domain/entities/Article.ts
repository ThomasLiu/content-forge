// Domain Entity: Article
export interface Article {
  id: string;
  topicId: string;
  title: string;
  content: string;      // Markdown
  html: string;         // WeChat HTML
  digest: string;        // 摘要
  coverPath?: string;
  status: 'draft' | 'published';
  createdAt: Date;
  updatedAt: Date;
}

export interface ArticleCreateInput {
  topicId: string;
  title: string;
  content: string;
  html: string;
  digest: string;
  coverPath?: string;
}

export function createArticle(input: ArticleCreateInput): Article {
  return {
    id: crypto.randomUUID(),
    ...input,
    status: 'draft',
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}
