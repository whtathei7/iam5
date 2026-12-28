import assert from 'node:assert/strict';
import { register } from 'node:module';
import test from 'node:test';

register(new URL('./cf-hook.mjs', import.meta.url));
const { default: worker } = await import('../_worker.js');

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
