// Only a deployment administrator can authorize a dedicated provider domain.
// The same strict parser handles each static or remotely published record.
function 解析反代地址(line) {
  const match = /^([a-z0-9.-]+)(?::([1-9]\d{0,4}))?(?:#([a-z]{2}))?$/i.exec(line);
  if (!match) return null;
  const host = match[1].toLowerCase();
  const port = Number(match[2] || 443);
  if (host.length > 253 || port > 65535 || port === 25) return null;
  if (!/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(host)) return null;
  if (/\.(?:local|internal|localhost|lan|home|arpa|onion)$/.test(host)) return null;
  return {host, port, region:(match[3] || '').toUpperCase()};
}

function 合并授权反代(手动, 远程) {
  const byKey = new Map();
  for (const peer of [...手动, ...远程]) {
    if (!peer) continue;
    const key = peer.host + ':' + peer.port;
    if (!byKey.has(key)) byKey.set(key,peer);
    if (byKey.size === 12) break;
  }
  return [...byKey.values()];
}

export function 解析反代池(配置) {
  const entries = String(配置 || '').split(/[\s,;]+/).map(解析反代地址);
  return 合并授权反代(entries, []);
}

export function 授权清单地址(raw) {
  if (typeof raw !== 'string' || raw.length > 1024 ||
      !/^https:\/\/[a-z0-9.-]+(?::443)?\/[^\x00-\x20?#\\]*$/i.test(raw)) return '';
  try {
    const url = new URL(raw);
    const host = url.hostname;
    if (url.port || host.split('.').length < 3 || !解析反代地址(host)) return '';
    return url.href;
  } catch { return ''; }
}

export function 解析授权清单(text, source) {
  const url = 授权清单地址(source);
  if (!url) return [];
  const publisher = new URL(url).hostname;
  const peers = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const entry = 解析反代地址(line);
    if (!entry || ![443,8443].includes(entry.port)) continue;
    const parent = entry.host.slice(entry.host.indexOf('.') + 1);
    if (parent === publisher) peers.push(entry);
  }
  return 合并授权反代([], peers);
}

async function 下载授权清单(url, request, previous, clock) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2000);
  try {
    const headers = {Accept:'text/plain', 'Cache-Control':'no-cache'};
    if (previous?.etag) headers['If-None-Match'] = previous.etag;
    const response = await request(url, {method:'GET', redirect:'manual', signal:controller.signal, headers});
    if (response.status === 304 && previous?.etag) {
      return {entries:previous.entries, etag:previous.etag};
    }
    const max = 16384;
    if (response.status !== 200 || !response.body ||
        !/^text\/plain(?:;|$)/i.test(response.headers.get('content-type') || '') ||
        Number(response.headers.get('content-length')) > max) {
      await response.body?.cancel();
      const error = Error('Invalid provider response');
      if (response.status === 429 || response.status === 503) {
        const value = response.headers.get('retry-after') || '';
        const ms = /^\d+$/.test(value) ? Number(value) * 1000 : Date.parse(value) - clock();
        error.pause = Math.min(86400000, Math.max(60000, ms || 60000));
      }
      if ([401,403,451].includes(response.status)) error.pause = 3600000;
      throw error;
    }
    const reader = response.body.getReader();
    const bytes = new Uint8Array(max);
    let count = 0;
    for (;;) {
      const {done, value} = await reader.read();
      if (done) break;
      if (count + value.byteLength > max) {
        await reader.cancel();
        throw Error('Provider list too large');
      }
      bytes.set(value, count);
      count += value.byteLength;
    }
    const text = new TextDecoder('utf-8', {fatal:true}).decode(bytes.subarray(0,count));
    const etag = response.headers.get('etag') || '';
    return {
      entries:解析授权清单(text, url),
      etag:/^(?:W\/)?"[!#-~]{1,128}"$/.test(etag) ? etag : ''
    };
  } finally { clearTimeout(timer); }
}

// Refresh on the first authorized dial after expiry. An explicit 304 renews
// authorization. Failures, revocations and source changes never reuse stale peers.
export function 创建清单缓存(request = (url, init) => fetch(url, init), clock = Date.now) {
  let cached;
  function inspect(url) {
    if (!url) return {state:'none', entries:[]};
    const now = clock();
    if (cached?.url !== url || now >= cached.until) return {state:'pending', entries:[]};
    return {state:cached.state, entries:cached.entries, nextCheck:Math.ceil((cached.until - now) / 1000)};
  }
  async function load(source) {
    const url = 授权清单地址(source);
    if (!url) return [];
    const prior = cached?.url === url ? cached : null;
    if (prior && clock() < prior.until) return prior.task || prior.entries;
    // A short deadline prevents a cancelled request leaving a perpetual lock.
    const row = {url, state:'loading', until:clock()+5000, entries:[]};
    cached = row;
    row.task = 下载授权清单(url, request, prior, clock).then(({entries, etag}) => {
      row.state = entries.length ? 'ready' : 'empty';
      row.entries = entries;
      row.etag = etag;
      row.until = clock() + 600000;
      return entries;
    }, error => {
      row.state = 'error';
      row.until = clock() + (error?.pause || 60000);
      return [];
    }).finally(() => { row.task = null; });
    return row.task;
  }
  return {load, inspect};
}

