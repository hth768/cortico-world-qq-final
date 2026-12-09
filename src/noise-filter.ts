import type { OneBotSegment } from './types.ts';

/** 在入箱和写历史之前过滤。@、引用、卡片及媒体均保留。 */
export function isNoiseGroupText(message?: OneBotSegment[] | string): boolean {
  if (!message?.length) return false;
  let text = '';
  if (typeof message === 'string') text = message;
  else for (const segment of message) {
    if (segment.type === 'text') text += segment.data.text ?? '';
    else if (segment.type !== 'face') return false;
  }
  const plain = text.replace(/\[表情\d+(?:[:：][^\]]*)?\]/g, '')
    .replace(/\p{RGI_Emoji}/gv, '').trim();
  // 先识别完整的打卡数字，避免把时间、小数、金额等剥成数字。
  return /^\d{1,6}$/.test(plain) || /^[\p{P}\p{S}\s\uFE0F\u200D]*$/u.test(plain);
}
