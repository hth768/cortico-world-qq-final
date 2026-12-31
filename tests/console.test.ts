import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { QQWorld } from '../src/world.ts';

const hostRoot = resolve(process.env.CORTICO_ROOT || '../Cortico');
const hostRequire = createRequire(resolve(hostRoot, 'package.json'));
const { JSDOM } = hostRequire('jsdom');
const { createWebUi } = await import(pathToFileURL(resolve(hostRoot, 'src/web/client/ui/index.ts')).href);
const { default: consoleUi } = await import(pathToFileURL(resolve(process.env.QQ_FINAL_TEST_PACKAGE || '.', 'dist/console.js')).href);
const settle = () => new Promise<void>(r => setImmediate(r));

test('四个面板用 Cortico 控件完成设置、诊断和事件查看', async t => {
  const dom = new JSDOM('<body><main></main></body>');
  const win = dom.window;
  for (const key of ['window', 'document', 'Node', 'HTMLElement', 'Element', 'AbortController', 'AbortSignal']) {
    const prior = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { value: win[key], configurable: true });
    t.after(() => prior ? Object.defineProperty(globalThis, key, prior) : Reflect.deleteProperty(globalThis, key));
  }
  const world = new QQWorld({ token: 'test-token', groups: [123,456], pausedGroups: [123], privates: [789], triggerKeywords: ['小鱼','你好'] });
  const api = world.webUi();
  const ids = ['listen','delivery','sense','records'];
  assert.deepEqual(api.panels.map(p => p.id), ids);
  assert.deepEqual(Object.keys(consoleUi.panels), ids);
  const root = win.document.querySelector('main');
  const memo = {get: (_key: string, value: unknown) => value, set() {}};
  const writes: any[] = [];
  let animationRecords: unknown[] | undefined;
  let requests: string[] = [];
  let stream: any;
  let ctrl = new win.AbortController();
  t.after(() => { ctrl.abort(); dom.window.close(); });
  const mount = async (id: string) => {
    ctrl.abort();
    ctrl = new win.AbortController();
    const ui = createWebUi({doc:win.document, memo, overlayHost:win.document.body, signal:ctrl.signal});
    root.replaceChildren();
    requests = [];
    consoleUi.panels[id].mount({root, ui, memo, signal:ctrl.signal, language:'zh',
      invoke: async (method: string, args: unknown[] = []) => {
        requests.push(method);
        if (method === 'getAnimationDiagnostics' && animationRecords) return animationRecords;
        if (method === 'getVoiceState') return { ttsReady: 'ready' };
        if (method === 'getAsrModelState') return { engine:'funasr', modelPresent:true, download:{phase:'idle',log:['测试下载日志']} };
        if (method === 'downloadAsrModel') return '已校验';
        return api.invoke!(id, method, args);
      },
      setConfig: async (group: string, patch: object) => { writes.push({group,patch}); },
      stream: (callbacks: any) => {stream = callbacks; return {dispose() {}};},
    });
    await settle();
  };
  const select = (tag: string, text: string) => {
    const node = [...root.querySelectorAll(tag)].find((el: any) => el.textContent.includes(text));
    assert.ok(node, text);
    return node as HTMLElement;
  };
  const change = (el: HTMLInputElement, value: string) => {
    el.value = value;
    el.dispatchEvent(new win.Event('change', {bubbles:true}));
  };

  await mount('listen');
  assert.equal(requests.includes('getReverseToken'), false);
  select('button','查看当前反向连接 Token').click(); await settle();
  assert.equal(root.querySelector('code').textContent, 'test-token');
  select('button','隐藏').click();
  assert.equal(root.querySelector('code'), null);
  assert.equal(root.querySelector('input[type=password]').value, 'test-token');
  const rules = select('summary','私聊监听规则').closest('details')!;
  change(rules.querySelector('select'), 'blacklist');
  rules.querySelector('input:not([type=checkbox])').value = '777，888 777';
  rules.querySelector('input[type=checkbox]').click();
  select('button','保存私聊规则').click(); await settle();
  assert.deepEqual(writes.at(-1).patch, { 'worlds.qqbot.privateMode': 'blacklist',
    'worlds.qqbot.privateBlacklist': '777 888', 'worlds.qqbot.autoListenNewFriends': true });
  const bulk = select('summary','批量编辑监听名单').closest('details')!;
  const [groups,privates] = bulk.querySelectorAll('textarea');
  groups.value = '123，666';
  privates.value = '';
  select('button','保存两个名单').click(); await settle();
  assert.deepEqual(writes.at(-1).patch, {'worlds.qqbot.groups':'123 666','worlds.qqbot.pausedGroups':'123',
    'worlds.qqbot.privates':'','worlds.qqbot.pausedPrivates':''});

  await mount('delivery');
  const mode = root.querySelector('select');
  change(mode, 'batch');
  await settle();
  assert.match(root.querySelector('.delivery-summary').textContent, /满条即投.*间隔 15 秒/);
  assert.doesNotMatch(root.textContent, /允许即时发言/);
  assert.ok(select('label', 'QQ 发送后结束本轮'));
  const push = select('.delivery-field-label', '推送接管').closest('.delivery-field')!.querySelector('input')!;
  change(push, '2');
  assert.deepEqual(writes.at(-1).patch, { 'worlds.qqbot.batchFollowWindowMinutes': 2 });
  assert.match(root.querySelector('.delivery-summary').textContent, /推送成功后接管 2 分钟/);
  const follow = select('label', '批量回复后临时接管').querySelector('input')!;
  assert.equal(follow.checked, true);
  follow.click();
  await settle();
  assert.deepEqual(writes.at(-1).patch, { 'worlds.qqbot.followAfterBatchReply': false });
  const delay = select('.delivery-field-label', '满后延迟').closest('.delivery-field')!.querySelector('input')!;
  change(delay, '2');
  assert.match(root.querySelector('.delivery-summary').textContent, /满后等 2 分钟/);
  change(delay, '0');
  assert.deepEqual(writes.at(-1).patch, { 'worlds.qqbot.batchFullDelayMinutes': 0 });
  const keywords = [...root.querySelectorAll('textarea')].find((el: any) => el.value === '小鱼\n你好');
  assert.ok(keywords);
  change(keywords, '小鱼\n收到'); await settle();
  assert.deepEqual(writes.at(-1), {group:'world:qqbot',patch:{'worlds.qqbot.triggerKeywords':'小鱼\n收到'}});
  const zone = root.querySelector('input[placeholder="UTC+8 / Shanghai"]');
  change(zone, 'Asia/Kathmandu');
  assert.match(zone.value, /UTC\+5:45/);
  assert.deepEqual(writes.at(-1).patch, {'worlds.qqbot.timezone':'Asia/Kathmandu'});

  await mount('sense');
  select('button','辅助视觉').click(); await settle();
  const animate = select('label', '动图理解').querySelector('input')!;
  const log = root.querySelector('.sense-animation-log')!;
  assert.equal(log.closest('[hidden], details:not([open])'), null);
  assert.match(log.textContent, /动图诊断.*暂无记录/);
  assert.ok(requests.includes('getAnimationDiagnostics'));
  animationRecords = [
    { id: 2, source: '转发', at: Date.now(), outcome: '静态预览', text: 'GIF · 找不到可用的 FFmpeg' },
    { id: 1, source: '聊天', at: Date.now(), outcome: '关键帧', text: '原图 31 帧 · 1 张拼图 <img>' },
  ];
  select('button', '刷新诊断').click(); await settle();
  assert.match(log.querySelector('article').textContent, /静态预览.*D2.*转发.*FFmpeg/);
  assert.equal(log.querySelector('details').hidden, false);
  assert.match(log.querySelector('details').textContent, /D1.*聊天.*31 帧.*<img>/);
  assert.equal(log.querySelector('img'), null);
  assert.equal(log.querySelectorAll('article').length, 2);
  assert.equal(animate.checked, true);
  assert.equal(animate.closest('[hidden], details:not([open])'), null);
  animate.click(); await settle();
  assert.deepEqual(writes.at(-1), {group: 'world:qqbot', patch: {'worlds.qqbot.vision.animationEnabled': false}});
  assert.equal(log.closest('[hidden]'), null);
  animate.click(); await settle();
  assert.deepEqual(writes.at(-1), {group: 'world:qqbot', patch: {'worlds.qqbot.vision.animationEnabled': true}});
  const animBlock = animate.closest('.sense-master')!;
  const animMode = animBlock.querySelector('select')!;
  assert.equal(animMode.value, 'keyframes');
  const [perSheet, frameLimit] = animBlock.querySelectorAll('input[type=number]');
  assert.ok(frameLimit.closest('[hidden]'));
  change(animMode, 'full'); await settle();
  assert.deepEqual(writes.at(-1).patch, {'worlds.qqbot.vision.animationMode':'full'});
  assert.equal(frameLimit.closest('[hidden]'), null);
  change(perSheet, '8'); await settle();
  assert.deepEqual(writes.at(-1).patch, {'worlds.qqbot.vision.animationFramesPerSheet':8});
  change(frameLimit, '90'); await settle();
  assert.deepEqual(writes.at(-1).patch, {'worlds.qqbot.vision.animationMaxFrames':90});
  for (const [name, title, field] of [
    ['自动拆句', '无句末标点时按逗号分句', '逗号分句起始字数'],
    ['主动说话', '允许跳过主动聊天', '主动聊天提示词'],
    ['QQ空间', '允许跳过发说说', '发说说提示词'],
  ]) {
    select('button', name).click(); await settle();
    assert.ok(root.textContent.includes(title), title);
    assert.ok(root.textContent.includes(field), field);
    if (name === '主动说话') {
      for (const label of ['轮询间隔', '首次提醒概率', '常规提醒概率', '私聊冷却', '群聊冷却', '跳过后等待']) {
        assert.ok(root.textContent.includes(label), label);
      }
      const chance = [...root.querySelectorAll('input[type=number]')].find(e => e.value === '0.2')!;
      change(chance, '0.15'); await settle();
      assert.deepEqual(writes.at(-1).patch, { 'worlds.qqbot.proactive.stableChancePerTick': 0.15 });
    }
  }
  select('button','语音收发').click(); await settle();
  assert.match(root.textContent, /语音发送失败时/);
  assert.match(root.textContent, /预制语音目录/);
  const download = select('button','下载/校验 ASR 模型');
  assert.equal(download.closest('[hidden]'), null);
  download.click(); await settle();
  assert.ok(requests.includes('downloadAsrModel'));
  select('button','刷新状态').click(); await settle();
  assert.match(root.textContent, /测试下载日志/);
  assert.match(root.textContent, /ready/);
  for (const tab of root.querySelectorAll('[role=tab]')) {
    tab.click(); await settle();
    assert.doesNotMatch(root.querySelector('[role=tabpanel]').textContent, /设置失败/);
  }

  await mount('records');
  const original = '【QQ群 测试群（群号 123） 2026-12-12T12:00:00+08:00】用户：正文';
  stream.message(JSON.stringify({type:'qq.message',text:original,senderKey:'group:123'}));
  select('label','显示事件原文').querySelector('input')!.click();
  assert.equal(root.querySelector('td.sense-events-text').textContent, original);
});
