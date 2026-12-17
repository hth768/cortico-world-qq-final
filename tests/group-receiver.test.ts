import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { GroupReceiver } from '../src/group-receiver.ts';
import { QQInbox } from '../src/inbox.ts';
import { QQ_DEFAULTS } from '../src/config.ts';
const address = 'group:12345';
function fixture(patch = {}, file = '') {
  let now = 1000000, paused = false, allowed = true, fail = false;
  const inbox = new QQInbox(file, () => {}, () => now); inbox.load();
  const config = { ...structuredClone(QQ_DEFAULTS), receiveMode: 'batch' as const, batchMaxMessages: 3, idleWakeMinutes: 0, ...patch };
  const delivered: any[] = [];
  const receiver = new GroupReceiver(inbox, { config: () => config, now: () => now, paused: () => paused,
    allowed: () => allowed, enqueue: () => {}, log() {}, deliver: async (items,kind,valid,info) => {
      assert.ok(valid()); if (fail) throw new Error('host failure'); delivered.push({items,kind,info});
    } });
  const send = (id: number, wake = false, user = 23456) => receiver.accept({ post_type: 'message', message_type: 'group',
    message_id: id, self_id: 10001, user_id: user, group_id: 12345, message: [{type:'text',data:{text:String(id)}}] }, address, wake);
  return { receiver,inbox,config,delivered,send, advance: (ms:number) => { now += ms; },
    pause: (v:boolean) => {paused=v;}, allow:(v:boolean)=>{allowed=v;}, fail:(v:boolean)=>{fail=v;} };
}
test('默认满条即投，同群下一批到 15 秒投递，其他群独立计时', async t => {
  const f = fixture({ batchMaxMessages: 2 });
  t.after(() => f.receiver.stop());
  await f.send(1);
  await f.send(2);
  assert.deepEqual(f.delivered[0].items.map((i: any) => i.event.message_id), [1, 2]);
  await f.send(3);
  await f.send(4);
  for (const id of [5, 6]) {
    await f.receiver.accept({ post_type: 'message', message_type: 'group', group_id: 67890,
      self_id: 10001, message_id: id, user_id: 20001, message: String(id) }, 'group:67890', false);
  }
  assert.equal(f.delivered[1].items[0].address, 'group:67890');
  f.advance(14999);
  await f.receiver.flushReady();
  assert.equal(f.delivered.length, 2);
  f.advance(1);
  await f.receiver.flushReady();
  assert.deepEqual(f.delivered[2].items.map((i: any) => i.event.message_id), [3, 4]);
});

test('满条批次超过单次条数上限，剩余消息按投递间隔继续推送', async t => {
  const f = fixture({ batchMaxMessages: 3, inputMaxMessagesPerWindow: 2 });
  t.after(() => f.receiver.stop());
  await f.send(1); await f.send(2); await f.send(3);
  assert.equal(f.delivered[0].items.length, 2);
  f.advance(15000);
  await f.receiver.flushReady();
  assert.equal(f.delivered[1].items[0].event.message_id, 3);
  assert.equal(f.inbox.summary().total, 0);
});

test('批量接话后合并不同群友的跟进，继续接话不延长窗口，新唤醒可重新计时', async t => {
  const f = fixture({ followWindowMinutes: 1 });
  t.after(() => f.receiver.stop());
  await f.send(1); await f.send(2); await f.send(3);
  f.receiver.onBatchReply(address, 10001);
  f.advance(2000);
  await f.send(4, false, 50001);
  await f.send(5, false, 50002);
  assert.equal(f.delivered.length, 1);
  f.advance(13000);
  await f.receiver.flushReady();
  assert.equal(f.delivered[1].kind, 'follow');
  assert.deepEqual(f.delivered[1].items.map((i: any) => i.event.message_id), [4, 5]);
  f.receiver.onBatchReply(address, 10001);
  f.advance(45000);
  await f.send(6);
  assert.equal(f.inbox.pending(address)[0].delivery, 'batch');
  await f.send(7, true);
  assert.equal(f.delivered.at(-1).kind, 'wake');
  f.advance(15000);
  await f.send(8, false, 50003);
  assert.equal(f.delivered.at(-1).kind, 'follow');
});

