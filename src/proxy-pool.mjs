// 仅接受运维端配置的反代域名。这里不解析订阅、URL、用户信息或客户端参数。
export function 解析反代池(配置) {
  const 项目 = new Map();
  for (const 行 of String(配置 || '').split(/[\s,;]+/)) {
    const 匹配 = /^([a-z0-9.-]+)(?::([1-9]\d{0,4}))?(?:#([a-z]{2}))?$/i.exec(行);
    if (!匹配) continue;
    const host = 匹配[1].toLowerCase();
    const port = Number(匹配[2] || 443);
    if (host.length > 253 || port > 65535 || port === 25) continue;
    if (!/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/.test(host)) continue;
    if (/\.(?:local|internal|localhost|lan|home|arpa|onion)$/.test(host)) continue;
    const key = host + ':' + port;
    if (!项目.has(key)) 项目.set(key, { host, port, region: (匹配[3] || '').toUpperCase() });
    if (项目.size === 12) break;
  }
  return [...项目.values()];
}

// 只记当前实例中的建连失败，冷却到期后由真实请求重试。不能据此推断终端可达性。
const 反代下次尝试 = new Map();
export function 选择反代(列表, 地区, 现在 = Date.now()) {
  const 已选地区 = new Set();
  const 候选 = 列表.slice();
  const 结果 = [];
  while (候选.length && 结果.length < 3) {
    // 先避开刚失败的地址，再争取三地各一条。同分保留配置顺序。
    const 评分 = 项 => {
      const 冷却 = (反代下次尝试.get(项.host + ':' + 项.port) || 0) > 现在;
      const 重复 = 已选地区.has(项.region);
      return (冷却 ? 4 : 0) + (重复 ? 2 : 0) + (地区 && 项.region === 地区 ? 0 : 1);
    };
    候选.sort((甲, 乙) => 评分(甲) - 评分(乙));
    const 项 = 候选.shift();
    结果.push(项);
    已选地区.add(项.region);
  }
  return 结果;
}

export async function 尝试反代(列表, 地区, 建连, 超时 = 1800) {
  for (const 项 of 选择反代(列表, 地区)) {
    const 键 = 项.host + ':' + 项.port;
    let 定时器;
    const 控制器 = new AbortController();
    try {
      const 连接任务 = Promise.resolve().then(() => 建连(项.host, 项.port, 控制器.signal));
      连接任务.then(async 套接字 => {
        if (控制器.signal.aborted) await 套接字.close();
      }).catch(() => {});
      const 套接字 = await Promise.race([
        连接任务,
        new Promise((_, 拒绝) => {
          定时器 = setTimeout(() => {
            控制器.abort();
            拒绝(new Error('反代建连超时'));
          }, 超时);
        })
      ]);
      反代下次尝试.delete(键);
      return 套接字;
    } catch {
      if (反代下次尝试.size >= 64) 反代下次尝试.delete(反代下次尝试.keys().next().value);
      反代下次尝试.set(键, Date.now() + 60000);
    } finally {
      clearTimeout(定时器);
    }
  }
  throw new Error('无可连接的反代上游');
}

// 与订阅共用开发工具的域名表。共享的 Google 登录、授权端点不自动优先。
export function 是开发工具目标(主机, 端口, 分流) {
  if (端口 !== 443) return false;
  const 域名 = String(主机).toLowerCase().replace(/\.$/, '');
  if (域名 === 'accounts.google.com' || 域名 === 'oauth2.googleapis.com') return false;
  if (域名.length > 253 || !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(域名)) return false;
  return 分流.some(({ domain_suffix, domain = [] }) =>
    domain.includes(域名) || domain_suffix.some(后缀 => 域名 === 后缀 || 域名.endsWith('.' + 后缀)));
}

// 此函数只负责建连。上层拿到唯一胜出的套接字后才写业务数据，避免重放请求。
export async function 选择可信出站(策略, 主机, 端口, 分流, 直连, 走代理, 连上游) {
  const { 列表, 地区, 自动, 代理, 仅走代理, 启用代理降级 } = 策略;
  if (仅走代理) {
    if (!代理) throw new Error('缺少出站代理');
    return 走代理(主机, 端口);
  }
  if (代理 && !启用代理降级) {
    // 出站代理优先时，即使原目标失败，回退上游也只能通过该代理连接。
    try { return await 走代理(主机, 端口); } catch {
      return 尝试反代(列表, 地区, 走代理);
    }
  }
  const 优先 = 自动 && 列表.length > 0 && 是开发工具目标(主机, 端口, 分流);
  if (优先) {
    try { return await 尝试反代(列表, 地区, 连上游); } catch {}
  }
  try { return await 直连(主机, 端口); } catch (错误) {
    if (代理) {
      try { return await 走代理(主机, 端口); } catch {}
    }
    if (优先) throw 错误;
    return 尝试反代(列表, 地区, 连上游);
  }
}
