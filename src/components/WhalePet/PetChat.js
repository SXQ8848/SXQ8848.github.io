import React, { useEffect, useRef, useState } from 'react';
import { CONTEXT_ROUNDS, streamReply } from './deepseek';
import { NOTE_LIMIT, SAVED_ROUNDS, containsKey, loadChat } from './chatMemory';
import { CLOUD_AVAILABLE, MEMORY_SITE } from './memoryVault';
import usePetAccount from './usePetAccount';
import { createWhaleAgent } from './whaleAgent';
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

function MemoryEditor({ notes, rounds, agent, onSave, onClear, cloud, onImport }) {
  const [text, setText] = useState(notes);
  const [enabled, setEnabled] = useState(agent);
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState('');
  return (
    <form className={styles.setup} onSubmit={event => {
      event.preventDefault();
      if (!confirm) setError(onSave(text.trim(), enabled));
    }}>
      <label className={styles.option}>
        <input type="checkbox" checked={enabled} onChange={e => { setEnabled(e.target.checked); setConfirm(false); }} />
        智能体模式
      </label>
      <p>自动记住称呼、学习方向和回答偏好，待机时会用称呼和学习主题跟你互动。可按需发送旧对话片段，使用工具时额外请求一次。</p>
      {onImport && <button className={styles.disconnect} type="button" onClick={onImport}>导入此浏览器里的旧版记忆</button>}
      <label>长期记忆 <span className={styles.count}>{text.length} / {NOTE_LIMIT}</span>
        <textarea rows={3} maxLength={NOTE_LIMIT} value={text} autoComplete="off"
          placeholder="比如，叫我小徐。讲电路时请举个实际例子。"
          onChange={event => { setText(event.target.value); setError(''); setConfirm(false); }} />
      </label>
      <p>已存 {rounds} 轮，最多 {SAVED_ROUNDS} 轮。续聊会发送长期记忆和最近 {CONTEXT_ROUNDS} 轮。也可直接发“记住：我叫小徐”。</p>
      {error && <p className={styles.notice} role="alert">{error}</p>}
      {confirm && <p className={styles.notice} role="alert">确定删除{cloud ? '这把密钥的云端' : '本机'}聊天记录、长期记忆和智能体设置吗？</p>}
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

export default function PetChat({ open, onClose, onSpeaking, space, size, suggestion, onWelcome }) {
  const [draft, setDraft] = useState('');
  const [showLegacy, setShowLegacy] = useState(false);
  const [turn, setTurn] = useState(null);
  const [panel, setPanel] = useState('chat');
  const setup = panel === 'key';
  const editing = panel === 'memory';
  const [feedback, setFeedback] = useState('');
  const request = useRef(null);
  const { chat, account, session, busy, failure, dirty, notice, setNotice, login, logout, reload, save } =
    usePetAccount({ open, panel, request, onWelcome });
  const connected = !!account;
  const hasLegacy = !connected && !!(chat.history.length || chat.notes || chat.agent);
  const { history, notes, unavailable, agent = false } =
    connected || showLegacy ? chat : { history: [], notes: '' };
  const locked = !!turn || !!busy;
  const input = useRef(null);
  const keyField = useRef(null);
  const log = useRef(null);
  const pinned = useRef(true);

  useEffect(() => {
    // Accepting an invitation prepares a message. Never submit or replace a draft.
    if (open && suggestion) setDraft(current => current || suggestion);
  }, [open, suggestion]);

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
    if (pinned.current && log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [open, panel, history, turn, notice, feedback]);

  function updateChat(messages, memory, confirmation = '', enabled = agent) {
    save({ history: messages, notes: memory, agent: enabled });
    setNotice('');
    setFeedback(confirmation);
    setPanel('chat');
  }

  function saveNotes(value, enabled) {
    if (containsKey(value, session.current?.key)) return '请不要把密钥写进长期记忆。';
    const status = enabled ? '智能体模式已开启。' : '智能体模式已关闭。';
    updateChat(history, value, enabled !== agent ? status : value ? '长期记忆已保存。' : '长期记忆已清空。', enabled);
    return '';
  }

  function disconnect() {
    if (dirty && !window.confirm('还有未保存的更改。确定放弃更改并退出吗？')) return;
    logout();
    setDraft('');
    setFeedback('');
    setPanel('chat');
  }

  function importLegacy() {
    if (!window.confirm('确认这些旧记录属于你？导入后会用当前密钥保存，续聊会发送相关内容给 DeepSeek。原本机记录会保留。')) return;
    const legacy = loadChat();
    updateChat(legacy.history, legacy.notes, '已导入旧版记忆。', !!legacy.agent);
  }

  async function send(current = chat) {
    const { history, notes, agent = false } = current;
    const question = draft.trim();
    if (!question || request.current) return;
    const key = session.current?.key;
    setFeedback('');
    if (containsKey(question, key)) {
      setDraft('');
      setNotice('请把密钥粘贴到上面的密钥栏。');
      setPanel('key');
      return;
    }
    if (!key) {
      setPanel('key');
      return;
    }
    // Explicit memory commands do not need a model request.
    const remember = question.match(/^(?:请)?记住\s*[:：]\s*(.+)$/);
    if (remember) {
      const item = remember[1].trim();
      const value = notes.split('\n').includes(item) ? notes : [notes, item].filter(Boolean).join('\n');
      if (value.length > NOTE_LIMIT) {
        setNotice('长期记忆放不下这条内容了，请在“记忆”里整理一下。');
        return;
      }
      pinned.current = true;
      updateChat(history, value, '已记住“' + item + '”', agent);
      setDraft('');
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
      const assistant = agent ? createWhaleAgent(history, notes, question, action => {
        setTurn({ question, answer: '', action });
      }) : null;
      const result = await streamReply(key, [...history, user], controller.signal, answer => {
        if (controller.signal.aborted) return;
        setTurn({ question, answer });
        if (!speaking) onSpeaking(true);
        speaking = true;
      }, notes, assistant);
      if (controller.signal.aborted) throw controller.signal.reason;
      const answer = containsKey(result.answer, key) ? '回复中包含密钥，已隐藏。' : result.answer;
      const memory = assistant?.result();
      updateChat([...history, user, { role: 'assistant', content: answer }], memory?.notes ?? notes, memory?.feedback, agent);
      if (result.truncated) setNotice('本次回复达到长度上限，可以发“继续”。');
    } catch (error) {
      if (request.current !== controller) return;
      setDraft(question);
      if (controller.signal.aborted) {
        if (controller.signal.reason === 'timeout') setNotice('等待超时，请再试一次。');
      } else {
        if (error.status === 401) {
          logout();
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

  async function applyKey(event) {
    event.preventDefault();
    if (locked || failure) return;
    const value = keyField.current.value.trim() || session.current?.key;
    if (!value || /[^!-~]/.test(value)) {
      setNotice('请粘贴完整的 API Key。');
      return;
    }
    const { keep, cloud } = event.currentTarget.elements;
    const next = await login(value, CLOUD_AVAILABLE && cloud.checked, keep.checked);
    if (!next) return;
    setShowLegacy(false);
    setFeedback(next.history.length ? '已恢复 ' + next.history.length / 2 + ' 轮对话。' : '');
    setPanel('chat');
    if (draft.trim() && keyField.current && !connected) send(next);
  }

  if (!open) return null;
  const legacy = editing && connected && !history.length && !notes && !agent && loadChat();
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
          <button type="button" className={styles.memory} aria-label="管理记忆" title="管理记忆和智能体模式" aria-expanded={editing}
            disabled={locked || !!failure} onClick={() => setPanel(editing ? 'chat' : connected || history.length || notes ? 'memory' : 'key')}>
            <Icon name="memory" />{agent ? '智能体' : '记忆'}
          </button>
          {history.length > 0 && panel === 'chat' &&
            <button type="button" aria-label="清空对话" title="清空对话，保留长期记忆" disabled={locked || !!failure}
              onClick={() => {
                if (account?.cloud && !window.confirm('确定清空这把密钥的云端对话？长期记忆会保留。')) return;
                updateChat([], notes, notes ? '对话已清空，长期记忆已保留。' : '对话已清空。');
                input.current.focus();
              }}>
              <Icon name="clear" />
            </button>}
          <button type="button" title="设置 API Key" aria-label="设置 API Key" aria-expanded={setup}
            disabled={locked} onClick={() => setPanel(setup ? 'chat' : 'key')}><Icon name="key" /></button>
          <button type="button" aria-label="收起对话" title="收起对话" onClick={onClose}><Icon name="close" /></button>
        </div>
        {(connected || busy || failure) && <div className={styles.sync} role="status" data-error={!!failure}>
          <span>{busy || failure || (account?.cloud ? '云记忆已同步' : '仅保存在本机')}</span>
          {!busy && failure && dirty && <button type="button" onClick={() => save(chat)}>重试</button>}
          {!busy && !turn && !editing && <button type="button" onClick={() => {
            if (dirty && !window.confirm('放弃本页未同步的修改，载入最新记忆吗？')) return;
            setFeedback('');
            reload();
          }}>{failure ? '重新载入' : '刷新'}</button>}
        </div>}
        {editing ? (
          <MemoryEditor cloud={account?.cloud} notes={notes} rounds={history.length / 2} agent={agent}
            onImport={legacy && (legacy.history.length || legacy.notes || legacy.agent) ? importLegacy : null} onSave={saveNotes}
            onClear={() => { setDraft(''); updateChat([], '', '对话和长期记忆已清空。', false); }} />
        ) : setup ? (
          <form className={styles.setup} onSubmit={applyKey} autoComplete="off">
            {connected && <button type="button" className={styles.disconnect} onClick={disconnect} disabled={locked}>退出登录，保留记忆</button>}
            <label>DeepSeek API Key
              <input type="password" ref={keyField} autoComplete="off" spellCheck={false} disabled={locked}
                readOnly={connected} required={!connected} placeholder={connected ? '已连接，换密钥请先退出' : '粘贴你的密钥'} />
            </label>
            {CLOUD_AVAILABLE ? <>
              <label className={styles.option}>
                <input type="checkbox" name="cloud" defaultChecked={account?.cloud ?? true} disabled={locked || connected} />加密云记忆 · 同一把密钥跨设备续聊
              </label>
              <p>共用密钥会共享记录，换密钥无法找回。取消勾选使用独立的本机记忆。<a href={MEMORY_SITE} target="_blank" rel="noopener noreferrer">了解存储方式</a></p>
            </> : <p>对话和长期记忆按密钥加密保存在此浏览器，同一把密钥可以找回记录。</p>}
            <label className={styles.option}>
              <input type="checkbox" name="keep" defaultChecked={!!account?.keep} disabled={locked} />本标签页暂存密钥，刷新后直接聊
            </label>
            <p>仅在私人设备上暂存，同站脚本可读取密钥。密钥只发给 DeepSeek。续聊会发送长期记忆和最近 {CONTEXT_ROUNDS} 轮，按你的 API 账户计费。</p>
            {notice && <p role="alert" className={styles.notice}>{notice}</p>}
            <div className={styles.actions}>
              <a href="https://platform.deepseek.com/api_keys" target="_blank" rel="noopener noreferrer">获取密钥 ↗</a>
              <button type="submit" disabled={locked || !!failure}>{connected ? '保存设置' : draft.trim() ? '登录并发送' : '登录并聊天'}</button>
            </div>
          </form>
        ) : (
          <div className={styles.messages} ref={log} role="log" aria-label="聊天记录"
            onScroll={({ currentTarget: el }) => { pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight < 32; }}>
            {!history.length && !turn && (
              <div className={styles.welcome}>
                <p>{notes ? '你的长期记忆还在，今天想聊点什么？' : '我在呢，今天想聊点什么？'}</p>
                {!connected && <button type="button" disabled={locked} onClick={() => setPanel('key')}>用 API Key 登录聊天</button>}
                {hasLegacy && !showLegacy && <button type="button" disabled={locked} onClick={() => setShowLegacy(true)}>查看旧版本机记录</button>}
                {connected && !agent && <button disabled={locked || !!failure} type="button" onClick={() => setPanel('memory')}>设置智能体模式 →</button>}
              </div>
            )}
            {history.map(({ role, content }, index) => <p key={index} className={styles[role]}>{content}</p>)}
            {turn && <>
              <p className={styles.user}>{turn.question}</p>
              <p className={styles.assistant}>{turn.answer || turn.action || <span className={styles.typing} aria-label="正在等待回复"><i /><i /><i /></span>}</p>
            </>}
            {history.length > 0 && !connected && !turn &&
              <div className={styles.resume}>
                <span>本机旧记录 · {history.length / 2} 轮</span>
                <button type="button" onClick={() => setPanel('key')}>用密钥登录</button>
              </div>}
            {feedback && !busy && !failure && <p className={styles.feedback} role="status">{feedback}</p>}
            {unavailable && <p className={styles.notice} role="alert">浏览器存储不可用，更改仅在当前页面生效。</p>}
            {notice && <p className={styles.notice} role="alert">{notice}</p>}
          </div>
        )}
      </section>
      <form className={styles.composer} style={{ width: space.width, left: space.left, top: size - 19, '--tip': (size / 2 - space.left) + 'px' }}
        onSubmit={event => { event.preventDefault(); if (!locked && !failure && panel === 'chat') send(); }}>
        <input aria-label="给 deepseek 发消息" ref={input} placeholder="和 deepseek 聊聊…" value={draft}
          maxLength={2000} autoComplete="off" readOnly={!!turn || (!!busy && setup)} onChange={e => setDraft(e.target.value)}
          onFocus={() => { if (!busy) setPanel('chat'); }}
          onKeyDown={e => {
            if (e.key === 'Enter' && (e.nativeEvent.isComposing || e.keyCode === 229)) e.preventDefault();
          }} />
        {turn
          ? <button key="stop" type="button" aria-label="停止回复" onClick={() => request.current?.abort()}><Icon name="stop" /></button>
          : <button key="send" type="submit" aria-label="发送消息" disabled={locked || !!failure || !draft.trim() || panel !== 'chat'}><Icon name="send" /></button>}
      </form>
    </div>
  );
}
