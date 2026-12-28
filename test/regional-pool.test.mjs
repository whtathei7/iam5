import assert from 'node:assert/strict';
import test from 'node:test';
import {
  地区大洲, 整理线路选项, 解析地区候选, 解析优选源, 解析优选文本, 解析多线测速文本, 解析区域测速表,
  挑选测活样本, 挑选自动最快节点, 保留可用速度, 编排优选节点, 可持久化节点, 标注保底, 生成入口节点
} from '../src/route-optimizer-core.mjs';

const 三洲 = new Set(['AS', 'EU', 'NA']);
const 覆盖范围 = 列表 => new Set(列表.map(项 => 地区大洲(项.region)).filter(Boolean));

test('公开区域测速 CSV 只收满足条件的 TLS 地址，保留实测端口，按 /24 去重', () => {
  const csv = [
    'IP地址,端口,数据中心,城市,TLS,已发送,已接收,丢包率,平均延迟,下载速度(MB/s)',
    '104.18.0.1,443,FRA,DE,true,2,2,0,121,8',
    '104.18.0.2,443,FRA,DE,true,2,2,0,100,15',
    '104.18.1.1,2053,HKG,HK,true,2,2,0,130,12',
    '104.18.2.1,8443,NRT,JP,false,2,2,0,10,100',
    '104.18.3.1,8080,FRA,DE,true,2,2,0,10,200',
    '104.18.4.1,443,XXX,JP,true,2,2,0,10,300',
    '104.18.5.1,443,FRA,DE,true,2,1,0.5,10,300',
    '8.8.8.8,443,FRA,DE,true,2,2,0,10,300'
  ].join('\n');
  assert.deepEqual(解析区域测速表(csv).map(n => [n.ip,n.port,n.region,n.speed]), [
    ['104.18.0.2',443,'DE',15], ['104.18.1.1',2053,'HK',12]
  ]);
  for (const col of ['TLS','端口','数据中心','下载速度(MB/s)']) assert.deepEqual(解析区域测速表(csv.replace(col, 'unknown')), []);
  assert.deepEqual(解析区域测速表('104.18.1.1:443#HK | 30MB/s'), []);
});
const 测速行 = (段, 机房, 速度) =>
  `104.18.${段}.5:443#CF筛选 | 20ms | 丢包0% | 速度${速度}MB/s | 机房${机房}`;

test('机房码与明确的测速地区标签生效，未知机房不猜测，表内记录优先于来源', () => {
  assert.deepEqual(['NRT', 'SG', 'LHR', 'ams', 'YVR', 'MX', 'SYD', ''].map(地区大洲),
    ['AS', 'AS', 'EU', 'EU', 'NA', 'NA', '', '']);
  const url = 'https://example.org/result.csv';
  const 来源 = 解析优选源(url + '#移动@EU');
  assert.deepEqual(来源, { url, isp: '移动', region: 'EU' });
  assert.deepEqual(解析优选源(url + '#AS'), { url, isp: '', region: 'AS' });
  const 列表 = 解析优选文本([
    'IP 地址,丢包率,平均延迟,下载速度 (MB/s),地区码',
    '104.18.1.1,0,34,11,',
    '104.18.2.2,0,21,42,KIX',
    '104.18.3.3,0,11,23,SYD'
  ].join('\n'), { fallbackName: 来源.isp, fallbackRegion: 来源.region });
  assert.deepEqual(列表.map(项 => 项.region), ['EU', 'JP', '']);
  assert.ok(列表.every(项 => 项.isp === '移动'));
});

test('公开地区 IP 列表只收 Cloudflare IPv4 的 443 候选，忽略不受信任的名称和速度', () => {
  const 文本 = [
    '108.162.198.12#jp 【日本】 JP', '108.162.198.13:443#JP',
    '104.18.0.2:443#JP | 99MB/s | 12ms', '104.18.1.1', '104.18.2.1:8443#JP',
    '104.18.3.1#DE', '104.18.004.1', '8.8.8.8', '127.0.0.1', 'example.com:443'
  ].join('\n');
  const 候选 = 解析地区候选(文本, 'JP');
  assert.deepEqual(候选.map(项 => 项.ip), ['108.162.198.12', '104.18.0.2', '104.18.1.1']);
  assert.ok(候选.every(项 => 项.speed === 0 && 项.latency === null && 项.port === 443 && 项.region === 'JP'));
  assert.equal(解析地区候选(文本, 'JP', 1).length, 1);
  assert.equal(解析地区候选(文本, '未知').length, 0);
  assert.ok(编排优选节点(候选, 整理线路选项()).every(项 => 项.colo === '亚洲·JP·候选'));
});

test('按大洲交替取实测结果，每洲内按速度排序，限制数量和抽查时保留三洲', () => {
  const 行 = ['IAD', 'FRA', 'NRT'].flatMap((码, 组) =>
    Array.from({ length: 12 }, (_, i) => 测速行(组 * 12 + i, 码, 60 - 组 * 15 - i)));
  const 列表 = 解析多线测速文本(行.join('\n'));
  assert.equal(列表.length, 12);
  for (const 洲 of 三洲) assert.equal(列表.filter(项 => 地区大洲(项.region) === 洲).length, 4);
  assert.deepEqual(列表.slice(0, 6).map(项 => 项.speed), [60, 45, 30, 59, 44, 29]);
  assert.deepEqual(覆盖范围(挑选测活样本(列表, 3)), 三洲);
  const 欧洲 = 编排优选节点(列表, 整理线路选项({ optRegion: 'EU' }));
  assert.deepEqual(欧洲.map(项 => 项.speed), [45, 44, 43, 42]);
});

test('区域候选在拥挤的节点池和自动测速组中保有席位，实测节点优先', () => {
  const 北美 = 解析多线测速文本(Array.from({ length: 12 }, (_, i) => 测速行(i, 'IAD', 40 + i)).join('\n'));
  const 主力 = Array.from({ length: 80 }, (_, i) => ({
    ...北美[0], isp: i % 2 ? '电信' : '移动', ip: `104.17.${i}.1`, speed: 20, region: ''
  }));
  const 原始 = [
    ...主力, ...北美, ...解析地区候选('104.19.3.4', 'DE'),
    ...解析地区候选('104.19.4.5', 'JP'), ...解析地区候选('104.19.5.6', 'US')
  ];
  assert.deepEqual(覆盖范围(可持久化节点(原始)), 三洲);
  const 节点 = 标注保底(保留可用速度(原始));
  const 已选 = 编排优选节点([...节点, 生成入口节点('example.org')], 整理线路选项({ optLimit: 8 }));
  assert.equal(已选.length, 8);
  assert.deepEqual(覆盖范围(已选), 三洲);
  assert.ok(已选.some(项 => 项.region === 'US' && 项.speed === 51 && 项.colo === '北美·US'));
  assert.ok(!已选.some(项 => 项.colo === '北美·US·候选'));
  const 客户端 = 已选.map((节点, i) => ({
    server: 节点.ip, name: [节点.isp, 节点.colo, i + 1].filter(Boolean).join('-')
  }));
  const 自动 = 挑选自动最快节点(客户端, 3);
  for (const 洲名 of ['亚洲', '欧洲', '北美']) assert.ok(自动.some(项 => 项.name.includes(洲名)));
});
