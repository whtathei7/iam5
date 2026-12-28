import assert from 'node:assert/strict';
import { register } from 'node:module';
import test from 'node:test';
import { createTrafficGuard, guardLimits } from '../src/traffic-guard.mjs';
register(new URL('./cf-hook.mjs', import.meta.url));
const {default:worker} = await import('../_worker.js');

const env = {
  U:crypto.randomUUID(), SUB_TOKEN:crypto.randomUUID(), ADMIN_TOKEN:crypto.randomUUID(),
  yx:'104.18.1.2:443#fixture', ECH_REQUIRED:'no', ech:'no'
};
const download = '/' + env.SUB_TOKEN + '/sub?target=clash';
const admin = {Authorization: 'Bearer ' + env.ADMIN_TOKEN};
const get = (path, overrides = {}, init = {}) => worker.fetch(new Request('https://example.org' + path, init),
  {...env, ...overrides}, {});
const status = overrides => get('/admin/status',overrides,{headers:admin});

test('新旧路径与三种权限互相隔离，默认启用反代选择，空池不转发', async () => {
  const res = await status({p:'old.example.net'});
  const data = await res.json();
  assert.equal(data.version,'4.1.0');
  assert.equal(data.proxyEnabled,false);
  assert.equal(data.reverse.enabled,true);
  assert.equal(data.reverse.configuredMode,'auto');
  assert.equal(data.reverse.mode,'off');
  assert.equal(data.reverse.upstreamCount,0);
  for (const secret of [env.U,env.SUB_TOKEN,env.ADMIN_TOKEN,'up.example.net']) assert.ok(!JSON.stringify(data).includes(secret));
  for (const wrong of [env.SUB_TOKEN,env.U]) {
    const req = await get('/admin/status', {}, {headers:{Authorization:'Bearer ' + wrong}});
    assert.equal(req.status,404);
  }
  for (const wrong of [env.ADMIN_TOKEN,env.U]) assert.equal((await get('/'+wrong+'/sub')).status,404);
  assert.equal((await get('/'+env.U+'/api/config')).status,404);
  assert.equal((await get('/',{}, {headers:{Upgrade:'websocket'}})).status,404);
  assert.equal((await get('/',{EX:'yes'}, {method:'POST'})).status,404);
  assert.equal((await status({SUB_TOKEN:env.U})).status,503);
  assert.equal((await status({ADMIN_TOKEN:env.SUB_TOKEN})).status,503);
  assert.equal((await status({INDEPENDENT_ENDPOINTS:'https://example.net/'+env.ADMIN_TOKEN})).status,503);
  const sub = await get(download);
  assert.equal(sub.status,200);
  assert.match(sub.headers.get('cache-control'),/no-store/);
  const yaml = await sub.text();
  assert.ok(yaml.includes(env.U));
  assert.ok(!yaml.includes(env.ADMIN_TOKEN) && !yaml.includes(env.SUB_TOKEN));
  assert.match(yaml,/allow-lan: false/);
  assert.match(yaml,/DOMAIN,api.exchange.coinbase.com,iam5-Markets/);
  assert.match(yaml,/DOMAIN,api.kraken.com,iam5-Markets/);
  assert.doesNotMatch(yaml,/iam5-authorized|interval: 600\b/);
  const backup = await (await get(download, {LOCAL_BACKUP_PROVIDER:'yes'})).text();
  assert.match(backup,/type: file\s+path: .\/proxy_provider\/iam5-authorized.yaml/);
  const group = name => backup.split('  - name: "'+name+'"\n')[1].split('\n  - name: ')[0];
  assert.doesNotMatch(group('⚡ 自动选择'),/iam5-authorized/);
  assert.match(group('iam5-机场备用'),/type: select\s+use: \[iam5-authorized\]/);
  assert.match(group('iam5-主备'),/type: fallback[\s\S]*proxies:\s+- "⚡ 自动选择"\s+use: \[iam5-authorized\]/);
  for (const name of ['Codex API','Antigravity API']) {
    assert.match(group(name),/type: fallback/);
    assert.match(group(name),/use: \[iam5-authorized\]/);
  }
  for (const name of ['🚀 节点选择','iam5-Markets']) {
    assert.match(group(name),/proxies:\s+- "iam5-主备"\s+- "iam5-机场备用"/);
  }
  for (const name of ['🤖 OpenAI','🪐 Antigravity']) assert.match(group(name),/iam5-机场备用/);
});

