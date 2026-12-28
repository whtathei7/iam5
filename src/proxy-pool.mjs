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
  const 评分 = 项 => {
    const 冷却 = (反代下次尝试.get(项.host + ':' + 项.port) || 0) > 现在;
    return (冷却 ? 2 : 0) + (地区 && 项.region === 地区 ? 0 : 1);
  };
  return 列表.slice().sort((甲, 乙) => 评分(甲) - 评分(乙)).slice(0, 3);
}

export async function 尝试反代(列表, 地区, 建连, 超时 = 1800) {
  for (const 项 of 选择反代(列表, 地区)) {
    const 键 = 项.host + ':' + 项.port;
    let 定时器, 已超时 = false;
    try {
      const 连接任务 = Promise.resolve().then(() => 建连(项.host, 项.port));
      连接任务.then(async 套接字 => {
        if (已超时) await 套接字.close();
      }).catch(() => {});
      const 套接字 = await Promise.race([
        连接任务,
        new Promise((_, 拒绝) => {
          定时器 = setTimeout(() => {
            已超时 = true;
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
