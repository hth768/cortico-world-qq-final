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
    allowed: () => allowed, enqueue: () => {}, log() {}, deliver: async (items,kind,valid) => {
      assert.ok(valid()); if (fail) throw new Error('host failure'); delivered.push({items,kind});
    } });
  const send = (id: number, wake = false, user = 23456) => receiver.accept({ post_type: 'message', message_type: 'group',
    message_id: id, self_id: 10001, user_id: user, group_id: 12345, message: [{type:'text',data:{text:String(id)}}] }, address, wake);
  return { receiver,inbox,config,delivered,send, advance: (ms:number) => { now += ms; },
    pause: (v:boolean) => {paused=v;}, allow:(v:boolean)=>{allowed=v;}, fail:(v:boolean)=>{fail=v;} };
}
test('批量阈值/超时/失败重试：仅成功后删除未读，不丢失或重复', async t => {
  const f=fixture();t.after(()=>f.receiver.stop());
  await f.send(1);await f.send(2);assert.equal(f.delivered.length,0);
  f.fail(true);await f.send(3);assert.equal(f.inbox.summary().total,3);
  f.fail(false);f.advance(5001);await f.receiver.flushReady();assert.equal(f.delivered.length,1);assert.equal(f.inbox.summary().total,0);
  await f.send(4);f.advance(600001);await f.receiver.flushReady();assert.equal(f.delivered.length,2);
  await f.receiver.flushReady();assert.equal(f.delivered.length,2);
});
test('每个发送者防抖独立，后续普通消息仍进入该发送者的唤醒批次；满条立即投递', async t => {
  const f=fixture({wakeDebounceSeconds:3,wakeDebounceMaxMessages:3});t.after(()=>f.receiver.stop());
  await f.send(1,true);f.advance(2000);await f.send(2);await f.send(3,true,34567);
  f.advance(2000);await f.receiver.flushReady();assert.equal(f.delivered.length,0);
  await f.send(4);assert.equal(f.delivered.length,1);assert.deepEqual(f.delivered[0].items.map((x:any)=>x.event.message_id),[1,2,4]);
  f.advance(1001);await f.receiver.flushReady();assert.equal(f.delivered.length,2);assert.equal(f.delivered[1].items[0].event.user_id,34567);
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
  const second=fixture({},file);t.after(()=>second.receiver.stop());second.advance(600001);await second.receiver.flushReady();
  assert.equal(second.delivered.length,1);assert.equal(second.delivered[0].items[0].event.message_id,1);
});
test('临时接管跨发送者续期，超时回批量；沉默唤醒仅作用于 batch', async t => {
  const f=fixture({followWindowMinutes:1,idleWakeMinutes:2});t.after(()=>f.receiver.stop());
  await f.send(1,true);f.advance(30000);await f.send(2,false,34567);assert.equal(f.delivered.at(-1).kind,'follow');
  f.advance(61000);await f.send(3);assert.equal(f.delivered.length,2);
  f.advance(121000);await f.send(4);assert.equal(f.delivered.at(-1).kind,'idle');
  assert.deepEqual(f.delivered.at(-1).items.map((i:any)=>i.event.message_id),[3,4]);
});

test('原有群输入最小间隔仍约束批量投递，旧普通未读不遮挡自动队列', async t => {
  const f=fixture({batchMaxMessages:1,inputMinIntervalSec:10});t.after(()=>f.receiver.stop());
  f.inbox.add(address,{kind:'message',event:{post_type:'message',message_type:'group',self_id:10001,message_id:99,message:[{type:'text',data:{text:'x'.repeat(70000)}}]}},10001);
  await f.send(1);await f.send(2);assert.equal(f.delivered.length,1);
  f.advance(10001);await f.receiver.flushReady();assert.equal(f.delivered.length,2);
  assert.equal(f.inbox.summary().total,1);assert.equal(f.inbox.select(address,1)[0].event.message_id,99);
});
