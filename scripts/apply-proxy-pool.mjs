// 与其在两个传输中分别维护多套上游顺序，只保留各自的首跳和写入逻辑。
export function 套用反代池(源, 写入) {
  function 替换段(名称, 开始, 末尾, 内容) {
    if (源.includes('/* ROUTE_OPT_START ' + 名称 + ' */')) return 写入(名称, '', 内容);
    const 起点 = 源.indexOf(开始);
    const 终点 = 源.indexOf(末尾, 起点 + 开始.length);
    if (起点 < 0 || 终点 < 0 || 终点 - 起点 > 5000) throw new Error('反代补丁不匹配 ' + 名称);
    写入(名称, 源.slice(起点, 终点), 内容);
  }

  写入('ws-pool', '  const 值数据378 = 处理值值8数组(原始数据);',
    `  if (仅走代理 && !实际代理已启用) return 关闭套接字值(网页套接字382);
  const 反代列表 = 取反代池(当前环境, 实际回退, 实际地区);
  const 值数据378 = 处理值值8数组(原始数据);`);

  替换段('ws-retry', '  async function 处理重试连接() {', '  try {\n    // 首跳是否走代理',
    `  async function 处理重试连接() {
    if (仅走代理) return 关闭套接字值(网页套接字382);
    if (启用代理降级 && 实际代理已启用) {
      try {
        const {remoteSock, writer} = await 连接值发送(主机, 端口数字, true);
        处理值远程(remoteSock, writer, null);
        return;
      } catch {}
    }
    let 套接字, 写入器;
    try {
      const 建连 = 实际代理已启用 && !启用代理降级
        ? (地址, 端口) => 处理值代理连接(地址类型383, 地址, 端口, 实际代理配置, 请求值379, null)
        : (地址, 端口) => 连接值套接字(地址, 端口, 请求值379, 1);
      套接字 = await 建立回退连接(反代列表, 实际回退, 实际地区, 实际地区匹配, 端口数字, 建连);
      if (网页套接字382.readyState !== 1) throw new Error('客户端已断开');
      写入器 = 套接字.writable.getWriter();
      if (值数据378.byteLength) await 写入器.write(值数据378);
      处理值远程(套接字, 写入器, null);
    } catch {
      try { 写入器?.releaseLock(); } catch {}
      try { await 套接字?.close(); } catch {}
      关闭套接字值(网页套接字382);
    }
  }
`);
  替换段('xhttp-retry', '  // 计算回退目标：优先 p', '\n}\nasync function 处理扩展超文本客户端',
    `  if (仅走代理 && !是否代理已启用) return null;
  const 反代列表 = 取反代池(当前环境, 回退地址, 当前工作器地区);
  const 首跳走代理 = 是否代理已启用 && (仅走代理 || !启用代理降级);
  let 套接字;
  try {
    套接字 = await (首跳走代理 ? 走代理 : 直连)(主机, 端口);
  } catch {
    if (仅走代理) return null;
    if (启用代理降级 && 是否代理已启用) {
      try { 套接字 = await 走代理(主机, 端口); } catch {}
    }
    if (!套接字) {
      const 建连 = 首跳走代理 ? 走代理 : (地址, 目标端口) => 连接值套接字(地址, 目标端口, 请求值扩展, 1);
      try {
        套接字 = await 建立回退连接(反代列表, 回退地址, 当前工作器地区, 启用地区匹配, 端口, 建连);
      } catch {
        return null;
      }
    }
  }
  return 装配扩展超文本连接(首包, 套接字);`);
  // 未建立连接也必须释放并发配额。
  写入('xhttp-release', `    if (远程连接 === null) {
      return null;
    }`, `    if (远程连接 === null) {
      本地值126();
      return null;
    }`);

  写入('pool-status', "              const 本地值678 = 获取配置值('p', 本地值734.p || 本地值734.P);",
    `              if (String(本地值734.PROXYIP_POOL || '').trim()) {
                return Response.json({
                  region: 'POOL',
                  upstreamCount: 解析反代池(本地值734.PROXYIP_POOL).length
                }, {headers: {'Cache-Control': 'no-store'}});
              }
              const 本地值678 = 获取配置值('p', 本地值734.p || 本地值734.P);`);
  写入('pool-panel', "      if (数据20167.region === 'CUSTOM') {",
    `      if (数据20167.region === 'POOL') {
        值值20179.textContent = '自有反代池';
        地区状态.textContent = '按地区优先，建连失败时切换';
        if (备用状态) 备用状态.textContent = '有效配置 ' + 数据20167.upstreamCount + ' 项，未预先测速';
        if (当前地址) 当前地址.textContent = '上游地址仅保存在服务端';
        if (地区值) 地区值.textContent = '每次最多尝试 3 项';
        return;
      }
      if (数据20167.region === 'CUSTOM') {`);
}
