import { closeSync, constants, fstatSync, openSync, readSync } from 'node:fs';
import { isIP } from 'node:net';
import { parseArgs } from 'node:util';
import { 合并去重, 地区大洲, 展开六版, 整理地区, 解析优选文本 } from '../src/route-optimizer-core.mjs';

const usage = '用法：node scripts/summarize-regions.mjs [--region JP] result.csv [other.csv ...]';
const limit = 4 * 1024 * 1024;

function readCsv(file, remaining) {
  if (!/\.csv$/i.test(file) || /^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(file.trim())) throw new Error();
  const fd = openSync(file, constants.O_RDONLY | constants.O_NONBLOCK);
  try {
    const stat = fstatSync(fd);
    if (!stat.isFile() || stat.size > remaining) throw new Error();
    const bytes = Buffer.alloc(stat.size);
    let offset = 0;
    while (offset < bytes.length) {
      const count = readSync(fd, bytes, offset, bytes.length - offset);
      if (!count) throw new Error();
      offset += count;
    }
    return bytes;
  } finally {
    closeSync(fd);
  }
}

function summarize(files, fallbackRegion) {
  let remaining = limit;
  const rows = [];
  for (const file of files) {
    const bytes = readCsv(file, remaining);
    remaining -= bytes.length;
    const csv = bytes.toString('utf8').trim();
    const header = csv.split('\n', 1)[0].replace(/[\s"]/g, '').toLowerCase().split(',');
    if (![['ip地址', 'ipaddress', 'ip'], ['丢包率', 'lossrate', 'packetloss'],
      ['平均延迟', '平均延迟(ms)', 'avglatency', 'avglatency(ms)', 'averagelatency'],
      ['下载速度(mb/s)', 'downloadspeed(mb/s)']].every(names => names.some(name => header.includes(name)))) {
      throw new Error();
    }
    for (const row of 解析优选文本(csv, { fallbackRegion, maxLines: Infinity })) {
      // 标准化 IPv6 缩写后跨文件去重。纯文本格式的行没有 CSV 测速来源标记。
      if (!row.sourced || !isIP(row.ip)) continue;
      if (row.kind === 'v6') row.ip = 展开六版(row.ip).map(n => n.toString(16)).join(':');
      rows.push(row);
    }
  }
  const endpoints = 合并去重(rows);
  const byContinent = { AS: 0, EU: 0, NA: 0, other: 0 };
  for (const node of endpoints) byContinent[地区大洲(node.region) || 'other']++;
  return {
    note: '仅统计本地 CSV 记录，未验证当前线路可用性。',
    validRows: rows.length,
    uniqueAddresses: new Set(endpoints.map(node => node.ip)).size,
    uniqueEndpoints: endpoints.length,
    byContinent
  };
}

try {
  const { values, positionals } = parseArgs({
    options: { region: { type: 'string' }, help: { type: 'boolean' } }, allowPositionals: true
  });
  if (values.help) {
    console.log(usage);
  } else {
    const region = values.region === undefined ? undefined : 整理地区(values.region);
    if (region === 'all' || !positionals.length || positionals.length > 16) throw new Error();
    console.log(JSON.stringify(summarize(positionals, region), null, 2));
  }
} catch {
  // 路径和参数可能含有敏感信息，禁止回显异常原文。
  console.error(usage + '\n请检查地区、文件路径和测速表头。最多 16 个本地 CSV，总计不超过 4 MiB。');
  process.exitCode = 1;
}
