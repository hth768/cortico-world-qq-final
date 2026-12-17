import { createHash } from 'node:crypto';
import { open, realpath, stat } from 'node:fs/promises';
import { isAbsolute, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { WorldHost } from 'cortico/core/types.ts';
import type { RecordSeg } from './voice.ts';

const MAX_BYTES = 16 * 1024 * 1024;
const invalid = '需要有效的 WAV 音频（PCM 或浮点，最大 16 MiB）。';

/** 检查实际音频块，避免把改了后缀的任意文件交给协议端。 */
function isWav(b: Buffer): boolean {
  if (b.length < 44 || b.length > MAX_BYTES || b.toString('latin1', 0, 4) !== 'RIFF'
    || b.toString('latin1', 8, 12) !== 'WAVE' || b.readUInt32LE(4) + 8 !== b.length) return false;
  let frame = 0, data = 0;
  for (let i = 12; i + 8 <= b.length;) {
    const id = b.toString('latin1', i, i + 4);
    const size = b.readUInt32LE(i + 4);
    i += 8;
    if (size > b.length - i) return false;
    if (id === 'fmt ') {
      if (size < 16) return false;
      const code = b.readUInt16LE(i);
      const channels = b.readUInt16LE(i + 2);
      const rate = b.readUInt32LE(i + 4);
      const bits = b.readUInt16LE(i + 14);
      if (![1, 3].includes(code) || !channels || !rate || ![8, 16, 24, 32, 64].includes(bits)) return false;
      frame = channels * bits / 8;
      if (frame !== b.readUInt16LE(i + 12) || rate * frame !== b.readUInt32LE(i + 8)) return false;
    }
    if (id === 'data') data = size;
    i += size + (size & 1);
  }
  return frame > 0 && data > 0 && data % frame === 0;
}

function inside(root: string, path: string): boolean {
  const rel = relative(root, path);
  return !!rel && !isAbsolute(rel) && rel !== '..' && !rel.startsWith('..' + sep);
}

async function localWav(source: string, dir: string, dataDir: string): Promise<Buffer> {
  if (!dir || (!isAbsolute(dir) && !dataDir)) throw new Error('请先配置预制语音目录。');
  const root = resolve(dataDir, dir);
  const url = /^file:/i.test(source) ? new URL(source) : undefined;
  if (url?.hostname || url?.search || url?.hash) throw new Error('只支持本机文件。');
  const name = url ? fileURLToPath(url) : source;
  if (/^[\\/]{2}/.test(name) || name.replace(/^[A-Za-z]:[\\/]/, '').includes(':')
    || !/\.wav$/i.test(name)) throw new Error(invalid);
  const path = resolve(root, name);
  if (!inside(root, path)) throw new Error('超出预制语音目录。');
  const realRoot = await realpath(root);
  const file = await realpath(path);
  if (!inside(realRoot, file) || !/\.wav$/i.test(file)) throw new Error('路径不可用。');
  const before = await stat(file);
  if (!before.isFile() || before.size > MAX_BYTES) throw new Error(invalid);
  const handle = await open(file, 'r');
  try {
    const info = await handle.stat();
    if (!info.isFile() || info.size > MAX_BYTES || info.ino !== before.ino || info.dev !== before.dev
      || await realpath(file) !== file) throw new Error(invalid);
    const bytes = Buffer.alloc(info.size);
    let offset = 0;
    while (offset < bytes.length) {
      const { bytesRead } = await handle.read(bytes, offset, bytes.length - offset, offset);
      if (!bytesRead) throw new Error(invalid);
      offset += bytesRead;
    }
    return bytes;
  } finally { await handle.close(); }
}

/** 文件只在受限目录内解析。Blob 只向宿主取回，绝不把模型传入的路径或 URL 交给 OneBot。 */
export async function prepareVoiceFile(source: string, dir: string, dataDir: string, host?: Pick<WorldHost, 'blob'>) {
  let bytes: Buffer;
  const handle = /^\[blob\s+([^\s\]]+)(?:\s+[^\]]*)?\]$/.exec(source)?.[1] ?? source;
  if (/^(log|mem):[^\s\]]+$/.test(handle)) {
    if (handle.length > 1024) throw new Error('语音附件句柄无效。');
    const blob = host?.blob?.(handle);
    if (!blob || !/^audio\//i.test(blob.mime) || blob.bytes.byteLength > MAX_BYTES) {
      throw new Error('找不到可用的 WAV 附件，请重新取得音频句柄。');
    }
    bytes = Buffer.from(blob.bytes);
  } else if (source.startsWith('base64://')) {
    const raw = source.slice(9);
    if (raw.length > Math.ceil(MAX_BYTES / 3) * 4 || !/^[a-zA-Z0-9+/]+={0,2}$/.test(raw)) throw new Error(invalid);
    bytes = Buffer.from(raw, 'base64');
  } else {
    try {
      bytes = await localWav(source, dir, dataDir);
    } catch {
      throw new Error('无法读取预制语音，请检查目录和文件名。' + invalid);
    }
  }
  if (!isWav(bytes)) throw new Error(invalid);
  const record: RecordSeg = { type: 'record', data: { file: 'base64://' + bytes.toString('base64') } };
  return { record, digest: createHash('sha256').update(bytes).digest('hex') };
}
