import assert from 'node:assert/strict';
import { register } from 'node:module';
import test from 'node:test';
import { verifyPages, workerBuild } from '../scripts/verify-pages.mjs';

register(new URL('./cf-hook.mjs', import.meta.url));
const { default: worker } = await import('../_worker.js');

test('上线检查只访问公开路径，拒绝旧版本和静态成功页', async () => {
  const build = workerBuild();
  const deployed = await verifyPages((url, init) => {
    assert.equal(url, 'https://iam5.pages.dev/robots.txt?build=' + build);
    assert.equal(init.redirect, 'error');
    return worker.fetch(new Request(url, init), {}, {});
  });
  assert.equal(deployed, build);
  await assert.rejects(verifyPages(() => new Response('Disallow: /')), /未确认/);
  await assert.rejects(verifyPages(() => new Response('OK', {headers: {'X-Iam5-Build': build}})), /未确认/);
});

test('多线源在其余源重定向时仍可下发并缓存，遵守 workerd 的 redirect 限制', async t => {
  const redirects = [];
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async (input, init) => {
    const url = new URL(input);
    if (url.hostname === 'cloudflare-dns.com') return Response.json({Answer: []});
    redirects.push(init?.redirect);
    if (init?.redirect !== 'manual') throw new TypeError('Invalid redirect value');
    if (url.hostname === 'raw.githubusercontent.com' && url.pathname.endsWith('/result/clean-ips.txt')) {
      calls++;
      return new Response(Array.from({length: 12}, (_, i) =>
        `104.18.${i}.7:443#CF筛选 | 3.2ms | 丢包0% | 速度3.5MB/s`).join('\n'));
    }
    return new Response('104.19.1.1:443#电信 | 90MB/s', {status: 302, headers: {Location: 'https://other.example.org/'}});
  });
  const env = {u: crypto.randomUUID(), OPT_PROBE: 'no', ECH_REQUIRED: 'no'};
  const get = () => worker.fetch(new Request('https://example.org/' + env.u + '/sub'), env, {});
  const first = await get();
  assert.equal(first.status, 200);
  assert.match(first.headers.get('X-Opt'), /;selected=12;/);
  const lines = Buffer.from(await first.text(), 'base64').toString('utf8').trim().split('\n');
  assert.equal(lines.filter(line => new URL(line).hostname.startsWith('104.18.')).length, 12);
  assert.ok(!lines.some(line => new URL(line).hostname === '104.19.1.1'));
  const second = await get();
  assert.match(second.headers.get('X-Opt'), /;cache=fresh;/);
  assert.equal(calls, 1);
  assert.ok(redirects.length >= 5 && redirects.every(mode => mode === 'manual'));
});

test('区域直链去重后进入三地候选，两个 API 组各自覆盖三地，版本号与 robots 一致', async t => {
  const files = {
    JP: '104.18.100.2#jp 【日本】 JP',
    DE: '104.18.101.3#de 【德国】 DE',
    US: '104.18.102.4#us 【美国】 US',
    SG: '104.18.103.5#sg 【新加坡】 SG',
    NL: '104.18.104.6#nl 【荷兰】 NL'
  };
  const seen = [];
  t.mock.method(globalThis, 'fetch', async input => {
    const url = new URL(input);
    const file = url.pathname.match(/^\/gslege\/CloudflareIP\/main\/(\w+)\.txt$/);
    if (url.hostname === 'raw.githubusercontent.com' && file) {
      seen.push(file[1]);
      return new Response(files[file[1]] + '\n127.0.0.1#invalid\n104.18.200.1:8080#not-443');
    }
    if (url.hostname === 'speed.example.org') {
      assert.equal(url.hash, '');
      return new Response('IP 地址,已发送,已接收,丢包率,平均延迟,下载速度(MB/s)\n104.19.1.2,4,4,0,10,12');
    }
    return new Response(null,{status: 503});
  });
  const env = {u: crypto.randomUUID(), OPT_PROBE:'no', ECH_REQUIRED:'no',
    OPT_POOL:'https://speed.example.org/result.csv#多线@EU'};
  const request = path => worker.fetch(new Request('https://example.org/'+path), env, {});
  const sub = await request(env.u + '/sub?target=clash');
  const build = sub.headers.get('X-Iam5-Build');
  assert.match(build, /^[0-9a-f]{16}$/);
  assert.equal((await request('robots.txt')).headers.get('X-Iam5-Build'), build);
  assert.deepEqual(seen.sort(), Object.keys(files).sort());
  assert.match(sub.headers.get('X-Opt'), /;AS=2\/0;EU=3\/1;NA=1\/0;/);
  const yaml = await sub.text();
  assert.doesNotMatch(yaml, /104\.18\.200\.1/);
  for (const name of ['Codex API','Antigravity API']) {
    const group = yaml.split('  - name: "'+name+'"')[1].split('  - name:')[0];
    assert.match(group, /亚洲/);
    assert.match(group, /欧洲/);
    assert.match(group, /北美/);
  }
  seen.length=0;
  env.OPT_REGIONAL='no';
  const disabled = await request(env.u + '/sub?target=clash');
  assert.equal(seen.length,0);
  assert.doesNotMatch(await disabled.text(), /104\.18\.10[0-4]\./);
});
