// Only these routes can enter the v3 subscription serializer or a transport.
const v4Traffic = createTrafficGuard();
let v4Serializing = false;
const v4NoStore = { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' };

function v4Credential(value) {
  return typeof value === 'string' && /^[A-Za-z0-9_-]{32,128}$/.test(value);
}
function v4Match(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
function v4Status(env, colo, details = false) {
  const pool = 取反代池(env, colo);
  const feed = 反代清单缓存.inspect(pool.清单);
  const peers = pool.仅走代理 ? [] : 合并授权反代(pool.列表,feed.entries);
  const count = peers.length;
  const mode = pool.自动 ? 'auto' : 'fallback';
  const summary = {
    region: count ? 'POOL' : 'DIRECT', upstreamCount: count,
    preference: pool.地区, mode: count ? mode : 'off'
  };
  if (details) {
    summary.enabled = pool.启用;
    summary.configuredMode = pool.启用 ? mode : 'off';
    summary.feed = !pool.启用 ? 'disabled' : pool.仅走代理 || pool.列表.length === 12 ? 'unused'
      : env.PROXYIP_FEED_URL && !pool.清单 ? 'invalid' : feed.state;
    summary.nextCheckSeconds = feed.nextCheck ?? null;
    // Do not expose hosts, feed paths, ETags or request destinations.
    summary.quality = peers.map((peer, index) => ({
      index:index+1, region:peer.region, ...反代质量(peer)
    }));
  }
  return summary;
}
const v4Allowed = {
  optRegion: /^(all|AS|EU|NA)$/, optLimit: /^(?:[89]|[1-9]\d|1[01]\d|120)$/,
  optAnchor: /^(yes|no)$/, optBalance: /^(yes|no)$/
};
async function v4Admin(req, env, path) {
  const json = (body, status = 200) => Response.json(body, { status, headers: v4NoStore });
  if (req.method === 'GET' && path === '/admin/region') return json(v4Status(env, req.cf?.colo));
  if (req.method === 'GET' && path === '/admin/status') return json({
    version: '4.1.0', build: 入口版本, proxyEnabled: v4Yes(env.PROXY_ENABLED),
    reverse: v4Status(env, req.cf?.colo, true), traffic: v4Traffic.status(), limits: guardLimits(env)
  });
  if (path !== '/admin/config') return 安静页面();
  // Never expose or allow editing credentials, outbound destinations, switches or quotas.
  const store = env.C || env.c;
  if (!store) return json({error:'KV unavailable'}, 503);
  if (req.method === 'GET') return json(await v4Preferences(store));
  if (req.method !== 'PUT' || !/^application\/json(?:;|$)/i.test(req.headers.get('Content-Type') || '')) return 安静页面();
  if (!req.body || Number(req.headers.get('content-length')) > 2048) return json({error:'Invalid settings'},400);
  let body;
  try {
    const reader = req.body.getReader();
    const data = new Uint8Array(2048);
    let offset = 0;
    for (;;) {
      const {done,value} = await reader.read();
      if (done) break;
      if (offset + value.byteLength > data.length) { await reader.cancel(); throw Error(); }
      data.set(value, offset);
      offset += value.byteLength;
    }
    body = JSON.parse(new TextDecoder().decode(data.subarray(0,offset)));
    if (!body || typeof body !== 'object' || Array.isArray(body) ||
        !Object.entries(body).every(([k,v]) => Object.hasOwn(v4Allowed,k) && typeof v==='string' && v4Allowed[k].test(v))) throw Error();
  } catch { return json({error:'Invalid settings'},400); }
  await store.put('v4:preferences',JSON.stringify(body));
  return json({saved:true});
}

async function v4Preferences(store) {
  const value = JSON.parse(await store.get('v4:preferences') || '{}');
  return Object.fromEntries(Object.keys(v4Allowed)
    .filter(k => typeof value?.[k] === 'string' && v4Allowed[k].test(value[k])).map(k=>[k,value[k]]));
}

async function v4Route(req, env, ctx) {
  const unavailable = () => new Response(null, {status:503, headers:v4NoStore});
  if (emergencyEnabled(env.EMERGENCY_STOP)) { v4Traffic.stop(); return unavailable(); }
  const url = new URL(req.url);
  const ws = (req.headers.get('Upgrade') || '').toLowerCase() === 'websocket';
  if (url.pathname === '/robots.txt' && req.method === 'GET' && !ws)
    return new Response('User-agent: *\nDisallow: /\n', {headers:{ ...v4NoStore, 'X-Iam5-Build':入口版本 }});
  const peer = req.headers.get('CF-Connecting-IP') || 'local';
  const deny = () => { v4Traffic.rejectAuth(peer); return 安静页面(); };
  if (env.u && env.U && env.u !== env.U) return unavailable();
  const u = env.u || env.U;
  const admin = env.ADMIN_TOKEN, sub = env.SUB_TOKEN;
  const tokens = [admin, sub, u].filter(Boolean).map(v => String(v).toLowerCase());
  const backups = 解析独立入口配置(env.INDEPENDENT_ENDPOINTS || env.BACKUP_ENDPOINTS || env.independentEndpoints, url.hostname);
  if (backups.some(row => tokens.includes(row.uuid.toLowerCase()))) return unavailable();
  if (new Set(tokens).size !== tokens.length) return unavailable();
  if (v4Traffic.blocked(peer)) return 安静页面(429);
  const checkStop = env.SAFETY ? async () => {
    try { return (await env.SAFETY.get('iam5:stop')) !== 'no'; }
    catch { return true; }
  } : null;
  const path = url.pathname;
  if (path.startsWith('/admin/')) {
    if (ws || !v4Yes(env.ADMIN_ENABLED ?? 'yes') || !v4Credential(admin) ||
        !v4Match(req.headers.get('Authorization'), 'Bearer ' + admin)) return deny();
    if (!允许访问('admin', Date.now(), 30)) return 安静页面(429);
    if (checkStop && await checkStop()) { v4Traffic.stop(); return unavailable(); }
    return v4Admin(req, env, path);
  }
  if (typeof u !== 'string' || !是否有效格式(u) || /^0{8}-(0{4}-){3}0{12}$/.test(u)) return 安静页面();
  if (req.method === 'GET' && !ws) {
    if (!v4Yes(env.SUBSCRIPTION_ENABLED ?? 'yes') || !v4Credential(sub) ||
        !v4Match(path, '/' + sub + '/sub')) return deny();
    if (!允许访问('sub', Date.now(), 10)) return 安静页面(429);
    if (checkStop && await checkStop()) { v4Traffic.stop(); return unavailable(); }
    // Fresh internal URL contains no download credential. Keep old KV routing overrides out.
    const internal = new URL('/sub',url.origin);
    internal.searchParams.set('target', url.searchParams.get('target') || 'base64');
    const store = env.C || env.c;
    const prefs = store ? await v4Preferences(store) : {};
    const config = {...env, ...prefs, d:'', D:'', s:'', S:'', p:'', P:'', tp:'', TP:'',
      ev:v4Yes(env.ev ?? env.EV ?? 'yes') ? 'yes':'no', et:v4Yes(env.et ?? env.ET) ? 'yes':'no', ex: v4Yes(env.ex ?? env.EX) ? 'yes' : 'no'};
    delete config.ADMIN_TOKEN;
    delete config.SUB_TOKEN;
    delete config.PROXYIP_POOL;
    delete config.PROXYIP_FEED_URL;
    // The legacy serializers share protocol and hostname state. Concurrent
    // downloads must not mix settings from different origins or deployments.
    if (v4Serializing) return new Response(null,{status:503,headers:{...v4NoStore,'Retry-After':'3'}});
    v4Serializing = true;
    try { return await v4Subscription.fetch(new Request(internal.href), config, ctx); }
    finally { v4Serializing = false; }
  }
  if (path.endsWith('/sub') || !v4Yes(env.PROXY_ENABLED) || (ws ? req.method !== 'GET' : req.method !== 'POST' || !v4Yes(env.ex ?? env.EX))) return 安静页面();
  if (['p','s','wk','rm','qj'].some(k => url.searchParams.has(k))) return 安静页面();
  if (checkStop && await checkStop()) { v4Traffic.stop(); return unavailable(); }
  const lease = v4Traffic.acquire(guardLimits(env),peer,checkStop);
  if (!lease) return new Response(null,{status:429,headers:{...v4NoStore,'Retry-After':String(v4Traffic.status().retryAfter || 60)}});
  try {
    const policy = 取反代池(env,req.cf?.colo);
    policy.lease = lease;
    if (ws) return await 处理网页套接字请求(req, lease, policy, u.toLowerCase(), env);
    const stream = await 处理扩展超文本客户端(req.body, u.toLowerCase(), req.fetcher, req.cf?.colo, policy);
    if (!stream?.readable) { lease.invalid(); return 安静页面(); }
    ctx?.waitUntil?.(stream.closed);
    return new Response(stream.readable,{headers:{...v4NoStore,'Content-Type':'application/grpc','X-Accel-Buffering':'no'}});
  } catch { lease.close(); return unavailable(); }
}

function v4Socket(socket, lease) {
  socket.addEventListener('close', () => lease.close());
  socket.addEventListener('error', () => lease.close());
  lease.onClose(() => socket.close());
  return {
    get readyState() { return lease.closed ? 3 : socket.readyState; },
    addEventListener: socket.addEventListener.bind(socket),
    close: () => lease.close(),
    send(data) {
      // Batched WS flushes can run in a timer outside the stream's try/catch.
      try { lease.count('down',data.byteLength); socket.send(data); }
      catch { lease.close(); }
    }
  };
}