test('服务器显式关闭和客户端改写参数不会启动代理，无传统共享链式出口', async () => {
  const opts = {PROXY_ENABLED:'yes', ev:'no', et:'no', ex:'no'};
  assert.equal((await get('/',opts,{headers:{Upgrade:'websocket'}})).status,404);
  assert.equal((await get(download,opts)).status,404);
  for (const k of ['s','p','wk','rm','qj']) {
    assert.equal((await get('/?'+k+'=ignored',{PROXY_ENABLED:'yes',ex:'yes'},{method:'POST'})).status,404);
  }
  assert.equal((await get(download.replace('clash','jk'),{jk:'yes'})).status,404);
  assert.equal((await get(download,{SUBSCRIPTION_ENABLED:'no'})).status,404);
  assert.equal((await status({ADMIN_ENABLED:'no'})).status,404);
});

test('紧急开关覆盖所有传输，两级开关异常时拒绝访问',async () => {
  for (const cfg of [{EMERGENCY_STOP:'yes'}, {EMERGENCY_STOP:'typo'},
    {SAFETY:{get:async()=>null}}, {SAFETY:{get:async()=>{throw Error()}}}]) {
    const opts = {...cfg,PROXY_ENABLED:'yes',ex:'yes'};
    for (const request of [status(opts),get(download,opts), get('/',opts,{method:'POST'}),
      get('/',opts,{headers:{Upgrade:'websocket'}})]) assert.equal((await request).status,503);
  }
  assert.equal((await status({SAFETY:{get:async key=>key==='iam5:stop'?'no':null}})).status,200);
  assert.equal((await get('/robots.txt',{EMERGENCY_STOP:'on'})).status,503);
});

test('配置接口仅能读写偏好，阻止旧 KV 的敏感字段和反代注入', async () => {
  const values = new Map([['v4:preferences', JSON.stringify({optLimit:'20',s:'hidden',p:'ignore'})]]);
  const C = {get:async key=>values.get(key),put:async (key,v)=>values.set(key,v)};
  const config = body=>get('/admin/config',{C}, {method:body?'PUT':'GET',body:JSON.stringify(body),
    headers:{...admin,'Content-Type':'application/json'}});
  assert.deepEqual(await (await config()).json(), {optLimit:'20'});
  for (const bad of [{optLimit:'999'}, {optPool:'other'}, {PROXY_ENABLED:'yes'}, {optRegion:'x'.repeat(2400)}])
    assert.equal((await config(bad)).status,400);
  assert.equal((await config({optRegion:'AS',optLimit:'12'})).status,200);
  assert.deepEqual(await (await config()).json(), {optRegion:'AS',optLimit:'12'});
});

test('连接限额、流量超限熔断、冷却、认证节流和幂等回收', t => {
  t.mock.timers.enable({apis:['setTimeout']});
  let now=0, cleaned=0;
  const guard=createTrafficGuard(()=>now);
  const limits=guardLimits({MAX_CONNECTIONS:2,MAX_BYTES_PER_MINUTE:9,FAILURE_THRESHOLD:2});
  const dial=()=>guard.acquire(limits,'client');
  const a=dial(), b=dial();
  assert.equal(dial(),null);
  for (const s of [a,b]) {s.verified();s.onClose(()=>cleaned++);}
  a.count('up',4);
  b.count('down',5);
  assert.throws(()=>a.count('down',1));
  assert.equal(guard.status().uploadBytes,4);
  assert.equal(guard.status().downloadBytes,5);
  assert.equal(guard.status().circuit,'bytes');
  assert.ok(a.closed && b.closed);
  assert.throws(()=>b.count('up',1),/Session closed/);
  t.mock.timers.tick(5000);
  assert.equal(guard.status().active,0);
  guard.stop();
  assert.equal(cleaned,2);
  assert.equal(dial(),null);
  now+=60001;
  for(let i=0;i<2;i++){const l=dial();l.verified();l.failed();}
  assert.equal(guard.status().circuit,'connect');
  assert.equal(dial(),null);
  now+=60001;
  for(let i=0;i<10;i++)dial().invalid();
  assert.equal(guard.status().dialFailures,2);
  assert.equal(dial(),null);
  now+=60001;
  assert.ok(dial());
  guard.stop();
  t.mock.timers.tick(5000);
  assert.throws(()=>guardLimits({MAX_CONNECTIONS:'0'}));
});

