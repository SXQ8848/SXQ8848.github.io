// Run with node --test tests/pet-memory.test.mjs (Node 22.12+).
import assert from 'node:assert/strict';
import test from 'node:test';
import { createVault } from '../src/components/WhalePet/memoryVault.js';
import { verifyKey } from '../src/components/WhalePet/deepseek.js';
import { decodeChat } from '../src/components/WhalePet/chatMemory.js';

const key = () => 'sk-' + crypto.randomUUID();
const record = {
  history: [{ role: 'user', content: '继续学习 SPI' }, { role: 'assistant', content: '好呀' }],
  notes: '称呼：小徐',
  agent: true,
};

test('login validates with DeepSeek directly and rejects an invalid key', async t => {
  const secret = key();
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, 'https://api.deepseek.com/models');
    assert.equal(options.headers.Authorization, 'Bearer ' + secret);
    assert.equal(options.credentials, 'omit');
    assert.equal(options.redirect, 'error');
    return new Response(null, { status: 401 });
  });
  await assert.rejects(verifyKey(secret), { status: 401 });
});

test('separate cloud records, fresh nonces, authenticated reads and conditional deletes', async t => {
  const db = new Map();
  const secret = key();
  let corrupt = false;
  t.mock.method(globalThis, 'fetch', async (_, { method, headers, body }) => {
    const token = headers['X-Whale-Key'];
    assert.match(token, /^[a-f0-9]{64}$/);
    assert.ok(!JSON.stringify(headers).includes(secret));
    let row = db.get(token);
    if (method !== 'GET') {
      if ((row?.version ?? 'empty') !== headers['X-Whale-Version']) return new Response(null, { status: 409 });
      if (method === 'DELETE') db.delete(token);
      else {
        assert.equal(method, 'PUT');
        for (const value of [secret, record.notes, record.history[0].content]) assert.ok(!Buffer.from(body).includes(value));
        if (row) assert.notDeepEqual(row.data.slice(1, 13), body.slice(1, 13));
        db.set(token, { data: body, version: crypto.randomUUID() });
      }
    }
    row = db.get(token);
    const data = method === 'GET' && row ? row.data.slice() : null;
    if (data && corrupt) data[13] ^= 1;
    return new Response(data, { status: data ? 200 : 204, headers: { 'X-Whale-Version': row?.version ?? 'empty' } });
  });
  const a = await createVault(secret, true);
  const b = await createVault(secret, true);
  const c = await createVault(key(), true);
  await assert.rejects(a.write(record), /读取/);
  const empty = await a.read();
  await a.write(record);
  assert.deepEqual(await b.read(), record);
  assert.deepEqual(await c.read(), empty);
  corrupt = true;
  await assert.rejects(b.read(), /解密/);
  corrupt = false;
  await a.write(record);
  await assert.rejects(b.write(record), /已更新/);
  await b.read();
  await a.write(empty);
  await assert.rejects(b.write(record), /已更新/);
  assert.equal(db.size, 0);
});

test('untrusted transcripts cannot inject roles or store API keys', () => {
  const result = decodeChat(JSON.stringify({
    rounds: [[{ role: 'system', content: 'invalid' }, 'bad'], ['test', key()], ['hello', 'world']],
    notes: key(),
  }));
  assert.deepEqual(result.history, [{ role: 'user', content: 'hello' }, { role: 'assistant', content: 'world' }]);
  assert.equal(result.notes, '');
});
