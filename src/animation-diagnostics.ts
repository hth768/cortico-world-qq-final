type Source = '聊天' | '引用' | '转发' | '重看';
type Route = '主模型附件' | '辅助视觉' | '未提供画面';
export const READ_FRAMES = '。请从左到右、从上到下逐格比较画面变化';

/** 仅用协议字段判断是否值得提示。文件名和表情摘要不能证明收到了动图。 */
export function animationHint(data: { url?: string; file?: string; summary?: string }): boolean {
  return [data.url, data.file].some(s => typeof s === 'string' && /\.(gif|apng)$/i.test(s.split(/[?#]/, 1)[0]))
    || (typeof data.summary === 'string' && /动画表情|动图|\[gif\]/i.test(data.summary));
}

/** 每张图独立记录，不能让并发的转发、辅助视觉和消息预览共用上一次结果。 */
export class AnimationDiagnostic {
  source: Source;
  suspected: boolean;
  format = '';
  decoder = '';
  total?: number;
  extracted = 0;
  downloadFailure = '';
  reason = '';
  auxiliary = '';
  coverage = '';

  constructor(source: Source, data: Parameters<typeof animationHint>[0] = {}) {
    this.source = source;
    this.suspected = animationHint(data);
  }

  staticInput(bytes: Uint8Array): void {
    if (!this.suspected) return;
    const head = Buffer.from(bytes.buffer, bytes.byteOffset, Math.min(12, bytes.byteLength));
    const name = head[0] === 0xff && head[1] === 0xd8 ? 'JPEG'
      : head.toString('hex', 0, 8) === '89504e470d0a1a0a' ? 'PNG'
      : head.toString('ascii', 8, 12) === 'WEBP' ? 'WebP' : '';
    this.format = name;
    this.total = name ? 1 : undefined;
    this.reason = name ? '下载内容为静图，请检查协议端是否提供了原图' : '未检测到支持的动图格式';
  }
}

export interface AnimationRecord {
  id: number;
  at: number;
  source: Source;
  outcome: '全部画面' | '关键帧' | '静态预览' | '未提供';
  text: string;
}

/** 仅保留有限条由扩展生成的诊断，不保存地址、消息、图片、异常原文或模型描述。 */
export class AnimationHistory {
  private sequence = 0;
  private readonly records: AnimationRecord[] = [];

  recent(): AnimationRecord[] {
    return this.records.map(item => ({ ...item }));
  }

  finish(d: AnimationDiagnostic, route: Route, failure = ''): string {
    if (!d.suspected && !d.format) return '';
    const id = ++this.sequence;
    const absent = route === '未提供画面' || (route === '辅助视觉' && !!d.auxiliary);
    const outcome = absent ? '未提供' : !d.extracted ? '静态预览'
      : d.extracted === d.total ? '全部画面' : '关键帧';
    // 只有主模型附件才需要读图指示。仅有辅助描述时，避免误导 Agent 去找不存在的拼图。
    const hint = d.coverage && d.coverage + (route === '主模型附件' ? READ_FRAMES : '');
    const result = hint || [
      d.total == null ? '原图帧数未知' : '原图 ' + d.total + ' 帧',
      absent ? '未抽帧' : '未抽帧，仅提供静态预览（1 帧）',
      d.reason,
    ].filter(Boolean).join('，');
    const text = [route, d.format || '格式未知', d.decoder, result, failure, d.auxiliary].filter(Boolean).join(' · ');
    this.records.unshift({ id, at: Date.now(), source: d.source, outcome, text });
    if (this.records.length > 20) this.records.pop();
    return '\n[动图诊断 D' + id + ' · ' + d.source + ' · ' + text + ']';
  }
}
