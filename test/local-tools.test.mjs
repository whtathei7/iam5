import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

const root = new URL('../', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');
const script = 'scripts/configure-openclash-codex.sh';
const installer = 'scripts/install-codex-node-pool.ps1';

function check(...args) {
  const temp = mkdtempSync(join(tmpdir(), 'iam5-check-'));
  const result = spawnSync('sh', [script, '--check', ...args], {
    cwd: root, encoding: 'utf8', timeout: 5000, env: {PATH: process.env.PATH, TMPDIR: temp}
  });
  assert.deepEqual(readdirSync(temp), [], '参数检查不得留下订阅或配置副本');
  rmdirSync(temp);
  assert.ifError(result.error);
  return result;
}

test('代理、控制器、DNS 及订阅服务默认只监听回环，分组按需低频检测', () => {
  const clash = read('deploy/openclash/codex-smart.yaml.template');
  assert.match(clash, /^allow-lan: false$/m);
  assert.match(clash, /^bind-address: 127\.0\.0\.1$/m);
  assert.match(clash, /^external-controller: 127\.0\.0\.1:9090$/m);
  assert.match(clash, /^  listen: 127\.0\.0\.1:1053$/m);
  const intervals = [...clash.matchAll(/^\s+interval: (\d+)$/gm)].map(m => Number(m[1]));
  assert.ok(intervals.length >= 3 && intervals.every(i => i >= 3600));
  assert.doesNotMatch(clash, /lazy: false|0\.0\.0\.0:/);
  const pool = read('deploy/subs-check/config.example.yaml');
  assert.match(pool, /^listen-port: "127\.0\.0\.1:8199"$/m);
  assert.match(pool, /^enable-web-ui: false$/m);
  assert.match(pool, /^sub-urls-remote: \[\]$/m);
  assert.match(pool, /^cron-expression: "17 \*\/12 \* \* \*"$/m);
});

test('仅显式指定可信内网才读取异机订阅，支持三个 RFC 1918 网段', () => {
  assert.equal(check().status, 0);
  assert.equal(check('http://127.0.0.1:8199/sub/all.yaml').status, 0);
  for (const ip of ['10.1.2.3', '172.16.0.1', '172.31.254.1', '192.168.3.15']) {
    const url = 'http://' + ip + ':8199/sub/all.yaml';
    assert.equal(check(url).status, 2);
    const result = check('--trusted-lan', url);
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /未联网/);
  }
});

test('拒绝公网、非标准地址、额外参数、凭据和 YAML 注入，错误不回显输入', () => {
  const base = 'http://192.168.1.5:8199/sub/all.yaml';
  const bad = ['0.0.0.0', '127.0.0.1', '169.254.169.254', '172.15.255.254', '172.32.0.1',
    '192.168.256.1', '10.00.0.1', '10.0.1', '10.0.1.1.', '192.0.2.1', 'router.lan',
    '[::1]', 'user:PRIVATE@10.1.2.3'].map(ip => 'http://' + ip + ':8199/sub/all.yaml');
  bad.push(base + '?key=PRIVATE', base + '#PRIVATE', base + '"\nallow-lan: true',
    base.replace(':8199', ':80'), base.replace('all.yaml', 'other.yaml'), base.replace('http:', 'file:'));
  for (const url of bad) {
    const result = check('--trusted-lan', url);
    assert.equal(result.status, 2);
    assert.doesNotMatch(result.stdout + result.stderr, /PRIVATE|allow-lan/);
  }
  assert.equal(check('--trusted-lan', base, '--extra').status, 2);
});

test('Windows 安装器要求本机私网地址和 HTTPS 订阅，配置私有且不输出密钥', () => {
  const ps = read(installer);
  assert.match(ps, /if \(-not \$TrustedLanAddress\) \{ return '127\.0\.0\.1' \}/);
  assert.match(ps, /Get-NetIPAddress -AddressFamily IPv4/);
  assert.match(ps, /\$url\.Scheme -ne 'https'/);
  assert.match(ps, /\$url\.UserInfo/);
  assert.match(ps, /SetAccessRuleProtection\(\$true, \$false\)/);
  assert.match(ps, /Set-Acl -LiteralPath \$directory/);
  assert.match(ps, /Get-FileHash .* -Algorithm SHA256/);
  assert.doesNotMatch(ps, /(?:Write-\w+|throw)\s+[^\n]*\$(?:apiKey|cleanSources|SourceUrl|sourceLines)\b/i);
  assert.ok(ps.indexOf('if ($CheckOnly)') < ps.indexOf('Invoke-WebRequest'));
});

test('离线订阅链接保留令牌大小写，不联网，不接受带路径的域名，退出时清空', async () => {
  const {createHash} = await import('node:crypto');
  const {runInNewContext} = await import('node:vm');
  const html = read('deploy/openclash/subscription.html');
  const script = html.split('<script>')[1].split('</script>')[0];
  assert.ok(html.includes("script-src 'sha256-"+createHash('sha256').update(script).digest('base64')+"'"));
  assert.match(html,/connect-src 'none'/);
  const fields = Object.fromEntries([...html.matchAll(/ id="([a-zA-Z]+)"/g)].map(m=>[m[1],{}]));
  const events = {};
  runInNewContext(script, {document:{getElementById:id=>fields[id]},window:{addEventListener:(k,v)=>events[k]=v}});
  fields.host.value = 'Test.example.com';
  fields.token.value = 'A1_abc-Z'.repeat(6);
  fields.token.oninput();
  assert.equal(fields.link.value, 'https://test.example.com/'+fields.token.value+'/sub?target=clash');
  fields.host.value = 'test.example.com/path';
  fields.host.oninput();
  assert.equal(fields.link.value,'');
  events.pagehide();
  assert.equal(fields.token.value,'');
  assert.equal(fields.copyLink.disabled,true);
});
