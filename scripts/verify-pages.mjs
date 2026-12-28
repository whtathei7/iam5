// 只访问公开的 robots.txt，不需要 UUID、订阅链接或 Cloudflare 凭据。
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export function workerBuild() {
  const worker = readFileSync(new URL('../_worker.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  const marker = worker.match(/^const 入口版本 = '([0-9a-f]{16})';$/m);
  if (!marker) throw new Error('未找到 Worker 构建标识');
  const source = worker.replace(marker[0], "const 入口版本 = '__IAM5_BUILD__';");
  if (createHash('sha256').update(source).digest('hex').slice(0, 16) !== marker[1]) {
    throw new Error('本地内容与版本不符，请先运行 node scripts/apply-route-optimizer.mjs');
  }
  return marker[1];
}

export async function verifyPages(request = fetch) {
  const build = workerBuild();
  const url = new URL('https://iam5.pages.dev/robots.txt');
  url.searchParams.set('build', build);
  const response = await request(url.href, {
    redirect: 'error', signal: AbortSignal.timeout(12000), headers: {'Cache-Control': 'no-cache'}
  });
  if (response.status !== 200 || response.headers.get('X-Iam5-Build') !== build ||
      !/^Disallow: \/$/m.test(await response.text())) {
    throw new Error(`未确认 Pages 版本 ${build}（HTTP ${response.status}，响应标识或内容不匹配）`);
  }
  return build;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    console.log('已确认 iam5.pages.dev 的 Worker 版本', await verifyPages());
  } catch (error) {
    console.error('Pages 核验失败', error.cause?.code || error.cause?.message || error.message);
    process.exitCode = 1;
  }
}
