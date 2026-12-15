import { decodeChat, encodeChat } from './chatMemory.js';

// Enable cloud login only after the service accepts anonymous requests from the wiki.
export const MEMORY_SITE = '';
export const CLOUD_AVAILABLE = Boolean(MEMORY_SITE);
const encoder = new TextEncoder();
const hex = bytes => Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
const salt = encoder.encode('sxq8848.github.io/whale/v1');
const conflict = () => new Error('另一台设备已更新记忆。请先复制需要保留的内容，再重新载入。');

async function cloudRequest(token, method, version, bytes) {
  const headers = { 'X-Whale-Key': token };
  if (version) headers['X-Whale-Version'] = version;
  if (bytes) headers['Content-Type'] = 'application/octet-stream';
  const response = await fetch(MEMORY_SITE + '/api/memory', {
    method, headers, body: bytes, credentials: 'omit', redirect: 'error',
    cache: 'no-store', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(12000),
  });
  if (response.status === 409) throw conflict();
  if (response.status === 413) throw new Error('记录过长，请精简后重试。');
  if (response.status === 429) throw new Error('同步过于频繁，请稍后重试。');
  const revision = response.headers.get('X-Whale-Version');
  const empty = revision === 'empty';
  if (!response.ok || (!empty && !/^[a-f0-9-]{36}$/.test(revision)) ||
      response.status !== (method === 'GET' && !empty ? 200 : 204) ||
      (method === 'PUT' && empty) || (method === 'DELETE' && !empty)) {
    throw new Error('云记忆服务暂时不可用。');
  }
  return { revision, data: method === 'GET' && !empty ? new Uint8Array(await response.arrayBuffer()) : null };
}

function localRequest(id, method, version, bytes) {
  const saved = JSON.parse(localStorage.getItem(id) || 'null');
  const revision = saved?.revision ?? 'empty';
  if (method === 'GET') {
    return { revision, data: saved ? Uint8Array.from(atob(saved.data), c => c.charCodeAt(0)) : null };
  }
  if (version !== revision) throw conflict();
  if (method === 'DELETE') {
    localStorage.removeItem(id);
    return { revision: 'empty' };
  }
  let binary = '';
  for (let i = 0; i < bytes.length; i += 8192) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  }
  const next = crypto.randomUUID();
  localStorage.setItem(id, JSON.stringify({ revision: next, data: btoa(binary) }));
  return { revision: next };
}

// A random API key is the only shared secret. Domain separation prevents the
// storage capability, local record name or DB index from decrypting a record.
export async function createVault(secret, cloud) {
  if (!globalThis.crypto?.subtle) throw new Error('请通过 HTTPS 使用加密记忆。');
  const root = await crypto.subtle.importKey('raw', encoder.encode(secret), 'HKDF', false, ['deriveBits', 'deriveKey']);
  const scope = cloud ? 'cloud' : 'local';
  const params = purpose => ({ name: 'HKDF', hash: 'SHA-256', salt, info: encoder.encode(scope + '/' + purpose) });
  const token = hex(new Uint8Array(await crypto.subtle.deriveBits(params('access'), root, 256)));
  const key = await crypto.subtle.deriveKey(params('data'), root, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  const request = cloud ? cloudRequest.bind(null, token) : localRequest.bind(null, 'sxq-vault-' + token);
  const cipher = iv => ({ name: 'AES-GCM', iv, additionalData: salt });
  let version;
  return {
    cloud,
    async read() {
      const { revision, data } = await request('GET');
      let chat = { history: [], notes: '', agent: false };
      if (data) {
        try {
          if (data[0] !== 1 || data.length < 30) throw new Error();
          const clear = await crypto.subtle.decrypt(cipher(data.slice(1, 13)), key, data.slice(13));
          chat = decodeChat(new TextDecoder().decode(clear));
        } catch {
          throw new Error('无法解密这份记忆，原记录已保留。');
        }
      }
      version = revision;
      return chat;
    },
    async write(chat) {
      if (!version) throw new Error('请先读取记忆。');
      if (!chat.history.length && !chat.notes && !chat.agent) {
        if (version !== 'empty') version = (await request('DELETE', version)).revision;
        return;
      }
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const sealed = await crypto.subtle.encrypt(cipher(iv), key, encoder.encode(encodeChat(chat)));
      const data = new Uint8Array(13 + sealed.byteLength);
      data[0] = 1;
      data.set(iv, 1);
      data.set(new Uint8Array(sealed), 13);
      version = (await request('PUT', version, data)).revision;
    },
  };
}
