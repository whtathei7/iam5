import assert from 'node:assert/strict';
import test from 'node:test';
import {
  授权清单地址, 解析授权清单, 创建清单缓存, 解析反代池, 反代质量, 选择反代, 尝试反代, 选择可信出站
} from '../src/proxy-pool.mjs';

const url = 'https://gateway.example.org/authorized.txt';
const a = 'jp.gateway.example.org:443#JP';
const b = 'de.gateway.example.org:8443#DE';

test('远程清单仅认可已授权 HTTPS 站点的直接子域及指定端口', () => {
  assert.equal(授权清单地址('https://GATEWAY.example.org:443/authorized.txt'),url);
  for (const input of [
    'http://gateway.example.org/x',url+'?token=bad',url+'#x','https://user@gateway.example.org/a',
    'https://127.0.0.1/list', 'https://metadata.google.internal/file','https://[::1]/x',
    'https://a.b.local/x','https://gateway.example.org:444/a','https://example.org/a',
    'https://gateway.example.org\\@blocked.invalid/x','https://gateway.example.org/%0a?bad'
  ]) assert.equal(授权清单地址(input),'');
  const lines = [a,b,a,'# comment','gateway.example.org','edge.jp.gateway.example.org',
    'jp.gateway.example.org.evil.net','foo.notgateway.example.org','root@jp.gateway.example.org',
    'bad.gateway.example.org:80', 'bad.gateway.example.org:1080','https://other.example.net/x',
    '127.0.0.1','jp.gateway.example.org,malicious.net','negative.gateway.example.org:443#JP extra'];
  assert.deepEqual(解析授权清单(lines.join('\r\n'),url),解析反代池(a+','+b));
  assert.equal(解析授权清单(Array.from({length:24},(_,i)=>'n'+i+'.gateway.example.org').join('\n'),url).length,12);
});

test('并发刷新只发一个请求，ETag 复验、替换、撤销和切换来源不会混用',async () => {
  let now = 0;
  const calls = [];
  const answers = [
    new Response(a, {headers:{ETag:'"one"'}}),new Response(null,{status:304}),
    new Response(b,{headers:{ETag:'"two"'}}),new Response(''),
    new Response('node.other.example.net')
  ];
  const cache = 创建清单缓存(async (source, init) => {
    calls.push([source,init]);
    return answers.shift();
  }, ()=>now);
  const first = await Promise.all(Array.from({length:10},()=>cache.load(url)));
  assert.ok(first.every(rows=>rows[0].region==='JP'));
  assert.equal(calls.length,1);
  assert.equal(calls[0][1].redirect,'manual');
  assert.deepEqual(calls[0][1].headers,{Accept:'text/plain','Cache-Control':'no-cache'});
  now += 599999;
  await cache.load(url);
  assert.equal(calls.length,1);
  now++;
  assert.equal(cache.inspect(url).state,'pending');
  assert.equal((await cache.load(url))[0].region,'JP');
  assert.equal(calls[1][1].headers['If-None-Match'],'"one"');
  now += 600000;
  assert.deepEqual(await cache.load(url),解析反代池(b));
  now += 600000;
  assert.deepEqual(await cache.load(url),[]);
  assert.equal(cache.inspect(url).state,'empty');
  const other = 'https://other.example.net/peers';
  assert.equal((await cache.load(other))[0].host,'node.other.example.net');
  assert.equal(calls[4][1].headers['If-None-Match'],undefined);
  assert.deepEqual(cache.inspect(url).entries,[]);
});

test('过期后错误或限流不再采用旧地址，遵守 Retry-After 并允许恢复',async () => {
  let time = 0, reads = 0;
  const cache = 创建清单缓存(async () => {
    reads++;
    if (reads === 1) return new Response(a,{headers:{ETag:'"valid"'}});
    if (reads === 2) return new Response(null,{status:429,headers:{'Retry-After':'300'}});
    if (reads === 3) throw Error('network');
    return new Response(b);
  },()=>time);
  await cache.load(url);
  time = 600000;
  assert.deepEqual(await cache.load(url),[]);
  assert.equal(cache.inspect(url).nextCheck,300);
  time += 299999;
  assert.deepEqual(await cache.load(url),[]);
  assert.equal(reads,2);
  time++;
  assert.deepEqual(await cache.load(url),[]);
  assert.equal(cache.inspect(url).nextCheck,60);
  time += 60000;
  assert.deepEqual(await cache.load(url),解析反代池(b));
});

