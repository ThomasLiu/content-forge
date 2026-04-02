// 封面图生成器 - 支持 MiniMax DALL-E 风格图像生成
import { fetch } from '../utils/fetch';

export interface ImageGenerationResult {
  imageUrl?: string;   // 生成的图片URL
  base64?: string;     // 或 base64 编码的图片
  revisedPrompt?: string;
}

export interface ImageGenerator {
  generate(prompt: string, width?: number, height?: number): Promise<ImageGenerationResult>;
}

// MiniMax 图像生成 API
export class MiniMaxImageGenerator implements ImageGenerator {
  private apiKey: string;
  private baseURL: string;

  constructor(apiKey: string, baseURL: string = 'https://api.minimaxi.com/v1') {
    this.apiKey = apiKey;
    this.baseURL = baseURL;
  }

  async generate(
    prompt: string, 
    width: number = 1024, 
    height: number = 1024
  ): Promise<ImageGenerationResult> {
    try {
      const response = await fetch(`${this.baseURL}/image_generation`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify({
          model: 'MiniMax-Image-01',
          prompt,
          width,
          height,
          number: 1,
          response_format: 'url',  // 或 'base64'
        }),
      });

      if (!response.ok) {
        const error = await response.text();
        throw new Error(`MiniMax image generation failed: ${response.status} - ${error}`);
      }

      const data = await response.json();
      
      if (data.code !== 0 && data.code !== undefined) {
        throw new Error(`MiniMax API error: ${data.code} - ${data.msg}`);
      }

      // 解析响应
      const images = data.data?.images || [];
      if (images.length > 0) {
        return {
          imageUrl: images[0].url,
          base64: images[0].b64_json,
          revisedPrompt: images[0].revised_prompt,
        };
      }

      throw new Error('No image in response');
    } catch (error) {
      console.error('Image generation error:', error);
      // 如果 API 调用失败，返回占位图
      return this.generatePlaceholder(prompt);
    }
  }

  // 生成占位图（SVG 格式）
  private generatePlaceholder(prompt: string): ImageGenerationResult {
    const colors = ['#667eea', '#764ba2', '#f093fb', '#f5576c', '#4facfe', '#00f2fe'];
    const color = colors[prompt.length % colors.length];
    const title = prompt.substring(0, 50).replace(/[^a-zA-Z0-9\u4e00-\u9fa5]/g, ' ').trim();
    
    const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024">
        <defs>
          <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" style="stop-color:${color};stop-opacity:1" />
            <stop offset="100%" style="stop-color:#764ba2;stop-opacity:1" />
          </linearGradient>
        </defs>
        <rect width="100%" height="100%" fill="url(#bg)"/>
        <text x="50%" y="45%" text-anchor="middle" fill="white" font-size="48" font-weight="bold" font-family="system-ui, sans-serif">
          Content Forge
        </text>
        <text x="50%" y="55%" text-anchor="middle" fill="white" font-size="24" opacity="0.8" font-family="system-ui, sans-serif">
          ${title || 'AI Generated'}
        </text>
      </svg>
    `;
    
    const base64 = Buffer.from(svg).toString('base64');
    return {
      base64,
      revisedPrompt: prompt,
    };
  }
}

// DALL-E 风格图像生成（OpenAI）
export class DalleImageGenerator implements ImageGenerator {
  private apiKey: string;
  private baseURL: string;

  constructor(apiKey: string, baseURL: string = 'https://api.openai.com/v1') {
    this.apiKey = apiKey;
    this.baseURL = baseURL;
  }

  async generate(
    prompt: string, 
    width: number = 1024, 
    height: number = 1024
  ): Promise<ImageGenerationResult> {
    try {
      const response = await fetch(`${this.baseURL}/images/generations`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify({
          model: 'dall-e-3',
          prompt,
          n: 1,
          size: `${width}x${height}`,
          response_format: 'url',
        }),
      });

      if (!response.ok) {
        const error = await response.text();
        throw new Error(`DALL-E generation failed: ${response.status} - ${error}`);
      }

      const data = await response.json();
      return {
        imageUrl: data.data[0].url,
        revisedPrompt: data.data[0].revised_prompt,
      };
    } catch (error) {
      console.error('Image generation error:', error);
      return this.generatePlaceholder(prompt);
    }
  }

  private generatePlaceholder(prompt: string): ImageGenerationResult {
    return new MiniMaxImageGenerator('').generate(prompt).then(r => r) as Promise<ImageGenerationResult>;
  }
}

// 创建图像生成器实例
export function createImageGenerator(config: {
  provider: 'minimax' | 'dalle';
  apiKey: string;
  baseURL?: string;
}): ImageGenerator {
  switch (config.provider) {
    case 'minimax':
      return new MiniMaxImageGenerator(config.apiKey, config.baseURL);
    case 'dalle':
      return new DalleImageGenerator(config.apiKey, config.baseURL);
    default:
      throw new Error(`Unknown image provider: ${config.provider}`);
  }
}
