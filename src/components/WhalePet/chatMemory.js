export const CHAT_KEY = 'sxq-whale-chat-v1';
export const SAVED_ROUNDS = 30;
export const NOTE_LIMIT = 600;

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
    const { rounds, notes } = JSON.parse(raw);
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
    return { history, notes: typeof notes === 'string' && !containsKey(notes) ? notes.slice(0, NOTE_LIMIT) : '' };
  } catch {
    return empty;
  }
}

// Save synchronously on completion, never while streaming or editing a draft.
export function saveChat(history, notes) {
  const next = { history: history.slice(-2 * SAVED_ROUNDS), notes };
  try {
    if (next.history.length || notes) {
      const rounds = [];
      for (let i = 0; i < next.history.length; i += 2) {
        rounds.push([next.history[i].content, next.history[i + 1].content]);
      }
      window.localStorage.setItem(CHAT_KEY, JSON.stringify({ rounds, notes }));
    } else {
      window.localStorage.removeItem(CHAT_KEY);
    }
    return next;
  } catch {
    return { ...next, unavailable: true };
  }
}
