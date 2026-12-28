import assert from 'node:assert/strict';
import test from 'node:test';
import { collectCandidates, formatCandidates } from '../scripts/export-candidates.mjs';

test('公开入口只读固定 HTTPS 名单，筛掉无效 IP 和测速行，不继承来源备注', async t => {
  const urls = [];
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    urls.push([url, init]);
    if (url.endsWith('/clean-ips.txt')) return new Response([
      '104.18.20.4:443#CF筛选 | 4ms | 丢包0% | 速度4.5MB/s | 机房NRT',
      '104.18.21.4:443#CF筛选 | 4ms | 丢包1% | 速度9MB/s | 机房NRT',
      '104.18.22.4:443#CF筛选 | 4ms | 丢包0% | 速度7MB/s | 机房FRA'
    ].join('\n'));
    if (url.endsWith('/JP.txt')) return new Response('104.18.20.4#JP\n104.18.23.1#JP PRIVATE\n10.1.1.1\n8.8.8.8');
    if (url.endsWith('/SG.txt')) return new Response('104.18.24.1#SG', {status:302});
    return new Response(null, {status:503});
  });
  const {nodes, sources, contributing} = await collectCandidates('AS');
  assert.equal(nodes.length, 2);
  assert.equal(sources, 4);
  assert.equal(contributing, 2);
  assert.equal(urls.length, 4);
  assert.ok(urls.every(([url, init]) => url.startsWith('https://raw.githubusercontent.com/') &&
    init.redirect === 'manual' && !init.headers.Authorization));
  const csv = formatCandidates(nodes);
  assert.match(csv, /104\.18\.20\.4,443,AS,JP,clean-ips.txt,4\.5,4,unverified/);
  assert.match(csv, /104\.18\.23\.1,443,AS,JP,JP.txt,,,unverified/);
  assert.doesNotMatch(csv, /PRIVATE/);
});

test('拒绝命令行自定义源，丢弃超大响应，空结果不填入随机地址', async t => {
  const mock = t.mock.method(globalThis, 'fetch', async () =>
    new Response('104.18.21.1#JP\n' + 'X'.repeat(256 * 1024)));
  await assert.rejects(collectCandidates('https://example.org'), /无效/);
  assert.equal(mock.mock.callCount(), 0);
  assert.deepEqual(await collectCandidates(), {nodes: [], sources: 7, contributing: 0});
});
