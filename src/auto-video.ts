import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import type { OneBotMessage } from './types.ts';

const run = promisify(execFile);
const helper = fileURLToPath(new URL('../src/auto_video.py', import.meta.url));
const fallbackHelper = fileURLToPath(new URL('./src/auto_video_fallback.py', import.meta.url));
const limit = 60 * 1024 * 1024;
const hosts: Record<string, RegExp> = {
  'b23.tv': /^\/[\w-]+\/?$/,
  'bili2233.cn': /^\/[\w-]+\/?$/,
  'bili2233.com': /^\/[\w-]+\/?$/, 
  'bili2.com': /^\/[\w-]+\/?$/, 
  'bilibili.com': /^\/video\/(?:BV\w+|av\d+)\/?$/i,
  'v.douyin.com': /^\/[\w-]+\/?$/,
  'douyin.com': /^\/(?:share\/)?video\/\d+\/?$/,
  'xhslink.com': /^\/(?:[a-z]\/)?[\w-]+\/?$/,
  'xiaohongshu.com': /^\/(?:explore|discovery\/item)\/\w+\/?$/,
  'v.kuaishou.com': /^\/[\w-]+\/?$/,
  'kuaishou.com': /^\/short-video\/[\w-]+\/?$/,
  'youtube.com': /^\/(?:watch|shorts\/[\w-]{11})\/?$/,
  'youtu.be': /^\/[\w-]{11}\/?$/,
  'weibo.com': /^\/(?:tv\/show\/[\d:]+|\d+\/\w+|detail\/\d+)\/?$/,
  'video.weibo.com': /^\/show\/[\d:]+\/?$/,
};