test('同群间隔内有跟进和新的明确唤醒时，一次投递并重新开始接管', async t => {
  const f = fixture({ followWindowMinutes: 1 });
  t.after(() => f.receiver.stop());
  await f.send(1, true);
  f.advance(1000);
  await f.send(2, false, 50001);
  await f.send(3, true, 50002);
  f.advance(14000);
  await f.receiver.flushReady();
  assert.equal(f.delivered.length, 2);
  assert.equal(f.delivered[1].kind, 'wake');
  assert.deepEqual(f.delivered[1].items.map((i: any) => i.event.message_id), [2, 3]);
  f.advance(50000);
  await f.send(4);
  assert.equal(f.delivered.at(-1).kind, 'follow');
});

test('batch 上限/满后延迟/失败重试：仅成功后删除未读，不丢失或重复', async t => {
  const f=fixture({batchFullDelayMinutes:7});t.after(()=>f.receiver.stop());
  await f.send(1);await f.send(2);assert.equal(f.delivered.length,0);
  f.fail(true);await f.send(3);assert.equal(f.inbox.summary().total,3);
  f.advance(7*60000+1);await f.receiver.flushReady();assert.equal(f.delivered.length,0);
  f.fail(false);f.advance(5001);await f.receiver.flushReady();assert.equal(f.delivered.length,1);assert.equal(f.inbox.summary().total,0);
  await f.send(4);f.advance(30*60000+1);await f.receiver.flushReady();assert.equal(f.delivered.length,2);
  await f.receiver.flushReady();assert.equal(f.delivered.length,2);
});
test('batch 唤醒一次推完当前全部未读（跨发送者）', async t => {
  const f=fixture({wakeDebounceSeconds:3,wakeDebounceMaxMessages:3});t.after(()=>f.receiver.stop());
  await f.send(1,true);f.advance(2000);await f.send(2);await f.send(3,true,34567);
  f.advance(2000);await f.receiver.flushReady();assert.equal(f.delivered.length,0);
  await f.send(4);assert.equal(f.delivered.length,1);assert.equal(f.delivered[0].kind,'wake');
  assert.deepEqual(f.delivered[0].items.map((x:any)=>x.event.message_id),[1,2,3,4]);
});
test('暂停、主动查收、取消监听都阻止旧缓冲投递；手动读取后不重放', async t => {
  const f=fixture();t.after(()=>f.receiver.stop());await f.send(1);f.advance(600001);
  f.pause(true);await f.receiver.flushReady();assert.equal(f.inbox.summary().total,1);
  f.pause(false);(f.config as any).receiveMode='active';await f.receiver.flushReady();assert.equal(f.delivered.length,0);
  (f.config as any).receiveMode='batch';f.inbox.acknowledge(f.inbox.select(address,1)[0].id);await f.receiver.flushReady();assert.equal(f.delivered.length,0);
  await f.send(2);f.advance(600001);f.allow(false);await f.receiver.flushReady();assert.equal(f.delivered.length,0);assert.equal(f.inbox.summary().total,0);
});
test('批量缓冲随未读箱持久化，重启后按原时间投递', async t => {
  const dir=mkdtempSync(join(tmpdir(),'qq-receiver-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const file=join(dir,'inbox.json'),first=fixture({},file);await first.send(1);first.receiver.stop();
  const second=fixture({},file);t.after(()=>second.receiver.stop());second.advance(30*60000+1);await second.receiver.flushReady();
  assert.equal(second.delivered.length,1);assert.equal(second.delivered[0].items[0].event.message_id,1);
});
test('满员后滚动淘汰并重启，仍从首次攒满时起算', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'qq-batch-restart-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, 'inbox.json');
  const first = fixture({ batchMaxMessages: 2, batchFullDelayMinutes: 7 }, file);
  await first.send(1); await first.send(2);
  first.advance(6 * 60000);
  await first.send(3); await first.send(4);
  first.receiver.stop();
  const restored = fixture({ batchMaxMessages: 2, batchFullDelayMinutes: 7 }, file);
  t.after(() => restored.receiver.stop());
  restored.advance(7 * 60000 - 1);
  await restored.receiver.flushReady();
  assert.equal(restored.delivered.length, 0);
  restored.advance(1);
  await restored.receiver.flushReady();
  assert.deepEqual(restored.delivered[0].items.map((item: any) => item.event.message_id), [3, 4]);
});

test('临时接管固定窗口：follow 不续期，到期回未读，新唤醒重新计时', async t => {
  const f=fixture({receiveMode:'hybrid',followWindowMinutes:1});t.after(()=>f.receiver.stop());
  const until=()=> (f.receiver as any).takeovers.get(address);
  await f.send(1,true);assert.equal(f.delivered.at(-1).kind,'wake');
  const first=until();assert.equal(first,1060000);
  f.advance(30000);await f.send(2,false,34567);
  assert.equal(f.delivered.at(-1).kind,'follow');assert.equal(until(),first);
  f.advance(31000);await f.send(3,false,45678);
  assert.equal(f.delivered.length,2);assert.equal(until(),undefined);
  await f.send(4,true);assert.equal(f.delivered.at(-1).kind,'wake');
  assert.equal(until(),1121000);
});
test('接管中同一发送者的新唤醒独立成组，不被待投递 follow 吞掉', async t => {
  const f=fixture({receiveMode:'hybrid',followWindowMinutes:1,wakeDebounceSeconds:10,wakeDebounceMaxMessages:50,inputMinIntervalSec:0});
  t.after(()=>f.receiver.stop());
  const until=()=> (f.receiver as any).takeovers.get(address);
  await f.send(1,true,20001);f.advance(10000);await f.receiver.flushReady();
  assert.equal(f.delivered.at(-1).kind,'wake');const first=until();
  f.advance(1000);await f.send(2,false,20002);
  f.advance(1000);await f.send(3,true,20002);
  f.advance(11000);await f.receiver.flushReady();
  assert.equal(f.delivered.at(-1).kind,'wake');assert.ok(until()!>first!);
  assert.equal(until(),1083000);
});
test('batch 满后延迟为 0：达到上限立即投递，不丢弃', async t => {
  const f=fixture({batchMaxMessages:3,batchFullDelayMinutes:0,inputMinIntervalSec:0});t.after(()=>f.receiver.stop());
  await f.send(1);await f.send(2);assert.equal(f.delivered.length,0);
  await f.send(3); // 满 3 条立即推送，无需推进时间
  assert.equal(f.delivered.length,1);
  assert.deepEqual(f.delivered[0].items.map((i:any)=>i.event.message_id),[1,2,3]);
  assert.equal(f.delivered[0].info.dropped,0);
  assert.equal(f.inbox.summary().total,0);
  await f.send(4);await f.send(5);assert.equal(f.delivered.length,1);
  await f.send(6);
  assert.equal(f.delivered.length,2);
  assert.deepEqual(f.delivered[1].items.map((i:any)=>i.event.message_id),[4,5,6]);
  assert.equal(f.delivered[1].info.dropped,0);
});
test('临时接管窗口内的普通消息同样走防抖，不抢在防抖结束前投递', async t => {
  const f=fixture({receiveMode:'hybrid',followWindowMinutes:5,wakeDebounceSeconds:4,wakeDebounceMaxMessages:10,inputMinIntervalSec:0});
  t.after(()=>f.receiver.stop());
  await f.send(1,true);
  f.advance(4000);await f.receiver.flushReady();
  assert.equal(f.delivered.at(-1).kind,'wake');
  f.advance(1000);await f.send(2,false,34567); // 接管窗口内、另一个发送者的普通消息
  assert.equal(f.delivered.length,1,'防抖未满不得投递');
  await f.receiver.flushReady();assert.equal(f.delivered.length,1);
  f.advance(3999);await f.receiver.flushReady();assert.equal(f.delivered.length,1);
  f.advance(1);await f.receiver.flushReady();
  assert.equal(f.delivered.length,2);
  assert.equal(f.delivered.at(-1).kind,'follow');
  assert.deepEqual(f.delivered.at(-1).items.map((i:any)=>i.event.message_id),[2]);
});
test('batch 推送成功后按 batchFollowWindowMinutes 接管该群，follow 不续期', async t => {
  const f=fixture({batchFollowWindowMinutes:2,batchFullDelayMinutes:7,inputMinIntervalSec:0});t.after(()=>f.receiver.stop());
  const until=()=> (f.receiver as any).pushTakeovers.get(address);
  await f.send(1);await f.send(2);await f.send(3);
  f.advance(7*60000);await f.receiver.flushReady();
  assert.equal(f.delivered.at(-1).kind,'batch');
  assert.equal(until(),1000000+7*60000+2*60000,'推送成功后才开窗口');
  await f.send(4); // 接管中：普通消息实时投递
  assert.equal(f.delivered.at(-1).kind,'follow');
  assert.equal(until(),1000000+7*60000+2*60000,'follow 不续期');
  f.advance(30000);await f.send(5);
  assert.equal(f.delivered.at(-1).kind,'follow');
  assert.equal(until(),1000000+7*60000+2*60000);
  f.advance(90000);await f.send(6);await f.send(7);await f.send(8); // 到期回批量
  assert.equal(f.delivered.length,3);
  assert.equal(until(),undefined);
});
test('batch 接管与唤醒接管取较晚截止时间，短窗口不缩短长窗口', async t => {
  const f=fixture({followWindowMinutes:1,batchFollowWindowMinutes:10,wakeDebounceSeconds:0,batchFullDelayMinutes:7,inputMinIntervalSec:0});
  t.after(()=>f.receiver.stop());
  await f.send(1);await f.send(2);await f.send(3);
  f.advance(7*60000);await f.receiver.flushReady();
  f.advance(60000);await f.send(4,true);
  assert.equal(f.delivered.at(-1).kind,'wake');
  f.advance(2*60000);await f.send(5);
  assert.equal(f.delivered.at(-1).kind,'follow');
});
test('先推送再回复时取较晚的截止时间，普通接话不续期', async t => {
  for (const [push, reply] of [[1, 3], [3, 1]]) {
    const f = fixture({ batchFollowWindowMinutes: push, followWindowMinutes: reply, inputMinIntervalSec: 0 });
    t.after(() => f.receiver.stop());
    await f.send(1); await f.send(2); await f.send(3);
    f.advance(5000);
    f.receiver.onBatchReply(address, 10001);
    const end = Math.max(push * 60000, reply * 60000 + 5000);
    f.advance(end - 5001);
    await f.send(4);
    assert.equal(f.delivered[1].kind, 'follow');
    f.advance(1);
    await f.send(5);
    assert.equal(f.inbox.pending(address)[0].delivery, 'batch');
  }
});
test('batchFollowWindowMinutes=0 时批量推送后不接管', async t => {
  const f=fixture();t.after(()=>f.receiver.stop());
  await f.send(1);await f.send(2);await f.send(3);
  f.advance(7*60000);await f.receiver.flushReady();
  assert.equal(f.delivered.at(-1).kind,'batch');
  assert.equal((f.receiver as any).takeovers.get(address),undefined);
});
test('batch 满上限后固定 7 分钟，新消息不续期且只保留最新上限条', async t => {
  const f=fixture({batchMaxMessages:3,batchFullDelayMinutes:7});t.after(()=>f.receiver.stop());
  await f.send(1);await f.send(2);await f.send(3);
  f.advance(6*60000);await f.receiver.flushReady();assert.equal(f.delivered.length,0);
  await f.send(4); // 满员后继续来消息：丢最旧，fullAt 不重置
  f.advance(60001);await f.receiver.flushReady();assert.equal(f.delivered.length,1);
  assert.deepEqual(f.delivered[0].items.map((i:any)=>i.event.message_id),[2,3,4]);
  assert.equal(f.delivered[0].info.dropped,1);
});
test('batch 唤醒优先于满后推送：一次推完全部并取消后台计时', async t => {
  const f=fixture({batchMaxMessages:3,wakeDebounceSeconds:0,batchFullDelayMinutes:7});t.after(()=>f.receiver.stop());
  await f.send(1);await f.send(2);await f.send(3);f.advance(6*60000);
  await f.send(4,true);
  assert.equal(f.delivered.length,1);assert.equal(f.delivered[0].kind,'wake');
  assert.deepEqual(f.delivered[0].items.map((i:any)=>i.event.message_id),[1,2,3,4]);
  f.advance(2*60000);await f.receiver.flushReady();assert.equal(f.delivered.length,1);
  assert.equal(f.inbox.summary().total,0);
});
test('batch 上限只限制普通消息，notice 另算', async t => {
  const f=fixture({batchMaxMessages:2,batchFullDelayMinutes:7});t.after(()=>f.receiver.stop());
  f.inbox.add(address,{kind:'notice',event:{post_type:'notice',notice_type:'group_recall',group_id:12345,user_id:23456,self_id:10001,message_id:99}},10001);
  await f.send(1);await f.send(2);await f.send(3);
  assert.equal(f.inbox.pending(address).length,2);
  assert.equal(f.inbox.summary().total,3);
});
test('batch 未满时按沉默时间推送；新消息会重置沉默计时', async t => {
  const f=fixture({batchMaxMessages:5});t.after(()=>f.receiver.stop());
  await f.send(1);await f.send(2);f.advance(29*60000);await f.receiver.flushReady();assert.equal(f.delivered.length,0);
  await f.send(3);f.advance(29*60000);await f.receiver.flushReady();assert.equal(f.delivered.length,0);
  f.advance(60001);await f.receiver.flushReady();assert.equal(f.delivered.length,1);
  assert.deepEqual(f.delivered[0].items.map((i:any)=>i.event.message_id),[1,2,3]);
  assert.equal((f.receiver as any).takeovers.get(address),undefined);
});
test('batch 唤醒一次推完全部消息与 notice，并清空未读', async t => {
  const f=fixture({batchMaxMessages:3,wakeDebounceSeconds:0});t.after(()=>f.receiver.stop());
  await f.send(1);await f.send(2);
  f.inbox.add(address,{kind:'notice',event:{post_type:'notice',notice_type:'group_recall',group_id:12345,user_id:23456,self_id:10001,message_id:99}},10001);
  await f.send(3,true);
  assert.equal(f.delivered.length,1);assert.equal(f.delivered[0].kind,'wake');
  assert.equal(f.delivered[0].items.length,4);
  assert.equal(f.delivered[0].items.filter((i:any)=>i.kind==='notice').length,1);
  assert.equal(f.inbox.summary().total,0);
});

test('原有群输入最小间隔仍约束批量投递，旧普通未读不遮挡自动队列', async t => {
  const f=fixture({batchMaxMessages:1,inputMinIntervalSec:600,batchFullDelayMinutes:7});t.after(()=>f.receiver.stop());
  f.inbox.add(address,{kind:'message',event:{post_type:'message',message_type:'group',self_id:10001,message_id:99,message:[{type:'text',data:{text:'x'.repeat(70000)}}]}},10001);
  await f.send(1);f.advance(7*60000+1);await f.receiver.flushReady();assert.equal(f.delivered.length,1);
  await f.send(2);f.advance(7*60000);await f.receiver.flushReady();assert.equal(f.delivered.length,1);
  f.advance(3*60000+1);await f.receiver.flushReady();assert.equal(f.delivered.length,2);
  assert.equal(f.inbox.summary().total,1);assert.equal(f.inbox.select(address,1)[0].event.message_id,99);
});
