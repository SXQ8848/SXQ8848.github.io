const SYSTEM = {
  role: 'system',
  content: '你叫 deepseek，是一只住在 SXQ 知识库的蓝色小鲸鱼。和读者像朋友一样自然聊天，默认用简短中文，按需详细解释问题。气泡里使用纯文本。你只能看到这段对话，不能看到读者的屏幕或文章。',
};

const errors = {
  400: '这条消息没能发送，请缩短后再试。',
  401: '密钥未通过验证，请检查后重新输入。',
  402: 'DeepSeek 账户余额不足，请在开放平台查看余额。',
  403: '当前密钥没有访问权限，请检查账户设置。',
  429: '请求太频繁了，稍等一下再试。',
};

export async function streamReply(key, messages, signal, onContent) {
  const response = await fetch('https://api.deepseek.com/chat/completions', {
    method: 'POST',
    credentials: 'omit',
    redirect: 'error',
    referrerPolicy: 'no-referrer',
    headers: {
      Authorization: 'Bearer ' + key,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'deepseek-flash',
      messages: [SYSTEM, ...messages.slice(-13)],
      thinking: { type: 'disabled' },
      max_tokens: 1200,
      stream: true,
    }),
    signal,
  });
  if (!response.ok) {
    const error = new Error(errors[response.status] || 'DeepSeek 暂时无法回复，请稍后再试。');
    error.status = response.status;
    throw error;
  }

  // SSE lines and even individual Chinese characters can span network chunks.
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let pending = '';
  let answer = '';
  let finish;
  try {
    while (true) {
      const { value, done } = await reader.read();
      pending += decoder.decode(value, { stream: !done });
      const lines = pending.split('\n');
      pending = done ? '' : lines.pop();
      for (const line of lines) {
        if (!line.startsWith('data:')) continue;
        const data = line.slice(5).trim();
        if (!data) continue;
        if (data === '[DONE]') {
          if (!answer.trim() || (finish && !['stop', 'length'].includes(finish))) {
            throw new Error('这次没有收到完整回复，请重新发送。');
          }
          return { answer, truncated: finish === 'length' };
        }
        const event = JSON.parse(data);
        if (event.error) throw new Error('回复中断了，请稍后重试。');
        const choice = event.choices?.[0];
        if (choice?.finish_reason) finish = choice.finish_reason;
        if (choice?.delta?.content) {
          answer += choice.delta.content;
          onContent(answer);
        }
      }
      if (done) throw new Error('连接提前断开，请重新发送。');
    }
  } finally {
    reader.cancel().catch(() => {});
  }
}
