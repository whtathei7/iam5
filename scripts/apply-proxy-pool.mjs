import { readFileSync } from 'node:fs';

// Replace the legacy retry handlers as a unit. Both transports use one policy
// captured on admission and can only retry before sending any application data.
export function 套用反代池(源, 写入) {
  function replaceSection(name, start, end) {
    const body = readFileSync(new URL('../src/' + name + '.js', import.meta.url), 'utf8');
    if (源.includes('/* ROUTE_OPT_START ' + name + ' */')) return 写入(name, '', body);
    const a = 源.indexOf(start);
    const b = 源.indexOf(end, a + start.length);
    if (a < 0 || b < 0) throw Error('Missing transport section ' + name);
    写入(name, 源.slice(a, b), body);
  }
  replaceSection('v4-ws', 'async function 处理网页套接字请求(请求417) {', 'function 处理值值8数组(块356) {');
  replaceSection('v4-xhttp', 'async function 处理值值远程扩展超文本(', 'function 处理基础64值数组(');
  写入('v4-reader', "async function 读取扩展超文本头部(本地值180, 唯一标识字符串) {\n  const 读取器179 = 本地值180.getReader({\n    mode: 'byob'\n  });",
    `async function 读取扩展超文本头部(本地值180, 唯一标识字符串, lease) {
  const 读取器179 = 本地值180.getReader({mode:'byob'});
  lease.onClose(() => 读取器179.cancel().catch(() => {}));`);
  写入('v4-trojan', 'const 密码值井号 = 传输路径 || 本地值233;', 'const 密码值井号 = 本地值233;');
  写入('v4-disable', 'if (!启用明文 && !启用木马 && !启用扩展传输) {\n        启用明文 = true;\n      }',
    'if (!启用明文 && !启用木马 && !启用扩展传输) return 安静页面();');
}
