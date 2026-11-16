import type { QQWorldConfig } from './config.ts';
import { QQInbox, type InboxItem } from './inbox.ts';
import type { OneBotMessage } from './types.ts';

export type GroupDeliveryKind = 'batch' | 'wake' | 'idle' | 'follow';
export type GroupInboxItem = InboxItem & { kind: 'message'; delivery: GroupDeliveryKind };

interface ReceiverHooks {
    config: () => QQWorldConfig;
    allowed: (address: string, selfId: number) => boolean;
    paused: () => boolean;
    enqueue: (run: () => Promise<void>) => void;
    deliver: (items: GroupInboxItem[], kind: GroupDeliveryKind, valid: () => boolean) => Promise<void>;
    log: (kind: string, address: string, count: number) => void;
    now?: () => number;
}
/** 队列以未读箱为唯一数据源；仅计时器、会话接管窗口保存在内存。 */
export class GroupReceiver {
  private timer?: ReturnType<typeof setTimeout>;
  private takeovers = new Map<string, number>();
  private lastAt = new Map<string, number>();
  private retryAt = new Map<string, number>();
  private lastDelivery = new Map<string, number>();
  private closed = false;
  private inbox: QQInbox;
  private hooks: ReceiverHooks;
  constructor(inbox: QQInbox, hooks: ReceiverHooks) { this.inbox = inbox; this.hooks = hooks; }
  private now() { return this.hooks.now?.() ?? Date.now(); }
  private enabled() { return ['batch', 'hybrid'].includes(this.hooks.config().receiveMode); }
  private items(address: string): GroupInboxItem[] {
    return this.inbox.pending(address).filter((i): i is GroupInboxItem =>
      i.kind === 'message' && !!i.delivery && this.hooks.allowed(i.address, i.selfId));
  }
  async accept(event: OneBotMessage, address: string, wake: boolean): Promise<boolean> {
    const c = this.hooks.config();
    if (!this.enabled() || this.closed) return false;
    const now = this.now(), prev = this.lastAt.get(address);
    this.lastAt.set(address, now);
    const following = c.followWindowMinutes > 0 && (this.takeovers.get(address) ?? 0) > now;
    if (!following) this.takeovers.delete(address);
    const idle = c.receiveMode === 'batch' && c.idleWakeMinutes > 0 && prev !== undefined && now - prev >= c.idleWakeMinutes * 60000;
    if (c.receiveMode !== 'batch' && !following && !idle && c.followWindowMinutes === 0 && c.wakeDebounceSeconds === 0) return false;
    const held = this.items(address).find(i => i.delivery !== 'batch' && i.event.user_id === event.user_id);
    const kind: GroupDeliveryKind | undefined = held?.delivery ?? (following ? 'follow' : wake ? 'wake' : idle ? 'idle' : c.receiveMode === 'batch' ? 'batch' : undefined);
    this.inbox.add(address, { kind: 'message', event }, Number(event.self_id) || 0, kind);
    if (following) this.takeovers.set(address, now + c.followWindowMinutes * 60000);
    if (kind) await this.flushReady(address);
    this.schedule();
    return true;
  }
  resume() { this.closed = false; this.schedule(); }
  stop() {
    this.closed = true;
    if (this.timer) clearTimeout(this.timer);
    this.timer = undefined;
    this.takeovers.clear(); this.lastAt.clear(); this.retryAt.clear(); this.lastDelivery.clear();
    this.inbox.flush();
  }
  private due(items: GroupInboxItem[], kind: GroupDeliveryKind): number {
    const c = this.hooks.config();
    const due = kind === 'batch'
      ? items.length >= c.batchMaxMessages ? 0 : items[0].receivedAt + c.batchWindowMinutes * 60000
      : items.length >= c.wakeDebounceMaxMessages ? 0 : items.at(-1)!.receivedAt + c.wakeDebounceSeconds * 1000;
    const last = this.lastDelivery.get(items[0].address);
    return Math.max(due, last === undefined ? 0 : last + c.inputMinIntervalSec * 1000);
  }
  private groups(address: string): GroupInboxItem[][] {
    const c = this.hooks.config(), groups = new Map<string, GroupInboxItem[]>();
    for (const item of this.items(address)) {
      if (item.delivery === 'batch' && c.receiveMode !== 'batch') continue;
      const key = item.delivery === 'batch' ? 'batch' : String(item.event.user_id);
      const list = groups.get(key) ?? []; list.push(item); groups.set(key, list);
    }
    // 唤醒优先附带未读前情，避免阈值正好到期时分成两次唤醒。
    return [...groups.values()].sort((a,b) => Number(a[0].delivery === 'batch') - Number(b[0].delivery === 'batch'));
  }
  async flushReady(onlyAddress?: string): Promise<void> {
    if (this.closed || !this.enabled() || this.hooks.paused()) { this.schedule(); return; }
    this.inbox.prune(this.hooks.allowed);
    const addresses = onlyAddress ? [onlyAddress] : this.inbox.summary().conversations.map(x => x.conversation);
    for (const address of addresses) {
      if ((this.retryAt.get(address) ?? 0) > this.now()) continue;
      for (const list of this.groups(address)) {
        const c = this.hooks.config(), kind = list[0].delivery;
        if (this.due(list, kind) > this.now()) continue;
        const limit = c.inputMinIntervalSec > 0 ? c.inputMaxMessagesPerWindow : 200;
        const page = list.slice(0, Math.min(limit, kind === 'batch' ? c.batchMaxMessages : c.wakeDebounceMaxMessages));
        if (kind === 'wake' || kind === 'idle') {
          if (c.wakeContextMessages > 0) {
            const count = Math.min(c.wakeContextMessages, limit - page.length);
            if (count > 0) {
              const preamble = this.items(address).filter(i => i.delivery === 'batch' && i.id < page[0].id).slice(-count);
              page.unshift(...preamble);
            }
          }
        }
        const selected = page.filter(i => this.inbox.has(i.id));
        if (!selected.length) continue;
        const mode = c.receiveMode;
        const valid = () => !this.closed && !this.hooks.paused() && this.hooks.config().receiveMode === mode &&
          selected.every(i => this.inbox.has(i.id) && this.hooks.allowed(i.address, i.selfId));
        if (!valid()) continue;
        try {
          await this.hooks.deliver(selected, kind, valid);
          // deliver 在最后一次鉴权之后调用宿主；成功才确认消费，失败保持整批完整。
          for (const item of selected) this.inbox.acknowledge(item.id);
          this.inbox.flush();
          if (kind !== 'batch' && c.followWindowMinutes > 0) this.takeovers.set(address, this.now() + c.followWindowMinutes * 60000);
          this.retryAt.delete(address);
          this.lastDelivery.set(address, this.now());
          this.hooks.log(kind, address, selected.length);
        } catch {
          this.retryAt.set(address, this.now() + 5000);
          this.hooks.log('retry', address, selected.length);
          break;
        }
      }
    }
    this.schedule();
  }
  private schedule() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = undefined;
    if (this.closed) return;
    let next = Infinity;
    const addresses = new Set(this.inbox.summary().conversations.map(x => x.conversation));
    for (const map of [this.lastAt, this.takeovers, this.retryAt, this.lastDelivery]) {
      for (const address of map.keys()) if (!this.hooks.allowed(address, 0)) map.delete(address);
    }
    for (const address of addresses) for (const items of this.groups(address)) {
      next = Math.min(next, Math.max(this.due(items, items[0].delivery), this.retryAt.get(address) ?? 0));
    }
    if (!Number.isFinite(next)) return;
    const delay = !this.enabled() || this.hooks.paused() ? 5000 : Math.max(25, Math.min(30000, next - this.now()));
    this.timer = setTimeout(() => { this.timer = undefined; this.hooks.enqueue(() => this.flushReady()); }, delay);
    this.timer.unref?.();
  }
}
