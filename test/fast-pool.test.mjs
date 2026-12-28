import assert from 'node:assert/strict';
import test from 'node:test';
import {
  保留可用速度, 整理线路选项, 编排优选节点, 解析优选文本, 解析优选源, 解析多线测速文本
} from '../src/route-optimizer-core.mjs';

test('OPT_POOL 仅保留前六个不同的 HTTPS 源，不发送运营商标签', () => {
  const 有效 = Array.from({ length: 6 }, (_, i) => `https://example.org/${i}.csv#移动`);
  const 来源 = 整理线路选项({
    optPool: [
      'https://localhost./', 'http://example.org/', 'https://[::ffff:127.0.0.1]/',
      'https://[fd00::1]/', 'https://169.254.169.254/', 'https://metadata.google.internal./',
      'https://name@example.org/', 有效[0], 'https://EXAMPLE.org:443/0.csv#电信',
      ...有效, 'https://example.org/7.csv'
    ].join('\n')
  });
  assert.deepEqual(来源.pool, 有效);
  assert.deepEqual(解析优选源(有效[0]), { url: 'https://example.org/0.csv', isp: '移动' });
  assert.equal(解析优选源('https://example.org/0.csv#未知').isp, '');
});

test('CloudflareSpeedTest CSV 识别带 BOM 的表头，按下载速度、丢包率和网段过滤', () => {
  const 文本 = [
    '\uFEFFIP 地址,已发送,已接收,丢包率,平均延迟,下载速度 (MB/s),地区码',
    '104.18.1.1,4,4,0.00,48.27,"10.50",HKG',
    '104.18.2.1,4,4,0.00,11.6,0.99,NRT',
    '104.18.3.1,4,3,0.25,19.33,13.5,SIN',
    '104.18.4.1,4,4,0.00,0,3.2,FRA',
    '127.0.0.1,4,4,0.00,1.00,50.5,LAX',
    '8.8.8.8,4,4,0.00,1.00,50.5,LAX',
    '104.19.5.1,4,4,0.00,1.00,Infinity,LAX',
    '104.19.6.1,4,4,0%,10.30,1.00,IAD'
  ].join('\r\n');
  const 列表 = 解析优选文本(文本, { fallbackName: '电信' });
  assert.deepEqual(列表.map(项 => [项.ip, 项.isp, 项.speed, 项.latency, 项.region]), [
    ['104.18.1.1', '电信', 10.5, 48.27, 'HK'],
    ['104.19.6.1', '电信', 1, 10.3, 'US']
  ]);
  assert.equal(解析优选文本(文本, { maxLines: 1 }).length, 1);
  assert.equal(解析优选文本(文本)[0].isp, '多线');
  assert.deepEqual(解析优选文本(文本.replace('MB/s', 'Mbps')), []);
  const 停用电信 = 整理线路选项({ ispTelecom: 'no' });
  assert.deepEqual(编排优选节点(列表, 停用电信), []);
});

test('CF筛选严格核对 IP、端口、速度、丢包率和延迟，不传递来源文本', () => {
  const 行 = '104.18.1.1:443#CF筛选 | 1.9ms | 丢包0% | 速度51.02MB/s | 机房IAD | 外部名称';
  const 错误行 = [
    行.replace(':443', ':8443'), 行.replace('104.18.1.1', '10.2.3.4'),
    行.replace('104.18.1.1', '8.8.8.8'), 行.replace('CF筛选', '电信'),
    行.replace('51.02', '0.95'), 行.replace('51.02MB/s', '70Mbps'),
    行.replace('1.9ms', '0ms'), 行.replace('0%', '10%'), 行.replace('0%', '0.5%')
  ];
  assert.deepEqual(解析多线测速文本(错误行.join('\n')), []);
  assert.deepEqual(解析多线测速文本(行), [{
    ip: '104.18.1.1', port: 443, kind: 'v4', isp: '多线', tier: 1, speed: 51.02,
    latency: 1.9, sourced: true, region: 'US'
  }]);
});

test('多线可独立生成订阅，每个 /24 只取最快的一条，最多 12 条', () => {
  const 文本 = Array.from({ length: 16 }, (_, i) => [
    `104.18.${i}.1:443#CF筛选 | 3.2ms | 丢包0% | 速度1MB/s`,
    `104.18.${i}.2:443#CF筛选 | 3.5ms | 丢包0% | 速度${i + 2}MB/s`
  ].join('\n')).join('\n');
  const 列表 = 编排优选节点(保留可用速度(解析多线测速文本(文本)), 整理线路选项());
  assert.equal(列表.length, 12);
  assert.equal(列表[0].speed, 17);
  assert.ok(列表.every(项 => 项.ip.endsWith('.2') && 项.isp === '多线'));
});

test('主力按运营商增加高速候选，先去重、分散网段，再补仅有延迟的备选', () => {
  const 样本 = { ip: '104.18.1.2', kind: 'v4', isp: '电信', port: 443, tier: 1, speed: 0, latency: 1 };
  const 电信 = Array.from({ length: 24 }, (_, i) => ({
    ...样本, ip: `104.18.${i}.1`, speed: i + 2, latency: 45
  }));
  const 候选 = 保留可用速度([
    ...电信, ...电信, { ...样本, speed: 1 }, { ...样本, ip: '104.17.2.1' },
    { ...样本, ip: '104.17.3.1', isp: '移动', speed: 2 },
    { ...样本, ip: '104.17.4.1', speed: 100, failureStreak: 2 }
  ]);
  assert.equal(候选.filter(项 => 项.isp === '电信' && 项.speed >= 1).length, 24);
  assert.equal(候选.length, 26);
  assert.ok(!候选.some(项 => 项.ip === 样本.ip || 项.failureStreak === 2));
  const 最终 = 编排优选节点(候选, 整理线路选项());
  assert.deepEqual(最终.slice(0, 2).map(项 => 项.ip), ['104.18.23.1', '104.17.3.1']);
  assert.equal(最终.at(-1).speed, 0);
});