function canonical(input: string): string | undefined {
  try {
    const u = new URL(/^https?:\/\//i.test(input) ? input : 'https://' + input);
    if (u.username || u.password || u.port || input.includes('\\')) return;
    const host = u.hostname.replace(/^(www|m)\./, '');
    if (!Object.hasOwn(hosts, host) || !hosts[host].test(u.pathname)) return;
    const domain = ['xiaohongshu.com', 'douyin.com', 'kuaishou.com', 'bilibili.com'].includes(host) ? 'www.' + host : host;
    const out = new URL('https://' + domain + u.pathname.replace(/\/$/, ''));
    if (host === 'youtube.com' && out.pathname === '/watch') {
      const v = u.searchParams.get('v') ?? '';
      if (!/^[\w-]{11}$/.test(v)) return;
      out.searchParams.set('v', v);
    }
    if (host === 'bilibili.com' && /^\d{1,4}$/.test(u.searchParams.get('p') ?? '')) {
      out.searchParams.set('p', u.searchParams.get('p')!);
    }
    if (['v.douyin.com', 'v.kuaishou.com'].includes(host)) out.pathname += '/';
    return out.href;
  } catch { return; }
}

export function videoLink(message: OneBotMessage['message']): string | undefined {
  let budget = 65536;
  function scan(value: unknown, depth = 0): string | undefined {
    if (depth > 8 || budget <= 0) return;
    if (typeof value === 'string') {
      const text = value.slice(0, budget);
      budget -= text.length;
      for (const match of text.matchAll(/(?<![\w./:@%=-])(?:https?:\/\/|b23\.tv\/|bili2233\.(?:cn|com)\/|bili2\.com\/)[^\s<>"'，。！？、【】（）]+/gi)) {
        const url = canonical(match[0].replace(/[),.;!?\]]+$/, ''));
        if (url) return url;
      }
    } else if (value && typeof value === 'object') {
      for (const child of Object.values(value)) {
        if (--budget < 0) return;
        const url = scan(child, depth + 1);
        if (url) return url;
      }
    }
  }
  if (typeof message === 'string') return scan(message);
  for (const segment of message ?? []) {
    if (budget <= 0) break;
    if (segment.type !== 'text' && segment.type !== 'json') continue;
    let value: unknown = segment.type === 'text' ? segment.data.text : segment.data.data;
    if (segment.type === 'json' && typeof value === 'string') {
      if (value.length > budget) continue;
      try { value = JSON.parse(value); } catch { continue; }
    }
    const url = scan(value);
    if (url) return url;
  }
}

export class VideoGate {
  private recent = new Map<string, number>();
  private active = new Set<string>();

  begin(group: string, url: string, now = Date.now()): boolean {
    if (this.active.size >= 2 || this.active.has(group)) return false;
    for (const [key, until] of this.recent) if (until <= now) this.recent.delete(key);
    const key = group + ':' + url;
    if (this.recent.has(group) || this.recent.has(key)) return false;
    this.active.add(group);
    this.recent.set(group, now + 8000);
    this.recent.set(key, now + 600000);
    return true;
  }

  end(group: string): void { this.active.delete(group); }
}

export class VideoError extends Error {}
export class MissingVideoDependency extends VideoError {}

async function fetchMp4(url: string, file: string, signal: AbortSignal): Promise<string> {
  let failure: any;
  for (const python of process.platform === 'win32' ? ['python', 'python3'] : ['python3', 'python']) {
    try {
      const { stdout } = await run(python, ['-E', '-P', helper, url, file], {
        timeout: 60000, windowsHide: true, signal, maxBuffer: 16384,
      });
      return stdout.trim();
    } catch (e: any) {
      if (e.code === 'ENOENT' || e.code === 10) continue;
      if (e.code === 11) throw new VideoError('视频超过 60 MiB，未回传。');
      failure = e;
      break;
    }
  }
  // 兜底：主路径失败后换一条独立实现再试（同契约：入参 <url> <输出文件>，stdout 打印选中的编码）。
  // 默认用随扩展分发的 src/auto_video_fallback.py；CORITICO_AUTO_VIDEO_FALLBACK 可指向别的脚本，
  // 设为 0 则完全关闭。
  const envFallback = (process.env.CORITICO_AUTO_VIDEO_FALLBACK || '').trim();
  const fallback = envFallback === '0'
    ? ''
    : envFallback || (existsSync(fallbackHelper) ? fallbackHelper : '');
  if (fallback) {
    for (const python of process.platform === 'win32' ? ['python', 'python3'] : ['python3', 'python']) {
      try {
        const { stdout } = await run(python, ['-E', '-P', fallback, url, file], {
          timeout: 60000, windowsHide: true, signal, maxBuffer: 16384,
        });
        return stdout.trim();
      } catch (e: any) {
        if (e.code === 'ENOENT' || e.code === 10) continue;
        break;
      }
    }
  }
  if (failure) throw new VideoError('无法获取可分享的公开视频，已跳过。');
  throw new MissingVideoDependency('缺少 Python 3.11+ 或 yt-dlp，请先安装。');
}

// 只向协议端提供本次生成的文件；调用完成或失败都清理。
export async function withVideo(url: string, ffmpeg: string[], signal: AbortSignal,
  send: (path: string, bytes: Buffer) => Promise<void>): Promise<void> {
  const dir = await mkdtemp(join(tmpdir(), 'qq-link-'));
  try {
    const input = join(dir, 'source.mp4');
    const codec = await fetchMp4(url, input, signal);
    let file = input;
    if (codec !== 'h264') {
      const output = join(dir, 'video.mp4');
      for (const bin of ffmpeg) {
        try {
          await run(bin, ['-nostdin', '-v', 'error', '-protocol_whitelist', 'file', '-f', 'mov', '-i', input,
            '-map', '0:v:0', '-map', '0:a:0?', '-c:v', 'libx264', '-threads', '2', '-preset', 'ultrafast',
            '-crf', '26', '-c:a', 'copy', '-fs', String(limit + 1), output],
          { signal, timeout: 20000, windowsHide: true, maxBuffer: 16384 });
          if ((await stat(output)).size <= limit) file = output;
          break;
        } catch (e: any) { if (e.code !== 'ENOENT') break; }
      }
    }
    signal.throwIfAborted();
    if ((await stat(file)).size > limit) throw new VideoError('视频超过 60 MiB，未回传。');
    const bytes = await readFile(file);
    if (bytes.toString('ascii', 4, 8) !== 'ftyp') throw new VideoError('视频格式无效，已跳过。');
    await send(file, bytes);
  } finally { await rm(dir, { recursive: true, force: true }); }
}