test('拒绝重定向、意外的 304、登录页面、超大响应、编码错误和超时',async t => {
  for (const response of [new Response(a,{status:302}), new Response(null,{status:304}),
    new Response(a,{headers:{'Content-Type':'text/html'}}),
    new Response(a,{headers:{'Content-Length':'25000'}}),new Response(a+'\n'+'x'.repeat(16384)),
    new Response(Uint8Array.of(255),{headers:{'Content-Type':'text/plain'}})]) {
    const cache = 创建清单缓存(async()=>response);
    assert.deepEqual(await cache.load(url),[]);
    assert.equal(cache.inspect(url).state,'error');
  }
  t.mock.timers.enable({apis:['setTimeout']});
  const cache = 创建清单缓存((_,{signal})=>new Promise((resolve,reject)=>{
    signal.addEventListener('abort',()=>reject(Error('cancelled')));
  }));
  const task=cache.load(url);
  t.mock.timers.tick(2000);
  assert.deepEqual(await task,[]);
  assert.equal(cache.inspect(url).state,'error');
});

test('按需发现，不在直连成功、仅代理、停用或非 443 时更新，合并时静态地址优先',async t=>{
  const request=t.mock.method(globalThis,'fetch',async()=>new Response(a+'\n'+b));
  const calls=[];
  const direct=async host=>{calls.push(host);return {host};};
  const fail=async()=>{throw Error('offline');};
  const policy={列表:[], 清单:url, 自动:false, 地区:'JP'};
  const connect=(overrides={},port=443,dial=direct)=>选择可信出站(
    {...policy,...overrides},'site.example.net',port,[],dial,fail,direct);
  await connect();
  await assert.rejects(connect({仅走代理:true}));
  await assert.rejects(connect({lease:{closed:true}},443,fail));
  await assert.rejects(connect({},80,fail));
  assert.equal(request.mock.callCount(),0);
  const fixed=解析反代池('jp.gateway.example.org:443#US');
  const selected=await connect({列表:fixed,地区:'DE'},443,fail);
  assert.equal(selected.host,'de.gateway.example.org');
  assert.equal(request.mock.callCount(),1);
  assert.equal((await connect({列表:fixed,地区:'US'},443,fail)).host,'jp.gateway.example.org');
  assert.equal(request.mock.callCount(),1);
  assert.deepEqual(calls,['site.example.net','de.gateway.example.org','jp.gateway.example.org']);
});

test('择优使用成功建连耗时、成功率、连续失败退避，样本会过期', async t=>{
  let now=500000;
  t.mock.method(Date,'now',()=>now);
  const [slow,fast,unknown] = 解析反代池('slow.latency.test#DE,fast.latency.test#DE,new.latency.test#DE');
  const attempt = (peer,ms,ok=true) => 尝试反代([peer],'',async()=>{
    now+=ms;
    if (!ok) throw Error('fail');
    return {};
  });
  assert.equal(反代质量(unknown).dialMs,null);
  await attempt(slow,110);
  await attempt(fast,10);
  await attempt(fast,30);
  assert.equal(反代质量(fast).dialMs,16);
  assert.deepEqual(选择反代([unknown,slow,fast],'DE'),[fast,slow,unknown]);
  await assert.rejects(attempt(fast,40,false));
  assert.equal(反代质量(fast).retryAfter,60);
  assert.equal(反代质量(fast).dialMs,16);
  await assert.rejects(attempt(fast,30,false));
  assert.equal(反代质量(fast).retryAfter,120);
  assert.equal(反代质量(fast).failureStreak,2);
  now+=121000;
  await attempt(fast,5);
  assert.equal(反代质量(fast).failureStreak,0);
  assert.equal(反代质量(fast).successRate,0.6);
  assert.equal(选择反代([fast,slow],'DE')[0],slow);
  for(let i=0;i<20;i++) await attempt(fast,5);
  assert.equal(反代质量(fast).attempts,20);
  assert.equal(反代质量(fast).successRate,1);
  assert.equal(选择反代([slow,fast],'DE')[0],fast);
  now+=1800000;
  assert.equal(反代质量(fast).attempts,0);
  assert.equal(反代质量(fast).successRate,null);
  assert.deepEqual(选择反代([slow,fast],'DE'),[slow,fast]);
});

test('客户端中断或紧急停用不计入上游故障', async()=>{
  const lease={closed:false};
  const peers=解析反代池('first.cancel.test,next.cancel.test');
  await assert.rejects(尝试反代(peers,'',async()=>{lease.closed=true;throw Error();},1800,lease));
  assert.deepEqual(peers.map(p=>反代质量(p).attempts),[0,0]);
});
