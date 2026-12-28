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
      '\nexport { 处理值值384 as rawWs, 连接值远程扩展超文本 as rawXhttp, 取反代池 };' };
  }
});
const { default: worker, rawWs, rawXhttp, 取反代池 } = await import(entry);
hooks.deregister();
let policy;
function ws(...args) {
  args[6].反代策略 = policy;
  return rawWs(...args);
}
async function xhttp(first) {
  const conn = await rawXhttp(first, null, policy);
  if (conn) conn.downloader.readable.pipeTo(new WritableStream()).catch(() => {});
  return conn;
}

async function setup(pool, options = {}, colo = '') {
  const u = crypto.randomUUID();
  const env = { u, ADMIN_TOKEN: crypto.randomUUID(), OUTBOUND_PROXY_ENABLED:'yes', PROXYIP_POOL: pool, ...options };
  policy = 取反代池(env, colo);
  const request = new Request('https://example.org/admin/region', {headers:{Authorization:'Bearer '+env.ADMIN_TOKEN}});
  request.cf = {colo};
  const res = await worker.fetch(request, env, {});
  assert.equal(res.status, 200);
  return res.json();
}

for (const transport of ['ws', 'xhttp']) {
  test(transport + ' 首跳及第一个上游失败时，仅向成功的上游写一次数据', async () => {
    const tried = [], writes = [];
    const first = transport + '-first.example.org';
    // Each transport starts cold so the other test's latency cannot change the planned failure.
    const second = transport + '-ok.example.org';
    const info = await setup(first + ',' + second + ':8443');
    assert.deepEqual(info, {region: 'POOL', upstreamCount: 2, preference: '', mode: 'auto'});
    globalThis.fakeConnect = ({hostname, port}) => {
      tried.push(hostname);
      if (hostname !== second || port !== 8443) throw Error('unreachable');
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
    assert.deepEqual(tried, ['origin.example.org', first, second]);
    assert.deepEqual(writes, [[1, 2]]);
  });
}

test('无效反代池不回落到内置地址，仅代理模式不允许直连', async () => {
  const tried = [];
  globalThis.fakeConnect = ({hostname}) => { tried.push(hostname); throw Error(); };
  const req = {hostname: 'origin.example.org', port: 443};
  await setup('invalid');
  assert.equal(await xhttp(req), null);
  assert.deepEqual(tried, [req.hostname]);
  await setup('ok.example.org', {qj: 'only'});
  assert.equal(await xhttp(req), null);
  await ws(2, req.hostname, 443, new Uint8Array(), {close() {}}, null, {});
  assert.equal(tried.length, 1);
});

test('自动识别机房只影响已配置的池，手动地区优先，可关闭自动优先', async () => {
  const pool = 'one.example.org#JP,two.example.org#DE';
  assert.equal((await setup('', {}, 'NRT')).region, 'DIRECT');
  assert.equal((await setup(pool, {}, 'NRT')).preference, 'JP');
  assert.equal((await setup(pool, {wk: 'DE'}, 'NRT')).preference, 'DE');
  assert.equal((await setup(pool, {rm: 'no'}, 'FRA')).preference, '');
  assert.equal((await setup(pool, {PROXYIP_MODE: 'fallback'}, 'FRA')).mode, 'fallback');
});

test('未授权时没有内置、旧版 p 或自有池回退', async () => {
  const tried = [];
  globalThis.fakeConnect = ({hostname, port}) => { tried.push([hostname, port]); throw Error(); };
  await setup('', {p: 'existing.example.org:8443', qj: 'yes'});
  assert.equal(await xhttp({hostname: 'origin.example.org', port: 443}), null);
  await setup('ignored.example.org', {REVERSE_PROXY_ENABLED:'no'});
  assert.equal(await xhttp({hostname: 'origin.example.org', port: 443}), null);
  assert.deepEqual(tried, Array(2).fill(['origin.example.org',443]));
});

test('尽量选择三个独立地区，目标地区和失败冷却优先于配置顺序', async () => {
  const pool = 解析反代池('e1.example.org#DE,e2.example.org#DE,e3.example.org#DE,asia.example.org#JP,na.example.org#US');
  assert.deepEqual(选择反代(pool, 'JP').map(item => item.region), ['JP', 'DE', 'US']);
  await 尝试反代(pool, 'JP', async host => {
    if (host === 'asia.example.org') throw Error();
    return {host};
  });
  assert.deepEqual(选择反代(pool, 'JP').map(item => item.host), ['e1.example.org', 'na.example.org', 'e2.example.org']);
});

function fakeSocket(write) {
  return {
    opened: Promise.resolve(), closed: new Promise(() => {}), close() {},
    writable: new WritableStream({ write }),
    readable: new ReadableStream({start(c) { c.enqueue(Uint8Array.of(7)); c.close(); }})
  };
}

async function connectTo(transport, hostname, port = 443) {
  const data = Uint8Array.of(3, 2, 1);
  if (transport === 'ws') {
    // 即便请求携带 p、wk、rm 和 s，已配置的池也只接受服务器的地区和代理设置。
    await ws(2, hostname, port, data, { readyState: 1, send() {}, close() {} }, null, {},
      'untrusted.example.org', 'US', false, { hostname: 'untrusted.example.org', socksPort: 1080 });
  } else {
    const conn = await xhttp({hostname, port, data, resp: Uint8Array.of(0), done: true});
    if (conn) await Promise.all([conn.downloader.done, conn.uploader.done]);
  }
}

for (const transport of ['ws', 'xhttp']) {
  test(transport + ' 仅对开发工具 443 域名自动优先，依次跨三地切换', async () => {
    const tried = [], writes = [];
    const prefix = transport + '-';
    await setup(['us#US', 'jp1#JP', 'jp2#JP', 'sg#SG'].map(item => prefix + item.replace('#', '.example.org#')).join(','), {wk: 'JP'});
    globalThis.fakeConnect = ({ hostname }) => {
      tried.push(hostname);
      if (hostname !== prefix + 'sg.example.org') throw Error('failed');
      return fakeSocket(bytes => writes.push([...bytes]));
    };
    await connectTo(transport, transport === 'ws' ? 'API.OpenAI.com.' : 'cloudcode-pa.googleapis.com');
    assert.deepEqual(tried, ['jp1', 'us', 'sg'].map(name => prefix + name + '.example.org'));
    assert.deepEqual(writes, [[3, 2, 1]]);
  });

  test(transport + ' 池不可用时恢复原目标，建连成功后不会再切回池', async () => {
    const tried = [], writes = [];
    await setup('down.example.org');
    globalThis.fakeConnect = ({hostname}) => {
      tried.push(hostname);
      if (hostname === 'down.example.org') throw Error('failed');
      return fakeSocket(bytes => writes.push([...bytes]));
    };
    await connectTo(transport, 'antigravity.google');
    assert.deepEqual(tried, ['down.example.org', 'antigravity.google']);
    assert.deepEqual(writes, [[3, 2, 1]]);
  });

  test(transport + ' 代理优先和仅代理都不得绕过服务端出站代理', async () => {
    for (const qj of ['only', 'yes']) {
      const tried = [];
      await setup('trusted.example.org', {qj, s: 'socks5://proxy.example.org:1080'});
      globalThis.fakeConnect = ({ hostname }) => { tried.push(hostname); throw Error('failed'); };
      await connectTo(transport, 'chatgpt.com');
      assert.deepEqual(tried, Array(qj === 'only' ? 1 : 2).fill('proxy.example.org'));
    }
  });
}

test('精确匹配开发服务并排除相似域名、共享 Google 登录地址和非 443 端口', async () => {
  const tried = [];
  await setup('allowed.example.org');
  globalThis.fakeConnect = ({hostname}) => { tried.push(hostname); return fakeSocket(() => {}); };
  for (const host of ['chatgpt.com', 'antigravity.googleapis.com', 'play.antigravity.google', 'generativelanguage.googleapis.com']) {
    tried.length = 0;
    await connectTo('ws', host);
    assert.deepEqual(tried, ['allowed.example.org']);
  }
  for (const host of ['notopenai.com', 'chatgpt.com.invalid', 'x@x.openai.com', 'a.cloudcode-pa.googleapis.com',
    'accounts.google.com', 'oauth2.googleapis.com', 'other.googleapis.com', 'api.openai.com']) {
    tried.length = 0;
    await connectTo('ws', host, host === 'api.openai.com' ? 80 : 443);
    assert.deepEqual(tried, [host]);
  }
});

test('fallback 模式保留目标首跳，失败后仍尝试自有池', async () => {
  const tried = [];
  await setup('backup.example.org', {PROXYIP_MODE: 'fallback'});
  globalThis.fakeConnect = ({hostname}) => {
    tried.push(hostname);
    if (hostname === 'chatgpt.com') throw Error('failed');
    return fakeSocket(() => {});
  };
  await connectTo('xhttp', 'chatgpt.com');
  assert.deepEqual(tried, ['chatgpt.com', 'backup.example.org']);
});

test('WS 一旦开始写入首包，即使写入报错也不会在其他地区重放', async () => {
  const tried = [];
  await setup('write.example.org#US,again.example.org#DE');
  globalThis.fakeConnect = ({ hostname }) => {
    tried.push(hostname);
    return fakeSocket(() => { throw Error('write failed'); });
  };
  await connectTo('ws', 'chatgpt.com');
  assert.deepEqual(tried, ['write.example.org']);
});

test('已指定的优先出站代理配置无效时拒绝直连', async () => {
  const tried = [];
  await setup('trusted.example.org', {s: 'invalid', qj: 'yes'});
  globalThis.fakeConnect = ({hostname}) => { tried.push(hostname); throw Error(); };
  await connectTo('ws', 'api.openai.com');
  await connectTo('xhttp', 'api.openai.com');
  assert.deepEqual(tried, []);
});

test('自有上游长时间未打开时立即关闭，下一地区仅收到一次首包', async () => {
  let closed = 0;
  const writes = [];
  await setup('stuck.example.org#US,recovered.example.org#DE');
  globalThis.fakeConnect = ({hostname}) => {
    if (hostname === 'stuck.example.org') {
      return {opened: new Promise(() => {}), close() { closed++; }};
    }
    return fakeSocket(() => writes.push(hostname));
  };
  await connectTo('ws', 'api.openai.com');
  assert.equal(closed, 1);
  assert.deepEqual(writes, ['recovered.example.org']);
});

test('WS 首包写入和接收同步开始，带背压的上游不会死锁', {timeout:2000}, async () => {
  await setup('');
  let pipe, receive;
  globalThis.fakeConnect = () => {
    pipe = new TransformStream();
    return {writable:pipe.writable, readable:pipe.readable, opened:Promise.resolve(), close(){}};
  };
  const echoed = new Promise(resolve=>{receive=resolve;});
  const state = {};
  await ws(2,'echo.test',443,Uint8Array.of(1,2),{readyState:1,send:receive},Uint8Array.of(0,0),state);
  await state.writer.close();
  assert.deepEqual([...(await echoed)],[0,0,1,2]);
});

test('代理握手失败时回收原始连接，不尝试未授权出口', async () => {
  await setup('', {s:'socks5://proxy.example.org:1080', qj:'only'});
  let closed = 0;
  globalThis.fakeConnect = ({hostname}) => {
    assert.equal(hostname,'proxy.example.org');
    return {...fakeSocket(()=>{throw Error('handshake failed');}),close(){closed++;}};
  };
  await connectTo('xhttp','origin.example.org');
  assert.equal(closed,1);
});
