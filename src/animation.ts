import { execFile } from 'node:child_process';
import sharp from 'sharp';
import { animationInfo } from './image-attachments.ts';
import { AnimationDiagnostic, READ_FRAMES } from './animation-diagnostics.ts';
import type { QQWorldConfig } from './config.ts';

const THUMB = 24;
const GAP = 4;
const MAX_PIXELS = 16 * 1024 * 1024;
const FORMAT = { 'image/gif': 'gif', 'image/webp': 'webp_anim', 'image/apng': 'apng' };
const LABEL = { 'image/gif': 'GIF', 'image/webp': 'WebP', 'image/apng': 'APNG' };

/** 仅这些由本模块生成的错误可直接展示，避免暴露文件路径或子进程输出。 */
export class AnimationError extends Error {}

export interface AnimationPreview {
  images: Buffer[];
  mime: 'image/jpeg' | 'image/png';
  hint: string;
}

/** 只让解码器从 stdin 读指定的动图格式。输出为定长 RGBA 帧，拒绝残缺的帧序列。 */
async function extract(bytes: Uint8Array, format: string, candidates: string[], total: number,
  side: number, frames?: number[]): Promise<Buffer> {
  const count = frames?.length ?? total;
  const filter = [];
  if (count < total && frames) filter.push("select='" + frames.map(n => 'eq(n,' + n + ')').join('+') + "'");
  filter.push(`scale=${side}:${side}:force_original_aspect_ratio=decrease`,
    'format=rgba', `pad=${side}:${side}:(ow-iw)/2:(oh-ih)/2:color=white`);
  const args = [
    '-v', 'error', '-nostdin', '-filter_threads', '1', '-protocol_whitelist', 'pipe',
    '-f', format, '-ignore_loop', '1', '-threads', '1', '-max_pixels', String(MAX_PIXELS), '-i', 'pipe:0',
    '-vf', filter.join(','), '-vsync', '0', '-frames:v', String(count), '-f', 'rawvideo', '-pix_fmt', 'rgba', 'pipe:1',
  ];
  const expected = count * side * side * 4;
  for (const bin of new Set(candidates)) {
    const output = await new Promise<Buffer | null>((resolve, reject) => {
      const child = execFile(bin, args, {
        encoding: 'buffer', windowsHide: true, timeout: 5000, killSignal: 'SIGKILL', maxBuffer: expected,
      }, (err, stdout) => {
        // 仅找不到程序时换下一个路径，超时或格式损坏时不重复解码。
        if (err?.code === 'ENOENT' || err?.code === 'EACCES') return resolve(null);
        if (err) return reject(new AnimationError(err.killed ? 'FFmpeg 抽帧超时或输出超限' : 'FFmpeg 无法解码 ' + format));
        if (stdout.length !== expected) return reject(new AnimationError('FFmpeg 返回的动图帧不完整'));
        resolve(stdout);
      });
      child.stdin?.on('error', () => { /* 解码器提前退出会关闭管道，由回调判断结果。 */ });
      child.stdin?.end(bytes);
    });
    if (output) return output;
  }
  throw new AnimationError('找不到可用的 FFmpeg，请检查「语音收发」中的 ffmpeg 路径');
}

/** 保留首尾。各时间段优先选偏离前后画面平滑过渡最明显的一帧，变化轻微时保持等距。 */
function selectKeyframes(raw: Buffer, total: number, count: number): number[] {
  const stride = THUMB * THUMB * 4;
  // 透明区域按拼图的白色底处理，不让不可见的 RGB 数据干扰选帧。
  for (let i = 0; i < raw.length; i += 4) {
    const alpha = raw[i + 3] / 255;
    for (let c = i; c < i + 3; c++) raw[c] = Math.round(255 + (raw[c] - 255) * alpha);
  }
  const step = (total - 1) / (count - 1);
  const anchors = Array.from({ length: count }, (_, i) => Math.round(i * step));
  const chosen = [...anchors];
  const scores = new Float64Array(count).fill(8 ** 2 * THUMB * THUMB * 3);
  for (let n = 1; n < total - 1; n++) {
    const slot = Math.max(1, Math.min(count - 2, Math.round(n / step)));
    const left = anchors[slot - 1], right = anchors[slot + 1];
    const t = (n - left) / (right - left);
    let score = 0;
    for (let j = 0; j < stride; j++) {
      if (j % 4 === 3) continue;
      const expected = raw[left * stride + j] * (1 - t) + raw[right * stride + j] * t;
      score += (raw[n * stride + j] - expected) ** 2;
    }
    if (score > scores[slot]) {
      scores[slot] = score;
      chosen[slot] = n;
    }
  }
  return chosen;
}

