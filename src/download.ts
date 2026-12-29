/** 在完整正文读完前保留超时，并按实际字节数限制内存占用。 */
export async function downloadBytes(url: string, maxBytes: number, timeoutMs: number, redirect: RequestRedirect = 'follow',
  onFailure?: (reason: string) => void): Promise<Uint8Array | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const overLimit = '下载内容超过 ' + (maxBytes / 1024 / 1024).toFixed(1) + ' MiB 上限';
  try {
    const response = await fetch(url, { signal: controller.signal, redirect });
    if (!response.ok || !response.body || Number(response.headers.get('content-length')) > maxBytes) {
      onFailure?.(!response.ok ? '下载失败（HTTP ' + response.status + '）' : !response.body ? '下载响应无内容' : overLimit);
      controller.abort();
      return null;
    }
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > maxBytes) { onFailure?.(overLimit); await reader.cancel(); return null; }
        chunks.push(value);
      }
    } finally { reader.releaseLock(); }
    return Buffer.concat(chunks, size);
  } catch {
    onFailure?.(controller.signal.aborted ? '下载超时' : '网络请求失败');
    return null;
  }
  finally { clearTimeout(timer); }
}
