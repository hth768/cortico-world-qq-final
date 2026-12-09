import type { OneBotSegment } from './types.ts';

/**
 * 判断一条群消息是不是「无内容」的打卡式消息。
 *
 * 群里常见的「😂😂😂」「666」「1」「？？？」这类消息有两个问题：
 *   1. 每条都要花一次输入 token（哪怕只是进未读箱）；
 *   2. 被动模式下还会把她叫醒一次，容易变成刷屏式回复。
 *
 * 判定口径（先把装饰剥掉再看有效字符）：
 *   · 只认 text / face 两种段；出现图片、语音、文件、视频、转发、卡片一律算「有内容」。
 *   · 去掉空白、标点（\p{P}）、符号（\p{S}，含 emoji）、以及 NapCat 渲染后的 [表情N：名称] 标记。
 *   · 剥完为空 → 纯表情 / 纯标点 → 无内容。
 *   · 剥完是 1~6 位纯数字 → 「666」「1」「2333」这类 → 无内容。
 *   · 其它一律保留（「好」「哈哈哈」「在吗」都算有内容）。
 *
 * 注意：调用方负责判断「群聊 / 没有 @ 自己 / 不是引用回复」，这里只看消息本身。
 */
export function isNoiseGroupText(segs: OneBotSegment[]): boolean {
  if (!segs.length) return false;
  if (!segs.every((s) => s.type === 'text' || s.type === 'face')) return false;
  const text = segs
    .filter((s) => s.type === 'text')
    .map((s) => String((s.data as { text?: string }).text ?? ''))
    .join('');
  const stripped = text
    // 入站正文里 NapCat 的表情段会被渲染成「[表情264：捂脸]」，先去掉整段标记。
    .replace(/\[表情\d+(?:[:：][^\]]*)?\]/g, '')
    .replace(/[\p{P}\p{S}]/gu, '')
    .replace(/\s+/g, '');
  if (!stripped) return true;
  return /^\d{1,6}$/.test(stripped);
}
