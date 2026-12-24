import sharp from 'sharp';
import type { BlobInput } from 'cortico/core/types.ts';

/** 识别原始容器；普通 PNG/WebP 无需额外归档。 */
export function animationInfo(bytes: Uint8Array): { mime: 'image/gif' | 'image/webp' | 'image/apng'; frames?: number } | undefined {
  const data = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const signature = data.toString('ascii', 0, 6);
  if (signature === 'GIF87a' || signature === 'GIF89a') return { mime: 'image/gif' };
  if (data.length >= 30 && data.toString('ascii', 0, 4) === 'RIFF'
      && data.toString('ascii', 8, 16) === 'WEBPVP8X' && (data[20] & 2)) return { mime: 'image/webp' };
  if (!data.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))) return;
  for (let pos = 8; pos + 12 <= data.length;) {
    const size = data.readUInt32BE(pos);
    if (pos + 12 + size > data.length) return;
    const chunk = data.toString('ascii', pos + 4, pos + 8);
    if (chunk === 'acTL' && size === 8 && data.readUInt32BE(pos + 8) > 0) {
      let frames = data.readUInt32BE(pos + 8);
      if (frames === 0xffffffff) {
        // 非 seekable 输出（例如 FFmpeg 的管道）无法回填帧数，改数帧控制块。
        frames = 0;
        for (let p = pos + size + 12; p + 12 <= data.length; ) {
          const length = data.readUInt32BE(p);
          if (p + length + 12 > data.length || data.toString('ascii', p + 4, p + 8) === 'IEND') break;
          if (length === 26 && data.toString('ascii', p + 4, p + 8) === 'fcTL') frames++;
          p += length + 12;
        }
      }
      return { mime: 'image/apng', frames };
    }
    if (chunk === 'IDAT' || chunk === 'IEND') return;
    pos += 12 + size;
  }
}

export function animationMime(bytes: Uint8Array): string | undefined {
  return animationInfo(bytes)?.mime;
}

/** 统一图片编码；长图分为最多四张连续画面，避免供应商拒绝超长尺寸。 */
export async function imageAttachments(bytes: Uint8Array, name: string, mime: 'image/jpeg' | 'image/png' = 'image/jpeg'): Promise<Extract<BlobInput, { bytes: Uint8Array }>[]> {
  const { data, info } = await sharp(bytes, { limitInputPixels: 64 * 1024 * 1024, animated: false })
    .rotate().resize({ width: 2048, height: 8192, fit: 'inside', withoutEnlargement: true })
    .png().toBuffer({ resolveWithObject: true });
  const blobs: Extract<BlobInput, { bytes: Uint8Array }>[] = [];
  for (let top = 0; top < info.height; top += 2048) {
    const crop = sharp(data).extract({ left: 0, top, width: info.width, height: Math.min(2048, info.height - top) });
    const part = await (mime === 'image/png' ? crop.png() : crop.flatten({ background: '#ffffff' }).jpeg({ quality: 90 })).toBuffer();
    blobs.push({ bytes: part, mime, name: `${name}-${blobs.length + 1}`, fallbackText: `[图片第 ${blobs.length + 1} 部分，按从上到下顺序]` });
  }
  return blobs;
}