const 反代清单缓存 = 创建清单缓存();

// Per-isolate TCP observations. Retain up to 20 outcomes per peer for
// 30 minutes. Failures count against reliability, not as fake latency values.
const 反代记录 = new Map();
const 反代历史期限 = 30 * 60 * 1000;
function 反代样本(peer, now) {
  const rows = 反代记录.get(peer.host + ':' + peer.port) || [];
  return rows.filter(row => row.at <= now && now - row.at < 反代历史期限);
}

function 记录反代结果(peer, start, success) {
  const now = Date.now();
  const key = peer.host + ':' + peer.port;
  const rows = 反代样本(peer, now).slice(-19);
  rows.push({at:now, ms:success ? Math.max(1, now - start) : null});
  反代记录.delete(key);
  if (反代记录.size >= 64) 反代记录.delete(反代记录.keys().next().value);
  反代记录.set(key, rows);
}

export function 反代质量(peer, now = Date.now()) {
  const rows = 反代样本(peer, now);
  let successes = 0, streak = 0, latency = null;
  for (const row of rows) {
    if (row.ms === null) { streak++; continue; }
    successes++;
    streak = 0;
    latency = latency === null ? row.ms : 0.7 * latency + 0.3 * row.ms;
  }
  const cooldown = streak ? Math.min(600000, 60000 * 2 ** (streak - 1)) : 0;
  const remaining = cooldown ? Math.max(0, rows.at(-1).at + cooldown - now) : 0;
  return {
    attempts:rows.length, successes,
    successRate:rows.length ? successes / rows.length : null,
    dialMs:latency === null ? null : Math.round(latency),
    failureStreak:streak, retryAfter:Math.ceil(remaining / 1000)
  };
}

export function 选择反代(列表, 地区, 现在 = Date.now()) {
  const 已选地区 = new Set();
  const 候选 = 列表.map((peer, index) => {
    const q = 反代质量(peer, 现在);
    // An unmeasured connection has no zero-ms advantage. A known slow or
    // unreliable route can still lose to a new peer without synthetic probes.
    const cost = (q.dialMs ?? 350) + 1800 * (1 - (q.successRate ?? 1)) + 300 * q.failureStreak;
    const impaired = q.failureStreak >= 2 || (q.attempts >= 4 && q.successRate < 0.5);
    return {peer, index, cost, impaired, cooling:q.retryAfter > 0};
  });
  const 结果 = [];
  while (候选.length && 结果.length < 3) {
    const tier = row => (row.cooling ? 8 : 0) + (row.impaired ? 4 : 0)
      + (已选地区.has(row.peer.region) ? 2 : 0) + (地区 && row.peer.region !== 地区 ? 1 : 0);
    候选.sort((a,b) => tier(a) - tier(b) || a.cost - b.cost || a.index - b.index);
    const {peer} = 候选.shift();
    结果.push(peer);
    已选地区.add(peer.region);
  }
  return 结果;
}

export async function 限时建连(host, port, 建连, 超时) {
  let 定时器;
  const 控制器 = new AbortController();
  try {
    const 连接任务 = Promise.resolve().then(() => 建连(host, port, 控制器.signal));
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
    return 套接字;
  } finally {
    clearTimeout(定时器);
  }
}

export async function 尝试反代(列表, 地区, 建连, 超时 = 1800, lease) {
  for (const 项 of 选择反代(列表, 地区)) {
    if (lease?.closed) throw Error("Session closed");
    const start = Date.now();
    try {
      const 套接字 = await 限时建连(项.host, 项.port, 建连, 超时);
      记录反代结果(项, start, true);
      return 套接字;
    } catch {
      if (lease?.closed) throw Error("Session closed");
      记录反代结果(项, start, false);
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
  const { 列表, 清单, 地区, 自动, 代理, 仅走代理, 启用代理降级 } = 策略;
  // Defer HTTPS discovery until protocol authentication and until the route
  // actually needs it. A remote feed never handles non-443 destinations.
  const 可更新 = 清单 && 端口 === 443 && 列表.length < 12;
  const 用反代 = async dial => {
    if (策略.lease?.closed) throw Error('Session closed');
    const peers = 可更新 ? 合并授权反代(列表, await 反代清单缓存.load(清单)) : 列表;
    if (策略.lease?.closed) throw Error('Session closed');
    return 尝试反代(peers, 地区, dial, 1800, 策略.lease);
  };
  if (仅走代理) {
    if (!代理) throw new Error('缺少出站代理');
    return 走代理(主机, 端口);
  }
  if (代理 && !启用代理降级) {
    // 出站代理优先时，即使原目标失败，回退上游也只能通过该代理连接。
    try { return await 走代理(主机, 端口); } catch {
      return 用反代(走代理);
    }
  }
  const 优先 = 自动 && (列表.length > 0 || 可更新) && 是开发工具目标(主机, 端口, 分流);
  if (优先) {
    try { return await 用反代(连上游); } catch {}
  }
  try { return await 直连(主机, 端口); } catch (错误) {
    if (代理) {
      try { return await 走代理(主机, 端口); } catch {}
    }
    if (优先) throw 错误;
    return 用反代(连上游);
  }
}
