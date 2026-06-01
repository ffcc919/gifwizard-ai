/**
 * Gemini AI 服务 - 用于生成视频帧的智能标题
 * 支持重试逻辑和更好的错误处理
 */

const API_KEY = import.meta.env.VITE_GEMINI_API_KEY || '';
const API_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/models';
const DEFAULT_MODEL = 'gemini-1.5-flash';
const FALLBACK_MODEL = 'gemini-1.5-flash-8b'; // 备用模型

interface GeminiResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{
        text?: string;
      }>;
    };
    finishReason?: string;
  }>;
  error?: {
    message: string;
    code?: number;
    status?: string;
  };
  promptFeedback?: {
    blockReason?: string;
  };
}

// 错误类型分类
const isRetryableError = (status: number, errorMessage?: string): boolean => {
  // 可重试的错误：服务器错误、频率限制、临时性问题
  if (status >= 500 && status < 600) return true;
  if (status === 429) return true; // Rate limit
  if (status === 503) return true; // Service unavailable
  if (errorMessage?.includes('RESOURCE_EXHAUSTED')) return true;
  if (errorMessage?.includes('UNAVAILABLE')) return true;
  return false;
};

// 指数退避延迟
const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

/**
 * 使用 Gemini AI 分析图像并生成简短的描述性标题
 * @param imageBase64 - JPEG 图像的 base64 编码（不含 data URL 前缀）
 * @param options - 可选配置
 * @returns 生成的标题字符串
 */
export async function generateAiCaption(
  imageBase64: string,
  options?: { maxRetries?: number; signal?: AbortSignal }
): Promise<string> {
  if (!API_KEY) {
    throw new Error('Gemini API Key 未配置，请在 .env.local 文件中设置 VITE_GEMINI_API_KEY');
  }

  const maxRetries = options?.maxRetries ?? 3;
  let lastError: Error | null = null;

  // 尝试主模型，失败后尝试备用模型
  const modelsToTry = [DEFAULT_MODEL, FALLBACK_MODEL];

  for (const model of modelsToTry) {
    for (let attempt = 0; attempt < maxRetries; attempt++) {
      try {
        // 检查是否已取消
        if (options?.signal?.aborted) {
          throw new Error('请求已取消');
        }

        const result = await callGeminiApi(model, imageBase64, options?.signal);
        return result;
      } catch (error: any) {
        lastError = error;

        // 如果是不可重试的错误，直接尝试下一个模型
        if (error.status && !isRetryableError(error.status, error.message)) {
          console.warn(`模型 ${model} 返回不可重试错误，尝试下一个模型`);
          break;
        }

        // 如果还有重试机会，等待后重试
        if (attempt < maxRetries - 1) {
          const waitTime = Math.min(1000 * Math.pow(2, attempt), 8000); // 指数退避，最大8秒
          await delay(waitTime);
        }
      }
    }
  }

  // 所有尝试都失败
  throw lastError || new Error('生成标题失败，请稍后重试');
}

async function callGeminiApi(
  model: string,
  imageBase64: string,
  signal?: AbortSignal
): Promise<string> {
  const url = `${API_BASE_URL}/${model}:generateContent`;

  const requestBody = {
    contents: [
      {
        parts: [
          {
            text: '请用简短的英文短语（不超过5个单词，不要标点符号）描述这张图片的主要内容，用于作为 GIF 文件名。例如：cat-jumping-on-sofa 或 sunset-over-mountains。只返回文件名，不要其他内容。'
          },
          {
            inline_data: {
              mime_type: 'image/jpeg',
              data: imageBase64
            }
          }
        ]
      }
    ],
    generationConfig: {
      temperature: 0.7,
      maxOutputTokens: 50
    },
    safetySettings: [
      { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'BLOCK_ONLY_HIGH' },
      { category: 'HARM_CATEGORY_HATE_SPEECH', threshold: 'BLOCK_ONLY_HIGH' },
      { category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT', threshold: 'BLOCK_ONLY_HIGH' },
      { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_ONLY_HIGH' }
    ]
  };

  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': API_KEY // 使用 header 而非 query 参数，更安全
      },
      body: JSON.stringify(requestBody),
      signal
    });
  } catch (fetchError: any) {
    // 处理网络错误
    const error = new Error(`网络连接失败: ${fetchError.message}`);
    (error as any).status = 0;
    throw error;
  }

  if (!response.ok) {
    const errorText = await response.text();
    let errorMessage: string;
    let statusCode = response.status;

    // 解析错误信息，避免暴露 API Key
    try {
      const errorJson = JSON.parse(errorText);
      errorMessage = errorJson.error?.message || `HTTP ${statusCode}`;

      // 特殊错误处理
      if (statusCode === 400 && errorJson.error?.message?.includes('INVALID_ARGUMENT')) {
        errorMessage = '请求参数无效，请稍后重试';
      } else if (statusCode === 403) {
        errorMessage = 'API密钥无效或已过期';
      } else if (statusCode === 429) {
        errorMessage = '请求过于频繁，请稍后重试';
      } else if (statusCode >= 500) {
        errorMessage = '服务器暂时不可用，请稍后重试';
      }
    } catch {
      errorMessage = `HTTP ${statusCode}`;
    }

    const error = new Error(`API 请求失败: ${errorMessage}`);
    (error as any).status = statusCode;
    (error as any).originalMessage = errorText;
    throw error;
  }

  const data: GeminiResponse = await response.json();

  // 检查内容是否被阻止
  if (data.promptFeedback?.blockReason) {
    throw new Error(`内容被安全策略阻止: ${data.promptFeedback.blockReason}`);
  }

  if (data.error) {
    const error = new Error(data.error.message);
    (error as any).status = data.error.code;
    throw error;
  }

  // 检查响应是否完整
  const candidate = data.candidates?.[0];
  if (!candidate) {
    throw new Error('AI 未能生成有效响应');
  }

  if (candidate.finishReason && candidate.finishReason !== 'STOP') {
    console.warn(`AI 响应未正常完成: ${candidate.finishReason}`);
  }

  const text = candidate.content?.parts?.[0]?.text;
  if (!text) {
    throw new Error('AI 未能生成有效的标题');
  }

  // 清理并格式化标题
  const cleaned = text
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 50);

  return cleaned || 'video-clip';
}
