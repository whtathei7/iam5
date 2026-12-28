// Optional workerd regression test. All TCP data stays in an in-memory echo
// stream. KV changes come from a second request, as in an actual shutdown.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const { Miniflare, convertV4MiniflareOptions } = createRequire(import.meta.url)('miniflare');
const U = crypto.randomUUID(), ADMIN_TOKEN = crypto.randomUUID();
const feed = 'https://gate.example.test/authorized.txt';
let reads = 0;
const entry = readFileSync(new URL('../_worker.js',import.meta.url),'utf8');
const socketImport = "import { connect as 连接 } from 'cloudflare:sockets';";
assert.ok(entry.includes(socketImport));
const script = entry.replace(socketImport, `
function 连接({hostname,port}) {
  if(hostname === 'echo.test') throw Error('simulated direct dial failure');
  if(hostname !== 'node.gate.example.test' || port !== 8443) throw Error('unexpected target');
  const pipe = new TransformStream();
  return {writable:pipe.writable, readable:pipe.readable, opened:Promise.resolve(), close(){}};
}`).replaceAll('req.fetcher','null');

const mf = new Miniflare(convertV4MiniflareOptions({
  modules:true, script, cf:false, host:'127.0.0.1', port:0, compatibilityDate:'2026-01-20',
  kvNamespaces:['SAFETY'], bindings:{U,ADMIN_TOKEN,PROXYIP_FEED_URL:feed,PROXY_ENABLED:'yes',EX:'yes',MAX_CONNECTIONS:'1'},
  outboundService:req=>{
    reads++;
    if (req.url !== feed || req.headers.get('authorization') || req.headers.get('cookie'))
      return new Response(null,{status:403});
    return new Response('outside.example.test:443#DE\nnode.gate.example.test:8443#JP\n');
  }
}));
async function within(promise) {
  let timer;
  try {
    return await Promise.race([promise,new Promise((_,reject)=>{
      timer=setTimeout(()=>reject(Error('workerd timeout')),5000);
    })]);
  } finally { clearTimeout(timer); }
}
try {
  await mf.ready;
  const kv = await mf.getKVNamespace('SAFETY');
  const get = (path,init) => mf.dispatchFetch('https://iam5.example.test'+path,{signal:AbortSignal.timeout(5000),...init});
  const status = ()=>get('/admin/status',{headers:{Authorization:'Bearer '+ADMIN_TOKEN}});
  assert.equal((await status()).status,503);
  await kv.put('iam5:stop','no');
  const header = Buffer.from([0,...Buffer.from(U.replaceAll('-',''),'hex'),0,1,1,187,2,9,...Buffer.from('echo.test'),7,6,5]);
  assert.equal((await get('/',{method:'POST',body:Buffer.alloc(32)})).status,404);
  assert.equal((await (await status()).json()).reverse.feed,'pending');
  assert.equal(reads,0);
  const xhttp = await get('/',{method:'POST',body:header});
  assert.equal(xhttp.status,200);
  assert.deepEqual([...new Uint8Array(await within(xhttp.arrayBuffer()))],[0,0,7,6,5]);

  const ws = await get('/',{headers:{Upgrade:'websocket'}});
  assert.equal(ws.status,101);
  const conn = ws.webSocket;
  conn.accept();
  const reply = new Promise(resolve=>conn.addEventListener('message',event=>resolve(event.data)));
  conn.send(header);
  assert.deepEqual([...new Uint8Array(await within(reply))],[0,0,7,6,5]);
  assert.equal((await get('/',{method:'POST',body:header})).status,429);
  const {traffic:stats, reverse} = await (await status()).json();
  assert.equal(reads,1);
  assert.equal(reverse.feed,'ready');
  assert.equal(reverse.upstreamCount,1);
  assert.equal(reverse.quality[0].successes,2);
  assert.equal(reverse.quality[0].successRate,1);
  assert.ok(!JSON.stringify(reverse).includes('example.test'));
  assert.equal(stats.active,1);
  assert.equal(stats.uploadBytes,6);
  assert.equal(stats.downloadBytes,10);
  const stopped = new Promise(resolve=>conn.addEventListener('close',resolve));
  await kv.put('iam5:stop','yes');
  assert.equal((await status()).status,503);
  await within(stopped);
  await kv.put('iam5:stop','no');
  assert.equal((await (await status()).json()).traffic.active,0);
  console.log('workerd 通过授权清单更新、缓存、反代回退、认证、双向回传、限额、统计、跨请求停用及恢复检查');
} finally { await mf.dispose(); }
