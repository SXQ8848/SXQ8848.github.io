import React, { useEffect, useRef, useState } from 'react';
import { CONTEXT_ROUNDS, streamReply } from './deepseek';
import { CHAT_KEY, NOTE_LIMIT, SAVED_ROUNDS, containsKey, loadChat, saveChat } from './chatMemory';
import styles from './chat.module.css';

const icons = {
  memory: 'M5 4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v18l-7-5-7 5Z',
  key: 'M13 6a5 5 0 1 1 2 8l-3 3H9v3H5v-4l7-7a5 5 0 0 1 1-3ZM17 8h.01',
  close: 'M6 6l12 12M18 6 6 18',
  clear: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5m4-5v5',
  send: 'M5 11l7-7 7 7M12 4v16',
  stop: 'M7 7h10v10H7Z',
};

function Icon({ name }) {
  return <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill={name === 'stop' ? 'currentColor' : 'none'}
    stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d={icons[name]} />
  </svg>;
}

function MemoryEditor({ notes, rounds, onSave, onClear }) {
  const [text, setText] = useState(notes);
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState('');
  return (
    <form className={styles.setup} onSubmit={event => {
      event.preventDefault();
      if (!confirm) setError(onSave(text.trim()));
    }}>
      <label>长期记忆 <span className={styles.count}>{text.length} / {NOTE_LIMIT}</span>
        <textarea rows={3} maxLength={NOTE_LIMIT} value={text} autoComplete="off"
          placeholder="比如，叫我小徐。讲电路时请举个实际例子。"
          onChange={event => { setText(event.target.value); setError(''); setConfirm(false); }} />
      </label>
      <p>也可以发“记住：我叫小徐”来添加记忆。</p>
      <p>本浏览器已存 {rounds} 轮对话，最多保留 {SAVED_ROUNDS} 轮。续聊会将长期记忆和最近 {CONTEXT_ROUNDS} 轮发给 DeepSeek。</p>
      {error && <p className={styles.notice} role="alert">{error}</p>}
      {confirm && <p className={styles.notice} role="alert">确定删除此浏览器里的长期记忆和聊天记录吗？</p>}
      <div className={styles.actions}>
        {confirm ? <>
          <button type="button" onClick={() => setConfirm(false)}>取消</button>
          <button type="button" className={styles.delete} onClick={onClear}>确定删除</button>
        </> : <>
          <button type="button" disabled={!rounds && !notes} onClick={() => setConfirm(true)}>清空全部记忆</button>
          <button type="submit">保存记忆</button>
        </>}
      </div>
    </form>
  );
}

