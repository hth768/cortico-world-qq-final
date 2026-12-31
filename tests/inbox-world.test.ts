import assert from 'node:assert/strict';
import test, { type TestContext } from 'node:test';
import { mkdtempSync, readFileSync, rmSync, mkdirSync, writeFileSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { QQWorld } from '../src/world.ts';
import { QQ_DEFAULTS } from '../src/config.ts';
import sharp from 'sharp';
import { animationMime } from '../src/image-attachments.ts';
import { cleanForTts, getVoiceProvider } from '../src/voice.ts';

// 可用同一组行为测试校验实际打包入口；仍只连接假宿主与假协议端。
const releaseRoot = process.env.QQ_FINAL_TEST_PACKAGE;
const releaseMain = releaseRoot ? JSON.parse(readFileSync(join(releaseRoot, 'package.json'), 'utf8')).main : null;
const releaseDefinition = releaseRoot
  ? (await import(pathToFileURL(join(releaseRoot, releaseMain)).href)).default : null;
if (releaseRoot) assert.equal(typeof releaseDefinition?.create, 'function', '发布包必须导出可实例化的默认定义，不能回退到源码测试');

function fixture(t: TestContext, mode = 'active', patch = {}, packageDir = '') {
  const dir = mkdtempSync(join(tmpdir(), 'qq-inbox-world-'));
  const config = { ...structuredClone(QQ_DEFAULTS), receiveMode: mode, groups: [12345], privates: [23456], ...patch };
  const world: any = releaseDefinition
    ? releaseDefinition.create({ cfg: config, packageDir, dataDir: dir, secret: () => '' })
    : new QQWorld(config as any, packageDir, dir);
  const events: any[] = [];
  const log: any = { info() {}, warn() {}, error() {}, debug() {}, child: () => log };
  let fail = false;
  world.log = log;
  world.identity = { selfId: 10001, nickname: '本机bot', groups: new Map([[12345, '测试群']]), friends: new Map(), knownPeers: new Map() };
  world.driver = { stop: async () => {}, getMemberInfo: async () => null, getForwardMessages: async () => [
    { sender: { nickname: '转发者', user_id: 23456 }, content: [{ type: 'text', data: { text: '转发正文' } }] },
  ] };
  world.host = { log, isPaused: () => false, modelFacts: { accepts: () => true },
    pushEvent: async (e: any, opts: any) => {
      if (fail) throw new Error('fake storage failure');
      events.push({ ...e, opts });
      return { ...e, cursor: events.length };
    } };
  t.after(async () => { await world.stop(); rmSync(dir, { recursive: true, force: true }); });
  const call = (args: any) => world.tools().find((tool: any) => tool.name === 'qq_inbox').handler(args, {});
  const deliver = async (event: any) => { world.handleEvent(event); await world.msgChain; };
  const wakes = () => events.filter((e) => e.opts?.deliver !== false && e.opts?.trigger !== 'piggyback');
  return { world, events, call, deliver, wakes, config, fail: (v: boolean) => { fail = v; } };
}

test('私聊默认白名单，黑名单模式放行陌生私聊，屏蔽及暂停优先于分流和自动监听', async t => {
  const f = fixture(t, 'passive', { pausedPrivates: [33333], privateBlacklist: '23456，44444', autoListenNewFriends: true });
  const poke = (user_id: number) => ({ post_type: 'notice', notice_type: 'notify', sub_type: 'poke',
    self_id: 10001, sender_id: user_id, target_id: 10001, user_id });
  await f.deliver(poke(55555));
  assert.equal(f.events.length, 0);
  f.config.privateMode = 'blacklist';
  f.config.allowPrivateRedirect = true;
  for (const id of [23456, 33333, 44444, 10001]) {
    assert.equal(f.world.canSendTo('private', id), false);
    await f.deliver(poke(id));
    await f.deliver({ post_type: 'notice', notice_type: 'friend_add', self_id: 10001, user_id: id });
  }
  assert.equal(f.events.length, 0);
  assert.equal(f.world.isListened('group', 55555), false);
  await f.deliver(poke(55555));
  assert.equal(f.events[0].type, 'qq.poke');
});

test('新好友接入必须显式开启，仅接收本账号的 friend_add，持久化并只通知一次', async t => {
  const f = fixture(t);
  const saved: unknown[] = [];
  f.world.persistConfig = (patch: unknown) => saved.push(patch);
  const notice = { post_type: 'notice', notice_type: 'friend_add', self_id: 10001, user_id: 33333 };
  await f.deliver(notice);
  f.config.autoListenNewFriends = true;
  await f.deliver({ ...notice, post_type: 'request', request_type: 'friend' });
  await f.deliver({ ...notice, self_id: 22222 });
  assert.equal(f.world.isListened('private', 33333), false);
  f.world.handleEvent(notice);
  assert.equal(f.world.isListened('private', 33333), true);
  await f.deliver(notice);
  assert.deepEqual(saved, [{ privates: '23456 33333' }]);
  assert.deepEqual(f.events.map(e => e.type), ['qq.friend-added']);
  assert.equal(f.events[0].opts.trigger, 'piggyback');
});

test('私聊戳 bot 全部直投，bot 回戳回显仍被丢弃', async t => {
  for (const mode of ['passive', 'hybrid', 'batch', 'active']) {
    const f = fixture(t, mode, { alwaysDirectPrivate: true });
    const notice = (sender: number, target: number) => ({ post_type: 'notice', notice_type: 'notify', sub_type: 'poke',
      self_id: 10001, user_id: 23456, sender_id: sender, target_id: target });
    const incoming = notice(23456, 10001);
    const echo = notice(10001, 23456);
    await f.deliver(incoming);
    await f.deliver(echo);
    await f.world.handleNotice(echo, true);
    await f.deliver(incoming);
    assert.equal(f.events.filter(e => e.type === 'qq.poke').length, 2, mode);
    assert.equal(f.world.inbox.summary().total, 0, mode);
  }
});
test('私聊自己戳自己直投，并显示戳了自己', async t => {
  for (const mode of ['passive', 'hybrid', 'batch', 'active']) {
    const f = fixture(t, mode, { alwaysDirectPrivate: true });
    await f.deliver({ post_type: 'notice', notice_type: 'notify', sub_type: 'poke',
      self_id: 10001, user_id: 23456, sender_id: 23456, target_id: 23456 });
    assert.equal(f.events.length, 1, mode);
    assert.equal(f.events[0].type, 'qq.poke', mode);
    assert.match(f.events[0].text, /23456 戳了自己一下（被戳者=发起者本人）/, mode);
    assert.equal(f.events[0].meta.pokeSelf, true, mode);
    assert.equal(f.world.inbox.summary().total, 0, mode);
  }
});
test('群聊自己戳自己显示戳了自己；戳 bot 开关默认关、开启后按唤醒投递', async t => {
  const passive = fixture(t, 'passive');
  await passive.deliver({ post_type: 'notice', notice_type: 'notify', sub_type: 'poke',
    self_id: 10001, group_id: 12345, user_id: 23456, sender_id: 23456, target_id: 23456 });
  assert.equal(passive.events[0].type, 'qq.poke');
  assert.match(passive.events[0].text, /23456 戳了自己一下（被戳者=发起者本人）/);

  const passiveNoSender = fixture(t, 'passive', { ambiguousGroupPokeIsSelf: true });
  await passiveNoSender.deliver({ post_type: 'notice', notice_type: 'notify', sub_type: 'poke',
    self_id: 10001, group_id: 12345, user_id: 23456, target_id: 23456 });
  assert.equal(passiveNoSender.events[0].type, 'qq.poke');
  assert.match(passiveNoSender.events[0].text, /23456 戳了自己一下（被戳者=发起者本人）/);
  assert.equal(passiveNoSender.events[0].meta.pokeSelf, true);

  const off = fixture(t, 'batch', { groupPokeWake: false });
  await off.deliver({ post_type: 'notice', notice_type: 'notify', sub_type: 'poke',
    self_id: 10001, group_id: 12345, user_id: 23456, sender_id: 23456, target_id: 10001 });
  assert.equal(off.events[0].type, 'qq.poke');
  assert.match(off.events[0].text, /戳了你一下/);

  const on = fixture(t, 'batch', { groupPokeWake: true });
  await on.deliver(message(1));
  await on.deliver({ post_type: 'notice', notice_type: 'notify', sub_type: 'poke',
    self_id: 10001, group_id: 12345, user_id: 23456, sender_id: 23456, target_id: 10001 });
  assert.equal(on.events.length, 1);
  assert.equal(on.events[0].type, 'qq.message');
  assert.equal(on.events[0].meta.wakeReason, 'poke');
  assert.match(on.events[0].text, /戳了你一下/);
  assert.match(on.events[0].text, /外部正文-1/);
  assert.equal(on.world.inbox.summary().total, 0);
});
test('批量模式按同一套目标识别规则分流群戳', async t => {
  for (const [target, sender, wakes, preferSelf] of [[23456, undefined, false, true], [23456, undefined, true], [undefined, undefined, true], [23456, 23456, false], [34567, 23456, false]] as const) {
    const f = fixture(t, 'batch', { groupPokeWake: true, ambiguousGroupPokeIsSelf: !!preferSelf });
    await f.deliver(message(1));
    await f.deliver({ post_type: 'notice', notice_type: 'notify', sub_type: 'poke',
      self_id: 10001, group_id: 12345, user_id: 23456, sender_id: sender, target_id: target });
    assert.equal(f.events.length, wakes ? 1 : 0);
    assert.equal(f.world.inbox.summary().total, wakes ? 0 : 2);
    if (wakes) {
      assert.equal(f.events[0].meta.wakeReason, 'poke');
      assert.match(f.events[0].text, /戳了你一下/);
    }
  }
});
test('主动查收私聊默认入箱，开启后实时消息和新近补收均直投，旧补收留在未读箱', async t => {
  const f = fixture(t, 'active', { privateAggregationWindow: 0 });
  const dm = (id: number) => message(id, { message_type: 'private', group_id: undefined });
  const notice = { post_type: 'notice', notice_type: 'notify', sub_type: 'poke', self_id: 10001, user_id: 23456, target_id: 10001 };
  await f.deliver(dm(1));
  await f.world.deliverRecovered('private:23456', dm(2), false);
  await f.deliver(notice);
  assert.equal(f.wakes().length, 0);
  assert.equal(f.world.inbox.summary().total, 3);
  f.config.alwaysDirectPrivate = true;
  await f.deliver(dm(3));
  await f.world.deliverRecovered('private:23456', dm(4), false);
  await f.deliver(notice);
  await f.world.deliverRecovered('private:23456', dm(5), true);
  assert.equal(f.wakes().length, 3);
  assert.equal(f.world.inbox.summary().total, 4);
});

test('群成员加入/退出直投开关', async t => {
  const on = fixture(t, 'batch', { directMemberEvents: true });
  await on.deliver({ post_type: 'notice', notice_type: 'group_increase', self_id: 10001,
    group_id: 12345, user_id: 34567, operator_id: 10001 });
  assert.equal(on.events[0].type, 'qq.member');
  assert.equal(on.world.inbox.summary().total, 0);

  const off = fixture(t, 'batch', { directMemberEvents: false });
  await off.deliver({ post_type: 'notice', notice_type: 'group_increase', self_id: 10001,
    group_id: 12345, user_id: 34567, operator_id: 10001 });
  assert.equal(off.events.length, 0);
  assert.equal(off.world.inbox.summary().total, 1);
});

function message(id = 1, patch = {}) {
  return { post_type: 'message', message_type: 'group', self_id: 10001, group_id: 12345, user_id: 23456,
    sender: { nickname: '用户昵称', role: 'member' }, time: 1730000000, message_id: id,
    message: [{ type: 'text', data: { text: `外部正文-${id}` } }], ...patch };
}
const textOf = (result: any) => typeof result === 'string' ? result : result.text;

test('批量接收逐条处理图片/文件/视频/转发，只投递一次且保留全部资料', async t => {
  const f=fixture(t,'batch',{batchMaxMessages:5,idleWakeMinutes:0});
  f.world.fetchBytes=async()=>await sharp({create:{width:2,height:2,channels:3,background:'red'}}).png().toBuffer();
  f.world.saveIncomingFile=async()=>({file:'hash.txt',size:12,label:'',tag:'',usage:''});
  f.config.vision.videoEnabled=true;
  f.world.videos={saveAndExtractTimeline:async()=>({file:'movie.mp4',segments:[{index:0,startSec:0,endSec:8,frameBytes:new Uint8Array([1]),audioBytes:null}]})};
  await f.deliver(message(1));
  await f.deliver(message(2,{message:[{type:'image',data:{url:'https://example.com/image.png'}}]}));
  await f.deliver(message(3,{message:[{type:'file',data:{file:'data'}}]}));
  await f.deliver(message(4,{message:[{type:'video',data:{url:'https://example.com/movie.mp4'}}]}));
  await f.deliver(message(5,{message:[{type:'forward',data:{id:'fwd'}}]}));
  t.mock.method(f.world.groupReceiver, 'now', () => Date.now() + 7 * 60000 + 1);
  await f.world.groupReceiver.flushReady();
  assert.equal(f.wakes().length,1);assert.equal(f.events[0].blobs.length,2);
  assert.deepEqual(f.events[0].meta.fileFiles,['hash.txt']);assert.deepEqual(f.events[0].meta.videoFiles,['movie.mp4']);
  assert.match(f.events[0].text,/转发正文/);assert.equal(f.world.inbox.summary().total,0);
});
test('默认间隔内超过批量上限时，投递最新消息并提示被挤掉的条数', async t => {
  const f = fixture(t, 'batch', { batchMaxMessages: 2 });
  let now = Date.now();
  f.world.groupReceiver.hooks.now = () => now;
  for (let id = 1; id <= 5; id++) await f.deliver(message(id));
  assert.equal(f.events.length, 1);
  now += 15000;
  await f.world.groupReceiver.flushReady();
  assert.equal(f.events.length, 2);
  assert.deepEqual(f.events[1].meta.messageIds, ['4', '5']);
  assert.equal(f.events[1].meta.dropped, 1);
  assert.match(f.events[1].text, /更早 1 条已因未读上限丢弃/);
});

test('同轮看到批量消息且成功回复原群才接管，其他群、失败、沉默和丢弃均不触发', async t => {
  const address = 'group:12345';
  const f = fixture(t, 'batch', { groups: [12345, 67890], batchMaxMessages: 2, followWindowMinutes: 1, inputMinIntervalSec: 0 });
  const send = f.world.tools().find((tool: any) => tool.name === 'qq_send');
  f.world.driver.connected = true;
  f.world.driver.callApi = async () => ({ message_id: 9001 });
  const reply = (to: string, text: string) => send.handler({ to, text }, { role: 'main' });
  await f.deliver(message(1));
  await f.deliver(message(2));
  assert.equal(f.events[0].meta.receiveKind, 'batch');
  f.world.onEventsSettled(f.events, 'discarded');
  await reply(address, '独立发送');
  await f.deliver(message(3));
  assert.equal(f.events.length, 1);
  await f.deliver(message(4));
  f.world.onEventsSettled([f.events[1]], 'delivered');
  f.world.onTurnEnded();
  await reply(address, '下一轮发送');
  await f.deliver(message(5));
  assert.equal(f.events.length, 2);
  await f.deliver(message(6));
  f.world.onEventsSettled([f.events[2]], 'delivered');
  await reply('group:67890', '发到其他群');
  assert.equal(f.world.groupReceiver.takeovers.size, 0);
  f.world.driver.callApi = async () => { throw new Error('send failed'); };
  const failed = await reply(address, '失败的消息');
  assert.equal(failed.failed, true);
  assert.equal(f.world.groupReceiver.takeovers.size, 0);
  f.world.driver.callApi = async () => ({ message_id: 9002 });
  await reply(address, '成功回复');
  f.world.onTurnEnded();
  await f.deliver(message(7, { user_id: 56789 }));
  assert.equal(f.events.at(-1).meta.receiveKind, 'follow');
});

test('批量接话开关和接管时长独立生效，原有显式唤醒仍可接管', async t => {
  for (const settings of [{ followAfterBatchReply: false, followWindowMinutes: 1 }, { followWindowMinutes: 0 }]) {
    const f = fixture(t, 'batch', { batchMaxMessages: 2, inputMinIntervalSec: 0, ...settings });
    f.world.driver.callApi = async () => ({ message_id: 8000 });
    await f.deliver(message(1));
    await f.deliver(message(2));
    f.world.onEventsSettled(f.events, 'delivered');
    await f.world.sendTo('group:12345', '接话');
    await f.deliver(message(3));
    assert.equal(f.events.length, 1);
    await f.deliver(message(4, {message:[{type:'at',data:{qq:'10001'}}]}));
    assert.equal(f.events.at(-1).meta.receiveKind, 'wake');
    await f.deliver(message(5));
    assert.equal(f.events.at(-1).meta.receiveKind, settings.followWindowMinutes ? 'follow' : 'wake');
  }
});

test('批量推送后同轮收到跟进再回原群，较长的回复窗口仍然生效', async t => {
  const f = fixture(t, 'batch', {batchMaxMessages: 2, batchFollowWindowMinutes: 1, followWindowMinutes: 3});
  let now = Date.now();
  f.world.groupReceiver.hooks.now = () => now;
  f.world.driver.callApi = async () => ({ message_id: 8000 });
  await f.deliver(message(1));
  await f.deliver(message(2));
  now += 15000;
  await f.deliver(message(3));
  assert.deepEqual(f.events.map(e => e.meta.receiveKind), ['batch', 'follow']);
  f.world.onEventsSettled(f.events, 'delivered');
  await f.world.sendTo('group:12345', '接话');
  f.world.onTurnEnded();
  now += 120000;
  await f.deliver(message(4));
  assert.equal(f.events[2].meta.receiveKind, 'follow');
});

test('batch 唤醒一次带上积压 notice，按时间顺序合并', async t => {
  const f=fixture(t,'batch',{batchMaxMessages:5});
  await f.deliver(message(1));
  await f.deliver({post_type:'notice',notice_type:'group_recall',group_id:12345,user_id:23456,self_id:10001,message_id:99});
  await f.deliver(message(2,{message:[{type:'at',data:{qq:'10001'}},{type:'text',data:{text:'看这个'}}]}));
  assert.equal(f.wakes().length,1);
  assert.equal(f.events[0].meta.noticeCount,1);
  assert.match(f.events[0].text,/撤回了一条消息/);
  assert.equal(f.world.inbox.summary().total,0);
});
test('防抖后续图片与文件不会丢失；合并投递失败时整批未读保留',async t=>{
  const f=fixture(t,'batch',{wakeDebounceSeconds:3,wakeDebounceMaxMessages:3,idleWakeMinutes:0});
  f.world.fetchBytes=async()=>await sharp({create:{width:2,height:2,channels:3,background:'red'}}).png().toBuffer();
  f.world.saveIncomingFile=async()=>({file:'saved.txt',size:1});
  await f.deliver(message(1,{message:[{type:'at',data:{qq:'10001'}},{type:'text',data:{text:'看这个'}}]}));
  await f.deliver(message(2,{message:[{type:'image',data:{url:'https://example.com/a.png'}}]}));
  f.fail(true);await f.deliver(message(3,{message:[{type:'file',data:{file:'x'}}]}));
  assert.equal(f.events.length,0);assert.equal(f.world.inbox.summary().total,3);
  f.fail(false);f.world.groupReceiver.retryAt.clear();await f.world.groupReceiver.flushReady();
  assert.equal(f.events.length,1);assert.equal(f.events[0].blobs.length,1);assert.deepEqual(f.events[0].meta.fileFiles,['saved.txt']);
  assert.equal(f.world.inbox.summary().total,0);
});
test('下载中取消监听、暂停、切换账号或接收模式都在实际投递前再次检查',async t=>{
  for (const change of ['unlisten','pause','account','active','stop']) {
    const f=fixture(t,'batch',{batchMaxMessages:1});
    f.world.fetchBytes=async()=>{
      if(change==='unlisten')f.config.groups=[];
      if(change==='pause')f.world.host.isPaused=()=>true;
      if(change==='account')f.world.identity.selfId=99999;
      if(change==='active')f.config.receiveMode='active';
      if(change==='stop')void f.world.stop();
      return await sharp({create:{width:1,height:1,channels:3,background:'red'}}).png().toBuffer();
    };
    await f.deliver(message(1,{message:[{type:'image',data:{url:'https://example.com/image.png'}}]}));
    assert.equal(f.events.length,0,change);
  }
});
test('正文 @ 昵称解析、同名降级和成员接口失败均不阻断正常发送',async t=>{
  const f=fixture(t,'hybrid',{sendIntervalMs:0});const sent:any[]=[];
  f.world.driver.getGroupMemberList=async()=>[{user_id:34567,nickname:'小明'},{user_id:45678,nickname:'重名'},{user_id:56789,nickname:'重名'}];
  f.world.driver.callApi=async(_api:string,p:any)=>{sent.push(p);return{message_id:sent.length};};
  await f.world.sendTo('group:12345','@小明，请看这里。');
  assert.equal(sent[0].message[0].data.qq,34567);
  await f.world.sendTo('group:12345','@重名 请看这里。');assert.ok(sent.at(-1).message.every((s:any)=>s.type!=='at'));
  f.world.memberIndex.clear();f.world.driver.getGroupMemberList=async()=>{throw new Error('offline');};
  const reply=await f.world.sendTo('group:12345','@未知用户 内容仍然发送。');assert.match(reply,/1\/1/);
});
test('表情池单发走远端 base64，零概率不影响单发；关闭单发/空池不假报成功',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'qq-pool-send-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));
  mkdirSync(join(dir,'happy'));writeFileSync(join(dir,'happy','a.png'),await sharp({create:{width:2,height:2,channels:3,background:'red'}}).png().toBuffer());
  const f=fixture(t,'hybrid',{stickerPoolDir:dir,stickerPoolChance:0,stickerPoolMaxSide:0,imageTransport:'base64',sendIntervalMs:0});
  const calls:any[]=[];f.world.driver.callApi=async(_api:string,p:any)=>{calls.push(p);return{message_id:calls.length};};
  await f.world.sendTo('group:12345','[表情:happy]');await f.world.sendTo('group:12345','[表情:happy]');
  assert.equal(calls.length,2);assert.equal(calls[0].message.length,1);assert.match(calls[0].message[0].data.file,/^base64:\/\//);
  f.config.stickerPoolSoloEnabled=false;assert.match(await f.world.sendTo('group:12345','[表情]'),/没有可发送|未发送|什么都没/);assert.equal(calls.length,2);
  f.config.stickerPoolDir='';f.config.stickerPoolSoloEnabled=true;assert.match(await f.world.sendTo('group:12345','[表情]'),/什么都没发/);
});
test('长文本合并转发保留引用和尾部 @，不支持时回退且正文不丢失',async t=>{
  const f=fixture(t,'hybrid',{splitForwardChars:1,atPosition:'tail',sendIntervalMs:0});const calls:any[]=[];
  f.world.driver.callApi=async(api:string,p:any)=>{calls.push({api,p});if(api==='send_forward_msg')throw new Error('unsupported');return{message_id:calls.length};};
  await f.world.sendTo('group:12345','第一句。第二句。',123,[34567]);
  assert.equal(calls[0].api,'send_forward_msg');assert.equal(calls[0].p.messages[0].data.content[0].type,'reply');
  const messages=calls.slice(1).flatMap(x=>x.p.message);assert.equal(messages[0].type,'reply');assert.equal(messages.at(-1).type,'at');
  assert.equal(messages.filter(x=>x.type==='text').map(x=>x.data.text).join(''),'第一句。第二句。');
});
test('新面板字段可编辑，唤醒提示与接收模式一致',async t=>{
  const f=fixture(t,'batch');const panel=await f.world.invoke('delivery','config',['world:qqbot','',false]);
  assert.ok(panel.properties.some((p:any)=>p.key==='worlds.qqbot.batchMaxMessages'));
  assert.equal(panel.properties.find((p:any)=>p.key==='worlds.qqbot.batchFullDelayMinutes').minimum, 0);
  assert.equal(panel.values['worlds.qqbot.followAfterBatchReply'], true);
  assert.equal(panel.values['worlds.qqbot.inputMinIntervalSec'], 15);
  assert.ok(panel.properties.some((p:any)=>p.key==='worlds.qqbot.batchSilenceMinutes'));
  assert.ok(panel.properties.some((p:any)=>p.key==='worlds.qqbot.triggerKeywords'));
  assert.ok(panel.properties.some((p:any)=>p.key==='worlds.qqbot.groupPokeWake'));
  assert.ok(panel.properties.some((p:any)=>p.key==='worlds.qqbot.directMemberEvents'));
  assert.deepEqual(f.world.webUi().panels.map((p:any) => p.id), ['listen', 'delivery', 'sense', 'records']);
  assert.match(f.world.envPromptVars()['qq.receiveMode'],/批量模式/);
});

test('新鲜群断档消息接入批量队列，陈旧补档仍只入普通未读箱',async t=>{
  const f=fixture(t,'batch',{batchMaxMessages:2,idleWakeMinutes:0});
  await f.deliver(message(1));await f.world.deliverRecovered('group:12345',message(2),false);
  t.mock.method(f.world.groupReceiver, 'now', () => Date.now() + 7 * 60000 + 1);
  await f.world.groupReceiver.flushReady();
  assert.equal(f.events.length,1);assert.equal(f.events[0].meta.batchCount,2);
  await f.world.deliverRecovered('group:12345',message(3),true);
  assert.equal(f.events.length,1);assert.equal(f.world.inbox.summary().total,1);
  assert.equal(f.world.inbox.pending('group:12345').length,0);
});

test('100 条群消息、@和通知均不唤醒；peek 不泄露正文；默认一次只读5条', async (t) => {
  const f = fixture(t);
  for (let id = 1; id <= 100; id++) await f.deliver(message(id));
  await f.deliver(message(102, { message: [{ type: 'at', data: { qq: '10001' } }, { type: 'text', data: { text: '请看我' } }] }));
  await f.deliver(message(103, { post_type: 'notice', notice_type: 'notify', sub_type: 'poke', target_id: 10001 }));
  await f.deliver(message(104, { group_id: 99999 }));
  await f.deliver(message(1)); // 重投去重
  assert.equal(f.events.length, 0);
  const peek = await f.call({ action: 'peek' });
  assert.equal(JSON.parse(peek).total, 102);
  assert.doesNotMatch(peek, /外部正文|用户昵称|请看我/);
  assert.doesNotMatch(f.world.envPromptVars()['qq.unread'], /外部正文|用户昵称/);
  const read = await f.call({ action: 'read', conversation: 'group:12345' });
  assert.match(read.text, /"read":5/);
  assert.match(read.text, /外部正文-5/);
  assert.doesNotMatch(read.text, /外部正文-6/);
  assert.match(read.text, /外部资料/);
  assert.equal(f.wakes().length, 0);
  assert.equal(f.events.length, 5);
  assert.ok(f.events.every((e) => e.origin === 'external' && e.opts.deliver === false));
  assert.equal(f.events[0].meta.conv, 'group:12345');
  assert.equal(f.events[0].meta.user, 23456);
  assert.equal(Date.parse(f.events[0].ts), 1730000000000);
  assert.equal(f.world._pendingReplyConvs.size, 0);
  assert.equal(JSON.parse(await f.call({ action: 'peek' })).total, 97);
});

test('active 开启私聊直投时不进未读箱', async (t) => {
  const f = fixture(t, 'active', { privateAggregationWindow: 0, alwaysDirectPrivate: true });
  for (let n = 1; n <= 4; n++) await f.deliver(message(n, { message_type: 'private', group_id: undefined }));
  assert.equal(f.events.length, 4);
  assert.ok(f.events.every(e => e.meta.conv === 'private:23456'));
  assert.equal(f.world.inbox.summary().total, 0);
  assert.equal(f.wakes().length, 4);
});

test('长消息不会被资料包装静默截断，超大批次提前分页且保留余下未读', async (t) => {
  const f = fixture(t);
  for (let n = 1; n <= 4; n++) await f.deliver(message(n, { message: 'x'.repeat(30000) + `END-${n}` }));
  const read = await f.call({ action: 'read', conversation: 'group:12345', limit: 20 });
  assert.match(read.text, /"read":2,"remaining":2/);
  assert.match(read.text, /END-1/);
  assert.match(read.text, /END-2/);
  assert.doesNotMatch(read.text, /END-3/);
  assert.equal(f.wakes().length, 0);
});

test('延迟处理图片和转发，读取时返回附件和原文，无后续唤醒', async (t) => {
  const f = fixture(t);
  let downloads = 0;
  const picture = await sharp({ create: { width: 8, height: 8, channels: 3, background: 'red' } }).png().toBuffer();
  f.world.fetchBytes = async () => { downloads++; return picture; };
  await f.deliver(message(1, { message: [{ type: 'image', data: { file: 'image.jpg', url: 'https://example.com/image.jpg' } }] }));
  await f.deliver(message(2, { message: [{ type: 'forward', data: { id: 'forward1' } }] }));
  assert.equal(downloads, 0);
  const result = await f.call({ action: 'read', conversation: 'group:12345' });
  assert.equal(downloads, 1);
  assert.equal(result.blobs.length, 1);
  assert.match(result.text, /转发正文/);
  assert.equal(f.wakes().length, 0);
});

function readRows(text: string) {
  return text.split('\n').filter(line => line.startsWith('{"type":"qq.')).map(line => JSON.parse(line));
}

test('主动查收 6 条图片消息仅 1 张下载成功，句柄、序号和失败原因逐条对应', async t => {
  const f = fixture(t);
  const picture = await sharp({ create: { width: 8, height: 8, channels: 3, background: 'red' } }).png().toBuffer();
  const push = f.world.host.pushEvent;
  f.world.host.pushEvent = async (event: any, opts: any) => {
    const saved = await push(event, opts);
    return { ...saved, blobs: event.blobs?.map(({ name, mime, fallbackText }: any) =>
      ({ name, mime, fallbackText, handle: 'log:11223344556677889900.jpg' })) };
  };
  f.world.fetchBytes = async (url: string) => url.endsWith('/102') ? picture
    : url.endsWith('/103') ? Buffer.from('invalid') : null;
  for (let id = 101; id <= 106; id++) {
    await f.deliver(message(id, { message: [{ type: 'image', data: {
      file: 'id.jpg', url: id === 104 ? undefined : 'https://example.com/' + id,
    } }] }));
  }
  const result = await f.call({ action: 'read', conversation: 'group:12345', limit: 10 });
  const rows = readRows(result.text);
  assert.equal(rows.length, 6);
  assert.equal(result.blobs.length, 1);
  assert.deepEqual(rows.filter(r => r.attachments?.length).map(r => r.meta.platformMessageId), ['102']);
  assert.deepEqual(rows[1].attachments, [{ index: 1, name: result.blobs[0].name, handle: 'log:11223344556677889900.jpg' }]);
  assert.match(result.blobs[0].fallbackText, /附件 1.*消息 #102.*图片 1/);
  assert.match(rows[0].text, /#101.*未附.*下载失败/s);
  assert.match(rows[2].text, /#103.*未附.*解码失败/s);
  assert.match(rows[3].text, /#104.*未附.*地址/s);
  assert.match(rows[5].text, /#106.*未附.*下载失败/s);
  assert.doesNotMatch(result.text, /example\.com|invalid|"bytes":/);
  assert.equal(f.wakes().length, 0);
});

test('查收多图和引用时只按实际附件编号，缺少归档句柄时也能逐一核对', async t => {
  const f = fixture(t);
  const png = await sharp({ create: { width: 4, height: 4, channels: 3, background: 'blue' } }).png().toBuffer();
  const image = { type: 'image', data: { url: 'https://example.com/p' } };
  f.world.fetchBytes = async (url: string) => url.endsWith('/p') ? png : null;
  await f.deliver(message(-12, { message: [image] }));
  await f.deliver(message(13, { message: [{ type: 'reply', data: { id: '-12' } },
    image, { type: 'image', data: { url: 'https://example.com/missing' } }, image] }));
  const result = await f.call({ action: 'read', conversation: 'group:12345' });
  const rows = readRows(result.text);
  assert.deepEqual(rows.map(row => row.attachments.map((a: any) => a.index)), [[1], [2, 3, 4]]);
  assert.match(rows[1].text, /图片 2 未附/);
  assert.equal(new Set(result.blobs.map((b: any) => b.name)).size, 4);
  assert.match(result.blobs[1].fallbackText, /消息 #13.*引用 #-12 图片 1/);
  assert.match(result.blobs[3].fallbackText, /消息 #13.*图片 3/);
  for (const row of rows) for (const ref of row.attachments) {
    assert.equal(ref.name, result.blobs[ref.index - 1].name);
    assert.equal(ref.handle, undefined);
  }
});

test('批量自动投递保留各条消息的附件区间，中间失败不会挪用后面的图', async t => {
  const f = fixture(t, 'batch', { batchMaxMessages: 3, idleWakeMinutes: 0 });
  const png = await sharp({ create: { width: 8, height: 8, channels: 3, background: 'red' } }).png().toBuffer();
  f.world.fetchBytes = async (url: string) => url.endsWith('/202') ? null : png;
  for (const id of [201, 202, 203]) {
    const item = { type: 'image', data: { url: 'https://example.com/' + id } };
    await f.deliver(message(id, { message: id === 201 ? [item, item] : [item] }));
  }
  t.mock.method(f.world.groupReceiver, 'now', () => Date.now() + 7 * 60000 + 1);
  await f.world.groupReceiver.flushReady();
  assert.equal(f.wakes().length, 1);
  const { text, blobs, meta } = f.wakes()[0];
  assert.match(text, /#201.*本条附件 1～2.*#202.*图片 1 未附.*#203.*本条附件 3/s);
  assert.equal(blobs.length, 3);
  assert.deepEqual(meta.messages.map((m: any) => m.attachments?.map((a: any) => a.index)), [[1, 2], undefined, [3]]);
  assert.match(blobs[2].fallbackText, /附件 3.*消息 #203/);
  assert.equal(new Set(blobs.map((b: any) => b.name)).size, 3);
});

test('读取落库失败保留未读，恢复后可以重试；非法数量或会话被拒绝', async (t) => {
  const f = fixture(t);
  await f.deliver(message());
  f.fail(true);
  const failed = await f.call({ action: 'read', conversation: 'group:12345' });
  assert.equal(failed.failed, true);
  assert.equal(JSON.parse(await f.call({ action: 'peek' })).total, 1);
  f.fail(false);
  assert.match(textOf(await f.call({ action: 'read', conversation: 'group:12345' })), /"read":1/);
  for (const limit of [0, 21, NaN, 1.5, '5']) assert.equal((await f.call({ action: 'read', conversation: 'group:12345', limit })).failed, true);
  assert.equal((await f.call({ action: 'read', conversation: 'group:99999' })).failed, true);
});

test('单次查收提醒只含数量，无默认计时、无空箱唤醒、不重复提醒', async (t) => {
  const f = fixture(t);
  await f.deliver(message());
  await f.world.checkInboxReminder();
  assert.equal(f.events.length, 0);
  assert.equal((await f.call({ action: 'plan_check', minutes: 1 })).failed, true);
  await f.call({ action: 'plan_check', minutes: 5 });
  f.world.inbox.plan(Date.now() - 1);
  await f.world.checkInboxReminder();
  await f.world.checkInboxReminder();
  assert.equal(f.events.length, 1);
  assert.equal(f.events[0].type, 'qq.inbox-check');
  assert.equal(f.events[0].origin, 'internal');
  assert.doesNotMatch(JSON.stringify(f.events), /外部正文|用户昵称/);
  await f.call({ action: 'read', conversation: 'group:12345' });
  f.world.inbox.plan(Date.now() - 1);
  await f.world.checkInboxReminder();
  assert.equal(f.wakes().length, 1);
  assert.equal(f.world.inbox.checkAt, null);
  await f.call({ action: 'plan_check', minutes: 5 });
  await f.call({ action: 'cancel_check' });
  assert.equal(f.world.inbox.checkAt, null);
});

test('默认混合模式仅私聊/@自己/戳自己唤醒，显式被动模式维持原消息投递', async (t) => {
  const hybrid = fixture(t, undefined, { receiveMode: undefined });
  assert.equal(hybrid.config.receiveMode, 'hybrid');
  await hybrid.deliver(message(1));
  assert.equal(hybrid.wakes().length, 0);
  await hybrid.deliver(message(2, { message_type: 'private' }));
  await hybrid.deliver(message(3, { message: [{ type: 'at', data: { qq: 10001 } }] }));
  await hybrid.deliver(message(4, { post_type: 'notice', notice_type: 'notify', sub_type: 'poke', target_id: 10001 }));
  assert.equal(hybrid.wakes().length, 3);
  assert.equal(JSON.parse(await hybrid.call({ action: 'peek' })).total, 1);
  const passive = fixture(t, 'passive');
  await passive.deliver(message(1));
  assert.equal(passive.wakes().length, 1);
  assert.equal(JSON.parse(await passive.call({ action: 'peek' })).total, 0);
});

test('空间发帖提醒可在运行时开关；关闭后仍可手动发帖，评论按接收模式处理', async (t) => {
  for (const mode of ['passive', 'hybrid', 'batch', 'active']) {
    const f = fixture(t, mode, { qzone: {
      enabled: true, chancePerTick: 1, autoReplyComments: { enabled: true },
    } });
    f.world.initQzone();
    const key = 'worlds.qqbot.qzone.postReminderEnabled';
    const panel = await f.world.invoke('qzone', 'config', ['world:qqbot', 'worlds.qqbot.qzone.', false]);
    assert.equal(panel.values[key], true, '升级旧配置时沿用原提醒行为');
    assert.ok(panel.properties.some((p: any) => p.key === key && p.type === 'boolean' && p.xHot));

    const postReminders = () => f.events.filter(e => e.type === 'qq.qzone.post').length;
    const expected = mode === 'active' ? 0 : 1;
    await f.world.qzone.tick();
    assert.equal(postReminders(), expected, mode);
    f.config.qzone.postReminderEnabled = false;
    await f.world.qzone.tick();
    assert.equal(postReminders(), expected, mode);

    const tool = f.world.tools().find((v: any) => v.name === 'qq_qzone');
    const status = await tool.handler({ action: 'status' }, {});
    assert.match(textOf(status), /提醒 bot 发说说=关/);
    let posted = '';
    f.world.driver.callApi = async (action: string, params: any) => {
      assert.equal(action, 'send_qzone_msg');
      posted = params.content;
      return null;
    };
    await tool.handler({ action: 'post', content: '手动发一条' }, {});
    assert.equal(posted, '手动发一条', mode);

    f.world.qzone.onEvent({ type: 'qq.message.comment.new', data: { tid: 'p1', commentId: 'c1', text: '评论' } });
    assert.equal(f.events.some(e => e.type === 'qq.qzone.reply'), mode === 'passive', mode);
    f.config.qzone.postReminderEnabled = true;
    await f.world.qzone.tick();
    assert.equal(postReminders(), expected * 2, mode);
  }
});

test('群内成功发送后，冒泡按群跳过且不扣配额，冷却跨重启并可热关闭', async t => {
  const f = fixture(t, 'passive', { groups: [12345, 34567], proactive: { enabled: true, mode: 'group', warmupChance: 1, stableChancePerTick: 1 },
    groupSpeak: { enabled: false }, routine: { enabled: false } });
  const a = 'group:12345', b = 'group:34567';
  const addGroup = (id: number) => { f.world.ensureConv('group', id).active = true; };
  addGroup(12345);
  f.world.initProactive();
  f.world.proactive.stop();
  assert.equal(f.config.proactive.minGapMin, 30);
  f.world.driver.callApi = async () => ({ message_id: 901 });
  await f.world.sendTo(a, '已收到');
  const stamp = f.world.proactive.states.get(a).lastGroupSpeechAt;
  assert.ok(Number.isFinite(stamp));
  f.world.initProactive();
  f.world.proactive.stop();
  const speaker = f.world.proactive;
  speaker.now = () => stamp + 30 * 60_000 - 1;
  await speaker.tick();
  assert.equal(f.events.filter(e => e.type === 'qq.proactive').length, 0);
  assert.equal(speaker.status().dailyCount, 0);
  addGroup(34567);
  f.world.driver.callApi = async () => { throw new Error('发送失败'); };
  await f.world.sendTo(b, '发送失败测试');
  await speaker.tick();
  assert.deepEqual(f.events.filter(e => e.type === 'qq.proactive').map(e => e.senderKey), [b]);
  assert.equal(speaker.status().dailyCount, 0);
  assert.equal(speaker.hasPrompted(), true, '发出首次提醒后退出预热概率');
  assert.equal(speaker.states.get(b).firstMessageSent, false);
  const reminder = f.events.find(e => e.type === 'qq.proactive');
  f.world.onEventsSettled([reminder], 'delivered');
  f.world.driver.callApi = async () => ({ message_id: 901 });
  await f.world.sendTo(b, '已发送的主动话题');
  assert.equal(speaker.status().dailyCount, 1);
  assert.equal(speaker.states.get(b).firstMessageSent, true);
  f.config.proactive.minGapMin = 0;
  assert.ok(speaker.canSpeak({ address: a, kind: 'group' }));
  f.config.proactive.minGapMin = 30;
  assert.ok(!speaker.canSpeak({ address: a, kind: 'group' }));
  speaker.now = () => stamp + 30 * 60_000;
  await speaker.tick();
  assert.equal(f.events.filter(e => e.type === 'qq.proactive').at(-1)?.senderKey, a);
});

test('私聊自动提醒按互动冷却，连续跳过逐次加倍，重启保留，收到新消息后重置', async t => {
  const f = fixture(t, 'passive', { proactive: { enabled: true, mode: 'private', warmupChance: 1, stableChancePerTick: 1 },
    routine: { enabled: false } });
  const address = 'private:23456';
  f.world.ensureConv('private', 23456);
  let now = Date.now();
  const init = () => {
    f.world.initProactive();
    const p = f.world.proactive;
    p.stop();
    p.now = () => now;
    return p;
  };
  let speaker = init();
  const target = { kind: 'private', address };
  const skip = async () => {
    const n = f.events.length;
    await speaker.tick();
    assert.equal(f.events.length, n + 1);
    f.world.onEventsSettled([f.events.at(-1)], 'delivered');
    f.world.onTurnEnded();
    assert.equal(speaker.status().dailyCount, 0);
    assert.equal(speaker.states.get(address).unreplied, 0);
  };
  const wait = (min: number) => {
    now += min * 60_000 - 1;
    assert.equal(speaker.canSpeak(target), false);
    now++;
    assert.equal(speaker.canSpeak(target), true);
  };
  speaker.notifyReply(address);
  wait(30);
  f.world.driver.callApi = async () => ({ message_id: 7 });
  await f.world.sendTo(address, '刚才的日常聊天');
  wait(30);
  f.config.proactive.privateCooldownSec = 120; // 升级前明确配置的短间隔
  for (const minutes of [30, 60, 120, 240, 240]) {
    await skip();
    if (minutes === 60) speaker = init();
    wait(minutes);
  }
  await skip();
  speaker.notifyReply(address);
  wait(2);
  await skip();
  wait(30);
  f.config.proactive.stableChancePerTick = 0;
  const n = f.events.length;
  await speaker.tick();
  assert.equal(f.events.length, n, '首次跳过后应使用常规概率');
  assert.equal(speaker.canSpeak({ kind: 'private', address: 'private:34567' }), true);
});

test('主动提醒可跳过或丢弃，失败不扣配额，同会话实际发送多段只扣一次', async t => {
  const f = fixture(t, 'passive', { proactive: { enabled: true, mode: 'group', warmupChance: 1, stableChancePerTick: 1, dailyQuota: 1,
    prompt: '仅在有新话题时聊音乐', minGapMin: 0 }, groupSpeak: { enabled: false }, routine: { enabled: false }, sendIntervalMs: 0 });
  const address = 'group:12345';
  f.world.ensureConv('group', 12345);
  f.world.initProactive();
  const speaker = f.world.proactive;
  speaker.stop();
  let now = Date.now();
  speaker.now = () => now;
  const next = async () => {
    now += 86400000;
    const n = f.events.length;
    await speaker.tick();
    assert.equal(f.events.length, n + 1);
    return f.events.at(-1);
  };
  const first = await next();
  assert.match(first.text, /可以跳过/);
  assert.match(first.text, /聊音乐/);
  assert.match(first.text, /group:12345/);
  f.world.onEventsSettled([first], 'discarded');
  assert.equal(speaker.pending.size, 0);
  const skip = await next();
  f.world.onEventsSettled([skip], 'delivered');
  f.world.onTurnEnded();
  assert.equal(speaker.pending.size, 0);
  assert.equal(speaker.states.get(address).unreplied, 0);
  f.world.driver.callApi = async () => ({ message_id: 901 });
  await f.world.sendTo(address, '普通消息');
  assert.equal(speaker.status().dailyCount, 0);
  f.config.proactive.allowSkip = false;
  const event = await next();
  assert.doesNotMatch(event.text, /可以跳过/);
  f.world.onEventsSettled([event], 'delivered');
  f.world.driver.callApi = async () => { throw new Error('fake failure'); };
  await f.world.sendTo(address, '失败的发言');
  assert.equal(speaker.status().dailyCount, 0);
  f.world.driver.callApi = async () => ({ message_id: 902 });
  await f.world.sendTo(address, '第一段。第二段。');
  assert.equal(speaker.status().dailyCount, 1);
  assert.equal(speaker.states.get(address).unreplied, 1);
  assert.equal(speaker.pending.size, 0);
});

test('空间定时发帖可独立设置提示词和跳过，提醒本身不消耗发帖配额', async t => {
  const f = fixture(t, 'passive', { qzone: { enabled: true, chancePerTick: 1, postPrompt: '挑一首最近听的歌' } });
  f.world.initQzone();
  await f.world.qzone.tick();
  assert.match(f.events.at(-1).text, /挑一首最近听的歌/);
  assert.match(f.events.at(-1).text, /可以跳过/);
  f.config.qzone.allowSkip = false;
  await f.world.qzone.tick();
  assert.doesNotMatch(f.events.at(-1).text, /跳过/);
  assert.equal(f.world.qzone.status().dailyCount, 0);
});

test('空间评论和自动回复保持安静；随机主动聊天定时器在主动模式下不启动', async (t) => {
  const f = fixture(t, 'active', { qzone: { ...structuredClone(QQ_DEFAULTS.qzone), enabled: true,
    commentAction: 'auto', autoReplyComments: { enabled: true, cooldownSec: 0, dailyQuota: 10 } } });
  f.world.initQzone();
  f.world.initProactive();
  assert.equal(f.world.proactive.timer, undefined);
  f.world.qzone.onEvent({ type: 'qq.message.comment.new', data: { tid: 'p1', commentId: 'c1', operatorNick: '外部昵称', text: '外部评论' } });
  await f.world.qzone.tick();
  assert.equal(f.events.length, 0);
  assert.equal(JSON.parse(await f.call({ action: 'peek' })).total, 1);
  const read = await f.call({ action: 'read', conversation: 'qzone' });
  assert.match(read.text, /外部评论/);
  assert.equal(f.wakes().length, 0);
});

test('撤销监听后不可读取，切换账号后不串号，切换被动模式不会自动倒出积压', async (t) => {
  const f = fixture(t);
  await f.deliver(message(1));
  f.config.receiveMode = 'passive';
  assert.equal(JSON.parse(await f.call({ action: 'peek' })).total, 1);
  assert.equal(f.events.length, 0);
  f.config.groups = [];
  assert.equal(JSON.parse(await f.call({ action: 'peek' })).total, 0);
  f.config.groups = [12345]; f.config.receiveMode = 'active';
  await f.deliver(message(2));
  f.world.identity.selfId = 10002;
  assert.equal(JSON.parse(await f.call({ action: 'peek' })).total, 0);
});

test('视频 file URL 进入时间轴处理，附件随主动查收返回；失败明确可见', async (t) => {
  const f = fixture(t);
  f.config.vision.videoEnabled = true;
  const urls: string[] = [];
  f.world.videos = { saveAndExtractTimeline: async (url: string) => {
    urls.push(url);
    return { file: 'video-123.mp4', segments: [{ index: 0, startSec: 0, endSec: 8, frameBytes: new Uint8Array([1]), audioBytes: null }] };
  } };
  await f.deliver(message(1, { message: [{ type: 'video', data: { file: 'https://example.com/v.mp4' } }] }));
  const result = await f.call({ action: 'read', conversation: 'group:12345' });
  assert.deepEqual(urls, ['https://example.com/v.mp4']);
  assert.equal(result.blobs.length, 1);
  assert.match(result.text, /视频片段.*0:00-0:08/);
  f.world.videos.saveAndExtractTimeline = async () => null;
  await f.deliver(message(2, { message: [{ type: 'video', data: { url: 'https://example.com/v.mp4' } }] }));
  assert.match((await f.call({ action: 'read', conversation: 'group:12345' })).text, /视频下载失败/);
  await f.deliver(message(3, { message: [{ type: 'video', data: { file: 'C:\\secret.mp4' } }] }));
  assert.match((await f.call({ action: 'read', conversation: 'group:12345' })).text, /未提供可用的公开下载地址/);
});

test('多个文件部分失败不串位，正文中的文件占位文本保持原样', async (t) => {
  const f = fixture(t);
  f.world.saveIncomingFile = async (_ev: any, data: any) => data.file === 'good'
    ? { file: 'file-0123456789abcdef.pdf', size: 1 } : null;
  await f.deliver(message(1, { message: [
    { type: 'text', data: { text: '原文[文件] A:' } },
    { type: 'file', data: { file: 'bad' } },
    { type: 'text', data: { text: ' B:' } },
    { type: 'file', data: { file: 'good' } },
  ] }));
  const result = await f.call({ action: 'read', conversation: 'group:12345' });
  assert.match(result.text, /原文\[文件\] A:\[文件未保存/);
  assert.match(result.text, /B:\[文件:file-0123456789abcdef.pdf\]/);
  assert.deepEqual(f.events[0].meta.fileFiles, ['file-0123456789abcdef.pdf']);
});

test('群和私聊文件直链失效后通过文件 ID 刷新，群 busid 保留', async (t) => {
  const f = fixture(t);
  const calls: any[] = [];
  const downloads: string[] = [];
  f.world.driver.callApi = async (action: string, params: any) => {
    calls.push({ action, params }); return { url: 'https://example.com/fresh' };
  };
  f.world.files = { flush() {}, saveUrl: async (url: string) => {
    downloads.push(url);
    return url.endsWith('/old') ? { ok: false } : { ok: true, meta: { file: 'file-0123456789abcdef.pdf' } };
  } };
  for (const group of [true, false]) {
    const ev = message(1, { group_id: group ? 12345 : undefined, message_type: group ? 'group' : 'private' });
    assert.ok(await f.world.saveIncomingFile(ev, { file_id: 'id1', busid: 0, url: 'https://example.com/old', name: 'a.pdf' }));
  }
  assert.deepEqual(downloads, ['https://example.com/old', 'https://example.com/fresh', 'https://example.com/old', 'https://example.com/fresh']);
  assert.equal(calls[0].action, 'get_group_file_url');
  assert.deepEqual(calls[0].params, { group_id: 12345, file_id: 'id1', busid: 0 });
  assert.equal(calls[1].action, 'get_private_file_url');
  assert.equal(calls[1].params.user_id, 23456);
});

test('文件上传通知下载失败不再误报为协议未提供地址', async (t) => {
  const f = fixture(t);
  f.world.saveIncomingFile = async () => null;
  await f.deliver(message(1, { post_type: 'notice', notice_type: 'group_upload', file: { id: 'id1', url: 'https://example.com/file' } }));
  const result = await f.call({ action: 'read', conversation: 'group:12345' });
  assert.match(result.text, /下载\/保存失败/);
});

test('手动收藏指定消息的第 N 张图片，与自动收藏去重、标注和发送共用同一库', async (t) => {
  const { StickerStore } = await import('../src/sticker.ts');
  const { existsSync, mkdirSync, writeFileSync } = await import('node:fs');
  const f = fixture(t, 'active', { imageTransport: 'base64', sendIntervalMs: 0, deliverImageAttachments: false });
  const dir = f.world.dataDir;
  const storeDir = join(dir, '收藏夹');
  const store = new StickerStore(storeDir, { ...f.config.vision, enabled: false }, f.world.log, dir);
  f.world.stickers = store;
  f.world.stickerDirAbs = storeDir;
  f.world.emojiDirAbs = join(dir, 'legacy');
  mkdirSync(f.world.emojiDirAbs);
  const gif = await sharp({ create: { width: 2, height: 2, channels: 3, background: 'red' } }).gif().toBuffer();
  mkdirSync(join(f.world.emojiDirAbs, '旧'));
  writeFileSync(join(f.world.emojiDirAbs, '旧', 'legacy.gif'), gif);
  f.config.sticker.enabled = false;
  const downloads: string[] = [];
  t.mock.method(globalThis, 'fetch', async (input: string) => {
    downloads.push(String(input));
    return new Response(gif);
  });
  const media = [{ type: 'sticker', data: { url: 'https://cdn.example/a.gif' } }, { type: 'sticker', data: { url: 'https://cdn.example/b.gif' } }];
  await f.deliver(message(77, { message: media }));
  await f.call({ action: 'read', conversation: 'group:12345' });
  const invoke = (args: any) => f.world.tools().find((t: any) => t.name === 'qq_sticker').handler(args, {});
  const save = { action: 'save', message_id: 77, index: 2, conv: 'group:12345', label: '微笑' };
  await invoke({ ...save, conv: 'private:23456' });
  await invoke({ ...save, index: 3 });
  assert.equal(downloads.length, 0);
  assert.match(await invoke(save), /已收藏/);
  assert.deepEqual(downloads, ['https://cdn.example/b.gif']);
  const m = store.stats().recent[0];
  assert.equal(m.label, '微笑');
  const persisted = () => JSON.parse(readFileSync(join(dir, 'sticker-index.json'), 'utf8'));
  assert.equal(persisted()[m.hash].file, m.file);
  store.ingest('https://cdn.example/b.gif', 'group:12345', '');
  for (let n=0; n<50 && m.count < 2; n++) await new Promise(r => setTimeout(r, 5));
  assert.equal(m.count, 2);
  assert.equal(store.size, 1);
  const sent: any[] = [];
  f.world.driver.callApi = async (_: string, args: any) => { sent.push(...args.message); return {message_id: 456}; };
  await f.world.sendTo('private:23456', `[表情包:${m.file}]`);
  await f.world.sendTo('private:23456', '[表情包:旧/legacy.gif]');
  assert.equal(sent.length, 2);
  for (const seg of sent) {
    assert.equal(seg.data.file, 'base64://' + gif.toString('base64'));
    assert.equal(seg.data.sub_type, 1);
  }
  const failure = await f.world.sendTo('private:23456', '看看[表情包:missing.gif]');
  assert.match(failure, /未发送/);
  assert.equal(sent.length, 2);
  f.world.imageDirAbs = f.world.emojiDirAbs;
  writeFileSync(join(f.world.imageDirAbs, 'bad.gif'), 'GIF89a');
  for (const marker of ['[表情包:bad.gif]', '[图片:bad.gif]']) {
    assert.match(await f.world.sendTo('private:23456', '前文。' + marker), /未发送.*损坏/);
  }
  assert.equal(sent.length, 2);
  await f.world.sendTo('private:23456', '[图片:旧/legacy.gif]');
  assert.equal(sent[2].type, 'image');
  assert.equal(sent[2].data.sub_type, undefined);
  await invoke({action:'delete',file:'../'+m.file});
  assert.equal(store.size, 1);
  assert.match(await invoke({action:'delete',file:m.file}), /已删除/);
  assert.equal(existsSync(join(storeDir, m.file)), false);
  assert.equal(store.size, 0);
  assert.deepEqual(persisted(), {});
});

test('跨天查收与聚合私聊：正文显示每条原消息的 ISO 时间及配置时区', async (t) => {
  const f = fixture(t, 'active', {timezone:'Asia/Shanghai'});
  const time = Date.parse('2026-11-06T23:59:59+08:00')/1000;
  await f.deliver(message(1, {time}));
  const read = await f.call({action:'read', conversation:'group:12345'});
  assert.match(read.text, /2026-11-06T23:59:59\.000\+08:00/);
  const p = fixture(t, 'passive', {timezone:'Asia/Shanghai', privateAggregationWindow: 100});
  for (let i=0;i<2;i++) await p.deliver(message(i+1,{time:time+i,message_type:'private',group_id:undefined}));
  await new Promise(r=>setTimeout(r,150));
  assert.equal(p.events.length, 1);
  assert.match(p.events[0].text,/2026-11-06T23:59:59\.000\+08:00[\s\S]+2026-11-07T00:00:00\.000\+08:00/);
});

test('空间评论区分贴主与父评论作者，参数缺失、协议失败或未确认时不重发', async t => {
  const f = fixture(t, 'active', { qzone: { enabled: true } });
  f.world.initQzone();
  const tool = f.world.tools().find((v: any) => v.name === 'qq_qzone');
  const calls: any[] = [];
  let result: any = { comment_id: '' };
  f.world.driver.callApi = async (name: string, params: unknown) => {
    calls.push([name, params]);
    if (result instanceof Error) throw result;
    return result;
  };
  const reply = (args = {}) => tool.handler({ action: 'reply', tid: 'abc', content: '你好', ...args }, {});
  const body = { tid: 'abc', content: '你好' };
  assert.match(await reply({ uin: 23456 }), /已对动态/);
  assert.deepEqual(calls.pop(), ['comment_qzone', { ...body, target_uin: 23456 }]);
  assert.match(await reply(), /已对动态/);
  assert.deepEqual(calls.pop(), ['comment_qzone', body]);
  for (const args of [{ uin: 0 }, { uin: 'abc' }, { comment_id: '0' }, { comment_uin: 34567 }]) {
    assert.match(await reply(args), /失败/);
  }
  assert.equal(calls.length, 0);
  const thread = { uin: '23456', comment_id: '0', comment_uin: 34567 };
  assert.match(await reply(thread), /未确认.*勿自动重试/);
  result = { comment_id: '1', parent_comment_id: '0', parent_comment_uin: 34567 };
  assert.match(await reply(thread), /已回复/);
  assert.deepEqual(calls[1], ['comment_qzone', { ...body, target_uin: 23456, comment_id: '0', comment_uin: 34567 }]);
  result = new Error('retcode=100');
  assert.match(await reply({ uin: 23456 }), /retcode=100.*勿自动重试.*贴主 uin.*权限/);
  assert.equal(calls.length, 3);
  result = { comments: [{ comment_id: '0', uin: 34567, name: '好友', content: '正文' }] };
  const detail = await tool.handler({ action: 'detail', tid: 'abc', uin: 23456 }, {});
  assert.match(detail, /comment_uin:34567, comment_id:0/);
  assert.deepEqual(calls.pop(), ['get_qzone_msg_detail', { tid: 'abc', target_uin: 23456 }]);
  f.world.config.qzone.commentAction = 'custom_comment';
  result = { comment_id: '2' };
  await reply({ uin: 23456 });
  assert.deepEqual(calls.pop(), ['custom_comment', { ...body, target_uin: 23456 }]);
});

test('空间评论使用说说 tid 和最近列表的贴主，重复编号与跨账号列表不会错投', async t => {
  const f = fixture(t, 'active', { qzone: { enabled: true } });
  f.world.initQzone();
  const tool = f.world.tools().find((v: any) => v.name === 'qq_qzone');
  const calls: any[] = [];
  f.world.driver.callApi = async (action: string, params: any) => {
    calls.push([action, params]);
    if (action === 'get_qzone_feeds') return { feeds: [
      { key: 'feed-key', tid: 'real-post', uin: '23456' },
      { key: 'legacy-post', uin: 34567 },
      { key: 'duplicate', uin: 23456 }, { key: 'duplicate', uin: 34567 },
    ] };
    if (action === 'comment_qzone' && params.tid === 'real-post' && params.target_uin !== 23456) {
      throw new Error('retcode=100');
    }
    return {};
  };
  const invoke = (args: any) => tool.handler(args, {});
  const reply = (tid: string, extra = {}) => invoke({ action: 'reply', tid, content: '你好', ...extra });
  const list = await invoke({ action: 'feeds' });
  assert.match(list, /real-post/);
  assert.doesNotMatch(list, /feed-key/);
  assert.match(await reply('real-post'), /已对动态/);
  assert.deepEqual(calls.at(-1), ['comment_qzone', { tid: 'real-post', content: '你好', target_uin: 23456 }]);
  await invoke({ action: 'detail', tid: 'legacy-post' });
  assert.deepEqual(calls.at(-1), ['get_qzone_msg_detail', { tid: 'legacy-post', target_uin: 34567 }]);
  const count = calls.length;
  assert.match(await reply('duplicate'), /贴主不明确/);
  assert.equal(calls.length, count);
  await reply('duplicate', { uin: 34567 });
  assert.equal(calls.at(-1)[1].target_uin, 34567);
  f.world.identity.selfId++;
  await invoke({ action: 'detail', tid: 'legacy-post' });
  assert.deepEqual(calls.at(-1), ['get_qzone_msg_detail', { tid: 'legacy-post' }]);
});

test('空友爱看开关热生效，已注册工具与在途读取遵守当前设置', async t => {
  const f = fixture(t, 'active', { qzone: { enabled: true } });
  f.world.initQzone();
  const key = 'worlds.qqbot.qzone.publicFeedEnabled';
  const panel = await f.world.invoke('qzone', 'config', ['world:qqbot', 'worlds.qqbot.qzone.', false]);
  assert.equal(panel.values[key], true, '旧配置升级后沿用已有浏览行为');
  assert.ok(panel.properties.some((p: any) => p.key === key && p.type === 'boolean' && p.xHot));
  const getTool = () => f.world.tools().find((v: any) => v.name === 'qq_qzone');
  const original = getTool();
  const actions = original.parameters.properties.action.enum.filter((a: string) => a.startsWith('public_'));
  assert.ok(actions.includes('public_forward'));
  const calls: string[] = [];
  let finishRead!: (result: unknown) => void;
  f.world.driver.callApi = async (name: string) => {
    calls.push(name);
    if (name === 'get_qzone_public_feeds') return new Promise(resolve => { finishRead = resolve; });
    if (name === 'get_qzone_feeds') return { feeds: [] };
    if (name === 'get_qzone_public_capabilities') return { enabled: true };
    throw new Error(name);
  };
  const pending = original.handler({ action: 'public_feeds' }, {});
  f.config.qzone.publicFeedEnabled = false;
  finishRead({ feeds: [{ text: '在途推荐正文' }] });
  assert.match(await pending, /已关闭。$/);
  const off = getTool();
  assert.doesNotMatch(JSON.stringify(off.parameters), /public_|feed_ref/);
  assert.doesNotMatch(f.world.envPromptVars()['qq.qzone'], /public_feeds/);
  for (const action of actions) assert.match(await original.handler({ action }, {}), /已关闭/);
  assert.match(await off.handler({ action: 'status' }, {}), /空友爱看=关/);
  assert.match(await off.handler({ action: 'feeds' }, {}), /空间动态资料/);
  assert.deepEqual(calls, ['get_qzone_public_feeds', 'get_qzone_feeds']);
  f.config.qzone.publicFeedEnabled = true;
  assert.ok(getTool().parameters.properties.action.enum.includes('public_feeds'));
  assert.match(f.world.envPromptVars()['qq.qzone'], /public_feeds/);
  assert.match(await original.handler({ action: 'public_capabilities' }, {}), /"enabled":true/);
});

test('空友爱看在空间工具内浏览和翻页，以原始动态点赞、推和转发', async t => {
  const f = fixture(t, 'active', { qzone: { ...QQ_DEFAULTS.qzone, enabled: true } });
  const first = { cell_common: { union_id: { feed_id: 'a' } }, cell_feed_transfer: 'opaque',
    cell_user_info: { user: { nick: '空友' } }, cell_text: { content: [{ text: '春天' }, { text: '来了' }] } };
  const second = { cell_summary: { summary: '第二页' } };
  const calls: Array<{ name: string; params: any }> = [];
  f.world.driver.callApi = async (name: string, params: any) => {
    calls.push({ name, params });
    switch (name) {
      case 'get_qzone_public_capabilities': return { entrance: true };
      case 'get_qzone_public_feeds': return params.cursor
        ? { feeds: [second], has_more: false }
        : { feeds: [first], has_more: true, next_cursor: 'opaque-list' };
      case 'get_qzone_public_feed_detail': return { feed: { feed: { ...first, cell_comment: {
        comments: [{ user: { nick: '小明' }, content: [{ content: '好看' }] }],
      } } }, has_more: true, attach_info: 'opaque-comments' };
      case 'get_qzone_public_comments': return { comments: [{ content: '下一条评论' }], has_more: false };
      case 'set_qzone_public_like':
      case 'set_qzone_public_upvote':
      case 'forward_qzone_public_feed': return null;
      default: throw new Error(name);
    }
  };
  const tool = f.world.tools().find((v: any) => v.name === 'qq_qzone');
  const run = (action: string, params = {}) => tool.handler({ action, ...params }, {});
  const read = async (action: string, params = {}) => {
    const result = await run(action, params);
    assert.match(result, /外部资料/);
    return JSON.parse(result.split('\n')[1]);
  };
  assert.match(await run('public_feeds'), /未启用/);
  f.world.initQzone();
  assert.deepEqual(await read('public_capabilities'), { entrance: true });
  const page = await read('public_feeds');
  const target = { feed_ref: page.feeds[0].feed_ref };
  assert.equal(page.feeds[0].author, '空友');
  assert.equal(page.feeds[0].text, '春天来了');
  assert.ok(!JSON.stringify(page).includes('opaque'));
  const next = await read('public_feeds', { cursor: page.next_cursor });
  assert.equal(calls.at(-1)?.params.cursor, 'opaque-list');
  assert.equal(next.next_cursor, null);
  assert.equal(next.feeds[0].text, '第二页');
  const detail = await read('public_detail', target);
  assert.deepEqual(detail.comments, [{ author: '小明', text: '好看' }]);
  const before = calls.length;
  assert.match(await run('public_comments', { feed_ref: next.feeds[0].feed_ref, cursor: detail.next_cursor }), /无效/);
  assert.match(await run('public_forward', { tid: 'a' }), /无效/);
  assert.match(await run('public_like', { ...target, enable: 'false' }), /须为/);
  assert.equal(calls.length, before);
  const comments = await read('public_comments', { ...target, cursor: detail.next_cursor });
  assert.equal(comments.comments[0].text, '下一条评论');
  assert.deepEqual(calls.at(-1)?.params, { feed: first, cursor: 'opaque-comments' });
  await run('public_like', target);
  await run('public_like', { ...target, enable: false });
  await run('public_upvote', target);
  await run('public_forward', { ...target, reason: '分享春天' });
  assert.deepEqual(calls.slice(-4), [
    { name: 'set_qzone_public_like', params: { feed: first, enable: true } },
    { name: 'set_qzone_public_like', params: { feed: first, enable: false } },
    { name: 'set_qzone_public_upvote', params: { feed: first, enable: true } },
    { name: 'forward_qzone_public_feed', params: { feed: first, reason: '分享春天' } },
  ]);
  f.world.driver.callApi = async () => { throw new Error('协议端未实现该动作'); };
  assert.match(await run('public_forward', target), /操作失败.*\n协议端未实现/);
  f.world.identity.selfId++;
  assert.match(await run('public_like', target), /引用无效/);
  assert.match(await run('public_feeds', { cursor: page.next_cursor }), /翻页引用无效/);
});

test('空间显式附图全部有效才发布：不静默丢图，也不替换为最近图片', async (t) => {
  const { mkdirSync, writeFileSync } = await import('node:fs');
  const f = fixture(t, 'active', { qzone: { ...QQ_DEFAULTS.qzone, enabled: true, imageMode: 'recent' } });
  const dir = join(f.world.dataDir, 'owned');
  f.world.imageDirAbs = dir;
  f.world.stickerDirAbs = dir;
  mkdirSync(dir);
  const bytes = Buffer.from('GIF89a');
  writeFileSync(join(dir,'cat.gif'), bytes);
  writeFileSync(join(dir,'fake.gif'), 'not image');
  writeFileSync(join(dir,'large.gif'), Buffer.alloc(8*1024*1024+1));
  const calls: string[][] = [];
  f.world.driver.callApi = async (action: string, params: any) => { assert.equal(action, 'send_qzone_msg'); calls.push(params.images); return null; };
  f.world.recentImages.push({url:'https://example.org/recent.png'});
  f.world.initQzone();
  const tool = f.world.tools().find((v: any) => v.name === 'qq_qzone');
  const post = (images?: unknown) => tool.handler({action:'post',content:'配图测试',images}, {});
  for (const bad of [null, 'cat.gif', [123], [join(dir,'cat.gif')], ['[图片:../cat.gif]'], ['[图片:missing]'], ['[图片:fake.gif]'], ['[图片:large.gif]'], ['https://example.org/ok','file:///bad'], ['base64://!!!']]) {
    assert.match(await post(bad), /失败/);
    assert.equal(calls.length,0);
  }
  const inline = 'base64://'+bytes.toString('base64'), data = 'data:image/gif;base64,'+bytes.toString('base64');
  await post(['[图片:cat.gif]', '[表情包:cat.gif]', inline, data]);
  await post([]);
  await post();
  assert.deepEqual(calls, [[inline,inline,inline,data],[],['https://example.org/recent.png']]);
});

test('运行中外部导入文件后 qq_file list 和 send 立即生效，保存保留外部条目', async (t) => {
  const { createHash } = await import('node:crypto');
  const { writeFileSync } = await import('node:fs');
  const f = fixture(t, 'active', { asr: { ...QQ_DEFAULTS.asr, mode: 'off' }, sendIntervalMs: 0 });
  const calls: any[] = [];
  f.world.createDriver = () => ({ start: async () => {}, stop: async () => {}, callApi: async (action: string, params: any) => {
    calls.push({ action, params });
    return {};
  } });
  await f.world.start(f.world.host);
  const store = f.world.files;
  store.saveBytes(Buffer.from('existing'), 'existing.txt');
  store.flush();
  const bytes = Buffer.from('new markdown document');
  const hash = createHash('sha256').update(bytes).digest('hex');
  const file = `file-${hash.slice(0, 16)}.md`;
  const index = join(f.world.dataDir, 'file-index.json');
  const rows = JSON.parse(readFileSync(index, 'utf8'));
  rows.push({ hash, file, ext: '.md', name: 'new.md', size: bytes.length, label: '新增文档', tag: '', usage: '', count: 1, firstSaved: Date.now(), lastSaved: Date.now() });
  writeFileSync(join(f.world.fileDirAbs, file), bytes);
  writeFileSync(index, JSON.stringify(rows));
  const invoke = (args: any) => f.world.tools().find((tool: any) => tool.name === 'qq_file').handler(args, {});
  assert.ok((await invoke({ action: 'list' })).includes(file));
  for (const to of ['private:23456', 'group:12345']) {
    assert.match(await invoke({ action: 'send', file, to }), /发送文件/);
  }
  const uploads = calls.filter(call => call.action.startsWith('upload_'));
  assert.deepEqual(uploads.map(call => call.action), ['upload_private_file', 'upload_group_file']);
  assert.ok(uploads.every(call => call.params.file === join(f.world.fileDirAbs, file) && call.params.name === 'new.md'));
  store.flush();
  assert.equal(JSON.parse(readFileSync(index, 'utf8')).length, 2);
});

test('升级：新目录优先，只恢复本部署索引匹配的旧文件，缺图可重新收藏', async (t) => {
  const { createHash } = await import('node:crypto');
  const { mkdirSync, writeFileSync, existsSync } = await import('node:fs');
  const pkg = mkdtempSync(join(tmpdir(), 'qq-old-package-'));
  t.after(() => rmSync(pkg, {recursive:true,force:true}));
  const absoluteVideos = join(pkg,'custom-videos');
  const f = fixture(t,'active',{vision:{...QQ_DEFAULTS.vision, videoDir:absoluteVideos}, asr:{...QQ_DEFAULTS.asr,mode:'off'}, sendIntervalMs:0},pkg);
  const w = f.world, dir = w.dataDir;
  const current = Buffer.from('GIF89a-current'), previous = Buffer.from('GIF89a-legacy'), lost = await sharp({ create: { width: 2, height: 2, channels: 3, background: 'blue' } }).gif().toBuffer();
  const meta = (kind: string, bytes: Buffer) => {
    const hash=createHash('sha256').update(bytes).digest('hex');
    return {hash,file:`${kind}-${hash.slice(0,16)}.gif`,ext:'.gif',size:bytes.length,label:'保留标注',count:1,sources:[],emotion:'开心',lastSeen:1};
  };
  for (const [kind,folder] of [['sticker','emoji'],['image','images'],['file','files']]) {
    for (const base of [dir,pkg]) mkdirSync(join(base,folder),{recursive:true});
    const [a,b,c]=[current,previous,lost].map(bytes=>meta(kind,bytes));
    writeFileSync(join(dir,folder,a.file),current);
    writeFileSync(join(pkg,folder,a.file),'wrong');
    writeFileSync(join(pkg,folder,b.file),previous);
    writeFileSync(join(pkg,folder,c.file),'wrong hash');
    writeFileSync(join(pkg,folder,'unindexed.gif'),previous);
    writeFileSync(join(dir,kind+'-index.json'),JSON.stringify(kind==='file'?[a,b,c]:Object.fromEntries([a,b,c].map(m=>[m.hash,m]))));
  }
  w.createDriver=()=>({start:async()=>{},stop:async()=>{},callApi:async()=>({message_id:123})});
  await w.start(w.host);
  assert.equal(w.videoDirAbs,absoluteVideos);
  for(const [kind,folder,store] of [['sticker','emoji',w.stickers],['image','images',w.images],['file','files',w.files]]){
    assert.equal(store.size,2);
    assert.deepEqual(readFileSync(join(dir,folder,meta(kind,current).file)),current);
    assert.deepEqual(readFileSync(join(dir,folder,meta(kind,previous).file)),previous);
    assert.ok(existsSync(join(pkg,folder,meta(kind,previous).file)));
    assert.ok(!existsSync(join(dir,folder,meta(kind,lost).file)));
    assert.ok(!existsSync(join(dir,folder,'unindexed.gif')));
  }
  assert.ok(w.files.resolve(meta('file',previous).file));
  const m=meta('sticker',lost);
  const result=await w.sendTo('private:23456',`[表情包:${m.file}]`);
  assert.match(result,/未发送/); assert.ok(result.includes(m.file));
  w.stickers.fetchBytes=async()=>lost;
  assert.equal((await w.stickers.saveOne('https://example.org/lost.gif','private:23456',{})).label,'保留标注');
  assert.equal(w.stickers.stats().total,3);
  const stats = w.tools().find((x: any) => x.name === 'qq_sticker_stats');
  const candidates = new Set<string>();
  for (let i = 0; i < 3; i++) {
    candidates.add(await stats.handler({ limit: 1 }, {}));
    assert.match(await stats.handler({ order: 'recent', limit: 1 }, {}), /最近/);
  }
  assert.equal(candidates.size, 3);
  assert.match(await w.sendTo('private:23456',`[表情包:${m.file}]`),/发送 1\/1/);
  const sent: any[] = [];
  w.driver.callApi=async (_: string,args: any)=>{sent.push(...args.message);return {message_id:111};};
  await w.sendTo('private:23456','字面示例：\\[图片:missing.gif]');
  assert.equal(sent[0].data.text,'字面示例：[图片:missing.gif]');
});


test('未读 newest 返回最新一页且报告跳过范围，失败保留旧积压，clear 不返回正文', async (t) => {
  const f = fixture(t);
  for (let id = 1; id <= 8; id++) await f.deliver(message(id));
  f.fail(true);
  assert.equal((await f.call({action:'read', conversation:'group:12345', limit:2, order:'newest'})).failed, true);
  assert.equal(JSON.parse(await f.call({action:'peek'})).total, 8);
  f.fail(false);
  const result = await f.call({action:'read', conversation:'group:12345', limit:2, order:'newest'});
  const receipt = JSON.parse(result.text.split('\n')[0]);
  assert.equal(receipt.read, 2);
  assert.equal(receipt.skipped, 6);
  assert.equal(receipt.remaining, 0);
  assert.ok(result.text.indexOf('外部正文-7') < result.text.indexOf('外部正文-8'));
  assert.doesNotMatch(result.text, /外部正文-1/);
  await f.deliver(message(9));
  const count = f.events.length;
  assert.equal((await f.call({action:'clear'})).failed, true);
  const cleared = await f.call({action:'clear', conversation:'all'});
  assert.equal(JSON.parse(cleared).cleared, 1);
  assert.doesNotMatch(cleared, /外部正文/);
  assert.equal(f.events.length, count);
});

test('混合模式关键词、引用自己与差集补齐；主动模式仍只入箱', async (t) => {
  const f = fixture(t, 'hybrid', {triggerKeywords:['鱼宝', '('], replyWake:true, historyBackfillLimit:2, inputMinIntervalSec:0});
  for (let id=1; id<=3; id++) await f.deliver(message(id));
  await f.deliver(message(4, {message:[{type:'text',data:{text:'鱼宝你好'}}]}));
  assert.equal(f.events.length,1);
  assert.match(f.events[0].text,/外部正文-2/);
  assert.match(f.events[0].text,/更早 1 条已省略/);
  await f.deliver(message(5, {message:[{type:'text',data:{text:'('}}]}));
  assert.doesNotMatch(f.events[1].text,/外部正文-2|鱼宝你好/);
  f.world.rememberSentMessage('group:12345',{message_id:90});
  f.world.saveState();
  f.world.knownMessages.clear();
  f.world.loadState();
  await f.deliver(message(6,{message:[{type:'reply',data:{id:90}},{type:'text',data:{text:'引用回应'}}]}));
  assert.equal(f.events.length,3);
  f.config.receiveMode='active';
  await f.deliver(message(7,{message:[{type:'text',data:{text:'鱼宝'}}]}));
  assert.equal(f.events.length,3);
});
test('热更新 triggerKeywords 为字符串时不逐字唤醒', async (t) => {
  const f=fixture(t,'hybrid',{triggerKeywords:['小鲤鱼','@全体成员'],followWindowMinutes:1});
  (f.config as any).triggerKeywords='小鲤鱼,@全体成员';
  await f.deliver(message(1,{message:[{type:'text',data:{text:'那你给我充会员吧'}}]}));
  assert.equal(f.events.length,0);assert.equal(f.world.inbox.summary().total,1);
  await f.deliver(message(2,{message:[{type:'text',data:{text:'小鲤鱼看看'}}]}));
  assert.equal(f.events.length,1);assert.equal(f.events[0].meta.wakeKeyword,'小鲤鱼');
});

test('带历史上下文只对混合模式生效：混合唤醒带此前积压，批量/被动不带', async (t) => {
  const at = { message: [{ type: 'at', data: { qq: 10001 } }, { type: 'text', data: { text: '请看我' } }] };
  const h = fixture(t, 'hybrid', { historyBackfillLimit: 5 });
  await h.deliver(message(1)); // 普通消息：进未读箱，不投递
  assert.equal(h.wakes().length, 0);
  await h.deliver(message(2, at));
  assert.equal(h.wakes().length, 1);
  assert.match(h.wakes()[0].text, /群聊片段/);
  assert.match(h.wakes()[0].text, /外部正文-1/);

  // 批量：唤醒一次推完全部未读，历史里没有更早条目，不拼片段
  const b = fixture(t, 'batch', { historyBackfillLimit: 5 });
  await b.deliver(message(3));
  await b.deliver(message(4, at));
  assert.equal(b.wakes().length, 1);
  assert.doesNotMatch(b.wakes()[0].text, /群聊片段/);

  // 被动：逐条直投，不拼片段
  const p = fixture(t, 'passive', { historyBackfillLimit: 5, inputMinIntervalSec: 0 });
  await p.deliver(message(5));
  await p.deliver(message(6));
  assert.equal(p.wakes().length, 2);
  assert.ok(p.wakes().every(e => !/群聊片段/.test(e.text)));
});

test('群输入节流合并到一次事件，clear 会取消待投递；私聊实时', async (t) => {
  const f=fixture(t,'passive',{inputMinIntervalSec:0.08,inputMaxMessagesPerWindow:3});
  await f.deliver(message(1));
  await f.deliver(message(2));
  await f.deliver(message(3));
  assert.equal(f.events.length,1);
  await f.deliver(message(4,{message_type:'private',group_id:undefined}));
  assert.equal(f.events.length,2);
  await new Promise(r=>setTimeout(r,120));
  await f.world.msgChain;
  assert.equal(f.events.length,3);
  assert.match(f.events[2].text,/外部正文-2/);
  assert.match(f.events[2].text,/外部正文-3/);
  await f.deliver(message(5));
  await f.call({action:'clear',conversation:'group:12345'});
  await new Promise(r=>setTimeout(r,120));
  await f.world.msgChain;
  assert.equal(f.events.length,3);
});

test('改 QQ 昵称只提交 nickname，成功后同步当前账号身份', async t => {
  const f = fixture(t);
  const set = (nickname: unknown) => f.world.tools().find((v: any) => v.name === 'qq_set_nickname').handler({ nickname }, {});
  const calls: unknown[] = [];
  f.world.driver.callApi = async (action: string, params: unknown) => { calls.push([action, params]); return null; };
  for (const invalid of [null, 123, '   ', '两\n行']) assert.match(await set(invalid), /请输入/);
  assert.match(await set('  小满🌙  '), /已更新/);
  assert.deepEqual(calls, [['set_qq_profile', { nickname: '小满🌙' }]]);
  assert.match(f.world.envPromptVars()['qq.self'], /小满🌙/);
  f.world.driver.callApi = async () => { throw new Error('协议端拒绝'); };
  assert.match(await set('未通过'), /协议端拒绝/);
  assert.equal(f.world.identity.nickname, '小满🌙');
  const ack = Promise.withResolvers<null>();
  f.world.driver.callApi = () => ack.promise;
  const pending = set('旧账号的新昵称');
  f.world.identity = { ...f.world.identity, selfId: 10002, nickname: '另一个账号' };
  ack.resolve(null);
  assert.match(await pending, /10001/);
  assert.equal(f.world.identity.nickname, '另一个账号');
});

test('头像工具按引用原消息与图片序号选图，准确区分 image 和 emoji 目录', async t => {
  const f = fixture(t, 'passive', { deliverImageAttachments: false, inputMinIntervalSec: 0 });
  const tool = f.world.tools().find((v: any) => v.name === 'qq_set_avatar');
  const call = (args: any) => tool.handler(args, {});
  const red = await sharp({ create: { width: 6, height: 3, channels: 3, background: 'red' } }).png().toBuffer();
  const blue = await sharp({ create: { width: 3, height: 6, channels: 3, background: 'blue' } }).gif().toBuffer();
  const sizes: number[] = [];
  for (const [prop, dir, bytes] of [['imageDirAbs', 'images', red], ['emojiDirAbs', 'emoji', blue]] as const) {
    const path = join(f.world.dataDir, dir);
    f.world[prop] = path;
    mkdirSync(path);
    writeFileSync(join(path, '同名.png'), bytes);
  }
  f.world.driver.callApi = async (action: string, params: any) => {
    assert.equal(action, 'set_qq_avatar');
    assert.match(params.file, /^base64:\/\//);
    const meta = await sharp(Buffer.from(params.file.slice(9), 'base64')).metadata();
    assert.equal(meta.format, 'jpeg');
    sizes.push(meta.width!);
    return null;
  };
  f.world.fetchBytes = async (url: string) => url.endsWith('/two') ? blue : red;
  await f.deliver(message(-59, {message: ['one', 'two'].map(name =>
    ({ type: 'image', data: { url: 'https://example.org/' + name } })) }));
  f.events.length = 0;
  await f.deliver(message(71, { message: [{ type: 'reply', data: { id: '-59' } }, { type: 'text', data: { text: '用第二张换头像' } }] }));
  assert.match(f.events[0].text, /原消息 #-59/);
  const quoted = { action: 'set', source: 'quoted', conv: 'group:12345', message_id: -59, index: 2 };
  assert.match(await call(quoted), /已更换/);
  assert.doesNotMatch(await call({ ...quoted, conv: 'private:23456' }), /已更换/);
  assert.doesNotMatch(await call({ ...quoted, index: 3 }), /已更换/);
  for (const source of ['image', 'emoji']) {
    assert.match(await call({ action: 'list', source }), /同名.png/);
    assert.match(await call({ action: 'set', source, file: '同名.png' }), /已更换/);
  }
  writeFileSync(join(f.world.imageDirAbs, '坏图.png'), 'bad');
  for (const file of ['坏图.png', '../emoji/同名.png', '同名.jpg']) {
    assert.match(await call({ action: 'set', source: 'image', file }), /失败/);
  }
  assert.deepEqual(sizes, [3, 6, 3]);
  f.world.driver.callApi = async () => { throw new Error('协议端不支持'); };
  assert.match(await call(quoted), /协议端不支持/);
});

test('长图分段为合法 JPEG，引用图片也走相同处理', async (t) => {
  const f=fixture(t,'passive');
  const bytes=await sharp({create:{width:1880,height:8805,channels:3,background:'white'}}).png().toBuffer();
  f.world.fetchBytes=async()=>bytes;
  await f.deliver(message(1,{message:[{type:'image',data:{url:'https://example.com/long.png'}}]}));
  assert.equal(f.events[0].blobs.length,4);
  for(const blob of f.events[0].blobs){
    const meta=await sharp(blob.bytes).metadata();
    assert.equal(meta.format,'jpeg');
    assert.ok(meta.width!<=2048 && meta.height!<=2048);
    assert.equal(blob.mime,'image/jpeg');
  }
  assert.equal((await f.world.resolveQuoted(1, { kind: 'group', address: 'group:12345' })).blobs.length,4);
});

test('本地 QQ 收藏接受路径和 result=0，失败回退 base64 并清理临时文件', async (t) => {
  const {existsSync}=await import('node:fs');
  const f=fixture(t,'active',{imageTransport:'path',sticker:{...QQ_DEFAULTS.sticker,addToQQFavorites:true}});
  const files:string[]=[];
  f.world.driver.callApi=async (_:string,p:any)=>{files.push(p.file); assert.ok(existsSync(p.file)); return {result:0,isExist:0};};
  assert.equal(await f.world.pushStickerToQQFavorites(Buffer.from('GIF89a'),'.gif'),'protocol-confirmed');
  assert.equal(existsSync(files[0]),false);
  f.world.driver.callApi=async (_:string,p:any)=>{files.push(p.file); if(!p.file.startsWith('base64://')) throw Error('path unavailable'); return {emoji_id:'42'};};
  assert.equal(await f.world.pushStickerToQQFavorites(Buffer.from('GIF89a'),'.gif'),'42');
  assert.equal(existsSync(files[1]),false);
  assert.ok(files[2].startsWith('base64://'));
});

test('合并转发里的图和视频按发言人和顺序送达，被动、主动查收和批量都保留附件', async t => {
  const pixels = await sharp({create:{width:4,height:4,channels:3,background:'red'}}).png().toBuffer();
  for (const mode of ['passive', 'active', 'batch']) {
    const f = fixture(t, mode, { batchMaxMessages: 1, idleWakeMinutes: 0 });
    const pngOnly = mode === 'active';
    f.world.host.modelFacts.accepts = (mime: string) => !pngOnly || mime === 'image/png';
    f.config.vision.videoEnabled = true;
    const img = 'https://gchat.qpic.cn/a?x=1&y=2';
    const video = 'https://grouptalk.c2c.qq.com/a.mp4';
    const downloads: string[] = [];
    f.world.fetchBytes = async (url: string, redirect: string) => {
      assert.equal(redirect, 'error');
      downloads.push(url);
      return pixels;
    };
    f.world.driver.callApi = async (action: string, p: any) => {
      assert.equal(action, 'get_file');
      assert.equal(p.file_id, 'abc.mp4');
      return { url: video };
    };
    f.world.videos = { saveAndExtractTimeline: async (url: string, _options: unknown, redirect: string) => {
      assert.equal(redirect, 'error');
      downloads.push(url);
      return {file:'video-a.mp4',segments:[{index:0,startSec:0,endSec:8,frameBytes:pixels}]};
    } };
    f.world.driver.getForwardMessages = async () => [
      {type:'node',data:{name:'甲',uin:'123',content:'前[CQ:image,url=https://gchat.qpic.cn/a?x=1&amp;y=2]后'}},
      {sender:{nickname:'乙',user_id:456},message:[{type:'text',data:{text:'片段'}},{type:'video',data:{file:'abc.mp4'}}]},
    ];
    const delivered = Promise.withResolvers<any>();
    const originalPush = f.world.host.pushEvent;
    f.world.host.pushEvent = async (e: any, options: any) => {
      const receipt = await originalPush(e, options);
      if (e.type === 'qq.forward') delivered.resolve(e);
      return receipt;
    };
    await f.deliver(message(441, {message:[{type:'forward',data:{id:'forward-441'}}]}));
    let result;
    if (mode === 'active') {
      assert.deepEqual(downloads, []);
      result = await f.call({action:'read',conversation:'group:12345'});
      assert.equal(f.wakes().length, 0);
    } else if (mode === 'batch') {
      t.mock.method(f.world.groupReceiver, 'now', () => Date.now() + 7 * 60000 + 1);
      await f.world.groupReceiver.flushReady();
      result = f.events[0];
      assert.equal(f.wakes().length, 1);
      assert.deepEqual(result.meta.videoFiles, ['video-a.mp4']);
    } else result = await delivered.promise;
    assert.deepEqual(downloads, [img, video]);
    assert.match(result.text, /甲\(123\): 前\[图片 [^\]]+\].*后/);
    assert.match(result.text, /乙\(456\): 片段\[视频 .*video-a\.mp4/);
    assert.match(result.text, /00:00-00:08|0:00-0:08/);
    assert.equal(result.blobs.length, 2);
    assert.equal(result.blobs[0].mime, pngOnly ? 'image/png' : 'image/jpeg');
    assert.equal(result.blobs[1].mime, 'image/png');
    assert.equal((await sharp(result.blobs[0].bytes).metadata()).width, 4);
    for (const part of result.blobs) assert.ok(result.text.includes(part.name));
  }
});

test('内联转发视频经真实 FFmpeg 抽帧和提取 WAV，转写与画面同窗返回', { skip: !process.env.QQ_TEST_FFMPEG }, async t => {
  const { spawnSync } = await import('node:child_process');
  const { VideoStore } = await import('../src/video.ts');
  const ffmpeg = process.env.QQ_TEST_FFMPEG!;
  const generated = spawnSync(ffmpeg, ['-loglevel','error','-f','lavfi','-i','color=c=red:s=64x64:r=4:d=2',
    '-f','lavfi','-i','sine=frequency=440:duration=2','-c:v','mpeg4','-c:a','aac','-f','matroska','pipe:1'], { windowsHide: true });
  assert.equal(generated.status, 0, generated.stderr?.toString());
  const f = fixture(t, 'active');
  const cdn = 'https://grouptalk.c2c.qq.com/movie.mkv';
  const asr = 'https://asr.example';
  let transcriptions = 0;
  t.mock.method(globalThis, 'fetch', async (url: string, options: RequestInit) => {
    if (url === cdn && options.redirect === 'error') return new Response(generated.stdout);
    if (url === asr + '/asr' && Buffer.from(options.body as Uint8Array).toString('ascii', 0, 4) === 'RIFF') {
      transcriptions++;
      return Response.json({ text: '这一段的声音' });
    }
    throw Error('unexpected URL or payload');
  });
  Object.assign(f.config.vision, { enabled: true, videoEnabled: true, videoAudioEnabled: true, videoMaxSegments: 1, videoSegmentSec: 2 });
  f.config.asr.mode = 'local';
  f.world.videos = new VideoStore(join(f.world.dataDir, 'videos'), [ffmpeg], f.world.log);
  f.world.voiceRuntime = () => ({ transcribeUrl: asr, transcribeTimeout: 1000 });
  f.world.vision = { describeImageBytes: async (b: Uint8Array) => (await sharp(b).metadata()).format === 'png' ? '红色画面' : null };
  for (const [i, acceptsImage] of [true, false].entries()) {
    f.world.host.modelFacts.accepts = (mime: string) => acceptsImage && mime === 'image/jpeg';
    await f.deliver(message(301 + i, {message:[{type:'forward', data:{content:[
      {content:[{type:'video',data:{url:cdn}}]},
    ]}}]}));
    const result = await f.call({action:'read', conversation:'group:12345'});
    assert.match(result.text, /0:00-0:02\] 声音转写：这一段的声音/);
    if (acceptsImage) {
      assert.equal(result.blobs.length, 1);
      assert.equal((await sharp(result.blobs[0].bytes).metadata()).format, 'jpeg');
    } else {
      assert.equal(result.blobs, undefined);
      assert.match(result.text, /画面描述：红色画面/);
    }
  }
  assert.equal(transcriptions, 2);
  assert.equal(f.wakes().length, 0);
});

test('转发媒体按视觉开关降级；坏图和超额媒体不影响后续文字，关闭视频不下载', async t => {
  const f = fixture(t);
  const picture = await sharp({create:{width:2,height:2,channels:3,background:'blue'}}).png().toBuffer();
  f.world.host.modelFacts.accepts = () => false;
  f.config.vision.enabled = true;
  f.config.vision.videoEnabled = false;
  let calls = 0;
  f.world.vision = { describeImageBytes: async (b: Uint8Array, mime: string) => {
    assert.equal(mime, 'image/jpeg'); assert.ok(b.byteLength); return '蓝色方块';
  } };
  f.world.fetchBytes = async () => { calls++; return calls === 1 ? null : picture; };
  f.world.driver.getForwardMessages = async () => [{content:[
    {type:'image',data:{url:'http://127.0.0.1/hidden'}},
    ...Array.from({length:7}, () => ({type:'image',data:{url:'https://gchat.qpic.cn/test'}})),
    {type:'video',data:{url:'https://grouptalk.c2c.qq.com/test.mp4'}},
    {type:'text',data:{text:'保留尾部'}},
  ]}];
  const read = async (id: number) => {
    await f.deliver(message(id, {message:[{type:'forward',data:{id:'mixed'}}]}));
    return f.call({action:'read', conversation:'group:12345'});
  };
  const result = await read(101);
  assert.match(result.text, /未取得可用.*图片下载失败.*蓝色方块.*已达本卡片处理上限.*保留尾部/s);
  assert.equal(result.blobs, undefined);
  assert.equal(calls, 5);
  f.config.vision.enabled = false;
  const off = await read(102);
  assert.doesNotMatch(off.text, /蓝色方块/);
  assert.equal(calls, 5);
});

test('合并转发截断提供总数与省略提示', async (t) => {
  const f=fixture(t,'passive');
  f.world.driver.getForwardMessages=async()=>Object.assign([{sender:{user_id:23456,nickname:'用户'},message:[{type:'text',data:{text:'转发正文'}}]}],{total:25});
  await f.deliver(message(1,{message:[{type:'forward',data:{id:'f'}}]}));
  const forward=f.events.find(e=>e.type==='qq.forward');
  assert.equal(forward.meta.total,25);
  assert.equal(forward.meta.truncated,true);
  assert.match(forward.text,/另有 24 条未展开/);
});

test('PR22 拆句保留 at 与 markdown 正文可读', async () => {
  const {splitReplyIntoMessages,renderIncoming,renderSegmentsPlain}=await import('../src/normalize.ts');
  const groups=splitReplyIntoMessages([{type:'at',data:{qq:23456}},{type:'text',data:{text:'第一句。\n第二句。'}}],{splitBySentence:true,sentencesPerMessage:1,maxBytes:1500});
  assert.equal(groups[0][0].type,'at');
  assert.equal(groups.flat().filter(s=>s.type==='at').length,1);
  const segments=[{type:'markdown',data:{content:'## **欢迎**\n[@用户](mqqapi://mention)\n![图片](https://example.com/a.png)'}}];
  assert.match(renderIncoming(segments,{timezone:'Asia/Shanghai',selfId:1}),/欢迎\n@用户\n\[图片\]/);
  assert.doesNotMatch(renderSegmentsPlain(segments),/mqqapi/);
});

test('断档补回遵循主动与混合接收模式，关闭或停用后不再处理', async (t) => {
  const f=fixture(t,'active');
  await f.world.deliverRecovered('private:23456',message(100,{message_type:'private',group_id:undefined}),false);
  assert.equal(f.events.length,0);
  assert.equal(JSON.parse(await f.call({action:'peek'})).total,1);
  f.config.receiveMode='hybrid';
  await f.world.deliverRecovered('group:12345',message(101),false);
  assert.equal(f.events.length,0);
  await f.world.deliverRecovered('private:23456',message(102,{message_type:'private',group_id:undefined}),false);
  assert.equal(f.events.length,1);
  f.config.gapRecovery.enabled=false;
  await f.world.deliverRecovered('private:23456',message(103,{message_type:'private',group_id:undefined}),false);
  assert.equal(f.events.length,1);
});


test('实际 qq_send 拆句后 atPosition=tail 把 @ 放在末条文字末尾', async (t) => {
  const f=fixture(t,'passive',{atPosition:'tail',sendIntervalMs:0});
  const sent:any[]=[];
  f.world.driver.callApi=async (_:string,args:any)=>{sent.push(args.message);return {message_id:sent.length};};
  const tool=f.world.tools().find((tool:any)=>tool.name==='qq_send');
  await tool.handler({to:'group:12345',text:'第一句。第二句。',at:['23456']},{});
  assert.equal(sent.length,2);
  assert.equal(sent[1].at(-1).type,'at');
  assert.equal(sent.flat().filter((s:any)=>s.type==='at').length,1);
});


test('引用只用同账号同会话收到的快照，编号复用后旧的排队引用不能改指新人', async t => {
  const f = fixture(t, 'passive', {groups:[12345, 54321], inputMinIntervalSec:0});
  let lookups = 0;
  f.world.driver.callApi = async () => { lookups++; return {message: '错误原文'}; };
  const reply = (id: number, time: number, patch = {}) => message(id, {time, message:[
    {type:'reply',data:{id:'-19'}}, {type:'text',data:{text:'引用'}}], ...patch});
  await f.deliver(message(-19,{time:100}));
  const first = reply(20,101);
  await f.deliver(first);
  assert.match(f.events.at(-1).text,/外部正文--19/);
  await f.deliver(reply(21,102,{group_id:54321}));
  assert.match(f.events.at(-1).text,/原消息不可用/);
  await f.deliver(message(-19,{time:103,message:'新的内容'}));
  await f.deliver(reply(22,104));
  assert.match(f.events.at(-1).text,/新的内容/);
  const c = {address:'group:12345',kind:'group'};
  const old = await f.world.resolveQuoted(-19,c,JSON.parse(JSON.stringify(first)));
  assert.equal(old.userId,undefined);
  assert.equal(old.text,'原消息不可用');
  await f.deliver(reply(23,103+86400));
  assert.match(f.events.at(-1).text,/原消息不可用/);
  f.world.identity.selfId = 99999;
  await f.deliver(reply(24,105,{self_id:99999}));
  assert.match(f.events.at(-1).text,/原消息不可用/);
  assert.equal(lookups,0);
});

test('引用缓存最多 2000 条，同秒编号碰撞拒绝猜测', async t => {
  const f = fixture(t,'passive');
  const c = {address:'group:12345',kind:'group'};
  const add = (ev:any) => f.world.quotes.capture(c.address,ev,{userId:23456,name:'名字'},'UTC');
  for(let i=1; i<=2001; i++) add(message(i));
  assert.equal((await f.world.resolveQuoted(1,c)).text,'原消息不可用');
  assert.match((await f.world.resolveQuoted(2,c)).text,/外部正文-2/);
  add(message(2,{message:'其他原文'}));
  assert.equal((await f.world.resolveQuoted(2,c)).text,'原消息不可用');
});

test('B站卡片保留视频链接和分P，去掉追踪参数，拒绝仿冒域名', async t => {
  const f = fixture(t, 'passive', {inputMinIntervalSec:0});
  for (const [i, url] of ['https://b23.tv/abc?t=foo', 'https://www.bilibili.com/video/BV1234567890?p=2&share=foo', 'https://b23.tv.evil.test/abc'].entries()) {
    const data = JSON.stringify({ prompt: '[QQ小程序]', meta: { detail_1: { title: '哔哩哔哩', desc: '视频标题', qqdocurl: url } } });
    await f.deliver(message(i+1, { message: [{type:'json', data:{data}}] }));
  }
  const text = f.events.map(e => e.text).join('\n');
  assert.match(text, /视频标题 https:\/\/b23.tv\/abc/);
  assert.match(text, /BV1234567890\?p=2/);
  assert.match(text, /按标题搜索/);
  assert.doesNotMatch(text, /evil.test|foo/);
});

test('名单外点名提醒须逐群开启，去重、不授权发送且遵守主动查收', async t => {
  const f = fixture(t, 'passive', { triggerKeywords: ['小鱼'] });
  const at = message(9, {group_id:78901, message:[{type:'at',data:{qq:10001}}]});
  await f.deliver(at);
  assert.equal(f.events.length, 0);
  f.config.mentionOnlyGroups = [78901];
  await f.deliver(at);
  await f.deliver(at);
  await f.deliver(message(10, {group_id:78901}));
  await f.deliver(message(11, {group_id:78901,message:'小鱼你好'}));
  const poke = {...at, post_type:'notice', notice_type:'notify', sub_type:'poke',target_id:10001};
  await f.deliver({...poke,target_id:23456});
  await f.deliver(poke);
  assert.equal(f.events.length, 3);
  assert.ok(f.events.every(e => e.type === 'qq.mention' && e.meta.readOnly));
  assert.equal(f.world.isListened('group',78901), false);
  f.config.receiveMode = 'active';
  await f.deliver({...at,message_id:12});
  assert.equal(f.events.length, 3);
});

test('同群并发发送不能穿过限速窗口，失败释放占用，其他群独立', async t => {
  const f = fixture(t, 'passive', {groupSpeak:{enabled:true,maxPerWindow:1,windowSec:60}});
  const w = f.world;
  const a = 'group:12345';
  const sent = async () => { w.recordGroupSpeak(a); return 'sent'; };
  await assert.rejects(w.guardedSend(a, async () => { throw Error('offline'); }));
  const pending = w.guardedSend(a, async () => {
    assert.match(await w.guardedSend(a, sent), /正在发送/);
    assert.equal(await w.guardedSend('group:2', async () => 'ok'), 'ok');
    return sent();
  });
  assert.equal(await pending, 'sent');
  assert.notEqual(await w.guardedSend(a, sent), 'sent');
});


test('时间面板控制 qq.now 精度；旧配置和无效时区都默认到分钟', t => {
  const f = fixture(t);
  t.mock.timers.enable({ apis: ['Date'], now: Date.UTC(2026, 11, 7, 8, 9, 10) });
  const now = () => f.world.envPromptVars()['qq.now'];
  const first = now();
  assert.match(first, /16:09（/);
  t.mock.timers.tick(1000);
  assert.equal(now(), first);
  f.config.timeShowSeconds = true;
  assert.match(now(), /16:09:11（/);
  f.config.timeShowSeconds = false;
  f.config.timezone = 'invalid/timezone';
  assert.match(now(), /\d{2}:\d{2}（/);
  assert.doesNotMatch(now(), /\d{2}:\d{2}:\d{2}/);
});

const doubleFrameGif = Buffer.from('47494638396101000100800000000000ffffff21f904000a0000002c000000000100010000020244010021f904000a0000002c00000000010001000002024c01003b', 'hex');

test('明确关闭动图理解后仍归档双帧 GIF，消息只携带静态预览和原件句柄', async t => {
  const f = fixture(t, 'batch', { batchMaxMessages: 1, idleWakeMinutes: 0, vision: { animationEnabled: false } });
  const gif = doubleFrameGif;
  f.world.fetchBytes = async () => gif;
  const push = f.world.host.pushEvent;
  f.world.host.pushEvent = async (event: any, opts: any) => {
    const saved = await push(event, opts);
    if (event.type === 'qq.animation') return { ...saved, blobs: [{ handle: 'log:original.gif' }] };
    return saved;
  };
  await f.deliver(message(41, { message: [{ type: 'sticker', data: { file: 'https://example.com/sticker.jpg' } }] }));
  t.mock.method(f.world.groupReceiver, 'now', () => Date.now() + 7 * 60000 + 1);
  await f.world.groupReceiver.flushReady();
  const original = f.events.find(e => e.type === 'qq.animation');
  assert.equal(original.opts.deliver, false);
  assert.equal(original.meta.platformMessageId, '41');
  assert.equal(original.blobs[0].mime, 'image/gif');
  assert.deepEqual(original.blobs[0].bytes, gif);
  assert.equal((await sharp(original.blobs[0].bytes).metadata()).pages, 2);
  assert.equal(f.wakes().length, 1);
  assert.match(f.wakes()[0].text, /log:original\.gif/);
  assert.deepEqual(f.wakes()[0].blobs.map((b: any) => b.mime), ['image/jpeg']);
  assert.equal((await sharp(f.wakes()[0].blobs[0].bytes).metadata()).format, 'jpeg');
  assert.equal((await sharp(f.wakes()[0].blobs[0].bytes).metadata()).width, 1);
  assert.doesNotMatch(f.wakes()[0].text, /动图抽帧/);
  assert.match(f.wakes()[0].text, /动图诊断 D1.*GIF.*原图 2 帧.*仅提供静态预览.*动图理解未开启/);

  const webp = await sharp(gif, { animated: true }).webp().toBuffer();
  assert.equal(animationMime(webp), 'image/webp');
  const still = await sharp(gif).webp().toBuffer();
  assert.equal(animationMime(still), undefined);
  const png = await sharp(gif).png().toBuffer();
  assert.equal(animationMime(png), undefined);
  const animationControl = Buffer.from('000000086163544c0000000200000000f38d9370', 'hex');
  assert.equal(animationMime(Buffer.concat([png.subarray(0, 33), animationControl, png.subarray(33)])), 'image/apng');
});

test('默认启用动图理解，缺少 FFmpeg 时 GIF 内置解码，保留原件，静态图按原样处理', async t => {
  const f = fixture(t, 'passive');
  assert.equal(f.world.config.vision.animationEnabled, true);
  f.world.vision.ffmpeg = ['qq-final-no-such-ffmpeg-binary'];
  const png = await sharp({ create: { width: 37, height: 46, channels: 3, background: 'red' } }).png().toBuffer();
  f.world.fetchBytes = async (url: string) => url.endsWith('/1') ? doubleFrameGif : png;
  await f.deliver(message(50, { message: [1, 2].map(id => ({ type: 'image', data: { url: 'https://example.com/' + id } })) }));
  assert.deepEqual(f.events.find(e => e.type === 'qq.animation').blobs[0].bytes, doubleFrameGif);
  const result = f.wakes()[0];
  assert.match(result.text, /GIF.*内置解码.*动图抽帧，共 2 帧.*已包含全部画面/);
  assert.doesNotMatch(result.text, /静态预览|FFmpeg/);
  const reports = await f.world.webUi().invoke('sense', 'getAnimationDiagnostics', []);
  assert.equal(reports.length, 1, '正常 PNG 不生成动图提示');
  assert.equal(reports[0].outcome, '全部画面');
  assert.ok(result.text.includes(reports[0].text));
  assert.doesNotMatch(JSON.stringify(reports), /example\.com|qq-final-no-such-ffmpeg-binary/);
  assert.deepEqual(await Promise.all(result.blobs.map(async (b: any) => (await sharp(b.bytes).metadata()).width)), [644, 37]);
});

test('动图诊断区分静态缩略图、单帧文件和并发占满，引用沿用动图标记', async t => {
  const f = fixture(t, 'passive', { inputMinIntervalSec: 0, vision: { animationEnabled: true } });
  const thumb = await sharp(doubleFrameGif).jpeg().toBuffer();
  const one = await sharp(doubleFrameGif).gif().toBuffer();
  const url = 'https://gchat.qpic.cn/content?key=private-value';
  const send = (id: number) => f.deliver(message(id, { message: [
    { type: 'image', data: { url, file: 'secret.gif', summary: '[动画表情] 用户自定义内容' } },
  ] }));
  f.world.fetchBytes = async () => thumb;
  await send(601);
  assert.match(f.wakes()[0].text, /动图诊断 D1.*JPEG.*原图 1 帧.*下载内容为静图/);
  const quoted = await f.world.resolveQuoted(601, f.world.ensureConv('group', 12345));
  assert.match(quoted.text, /动图诊断 D2.*引用.*JPEG.*静图/);
  f.world.fetchBytes = async () => one;
  await send(602);
  assert.match(f.wakes().at(-1).text, /GIF.*文件只有一帧/);
  f.world.vision.extracting = 99;
  f.world.fetchBytes = async () => doubleFrameGif;
  await send(603);
  assert.match(f.wakes().at(-1).text, /原图 2 帧.*并发已满/);
  const reports = await f.world.webUi().invoke('sense', 'getAnimationDiagnostics', []);
  assert.deepEqual(reports.map((r: any) => r.id), [4, 3, 2, 1]);
  assert.doesNotMatch(JSON.stringify(reports), /secret|private-value|QQ:|用户自定义内容|https/);
});

test('动图未下载和不可见时在消息里说明原因，扩展页只保存最近 20 条', async t => {
  const f = fixture(t, 'passive', { inputMinIntervalSec: 0 });
  const api = f.world.webUi();
  const recent = () => api.invoke('sense', 'getAnimationDiagnostics', []);
  assert.ok(api.panels.find((p: any) => p.id === 'sense').getMethods.includes('getAnimationDiagnostics'));
  assert.deepEqual(await recent(), []);
  const send = (id: number, url?: string) => f.deliver(message(id, { message: [
    { type: 'image', data: { url, file: 'face.gif' } },
  ] }));
  const url = 'https://gchat.qpic.cn/content';
  t.mock.method(globalThis, 'fetch', async () => new Response('no', { status: 403 }));
  await send(701, url);
  assert.match(f.wakes().at(-1).text, /未提供画面.*帧数未知.*HTTP 403/);
  assert.equal(f.wakes().at(-1).blobs, undefined);
  f.world.host.modelFacts.accepts = () => false;
  await send(702, url);
  assert.match(f.wakes().at(-1).text, /主模型不接收图片/);
  for (let i = 703; i <= 723; i++) await send(i);
  const records = await recent();
  assert.equal(records.length, 20);
  assert.equal(records.at(-1).id, 4);
  assert.equal(records[0].outcome, '未提供');
  assert.match(f.wakes().at(-1).text, /动图诊断 D23.*未提供可用的图片地址/);
  assert.ok(f.wakes().at(-1).text.includes(records[0].text));
});

test('动图开关即时生效，内置 GIF 预览覆盖聊天、引用和转发，保留原图并按模型选格式', async t => {
  const f = fixture(t, 'passive', { asr: { mode: 'off' } });
  f.world.vision.ffmpeg = [];
  assert.equal(f.config.vision.enabled, false);
  assert.equal(f.config.vision.videoEnabled, false);
  const sticker = { type: 'sticker', data: { url: 'https://gchat.qpic.cn/test.jpg' } };
  f.world.fetchBytes = async () => doubleFrameGif;
  f.config.vision.animationEnabled = true;
  await f.deliver(message(60, { message: [sticker] }));
  const check = async (result: any, format: string) => {
    assert.match(result.text, /动图抽帧，共 2 帧.*左.*右/);
    assert.equal(result.blobs.length, 1);
    assert.equal(result.blobs[0].mime, 'image/' + format);
    const { data, info } = await sharp(result.blobs[0].bytes).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    assert.ok(info.width > info.height);
    assert.ok(data[0] < 10 && data.at(-1)! > 245, '左侧第一帧黑，右侧末帧白');
  };
  await check(f.wakes()[0], 'jpeg');
  assert.deepEqual(f.events.find(e => e.type === 'qq.animation').blobs[0].bytes, doubleFrameGif);
  f.world.host.modelFacts.accepts = (mime: string) => mime === 'image/png';
  const conv = f.world.ensureConv('group', 12345);
  await check(await f.world.resolveQuoted(60, conv), 'png');
  f.world.driver.getForwardMessages = async () => [{ sender: { nickname: '甲', user_id: 23456 }, content: [sticker] }];
  await f.world.lookupForward('animation', conv, 61);
  await check(f.events.find(e => e.type === 'qq.forward'), 'png');
  const reports = await f.world.webUi().invoke('sense', 'getAnimationDiagnostics', []);
  assert.deepEqual(reports.map((r: any) => r.source), ['转发', '引用', '聊天']);
  assert.ok(reports.every((r: any) => r.outcome === '全部画面' && /1 张拼图包含多个时间点/.test(r.text)));
  f.config.vision.animationEnabled = false;
  const still = await f.world.resolveQuoted(60, conv);
  assert.equal((await sharp(still.blobs[0].bytes).metadata()).width, 1);
});

test('辅助视觉和主动重看都能按顺序看动图，主模型已经收到拼图时直接复用', async t => {
  const f = fixture(t, 'passive', { inputMinIntervalSec: 0,
    vision: { enabled: true, animationEnabled: true } });
  const url = 'https://gchat.qpic.cn/anim';
  const requests: any[] = [];
  let downloads = 0;
  f.world.vision.resolveModel = () => ({ endpoint: 'https://vision.example', model: 'test', apiKey: 'test' });
  f.world.vision.fetchBytes = async () => { downloads++; return doubleFrameGif; };
  f.world.fetchBytes = async () => { downloads++; return doubleFrameGif; };
  t.mock.method(globalThis, 'fetch', async (_, init) => {
    requests.push(JSON.parse(init.body).messages[0].content);
    return Response.json({ choices: [{ message: { content: '黑色变为白色' } }] });
  });
  const send = async (id: number) => f.deliver(message(id, { message: [{ type: 'image', data: { url } }] }));
  await send(62);
  assert.equal(downloads, 1);
  const body = requests[0];
  assert.match(body[0].text, /共 2 帧.*动作和变化/);
  assert.equal(body[1].image_url.url, 'data:image/jpeg;base64,' + Buffer.from(f.wakes()[0].blobs[0].bytes).toString('base64'));
  f.world.vision.seen.clear();
  f.world.host.modelFacts.accepts = () => false;
  await send(63);
  assert.equal(f.wakes().length, 2);
  assert.match(f.wakes().at(-1).text, /黑色变为白色/);
  assert.match(f.wakes().at(-1).text, /动图诊断 D2.*辅助视觉.*GIF.*共 2 帧/);
  assert.doesNotMatch(f.wakes().at(-1).text, /逐格比较/);
  assert.deepEqual(requests[1], body);
  assert.equal(await f.world.vision.viewImage(url), '黑色变为白色');
  assert.deepEqual(requests[2], body);
  f.world.vision.ffmpeg = ['qq-final-no-such-ffmpeg-binary'];
  await f.world.vision.viewImage(url);
  assert.deepEqual(requests[3], body);
  const view = f.world.tools().find((tool: any) => tool.name === 'qq_view_image');
  const rechecked = await view.handler({}, {});
  assert.match(rechecked, /动图诊断 D3.*重看.*辅助视觉.*GIF.*内置解码.*共 2 帧/);
  const records = await f.world.webUi().invoke('sense', 'getAnimationDiagnostics', []);
  assert.ok(rechecked.includes(records[0].text));
  assert.doesNotMatch(JSON.stringify(records), /黑色变为白色|example|qpic/);
});

// 原等距采样只会看到第 1、7、13、19、25、31 帧，正好错过第 14～18 帧的红色画面。
async function flashGif() {
  const raw = Buffer.concat(Array.from({ length: 31 }, (_, i) => {
    const pixels = Buffer.alloc(96 * 64 * 3, 20 + i * 6);
    if (i >= 13 && i <= 17) pixels.fill(Buffer.from([255, 0, 0]));
    return pixels;
  }));
  return sharp(raw, { raw: { width: 96, height: 31 * 64, channels: 3, pageHeight: 64 } })
    .gif({ delay: Array(31).fill(100), keepDuplicateFrames: true }).toBuffer();
}

test('无 FFmpeg 时关键帧捕捉短暂变化，完整模式按序交付所有 31 帧，超出上限时明确标注', async t => {
  const f = fixture(t, 'passive', { inputMinIntervalSec: 0,
    vision: { animationEnabled: true } });
  f.world.vision.ffmpeg = [];
  const gif = await flashGif();
  const sticker = { type: 'sticker', data: { url: 'https://gchat.qpic.cn/sample.jpg' } };
  f.world.fetchBytes = async () => gif;
  const sample = async (bytes: Buffer, n: number) => {
    const { data, info } = await sharp(bytes).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const cols = n === 4 ? 2 : Math.min(3, n);
    return Array.from({ length: n }, (_, i) => {
      const x = Math.floor(info.width * (i % cols + 0.5) / cols);
      const y = Math.floor(info.height * (Math.floor(i / cols) + 0.5) / Math.ceil(n / cols));
      const start = (y * info.width + x) * info.channels;
      return [...data.subarray(start, start + 3)];
    });
  };
  const red = ([r, g, b]: number[]) => r > 220 && g < 30 && b < 30;
  await f.deliver(message(410, { message: [sticker] }));
  const preview = f.wakes()[0];
  assert.equal(preview.blobs.length, 1);
  assert.match(preview.text, /共 6 帧.*原图 31 帧.*关键帧/);
  const keys = await sample(preview.blobs[0].bytes, 6);
  assert.ok(keys.some(red), '关键帧应包含闪过的红色画面');
  assert.ok(keys[0][0] < 25 && keys[5][0] >= 195);
  f.config.vision.animationMode = 'full';
  await f.deliver(message(411, { message: [sticker] }));
  const full = f.wakes().at(-1);
  assert.match(full.text, /共 31 帧.*全部画面.*6 张拼图/);
  assert.equal(full.blobs.length, 6);
  const pixels = (await Promise.all(full.blobs.map((b: any, i: number) => sample(b.bytes, i < 5 ? 6 : 1)))).flat();
  assert.deepEqual(pixels.flatMap((p, i) => red(p) ? [i + 1] : []), [14, 15, 16, 17, 18]);
  assert.ok(pixels.every((p, i) => red(p) || Math.abs(p[0] - (20 + 6 * i)) < 7));
  const conv = f.world.ensureConv('group', 12345);
  const quoted = await f.world.resolveQuoted(411, conv);
  assert.deepEqual(quoted.blobs.map((b: any) => b.bytes), full.blobs.map((b: any) => b.bytes));
  f.config.vision.animationMaxFrames = 10;
  f.config.vision.animationFramesPerSheet = 4;
  f.world.driver.getForwardMessages = async () => [{ sender: { nickname: '甲', user_id: 23456 }, content: [sticker] }];
  await f.world.lookupForward('flash', conv, 412);
  const forward = f.events.find(e => e.type === 'qq.forward');
  assert.match(forward.text, /共 10 帧.*原图 31 帧.*超过上限.*关键帧/);
  assert.equal(forward.blobs.length, 3);
  const records = await f.world.webUi().invoke('sense', 'getAnimationDiagnostics', []);
  assert.deepEqual(records.map((r: any) => r.outcome), ['关键帧', '全部画面', '全部画面', '关键帧']);
  assert.ok(forward.text.includes(records[0].text));
  assert.ok(full.text.includes(records[2].text));
  assert.ok(preview.text.includes(records[3].text));
  assert.equal(new Set(forward.blobs.map((b: any) => b.name)).size, 3);
  assert.deepEqual(f.events.find(e => e.type === 'qq.animation').blobs[0].bytes, gif);
});

test('辅助视觉、转发、主动重看在一次模型请求中按序附带全部动图拼图', async t => {
  const f = fixture(t, 'passive', {
    vision: { enabled: true, animationEnabled: true, animationMode: 'full', animationFramesPerSheet: 8 } });
  f.world.vision.ffmpeg = [];
  const gif = await flashGif();
  const url = 'https://gchat.qpic.cn/flash';
  const requests: any[] = [];
  f.world.fetchBytes = f.world.vision.fetchBytes = async () => gif;
  f.world.vision.resolveModel = () => ({ endpoint: 'https://vision.example', model: 'test', apiKey: 'test' });
  t.mock.method(globalThis, 'fetch', async (_, init) => {
    requests.push(JSON.parse(init.body).messages[0].content);
    return Response.json({ choices: [{ message: { content: '出现红色' } }] });
  });
  const image = { type: 'image', data: { url } };
  await f.deliver(message(413, { message: [image] }));
  assert.equal(requests.length, 1);
  const initial = requests[0];
  assert.match(initial[0].text, /共 31 帧.*4 张拼图/);
  assert.equal(initial.length, 5);
  assert.deepEqual(initial.slice(1).map((i: any) => i.image_url.url),
    f.wakes()[0].blobs.map((b: any) => 'data:image/jpeg;base64,' + b.bytes.toString('base64')));
  await f.world.vision.viewImage(url);
  assert.deepEqual(requests[1], initial);
  f.world.host.modelFacts.accepts = () => false;
  f.world.driver.getForwardMessages = async () => [{ content: [image] }];
  await f.world.lookupForward('flash', f.world.ensureConv('group', 12345), 414);
  assert.equal(requests.length, 3);
  assert.deepEqual(requests[2], initial);
  assert.match(f.events.find(e => e.type === 'qq.forward').text, /出现红色/);
});

test('内置 GIF 解码依次合成透明局部帧，保留上一帧、复原与清背景后无残影', async t => {
  const f = fixture(t, 'passive', { vision: { animationEnabled: true, animationMode: 'full' } });
  f.world.vision.ffmpeg = [];
  // 4×1 透明画布，每帧只写一个新像素。第 2 帧复原，第 3 帧清背景。
  const delta = Buffer.from('47494638396104000100810000ffffffff000000ff000000ff' +
    '21f904050a0000002c00000000010001000002024c0100' +
    '21f9040d0a0000002c0100000001000100000202540100' +
    '21f904090a0000002c02000000010001000002025c0100' +
    '21f904050a0000002c03000000010001000002025401003b', 'hex');
  const sheet = await f.world.vision.previewAnimation(delta, 'image/png');
  assert.match(sheet.hint, /共 4 帧.*已包含全部画面/);
  const { data, info } = await sharp(sheet.images[0]).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const pixels = Array.from({ length: 4 }, (_, i) => [40, 120, 200, 280].map(x => {
    const offset = ((Math.floor(i / 2) * 324 + 160) * info.width + i % 2 * 324 + x) * 3;
    return data.toString('hex', offset, offset + 3);
  }));
  const white = 'ffffff', red = 'ff0000', green = '00ff00', blue = '0000ff';
  assert.deepEqual(pixels, [
    [red, white, white, white], [red, green, white, white],
    [red, white, blue, white], [red, white, white, green],
  ]);
});

test('长 GIF 的关键帧跨批读取，保留首尾和正确的时间顺序', async t => {
  const f = fixture(t, 'passive', { vision: { animationEnabled: true } });
  f.world.vision.ffmpeg = [];
  const raw = Buffer.concat(Array.from({ length: 91 }, (_, i) => Buffer.alloc(16 * 16 * 3, 2 * i)));
  const gif = await sharp(raw, { raw: { width: 16, height: 16 * 91, channels: 3, pageHeight: 16 } })
    .gif({ delay: Array(91).fill(80), interFrameMaxError: 0, interPaletteMaxError: 0, keepDuplicateFrames: true }).toBuffer();
  assert.equal((await sharp(gif).metadata()).pages, 91);
  const sheet = await f.world.vision.previewAnimation(gif, 'image/png');
  assert.match(sheet.hint, /共 6 帧.*原图 91 帧/);
  const { data, info } = await sharp(sheet.images[0]).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < 6; i++) {
    const offset = ((Math.floor(i / 3) * 324 + 160) * info.width + i % 3 * 324 + 160) * 3;
    assert.ok(Math.abs(data[offset] - 36 * i) < 3, '跨批选帧 ' + i);
  }
  f.config.vision.animationFramesPerSheet = 2;
  const ends = await f.world.vision.previewAnimation(gif, 'image/png');
  const pair = await sharp(ends.images[0]).removeAlpha().raw().toBuffer();
  assert.equal(pair[0], 0);
  assert.equal(pair.at(-1), 180);
});

test('GIF 两种解码方式均不可用时保留原件和静态首帧，诊断不泄露内部错误', async t => {
  const f = fixture(t, 'passive', { vision: { animationEnabled: true } });
  f.world.vision.ffmpeg = ['qq-final-no-such-ffmpeg-binary'];
  f.world.fetchBytes = async () => doubleFrameGif;
  const fail = t.mock.method(sharp.prototype, 'timeout', () => { throw new Error('private-libvips-detail'); });
  await f.deliver(message(636, { message: [{ type: 'image', data: { url: 'https://example.com/a' } }] }));
  fail.mock.restore();
  const result = f.wakes()[0];
  assert.match(result.text, /内置解码失败.*仅提供静态预览.*找不到可用的 FFmpeg/);
  assert.doesNotMatch(result.text, /private-libvips-detail|qq-final-no-such-ffmpeg/);
  assert.equal((await sharp(result.blobs[0].bytes).metadata()).width, 1);
  assert.deepEqual(f.events.find(e => e.type === 'qq.animation').blobs[0].bytes, doubleFrameGif);
});

test('指定 FFmpeg 不存在或无法解码时直接降级 sharp，聊天、引用和辅助视觉保留多帧', async t => {
  const gif = await flashGif();
  for (const bin of ['qq-final-no-such-ffmpeg-binary', process.execPath]) {
    const f = fixture(t, 'passive', { asr: { ffmpegPath: '  ' + bin + '  ' },
      vision: { animationEnabled: true, animationMode: 'full', enabled: true } });
    f.world.fetchBytes = async () => gif;
    let count = 0;
    f.world.vision.describe = async (preview: any) => { count = preview.images.length; return '出现红色'; };
    await f.deliver(message(638, { message: [{ type: 'image', data: { url: 'https://example.com/test.gif' } }] }));
    const result = f.wakes()[0];
    assert.match(result.text, /FFmpeg.*已改用内置解码（sharp）.*共 31 帧.*6 张拼图/);
    assert.ok(!result.text.includes(bin));
    assert.equal(result.blobs.length, 6);
    assert.equal(count, 6);
    const quoted = await f.world.resolveQuoted(638, f.world.ensureConv('group', 12345));
    assert.match(quoted.text, /已改用内置解码（sharp）/);
    assert.deepEqual(quoted.blobs.map((b: any) => b.bytes), result.blobs.map((b: any) => b.bytes));
  }
});

test('留空路径时内置 GIF 解码失败可改用自动发现的 FFmpeg', { skip: !process.env.QQ_TEST_FFMPEG }, async t => {
  const f = fixture(t, 'passive', { asr: { ffmpegPath: '  ' }, vision: { animationEnabled: true } });
  f.world.vision.ffmpeg = [process.env.QQ_TEST_FFMPEG];
  const gif = await flashGif();
  f.world.fetchBytes = async () => gif;
  const fail = t.mock.method(sharp.prototype, 'timeout', () => { throw new Error('模拟内置解码失败'); });
  await f.deliver(message(639, { message: [{ type: 'image', data: { url: 'https://example.com/fallback' } }] }));
  fail.mock.restore();
  const result = f.wakes()[0];
  assert.match(result.text, /GIF.*内置解码失败，已用 FFmpeg.*共 6 帧.*原图 31 帧/);
  assert.equal(result.blobs.length, 1);
});

test('指定真实 FFmpeg 时优先使用它抽取 GIF 关键帧，并继续支持 APNG 和动态 WebP', { skip: !process.env.QQ_TEST_FFMPEG }, async t => {
  const { spawnSync } = await import('node:child_process');
  const bin = process.env.QQ_TEST_FFMPEG!;
  const f = fixture(t, 'passive', { asr: { ffmpegPath: bin }, vision: { animationEnabled: true } });
  assert.equal(f.world.vision.ffmpeg[0], bin);
  const raw = Buffer.concat(Array.from({length: 11}, (_, i) => Buffer.alloc(16 * 16 * 3, 22 * i)));
  const gif = await sharp(raw, { raw: { width: 16, height: 16 * 11, channels: 3, pageHeight: 16 } })
    .gif({ delay: Array(11).fill(80) }).toBuffer();
  const builtin = t.mock.method(sharp.prototype, 'timeout');
  f.world.fetchBytes = async () => gif;
  await f.deliver(message(637, { message: [{ type: 'image', data: { url: 'https://example.com/fallback' } }] }));
  assert.equal(builtin.mock.callCount(), 0);
  builtin.mock.restore();
  const result = f.wakes()[0];
  assert.match(result.text, /GIF · FFmpeg · 动图抽帧，共 6 帧/);
  const {data, info} = await sharp(result.blobs[0].bytes).removeAlpha().raw().toBuffer({resolveWithObject: true});
  for (let i = 0; i < 6; i++) {
    const x = Math.floor(info.width * (i % 3 + 0.5) / 3);
    const y = Math.floor(info.height * (Math.floor(i / 3) + 0.5) / 2);
    assert.ok(Math.abs(data[(y * info.width + x) * 3] - 44 * i) < 10, '抽帧顺序 ' + i);
  }
  const apng = spawnSync(bin, ['-v', 'error', '-f', 'gif', '-i', 'pipe:0', '-f', 'apng', 'pipe:1'],
    { input: doubleFrameGif, windowsHide: true });
  assert.equal(apng.status, 0, apng.stderr.toString());
  assert.match((await f.world.vision.previewAnimation(apng.stdout)).hint, /共 2 帧/);
  const webp = await sharp(doubleFrameGif, { animated: true }).webp().toBuffer();
  const supportsWebp = spawnSync(bin, ['-hide_banner', '-demuxers'], { windowsHide: true }).stdout.includes('webp_anim');
  const preview = await f.world.vision.previewAnimation(webp);
  if (supportsWebp) assert.match(preview.hint, /共 2 帧/);
  else assert.equal(preview, null);
  assert.equal(await f.world.vision.previewAnimation(await sharp(doubleFrameGif).gif().toBuffer()), null);
});

function voiceWav(sample = 1) {
  const wav = Buffer.alloc(364);
  wav.write('RIFF'); wav.writeUInt32LE(wav.length - 8, 4); wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(16000, 24); wav.writeUInt32LE(32000, 28);
  wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36);
  wav.writeUInt32LE(wav.length - 44, 40); wav.writeInt16LE(sample, 44);
  return wav;
}

function voiceFixture(t: TestContext, patch = {}) {
  const f = fixture(t, 'passive', {
    sendIntervalMs: 0,
    voice: { ...QQ_DEFAULTS.voice, enabled: true, provider: 'local', voiceBaseUrl: 'http://127.0.0.1:9880',
      voiceExtraTts: '{"emotion":"默认","speed":1.1}', ...patch },
  });
  const dir = join(f.world.dataDir, 'voices');
  mkdirSync(dir);
  const calls: any[] = [];
  f.world.driver.connected = true;
  f.world.driver.callApi = async (action: string, params: any) => {
    calls.push({ action, ...params });
    return { message_id: 100 + calls.length };
  };
  const tool = f.world.tools().find((x: any) => x.name === 'qq_send');
  const send = (args: any) => tool.handler({ to: 'group:12345', ...args }, { role: 'main' });
  return { ...f, dir, calls, send, tool };
}

test('qq_send 参数的类型声明适用于要求显式 type 的函数接口', t => {
  const { tool } = voiceFixture(t);
  const schema = tool.parameters;
  assert.deepEqual(schema.required, ['to']);
  assert.equal(schema.properties.voiceFile.type, 'string');
  assert.equal(schema.properties.voiceEmotion.type, 'string');
  assert.equal(schema.properties.voiceEmotions.type, 'array');
  assert.equal(schema.properties.voiceEmotions.items.type, 'string');
  assert.equal(schema.properties.reply_message_id.type, 'number');
  for (const [key, prop] of Object.entries<any>(schema.properties)) {
    assert.ok(['string','boolean','number','array'].includes(prop.type), key);
    assert.equal(prop.anyOf, undefined, key);
    if (prop.type === 'array') assert.equal(prop.items.type, 'string', key);
  }
});

test('qq_send 忽略空语音参数和引用占位 0，保留同会话正负编号校验', async t => {
  const f = voiceFixture(t);
  const fetch = t.mock.method(globalThis, 'fetch', async () => { throw Error('不应合成语音'); });
  const placeholders = { voice: false, voiceFile: '', voiceEmotion: '', voiceEmotions: [], reply_message_id: 0, at: [] };
  for (const to of ['group:12345', 'private:23456']) {
    for (const values of [placeholders, { voiceFile: '  ', voiceEmotion: [], voiceEmotions: null }, { voiceFile: null, voiceEmotion: null, voiceEmotions: ' ', reply_message_id: null }]) {
      const text = '普通文字' + f.calls.length;
      assert.match(await f.send({ to, text, ...values }), /已发送/);
      assert.deepEqual(f.calls.at(-1).message, [{ type: 'text', data: { text } }]);
    }
  }
  for (const id of [123, -234]) {
    f.world.knownMessages.set(String(id), { conv: 'group:12345', ts: Date.now() });
    await f.send({ ...placeholders, text: '引用' + id, reply_message_id: id });
    assert.equal(String(f.calls.at(-1).message.find((s: any) => s.type === 'reply').data.id), String(id));
    const count = f.calls.length;
    assert.match(await f.send({ ...placeholders, to: 'private:23456', text: '不能跨会话', reply_message_id: id }), /其他会话/);
    assert.equal(f.calls.length, count);
  }
  await f.send({ ...placeholders, text: '#-234 文本引用' });
  assert.equal(String(f.calls.at(-1).message.find((s: any) => s.type === 'reply').data.id), '-234');
  assert.equal(fetch.mock.calls.length, 0);
});

test('预制语音允许纯 WAV，引用和 @ 随文字另发，不走 TTS，按音频内容去重', async t => {
  const f = voiceFixture(t);
  const request = t.mock.method(globalThis, 'fetch', async () => { throw Error('unexpected TTS'); });
  const path = join(f.dir, '打招呼.wav');
  writeFileSync(path, voiceWav());
  assert.deepEqual(f.tool.parameters.required, ['to']);
  assert.match(await f.send({ voiceFile: '打招呼.wav' }), /发送语音 1 段/);
  assert.deepEqual(f.calls[0].message, [{ type: 'record', data: { file: 'base64://' + voiceWav().toString('base64') } }]);
  await f.send({ voiceFile: pathToFileURL(path).href });
  assert.equal(f.calls.length, 1);
  writeFileSync(path, voiceWav(2));
  await f.send({ voiceFile: path, voice: true });
  assert.equal(f.calls.length, 2);
  await f.send({ voiceFile: pathToFileURL(path).href, text: '这是刚才那句', reply_message_id: 101, at: ['23456'] });
  assert.deepEqual(f.calls.map(c => c.action), Array(4).fill('send_msg'));
  assert.deepEqual(f.calls[2].message.map((s: any) => s.type), ['record']);
  assert.deepEqual(f.calls[3].message.map((s: any) => s.type).sort(), ['at','reply','text']);
  assert.equal(request.mock.calls.length, 0);
});

test('识别 Cortico WAV 附件和内联音频，拒绝伪造、越界、错类型及超限文件', async t => {
  const f = voiceFixture(t);
  f.world.host.blob = (handle: string) => ({
    'log:voice': { mime: 'audio/wav', bytes: voiceWav() },
    'mem:voice': { mime: 'audio/x-wav', bytes: voiceWav(2) },
    'log:other': { mime: 'image/jpeg', bytes: voiceWav() },
  } as any)[handle];
  const outside = join(f.world.dataDir, 'export');
  mkdirSync(outside);
  writeFileSync(join(outside, 'private.wav'), voiceWav());
  symlinkSync(outside, join(f.dir, 'link'), process.platform === 'win32' ? 'junction' : 'dir');
  writeFileSync(join(f.dir, 'bad.wav'), 'RIFFxxxxWAVE');
  writeFileSync(join(f.dir, 'big.wav'), Buffer.alloc(16 * 1024 * 1024 + 1));
  for (const voiceFile of ['../export/private.wav', 'link/private.wav', 'bad.wav', 'big.wav', 'log:other',
    'log:missing', 'base64://YWJj', 'https://example.org/audio.wav', 'file://other/sound.wav', 'C:secrets.wav']) {
    const result = await f.send({ voiceFile, text: '失败不要发出文字' });
    assert.equal(result.failed, true, voiceFile);
  }
  assert.equal(f.calls.length, 0);
  f.world.config.voice.voiceFileDir = '';
  await f.send({ to: 'private:23456', voiceFile: '[blob log:voice audio/wav line-1.wav]' });
  await f.send({ voiceFile: 'mem:voice' });
  await f.send({ voiceFile: 'base64://' + voiceWav(3).toString('base64') });
  assert.equal(f.calls[0].user_id, 23456);
  assert.deepEqual(f.calls.map(c => c.message[0].data.file), [1,2,3].map(i => 'base64://' + voiceWav(i).toString('base64')));
});

test('普通语音失败默认阻止原稿发送，明确选择后才回退文字', async t => {
  const f = voiceFixture(t);
  let status = 503;
  const requests: string[] = [];
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    requests.push(String(url));
    if (init.method === 'GET') return new Response(null, { status });
    return Response.json({ error: 'not an audio' });
  });
  const args = { text: '原始语音稿', voice: true };
  for (const extra of [{ at: [23456] }, { reply_message_id: 22 }]) {
    assert.equal((await f.send({ ...args, ...extra })).failed, true);
  }
  const blocked = await f.send(args);
  assert.equal(blocked.failed, true);
  assert.match(blocked.text, /未就绪.*重写/);
  assert.equal(requests.length, 1);
  status = 404;
  assert.match((await f.send(args)).text, /合成失败/);
  assert.equal(f.calls.length, 0);
  f.world.config.voice.ttsFailure = 'text';
  assert.match(await f.send(args), /回退文字/);
  assert.deepEqual(f.calls[0].message, [{ type: 'text', data: { text: args.text } }]);
  f.world.config.voice.enabled = false;
  assert.equal((await f.send({ voice: true, text: '不应发送' })).failed, true);
  assert.equal(f.calls.length, 1);
});

test('协议端明确拒绝语音时，只有启用回退才会尝试发文字', async t => {
  const f = voiceFixture(t);
  t.mock.method(globalThis, 'fetch', async (_, init) => init.method === 'GET'
    ? new Response('{}') : new Response(voiceWav(1), { headers: { 'Content-Type': 'audio/wav' } }));
  const types: string[] = [];
  f.world.driver.callApi = async (_: string, params: any) => {
    const type = params.message[0].type;
    types.push(type);
    if (type === 'record') throw new Error('[OneBot API 失败] action=send_msg retcode=100');
    return { message_id: 755 };
  };
  const args = { text: '发给朋友', voice: true };
  assert.equal((await f.send(args)).failed, true);
  assert.deepEqual(types, ['record']);
  f.config.voice.ttsFailure = 'text';
  assert.match(await f.send(args), /协议端拒绝了语音.*回退文字/);
  assert.deepEqual(types, ['record', 'record', 'text']);
});

test('语音发送结果不明时即使已选回退也不重复发送', async t => {
  const f = voiceFixture(t, { ttsFailure: 'text' });
  t.mock.method(globalThis, 'fetch', async (_, init) => init.method === 'GET'
    ? new Response('{}') : new Response(voiceWav(1), { headers: { 'Content-Type': 'audio/wav' } }));
  const types: string[] = [];
  f.world.driver.callApi = async (_: string, params: any) => {
    types.push(params.message[0].type);
    throw new Error('timeout');
  };
  const res = await f.send({ text: '不要重发', voice: true });
  assert.equal(res.failed, true);
  assert.match(res.text, /未补发/);
  assert.deepEqual(types, ['record']);
});

test('voiceEmotion 单次覆盖和逐句合成均保留全局参数，下一次语音恢复默认情绪', async t => {
  const f = voiceFixture(t);
  const requests: any[] = [];
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    if (init?.method === 'GET') return new Response('{}');
    requests.push({ url, ...JSON.parse(init.body) });
    return new Response(voiceWav(requests.length), {headers:{'Content-Type':'audio/wav'}});
  });
  await f.send({ text: '你好', voiceEmotion: ' 开心 ', voiceEmotions: [] });
  await f.send({ text: '你好', voice: true, voiceEmotion: '害羞' });
  await f.send({ text: '早上好……\n吃饭了吗？', voiceEmotion: ['温柔', '关心'] });
  await f.send({ text: '在吗？回来了！', voiceEmotion: '', voiceEmotions: ['疑问', '开心'] });
  await f.send({ text: '晚安', voice: true });
  assert.deepEqual(requests.map(x => x.emotion), ['开心','害羞','温柔','关心','疑问','开心','默认']);
  assert.deepEqual(requests.map(x => x.input), ['你好','你好','早上好……','吃饭了吗？','在吗？','回来了！','晚安']);
  assert.ok(requests.every(r => r.speed === 1.1 && r.url === 'http://127.0.0.1:9880/audio/speech'));
  assert.equal(f.calls.length, 7);
  assert.ok(f.calls.every(c => c.message.length === 1 && c.message[0].type === 'record'));
});

test('无效情绪、语音开关、非监听群、合成半途失败均不发送', async t => {
  const f = voiceFixture(t);
  const request = t.mock.method(globalThis, 'fetch', async () => request.mock.calls.length
    ? new Response('', { status: 500 }) : new Response(voiceWav()));
  for (const args of [{voiceEmotion: ['']}, {voiceFile: 12}, {voiceEmotion: { model: 'bad' }},
    {voiceEmotions:'甲'}, {voiceEmotions:['甲'],voiceEmotion:'乙'}, {voiceEmotions:['甲'],voiceFile:'a.wav'},
    {voiceEmotions:['甲','乙']}, {voiceEmotions:['甲'],voice:false}, {voiceEmotions:['甲'.repeat(65)]},
    {voiceEmotion: ['甲','乙']}, {voiceFile:'a.wav',voiceEmotion:'乙'}, {voice:false,voiceEmotion:'甲'}]) {
    assert.equal((await f.send({text:'一句',...args})).failed, true);
  }
  await f.send({to:'group:99999',text:'不发',voiceEmotion:'甲'});
  f.world.config.voice.enabled = false;
  await f.send({text:'不发',voiceEmotion:'甲'});
  f.world.config.voice.enabled = true;
  f.world.config.voice.tts = false;
  await f.send({voiceFile:'base64://' + voiceWav().toString('base64')});
  f.world.config.voice.tts = true;
  f.world.config.voice.provider = 'native';
  await f.send({text:'不发',voiceEmotion:'甲'});
  f.world.config.voice.provider = 'local';
  assert.equal(request.mock.calls.length, 0);
  const failed = await f.send({text:'一。二。',voiceEmotion:['甲','乙']});
  assert.equal(request.mock.calls.length, 2);
  assert.equal(failed.failed, true);
  assert.equal(f.calls.length, 0);
});

test('语音条和文字共同受群聊限速约束，协议端拒绝语音时不单发文字', async t => {
  const f = voiceFixture(t);
  const args = {voiceFile:'base64://' + voiceWav().toString('base64'), text:'附加文字'};
  f.world.config.groupSpeak.maxPerWindow = 1;
  assert.equal((await f.send(args)).failed, true);
  assert.equal(f.calls.length, 0);
  f.world.config.groupSpeak.maxPerWindow = 5;
  f.world.driver.callApi = async (_: string, params: any) => {
    f.calls.push(params);
    throw Error('timeout');
  };
  assert.equal((await f.send(args)).failed, true);
  assert.deepEqual(f.calls.map(c => c.message[0].type), ['record']);
});

test('custom 逐句合成时仍带鉴权，发送前重新核对监听范围', async t => {
  const f = voiceFixture(t, { provider: 'custom' });
  f.world.resolveSecret = () => 'test-secret';
  const requests: any[] = [];
  t.mock.method(globalThis, 'fetch', async (_url, init) => {
    requests.push(init);
    f.world.config.groups = [];
    return new Response(voiceWav());
  });
  const result = await f.send({text:'没发出的消息', voiceEmotion:'期待'});
  assert.equal(requests[0].headers.Authorization, 'Bearer test-secret');
  assert.equal(JSON.parse(requests[0].body).emotion, '期待');
  assert.equal(result.failed, true);
  assert.equal(f.calls.length, 0);
});

test('Breeze 使用音色路径和密钥头；缺少密钥时报告变量名并在发送前返回', async t => {
  const f = fixture(t);
  const cfg = { ...f.world.voiceRuntime(), provider: 'breeze', voiceBaseUrl: 'https://example.com/v1/',
    voiceVoice: '声音 1', voiceApiKeySecret: 'TEST_VOICE_SECRET', voiceApiKey: 'test-only' };
  const warnings: string[] = [];
  const log = { info() {}, warn: (msg: string) => { warnings.push(msg); } };
  const request = t.mock.method(globalThis, 'fetch', async (url, init) => {
    const endpoint = new URL(url);
    assert.equal(endpoint.pathname, '/v1/text-to-speech/' + encodeURIComponent(cfg.voiceVoice));
    assert.equal(endpoint.search, '?output_format=mp3&delivery=sync');
    assert.equal(init.method, 'POST');
    assert.equal(init.headers['xi-api-key'], cfg.voiceApiKey);
    assert.equal(init.headers.Authorization, undefined);
    assert.deepEqual(JSON.parse(init.body), { text: '测试' });
    return new Response('ID3', { headers: { 'content-type': 'audio/mpeg' } });
  });
  const ctx = { cfg, log, text: '测试', address: 'private:23456', driver: f.world.driver };
  const record = await getVoiceProvider('breeze').synthesize(ctx);
  assert.equal(record?.data.file, 'base64://SUQz');
  cfg.voiceApiKey = '';
  for (const provider of ['breeze', 'custom']) {
    cfg.provider = provider;
    assert.equal(await getVoiceProvider(provider).synthesize(ctx), null);
    assert.match(warnings.at(-1)!, /TEST_VOICE_SECRET/);
  }
  assert.equal(request.mock.callCount(), 1);
  assert.doesNotMatch(warnings.join(' '), /test-only/);
});

test('朗读过滤装饰，保留数字区间、单位和方括号正文', () => {
  assert.equal(cleanForTts('😭 [旺柴] [表情包:a.gif] 你好 (´・ω・`)～'), '你好');
  assert.equal(cleanForTts('[重要] (API) （10mg） 9~12 点'), '[重要] (API) （10mg） 9到12 点');
});

test('群消息在历史、未读和断档补收前过滤，保留私聊', async t => {
  for (const mode of ['active', 'hybrid', 'passive', 'batch']) {
    const f = fixture(t, mode, { dropNoiseGroupText: true });
    await f.deliver(message(1, { message: '666' }));
    await f.world.deliverRecovered('group:12345', message(2, { message: '❤️' }), false);
    assert.equal(f.world.inbox.summary().total, 0);
    assert.equal(f.events.length, 0);
    assert.equal(f.world.groupHistory.get('group:12345')?.length ?? 0, 0);
    await f.deliver(message(3, { message_type: 'private', group_id: undefined, message: '666' }));
    assert.equal(f.events.length + f.world.inbox.summary().total, 1);
  }
});

test('空间轮询静默建立基线、排除本人、与推送及重启去重，遵守配额和收件箱模式', async t => {
  for (const mode of ['passive', 'active', 'hybrid', 'batch']) {
    const qzone = structuredClone(QQ_DEFAULTS.qzone);
    qzone.enabled = true;
    Object.assign(qzone.autoReplyComments, { enabled: true, pollEnabled: true, cooldownSec: 0, dailyQuota: 1 });
    const f = fixture(t, mode, { qzone });
    const comments = [{ comment_id: 0, uin: 12345, content: '历史' }];
    f.world.driver.callApi = async (action: string, params: any) => {
      if (action === 'get_qzone_msg_list') return { msglist: [{ tid: 'a' }] };
      assert.equal(action, 'get_qzone_msg_detail');
      assert.equal(params.target_uin, 10001);
      return { tid: 'a', comments };
    };
    f.world.initQzone();
    await f.world.qzone.pollComments();
    assert.equal(f.events.length + f.world.inbox.summary().total, 0);
    comments.push({ comment_id: 1, uin: 10001, content: '本人' }, { comment_id: 2, uin: 23456, content: '新评论' });
    await f.world.qzone.pollComments();
    f.world.qzone.onEvent({ type: 'qq.message.comment.new', data: { tid: 'a', commentId: 2 } });
    f.world.qzone.stop();
    f.world.initQzone();
    comments.push({ comment_id: 3, uin: 23456, content: '新评论2' });
    await f.world.qzone.pollComments();
    assert.equal(f.events.filter(e => e.type === 'qq.qzone.reply').length, mode === 'passive' ? 1 : 0);
    assert.equal(f.events.filter(e => e.type === 'qq.qzone.comment').length, mode === 'passive' ? 2 : 0);
    assert.equal(f.world.inbox.summary().total, mode === 'passive' ? 0 : 2);
  }
});

test('@全体正文单独起行，保留已有换行和空正文', async t => {
  const f = fixture(t, 'passive', { admin: { ...QQ_DEFAULTS.admin, enabled: true, allowSelf: true }, groupSpeak: { enabled: false } });
  const calls: any[] = [];
  f.world.driver.callApi = async (_: string, params: any) => calls.push(params.message);
  for (const text of ['公告', '\n公告', '\r\n公告', '\r公告', '']) {
    await f.world.tools().find((x: any) => x.name === 'qq_admin').handler({ action: 'at_all', group: 12345, text }, { role: 'group:12345' });
  }
  assert.deepEqual(calls.map(m => m[1].data.text), ['\n公告', '\n公告', '\r\n公告', '\r公告', '']);
});

test('视频群白名单在下载前和回传前均生效，错误输入不会放行', async t => {
  const f = fixture(t, 'passive', { autoVideoLink: true, videoLinkGroups: '67890', groups: [12345, 67890] });
  let downloads = 0, sends = 0;
  f.world.driver.callApi = async () => { sends++; };
  f.world.fetchVideo = async (_: string, _bins: string[], _signal: AbortSignal, send: Function) => {
    downloads++;
    f.world.config.videoLinkGroups = '12345';
    await send('file.mp4', Buffer.from('video'));
  };
  const ev = message(1, { message: [{type:'text', data:{text:'https://b23.tv/abc'}}] });
  await f.world.autoVideo(12345, ev);
  f.world.config.videoLinkGroups = 'invalid';
  await f.world.autoVideo(12345, ev);
  assert.equal(downloads, 0);
  f.world.config.videoLinkGroups = '12345, 67890';
  await f.world.autoVideo(67890, { ...ev, group_id: 67890 });
  assert.equal(downloads, 1);
  assert.equal(sends, 0);
});

test('自动视频限监听群和实时消息，明确拒绝才回退群文件，超时不重发', async t => {
  for (const reason of ['成功', '[OneBot API 失败] action=send_group_msg retcode=100', 'timeout', 'paused']) {
    const f = fixture(t, 'passive', { autoVideoLink: true, mode: 'reverse', wsHost: '127.0.0.1' });
    const calls: string[] = [];
    let count = 0;
    f.world.fetchVideo = async (_: string, _bins: string[], _signal: AbortSignal, send: Function) => {
      count++;
      if (reason === 'paused') f.world.host.isPaused = () => true;
      await send('file.mp4', Buffer.from('sample'));
    };
    f.world.driver.callApi = async (action: string) => {
      calls.push(action);
      if (action === 'send_group_msg' && reason !== '成功') throw new Error(reason);
    };
    const ev = message(1, { message: [{ type: 'text', data: { text: 'https://b23.tv/abc' } }] });
    await f.deliver({ ...ev, group_id: 99999 });
    await f.deliver({ ...ev, user_id: 10001 });
    await f.deliver({ ...ev, post_type: 'message_sent' });
    assert.equal(count, 0);
    await f.deliver(ev);
    await f.deliver({ ...ev, message_id: 2 });
    assert.equal(count, 1);
    assert.deepEqual(calls, reason === 'paused' ? [] : reason.startsWith('[') ? ['send_group_msg', 'upload_group_file'] : ['send_group_msg']);
  }
});

test('发送侧按配置结束或继续回合，提示词和工具元数据一致', async t => {
  for (const setting of [undefined, true, false]) {
    const f = fixture(t, 'hybrid', { sendEndsTurn: setting });
    const tool = f.world.tools().find((v: any) => v.name === 'qq_send');
    assert.equal(tool.endsTurn, setting !== false);
    assert.match(tool.description, setting === false ? /继续当前任务/ : /结束本轮/);
    assert.match(f.world.envPromptVars()['qq.sendBehavior'], setting === false ? /继续本轮任务/ : /结束本轮/);
    const schema = await f.world.invoke('delivery', 'config', ['world:qqbot', '', false]);
    assert.equal(schema.values['worlds.qqbot.sendEndsTurn'], setting !== false);
  }
});

test('空间指定人、黑名单校验完整列表，公开发帖忽略名单', async t => {
  const qzone = { ...structuredClone(QQ_DEFAULTS.qzone), enabled: true, permission: 128, permissionUins: '12345，bad' };
  const f = fixture(t, 'passive', { qzone });
  const sent: any[] = [];
  f.world.driver.callApi = async (_: string, params: any) => { sent.push(params); return {}; };
  f.world.initQzone();
  const post = (opts: any) => f.world.qzone.post({ content: '测试', images: [], ...opts });
  assert.equal((await post({})).ok, false);
  assert.equal((await post({permission:16, permissionUins:''})).ok, false);
  assert.equal((await post({permission:17})).ok, false);
  assert.equal(sent.length, 0);
  for (const permission of [16, 128]) {
    assert.equal((await post({ permission, permissionUins:'12345，23456 12345' })).ok, true);
    assert.deepEqual(sent.at(-1).target_uins, [12345, 23456]);
    assert.equal(sent.at(-1).ugc_right, permission);
  }
  assert.equal((await post({ permission:1 })).ok, true);
  assert.ok(!('target_uins' in sent.at(-1)));
});

test('关闭语音消息转写仍可收到音频附件', async t => {
  const voice = { ...QQ_DEFAULTS.voice, enabled: true, asr:false, audioFallback:true };
  const f = fixture(t, 'passive', {voice});
  let decoded = false;
  f.world.decodeVoice = async () => { decoded = true; return new Uint8Array([1,2,3]); };
  await f.deliver(message(1, { message: [{type:'record', data:{url:'https://example.org/voice'}}] }));
  assert.equal(decoded, true);
});
