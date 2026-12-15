import { useEffect, useRef, useState } from 'react';
import { CHAT_KEY, SAVED_ROUNDS, invitation, loadChat, saveChat, setActiveChat } from './chatMemory';
import { verifyKey } from './deepseek';
import { CLOUD_AVAILABLE, createVault } from './memoryVault';

const TAB_KEY = 'sxq-whale-tab-key';
const errorText = (error, fallback) => error?.constructor === Error ? error.message : fallback;

function remember(key, cloud, keep) {
  if (keep) sessionStorage.setItem(TAB_KEY, JSON.stringify({ key, cloud }));
  else sessionStorage.removeItem(TAB_KEY);
}

export default function usePetAccount({ open, panel, request, onWelcome }) {
  const [chat, setChat] = useState(loadChat);
  const [account, setAccount] = useState(null);
  const [busy, setBusy] = useState('');
  const [failure, setFailure] = useState('');
  const [dirty, setDirty] = useState(false);
  const [notice, setNotice] = useState('');
  const canRefresh = useRef(false);
  canRefresh.current = panel === 'chat' && !dirty;
  const session = useRef(null);
  const operation = useRef(null);

  function display(next) {
    setChat(next);
    setActiveChat(session.current ? next : null);
    setFailure('');
    setDirty(false);
  }

  // Serialize reads, writes and logins. A failed read must never turn into an
  // empty chat that overwrites a previously saved conversation.
  async function run(label, action, failed) {
    if (operation.current) return;
    const id = new AbortController();
    operation.current = id;
    setBusy(label);
    try {
      return await action(id.signal);
    } catch (error) {
      if (!id.signal.aborted) failed(error);
    } finally {
      if (operation.current === id) {
        operation.current = null;
        setBusy('');
      }
    }
  }

  function login(key, cloud, keep, restore = false) {
    setNotice('');
    let fallback = '暂时连不上 DeepSeek，请检查网络后重试。';
    return run('正在验证密钥…', async signal => {
      await verifyKey(key, AbortSignal.any([signal, AbortSignal.timeout(12000)]));
      signal.throwIfAborted();
      setBusy(cloud ? '正在读取云记忆…' : '正在读取本机记忆…');
      fallback = cloud ? '暂时连不上云记忆，可取消勾选后使用独立的本机记忆。' : '无法读取本机记忆，请检查浏览器权限。';
      const vault = await createVault(key, cloud);
      const next = await vault.read();
      signal.throwIfAborted();
      try {
        remember(key, cloud, keep);
      } catch {
        if (keep || account?.keep) throw new Error('浏览器无法暂存密钥，请检查权限或取消暂存。');
      }
      session.current = { key, vault, opened: restore };
      setAccount({ cloud, keep });
      display(next);
      if (restore) onWelcome(invitation('welcome'));
      return next;
    }, error => {
      if (restore) {
        try { sessionStorage.removeItem(TAB_KEY); } catch { /* Browser blocked storage. */ }
      }
      setNotice(errorText(error, fallback));
    });
  }

  function logout() {
    try { sessionStorage.removeItem(TAB_KEY); } catch { /* Browser blocked storage. */ }
    session.current = null;
    setAccount(null);
    display(loadChat());
    setNotice('');
    onWelcome(null);
  }

  function reload() {
    if (!session.current || request.current) return;
    const { vault } = session.current;
    return run('正在载入…', async signal => {
      const next = await vault.read();
      if (!signal.aborted) display(next);
    }, error => setFailure(errorText(error, '暂时无法载入最新记忆。')));
  }

  function save(next) {
    if (!session.current) {
      display(saveChat(next.history, next.notes, next.agent));
      return;
    }
    const { vault } = session.current;
    const current = { ...next, history: next.history.slice(-2 * SAVED_ROUNDS) };
    setChat(current);
    setActiveChat(current);
    setDirty(true);
    setFailure('');
    return run(vault.cloud ? '正在同步…' : '正在保存…', async signal => {
      await vault.write(current);
      if (!signal.aborted) setDirty(false);
    }, error => setFailure(errorText(error, '保存失败，更改暂时只在当前页面。')));
  }

  useEffect(() => {
    let saved;
    try { saved = sessionStorage.getItem(TAB_KEY); } catch { /* Storage is optional. */ }
    if (saved) {
      // Older versions stored a raw key and never opted into cloud sync.
      try {
        const { key, cloud } = saved.startsWith('{') ? JSON.parse(saved) : { key: saved, cloud: false };
        if (typeof key === 'string' && key && (!cloud || CLOUD_AVAILABLE)) login(key, cloud === true, true, true);
      } catch { /* Ignore damaged settings. */ }
    }
    return () => {
      operation.current?.abort();
      operation.current = null;
      request.current?.abort();
      request.current = null;
      session.current = null;
      setActiveChat(null);
    };
  }, []);

  useEffect(() => {
    if (!dirty) return;
    function warn(event) { event.preventDefault(); event.returnValue = ''; }
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  useEffect(() => {
    if (!open || !account) return;
    const refresh = () => {
      if (canRefresh.current && !request.current && !operation.current) reload();
    };
    if (session.current?.opened) refresh();
    if (session.current) session.current.opened = true;
    window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, [open, account]);

  useEffect(() => {
    function sync(event) {
      if (session.current || (event.key !== CHAT_KEY && event.key !== null)) return;
      setChat(loadChat());
    }
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  return { chat, account, session, busy, failure, dirty, notice, setNotice, login, logout, reload, save };
}
