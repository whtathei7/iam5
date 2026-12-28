async function 连接值远程扩展超文本(first, fetcher, policy) {
  const lease = policy.lease;
  let socket;
  try {
    socket = await 建立自有反代连接(policy, first.hostname, first.port, fetcher);
    const writer = socket.writable.getWriter();
    const reader = socket.readable.getReader();
    const close = () => {
      reader.cancel().catch(() => {});
      writer.abort().catch(() => {});
    };
    lease?.onClose(close);
    const up = (async () => {
      let chunk = first;
      for (;;) {
        const data = chunk.value ?? chunk.data;
        if (data?.length) {
          lease?.count('up',data.byteLength);
          await writer.write(data);
        }
        if (chunk.done) break;
        chunk = await first.reader.read(获取扩展超文本缓冲());
      }
      await writer.close();
    })();
    // Pump directly to an identity stream, including the protocol response
    // even on runtimes without support for TransformStream transformers.
    const pipe = new TransformStream();
    const output = pipe.writable.getWriter();
    lease?.onClose(() => output.abort().catch(() => {}));
    const down = (async () => {
      try {
        if (first.resp?.length) {
          lease?.count('down',first.resp.byteLength);
          await output.write(first.resp);
        }
        for (;;) {
          const {done, value} = await reader.read();
          if (done) break;
          lease?.count('down',value.byteLength);
          await output.write(value);
        }
        await output.close();
      } catch (error) {
        await output.abort().catch(() => {});
        throw error;
      }
    })();
    return {uploader:{done:up}, downloader:{done:down, readable:pipe.readable}, close};
  } catch {
    try { socket?.close()?.catch?.(() => {}); } catch {}
    return null;
  }
}

async function 处理扩展超文本客户端(body, u, fetcher, colo, policy) {
  const lease = policy.lease;
  if (!body) return null;
  let first;
  try { first = await 读取扩展超文本头部(body, u, lease); }
  catch { return null; }
  if (!first || typeof first !== 'object' || lease.closed) return null;
  lease.verified();
  const conn = await 连接值远程扩展超文本(first, fetcher, policy);
  if (!conn) { lease.close(); return null; }
  // An upload can finish before the server replies. Only a failed upload
  // or a finished download should tear down the session.
  conn.uploader.done.catch(() => lease.close());
  const closed = conn.downloader.done.catch(() => {}).finally(() => lease.close());
  return {readable:conn.downloader.readable, closed};
}