test('活动连接定时读取停用信号并强制释放',async t=>{
  t.mock.timers.enable({apis:['setTimeout','Date'],now:0});
  const guard=createTrafficGuard();
  const lease=guard.acquire(guardLimits({}),'local',async()=>true);
  lease.verified();
  t.mock.timers.tick(10000);
  t.mock.timers.tick(50000);
  await Promise.resolve();
  assert.ok(lease.closed);
  const idle=guard.acquire(guardLimits({}),'local');
  t.mock.timers.tick(10000);
  assert.ok(idle.closed);
  assert.equal(guard.status().expired,1);
});

test('XHTTP 校验 UUID 后才建连，首包与下行都计入配额，回收后可复用名额', async () => {
  const opts = {...env,EX:'yes',PROXY_ENABLED:'yes',MAX_CONNECTIONS:1};
  let opened = 0;
  const done = [];
  const send = key => worker.fetch({
    url:'https://example.org/',method:'POST',headers:new Headers(),
    fetcher:{connect({hostname,port}){
      assert.equal(hostname,'echo.test');
      assert.equal(port,443);
      opened++;
      const echo = new TransformStream();
      return {opened:Promise.resolve(),readable:echo.readable,writable:echo.writable,close(){}};
    }},
    body:{getReader:()=>({
      readAtLeast:async()=>({done:false,value:Uint8Array.of(0,...Buffer.from(key.replaceAll('-',''),'hex'),0,
        1,1,187,2,9,...Buffer.from('echo.test'),7,6,5)}),
      read:async()=>({done:true}), cancel:async()=>{}
    })}
  },opts,{waitUntil:p=>done.push(p)});
  assert.equal((await send(env.SUB_TOKEN)).status,404);
  assert.equal(opened,0);
  const first = await send(env.U);
  assert.equal((await send(env.U)).status,429);
  assert.deepEqual([...new Uint8Array(await first.arrayBuffer())],[0,0,7,6,5]);
  await Promise.all(done);
  assert.equal(opened,1);
  const stats = (await (await status()).json()).traffic;
  assert.equal(stats.active,0);
  assert.equal(stats.uploadBytes,3);
  assert.equal(stats.downloadBytes,5);
});

test('状态页与订阅只展示必要信息，认证前不请求授权清单，关闭时忽略两个来源', async t => {
  const reads = t.mock.method(globalThis,'fetch',async()=>new Response(null,{status:503}));
  const config = {
    PROXYIP_POOL:'private.provider.example:443#DE',
    PROXYIP_FEED_URL:'https://relay.provider.example/list.txt',
    PROXY_ENABLED:'yes', EX:'yes'
  };
  const data = await (await status(config)).json();
  assert.equal(data.reverse.upstreamCount,1);
  assert.equal(data.reverse.mode,'auto');
  assert.equal(data.reverse.feed,'pending');
  assert.equal(data.reverse.quality[0].dialMs,null);
  assert.doesNotMatch(JSON.stringify(data),/provider\.example|list\.txt/);
  assert.doesNotMatch(await (await get(download,config)).text(),/provider\.example|list\.txt/);
  assert.equal((await get('/',config,{method:'POST'})).status,404);
  for (const opt of [{REVERSE_PROXY_ENABLED:'no'}, {PROXYIP_MODE:'invalid'}, {QJ:'only'}]) {
    const reverse=(await (await status({...config,...opt})).json()).reverse;
    assert.equal(reverse.mode,'off');
    assert.deepEqual(reverse.quality,[]);
  }
  assert.equal(reads.mock.callCount(),0);
});
