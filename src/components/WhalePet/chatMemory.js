export const CHAT_KEY = 'sxq-whale-chat-v1';
export const SAVED_ROUNDS = 30;
export const NOTE_LIMIT = 600;

// Logged-in conversations stay in memory. Guest records are never automatically
// assigned to the next person who enters a key on this computer.
let activeChat;
export function setActiveChat(value) {
  activeChat = value;
}

// Invitations are local. Never quote the transcript or call the API in the background.
export function invitation(kind, index = 0) {
  if (!activeChat) return null;
  const { agent, notes, history } = activeChat;
  if (!agent) return null;
  const name = notes.match(/^(?:称呼[：:]|我叫|叫我)[ \t]*([\p{L}\p{N}_· -]{1,16})(?:[，。！,]|$)/mu)?.[1].trim();
  const subject = notes.match(/^学习方向：([\p{L}\p{N} +#./-]{1,20})$/mu)?.[1].trim();
  const hello = name ? name + '，' : '';
  if (kind === 'welcome') {
    if (!history.length) return name ? { text: hello + '回来啦！今天想聊点什么？' } : null;
    return {
      text: hello + '回来啦！要接着上次的话题聊吗？',
      label: '接着聊',
      draft: '我们上次聊到哪儿了？带我接着往下聊吧。',
    };
  }
  if (!subject && !history.length) return null;
  const topic = subject || '上次聊的内容';
  return index % 2 === 0 ? {
    text: hello + '想做一道关于' + topic + '的小测验吗？',
    label: '考考我',
    draft: '请围绕' + topic + '出一道小测验，等我回答后再讲解。',
  } : {
    text: hello + '要不要一起复习一下' + topic + '？',
    label: '一起复习',
    draft: '帮我用一个实际例子复习' + topic + '，然后问我一个问题。',
  };
}

export function containsKey(text, secret) {
  return /sk-[a-z0-9_-]{12,}/i.test(text) || Boolean(secret && text.includes(secret));
}

// Only complete question/reply pairs are persisted. Rebuild the roles when
// reading so a browser storage entry can never supply a system message.
export function loadChat() {
  const empty = { history: [], notes: '' };
  let raw;
  try {
    raw = window.localStorage.getItem(CHAT_KEY);
  } catch {
    return { ...empty, unavailable: true };
  }
  if (!raw) return empty;
  try {
    return decodeChat(raw);
  } catch {
    return empty;
  }
}

export function decodeChat(raw) {
  const { rounds, notes, agent } = JSON.parse(raw);
  const history = [];
  if (Array.isArray(rounds)) {
    for (const pair of rounds.slice(-SAVED_ROUNDS)) {
      if (!Array.isArray(pair) || pair.length !== 2) continue;
      const [question, answer] = pair;
      if (!pair.every(text => typeof text === 'string' && text.trim() && !containsKey(text))) continue;
      if (question.length > 2000 || answer.length > 16000) continue;
      history.push({ role: 'user', content: question }, { role: 'assistant', content: answer });
    }
  }
  return { history, agent: agent === true, notes: typeof notes === 'string' && !containsKey(notes) ? notes.slice(0, NOTE_LIMIT) : '' };
}

export function encodeChat({ history, notes, agent }) {
  const rounds = [];
  for (let i = 0; i < history.length; i += 2) {
    rounds.push([history[i].content, history[i + 1].content]);
  }
  return JSON.stringify({ rounds, notes, agent: agent || undefined });
}

// Save synchronously on completion, never while streaming or editing a draft.
export function saveChat(history, notes, agent = false) {
  const next = { history: history.slice(-2 * SAVED_ROUNDS), notes, agent };
  try {
    if (next.history.length || notes || agent) {
      window.localStorage.setItem(CHAT_KEY, encodeChat(next));
    } else {
      window.localStorage.removeItem(CHAT_KEY);
    }
    return next;
  } catch {
    return { ...next, unavailable: true };
  }
}
