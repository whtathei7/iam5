import { lstatSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { workerBuild } from './verify-pages.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));

// 发布目录仅包含经过内容校验的 Worker。仓库中的配置、脚本和测试不会成为静态资源。
export function buildWorker(output = join(root, 'dist')) {
  const source = join(root, '_worker.js');
  if (!lstatSync(source).isFile()) throw new Error('入口必须是普通文件');
  const version = workerBuild();
  mkdirSync(output, { recursive: true });
  if (!lstatSync(output).isDirectory()) throw new Error('输出目录不能是符号链接');
  const dest = join(output, '_worker.js');
  const files = readdirSync(output);
  if (files.some(name => name !== '_worker.js')) throw new Error('输出目录含其他文件，已停止构建');
  if (files.length && (!lstatSync(dest).isFile() || lstatSync(dest).nlink !== 1)) {
    throw new Error('拒绝写入链接或非常规文件');
  }
  writeFileSync(dest, readFileSync(source));
  return version;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log('已生成仅含 _worker.js 的 dist 目录，版本', buildWorker());
}
