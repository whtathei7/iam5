// 只读取公开测速名单，不连接任何候选 IP，也不加载 Worker 配置或订阅凭据。
import { pathToFileURL } from 'node:url';
import {
  公开入口源, 并发映射, 合并去重, 整理线路选项, 筛选优选, 保留可用速度, 编排优选节点, 地区大洲
} from '../src/route-optimizer-core.mjs';
import { 拉取优选文本 } from '../src/read-feed.mjs';

export async function collectCandidates(region = 'all') {
  if (!['all', 'AS', 'EU', 'NA'].includes(region)) throw new Error('无效的地区');
  const sources = 公开入口源(region);
  const batches = await 并发映射(sources, 3, async ({url, parse}) => {
    const source = url.split('/').at(-1);
    return parse(await 拉取优选文本(url)).map(node => ({ ...node, source }));
  });
  const options = 整理线路选项({optRegion: region});
  const nodes = 保留可用速度(筛选优选(合并去重(batches.flat()), options));
  return {
    nodes: 编排优选节点(nodes, options),
    sources: sources.length,
    contributing: batches.filter(batch => batch.length).length
  };
}

export function formatCandidates(nodes) {
  const header = 'ip,tls_port,continent,source_region,source_file,source_speed_MB_per_s,source_latency_ms,client_connectivity';
  const rows = nodes.map(n => [
    n.ip, n.port, 地区大洲(n.region) || 'unknown', n.region || 'unknown',
    n.source, n.speed || '', n.latency || '', 'unverified'
  ].join(','));
  return [header, ...rows].join('\n') + '\n';
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  if (args.length && (args.length !== 2 || args[0] !== '--region' || !['AS','EU','NA'].includes(args[1]))) {
    console.error('用法 node scripts/export-candidates.mjs [--region AS|EU|NA]');
    process.exitCode = 2;
  } else {
    const { nodes, sources, contributing } = await collectCandidates(args[1]);
    if (!nodes.length) {
      console.error('未取得符合条件的公开入口，请检查来源可达性和地区选择。');
      process.exitCode = 1;
    } else {
      console.error('有记录的来源 ' + contributing + '/' + sources + '，候选入口 ' + nodes.length + ' 个。尚未验证本地连通性。');
      process.stdout.write(formatCandidates(nodes));
    }
  }
}
