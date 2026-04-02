// Configuration Management
import { readFileSync } from 'fs';
import { join } from 'path';
import { parse as parseYAML } from 'yaml';

export interface LLMProviderConfig {
  provider: 'anthropic' | 'openai' | 'minimax';
  apiKey: string;
  model: string;
  baseURL?: string;
}

export interface DataSourceConfig {
  hackernews: {
    enabled: boolean;
    topN: number;
  };
  github: {
    enabled: boolean;
    languages: string[];
  };
  rss: {
    enabled: boolean;
    feeds: string[];
  };
}

export interface Config {
  llm: LLMProviderConfig;
  sources: DataSourceConfig;
  database: {
    path: string;
  };
  output: {
    dir: string;
  };
}

const DEFAULT_CONFIG: Config = {
  llm: {
    provider: 'anthropic',
    apiKey: process.env.LLM_API_KEY || '',
    model: 'claude-3-5-sonnet-20241022',
  },
  sources: {
    hackernews: {
      enabled: true,
      topN: 10,
    },
    github: {
      enabled: true,
      languages: ['python', 'typescript', 'go', 'rust'],
    },
    rss: {
      enabled: true,
      feeds: [
        'https://36kr.com/feed',
        'https://www.infoq.com/feed/',
      ],
    },
  },
  database: {
    path: './data/content-forge.db',
  },
  output: {
    dir: './output',
  },
};

let cachedConfig: Config | null = null;

export function loadConfig(configPath?: string): Config {
  if (cachedConfig) {
    return cachedConfig;
  }
  
  let config = { ...DEFAULT_CONFIG };
  
  if (configPath && existsSync(configPath)) {
    const content = readFileSync(configPath, 'utf-8');
    const loaded = configPath.endsWith('.yaml') || configPath.endsWith('.yml')
      ? parseYAML(content)
      : JSON.parse(content);
    
    config = mergeConfig(DEFAULT_CONFIG, loaded);
  } else {
    // 尝试从默认位置加载
    const defaultPaths = [
      './config.yaml',
      './config.yml',
      './config.json',
      join(process.env.HOME || '', '.content-forge.yaml'),
    ];
    
    for (const p of defaultPaths) {
      if (existsSync(p)) {
        const content = readFileSync(p, 'utf-8');
        const loaded = p.endsWith('.yaml') || p.endsWith('.yml')
          ? parseYAML(content)
          : JSON.parse(content);
        config = mergeConfig(DEFAULT_CONFIG, loaded);
        break;
      }
    }
  }
  
  // 从环境变量覆盖
  if (process.env.LLM_API_KEY) {
    config.llm.apiKey = process.env.LLM_API_KEY;
  }
  if (process.env.LLM_PROVIDER) {
    config.llm.provider = process.env.LLM_PROVIDER as Config['llm']['provider'];
  }
  
  cachedConfig = config;
  return config;
}

function mergeConfig(base: Config, override: Partial<Config>): Config {
  return {
    llm: { ...base.llm, ...override.llm },
    sources: {
      hackernews: { ...base.sources.hackernews, ...override.sources?.hackernews },
      github: { ...base.sources.github, ...override.sources?.github },
      rss: { ...base.sources.rss, ...override.sources?.rss },
    },
    database: { ...base.database, ...override.database },
    output: { ...base.output, ...override.output },
  };
}

function existsSync(path: string): boolean {
  try {
    const { existsSync } = require('fs');
    return existsSync(path);
  } catch {
    return false;
  }
}

export function resetConfigCache(): void {
  cachedConfig = null;
}
