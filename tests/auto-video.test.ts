import test from 'node:test';
import assert from 'node:assert/strict';
import { videoLink, VideoGate } from '../src/auto-video.ts';

test('分享卡片和文本只取受支持的视频链接，剥离跟踪参数', () => {
  assert.equal(videoLink('看这个 b23.tv/Ab12?share=1。'), 'https://b23.tv/Ab12');
  for (const host of ['bili2233.cn', 'bili2233.com', 'bili2.com']) {
    assert.equal(videoLink('视频 ' + host + '/Ab_12?share=1'), 'https://' + host + '/Ab_12');
    assert.equal(videoLink('https://' + host + '.example.org/Ab_12'), undefined);
  }
  assert.equal(videoLink([{ type: 'json', data: { data: JSON.stringify({ meta: { detail: {
    qqdocurl: 'https://www.bilibili.com/video/BV1xx411c7mD/?p=2&share_id=123',
  } } }) } }]), 'https://www.bilibili.com/video/BV1xx411c7mD?p=2');
  for (const input of ['https://b23.tv.evil.org/a', 'https://localhost/a?u=https://b23.tv/a',
    'https://user@b23.tv/a', 'ftp://b23.tv/a', 'https://www.bilibili.com/user/x', 'https://b23.tv:9000/x',
    'https://evilb23.tv/abc', 'https://youtube.com/playlist?list=a', 'https://b23.tv@evil.org/a']) {
    assert.equal(videoLink(input), undefined, input);
  }
});

test('并行上限、同群节流和链接去重各自生效', () => {
  const gate = new VideoGate();
  assert.equal(gate.begin('a', '1', 0), true);
  assert.equal(gate.begin('b', '1', 0), true);
  assert.equal(gate.begin('c', '1', 0), false);
  gate.end('a');
  assert.equal(gate.begin('a', '2', 7999), false);
  assert.equal(gate.begin('a', '2', 8000), true);
  gate.end('a');
  assert.equal(gate.begin('a', '1', 599999), false);
  assert.equal(gate.begin('a', '1', 600000), true);
});
