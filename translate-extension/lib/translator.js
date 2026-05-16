const DEEPSEEK_API_URL = 'https://api.deepseek.com/v1/chat/completions';
const SYSTEM_PROMPT = '你是一个专业的英译中翻译助手。将用户输入的英文翻译成简洁准确的中文。只返回翻译结果，不要解释。';

/**
 * 流式调用 DeepSeek API 进行翻译
 * @param {string} text - 待翻译的英文文本
 * @param {string} apiKey - DeepSeek API Key
 * @param {object} callbacks
 * @param {function(string)} callbacks.onChunk - 收到翻译片段
 * @param {function} callbacks.onDone - 翻译完成
 * @param {function(string)} callbacks.onError - 发生错误，参数为错误消息
 * @param {AbortSignal} callbacks.signal - 用于取消请求
 */
function isAbort(err) {
  return err && err.name === 'AbortError';
}

async function translateStream(text, apiKey, { onChunk, onDone, onError, signal }) {
  if (!text || !text.trim()) {
    onError('请输入待翻译的文本');
    return;
  }
  if (!apiKey) {
    onError('请先设置 API Key');
    return;
  }

  let response;
  try {
    response = await fetch(DEEPSEEK_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: 'deepseek-chat',
        stream: true,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: text }
        ]
      }),
      signal
    });
  } catch (err) {
    if (isAbort(err)) return;
    onError('网络连接失败，请稍后重试');
    return;
  }

  if (!response.ok) {
    if (response.status === 401) {
      onError('API Key 无效，请检查设置');
      return;
    }
    let errorMsg = `API 错误 (${response.status})`;
    try {
      const errBody = await response.text();
      const err = JSON.parse(errBody);
      if (err.error && err.error.message) {
        errorMsg = err.error.message;
      }
    } catch (e) { /* 使用默认错误信息 */ }
    onError(errorMsg);
    return;
  }

  if (!response.body) {
    onError('服务器返回了空响应');
    return;
  }

  try {
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || !trimmed.startsWith('data: ')) continue;

        const data = trimmed.slice(6);
        if (data === '[DONE]') {
          onDone();
          return;
        }

        try {
          const parsed = JSON.parse(data);
          const content = parsed.choices && parsed.choices[0] && parsed.choices[0].delta && parsed.choices[0].delta.content;
          if (content) {
            onChunk(content);
          }
        } catch (e) { /* 跳过无法解析的数据行 */ }
      }
    }

    onDone();
  } catch (err) {
    if (isAbort(err)) return;
    onError('翻译中断，请重试');
  }
}
