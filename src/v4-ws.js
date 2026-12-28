async function 处理网页套接字请求(req, lease, policy, u, env) {
  const vless = v4Yes(env.ev ?? env.EV ?? 'yes');
  const trojan = v4Yes(env.et ?? env.ET);
  if (!vless && !trojan) { lease.close(); return 安静页面(); }
  const [client, server] = Object.values(new WebSocketPair());
  server.accept();
  server.binaryType = 'arraybuffer';
  const ws = v4Socket(server, lease);
  const state = {反代策略: policy, fetcher: req.fetcher};
  // Bound queued data while the remote is connecting or applying backpressure.
  let queued = 0, pending = Promise.resolve();
  async function upload(bytes) {
    if (lease.closed) return;
    if (state.writer) {
      lease.count('up', bytes.byteLength);
      return state.writer.write(bytes);
    }
    let first;
    if (vless && bytes.length >= 24) first = 解析网页套接字值头部(bytes, u);
    if ((!first || first.hasError) && trojan && bytes.length >= 56) first = await 解析木马头部(bytes, u);
    if (!first || first.hasError || (first.isUDP && first.port !== 53)) return lease.invalid();
    if (lease.closed) return;
    lease.verified();
    const header = first.version ? new Uint8Array([first.version[0],0]) : null;
    // DNS-over-TCP shares the same caps and shutdown path as other streams.
    const host = first.isUDP ? '8.8.4.4' : first.hostname;
    await 处理值值384(first.addressType, host, first.port, first.rawClientData ?? bytes.subarray(first.rawIndex), ws, header, state);
  }
  function enqueue(input) {
    if (lease.closed) return;
    if (!(input instanceof ArrayBuffer || ArrayBuffer.isView(input))) return lease.invalid();
    const bytes = 处理值值8数组(input);
    queued += bytes.byteLength;
    if (!bytes.byteLength || queued > 传输上传队列上限) return lease.close();
    pending = pending.then(() => upload(bytes)).catch(() => lease.invalid())
      .finally(() => { queued -= bytes.byteLength; });
  }
  server.addEventListener('message', event => enqueue(event.data));
  const early = 处理基础64值数组(req.headers.get('sec-websocket-protocol') || '');
  if (early.error) lease.invalid();
  else if (early.earlyData) enqueue(early.earlyData);
  return new Response(null, {status:101, webSocket:client});
}

async function 处理值值384(type, host, port, data, ws, header, state) {
  const policy = state.反代策略;
  try {
    const socket = await 建立自有反代连接(policy, host, port, state.fetcher);
    state.writer = socket.writable.getWriter();
    // Start both directions before awaiting the write. Streams can apply
    // backpressure until the reader starts.
    if (data.byteLength) policy.lease?.count('up',data.byteLength);
    const sent = data.byteLength ? state.writer.write(data) : undefined;
    连接值279(socket, ws, header, null).finally(() => ws.close?.()).catch(() => {});
    await sent;
  } catch { ws.close?.(); }
}
