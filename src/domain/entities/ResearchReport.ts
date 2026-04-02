// Domain Entity: ResearchReport
export interface ResearchSource {
  title: string;
  url: string;
  content: string;
}

export interface ResearchReport {
  id: string;
  topicId: string;
  keywords: string[];
  sources: ResearchSource[];
  report: string;        // 结构化报告
  createdAt: Date;
}

export interface ResearchReportCreateInput {
  topicId: string;
  keywords: string[];
  sources: ResearchSource[];
  report: string;
}

export function createResearchReport(input: ResearchReportCreateInput): ResearchReport {
  return {
    id: crypto.randomUUID(),
    ...input,
    createdAt: new Date(),
  };
}
