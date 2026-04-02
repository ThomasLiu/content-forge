// Fetch 工具 - 支持代理和超时
const DEFAULT_TIMEOUT = 15000;
const PROXY = process.env.HTTPS_PROXY || process.env.HTTP_PROXY;

interface FetchOptions extends RequestInit {
  timeout?: number;
  proxy?: boolean;
}

export async function fetch(url: string, options: FetchOptions = {}): Promise<Response> {
  const { timeout = DEFAULT_TIMEOUT, proxy = true, ...fetchOptions } = options;
  
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeout);
  
  try {
    const headers: Record<string, string> = {
      ...fetchOptions.headers,
    };
    
    // 设置默认 User-Agent
    if (!headers['User-Agent']) {
      headers['User-Agent'] = 'Content-Forge/1.0';
    }
    
    const response = await fetch(url, {
      ...fetchOptions,
      headers,
      signal: controller.signal,
    });
    
    clearTimeout(timeoutId);
    return response;
  } catch (error) {
    clearTimeout(timeoutId);
    throw error;
  }
}
