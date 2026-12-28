import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { 解析反代池, 选择反代, 尝试反代 } from '../src/proxy-pool.mjs';

test('仅接收服务器域名和有效端口，去重并限制为 12 个', () => {
  const pool = 解析反代池('A.example.org#jp,a.example.org:443#US; b.example.org:8443#US\n' +
    '127.0.0.1,localhost,evil.local,metadata.google.internal,192.0.2.4,[::1],https://abc.example.org,foo@evil.com,a.com:65536,b.com:25');
  assert.deepEqual(pool, [
    {host: 'a.example.org', port: 443, region: 'JP'},
    {host: 'b.example.org', port: 8443, region: 'US'}
  ]);
  assert.equal(解析反代池(Array.from({length: 18}, (_, i) => i + '.example.org').join(',')).length, 12);
});

test('同地区优先，失败冷却一分钟，最多连续尝试三个上游', async () => {
  const pool = 解析反代池('one.example.org#DE,two.example.org#JP,three.example.org,four.example.org');
  const tried = [];
  const socket = await 尝试反代(pool, 'JP', async host => {
    tried.push(host);
    if (host === 'two.example.org') throw Error('not reachable');
    return {host};
  });
  assert.deepEqual(tried, ['two.example.org', 'one.example.org']);
  assert.equal(socket.host, 'one.example.org');
  assert.equal(选择反代(pool, 'JP')[0].host, 'one.example.org');
  assert.equal(选择反代(pool, 'JP', Date.now() + 61000)[0].host, 'two.example.org');
  let calls = 0;
  await assert.rejects(尝试反代(pool, 'JP', async () => { calls++; throw Error(); }), /无可连接/);
  assert.equal(calls, 3);
});

test('超时的上游迟到时会被关闭', async () => {
  let late, closed = false;
  const pool = 解析反代池('late.example.org,ready.example.org');
  const chosen = await 尝试反代(pool, '', host => host.startsWith('late')
    ? new Promise(resolve => { late = resolve; }) : {host}, 10);
  assert.equal(chosen.host, 'ready.example.org');
  late({ close() { closed = true; } });
  await new Promise(resolve => setImmediate(resolve));
  assert.ok(closed);
});

// 仅在测试进程中暴露两个入口，使用内存流模拟真实建连与首包写入。
const entry = new URL('../_worker.js', import.meta.url);
const hooks = registerHooks({
  resolve(specifier, context, next) {
    if (specifier === 'cloudflare:sockets') return {shortCircuit: true, url: 'data:text/javascript,export const connect = options => globalThis.fakeConnect(options)'};
    return next(specifier, context);
  },
  load(url, context, next) {
    if (url !== entry.href) return next(url, context);
    return { shortCircuit: true, format: 'module', source: readFileSync(entry, 'utf8') +
      '\nexport { 处理值值384 as ws, 连接值远程扩展超文本 as xhttp };' };
  }
});
const { default: worker, ws, xhttp } = await import(entry);
hooks.deregister();

async function setup(pool, options = {}) {
  const u = crypto.randomUUID();
  const env = { u, PROXYIP_POOL: pool, ...options };
  const res = await worker.fetch(new Request('https://example.org/' + u + '/region'), env, {});
  assert.equal(res.status, 200);
  return res.json();
}

for (const transport of ['ws', 'xhttp']) {
  test(transport + ' 首跳及第一个上游失败时，仅向成功的上游写一次数据', async () => {
    const tried = [], writes = [];
    const first = transport + '-first.example.org';
    const info = await setup(first + ',ok.example.org:8443');
    assert.deepEqual(info, {region: 'POOL', upstreamCount: 2});
    globalThis.fakeConnect = ({hostname, port}) => {
      tried.push(hostname);
      if (hostname !== 'ok.example.org' || port !== 8443) throw Error('unreachable');
      return {
        opened: Promise.resolve(), closed: new Promise(() => {}), close() {},
        writable: new WritableStream({write(bytes) { writes.push([...bytes]); }}),
        readable: new ReadableStream({start(c) { c.enqueue(Uint8Array.of(7)); c.close(); }})
      };
    };
    const data = Uint8Array.of(1, 2);
    if (transport === 'ws') {
      await ws(2, 'origin.example.org', 443, data, {readyState: 1, send() {}}, null, {}, 'override.example.org');
    } else {
      const conn = await xhttp({hostname: 'origin.example.org', port: 443, data, resp: Uint8Array.of(0), done: true});
      await Promise.all([conn.downloader.done, conn.uploader.done]);
    }
    assert.deepEqual(tried, ['origin.example.org', 'origin.example.org', first, 'ok.example.org']);
    assert.deepEqual(writes, [[1, 2]]);
  });
}

test('无效反代池不回落到内置地址，仅代理模式不允许直连', async () => {
  const tried = [];
  globalThis.fakeConnect = ({hostname}) => { tried.push(hostname); throw Error(); };
  const req = {hostname: 'origin.example.org', port: 443};
  await setup('invalid');
  assert.equal(await xhttp(req), null);
  assert.deepEqual(tried, [req.hostname, req.hostname]);
  await setup('ok.example.org', {qj: 'only'});
  assert.equal(await xhttp(req), null);
  await ws(2, req.hostname, 443, new Uint8Array(), {close() {}}, null, {});
  assert.equal(tried.length, 2);
});

test('未配置自有池时保留原有 p 地址和端口', async () => {
  const tried = [];
  globalThis.fakeConnect = ({hostname, port}) => { tried.push([hostname, port]); throw Error(); };
  await setup('', {p: 'existing.example.org:8443', qj: 'yes'});
  assert.equal(await xhttp({hostname: 'origin.example.org', port: 443}), null);
  assert.deepEqual(tried.at(-1), ['existing.example.org', 8443]);
});
