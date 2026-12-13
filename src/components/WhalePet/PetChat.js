import React, { useEffect, useRef, useState } from 'react';
import { streamReply } from './deepseek';
import styles from './chat.module.css';

const icons = {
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

export default function PetChat({ open, onClose, onSpeaking, space, size }) {
  const [draft, setDraft] = useState('');
  const [history, setHistory] = useState([]);
  const [turn, setTurn] = useState(null);
  const [notice, setNotice] = useState('');
  const [setup, setSetup] = useState(false);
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
      setSetup(false);
      return;
    }
    pinned.current = true;
    (setup ? keyField : input).current?.focus({ preventScroll: true });
  }, [open, setup]);

  useEffect(() => () => {
    request.current?.abort();
    request.current = null;
    secret.current = '';
  }, []);

  useEffect(() => {
    if (pinned.current && log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [open, setup, history, turn, notice]);

  const forget = () => {
    secret.current = '';
    setConnected(false);
    setHistory([]);
    setNotice('');
    setDraft('');
    setSetup(false);
  };

  async function send() {
    const question = draft.trim();
    if (!question || request.current) return;
    if (/^sk-[a-z0-9_-]{12,}$/i.test(question)) {
      setDraft('');
      setNotice('请把密钥粘贴到上面的密钥栏。');
      setSetup(true);
      return;
    }
    if (!secret.current) {
      setSetup(true);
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
      });
      if (controller.signal.aborted) throw controller.signal.reason;
      setHistory([...history, user, { role: 'assistant', content: result.answer }].slice(-60));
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
          setSetup(true);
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
    setSetup(false);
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
        if (setup) setSetup(false);
        else onClose();
      }
    }}>
      <section aria-label="和 deepseek 对话" className={styles.panel} style={{
        ...anchor, left: space.left, width: space.width, maxHeight: available,
        '--tip': (size / 2 - space.left) + 'px',
      }} data-above={above}>
        <div className={styles.heading}>
          <strong>deepseek</strong>
          {history.length > 0 && !setup &&
            <button type="button" aria-label="清空对话" title="清空对话" disabled={!!turn}
              onClick={() => { setHistory([]); setNotice(''); input.current.focus(); }}><Icon name="clear" /></button>}
          <button type="button" title="设置 API Key" aria-label="设置 API Key" aria-expanded={setup}
            disabled={!!turn} onClick={() => setSetup(!setup)}><Icon name="key" /></button>
          <button type="button" aria-label="收起对话" title="收起对话" onClick={onClose}><Icon name="close" /></button>
        </div>
        {setup ? (
          <form className={styles.setup} onSubmit={applyKey} autoComplete="off">
            <label>DeepSeek API Key
              <input type="password" ref={keyField} autoComplete="off" spellCheck={false}
                required placeholder={connected ? '输入新密钥' : '粘贴你的密钥'} />
            </label>
            <p>直接连接 DeepSeek，按你的账户计费。密钥仅供当前页面使用，刷新即清除。</p>
            {notice && <p role="alert" className={styles.notice}>{notice}</p>}
            <div className={styles.actions}>
              {connected
                ? <button type="button" onClick={forget}>清除密钥和对话</button>
                : <a href="https://platform.deepseek.com/api_keys" target="_blank" rel="noopener noreferrer">获取密钥 ↗</a>}
              <button type="submit">{draft.trim() ? '连接并发送' : '使用密钥'}</button>
            </div>
          </form>
        ) : (
          <div className={styles.messages} ref={log} role="log" aria-label="聊天记录"
            onScroll={({ currentTarget: el }) => { pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight < 32; }}>
            {!history.length && !turn && (
              <div className={styles.welcome}>
                <p>我在呢，今天想聊点什么？</p>
                {!connected && <button type="button" onClick={() => setSetup(true)}>首次聊天，先设置 API Key ↗</button>}
              </div>
            )}
            {history.map(({ role, content }, index) => <p key={index} className={styles[role]}>{content}</p>)}
            {turn && <>
              <p className={styles.user}>{turn.question}</p>
              <p className={styles.assistant}>{turn.answer || <span className={styles.typing} aria-label="正在等待回复"><i /><i /><i /></span>}</p>
            </>}
            {notice && <p className={styles.notice} role="alert">{notice}</p>}
          </div>
        )}
      </section>
      <form className={styles.composer} style={{ width: space.width, left: space.left, top: size - 19, '--tip': (size / 2 - space.left) + 'px' }}
        onSubmit={event => { event.preventDefault(); if (!turn && !setup) send(); }}>
        <input aria-label="给 deepseek 发消息" ref={input} placeholder="和 deepseek 聊聊…" value={draft}
          maxLength={2000} autoComplete="off" readOnly={!!turn} onChange={e => setDraft(e.target.value)}
          onFocus={() => { if (setup) setSetup(false); }}
          onKeyDown={e => {
            if (e.key === 'Enter' && (e.nativeEvent.isComposing || e.keyCode === 229)) e.preventDefault();
          }} />
        {turn
          ? <button key="stop" type="button" aria-label="停止回复" onClick={() => request.current?.abort()}><Icon name="stop" /></button>
          : <button key="send" type="submit" aria-label="发送消息" disabled={!draft.trim() || setup}><Icon name="send" /></button>}
      </form>
    </div>
  );
}