export default function PetChat({ open, onClose, onSpeaking, space, size }) {
  const [draft, setDraft] = useState('');
  const [chat, setChat] = useState(loadChat);
  const { history, notes, unavailable } = chat;
  const [turn, setTurn] = useState(null);
  const [notice, setNotice] = useState('');
  const [panel, setPanel] = useState('chat');
  const setup = panel === 'key';
  const editing = panel === 'memory';
  const [feedback, setFeedback] = useState('');
  const [connected, setConnected] = useState(false);
  const secret = useRef('');
  const request = useRef(null);
  const input = useRef(null);
  const keyField = useRef(null);
  const log = useRef(null);
  const pinned = useRef(true);

  useEffect(() => {
    if (!open) {
      request.current?.abort();
      setPanel('chat');
      return;
    }
    pinned.current = true;
    if (!editing) (setup ? keyField : input).current?.focus({ preventScroll: true });
  }, [open, setup, editing]);

  useEffect(() => {
    function sync(event) {
      if (event.key !== CHAT_KEY && event.key !== null) return;
      // A reply started before another tab cleared the chat must not restore it.
      request.current?.abort();
      setChat(loadChat());
      setFeedback('');
      setNotice('');
      setPanel(prev => prev === 'memory' ? 'chat' : prev);
    }
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  useEffect(() => () => {
    request.current?.abort();
    request.current = null;
    secret.current = '';
  }, []);

  useEffect(() => {
    if (pinned.current && log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [open, panel, history, turn, notice, feedback]);

  function updateChat(messages, memory, confirmation = '') {
    const next = saveChat(messages, memory);
    setChat(next);
    setNotice('');
    setFeedback(next.unavailable ? '' : confirmation);
    setPanel('chat');
  }

  function saveNotes(value) {
    if (containsKey(value, secret.current)) return '请不要把密钥写进长期记忆。';
    updateChat(history, value, value ? '长期记忆已保存。' : '长期记忆已清空。');
    return '';
  }

  function forget() {
    secret.current = '';
    setConnected(false);
    setDraft('');
    updateChat([], '');
  }

  async function send() {
    const question = draft.trim();
    if (!question || request.current) return;
    setFeedback('');
    if (containsKey(question, secret.current)) {
      setDraft('');
      setNotice('请把密钥粘贴到上面的密钥栏。');
      setPanel('key');
      return;
    }
    // Explicit memory commands are local edits, not paid API requests.
    const remember = question.match(/^(?:请)?记住\s*[:：]\s*(.+)$/);
    if (remember) {
      const item = remember[1].trim();
      const value = notes.split('\n').includes(item) ? notes : [notes, item].filter(Boolean).join('\n');
      if (value.length > NOTE_LIMIT) {
        setNotice('长期记忆放不下这条内容了，请在“记忆”里整理一下。');
        return;
      }
      pinned.current = true;
      updateChat(history, value, '已记住“' + item + '”');
      setDraft('');
      return;
    }
    if (!secret.current) {
      setPanel('key');
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    const timeout = setTimeout(() => controller.abort('timeout'), 60000);
    const user = { role: 'user', content: question };
    pinned.current = true;
    setNotice('');
    setTurn({ question, answer: '' });
    setDraft('');
    let speaking = false;
    try {
      const result = await streamReply(secret.current, [...history, user], controller.signal, answer => {
        if (controller.signal.aborted) return;
        setTurn({ question, answer });
        if (!speaking) onSpeaking(true);
        speaking = true;
      }, notes);
      if (controller.signal.aborted) throw controller.signal.reason;
      const answer = containsKey(result.answer, secret.current) ? '回复中包含密钥，已隐藏。' : result.answer;
      updateChat([...history, user, { role: 'assistant', content: answer }], notes);
      if (result.truncated) setNotice('本次回复达到长度上限，可以发“继续”。');
    } catch (error) {
      if (request.current !== controller) return;
      setDraft(question);
      if (controller.signal.aborted) {
        if (controller.signal.reason === 'timeout') setNotice('等待超时，请再试一次。');
      } else {
        if (error.status === 401) {
          secret.current = '';
          setConnected(false);
          setPanel('key');
        }
        const networkError = error instanceof TypeError || error instanceof SyntaxError;
        setNotice(networkError ? '暂时连不上 DeepSeek，请检查网络后重试。' : error.message);
      }
    } finally {
      clearTimeout(timeout);
      if (request.current === controller) {
        request.current = null;
        setTurn(null);
        onSpeaking(false);
      }
    }
  }

  function applyKey(event) {
    event.preventDefault();
    const value = keyField.current.value.trim();
    if (!value || /[^!-~]/.test(value)) {
      setNotice('请粘贴完整的 API Key。');
      return;
    }
    secret.current = value;
    keyField.current.value = '';
    setConnected(true);
    setPanel('chat');
    setNotice('');
    if (draft.trim()) send();
  }

  if (!open) return null;
  const above = space.above >= 206 || space.above > space.below;
  const available = above ? space.above : space.below;
  const anchor = above ? { bottom: size + 8 } : { top: size + 32 };

  return (
    <div className={styles.chat} onKeyDown={event => {
      if (event.key === 'Escape' && !event.nativeEvent.isComposing) {
        event.stopPropagation();
        if (panel !== 'chat') setPanel('chat');
        else onClose();
      }
    }}>
      <section aria-label="和 deepseek 对话" className={styles.panel} style={{
        ...anchor, left: space.left, width: space.width, maxHeight: available,
        '--tip': (size / 2 - space.left) + 'px',
      }} data-above={above}>
        <div className={styles.heading}>
          <strong>deepseek</strong>
          <button type="button" className={styles.memory} aria-label="管理记忆" title="管理记忆" aria-expanded={editing}
            disabled={!!turn} onClick={() => setPanel(editing ? 'chat' : 'memory')}>
            <Icon name="memory" />记忆
          </button>
          {history.length > 0 && panel === 'chat' &&
            <button type="button" aria-label="清空对话" title="清空对话，保留长期记忆" disabled={!!turn}
              onClick={() => { updateChat([], notes, notes ? '对话已清空，长期记忆已保留。' : '对话已清空。'); input.current.focus(); }}>
              <Icon name="clear" />
            </button>}
          <button type="button" title="设置 API Key" aria-label="设置 API Key" aria-expanded={setup}
            disabled={!!turn} onClick={() => setPanel(setup ? 'chat' : 'key')}><Icon name="key" /></button>
          <button type="button" aria-label="收起对话" title="收起对话" onClick={onClose}><Icon name="close" /></button>
        </div>
        {editing ? (
          <MemoryEditor notes={notes} rounds={history.length / 2} onSave={saveNotes}
            onClear={() => { setDraft(''); updateChat([], '', '对话和长期记忆已清空。'); }} />
        ) : setup ? (
          <form className={styles.setup} onSubmit={applyKey} autoComplete="off">
            <label>DeepSeek API Key
              <input type="password" ref={keyField} autoComplete="off" spellCheck={false}
                required placeholder={connected ? '输入新密钥' : '粘贴你的密钥'} />
            </label>
            <p>直接连接 DeepSeek，按你的账户计费。密钥刷新即清除。</p>
            <p>对话保存在此浏览器，共用设备的人也能看到。续聊会发送长期记忆和最近 {CONTEXT_ROUNDS} 轮对话。</p>
            {notice && <p role="alert" className={styles.notice}>{notice}</p>}
            <div className={styles.actions}>
              {connected
                ? <button type="button" onClick={forget}>{notes ? '清除密钥和全部记忆' : '清除密钥和对话'}</button>
                : <a href="https://platform.deepseek.com/api_keys" target="_blank" rel="noopener noreferrer">获取密钥 ↗</a>}
              <button type="submit">{draft.trim() ? '连接并发送' : '使用密钥'}</button>
            </div>
          </form>
        ) : (
          <div className={styles.messages} ref={log} role="log" aria-label="聊天记录"
            onScroll={({ currentTarget: el }) => { pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight < 32; }}>
            {!history.length && !turn && (
              <div className={styles.welcome}>
                <p>{notes ? '你的长期记忆还在，今天想聊点什么？' : '我在呢，今天想聊点什么？'}</p>
                {!connected && <button type="button" onClick={() => setPanel('key')}>设置 API Key 开始聊天 ↗</button>}
              </div>
            )}
            {history.map(({ role, content }, index) => <p key={index} className={styles[role]}>{content}</p>)}
            {turn && <>
              <p className={styles.user}>{turn.question}</p>
              <p className={styles.assistant}>{turn.answer || <span className={styles.typing} aria-label="正在等待回复"><i /><i /><i /></span>}</p>
            </>}
            {history.length > 0 && !connected && !turn &&
              <div className={styles.resume}>
                <span>已恢复 {history.length / 2} 轮对话</span>
                <button type="button" onClick={() => setPanel('key')}>连接后续聊</button>
              </div>}
            {feedback && <p className={styles.feedback} role="status">{feedback}</p>}
            {unavailable && <p className={styles.notice} role="alert">浏览器存储不可用，更改仅在当前页面生效。</p>}
            {notice && <p className={styles.notice} role="alert">{notice}</p>}
          </div>
        )}
      </section>
      <form className={styles.composer} style={{ width: space.width, left: space.left, top: size - 19, '--tip': (size / 2 - space.left) + 'px' }}
        onSubmit={event => { event.preventDefault(); if (!turn && panel === 'chat') send(); }}>
        <input aria-label="给 deepseek 发消息" ref={input} placeholder="和 deepseek 聊聊…" value={draft}
          maxLength={2000} autoComplete="off" readOnly={!!turn} onChange={e => setDraft(e.target.value)}
          onFocus={() => setPanel('chat')}
          onKeyDown={e => {
            if (e.key === 'Enter' && (e.nativeEvent.isComposing || e.keyCode === 229)) e.preventDefault();
          }} />
        {turn
          ? <button key="stop" type="button" aria-label="停止回复" onClick={() => request.current?.abort()}><Icon name="stop" /></button>
          : <button key="send" type="submit" aria-label="发送消息" disabled={!draft.trim() || panel !== 'chat'}><Icon name="send" /></button>}
      </form>
    </div>
  );
}
