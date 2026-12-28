// Worker 和本机导出使用相同的超时、重定向与大小限制。
export async function 拉取优选文本(网址) {
  const 控制器 = new AbortController();
  const 定时器 = setTimeout(() => 控制器.abort(), 4000);
  try {
    const 响应 = await fetch(网址, {
      signal: 控制器.signal,
      // 2026-01-20 的 workerd 仅接受 manual 或 follow。下方丢弃所有非 2xx 响应。
      redirect: 'manual',
      headers: { 'User-Agent': 'Mozilla/5.0' }
    });
    const 上限 = 256 * 1024;
    if (!响应.ok || !响应.body || Number(响应.headers.get('content-length')) > 上限) {
      await 响应.body?.cancel();
      return '';
    }
    const 读 = 响应.body.getReader();
    const 解码 = new TextDecoder();
    let 文本 = '', 字节数 = 0;
    for (;;) {
      const { done, value } = await 读.read();
      if (done) break;
      字节数 += value.byteLength;
      if (字节数 > 上限) {
        await 读.cancel();
        return '';
      }
      文本 += 解码.decode(value, { stream: true });
    }
    文本 += 解码.decode();
    if (!文本 || /<!doctype html|<html/i.test(文本)) return '';
    return 文本;
  } catch (错误) {
    return '';
  } finally {
    clearTimeout(定时器);
  }
}
