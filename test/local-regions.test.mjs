import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, truncateSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../scripts/summarize-regions.mjs', import.meta.url));
const header = 'IP 地址,已发送,已接收,丢包率,平均延迟,下载速度(MB/s),地区码';

function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'iam5-csv-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return {
    write: (name, text) => writeFileSync(join(dir, name), text),
    run: (...args) => spawnSync(process.execPath, [script, ...args], { cwd: dir, encoding: 'utf8' }),
    dir
  };
}

test('汇总本地测速表，按 IP 和端口去重，缺少地区时才使用兜底', t => {
  const { write, run } = fixture(t);
  write('one.csv', [
    '\uFEFF' + header,
    '104.18.1.1,4,4,0,20,3.2,FRA',
    '104.18.1.2,4,4,0,14,4.0,',
    '104.18.1.3,4,4,0,14,1.0,SYD',
    '2606:4700::1,4,4,0,27,2.5,SEA',
    '2606:4700:0:0:0:0:0:1,4,4,0,15,2.5,AMS',
    '104.18.1.4,4,3,0.25,10,9.0,NRT',
    '104.18.1.5,4,4,0,25,0.99,NRT',
    '127.0.0.1,4,4,0,2,50,NRT'
  ].join('\r\n'));
  write('two.csv', [
    'IP,Port,TLS,Loss Rate,Avg Latency,Download Speed (MB/s),Colo',
    '104.18.1.1,443,true,0,25,4.1,IAD',
    '104.18.1.1,8443,true,0,25,4.1,JP',
    '104.18.1.6,8443,false,0,25,4.1,JP'
  ].join('\n'));
  const result = run('--region', 'SG', 'one.csv', 'two.csv');
  assert.equal(result.status, 0);
  assert.equal(result.stderr, '');
  assert.doesNotMatch(result.stdout, /104\.18|2606:4700|\.csv/);
  const summary = JSON.parse(result.stdout);
  assert.equal(summary.validRows, 7);
  assert.equal(summary.uniqueAddresses, 4);
  assert.equal(summary.uniqueEndpoints, 5);
  assert.deepEqual(summary.byContinent, { AS: 2, EU: 1, NA: 1, other: 1 });
  assert.match(summary.note, /未验证/);
});

test('读取超过 80 行的无地区表，任何缺少地区的结果单列为未归类', t => {
  const { write, run } = fixture(t);
  write('input.csv', ['IP地址,丢包率,平均延迟,下载速度(MB/s)',
    ...Array.from({ length: 100 }, (_, i) => `104.18.0.${i + 1},0,8,5`)
  ].join('\n'));
  assert.equal(JSON.parse(run('input.csv').stdout).byContinent.other, 100);
  assert.equal(JSON.parse(run('--region', 'EU', 'input.csv').stdout).byContinent.EU, 100);
});

test('拒绝网址、非测速表、错误地区及超限文件，不回显敏感参数', t => {
  const { dir, run, write } = fixture(t);
  write('secret.csv', '104.18.1.1:443#JP 50MB/s');
  write('large.csv', header);
  truncateSync(join(dir, 'large.csv'), 4 * 1024 * 1024 + 1);
  for (const args of [['https://example.org/secret.csv'], ['secret.csv'], ['--region', 'secret', 'large.csv'],
    ['--secret'], ['large.csv'], ['secret-missing.csv']]) {
    const result = run(...args);
    assert.equal(result.status, 1);
    assert.equal(result.stdout, '');
    assert.doesNotMatch(result.stderr, /secret|104\.18|example\.org/);
  }
});
