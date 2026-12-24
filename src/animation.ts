import { execFile } from 'node:child_process';
import sharp from 'sharp';
import { animationInfo } from './image-attachments.ts';

const SIDE = 320;
const GAP = 4;
const FRAME_BYTES = SIDE * SIDE * 4;
const MAX_PIXELS = 16 * 1024 * 1024;
const FORMAT = { 'image/gif': 'gif', 'image/webp': 'webp_anim', 'image/apng': 'apng' };

export interface AnimationSheet {
  bytes: Buffer;
  mime: 'image/jpeg' | 'image/png';
  hint: string;
}

/** 只让解码器从 stdin 读指定的动图格式。输出为定长 RGBA 帧，拒绝残缺的帧序列。 */
async function extract(bytes: Uint8Array, format: string, frames: number[], candidates: string[]): Promise<Buffer> {
  const filter = [
    "select='" + frames.map(n => 'eq(n,' + n + ')').join('+') + "'",
    `scale=${SIDE}:${SIDE}:force_original_aspect_ratio=decrease`,
    'format=rgba', `pad=${SIDE}:${SIDE}:(ow-iw)/2:(oh-ih)/2:color=white`,
  ].join(',');
  const args = [
    '-v', 'error', '-nostdin', '-filter_threads', '1', '-protocol_whitelist', 'pipe',
    '-f', format, '-ignore_loop', '1', '-threads', '1', '-max_pixels', String(MAX_PIXELS), '-i', 'pipe:0',
    '-vf', filter, '-vsync', '0', '-frames:v', String(frames.length), '-f', 'rawvideo', '-pix_fmt', 'rgba', 'pipe:1',
  ];
  const expected = frames.length * FRAME_BYTES;
  for (const bin of new Set(candidates)) {
    const output = await new Promise<Buffer | null>((resolve, reject) => {
      const child = execFile(bin, args, {
        encoding: 'buffer', windowsHide: true, timeout: 5000, killSignal: 'SIGKILL', maxBuffer: expected,
      }, (err, stdout) => {
        // 仅找不到程序时换下一个路径，超时或格式损坏时不重复解码。
        if (err?.code === 'ENOENT' || err?.code === 'EACCES') return resolve(null);
        if (err) return reject(new Error(err.killed ? 'FFmpeg 抽帧超时或输出超限' : 'FFmpeg 无法解码 ' + format));
        if (stdout.length !== expected) return reject(new Error('FFmpeg 返回的动图帧不完整'));
        resolve(stdout);
      });
      child.stdin?.on('error', () => { /* 解码器提前退出会关闭管道，由回调判断结果。 */ });
      child.stdin?.end(bytes);
    });
    if (output) return output;
  }
  throw new Error('找不到可用的 FFmpeg，请检查「语音收发」中的 ffmpeg 路径');
}

/** 按帧序等距采样，包含首尾。静态、超限和无法解码的图片沿用原来的预览。 */
export async function animationSheet(
  bytes: Uint8Array, candidates: string[], mime: AnimationSheet['mime'] = 'image/jpeg',
): Promise<AnimationSheet | null> {
  const info = animationInfo(bytes);
  if (!info || bytes.byteLength > 8 * 1024 * 1024) return null;
  const metadata = await sharp(bytes, { limitInputPixels: MAX_PIXELS }).metadata();
  // libvips 只读 APNG 的默认图，动画帧数取自 acTL。
  const total = info.frames ?? metadata.pages ?? 1;
  if (total < 2 || total > 1000 || metadata.width * metadata.height * total > 256 * 1024 * 1024) return null;
  const count = Math.min(6, total);
  const frames = Array.from({ length: count }, (_, i) => Math.round(i * (total - 1) / (count - 1)));
  const raw = await extract(bytes, FORMAT[info.mime], frames, candidates);
  const columns = count === 4 ? 2 : Math.min(3, count);
  const rows = Math.ceil(count / columns);
  const grid = sharp({ create: {
    width: columns * (SIDE + GAP) - GAP, height: rows * (SIDE + GAP) - GAP, channels: 3, background: 'white',
  } }).composite(frames.map((_, i) => ({
    input: raw.subarray(i * FRAME_BYTES, (i + 1) * FRAME_BYTES),
    raw: { width: SIDE, height: SIDE, channels: 4 as const },
    left: (i % columns) * (SIDE + GAP), top: Math.floor(i / columns) * (SIDE + GAP),
  })));
  return {
    bytes: await (mime === 'image/png' ? grid.png() : grid.jpeg({ quality: 90 })).toBuffer(),
    mime, hint: '动图抽帧，共 ' + count + ' 帧，按从左到右、从上到下的顺序阅读',
  };
}