async function makeSheet(raw: Buffer, count: number, side: number, mime: AnimationPreview['mime']): Promise<Buffer> {
  const columns = count === 4 ? 2 : count > 9 ? 4 : Math.min(3, count);
  const rows = Math.ceil(count / columns);
  const size = side * side * 4;
  const grid = sharp({ create: {
    width: columns * (side + GAP) - GAP, height: rows * (side + GAP) - GAP, channels: 3, background: 'white',
  } }).composite(Array.from({ length: count }, (_, i) => ({
    input: raw.subarray(i * size, (i + 1) * size),
    raw: { width: side, height: side, channels: 4 as const },
    left: (i % columns) * (side + GAP), top: Math.floor(i / columns) * (side + GAP),
  })));
  return (mime === 'image/png' ? grid.png() : grid.jpeg({ quality: 90 })).toBuffer();
}

export async function animationPreview(
  bytes: Uint8Array, candidates: string[], cfg: QQWorldConfig['vision'], mime: AnimationPreview['mime'] = 'image/jpeg',
  diagnostic = new AnimationDiagnostic('聊天'), skipReason = '',
): Promise<AnimationPreview | null> {
  const info = animationInfo(bytes);
  if (!info) {
    diagnostic.staticInput(bytes);
    return null;
  }
  diagnostic.format = LABEL[info.mime];
  const skip = (reason: string) => { diagnostic.reason = reason; return null; };
  if (bytes.byteLength > 8 * 1024 * 1024) return skip('超过 8 MiB 动图上限');
  const metadata = await sharp(bytes, { limitInputPixels: MAX_PIXELS }).metadata();
  // libvips 只读 APNG 的默认图，动画帧数取自 acTL。
  const total = info.frames ?? metadata.pages ?? 1;
  diagnostic.total = total;
  if (total < 2) return skip('文件只有一帧');
  if (!cfg.animationEnabled) return skip('动图理解未开启');
  if (skipReason) return skip(skipReason);
  if (total > 1000) return skip('超过 1000 帧解码上限');
  if (metadata.width * metadata.height * total > 256 * 1024 * 1024) return skip('超过动图解码像素上限');
  // 热更新也可能来自宿主配置文件，使用前再确保循环步长和输出规模有界。
  const perSheet = cfg.animationFramesPerSheet;
  const limit = cfg.animationMaxFrames;
  if (!Number.isInteger(perSheet) || perSheet < 2 || perSheet > 12
    || !Number.isInteger(limit) || limit < 2 || limit > 120) return skip('动图帧数设置超出范围');
  const full = cfg.animationMode === 'full';
  const count = Math.min(total, full ? limit : perSheet);
  const format = FORMAT[info.mime];
  let frames: number[] | undefined;
  if (count < total) {
    frames = count === 2 ? [0, total - 1]
      : selectKeyframes(await extract(bytes, format, candidates, total, THUMB), total, count);
  }
  // 多图时降低单帧边长，将单次解码的 RGBA 输出限制在 16 MiB 以内。
  const side = Math.min(320, Math.floor(Math.sqrt(4 * 1024 * 1024 / count)));
  const raw = await extract(bytes, format, candidates, total, side, frames);
  const images: Buffer[] = [];
  for (let i = 0; i < count; i += perSheet) {
    images.push(await makeSheet(raw.subarray(i * side * side * 4), Math.min(perSheet, count - i), side, mime));
  }
  const coverage = frames ? `原图 ${total} 帧，${full ? '超过上限 ' + limit + ' 帧，' : ''}选取关键帧` : '已包含全部画面';
  const order = images.length > 1 ? `按附件顺序共 ${images.length} 张拼图，每张最多 ${perSheet} 帧` : '1 张拼图包含多个时间点';
  diagnostic.extracted = count;
  diagnostic.coverage = `动图抽帧，共 ${count} 帧（${coverage}），${order}`;
  return { images, mime, hint: diagnostic.coverage + READ_FRAMES };
}
