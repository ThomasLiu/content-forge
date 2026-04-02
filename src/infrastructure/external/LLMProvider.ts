// LLM Provider 接口抽象
export interface LLMMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface LLMResponse {
  content: string;
  usage?: {
    inputTokens: number;
    outputTokens: number;
  };
}

export interface LLMProvider {
  name: string;
  
  // 聊天补全
  chat(messages: LLMMessage[]): Promise<LLMResponse>;
  
  // 结构化输出（JSON）
  chatJSON<T>(messages: LLMMessage[]): Promise<T>;
}

// Provider 配置
export interface LLMConfig {
  provider: 'anthropic' | 'openai' | 'minimax';
  apiKey: string;
  model: string;
  baseURL?: string;  // 支持代理
}

// 创建 Provider 实例
export async function createLLMProvider(config: LLMConfig): Promise<LLMProvider> {
  switch (config.provider) {
    case 'anthropic':
      return createClaudeProvider(config);
    case 'openai':
      return createOpenAIProvider(config);
    case 'minimax':
      return createMiniMaxProvider(config);
    default:
      throw new Error(`Unknown LLM provider: ${config.provider}`);
  }
}

// Anthropic Claude Provider
async function createClaudeProvider(config: LLMConfig): Promise<LLMProvider> {
  const { apiKey, model = 'claude-3-5-sonnet-20241022' } = config;
  
  return {
    name: 'Claude',
    
    async chat(messages: LLMMessage[]): Promise<LLMResponse> {
      const response = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01',
          'anthropic-dangerous-direct-browser-access': 'true',
        },
        body: JSON.stringify({
          model,
          max_tokens: 4096,
          messages: messages.filter(m => m.role !== 'system').map(m => ({
            role: m.role,
            content: m.content,
          })),
          system: messages.find(m => m.role === 'system')?.content,
        }),
      });
      
      if (!response.ok) {
        const error = await response.text();
        throw new Error(`Claude API error: ${response.status} - ${error}`);
      }
      
      const data = await response.json();
      return {
        content: data.content[0].text,
        usage: {
          inputTokens: data.usage.input_tokens,
          outputTokens: data.usage.output_tokens,
        },
      };
    },
    
    async chatJSON<T>(messages: LLMMessage[]): Promise<T> {
      const response = await this.chat(messages);
      // 尝试解析 JSON
      const jsonMatch = response.content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        return JSON.parse(jsonMatch[0]) as T;
      }
      throw new Error('No JSON found in response');
    },
  };
}

// OpenAI Provider
async function createOpenAIProvider(config: LLMConfig): Promise<LLMProvider> {
  const { apiKey, model = 'gpt-4o', baseURL } = config;
  const base = baseURL || 'https://api.openai.com/v1';
  
  return {
    name: 'OpenAI',
    
    async chat(messages: LLMMessage[]): Promise<LLMResponse> {
      const response = await fetch(`${base}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          messages,
          max_tokens: 4096,
        }),
      });
      
      if (!response.ok) {
        const error = await response.text();
        throw new Error(`OpenAI API error: ${response.status} - ${error}`);
      }
      
      const data = await response.json();
      return {
        content: data.choices[0].message.content,
        usage: {
          inputTokens: data.usage.prompt_tokens,
          outputTokens: data.usage.completion_tokens,
        },
      };
    },
    
    async chatJSON<T>(messages: LLMMessage[]): Promise<T> {
      const response = await this.chat(messages);
      const jsonMatch = response.content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        return JSON.parse(jsonMatch[0]) as T;
      }
      throw new Error('No JSON found in response');
    },
  };
}

// MiniMax Provider
async function createMiniMaxProvider(config: LLMConfig): Promise<LLMProvider> {
  const { apiKey, model = 'MiniMax-Text-01', baseURL } = config;
  const base = baseURL || 'https://api.minimax.chat/v1';
  
  return {
    name: 'MiniMax',
    
    async chat(messages: LLMMessage[]): Promise<LLMResponse> {
      const response = await fetch(`${base}/text/chatcompletion_v2`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          messages,
          max_tokens: 4096,
        }),
      });
      
      if (!response.ok) {
        const error = await response.text();
        throw new Error(`MiniMax API error: ${response.status} - ${error}`);
      }
      
      const data = await response.json();
      return {
        content: data.choices[0].message.content,
        usage: {
          inputTokens: data.usage.prompt_tokens,
          outputTokens: data.usage.completion_tokens,
        },
      };
    },
    
    async chatJSON<T>(messages: LLMMessage[]): Promise<T> {
      const response = await this.chat(messages);
      const jsonMatch = response.content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        return JSON.parse(jsonMatch[0]) as T;
      }
      throw new Error('No JSON found in response');
    },
  };
}
