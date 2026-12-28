import assert from 'node:assert/strict';
import { register } from 'node:module';
import test from 'node:test';

register(new URL('./cf-hook.mjs', import.meta.url));
const { default: worker } = await import('../_worker.js');

const policies = [
  { name: '🤖 OpenAI', api: 'Codex API', url: 'https://api.openai.com/v1/models', suffixes: ['openai.com', 'chatgpt.com'], hosts: [] },
  {
    name: '🪐 Antigravity', api: 'Antigravity API', url: 'https://cloudcode-pa.googleapis.com/v1internal:loadCodeAssist',
    suffixes: ['antigravity.google', 'antigravity.google.com'],
    hosts: ['cloudcode-pa.googleapis.com', 'daily-cloudcode-pa.googleapis.com', 'accounts.google.com', 'oauth2.googleapis.com']
  }
];

function section(lines, name) {
  const start = lines.indexOf(name);
  assert.notEqual(start, -1, name);
  const end = lines.findIndex((line, i) => i > start && /^\[|^\S+?:$/.test(line));
  return lines.slice(start + 1, end === -1 ? undefined : end);
}

function checkSingBox(config) {
  const rules = config.route.rules;
  const google = rules.findIndex(rule => rule.rule_set === 'geosite-google');
  for (const { name, api, url, suffixes, hosts } of policies) {
    const group = config.outbounds.find(item => item.tag === name);
    assert.equal(group?.type, 'selector', name);
    assert.ok(group.outbounds.includes('LocalA-01'), name);
    assert.equal(group.default, api);
    assert.equal(group.outbounds[0], api);
    const check = config.outbounds.find(item => item.tag === api);
    assert.equal(check.type, 'urltest');
    assert.equal(check.url, url);
    assert.ok(check.outbounds.includes('LocalA-01'));
    assert.ok(!check.outbounds.includes('direct'));
    const index = rules.findIndex(rule => rule.outbound === name && rule.domain_suffix);
    assert.ok(index >= 0 && index < google, name);
    for (const suffix of suffixes) assert.ok(rules[index].domain_suffix.includes(suffix), suffix);
    for (const host of hosts) assert.ok(rules[index].domain.includes(host), host);
  }
}

function checkText(target, text) {
  const clash = target === 'clash';
  const qx = target === 'quanx';
  const lines = text.split(/\r?\n/);
  const groups = section(lines, clash ? 'proxy-groups:' : qx ? '[policy]' : '[Proxy Group]');
  const rules = section(lines, clash ? 'rules:' : qx ? '[filter_local]' : '[Rule]');
  for (const { name, api, url, suffixes, hosts } of policies) {
    if (clash) {
      const group = groups.join('\n').split('\n  - name: ').find(block => block.startsWith(`"${name}"\n`));
      assert.ok(group, name);
      assert.ok(group.includes('type: select\n    proxies:\n      - "' + api + '"\n      - "⚡ 自动选择"'));
      const check = groups.join('\n').split('\n  - name: ').find(block => block.startsWith('"' + api + '"\n'));
      assert.match(check, /type: fallback/);
      assert.ok(check.includes('url: ' + url));
      assert.ok(check.includes('expected-status: "200-299/400-499"'));
      assert.ok(check.includes('- "LocalA-01"'));
      assert.doesNotMatch(check, /DIRECT|全球直连/);
      assert.match(group, /- "LocalA-01"/);
    } else {
      const prefix = qx ? `static=${name},` : `${name} = select,`;
      const group = groups.find(line => line.startsWith(prefix));
      assert.ok(group?.split(/,\s*/).includes('LocalA-01'), name);
    }
    const checkRule = (type, host) => {
      const rule = `${clash ? '  - ' : ''}${type},${host},${name}`;
      assert.ok(rules.includes(rule), rule);
      if (clash) assert.ok(rules.indexOf(rule) < rules.indexOf('  - RULE-SET,google,🌐 谷歌服务'));
    };
    for (const suffix of suffixes) checkRule(qx ? 'host-suffix' : 'DOMAIN-SUFFIX', suffix);
    for (const host of hosts) checkRule(qx ? 'host' : 'DOMAIN', host);
  }
}

for (const target of ['clash', 'surge', 'loon', 'quanx', 'singbox']) {
  test(`${target} 订阅将 Codex、Antigravity 规则指向含实际节点的独立选择组`, async t => {
    t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 503 }));
    // Surge 仅导出 Trojan 节点，避免无节点时的 DIRECT 回退掩盖分组错误。
    const env = {SUB_TOKEN: crypto.randomUUID(),
      u: crypto.randomUUID(), ev: 'no', et: 'yes', ECH_REQUIRED: 'no', OPT_PROBE: 'no',
      yx: '1.2.3.4:443#LocalA,5.6.7.8:443#LocalB'
    };
    const req = new Request(`https://example.com/${env.SUB_TOKEN}/sub?target=${target}`);
    const res = await worker.fetch(req, env, { waitUntil() {} });
    assert.equal(res.status, 200);
    if (target === 'singbox') checkSingBox(await res.json());
    else checkText(target, await res.text());
  });
}
