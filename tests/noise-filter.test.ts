import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isNoiseGroupText } from '../src/noise-filter.ts';

// 不依赖 cortico 运行时，可在裸 node --test 下独立运行。

const t = (text: string) => ({ type: 'text' as const, data: { text } });
const face = (id: number) => ({ type: 'face' as const, data: { id } });

test('纯表情 / 纯标点 / 纯数字判为无内容', () => {
  assert.equal(isNoiseGroupText([t('😂😂😂')]), true);
  assert.equal(isNoiseGroupText([t('666')]), true);
  assert.equal(isNoiseGroupText([t('1')]), true);
  assert.equal(isNoiseGroupText([t('2333')]), true);
  assert.equal(isNoiseGroupText([t('？？？')]), true);
  assert.equal(isNoiseGroupText([t('。。。')]), true);
  assert.equal(isNoiseGroupText([t('   ')]), true);
  assert.equal(isNoiseGroupText([face(264)]), true);
  assert.equal(isNoiseGroupText([face(264), face(264), t('   ')]), true);
});

test('带 NapCat 表情标记的纯表情消息也判为无内容', () => {
  assert.equal(isNoiseGroupText([t('[表情264：捂脸][表情264：捂脸]')]), true);
  assert.equal(isNoiseGroupText([t('[表情264：捂脸] 666')]), true);
});

test('正常说话一律放行', () => {
  assert.equal(isNoiseGroupText([t('好')]), false);
  assert.equal(isNoiseGroupText([t('哈哈哈')]), false);
  assert.equal(isNoiseGroupText([t('在吗')]), false);
  assert.equal(isNoiseGroupText([t('666 这波操作')]), false);
  assert.equal(isNoiseGroupText([t('1234567')]), false); // 7 位以上不是打卡数字
});

test('带媒体的消息不算无内容', () => {
  assert.equal(isNoiseGroupText([{ type: 'image', data: { file: 'a.gif' } }]), false);
  assert.equal(isNoiseGroupText([t('😂'), { type: 'image', data: { file: 'a.gif' } }]), false);
  assert.equal(isNoiseGroupText([{ type: 'record', data: { file: 'a.silk' } }]), false);
  assert.equal(isNoiseGroupText([{ type: 'file', data: { file: 'a.pdf' } }]), false);
  assert.equal(isNoiseGroupText([{ type: 'forward', data: { id: '1' } }]), false);
});

test('空消息段不判为无内容（交给其它逻辑处理）', () => {
  assert.equal(isNoiseGroupText([]), false);
});

test('保留时间、小数、金额，识别组合 emoji 和字符串消息', () => {
  for (const text of ['12:30', '3.14', '￥50', '1+1', '1 2', '[CQ:at,qq=1]666']) assert.equal(isNoiseGroupText(text), false);
  for (const text of ['❤️', '👨‍👩‍👦', '666']) assert.equal(isNoiseGroupText(text), true);
});
