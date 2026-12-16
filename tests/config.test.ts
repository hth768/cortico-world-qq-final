import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeConfig, keywordList, QQ_DEFAULTS, toIds } from '../src/config.ts';

test('群投递默认间隔 15 秒、满条即投，保留已保存的延迟、关闭值及短延迟', () => {
  const defaults = normalizeConfig({});
  assert.equal(defaults.inputMinIntervalSec, 15);
  assert.equal(defaults.batchFullDelayMinutes, 0);
  assert.equal(defaults.followAfterBatchReply, true);
  assert.equal(defaults.followWindowMinutes, 0);
  for (const minutes of [0, 1, 6, 7, 720]) {
    const saved = normalizeConfig({ batchFullDelayMinutes: minutes, inputMinIntervalSec: 0, followAfterBatchReply: false });
    assert.equal(saved.batchFullDelayMinutes, minutes);
    assert.equal(saved.inputMinIntervalSec, 0);
    assert.equal(saved.followAfterBatchReply, false);
  }
});

test('关键词热更新为字符串时按分隔符拆词，不得逐字展开', () => {
  const cfg = { triggerKeywords: '小鲤鱼,@全体成员', wakeWords: '' } as any;
  const words = keywordList(cfg);
  assert.deepEqual(words, ['小鲤鱼', '@全体成员']);
  assert.ok(!words.includes('员'));
  assert.ok(!words.includes('成'));
  assert.deepEqual(keywordList({ triggerKeywords: ['小鲤鱼', '@全体成员'], wakeWords: '' } as any), ['小鲤鱼', '@全体成员']);
  assert.deepEqual(keywordList({ triggerKeywords: '', wakeWords: '悠悠，慕容悠' } as any), ['悠悠', '慕容悠']);
});

// 回归：`Number("")` 是 0 且 `isFinite(0)` 为真，早期实现会把「留空=不监听」
// 解析成「监听 0 号」，面板清空后读回来永远显示 0，表现为「保存不了」。
test('toIds 留空/纯分隔符 → 空数组，不得产生 0 号', () => {
  assert.deepEqual(toIds(''), [], '空串应为空数组');
  assert.deepEqual(toIds('   '), [], '纯空格应为空数组');
  assert.deepEqual(toIds(','), [], '逗号应为空数组');
  assert.deepEqual(toIds(',,,'), []);
  assert.deepEqual(toIds(['']), [], '数组里的空串同样应被丢掉');
  assert.deepEqual(toIds([0]), [], '0 不是合法群号/QQ 号');
  assert.deepEqual(toIds('0'), []);
  assert.deepEqual(toIds(-5), []);
  assert.deepEqual(toIds(1.5), [], '非整数不接受');
});

test('toIds 正常号码解析不变', () => {
  assert.deepEqual(toIds('111,222 333'), [111, 222, 333]);
  assert.deepEqual(toIds([111, '222']), [111, 222]);
  assert.deepEqual(toIds(null), []);
  assert.deepEqual(toIds(undefined), []);
});

test('normalizeConfig 字符串 groups/privates 按空格/逗号解析为数字数组', () => {
  const out = normalizeConfig({ groups: '111,222 333', privates: '9' } as never);
  assert.deepEqual(out.groups, [111, 222, 333], '字符串应解析为数字数组');
  assert.deepEqual(out.privates, [9]);
});

test('normalizeConfig 无法解析的字符串 groups/privates → 空数组', () => {
  const out = normalizeConfig({ groups: 'abc,xyz' } as never);
  assert.deepEqual(out.groups, [], '无法解析应回退为空数组');
});

test('normalizeConfig 缺省值来自 QQ_DEFAULTS', () => {
  const out = normalizeConfig({} as never);
  assert.equal(out.mode, QQ_DEFAULTS.mode);
  assert.equal(out.wsPort, QQ_DEFAULTS.wsPort);
  assert.equal(out.forwardExpandLimit, QQ_DEFAULTS.forwardExpandLimit);
  assert.equal(out.sendIntervalMs, QQ_DEFAULTS.sendIntervalMs);
});

test('normalizeConfig vision 缺省 model 存在', () => {
  const out = normalizeConfig({} as never);
  assert.equal(typeof out.vision.model, 'string');
  assert.ok(out.vision.maxConcurrent >= 1);
  assert.equal(out.vision.videoEnabled, false);
  assert.equal(out.vision.videoDir, 'videos');
  assert.equal(out.vision.videoFrameIntervalSec, 1);
  assert.equal(out.vision.videoMaxFrames, 12);
  assert.equal(out.vision.videoSegmentSec, 8);
  assert.equal(out.vision.videoMaxSegments, 12);
  assert.equal(out.vision.videoAudioEnabled, true);
});

test('旧配置按分钟显示时间，语音密钥变量在读取时去除首尾空格', () => {
  const raw = structuredClone(QQ_DEFAULTS);
  delete (raw as Partial<typeof raw>).timeShowSeconds;
  raw.voice.voiceApiKeySecret = '  TEST_VOICE_KEY  ';
  const cfg = normalizeConfig(raw);
  assert.equal(cfg.timeShowSeconds, false);
  assert.equal(cfg.voice.voiceApiKeySecret, 'TEST_VOICE_KEY');
  cfg.voice.voiceApiKeySecret = '   ';
  assert.equal(normalizeConfig(cfg).voice.voiceApiKeySecret, QQ_DEFAULTS.voice.voiceApiKeySecret);
});

// 满后延迟下放到 0：0 合法且保留，负数回落默认，上限仍然 720。
test('batchFullDelayMinutes 允许 0，负数回落默认，超过 720 回落默认', () => {
  assert.equal(normalizeConfig({ batchFullDelayMinutes: 0 } as never).batchFullDelayMinutes, 0);
  assert.equal(normalizeConfig({ batchFullDelayMinutes: -1 } as never).batchFullDelayMinutes, QQ_DEFAULTS.batchFullDelayMinutes);
  assert.equal(normalizeConfig({ batchFullDelayMinutes: 721 } as never).batchFullDelayMinutes, QQ_DEFAULTS.batchFullDelayMinutes);
});

// 批量推送后接管：默认关闭；0 合法；负数/超过 720/小数回落默认。
test('batchFollowWindowMinutes 默认 0，非法值回落默认', () => {
  assert.equal(QQ_DEFAULTS.batchFollowWindowMinutes, 0);
  assert.equal(normalizeConfig({} as never).batchFollowWindowMinutes, 0);
  assert.equal(normalizeConfig({ batchFollowWindowMinutes: 15 } as never).batchFollowWindowMinutes, 15);
  assert.equal(normalizeConfig({ batchFollowWindowMinutes: 0 } as never).batchFollowWindowMinutes, 0);
  assert.equal(normalizeConfig({ batchFollowWindowMinutes: -1 } as never).batchFollowWindowMinutes, 0);
  assert.equal(normalizeConfig({ batchFollowWindowMinutes: 721 } as never).batchFollowWindowMinutes, 0);
  assert.equal(normalizeConfig({ batchFollowWindowMinutes: 1.5 } as never).batchFollowWindowMinutes, 0);
});
