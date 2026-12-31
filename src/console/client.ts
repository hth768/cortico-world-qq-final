import type {
  WebUiClientBundle,
  WebUiPanel,
  WebUiPanelContext,
  WebUiSheet,
} from 'cortico/web/shared/client-panel.ts';
import type { AnimationRecord } from '../animation-diagnostics.ts';

type FieldDef = {
  key: string;
  type: string;
  title: string;
  description?: string;
  enum?: string[];
  minimum?: number;
  maximum?: number;
  xHot: boolean;
};
type SchemaResp = { groupId: string; title?: string; properties: FieldDef[]; values: Record<string, unknown> };
/**
 * 「使用教程」链接指向的地址。面板资源路由只放行 manifest 声明的脚本/样式，
 * 教程 HTML 没法从扩展目录伺服，所以这里给一个外部地址；
 * 想换成自己那份，把这个常量改掉重新构建即可。
 */
const TUTORIAL_URL = 'https://github.com/hth768/cortico-world-qq-final/blob/main/docs/guide.md';

const REMINDER_GUIDE_TEXT =
  '「到点提醒」相当于 bot 的闹钟：你可以让它记住某件要在指定时间做的事，到点后它会在对应聊天里自然提醒你，' +
  '比如“明天 9 点提醒我开会”。这个开关只控制是否自动提醒；关闭后仍然可以记录、查看和取消提醒。' +
  '提醒保存后重启不丢失，每条只提醒一次，不会反复催促。';

const SENSE_GUIDE_TEXTS: Record<string, string> = {
  vision:
    '「辅助视觉」是给主模型补一双眼睛：收到图片时，先用视觉模型把画面描述成文字，再交给主模型理解，' +
    '适合主模型本身不支持看图的情况。动图理解默认开启，主模型能识图时无需开启辅助视觉。GIF 优先使用「语音收发」中指定的 FFmpeg，路径留空或解码失败时使用内置 sharp。动态 WebP、APNG 和视频仍需 FFmpeg。',
  proactive:
    '「主动说话」会让 bot 在没人找它时，按自己的状态和时机在监听会话里主动冒泡闲聊。' +
    '可以限制只私聊、只群聊或两者都主动，并设置每日条数和群内发言后的冷却；关闭后只回应消息，不主动开口。',
  voice:
    '「语音收发」让 bot 能听懂和发出语音。总开关打开后，可以分别开启「收语音转文字」和「允许主模型发语音」；' +
    '关闭总开关则完全不处理语音，回复只发文字。',
  admin:
    '「群管理员」允许 bot 在群里撤回消息、@全体成员、发通知、审核进群、给头衔、禁言和踢人。' +
    '需要 bot 本身是群管理员或群主；开启后还要选择谁可以指挥它，以及是否允许它自主管理。',
  qzone:
    '「QQ空间」让 bot 可以发说说、自动冒泡、浏览推荐动态和回复评论。总开关需要重启后生效；' +
    '打开后可以设置动态可见范围，并分别控制提醒发说说、自动附图和自动回评。',
  routine:
    '「作息功能」让 bot 按真实时间在睡眠、午休和活跃状态之间切换：睡眠段暂停主动冒泡，并到点播报去睡/醒来；' +
    '午休只影响语气。开启后可以设置各时段和播报兜底文案，关闭后不再切换状态。',
  autosplit:
    '「自动拆句」把整段回复按句号、问号、感叹号等拆成多条消息，模拟连续发消息的节奏。' +
    '可以限制每条句数、合并太短的碎句、超长整段不拆或改用合并转发，并设置逐条发送间隔；关闭后整段回复只发一条。',
  reminder: REMINDER_GUIDE_TEXT,
};

function guideBlock(text: string): HTMLElement {
  const el = document.createElement('div');
  el.className = 'reminder-guide sense-guide';
  el.textContent = text;
  return el;
}

function isLongText(key: string, def: FieldDef): boolean {
  if (def.type !== 'string') return false;
  if (key.endsWith('.triggerKeywords')) return true;
  if (/(?:secret|key|token|password)$/i.test(key)) return false;
  const k = key.toLowerCase();
  if (/prompt|greeting|farewell|notice|描述|systemprompt|voicedesc|voicedesign|extra|system/.test(k)) return true;
  if (def.description && def.description.length > 90) return true;
  return false;
}

function fmtVal(v: unknown): string {
  if (v == null) return '—';
  if (typeof v === 'boolean') return v ? '开' : '关';
  if (Array.isArray(v)) return v.length ? v.join(' / ') : '（空）';
  if (typeof v === 'object') return JSON.stringify(v);
  return String(v);
}

/** 圆圈感叹号：说明只挂在这个图标上，不再污染标签本身的悬停和正文。 */
function infoBadge(text: string): HTMLElement {
  const badge = document.createElement('span');
  badge.className = 'info-badge';
  badge.textContent = '?';
  badge.title = text;
  badge.tabIndex = 0;
  badge.setAttribute('role', 'img');
  badge.setAttribute('aria-label', text);
  badge.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); });
  return badge;
}

function statusText(st: Record<string, unknown>): string {
  return Object.entries(st).map(([k, v]) => `${k}: ${fmtVal(v)}`).join('\n');
}

function renderField(
  ctx: WebUiPanelContext,
  def: FieldDef,
  value: unknown,
  commit: (v: string | number | boolean) => void,
  opts?: { infoOnly?: boolean; labels?: Record<string, string>; hideRestartHint?: boolean; unbold?: boolean; multiline?: boolean; rows?: number; inlineBoolean?: boolean },
): HTMLElement {
  const ui = ctx.ui;
  const wrap = document.createElement('div');
  wrap.style.margin = '10px 0';
  if (opts?.inlineBoolean && def.type === 'boolean') {
    const box = ui.checkbox(def.title, { checked: !!value, onChange: (v: boolean) => commit(v) });
    const text = box.el.querySelector('span');
    if (text && opts?.infoOnly && def.description) text.appendChild(infoBadge(def.description));
    box.el.classList.add('sense-field-inline-check');
    if (!opts?.unbold) box.el.classList.add('is-bold');
    wrap.appendChild(box.el);
    return wrap;
  }
  const lab = document.createElement('div');
  lab.style.fontWeight = opts?.unbold ? '400' : '600';
  lab.style.marginBottom = '3px';
  lab.textContent = def.title + (opts?.hideRestartHint || def.xHot ? '' : '（改完需重启生效）');
  if (opts?.infoOnly && def.description) lab.appendChild(infoBadge(def.description));
  wrap.appendChild(lab);

  let control: HTMLElement;
  if (def.type === 'boolean') {
    control = ui.checkbox('', { checked: !!value, onChange: (v: boolean) => commit(v) }).el;
  } else if (def.enum && def.enum.length) {
    const v = def.enum.includes(String(value)) ? String(value) : def.enum[0];
    control = ui.select({
      value: v,
      options: def.enum.map((e: string) => ({ value: e, label: opts?.labels?.[e] ?? (def.key === 'worlds.qqbot.receiveMode'
        ? ({ passive: '被动投递', active: '主动查收（减少唤醒）', hybrid: '混合模式', batch: '批量投递' }[e] ?? e) : e) })),
      onChange: (v: string) => commit(v),
    });
  } else if (def.type === 'integer' || def.type === 'number') {
    const num = (v: string): number => (def.type === 'integer' ? parseInt(v || '0', 10) : parseFloat(v || '0'));
    control = ui.input({
      value: value == null ? '' : String(value),
      type: 'number',
      onChange: (v: string) => commit(num(v)),
      onCommit: (v: string) => commit(num(v)),
    });
    if (def.type === 'number') control.setAttribute('step', 'any');
    if (def.minimum != null) control.setAttribute('min', String(def.minimum));
    if (def.maximum != null) control.setAttribute('max', String(def.maximum));
  } else if ((opts?.multiline || isLongText(def.key, def)) && !/(?:secret|key|token|password)$/i.test(def.key)) {
    // textarea 的裸 Enter 是换行，框架只在 Ctrl/⌘+Enter 时才触发 onCommit。
    control = ui.textarea({
      value: value == null ? '' : String(value),
      rows: opts?.rows ?? (opts?.multiline ? 1 : 4),
      onChange: (v: string) => commit(v),
      onCommit: (v: string) => commit(v),
    });
  } else if (/(?:secret|key|token|password)$/i.test(def.key) || /key|密钥|token/i.test(def.title)) {
    control = ui.input({
      value: value == null ? '' : String(value),
      type: 'password',
      onChange: (v: string) => commit(v),
      onCommit: (v: string) => commit(v),
    });
  } else {
    control = ui.input({
      value: value == null ? '' : String(value),
      onChange: (v: string) => commit(v),
      onCommit: (v: string) => commit(v),
    });
  }
  wrap.appendChild(control);

  if (def.description && !opts?.infoOnly) {
    const h = document.createElement('div');
    h.style.fontSize = '11px';
    h.style.opacity = '0.6';
    h.style.marginTop = '3px';
    h.style.lineHeight = '1.4';
    h.textContent = def.description;
    wrap.appendChild(h);
  }
  return wrap;
}

type ListenFriendRow = { id: number; nickname: string; listening: boolean };
type ListenGroupRow = { id: number; name: string; listening: boolean };
type ListenMentionGroupRow = { id: number; name: string };
type ListenOverview = {
  connected: boolean;
  selfId: number | null;
  mode?: string;
  groups: ListenGroupRow[];
  mentionGroups?: ListenMentionGroupRow[];
  privateMode?: 'whitelist' | 'blacklist';
  privateBlacklist?: number[];
  autoListenNewFriends?: boolean;
  friends: ListenFriendRow[];
  conversations: Array<{address: string; label: string; kind: string; active: boolean; members: number}>;
};

const listenPanel: WebUiPanel = {
  mount(ctx: WebUiPanelContext) {
    const ui = ctx.ui;
    const page = document.createElement('div');
    const status = ui.msgline('加载监听状态…');
    const host = document.createElement('div');
    host.className = 'listen-stage';
    const toolbar = ui.rowbar();
    toolbar.appendChild(ui.button('刷新', { size: 'sm', onClick: () => void load() }));
    page.append(toolbar, status, host);
    ctx.root.appendChild(page);

    const errText = (e: unknown): string => (e instanceof Error ? e.message : String(e));
    const save = async (patch: Record<string, string | boolean>, label: string) => {
      if (host.inert) return;
      host.inert = true;
      toolbar.inert = true;
      status.textContent = `正在保存${label}…`;
      status.classList.remove('bad');
      try {
        await ctx.setConfig('world:qqbot', patch);
        await load();
      } catch (e) {
        // 回读服务端名单，撤销控件的乐观更新。
        await load();
        status.textContent = `${label}保存失败：${errText(e)}`;
        status.classList.add('bad');
      } finally {
        host.inert = false;
        toolbar.inert = false;
      }
    };

    const render = (data: ListenOverview) => {
      host.replaceChildren();
      host.className = 'listen-stage is-ready';
      status.textContent = data.connected
        ? `已连接（QQ ${data.selfId ?? '—'}）：监听目录中有 ${data.friends.length} 个好友、${data.groups.length} 个群。`
        : 'OneBot 未连接，可以先按 QQ 号编辑监听目录。';
      status.classList.remove('bad');
      const grid = ui.h('div', 'listen-grid');

      const makeAdder = (
        key: 'worlds.qqbot.groups' | 'worlds.qqbot.privates',
        label: string,
        placeholder: string,
        readIds: () => number[],
        readPaused: () => number[],
      ) => {
        const wrap = document.createElement('div');
        wrap.className = 'listen-adder';
        const input = ui.input({ placeholder });
        const add = ui.button('加入目录', {
          size: 'sm',
          onClick: () => {
            const ids = input.value.split(/[\s,，]+/).map(Number).filter((n) => Number.isInteger(n) && n > 0);
            if (!ids.length) {
              status.textContent = `请输入有效的${label}号码。`;
              status.classList.add('bad');
              return;
            }
            const merged = [...new Set([...readIds(), ...ids])];
            const pausedKey = key === 'worlds.qqbot.groups' ? 'worlds.qqbot.pausedGroups' : 'worlds.qqbot.pausedPrivates';
            const paused = readPaused().filter((id) => !ids.includes(id));
            void save({ [key]: merged.join(' '), [pausedKey]: paused.join(' ') }, label);
          },
        });
        const cancel = ui.button('取消', { size: 'sm', onClick: () => { wrap.style.display = 'none'; } });
        wrap.append(input, add, cancel);
        return { wrap, input };
      };

      const makeMentionAdder = () => {
        const wrap = document.createElement('div');
        wrap.className = 'listen-adder';
        const input = ui.input({ placeholder: '输入仅接收点名提醒的群号，多个用空格或逗号分隔' });
        const add = ui.button('加入目录', {
          size: 'sm',
          onClick: () => {
            const ids = input.value.split(/[\s,，]+/).map(Number).filter((n) => Number.isInteger(n) && n > 0);
            if (!ids.length) {
              status.textContent = '请输入有效的群号。';
              status.classList.add('bad');
              return;
            }
            const merged = [...new Set([...(data.mentionGroups || []).map((x) => x.id), ...ids])];
            void save({ 'worlds.qqbot.mentionOnlyGroups': merged.join(' ') }, '仅接收点名提醒的群');
          },
        });
        const cancel = ui.button('取消', { size: 'sm', onClick: () => { wrap.style.display = 'none'; } });
        wrap.append(input, add, cancel);
        return { wrap, input };
      };

      const friendSheet = document.createElement('div');
      friendSheet.className = 'listen-col';
      const friendAdder = makeAdder(
        'worlds.qqbot.privates',
        '私聊目录',
        '输入要监听的 QQ 号，多个用空格或逗号分隔',
        () => data.friends.map((x) => x.id),
        () => data.friends.filter((x) => !x.listening).map((x) => x.id),
      );
      const friendBar = ui.rowbar();
      const friendAdd = ui.button('添加好友/私聊', {
        size: 'sm',
        onClick: () => { friendAdder.wrap.style.display = 'flex'; friendAdder.input.focus(); },
      });
      friendAdd.classList.add('listen-add-btn');
      friendBar.appendChild(friendAdd);
      friendSheet.append(friendBar, friendAdder.wrap);
      const friendTable = ui.table({ head: ['QQ号', '昵称', '监听', '删除'], maxHeight: 'calc(100vh - 380px)' });
      if (!data.friends.length) {
        friendTable.clear('还没有加入监听目录。点上方「添加好友/私聊」输入 QQ 号。');
      } else {
        for (const f of data.friends) {
          const listen = ui.checkbox('', {
            checked: f.listening,
            title: f.listening ? '取消监听（保留在目录中）' : '恢复监听',
            onChange: (checked) => {
              f.listening = checked;
              const paused = data.friends.filter((x) => !x.listening).map((x) => x.id);
              void save({ 'worlds.qqbot.pausedPrivates': paused.join(' ') }, '监听私聊');
            },
          });
          const del = ui.button('❌', {
            size: 'sm',
            variant: 'danger',
            onClick: () => {
              const rest = data.friends.filter((x) => x.id !== f.id);
              void save({
                'worlds.qqbot.privates': rest.map((x) => x.id).join(' '),
                'worlds.qqbot.pausedPrivates': rest.filter((x) => !x.listening).map((x) => x.id).join(' '),
              }, '私聊目录');
            },
          });
          del.classList.add('listen-del-btn');
          del.title = '从监听目录删除';
          const blocked = data.privateBlacklist?.includes(f.id);
          friendTable.addRow([{ text: String(f.id), cls: 'mono' }, f.nickname || '—', blocked ? '已屏蔽' : listen.el, del]);
        }
      }
      friendSheet.appendChild(friendTable.el);
      grid.appendChild(friendSheet);

      const groupSheet = document.createElement('div');
      groupSheet.className = 'listen-col';
      const groupAdder = makeAdder(
        'worlds.qqbot.groups',
        '群目录',
        '输入要监听的群号，多个用空格或逗号分隔',
        () => data.groups.map((x) => x.id),
        () => data.groups.filter((x) => !x.listening).map((x) => x.id),
      );
      const groupBar = ui.rowbar();
      const groupAdd = ui.button('添加群', {
        size: 'sm',
        onClick: () => { groupAdder.wrap.style.display = 'flex'; groupAdder.input.focus(); },
      });
      groupAdd.classList.add('listen-add-btn');
      const mentionAdder = makeMentionAdder();
      const mentionAdd = ui.button('添加仅接收点名提醒的群', {
        size: 'sm',
        onClick: () => { mentionAdder.wrap.style.display = 'flex'; mentionAdder.input.focus(); },
      });
      mentionAdd.classList.add('listen-add-btn');
      groupBar.append(groupAdd, mentionAdd);
      groupSheet.append(groupBar, groupAdder.wrap, mentionAdder.wrap);
      const groupTable = ui.table({ head: ['群号', '群名', '监听', '删除'], maxHeight: 'calc(100vh - 380px)' });
      if (!data.groups.length) {
        groupTable.clear('还没有加入监听目录。点上方「添加群」输入群号。');
      } else {
        for (const g of data.groups) {
          const listen = ui.checkbox('', {
            checked: g.listening,
            title: g.listening ? '取消监听（保留在目录中）' : '恢复监听',
            onChange: (checked) => {
              g.listening = checked;
              const paused = data.groups.filter((x) => !x.listening).map((x) => x.id);
              void save({ 'worlds.qqbot.pausedGroups': paused.join(' ') }, '监听群');
            },
          });
          const del = ui.button('❌', {
            size: 'sm',
            variant: 'danger',
            onClick: () => {
              const rest = data.groups.filter((x) => x.id !== g.id);
              void save({
                'worlds.qqbot.groups': rest.map((x) => x.id).join(' '),
                'worlds.qqbot.pausedGroups': rest.filter((x) => !x.listening).map((x) => x.id).join(' '),
              }, '群目录');
            },
          });
          del.classList.add('listen-del-btn');
          del.title = '从监听目录删除';
          groupTable.addRow([{ text: String(g.id), cls: 'mono' }, g.name || '—', listen.el, del]);
        }
      }
      groupSheet.appendChild(groupTable.el);
      const mentionTitle = document.createElement('div');
      mentionTitle.className = 'listen-subtitle';
      mentionTitle.textContent = '仅接收点名提醒的群';
      mentionTitle.title = '@、戳一戳或唤醒词才提醒；只读，不能发言。';
      const mentionTable = ui.table({ head: ['群号', '群名', '删除'], maxHeight: 'calc(100vh - 380px)' });
      if (!(data.mentionGroups || []).length) {
        mentionTable.clear('还没有添加仅接收点名提醒的群。点上方「添加仅接收点名提醒的群」输入群号。');
      } else {
        for (const m of data.mentionGroups || []) {
          const del = ui.button('❌', {
            size: 'sm',
            variant: 'danger',
            onClick: () => {
              const rest = (data.mentionGroups || []).filter((x) => x.id !== m.id);
              void save({ 'worlds.qqbot.mentionOnlyGroups': rest.map((x) => x.id).join(' ') }, '仅接收点名提醒的群');
            },
          });
          del.classList.add('listen-del-btn');
          del.title = '从仅接收点名提醒名单删除';
          mentionTable.addRow([{ text: String(m.id), cls: 'mono' }, m.name || '—', del]);
        }
      }
      groupSheet.append(mentionTitle, mentionTable.el);
      grid.appendChild(groupSheet);
      host.appendChild(grid);

      const batch = ui.foldSheet('edit-roster', { title: '批量编辑监听名单' });
      const groupsInput = ui.textarea({ value: data.groups.map(g => g.id).join(' '), rows: 2 });
      const privateInput = ui.textarea({ value: data.friends.map(f => f.id).join(' '), rows: 2 });
      batch.body.append(ui.field('监听群号', groupsInput), ui.field('监听私聊 QQ 号', privateInput));
      batch.body.appendChild(ui.button('保存两个名单', { onClick: () => {
        const patch: Record<string, string> = {};
        for (const [key, pausedKey, input, entries] of [
          ['groups', 'pausedGroups', groupsInput, data.groups],
          ['privates', 'pausedPrivates', privateInput, data.friends],
        ] as const) {
          const ids = input.value.trim().split(/[\s,，]+/).filter(Boolean);
          if (ids.some(id => !/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id)))) {
            status.textContent = '请填写有效的 QQ 号或群号，用逗号或空格分隔。';
            status.classList.add('bad');
            return;
          }
          const keep = new Set(ids);
          patch['worlds.qqbot.' + key] = [...keep].join(' ');
          patch['worlds.qqbot.' + pausedKey] = entries.filter(x => !x.listening && keep.has(String(x.id))).map(x => x.id).join(' ');
        }
        void save(patch, '监听名单');
      }}));
      const active = ui.foldSheet('roster-conversations', { title: '会话状态' });
      const table = ui.table({ head: ['会话', '类型', '地址', '状态', '已记录成员'] });
      for (const c of data.conversations) {
        table.addRow([c.label || c.address, c.kind === 'group' ? '群聊' : '私聊', c.address, c.active ? '活跃' : '未活跃', String(c.members)]);
      }
      if (!data.conversations.length) table.clear('暂无会话');
      active.body.appendChild(table.el);
      const rules = ui.foldSheet('private-rules', { title: '私聊监听规则' });
      const mode = ui.select({
        value: data.privateMode ?? 'whitelist',
        options: [{ value: 'whitelist', label: '白名单（仅目录内）' }, { value: 'blacklist', label: '黑名单（含陌生人）' }],
      });
      const denied = ui.input({ value: (data.privateBlacklist ?? []).join(' '), placeholder: '多个 QQ 号用空格或逗号分隔' });
      let autoListen = !!data.autoListenNewFriends;
      const auto = ui.checkbox('新好友自动加入监听并通知模型（不会通过好友申请）', {
        checked: autoListen, onChange: checked => { autoListen = checked; },
      });
      rules.body.append(
        ui.field('私聊监听模式', mode),
        ui.msgline('黑名单模式接收所有未屏蔽、未暂停的私聊，包括陌生人。从目录删除不会屏蔽该号码。'),
        ui.field('私聊黑名单（两种模式均禁止收发）', denied),
        auto.el,
        ui.button('保存私聊规则', { onClick: () => {
          const ids = denied.value.trim().split(/[\s,，]+/).filter(Boolean);
          if (ids.some(id => !/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id)))) {
            status.textContent = '请在私聊黑名单中填写有效的 QQ 号。';
            status.classList.add('bad');
            return;
          }
          void save({
            'worlds.qqbot.privateMode': mode.value,
            'worlds.qqbot.privateBlacklist': [...new Set(ids)].join(' '),
            'worlds.qqbot.autoListenNewFriends': autoListen,
          }, '私聊规则');
        } }),
      );
      host.append(rules.el, batch.el, active.el);
    };

    const load = async () => {
      status.textContent = '加载监听状态…';
      status.classList.remove('bad');
      try {
        render(await ctx.invoke<ListenOverview>('getListenOverview'));
      } catch (e) {
        status.textContent = `监听状态读取失败：${errText(e)}`;
        status.classList.add('bad');
        host.className = 'listen-stage is-empty';
        host.replaceChildren(ui.placeholder('监听状态读取失败，请点「刷新」重试。'));
      }
    };


    // 监听开关下方的连接区：左侧教程/重启/模式和两种连接方式说明，右侧按模式切换参数；时间设置已移到投递共通设置。
    const MODE_KEY = 'worlds.qqbot.mode';
    let configArea: HTMLElement | null = null;
    let values: Record<string, unknown> = {};
    let propMap = new Map<string, FieldDef>();
    let currentMode = 'reverse';
    let rebuildRight = () => { /* 在右侧建好后替换 */ };

    const saveConfig = (key: string, value: string | number | boolean) => {
      values[key] = value;
      status.textContent = `正在保存 ${key.split('.').pop()}…`;
      status.classList.remove('bad');
      if (key === MODE_KEY) rebuildRight();
      void ctx.setConfig('world:qqbot', { [key]: value }).then(
        () => {
          status.textContent = `${key.split('.').pop()} 已保存 ✓${propMap.get(key)?.xHot ? ' 即时生效' : ' 重启连接后生效'}`;
          status.classList.remove('bad');
        },
        (e: unknown) => {
          status.textContent = `保存 ${key.split('.').pop()} 失败：${errText(e)}`;
          status.classList.add('bad');
        },
      );
    };

    const fieldFor = (
      key: string,
      opts?: { description?: string; hideRestartHint?: boolean; inlineBoolean?: boolean },
    ): HTMLElement | null => {
      const def = propMap.get(key);
      if (!def) return null;
      const displayDef = opts?.description ? { ...def, description: opts.description } : def;
      return renderField(ctx, displayDef, values[key], (v) => saveConfig(key, v), {
        hideRestartHint: opts?.hideRestartHint,
        inlineBoolean: opts?.inlineBoolean,
      });
    };

    const renderConfig = (s: SchemaResp) => {
      values = { ...s.values };
      propMap = new Map(s.properties.map((d) => [d.key, d]));
      configArea?.remove();

      const area = document.createElement('div');
      area.className = 'listen-connect-area';
      const grid = ui.h('div', 'listen-grid');

      const left = ui.sheet({ title: '连接操作' });
      const addRestartHint = (sheet: WebUiSheet): void => {
        const head = sheet.el.querySelector('h3');
        if (!head) return;
        const hint = document.createElement('span');
        hint.className = 'listen-restart-hint';
        hint.textContent = '重启后生效';
        head.appendChild(hint);
      };
      addRestartHint(left);
      const link = document.createElement('a');
      link.href = TUTORIAL_URL;
      link.target = '_blank';
      link.rel = 'noreferrer noopener';
      link.textContent = '📘 使用教程';
      link.style.fontSize = '13px';
      link.style.textDecoration = 'none';
      link.style.color = 'var(--accent, #16a34a)';
      link.title = '新窗口打开接入教程';
      const restart = ui.button('重启连接', {
        size: 'sm',
        onClick: () => {
          restart.disabled = true;
          restart.textContent = '重启中…';
          status.textContent = '正在重启连接…';
          status.classList.remove('bad');
          void ctx.invoke('restartConnection', []).then(
            (r) => {
              const res = r as { ok?: boolean; message?: string; target?: string } | undefined;
              status.textContent = res?.message ?? (res?.ok ? '已重启连接。' : '重启失败。');
              if (res?.target) restart.textContent = `已重启 · ${res.target}`;
            },
            (e: unknown) => {
              status.textContent = `重启失败：${errText(e)}`;
              status.classList.add('bad');
            },
          ).finally(() => {
            restart.disabled = false;
            ctx.timeout(() => { restart.textContent = '重启连接'; }, 4000);
          });
        },
      });
      restart.title = '按当前配置重建 OneBot 连接（改完连接参数点一下即可生效）';
      const leftBar = ui.rowbar();
      leftBar.append(link, restart);
      left.body.appendChild(leftBar);

      currentMode = String(values[MODE_KEY] ?? 'reverse') === 'forward' ? 'forward' : 'reverse';
      const modeInfo = [
        {
          value: 'reverse',
          label: 'reverse（反向连接）',
          summary: 'Cortico 开 WebSocket 服务端，NapCat / SnowLuma 主动连入；地址、端口和路径需与协议端「设置反向客户端」一致。',
        },
        {
          value: 'forward',
          label: 'forward（正向连接）',
          summary: 'Cortico 主动连接协议端的正向 WebSocket 服务；地址填协议端「设置正向服务器」给出的 wsUrl。',
        },
      ];
      const modeSelect = ui.select({
        value: currentMode,
        options: modeInfo.map((m) => ({ value: m.value, label: m.label })),
        onChange: (v: string) => {
          currentMode = v === 'forward' ? 'forward' : 'reverse';
          saveConfig(MODE_KEY, currentMode);
        },
      });
      left.body.appendChild(ui.field('连接模式', modeSelect));
      const modeList = document.createElement('div');
      modeList.className = 'delivery-mode-list listen-mode-list';
      for (const m of modeInfo) {
        const item = document.createElement('div');
        item.className = 'delivery-mode-item';
        const name = document.createElement('div');
        name.className = 'delivery-mode-name';
        name.textContent = m.label;
        const summary = document.createElement('div');
        summary.className = 'delivery-mode-desc';
        summary.textContent = m.summary;
        item.append(name, summary);
        modeList.appendChild(item);
      }
      left.body.appendChild(modeList);

      const makeRight = (mode: string): WebUiSheet => {
        const reverse = mode !== 'forward';
        const right = ui.sheet({ title: '' });
        addRestartHint(right);
        const keys = reverse
          ? ['worlds.qqbot.wsHost', 'worlds.qqbot.wsPort', 'worlds.qqbot.wsPath', 'worlds.qqbot.token']
          : ['worlds.qqbot.wsUrl', 'worlds.qqbot.token'];
        for (const key of keys) {
          const field = fieldFor(key, {
            hideRestartHint: true,
            description: key === 'worlds.qqbot.token'
              ? (reverse
                ? '反向连接：Cortico 会自动生成并保存 Token 到 dataDir/reverse-token.txt；把它复制到协议端「设置反向客户端」的鉴权 Token 并保存。'
                : '正向连接：填协议端「设置正向服务器」里配置的鉴权 Token；协议端未启用 Token 时留空。')
              : undefined,
          });
          if (field) right.body.appendChild(field);
        }
        if (reverse) {
          const result = document.createElement('div');
          const reveal = ui.button('查看当前反向连接 Token', { onClick: async () => {
            result.replaceChildren();
            try {
              const token = await ctx.invoke<string>('getReverseToken');
              if (!token) { result.textContent = '当前没有生效的反向连接 Token。'; return; }
              const code = document.createElement('code');
              code.textContent = token;
              result.append(code, ui.copyButton(token), ui.button('隐藏', { onClick: () => result.replaceChildren() }));
            } catch { result.textContent = '读取 Token 失败，请重试。'; }
          }});
          right.body.append(reveal, result);
        }
        return right;
      };

      let right = makeRight(currentMode);
      rebuildRight = () => {
        const next = makeRight(currentMode);
        grid.replaceChild(next.el, right.el);
        right = next;
      };
      grid.append(left.el, right.el);
      area.appendChild(grid);

      page.appendChild(area);
      configArea = area;
    };

    const loadConfig = async () => {
      try {
        renderConfig(await ctx.invoke<SchemaResp>('config', ['world:qqbot', '', true]));
      } catch (e) {
        status.textContent = `连接配置读取失败：${errText(e)}`;
        status.classList.add('bad');
      }
    };

    void load();
    void loadConfig();
  },
};

// 接收与发送：顶部选择投递模式并解释四种模式；下方只渲染当前模式专属设置，共通项折叠。
const DELIVERY_MODE_KEY = 'worlds.qqbot.receiveMode';
const DELIVERY_MODES: Array<{ value: string; label: string; summary: string }> = [
  {
    value: 'passive',
    label: '被动投递',
    summary: '监听的消息自动投递，群聊按最小投递间隔合并消息，无需 bot 主动查收。',
  },
  {
    value: 'active',
    label: '主动查收',
    summary: '普通消息只进未读箱，由 bot 用 qq_inbox 主动查看；随机主动闲聊和空间自动发帖/回复暂停，定时闹钟仍生效。',
  },
  {
    value: 'hybrid',
    label: '混合模式',
    summary: '私聊直接投递，群里的 @、唤醒词、引用唤醒、戳一戳和临时接管按群聊投递间隔处理。其余群消息进未读箱，等 bot 主动查收。',
  },
  {
    value: 'batch',
    label: '批量投递',
    summary: '普通群消息按群积攒，满条或群聊安静一段时间后投递。被唤醒时一次带上积压消息。',
  },
];

// 时区按整点 UTC 偏移填写；存储用 IANA 的 Etc/GMT 名称，Intl 可直接使用。
function fixedOffsetZone(hours: number): string {
  if (hours === 0) return 'UTC';
  return hours > 0 ? `Etc/GMT-${hours}` : `Etc/GMT+${Math.abs(hours)}`;
}

/** 每个整点偏移的标志城市，用于「UTC+8 / Shanghai」这种显示。 */
const ZONE_CITIES: Record<number, string> = {
  [-12]: '', [-11]: 'Pago Pago', [-10]: 'Honolulu', [-9]: 'Anchorage',
  [-8]: 'Los Angeles', [-7]: 'Denver', [-6]: 'Chicago', [-5]: 'New York',
  [-4]: 'Halifax', [-3]: 'São Paulo', [-2]: '', [-1]: 'Azores',
  0: 'London', 1: 'Paris', 2: 'Athens', 3: 'Moscow', 4: 'Dubai',
  5: 'Karachi', 6: 'Dhaka', 7: 'Bangkok', 8: 'Shanghai', 9: 'Tokyo',
  10: 'Sydney', 11: 'Noumea', 12: 'Auckland', 13: 'Tongatapu', 14: 'Kiritimati',
};

/** UTC+8 / Shanghai；没有标志城市时退回纯偏移。 */
function fixedZoneLabel(hours: number): string {
  const base = hours === 0 ? 'UTC' : `UTC${hours > 0 ? '+' : '-'}${Math.abs(hours)}`;
  const city = ZONE_CITIES[hours] ?? '';
  return city ? `${base} / ${city}` : base;
}

/** 保留半小时和 45 分钟偏移，城市名称仍使用用户选择的时区。 */
function zoneOffset(zone: string): string | null {
  try {
    const name = new Intl.DateTimeFormat('en-US', { timeZone: zone, timeZoneName: 'longOffset' })
      .formatToParts(new Date()).find(part => part.type === 'timeZoneName')?.value ?? '';
    if (name === 'GMT' || name === 'UTC') return '+0';
    const m = /^GMT([+-])(\d{1,2})(?::(\d{2}))?$/.exec(name);
    return m ? m[1] + Number(m[2]) + (m[3] && m[3] !== '00' ? ':' + m[3] : '') : null;
  } catch { return null; }
}

/** 把 IANA 名还原成「UTC±N / 城市」，面板上只显示人看得懂的写法。 */
function displayZone(value: string): string {
  const text = value.trim();
  const etc = /^Etc\/GMT([+-])(\d{1,2})$/.exec(text);
  if (etc) return fixedZoneLabel(etc[1] === '-' ? Number(etc[2]) : -Number(etc[2]));
  if (text === 'UTC' || text === 'Etc/UTC') return fixedZoneLabel(0);
  if (!text.includes('/')) return text;
  const offset = zoneOffset(text);
  if (offset == null) return text;
  const city = text.split('/').pop()!.replace(/_/g, ' ');
  return `UTC${offset} / ${city}`;
}

/** 输入框接受 UTC / UTC+8 / UTC+8 / Shanghai，落到配置里仍存 IANA 名（Intl 只认 IANA 名）。 */
function parseZone(value: string): string {
  const text = value.trim();
  // 「UTC+8 / Shanghai」只取斜杠前的偏移；Asia/Shanghai 这类真时区名不动。
  const stripped = text.replace(/\s*\/\s*[^/]*$/, '');
  const candidate = /^(?:UTC|GMT)/i.test(stripped) ? stripped : text;
  const m = /^UTC\s*([+-])\s*(\d{1,2})$/i.exec(candidate) ?? /^GMT\s*([+-])\s*(\d{1,2})$/i.exec(candidate);
  if (!m) return candidate === 'UTC' ? 'UTC' : text;
  const hours = (m[1] === '+' ? 1 : -1) * Number(m[2]);
  return Math.abs(hours) <= 14 ? fixedOffsetZone(hours) : text;
}

const deliveryPanel: WebUiPanel = {
  mount(ctx: WebUiPanelContext) {
    const ui = ctx.ui;
    const page = document.createElement('div');
    const status = ui.msgline('加载投递设置…');
    const host = document.createElement('div');
    host.className = 'delivery-stage';
    page.append(status, host);
    ctx.root.appendChild(page);

    const errText = (e: unknown): string => (e instanceof Error ? e.message : String(e));
    let values: Record<string, unknown> = {};
    let propMap = new Map<string, FieldDef>();
    let modeHost: HTMLElement | null = null;
    let overviewEl: HTMLElement | null = null;
    const modeItemEls = new Map<string, HTMLElement>();
    let currentMode = 'hybrid';
    let onValuesChanged = () => { /* 批量摘要等派生显示在重建后接管 */ };

    const saveConfig = (key: string, value: string | number | boolean) => {
      values[key] = value;
      onValuesChanged();
      status.textContent = `正在保存 ${key.split('.').pop()}…`;
      status.classList.remove('bad');
      void ctx.setConfig('world:qqbot', { [key]: value }).then(
        () => {
          status.textContent = `${key.split('.').pop()} 已保存 ✓${propMap.get(key)?.xHot ? ' 即时生效' : ' 重启后生效'}`;
          status.classList.remove('bad');
        },
        (e: unknown) => {
          status.textContent = `保存 ${key.split('.').pop()} 失败：${errText(e)}`;
          status.classList.add('bad');
        },
      );
    };

    const fieldFor = (key: string): HTMLElement | null => {
      const def = propMap.get(key);
      if (!def) return null;
      return renderField(ctx, def, values[key], (v) => saveConfig(key, v), {
        infoOnly: true,
        inlineBoolean: true,
        hideRestartHint: true,
      });
    };

    const fieldHint = (text: string): HTMLElement => {
      const hint = document.createElement('div');
      hint.className = 'delivery-field-hint';
      hint.textContent = text;
      return hint;
    };

    const compactNumber = (key: string, label: string, unit?: string, hint?: string): HTMLElement | null => {
      const def = propMap.get(key);
      if (!def) return null;
      const wrap = document.createElement('div');
      wrap.className = 'delivery-field';
      const lab = document.createElement('div');
      lab.className = 'delivery-field-label';
      lab.textContent = label;
      if (def.description) lab.appendChild(infoBadge(def.description));
      const control = document.createElement('div');
      control.className = 'delivery-number';
      const commit = (v: string) => saveConfig(key, def.type === 'integer' ? parseInt(v || '0', 10) : parseFloat(v || '0'));
      const input = ui.input({
        value: values[key] == null ? '' : String(values[key]),
        type: 'number',
        onChange: commit,
        onCommit: commit,
      });
      control.appendChild(input);
      if (unit) {
        const suffix = document.createElement('span');
        suffix.className = 'delivery-unit';
        suffix.textContent = unit;
        control.appendChild(suffix);
      }
      wrap.append(lab, control);
      if (hint) wrap.appendChild(fieldHint(hint));
      return wrap;
    };

    const compactToggle = (key: string, label: string, hint?: string): HTMLElement | null => {
      const def = propMap.get(key);
      if (!def) return null;
      const wrap = document.createElement('div');
      wrap.className = 'delivery-field delivery-toggle-field';
      const cb = ui.checkbox(label, {
        checked: values[key] === true,
        onChange: (v: boolean) => saveConfig(key, v),
      });
      cb.el.classList.add('delivery-toggle');
      if (def.description) cb.el.appendChild(infoBadge(def.description));
      wrap.appendChild(cb.el);
      if (hint) wrap.appendChild(fieldHint(hint));
      return wrap;
    };

    const compactText = (key: string, label: string, rows = 2, hint?: string): HTMLElement | null => {
      const def = propMap.get(key);
      if (!def) return null;
      const wrap = document.createElement('div');
      wrap.className = 'delivery-field';
      const lab = document.createElement('div');
      lab.className = 'delivery-field-label';
      lab.textContent = label;
      if (def.description) lab.appendChild(infoBadge(def.description));
      const input = ui.textarea({
        value: Array.isArray(values[key]) ? values[key].join('\n') : String(values[key] ?? ''),
        rows,
        onChange: (v: string) => saveConfig(key, v),
        onCommit: (v: string) => saveConfig(key, v),
      });
      wrap.append(lab, input);
      if (hint) wrap.appendChild(fieldHint(hint));
      return wrap;
    };

    const compactSelect = (
      key: string,
      label: string,
      labels?: Record<string, string>,
      hint?: string,
    ): HTMLElement | null => {
      const def = propMap.get(key);
      if (!def || !def.enum?.length) return null;
      const wrap = document.createElement('div');
      wrap.className = 'delivery-field';
      const lab = document.createElement('div');
      lab.className = 'delivery-field-label';
      lab.textContent = label;
      if (def.description) lab.appendChild(infoBadge(def.description));
      const value = def.enum.includes(String(values[key])) ? String(values[key]) : def.enum[0];
      const select = ui.select({
        value,
        options: def.enum.map((e) => ({ value: e, label: labels?.[e] ?? e })),
        onChange: (v: string) => saveConfig(key, v),
      });
      wrap.append(lab, select);
      if (hint) wrap.appendChild(fieldHint(hint));
      return wrap;
    };

    const makeBlock = (...children: Array<HTMLElement | null>): HTMLDivElement => {
      const block = document.createElement('div');
      block.className = 'delivery-limit-block';
      for (const child of children) if (child) block.appendChild(child);
      return block;
    };

    const blockHead = (text: string): HTMLDivElement => {
      const head = document.createElement('div');
      head.className = 'delivery-subhead';
      head.textContent = text;
      return head;
    };

    const inlineToggleBlock = (key: string, label: string, description: string): HTMLDivElement | null => {
      const def = propMap.get(key);
      if (!def) return null;
      const row = document.createElement('div');
      row.className = 'delivery-inline-row';
      const cb = ui.checkbox(label, {
        checked: values[key] === true,
        onChange: (v: boolean) => saveConfig(key, v),
      });
      cb.el.classList.add('delivery-toggle');
      const desc = document.createElement('span');
      desc.className = 'delivery-inline-desc';
      desc.textContent = description;
      row.append(cb.el, desc);
      return makeBlock(row);
    };

    const inlineNumberBlock = (key: string, label: string, unit: string): HTMLDivElement | null => {
      const def = propMap.get(key);
      if (!def) return null;
      const row = document.createElement('div');
      row.className = 'delivery-inline-number-row';
      const lab = document.createElement('span');
      lab.className = 'delivery-inline-label';
      lab.textContent = label;
      const control = document.createElement('div');
      control.className = 'delivery-number';
      const commit = (v: string) => saveConfig(key, def.type === 'integer' ? parseInt(v || '0', 10) : parseFloat(v || '0'));
      const input = ui.input({
        value: values[key] == null ? '' : String(values[key]),
        type: 'number',
        onChange: commit,
        onCommit: commit,
      });
      control.appendChild(input);
      const suffix = document.createElement('span');
      suffix.className = 'delivery-unit';
      suffix.textContent = unit;
      row.append(lab, control, suffix);
      return makeBlock(row);
    };

    const toggleBlock = (key: string, label: string, hint?: string): HTMLDivElement | null => {
      const field = compactToggle(key, label, hint);
      return field ? makeBlock(field) : null;
    };

    const textBlock = (key: string, label: string, hint?: string): HTMLDivElement | null => {
      const field = compactText(key, label, 1, hint);
      return field ? makeBlock(field) : null;
    };

    const batchOverview = (): string => {
      const n = (key: string) => Number(values['worlds.qqbot.' + key] ?? 0);
      const interval = n('inputMinIntervalSec');
      const delay = n('batchFullDelayMinutes');
      const push = n('batchFollowWindowMinutes');
      const reply = values['worlds.qqbot.followAfterBatchReply'] && n('followWindowMinutes');
      return [
        `每群保留最新 ${n('batchMaxMessages')} 条，${delay ? '满后等 ' + delay + ' 分钟' : '满条即投'}，${interval ? '同群最小间隔 ' + interval + ' 秒' : '不限间隔'}。`,
        `未满时，安静 ${n('batchSilenceMinutes')} 分钟后投递。`,
        push ? `推送成功后接管 ${push} 分钟。` : '推送后不自动接管。',
        reply ? `成功回复原群后接管 ${reply} 分钟。` : '回复后不另开接管窗口。',
      ].join('\n');
    };

    /** 块外壳：标题永远独占一行。 */
    const blockShell = (titleText: string, ...children: HTMLElement[]): HTMLElement => {
      const block = document.createElement('div');
      block.className = 'delivery-block';
      const head = document.createElement('div');
      head.className = 'delivery-block-head';
      head.textContent = titleText;
      block.append(head, ...children);
      return block;
    };

    /** 左栏「唤醒与接管」：关键词、接管时长、两个唤醒开关（开关不带外框）。批量推送后的接管在核心缓冲里。 */
    const wakeTakeoverColumn = (): HTMLElement => {
      const fields = [
        compactText('worlds.qqbot.triggerKeywords', '唤醒关键词', 2, '逗号或换行分隔；留空关闭'),
        compactNumber('worlds.qqbot.followWindowMinutes', '唤醒后接管', '分钟'),
        currentMode === 'batch' ? compactToggle('worlds.qqbot.followAfterBatchReply', '批量回复后临时接管', '沿用唤醒后接管时长，0 分钟关闭') : null,
        compactToggle('worlds.qqbot.replyWake', '引用bot唤醒'),
        compactToggle('worlds.qqbot.groupPokeWake', '戳戳bot唤醒'),
      ].filter((field): field is HTMLElement => !!field);
      for (const field of fields) field.classList.add('delivery-col-field');
      return blockShell('唤醒与接管', ...fields);
    };

    /** 右栏「消息防抖」：两个数字上下排。 */
    const debounceBlock = (): HTMLElement => {
      const fields = [
        compactNumber('worlds.qqbot.wakeDebounceSeconds', '防抖等待', '秒'),
        compactNumber('worlds.qqbot.wakeDebounceMaxMessages', '防抖封顶', '条'),
      ].filter((field): field is HTMLElement => !!field);
      for (const field of fields) field.classList.add('delivery-col-field');
      return blockShell('消息防抖', ...fields);
    };

    const rebuildMode = () => {
      const overview = overviewEl;
      if (!modeHost || !overview) return;
      modeHost.replaceChildren();
      onValuesChanged = () => { overview.textContent = batchOverview(); };
      onValuesChanged();
      // 概览只在批量模式显示；右侧模式列表同步高亮当前模式。
      overview.hidden = currentMode !== 'batch';
      for (const [value, el] of modeItemEls) el.classList.toggle('is-active', value === currentMode);
      if (currentMode === 'batch') {
        const coreBlock = document.createElement('div');
        coreBlock.className = 'delivery-block';
        const coreHead = document.createElement('div');
        coreHead.className = 'delivery-block-head';
        coreHead.textContent = '推送与接管';
        const core = document.createElement('div');
        core.className = 'delivery-param-grid';
        for (const field of [
          compactNumber('worlds.qqbot.batchMaxMessages', '未读上限', '条'),
          compactNumber('worlds.qqbot.batchFullDelayMinutes', '满后延迟', '分钟'),
          compactNumber('worlds.qqbot.batchSilenceMinutes', '沉默等待', '分钟'),
          compactNumber('worlds.qqbot.batchFollowWindowMinutes', '推送接管', '分钟'),
        ]) {
          if (!field) continue;
          // 四项就是概览里那四行，说明重复，去掉圆圈问号。
          field.querySelector('.info-badge')?.remove();
          core.appendChild(field);
        }
        coreBlock.append(coreHead, core);

        // 核心缓冲下方两栏：左=接管时长与唤醒开关，右=消息防抖。
        const advanced = document.createElement('div');
        advanced.className = 'delivery-two-col';
        advanced.append(wakeTakeoverColumn(), debounceBlock());
        modeHost.append(coreBlock, advanced);
      } else if (currentMode === 'hybrid') {
        // 混合模式沿用同样的两栏：左=唤醒与接管（无批量推送项），右=消息防抖；
        // 历史上下文是混合模式专属，单独一块放在下面。
        const advanced = document.createElement('div');
        advanced.className = 'delivery-two-col';
        advanced.append(wakeTakeoverColumn(), debounceBlock());
        const historyField = compactNumber('worlds.qqbot.historyBackfillLimit', '附带更早历史', '条');
        const historyBlock = blockShell('历史上下文', ...(historyField ? [historyField] : []));
        modeHost.append(advanced, historyBlock);
      } else if (currentMode === 'active') {
        // 主动查收专属：私聊始终直投（其余模式私聊本来就直投，没有可观察差异）。
        const direct = compactToggle('worlds.qqbot.alwaysDirectPrivate', '私聊始终直投');
        modeHost.append(blockShell('私聊处理', ...(direct ? [direct] : [])));
        const note = document.createElement('div');
        note.className = 'delivery-empty';
        note.textContent = '主动查收下普通消息进入未读箱，由 bot 主动 peek/read；输入节流和断档补收见共通设置，群成员加入/退出直投见「群管理」页。';
        modeHost.appendChild(note);

      } else {
        const note = document.createElement('div');
        note.className = 'delivery-empty';
        note.textContent = '被动投递沿用原自动投递行为，没有专属参数。需要时可调整下方的共通设置。';
        modeHost.appendChild(note);
      }
    };

    const renderConfig = (s: SchemaResp) => {
      values = { ...s.values };
      propMap = new Map(s.properties.map((d) => [d.key, d]));
      currentMode = String(values[DELIVERY_MODE_KEY] ?? 'hybrid');
      if (!DELIVERY_MODES.some((m) => m.value === currentMode)) currentMode = 'hybrid';
      host.replaceChildren();

      const grid = ui.h('div', 'delivery-grid');
      const left = ui.sheet({ title: '消息投递模式' });
      const modeSelect = ui.select({
        value: currentMode,
        options: DELIVERY_MODES.map((m) => ({ value: m.value, label: m.label })),
        onChange: (v: string) => {
          currentMode = DELIVERY_MODES.some((m) => m.value === v) ? v : 'hybrid';
          saveConfig(DELIVERY_MODE_KEY, currentMode);
          rebuildMode();
        },
      });
      // 模式下拉占满整行；批量概览挪到右侧「批量投递（batch）」说明里，随参数实时刷新。
      modeSelect.classList.add('delivery-mode-select-full');
      // 下拉是这一页唯一需要重启才生效的项：单独做成高级块，配琥珀色「重启生效」标签。
      const modeBlock = document.createElement('div');
      modeBlock.className = 'delivery-block delivery-mode-block';
      const restartTag = document.createElement('span');
      restartTag.className = 'delivery-restart-hint delivery-mode-restart-tag';
      restartTag.textContent = '重启后生效';
      modeBlock.append(modeSelect, restartTag);
      left.body.appendChild(modeBlock);

      modeHost = document.createElement('div');
      modeHost.className = 'delivery-mode-body';
      left.body.appendChild(modeHost);

      const right = ui.sheet({ title: '四种模式说明' });
      const modeList = document.createElement('div');
      modeList.className = 'delivery-mode-list';
      for (const m of DELIVERY_MODES) {
        const item = document.createElement('div');
        item.className = 'delivery-mode-item';
        modeItemEls.set(m.value, item);
        const name = document.createElement('div');
        name.className = 'delivery-mode-name';
        name.textContent = `${m.label}（${m.value}）`;
        const summary = document.createElement('div');
        summary.className = 'delivery-mode-desc';
        summary.textContent = m.summary;
        item.append(name, summary);
        if (m.value === 'batch') {
          overviewEl = document.createElement('div');
          overviewEl.className = 'delivery-summary delivery-mode-overview';
          item.appendChild(overviewEl);
        }
        modeList.appendChild(item);
      }
      right.body.appendChild(modeList);
      grid.append(left.el, right.el);
      host.appendChild(grid);
      rebuildMode();

      const common = ui.foldSheet('delivery-common', {
        title: '全模式共通设置',
      });
      common.note.textContent = '接收侧 / 发送侧 / 身份 / 时间';
      common.body.classList.add('delivery-common-font');
      const limits = document.createElement('div');
      limits.className = 'delivery-common-limits';
      const leftLimits = document.createElement('div');
      leftLimits.className = 'delivery-limit-column';
      const rightLimits = document.createElement('div');
      rightLimits.className = 'delivery-limit-column';

      const antiBlock = document.createElement('div');
      antiBlock.className = 'delivery-limit-block';
      const antiHead = document.createElement('div');
      antiHead.className = 'delivery-subhead';
      antiHead.textContent = '防刷 / 话题结束';
      const antiEnabled = values['worlds.qqbot.antiLoop.enabled'] === true;
      const antiBody = document.createElement('div');
      antiBody.className = 'delivery-mini-grid';
      for (const field of [
        compactNumber('worlds.qqbot.antiLoop.maxConsecutiveBotTurns', '连续发言上限', '次'),
        compactNumber('worlds.qqbot.antiLoop.idleToEndSec', '对方静默收尾', '秒'),
      ]) {
        if (field) antiBody.appendChild(field);
      }
      antiBody.style.display = antiEnabled ? 'grid' : 'none';
      const antiToggle = ui.checkbox('话题自动结束', {
        checked: antiEnabled,
        onChange: (v: boolean) => {
          saveConfig('worlds.qqbot.antiLoop.enabled', v);
          antiBody.style.display = v ? 'grid' : 'none';
        },
      });
      antiToggle.el.classList.add('delivery-toggle');
      const antiDef = propMap.get('worlds.qqbot.antiLoop.enabled');
      if (antiDef?.description) antiToggle.el.appendChild(infoBadge(antiDef.description));
      antiBlock.append(antiHead, antiToggle.el, antiBody, fieldHint('连续发言过多或对方长时间沉默时自动收尾；会影响主动消息。'));

      const groupBlock = document.createElement('div');
      groupBlock.className = 'delivery-limit-block';
      const groupHead = document.createElement('div');
      groupHead.className = 'delivery-subhead';
      groupHead.textContent = '群聊限速';
      const groupEnabled = values['worlds.qqbot.groupSpeak.enabled'] === true;
      const groupBody = document.createElement('div');
      groupBody.className = 'delivery-mini-grid';
      for (const field of [
        compactNumber('worlds.qqbot.groupSpeak.maxPerWindow', '窗口内最多', '条'),
        compactNumber('worlds.qqbot.groupSpeak.windowSec', '窗口长度', '秒'),
      ]) {
        if (field) groupBody.appendChild(field);
      }
      groupBody.style.display = groupEnabled ? 'grid' : 'none';
      const groupToggle = ui.checkbox('群聊发言限速', {
        checked: groupEnabled,
        onChange: (v: boolean) => {
          saveConfig('worlds.qqbot.groupSpeak.enabled', v);
          groupBody.style.display = v ? 'grid' : 'none';
        },
      });
      groupToggle.el.classList.add('delivery-toggle');
      const groupDef = propMap.get('worlds.qqbot.groupSpeak.enabled');
      if (groupDef?.description) groupToggle.el.appendChild(infoBadge(groupDef.description));
      groupBlock.append(groupHead, groupToggle.el, groupBody, fieldHint('包含主动发言和回复，用来防止刷屏/死循环。'));

      const intervalBlock = document.createElement('div');
      intervalBlock.className = 'delivery-limit-block';
      const intervalHead = document.createElement('div');
      intervalHead.className = 'delivery-subhead';
      intervalHead.textContent = '群聊输入最小间隔';
      const intervalBody = document.createElement('div');
      intervalBody.className = 'delivery-mini-grid';
      for (const field of [
        compactNumber('worlds.qqbot.inputMinIntervalSec', '最小间隔', '秒'),
        compactNumber('worlds.qqbot.inputMaxMessagesPerWindow', '最多附带', '条'),
      ]) {
        if (field) intervalBody.appendChild(field);
      }
      intervalBlock.append(intervalHead, intervalBody, fieldHint('每群独立计时，默认 15 秒。间隔内先积压，到期合并，0 = 关闭。'));

      const gapBlock = document.createElement('div');
      gapBlock.className = 'delivery-limit-block';
      const gapHead = document.createElement('div');
      gapHead.className = 'delivery-subhead';
      gapHead.textContent = '断档补收';
      const gapEnabled = values['worlds.qqbot.gapRecovery.enabled'] === true;
      const gapBody = document.createElement('div');
      gapBody.className = 'delivery-mini-grid';
      for (const field of [
        compactNumber('worlds.qqbot.gapRecovery.groupStaleMinutes', '群聊补档时限', '分钟'),
        compactNumber('worlds.qqbot.gapRecovery.maxMessages', '单会话最多补收', '条'),
      ]) {
        if (field) gapBody.appendChild(field);
      }
      gapBody.style.display = gapEnabled ? 'grid' : 'none';
      const gapToggle = ui.checkbox('启用断档补收', {
        checked: gapEnabled,
        onChange: (v: boolean) => {
          saveConfig('worlds.qqbot.gapRecovery.enabled', v);
          gapBody.style.display = v ? 'grid' : 'none';
        },
      });
      gapToggle.el.classList.add('delivery-toggle');
      const gapDef = propMap.get('worlds.qqbot.gapRecovery.enabled');
      if (gapDef?.description) gapToggle.el.appendChild(infoBadge(gapDef.description));
      gapBlock.append(gapHead, gapToggle.el, gapBody, fieldHint('重连或序号跳档时用 OneBot 历史接口补回；群聊超过时限只进未读箱。'));

      const replyBlock = document.createElement('div');
      replyBlock.className = 'delivery-limit-block';
      const replyHead = document.createElement('div');
      replyHead.className = 'delivery-subhead';
      replyHead.textContent = '引用原消息';
      const replyMaxGap = compactNumber(
        'worlds.qqbot.replyMaxGapSec',
        '最长间隔',
        '秒',
        '0 = 不限制时间；仍受本地最近 2000 条快照限制',
      );
      if (replyMaxGap) replyBlock.append(replyHead, replyMaxGap);

      const timeBlock = document.createElement('div');
      timeBlock.className = 'delivery-limit-block';
      const timeHead = document.createElement('div');
      timeHead.className = 'delivery-subhead';
      timeHead.textContent = '时间设置';
      const tzValue = String(values['worlds.qqbot.timezone'] ?? 'Asia/Shanghai');
      // 输入框显示 UTC±N；配置里仍存 IANA 名（Intl 只认 IANA 名）。
      const tzInput = ui.input({ value: displayZone(tzValue), placeholder: 'UTC+8 / Shanghai' });
      const commitTimezone = () => {
        const next = parseZone(tzInput.value);
        try { new Intl.DateTimeFormat('zh', { timeZone: next }); }
        catch { status.textContent = '时区无效，请输入 UTC+8 这样的偏移，或 Asia/Shanghai 等时区名称。'; status.classList.add('bad'); return; }
        tzInput.value = displayZone(next);
        if (next !== values['worlds.qqbot.timezone']) saveConfig('worlds.qqbot.timezone', next);
      };
      tzInput.addEventListener('change', commitTimezone);
      tzInput.addEventListener('keydown', event => { if (event.key === 'Enter') tzInput.blur(); });
      const offsets = Array.from({length: 27}, (_, i) => i - 12);
      const quick = ui.select({
        value: '', options: [{ value: '', label: '选择时区' },
          ...offsets.map(h => ({ value: fixedOffsetZone(h), label: fixedZoneLabel(h) }))],
        onChange: value => { if (value) { tzInput.value = displayZone(value); commitTimezone(); quick.value = ''; } },
      });
      const secondsToggle = compactToggle('worlds.qqbot.timeShowSeconds', '当前时间精确到秒');
      // 手填与下拉同一行：左边输入，右边选固定偏移。
      const tzRow = document.createElement('div');
      tzRow.className = 'delivery-tz-row';
      tzRow.append(ui.field('时区（UTC 偏移或时区名）', tzInput), quick);
      timeBlock.append(timeHead, tzRow);
      if (secondsToggle) {
        secondsToggle.classList.add('timezone-seconds');
        timeBlock.appendChild(secondsToggle);
      }

      const imageAttachBlock = inlineToggleBlock(
        'worlds.qqbot.deliverImageAttachments',
        '主模型识图',
        '不支持时请启用辅助视觉',
      );
      // 视频链接转视频文件：高级字段。开关关着时只显示这一行，白名单隐藏但值保留。
      const autoVideoBlock = (() => {
        const toggle = compactToggle('worlds.qqbot.autoVideoLink', '视频链接转视频文件');
        const groups = compactText('worlds.qqbot.videoLinkGroups', '群白名单', 1, '群号用空格或逗号分隔，留空允许所有监听群');
        if (!toggle && !groups) return null;
        const block = makeBlock(toggle);
        if (groups) {
          groups.classList.add('delivery-video-groups');
          groups.hidden = values['worlds.qqbot.autoVideoLink'] !== true;
          const input = toggle?.querySelector('input');
          input?.addEventListener('change', () => { groups.hidden = !input.checked; });
          block.appendChild(groups);
        }
        return block;
      })();
      // 丢弃无用信息 + 不明确的群戳：同属接收侧过滤，合进一个块。
      const noisePokeBlock = (() => {
        const noise = compactToggle('worlds.qqbot.dropNoiseGroupText', '丢弃无用信息');
        const poke = compactToggle('worlds.qqbot.ambiguousGroupPokeIsSelf', '不明确的群戳按自戳处理');
        if (!noise && !poke) return null;
        if (poke) poke.classList.add('delivery-merged-toggle');
        return makeBlock(noise, poke);
      })();
      const forwardLimitBlock = inlineNumberBlock('worlds.qqbot.forwardExpandLimit', '转发最多看', '条');
      const fileDirBlock = textBlock(
        'worlds.qqbot.fileDir',
        '文件库目录',
        '收到的普通文件；相对部署数据目录或绝对路径',
      );

      const privateRedirectBlock = toggleBlock('worlds.qqbot.allowPrivateRedirect', '私聊分流');
      const mergeForwardBlock = toggleBlock('worlds.qqbot.forwardByMessageId', '合并转发');
      // 图片库目录与发送方式左右并排，发送方式在右。
      const imageDirBlock = makeBlock(
        (() => {
          const row = document.createElement('div');
          row.className = 'delivery-image-row';
          const dir = compactText(
            'worlds.qqbot.imageDir',
            '图片库目录',
            1,
            '供发送 [图片:文件名] 使用；相对部署数据目录或绝对路径',
          );
          const transport = compactSelect(
            'worlds.qqbot.imageTransport',
            '图片发送方式',
            { auto: '自动', path: '本地路径', base64: 'Base64 内联' },
            '远程协议端建议自动或 Base64',
          );
          if (dir) row.appendChild(dir);
          if (transport) row.appendChild(transport);
          return row;
        })(),
      );

      const identityBlock = document.createElement('div');
      identityBlock.className = 'delivery-limit-block';
      const identityHead = blockHead('自称');
      const selfDef = propMap.get('worlds.qqbot.selfName');
      if (selfDef?.description) identityHead.appendChild(infoBadge(selfDef.description));
      identityBlock.appendChild(identityHead);
      if (propMap.has('worlds.qqbot.selfName')) {
        const selfNameInput = ui.input({
          value: values['worlds.qqbot.selfName'] == null ? '' : String(values['worlds.qqbot.selfName']),
          onChange: (v: string) => saveConfig('worlds.qqbot.selfName', v),
          onCommit: (v: string) => saveConfig('worlds.qqbot.selfName', v),
        });
        selfNameInput.classList.add('delivery-short-input');
        identityBlock.appendChild(selfNameInput);
      }

      const receiveTitle = document.createElement('div');
      receiveTitle.className = 'delivery-col-title';
      receiveTitle.textContent = '接收侧';
      const sendTitle = document.createElement('div');
      sendTitle.className = 'delivery-col-title';
      sendTitle.textContent = '发送侧';
      for (const block of [
        receiveTitle,
        imageAttachBlock,
        autoVideoBlock,
        noisePokeBlock,
        forwardLimitBlock,
        intervalBlock,
        gapBlock,
        fileDirBlock,
        timeBlock,
      ]) {
        if (block) leftLimits.appendChild(block);
      }
      for (const block of [
        sendTitle,
        inlineToggleBlock('worlds.qqbot.sendEndsTurn', 'QQ 发送后结束本轮', '关闭后可先发进度再继续任务。重启后生效。'),
        privateRedirectBlock,
        mergeForwardBlock,
        antiBlock,
        groupBlock,
        replyBlock,
        imageDirBlock,
        identityBlock,
      ]) {
        if (block) rightLimits.appendChild(block);
      }
      limits.append(leftLimits, rightLimits);
      common.body.appendChild(limits);
      host.appendChild(common.el);
      status.textContent = '投递设置已加载。';
      status.classList.remove('bad');
    };

    const load = async () => {
      status.textContent = '加载投递设置…';
      status.classList.remove('bad');
      try {
        renderConfig(await ctx.invoke<SchemaResp>('config', ['world:qqbot', '', false]));
      } catch (e) {
        status.textContent = `投递设置读取失败：${errText(e)}`;
        status.classList.add('bad');
        host.replaceChildren(ui.placeholder('投递设置读取失败，请重新打开本页重试。'));
      }
    };

    void load();
  },
};

// 感知与行动：左栏竖向标签页，右栏空态；点标签只替换右栏设置。
const SENSE_PAGES = [
  { key: 'sticker', name: '表情收发', group: 'world:qqbot', prefix: 'worlds.qqbot.sticker.', enabledKey: 'worlds.qqbot.sticker.enabled' },
  { key: 'autosplit', name: '自动拆句', group: 'world:qqbot', prefix: '@patch', enabledKey: 'worlds.qqbot.splitReplyBySentence' },
  { key: 'vision', name: '辅助视觉', group: 'world:qqbot', prefix: 'worlds.qqbot.vision.', enabledKey: 'worlds.qqbot.vision.enabled' },
  { key: 'proactive', name: '主动说话', group: 'world:qqbot', prefix: 'worlds.qqbot.proactive.', enabledKey: 'worlds.qqbot.proactive.enabled' },
  { key: 'voice', name: '语音收发', group: 'world:qqbot-voice', prefix: '', enabledKey: 'worlds.qqbot.voice.enabled' },
  { key: 'admin', name: '群管理员', group: 'world:qqbot', prefix: 'worlds.qqbot.admin.', enabledKey: 'worlds.qqbot.admin.enabled' },
  { key: 'qzone', name: 'QQ空间', group: 'world:qqbot', prefix: 'worlds.qqbot.qzone.', enabledKey: 'worlds.qqbot.qzone.enabled' },
  { key: 'routine', name: '作息功能', group: 'world:qqbot', prefix: 'worlds.qqbot.routine.', enabledKey: 'worlds.qqbot.routine.enabled' },
  { key: 'reminder', name: '到点提醒', group: 'world:qqbot', prefix: 'worlds.qqbot.reminder.', enabledKey: 'worlds.qqbot.reminder.enabled' },
];

const STICKER_EXTRA_KEYS = [
  'worlds.qqbot.emojiDir',
  'worlds.qqbot.stickerPoolDir',
  'worlds.qqbot.stickerPoolChance',
  'worlds.qqbot.stickerPoolForceTag',
  'worlds.qqbot.stickerPoolSoloEnabled',
  'worlds.qqbot.stickerPoolSeparate',
  'worlds.qqbot.stickerPoolMaxSide',
  'worlds.qqbot.stickerPoolShrinkOnStart',
];

const AUTOSPLIT_KEYS = [
  'worlds.qqbot.splitReplyBySentence',
  'worlds.qqbot.sentencesPerMessage',
  'worlds.qqbot.splitByComma',
  'worlds.qqbot.splitCommaMinChars',
  'worlds.qqbot.splitMinSentenceChars',
  'worlds.qqbot.splitNoSplitChars',
  'worlds.qqbot.splitForwardChars',
  'worlds.qqbot.atPosition',
  'worlds.qqbot.sendIntervalMs',
  'worlds.qqbot.sendIntervalByChars',
  'worlds.qqbot.sendIntervalCharsMin',
  'worlds.qqbot.sendIntervalCharsMax',
  'worlds.qqbot.sendIntervalMsMin',
  'worlds.qqbot.sendIntervalMsMax',
];

const PROACTIVE_MODE_LABELS: Record<string, string> = {
  private: '仅私聊',
  group: '仅群',
  both: '私聊与群',
};

const VISION_VIDEO_ENABLED = 'worlds.qqbot.vision.videoEnabled';
const VISION_MULTILINE_FIELDS = new Set([
  'worlds.qqbot.vision.endpoint',
  'worlds.qqbot.vision.apiKeySecret',
  'worlds.qqbot.vision.model',
]);
const VISION_VIDEO_FIELDS = [
  'worlds.qqbot.vision.videoDir',
  'worlds.qqbot.vision.videoFrameIntervalSec',
  'worlds.qqbot.vision.videoMaxFrames',
  'worlds.qqbot.vision.videoSegmentSec',
  'worlds.qqbot.vision.videoMaxSegments',
  'worlds.qqbot.vision.videoAudioEnabled',
  'worlds.qqbot.vision.videoMaxBytes',
];

const ADMIN_MULTILINE_FIELDS = new Set([
  'worlds.qqbot.admin.allowlist',
]);

const ROUTINE_MULTILINE_FIELDS = new Set([
  'worlds.qqbot.routine.greetSleep',
  'worlds.qqbot.routine.greetWake',
  'worlds.qqbot.routine.greetLazy',
]);

const VOICE_PROVIDER_ENABLED = 'worlds.qqbot.voice.provider';
const ASR_GROUP = 'world:qqbot-asr';
const ASR_MODE_KEY = 'worlds.qqbot.asr.mode';
const ASR_MODE_LABELS: Record<string, string> = {
  off: '关闭共享 ASR 引擎',
  local: 'local',
  cloud: 'cloud',
};
const ASR_MODE_NOTES: Record<string, string> = {
  off: '保留旧版关闭配置。视频不转写，语音消息仍可按设置走协议端识别或音频附件。',
  local: '由扩展自动拉起本地 ASR 侧车，默认 FunASR；也可切 sherpaOnnx 省内存。',
  cloud: '调用 OpenAI 兼容的远程转写端点，需要网址、密钥变量和模型名。',
};
const ASR_MODE_FIELDS: Record<string, string[]> = {
  local: [
    'worlds.qqbot.asr.localEngine',
    'worlds.qqbot.asr.localModelPath',
    'worlds.qqbot.asr.localVenv',
    'worlds.qqbot.asr.localPort',
  ],
  cloud: [
    'worlds.qqbot.asr.cloudUrl',
    'worlds.qqbot.asr.cloudApiKeySecret',
    'worlds.qqbot.asr.cloudModel',
  ],
};
const ASR_COMMON_FIELDS = [
  'worlds.qqbot.asr.ffmpegPath',
  'worlds.qqbot.asr.transcribeTimeout',
];
type AsrModelState = {
  engine?: string;
  mode?: string;
  modelPath?: string;
  modelPresent?: boolean;
  download?: { phase?: string; detail?: string; log?: string[] };
};
const VOICE_PROVIDER_FIELDS: Record<string, string[]> = {
  native: [],
  custom: [
    'worlds.qqbot.voice.voiceBaseUrl',
    'worlds.qqbot.voice.voiceApiKeySecret',
    'worlds.qqbot.voice.voiceVoice',
    'worlds.qqbot.voice.voiceTtsModel',
    'worlds.qqbot.voice.voiceTimeout',
    'worlds.qqbot.voice.voiceExtraTts',
  ],
  breeze: [
    'worlds.qqbot.voice.voiceBaseUrl',
    'worlds.qqbot.voice.voiceApiKeySecret',
    'worlds.qqbot.voice.voiceVoice',
    'worlds.qqbot.voice.voiceTimeout',
    'worlds.qqbot.voice.voiceExtraTts',
  ],
  local: [
    'worlds.qqbot.voice.voiceBaseUrl',
    'worlds.qqbot.voice.voiceVoice',
    'worlds.qqbot.voice.voiceTtsModel',
    'worlds.qqbot.voice.voiceTimeout',
    'worlds.qqbot.voice.voiceExtraTts',
  ],
  voxcpm: [
    'worlds.qqbot.voice.voxcpmUrl',
    'worlds.qqbot.voice.voxcpmVoiceDesc',
    'worlds.qqbot.voice.voxcpmSpeed',
    'worlds.qqbot.voice.voxcpmTimesteps',
    'worlds.qqbot.voice.voxcpmSeed',
    'worlds.qqbot.voice.voiceTimeout',
  ],
};

const VOICE_MULTILINE_FIELDS = new Set([
  'worlds.qqbot.voice.voiceBaseUrl',
  'worlds.qqbot.voice.voiceApiKeySecret',
  'worlds.qqbot.voice.voiceVoice',
  'worlds.qqbot.voice.voiceTtsModel',
  'worlds.qqbot.voice.voiceExtraTts',
  'worlds.qqbot.voice.voxcpmUrl',
  'worlds.qqbot.voice.voxcpmVoiceDesc',
]);

const VOICE_PROVIDER_NOTES: Record<string, string> = {
  native: '通过 OneBot 原生接口转写和合成，零额外依赖。',
  custom: '连接远程 OpenAI 兼容音频接口，需要网址、密钥和模型名。',
  breeze: 'Breeze TTS，需要服务基址、密钥变量和音色 ID。',
  local: '连接本地或自建的 OpenAI 兼容音频服务，免 API Key。',
  voxcpm: '连接本地 VoxCPM2 服务，用自然语言描述音色。',
};

function animationDiagnostics(ctx: WebUiPanelContext, active: () => boolean): HTMLElement {
  const section = document.createElement('section');
  section.className = 'sense-animation-log';
  const head = document.createElement('div');
  const title = document.createElement('strong');
  title.textContent = '动图诊断';
  const note = document.createElement('div');
  note.className = 'sense-animation-note';
  note.textContent = '按编号与 Agent 收到的诊断对照。每 5 秒刷新，当前运行期间最多保留 20 条。';
  const latest = document.createElement('div');
  latest.setAttribute('aria-live', 'polite');
  const earlier = document.createElement('details');
  const summary = document.createElement('summary');
  const history = document.createElement('div');
  earlier.append(summary, history);
  earlier.hidden = true;
  const item = (record: AnimationRecord) => {
    const row = document.createElement('article');
    const badge = document.createElement('strong');
    badge.dataset.state = record.outcome;
    badge.textContent = record.outcome;
    const meta = document.createElement('span');
    meta.textContent = 'D' + record.id + ' · ' + record.source + ' · ' + new Date(record.at).toLocaleString('zh-CN', { hour12: false });
    const text = document.createElement('div');
    text.textContent = record.text;
    row.append(badge, meta, text);
    return row;
  };
  let pending = false;
  let lastId = -1;
  const refresh = async () => {
    if (pending || ctx.signal.aborted || !active()) return;
    pending = true;
    try {
      const rows = await ctx.invoke<AnimationRecord[]>('getAnimationDiagnostics', []);
      if (ctx.signal.aborted || !active() || lastId === (rows[0]?.id ?? 0)) return;
      if (rows.length) latest.replaceChildren(item(rows[0]));
      else latest.textContent = '暂无记录。发送一张 GIF 或动画表情后，可在这里查看实际处理结果。';
      earlier.hidden = rows.length < 2;
      summary.textContent = '查看之前的 ' + Math.max(0, rows.length - 1) + ' 条';
      history.replaceChildren(...rows.slice(1).map(item));
      lastId = rows[0]?.id ?? 0;
    } catch {
      latest.textContent = '无法读取动图诊断，请稍后刷新。';
      lastId = -1;
      earlier.hidden = true;
    } finally {
      pending = false;
    }
  };
  head.append(title, ctx.ui.button('刷新诊断', { size: 'sm', onClick: () => void refresh() }));
  section.append(head, note, latest, earlier);
  const timer = setInterval(() => {
    if (!active() || ctx.signal.aborted) stop();
    else if (!document.hidden) void refresh();
  }, 5000);
  function stop() {
    clearInterval(timer);
    ctx.signal.removeEventListener('abort', stop);
  }
  ctx.signal.addEventListener('abort', stop, { once: true });
  void refresh();
  return section;
}

const sensePanel: WebUiPanel = {
  mount(ctx: WebUiPanelContext) {
    const ui = ctx.ui;
    const page = document.createElement('div');
    page.className = 'sense-page';
    const nav = document.createElement('div');
    nav.className = 'sense-nav';
    nav.setAttribute('role', 'tablist');
    nav.setAttribute('aria-orientation', 'vertical');
    const stage = document.createElement('div');
    stage.className = 'sense-stage';
    stage.setAttribute('role', 'tabpanel');
    const tabs = new Map<string, HTMLButtonElement>();
    const statusDots = new Map<string, HTMLSpanElement>();
    const statusEpoch = new Map<string, number>();
    let openKey = '';
    let generation = 0;
    let restartNoticeShown = false;

    const paintStatus = (item: (typeof SENSE_PAGES)[number], on: boolean) => {
      const dot = statusDots.get(item.key);
      if (!dot) return;
      dot.classList.toggle('is-on', on);
      dot.title = on ? '已启用' : '未启用';
      dot.setAttribute('aria-label', on ? '已启用' : '未启用');
    };

    const setStatus = (item: (typeof SENSE_PAGES)[number], on: boolean) => {
      statusEpoch.set(item.key, (statusEpoch.get(item.key) ?? 0) + 1);
      paintStatus(item, on);
    };

    const loadStatus = async (item: (typeof SENSE_PAGES)[number]) => {
      const epoch = statusEpoch.get(item.key) ?? 0;
      try {
        const schema = await ctx.invoke<SchemaResp>('config', [item.group, item.prefix, false]);
        if ((statusEpoch.get(item.key) ?? 0) !== epoch) return;
        paintStatus(item, !!schema.values[item.enabledKey]);
      } catch {
        // 状态读取失败时保持无标记，不阻断标签切换。
      }
    };

    const setActive = () => {
      for (const [key, tab] of tabs) {
        const active = key === openKey;
        tab.classList.toggle('is-active', active);
        tab.setAttribute('aria-selected', active ? 'true' : 'false');
        tab.tabIndex = active ? 0 : -1;
      }
    };

    const loadPage = async (item: (typeof SENSE_PAGES)[number], gen: number) => {
      stage.replaceChildren(ui.placeholder(`正在加载${item.name}设置…`));
      try {
        const schema = await ctx.invoke<SchemaResp>('config', [item.group, item.prefix, false]);
        let asrSchema: SchemaResp | null = null;
        let asrSchemaError = '';
        let stickerSchema: SchemaResp | null = null;
        if (item.key === 'voice') {
          try {
            asrSchema = await ctx.invoke<SchemaResp>('config', [ASR_GROUP, '', false]);
          } catch (e) {
            asrSchemaError = e instanceof Error ? e.message : String(e);
          }
        } else if (item.key === 'sticker') {
          try {
            const general = await ctx.invoke<SchemaResp>('config', ['world:qqbot', '', false]);
            const properties = general.properties.filter((def) => STICKER_EXTRA_KEYS.includes(def.key));
            const extraValues: Record<string, unknown> = {};
            for (const def of properties) extraValues[def.key] = general.values[def.key];
            stickerSchema = { ...general, properties, values: extraValues };
          } catch {
            // 读取失败时仍保留表情包自身的三个字段，不阻断标签页。
          }
        }
        if (gen !== generation || openKey !== item.key) return;
        const values = {
          ...schema.values,
          ...(asrSchema?.values ?? {}),
          ...(stickerSchema?.values ?? {}),
        };
        const allDefs = [
          ...schema.properties,
          ...(asrSchema?.properties ?? []),
          ...(stickerSchema?.properties ?? []),
        ];
        const byKey = new Map(allDefs.map((def) => [def.key, def]));
        const enabledDef = schema.properties.find((d) => d.key === item.enabledKey);
        const enabled = enabledDef ? !!values[item.enabledKey] : true;
        let guideEl: HTMLElement | null = null;
        const guideText = SENSE_GUIDE_TEXTS[item.key];
        if (guideText) {
          guideEl = guideBlock(guideText);
          guideEl.hidden = enabled;
        }
        setStatus(item, enabled);
        const status = ui.msgline('修改后自动保存；带 ? 的说明可悬停查看。');
        const more = document.createElement('div');
        more.className = 'sense-settings-grid sense-more';
        const settings = document.createElement('details');
        settings.open = enabled;
        const settingsTitle = document.createElement('summary');
        settingsTitle.textContent = item.name + '设置';
        settings.append(settingsTitle, more);
        let syncVoiceAsr: (on: boolean) => void = () => {};
        let asrBoxSlot: HTMLElement | null = null;
        const master = document.createElement('div');
        master.className = 'sense-master';
        const commit = (key: string, v: string | number | boolean, after?: () => void) => {
          if (key === 'worlds.qqbot.voice.voiceApiKeySecret' && typeof v === 'string') v = v.trim();
          const changedDef = byKey.get(key);
          const needsRestart = changedDef?.xHot === false;
          const targetGroup = key.startsWith('worlds.qqbot.asr.') ? ASR_GROUP : item.group;
          status.textContent = '正在保存…';
          status.classList.remove('bad');
          void ctx.setConfig(targetGroup, { [key]: v }).then(
            () => {
              status.textContent = needsRestart
                ? '已保存 ✓ · 重启 Coopanion 后生效'
                : '已保存 ✓';
              status.classList.remove('bad');
              values[key] = v;
              if (needsRestart && !restartNoticeShown) {
                restartNoticeShown = true;
                ui.toast('设置已保存，重启 Coopanion 后生效');
              }
              if (key === item.enabledKey) {
                settings.open = !!v;
                if (guideEl) guideEl.hidden = !!v;
                syncVoiceAsr(!!v);
                setStatus(item, !!v);
              }
              after?.();
            },
            (e: unknown) => {
              status.textContent = '保存失败：' + (e instanceof Error ? e.message : String(e));
              status.classList.add('bad');
            },
          );
        };
        const fieldFor = (def: FieldDef, after?: (v: string | number | boolean) => void): HTMLElement => {
          const opts: { infoOnly: true; labels?: Record<string, string>; hideRestartHint?: boolean; unbold: true; multiline?: boolean; rows?: number; inlineBoolean: true } = {
            infoOnly: true,
            hideRestartHint: true,
            unbold: true,
            inlineBoolean: true,
          };
          if (def.key === 'worlds.qqbot.proactive.prompt' || def.key === 'worlds.qqbot.qzone.postPrompt') {
            opts.multiline = true;
            opts.rows = 4;
          }
          if (def.key === 'worlds.qqbot.proactive.mode') opts.labels = PROACTIVE_MODE_LABELS;
          if (def.key === 'worlds.qqbot.vision.animationMode') opts.labels = { keyframes: '关键帧（单张拼图）', full: '完整识别（逐帧分批）' };
          if (def.key === 'worlds.qqbot.voice.ttsFailure') opts.labels = { stop: '停止发送（默认）', text: '回退文字' };
          if (def.key === 'worlds.qqbot.atPosition') opts.labels = { head: '第一条开头', tail: '最后一条末尾' };
          if (def.key === ASR_MODE_KEY) opts.labels = ASR_MODE_LABELS;
          if (def.key.startsWith('worlds.qqbot.asr.')) opts.rows = 1;
          if (item.key === 'vision' && VISION_MULTILINE_FIELDS.has(def.key)) opts.multiline = true;
          if (item.key === 'admin' && ADMIN_MULTILINE_FIELDS.has(def.key)) opts.multiline = true;
          if (item.key === 'routine' && ROUTINE_MULTILINE_FIELDS.has(def.key)) opts.multiline = true;
          if (item.key === 'voice' && VOICE_MULTILINE_FIELDS.has(def.key)) {
            opts.multiline = true;
            opts.rows = 1;
          }
          const field = renderField(ctx, def, values[def.key], (v) => commit(def.key, v, after ? () => after(v) : undefined), opts);
          if (isLongText(def.key, def)) field.classList.add('sense-field-wide');
          return field;
        };
        const appendField = (host: HTMLElement, key: string, after?: (v: string | number | boolean) => void) => {
          const def = byKey.get(key);
          if (def) host.appendChild(fieldFor(def, after));
        };
        const pageDefs = item.key === 'autosplit'
          ? allDefs.filter((def) => AUTOSPLIT_KEYS.includes(def.key))
          : allDefs;
        const hasColdField = pageDefs.some((def) => def.xHot === false);
        const restartHint = (needs: boolean): string | undefined => (needs ? '重启后生效' : undefined);
        const inlineCheck = (def: FieldDef, checked: boolean, after?: (v: string | number | boolean) => void, rightHint?: string): HTMLElement => {
          const box = ui.checkbox(def.title, {
            checked,
            onChange: (v: boolean) => commit(def.key, v, after ? () => after(v) : undefined),
          });
          const text = box.el.querySelector('span');
          if (text && def.description) text.appendChild(infoBadge(def.description));
          if (rightHint) {
            const hint = document.createElement('span');
            hint.className = 'sense-restart-hint';
            hint.textContent = rightHint;
            box.el.appendChild(hint);
          }
          box.el.classList.add('sense-inline-check');
          return box.el;
        };
        const inlineToggle = (label: string, checked: boolean, onChange: (v: boolean) => void, opts?: { description?: string; disabled?: boolean; bold?: boolean }) => {
          const box = ui.checkbox(label, {
            checked,
            disabled: opts?.disabled,
            onChange,
          });
          const text = box.el.querySelector('span');
          if (text && opts?.description) text.appendChild(infoBadge(opts.description));
          box.el.classList.add('sense-field-inline-check');
          if (opts?.bold) box.el.classList.add('is-bold');
          if (opts?.disabled) box.el.classList.add('is-disabled');
          return box;
        };

        if (item.key === 'sticker') {
          const autoKey = 'worlds.qqbot.sticker.enabled';
          const forceKey = 'worlds.qqbot.stickerPoolForceTag';
          const autoDef = byKey.get(autoKey);
          const forceDef = byKey.get(forceKey);
          const autoOn = !!values[autoKey];
          const forceOn = !!values[forceKey];

          const autoBody = document.createElement('div');
          autoBody.className = 'sense-sticker-body';
          autoBody.hidden = !autoOn;
          const autoHead = document.createElement('div');
          autoHead.className = 'sense-master';
          const autoToggle = inlineToggle('自动收藏', autoOn, (v) => {
            commit(autoKey, v, () => {
              autoBody.hidden = !v;
              setStatus(item, v || !!values[forceKey]);
            });
          }, { description: autoDef?.description, bold: true });
          if (['worlds.qqbot.sticker.enabled', 'worlds.qqbot.sticker.captureMode', 'worlds.qqbot.emojiDir']
            .some((key) => byKey.get(key)?.xHot === false)) {
            const hint = document.createElement('span');
            hint.className = 'sense-restart-hint';
            hint.textContent = '重启后生效';
            autoToggle.el.appendChild(hint);
          }
          autoHead.appendChild(autoToggle.el);

          const autoCols = document.createElement('div');
          autoCols.className = 'sense-two-col sense-sticker-cols';
          const autoLeft = document.createElement('div');
          autoLeft.className = 'sense-col';
          const autoRight = document.createElement('div');
          autoRight.className = 'sense-col';

          const captureRow = document.createElement('div');
          captureRow.className = 'sticker-inline-row';
          const captureDef = byKey.get('worlds.qqbot.sticker.captureMode');
          if (captureDef) {
            const captureField = renderField(ctx, captureDef, values[captureDef.key], (v) => commit(captureDef.key, v), {
              infoOnly: true,
              hideRestartHint: true,
              unbold: true,
              labels: { sticker: '仅表情包', allImages: '所有图片' },
            });
            captureField.classList.add('sticker-capture-field');
            captureField.style.margin = '10px 0 0';
            captureRow.appendChild(captureField);
          }
          const syncDef = byKey.get('worlds.qqbot.sticker.addToQQFavorites');
          if (syncDef) {
            const syncField = renderField(ctx, syncDef, values[syncDef.key], (v) => commit(syncDef.key, v), {
              infoOnly: true,
              hideRestartHint: true,
              unbold: true,
              inlineBoolean: true,
            });
            syncField.classList.add('sticker-sync-field');
            syncField.style.margin = '0 0 2px';
            captureRow.appendChild(syncField);
          }
          autoLeft.appendChild(captureRow);

          const dirDef = byKey.get('worlds.qqbot.emojiDir');
          if (dirDef) {
            const dirField = renderField(ctx, dirDef, values[dirDef.key], (v) => commit(dirDef.key, v), {
              infoOnly: true,
              hideRestartHint: true,
              unbold: true,
              multiline: true,
              rows: 1,
            });
            dirField.classList.add('sticker-dir-field');
            autoLeft.appendChild(dirField);
          }

          const captureNotes = document.createElement('div');
          captureNotes.className = 'delivery-mode-list sense-sticker-notes';
          for (const [name, desc] of [
            ['仅表情包', '只收藏 OneBot 明确标成表情包/表情图的消息，普通图片不收藏。'],
            ['所有图片', '聊天里的所有图片都会作为表情候选收藏，普通照片也会进来。'],
          ] as const) {
            const row = document.createElement('div');
            row.className = 'delivery-mode-item';
            const rowName = document.createElement('div');
            rowName.className = 'delivery-mode-name';
            rowName.textContent = name;
            const rowDesc = document.createElement('div');
            rowDesc.className = 'delivery-mode-desc';
            rowDesc.textContent = desc;
            row.append(rowName, rowDesc);
            captureNotes.appendChild(row);
          }
          autoRight.appendChild(captureNotes);
          autoCols.append(autoLeft, autoRight);
          autoBody.appendChild(autoCols);

          const autoBlock = document.createElement('div');
          autoBlock.className = 'sense-sticker-system';
          autoBlock.append(autoHead, autoBody);
          more.appendChild(autoBlock);

          const forceBody = document.createElement('div');
          forceBody.className = 'sense-sticker-body';
          forceBody.hidden = !forceOn;
          const forceHead = document.createElement('div');
          forceHead.className = 'sense-master';
          const forceToggle = inlineToggle('强制表情', forceOn, (v) => {
            commit(forceKey, v, () => {
              forceBody.hidden = !v;
              setStatus(item, !!values[autoKey] || v);
            });
          }, { description: forceDef?.description, bold: true });
          if (['worlds.qqbot.stickerPoolShrinkOnStart', 'worlds.qqbot.stickerPoolDir']
            .some((key) => byKey.get(key)?.xHot === false)) {
            const hint = document.createElement('span');
            hint.className = 'sense-restart-hint';
            hint.textContent = '重启后生效';
            forceToggle.el.appendChild(hint);
          }
          forceHead.appendChild(forceToggle.el);

          const forceCols = document.createElement('div');
          forceCols.className = 'sense-two-col sense-sticker-cols';
          const forceLeft = document.createElement('div');
          forceLeft.className = 'sense-col';
          const forceRight = document.createElement('div');
          forceRight.className = 'sense-col';
          appendField(forceLeft, 'worlds.qqbot.stickerPoolChance');
          appendField(forceLeft, 'worlds.qqbot.stickerPoolSoloEnabled');
          appendField(forceLeft, 'worlds.qqbot.stickerPoolSeparate');
          const poolDirDef = byKey.get('worlds.qqbot.stickerPoolDir');
          if (poolDirDef) {
            const poolDirField = renderField(ctx, poolDirDef, values[poolDirDef.key], (v) => commit(poolDirDef.key, v), {
              infoOnly: true,
              hideRestartHint: true,
              unbold: true,
              multiline: true,
              rows: 1,
            });
            forceRight.appendChild(poolDirField);
          }
          appendField(forceRight, 'worlds.qqbot.stickerPoolShrinkOnStart');
          appendField(forceRight, 'worlds.qqbot.stickerPoolMaxSide');
          forceCols.append(forceLeft, forceRight);
          forceBody.appendChild(forceCols);

          const forceBlock = document.createElement('div');
          forceBlock.className = 'sense-sticker-system';
          forceBlock.append(forceHead, forceBody);
          more.appendChild(forceBlock);
        } else if (item.key === 'autosplit') {
          const cols = document.createElement('div');
          cols.className = 'sense-two-col';
          const left = document.createElement('div');
          left.className = 'sense-col';
          const right = document.createElement('div');
          right.className = 'sense-col';
          for (const key of [
            'worlds.qqbot.sentencesPerMessage',
            'worlds.qqbot.splitByComma',
            'worlds.qqbot.splitCommaMinChars',
            'worlds.qqbot.splitMinSentenceChars',
            'worlds.qqbot.splitNoSplitChars',
            'worlds.qqbot.splitForwardChars',
          ]) {
            appendField(left, key);
          }
          appendField(left, 'worlds.qqbot.atPosition');
          const byCharsDef = byKey.get('worlds.qqbot.sendIntervalByChars');
          const byCharsOn = !!values['worlds.qqbot.sendIntervalByChars'];
          const fixedIntervalDef = byKey.get('worlds.qqbot.sendIntervalMs');
          const fixedIntervalField = fixedIntervalDef ? fieldFor(fixedIntervalDef) : null;
          const intervalBody = document.createElement('div');
          intervalBody.className = 'sense-interval-body';
          intervalBody.hidden = !byCharsOn;
          if (byCharsDef) {
            const intervalMaster = document.createElement('div');
            intervalMaster.className = 'sense-master sense-interval-master';
            const intervalToggle = inlineToggle(byCharsDef.title, byCharsOn, (v) => {
              commit(byCharsDef.key, v, () => {
                intervalBody.hidden = !v;
                if (fixedIntervalField) fixedIntervalField.hidden = v;
              });
            }, { description: byCharsDef.description, bold: true });
            intervalMaster.appendChild(intervalToggle.el);
            right.appendChild(intervalMaster);
          }
          if (fixedIntervalField) {
            fixedIntervalField.classList.add('sense-interval-fixed');
            fixedIntervalField.hidden = byCharsOn;
            right.appendChild(fixedIntervalField);
          }
          for (const key of [
            'worlds.qqbot.sendIntervalCharsMin',
            'worlds.qqbot.sendIntervalCharsMax',
            'worlds.qqbot.sendIntervalMsMin',
            'worlds.qqbot.sendIntervalMsMax',
          ]) {
            appendField(intervalBody, key);
          }
          right.appendChild(intervalBody);
          cols.append(left, right);
          more.appendChild(cols);
        } else if (item.key === 'vision') {
          for (const key of ['worlds.qqbot.vision.endpoint', 'worlds.qqbot.vision.apiKeySecret', 'worlds.qqbot.vision.model']) {
            appendField(more, key);
          }
          const videoDef = byKey.get(VISION_VIDEO_ENABLED);
          const videoMore = document.createElement('div');
          videoMore.className = 'sense-settings-grid sense-video-more';
          const videoOn = videoDef ? !!values[VISION_VIDEO_ENABLED] : false;
          videoMore.hidden = !videoOn;
          if (videoDef) {
            const videoMaster = document.createElement('div');
            videoMaster.className = 'sense-master sense-submaster';
            const videoCold = videoDef.xHot === false
              || VISION_VIDEO_FIELDS.some((key) => byKey.get(key)?.xHot === false);
            videoMaster.appendChild(inlineCheck(videoDef, videoOn, (v) => { videoMore.hidden = !v; }, restartHint(videoCold)));
            more.appendChild(videoMaster);
          }
          for (const key of VISION_VIDEO_FIELDS) appendField(videoMore, key);
          more.appendChild(videoMore);
        } else if (item.key === 'proactive') {
          const cols = document.createElement('div');
          cols.className = 'sense-two-col sense-voice-cols';
          const left = document.createElement('div');
          left.className = 'sense-col';
          const right = document.createElement('div');
          right.className = 'sense-col';
          appendField(left, 'worlds.qqbot.proactive.mode');
          appendField(left, 'worlds.qqbot.proactive.withNickname');
          appendField(left, 'worlds.qqbot.proactive.allowSkip');
          appendField(left, 'worlds.qqbot.proactive.prompt');
          appendField(left, 'worlds.qqbot.proactive.tickSec');
          appendField(left, 'worlds.qqbot.proactive.warmupChance');
          appendField(left, 'worlds.qqbot.proactive.stableChancePerTick');
          appendField(right, 'worlds.qqbot.proactive.dailyQuota');
          appendField(right, 'worlds.qqbot.proactive.privateCooldownSec');
          appendField(right, 'worlds.qqbot.proactive.groupCooldownSec');
          appendField(right, 'worlds.qqbot.proactive.skipCooldownMin');
          appendField(right, 'worlds.qqbot.proactive.minGapMin');
          cols.append(left, right);
          more.appendChild(cols);
        } else if (item.key === 'voice') {
          const cols = document.createElement('div');
          cols.className = 'sense-two-col';
          const left = document.createElement('div');
          left.className = 'sense-col';
          const right = document.createElement('div');
          right.className = 'sense-col';
          const providerDef = byKey.get(VOICE_PROVIDER_ENABLED);
          const providerFields = document.createElement('div');
          providerFields.className = 'sense-provider-fields';
          const providerRow = document.createElement('div');
          providerRow.className = 'sense-voice-provider-row';
          const providerNotes = document.createElement('div');
          providerNotes.className = 'sense-provider-notes sense-voice-provider-notes';
          const noteEls = new Map<string, HTMLElement>();
          for (const [provider, note] of Object.entries(VOICE_PROVIDER_NOTES)) {
            const row = document.createElement('div');
            row.className = 'sense-provider-note';
            const name = document.createElement('div');
            name.className = 'sense-provider-note-name';
            name.textContent = provider;
            const desc = document.createElement('div');
            desc.className = 'sense-provider-note-desc';
            desc.textContent = note;
            row.append(name, desc);
            providerNotes.appendChild(row);
            noteEls.set(provider, row);
          }
          const markProvider = (provider: string) => {
            for (const [id, el] of noteEls) el.classList.toggle('is-active', id === provider);
          };
          const renderProviderFields = (provider: string) => {
            providerFields.replaceChildren();
            const keys = VOICE_PROVIDER_FIELDS[provider] ?? [];
            for (const key of keys) appendField(providerFields, key);
            const other = [...new Set(Object.values(VOICE_PROVIDER_FIELDS).flat())].filter(key => !keys.includes(key));
            if (other.length) {
              const extra = ui.foldSheet('voice-other-providers', { title: '其他语音供应商参数' });
              for (const key of other) appendField(extra.body, key);
              providerFields.appendChild(extra.el);
            }
            markProvider(provider);
          };
          if (providerDef) providerRow.appendChild(fieldFor(providerDef, (v) => renderProviderFields(String(v))));
          appendField(providerRow, 'worlds.qqbot.voice.tts');
          left.appendChild(providerRow);
          appendField(left, 'worlds.qqbot.voice.ttsFailure');
          appendField(left, 'worlds.qqbot.voice.voiceFileDir');
          left.appendChild(providerFields);
          right.appendChild(providerNotes);
          renderProviderFields(String(values[VOICE_PROVIDER_ENABLED] ?? 'native'));
          cols.append(left, right);
          more.appendChild(cols);

          const asrEnabledKey = 'worlds.qqbot.voice.asr';
          const asrDef = byKey.get(asrEnabledKey);
          const asrOn = Boolean(values[asrEnabledKey]);
          let refreshAsrState: () => void = () => { /* ASR 区建好后接管 */ };
          const asrMaster = document.createElement('div');
          asrMaster.className = 'sense-master';
          let asrInput: HTMLInputElement | null = null;
          if (asrDef) {
            const asrToggle = inlineCheck(asrDef, asrOn);
            asrInput = asrToggle.querySelector('input');
            asrMaster.appendChild(asrToggle);
            syncVoiceAsr = (on: boolean) => {
              if (!asrInput) return;
              asrInput.disabled = !on;
              asrInput.style.pointerEvents = on ? '' : 'none';
              asrToggle.classList.toggle('is-disabled', !on);
              asrToggle.setAttribute('aria-disabled', String(!on));
            };
            syncVoiceAsr(enabled);
          } else {
            const noAsrHint = document.createElement('div');
            noAsrHint.className = 'sense-asr-error';
            noAsrHint.textContent = '当前版本未提供收语音转文字开关。';
            asrMaster.appendChild(noAsrHint);
          }

          const asrBox = document.createElement('div');
          asrBox.className = 'sense-asr-section';
          const asrBody = document.createElement('div');
          asrBody.className = 'sense-asr-body';
          if (!asrSchema) {
            const error = document.createElement('div');
            error.className = 'sense-asr-error';
            error.textContent = '读取语音识别设置失败：' + (asrSchemaError || '未知错误');
            asrBody.appendChild(error);
          } else {
            const asrHead = document.createElement('div');
            asrHead.className = 'sense-asr-head';
            asrHead.textContent = '语音识别（ASR）';
            const asrCols = document.createElement('div');
            asrCols.className = 'sense-two-col sense-voice-cols sense-asr-cols';
            const asrLeft = document.createElement('div');
            asrLeft.className = 'sense-col';
            const asrRight = document.createElement('div');
            asrRight.className = 'sense-col';
            const asrNotes = document.createElement('div');
            asrNotes.className = 'sense-provider-notes sense-asr-notes';
            const asrNoteEls = new Map<string, HTMLElement>();
            for (const [mode, note] of Object.entries(ASR_MODE_NOTES)) {
              const row = document.createElement('div');
              row.className = 'sense-provider-note';
              const name = document.createElement('div');
              name.className = 'sense-provider-note-name';
              name.textContent = mode;
              const desc = document.createElement('div');
              desc.className = 'sense-provider-note-desc';
              desc.textContent = note;
              row.append(name, desc);
              asrNotes.appendChild(row);
              asrNoteEls.set(mode, row);
            }
            const markAsrMode = (mode: string) => {
              for (const [id, el] of asrNoteEls) el.classList.toggle('is-active', id === mode);
            };
            const asrTools = document.createElement('div');
            asrTools.className = 'sense-asr-tools';
            const asrStateText = document.createElement('span');
            asrStateText.className = 'sense-asr-state';
            const asrDownload = ui.button('下载/校验 ASR 模型', {
              onClick: () => {
                asrDownload.disabled = true;
                asrDownload.textContent = '下载中…';
                void ctx.invoke('downloadAsrModel', []).then(
                  (r: unknown) => {
                    ui.toast(typeof r === 'string' ? r : JSON.stringify(r));
                  },
                  (e: unknown) => {
                    ui.toast('下载失败：' + (e instanceof Error ? e.message : String(e)));
                  },
                ).finally(() => {
                  void refreshAsrState();
                });
              },
            });
            asrDownload.classList.add('sense-asr-download');
            const details = document.createElement('details');
            const heading = document.createElement('summary');
            heading.textContent = '语音服务状态和模型下载日志';
            const voiceState = document.createElement('pre');
            const modelLog = document.createElement('pre');
            const refreshVoice = async () => {
              try { voiceState.textContent = statusText(await ctx.invoke<Record<string, unknown>>('getVoiceState')); }
              catch { voiceState.textContent = '语音状态读取失败'; }
            };
            details.addEventListener('toggle', () => { if (details.open) void refreshVoice(); });
            details.append(heading, ui.button('刷新状态', { onClick: () => { void refreshVoice(); void refreshAsrState(); } }), voiceState, modelLog);
            asrTools.append(asrStateText, asrDownload, details);

            const asrFields = document.createElement('div');
            asrFields.className = 'sense-settings-grid sense-asr-fields';

            let asrState: AsrModelState | null = null;
            let asrPoll: ReturnType<typeof setTimeout> | null = null;
            ctx.signal.addEventListener('abort', () => { if (asrPoll) clearTimeout(asrPoll); }, { once: true });
            const scheduleAsrPoll = () => {
              if (asrPoll) return;
              asrPoll = setTimeout(() => {
                asrPoll = null;
                void refreshAsrState();
              }, 2000);
            };
            const paintAsrState = () => {
              modelLog.textContent = asrState ? [asrState.modelPath, asrState.download?.detail, ...(asrState.download?.log ?? [])].filter(Boolean).join('\n') : '';
              if (!asrState) {
                asrStateText.textContent = '模型状态读取失败';
                asrDownload.disabled = false;
                asrDownload.textContent = '下载/校验 ASR 模型';
                return;
              }
              const working = asrState.download?.phase === 'working';
              if (working) {
                asrStateText.textContent = `模型下载中：${asrState.download?.detail || '请稍候…'}`;
                asrDownload.disabled = true;
                asrDownload.textContent = '下载中…';
                scheduleAsrPoll();
              } else {
                const engine = asrState.engine || String(values['worlds.qqbot.asr.localEngine'] ?? 'funasr');
                asrStateText.textContent = `模型：${asrState.modelPresent ? '已就绪' : '未下载'} · 引擎 ${engine}`;
                asrDownload.disabled = false;
                asrDownload.textContent = '下载/校验 ASR 模型';
              }
              asrStateText.title = asrState.modelPath || '';
            };
            refreshAsrState = async () => {
              if (ctx.signal.aborted || gen !== generation || openKey !== item.key) return;
              try {
                asrState = await ctx.invoke<AsrModelState>('getAsrModelState', []);
              } catch {
                asrState = null;
              }
              if (ctx.signal.aborted || gen !== generation || openKey !== item.key) return;
              paintAsrState();
            };
            const renderAsrMode = (mode: string) => {
              asrFields.replaceChildren();
              const modeFields = ASR_MODE_FIELDS[mode] ?? [];
              for (const key of modeFields) appendField(asrFields, key);
              for (const key of ASR_COMMON_FIELDS) appendField(asrFields, key);
              const other = Object.values(ASR_MODE_FIELDS).flat().filter(key => !modeFields.includes(key));
              if (other.length) {
                const extra = ui.foldSheet('asr-other-modes', { title: '其他识别模式参数' });
                for (const key of other) appendField(extra.body, key);
                asrFields.appendChild(extra.el);
              }
              markAsrMode(mode);
              void refreshAsrState();
            };
            const asrModeDef = byKey.get(ASR_MODE_KEY);
            const asrModeRow = document.createElement('div');
            asrModeRow.className = 'sense-asr-mode-row';
            if (asrModeDef) {
              asrModeRow.appendChild(fieldFor(asrModeDef, (v) => renderAsrMode(String(v))));
            }
            appendField(asrMaster, 'worlds.qqbot.voice.audioFallback');
            asrLeft.append(asrModeRow, asrTools);
            asrRight.appendChild(asrNotes);
            asrCols.append(asrLeft, asrRight);
            asrBody.append(asrHead, asrCols, asrFields);
            renderAsrMode(String(values[ASR_MODE_KEY] ?? 'local'));
          }
          asrBox.append(asrMaster, asrBody);
          asrBoxSlot = asrBox;
        } else if (item.key === 'admin') {
          const allowKey = 'worlds.qqbot.admin.allowGroupAdmins';
          const ownerKey = 'worlds.qqbot.admin.ownerOnly';
          appendField(more, 'worlds.qqbot.admin.allowlist');

          const ownerOn = !!values[allowKey];
          const adminBox = inlineToggle('允许群管指挥', ownerOn && !values[ownerKey], (v) => {
            commit(ownerKey, !v);
          }, {
            description: '勾选此条时额外允许群管理员指挥，包括群主',
            disabled: !ownerOn,
          });
          const ownerBox = inlineToggle('群主可指挥', ownerOn, (v) => {
            commit(allowKey, v, () => {
              adminBox.input.disabled = !v;
              adminBox.el.classList.toggle('is-disabled', !v);
              adminBox.input.checked = Boolean(v && !values[ownerKey]);
            });
          }, {
            description: '勾选此条时允许授权指挥官和群主指挥',
          });
          const cols = document.createElement('div');
          cols.className = 'sense-two-col';
          const left = document.createElement('div');
          left.className = 'sense-col';
          const right = document.createElement('div');
          right.className = 'sense-col';
          const ownerPerm = document.createElement('div');
          ownerPerm.className = 'sense-admin-perms';
          ownerPerm.append(ownerBox.el, adminBox.el);
          left.appendChild(ownerPerm);

          let memberDef: FieldDef | undefined;
          let memberValue: unknown;
          try {
            const general = await ctx.invoke<SchemaResp>('config', ['world:qqbot', '', false]);
            if (gen !== generation || openKey !== item.key) return;
            memberDef = general.properties.find((def) => def.key === 'worlds.qqbot.directMemberEvents');
            memberValue = general.values['worlds.qqbot.directMemberEvents'];
          } catch {
            memberDef = undefined;
          }
          appendField(left, 'worlds.qqbot.admin.allowJoin');
          const directDef = memberDef;
          if (directDef) {
            byKey.set(directDef.key, directDef);
            left.appendChild(renderField(ctx, directDef, memberValue, (v) => commit(directDef.key, v), {
              infoOnly: true,
              hideRestartHint: true,
              unbold: true,
              inlineBoolean: true,
            }));
          }

          for (const key of [
            'worlds.qqbot.admin.allowSelf',
            'worlds.qqbot.admin.allowSelfKick',
            'worlds.qqbot.admin.kickRejectRejoin',
          ]) {
            appendField(right, key);
          }
          cols.append(left, right);
          more.appendChild(cols);

          const protect = ui.foldSheet('sense-admin-protect', { title: '保护设置' });
          protect.note.textContent = '群主与管理员保护';
          appendField(protect.body, 'worlds.qqbot.admin.protectOwner');
          appendField(protect.body, 'worlds.qqbot.admin.protectAdmins');
          more.appendChild(protect.el);
        } else if (item.key === 'qzone') {
          const cols = document.createElement('div');
          cols.className = 'sense-two-col';
          const left = document.createElement('div');
          left.className = 'sense-col';
          const right = document.createElement('div');
          right.className = 'sense-col';
          appendField(left, 'worlds.qqbot.qzone.postReminderEnabled');
          appendField(left, 'worlds.qqbot.qzone.allowSkip');
          appendField(left, 'worlds.qqbot.qzone.postPrompt');
          const imageKey = 'worlds.qqbot.qzone.imageMode';
          const imageDef = byKey.get(imageKey);
          if (imageDef) {
            const imageToggle = inlineToggle('自动附图', values[imageKey] === 'recent', (v) => {
              commit(imageKey, v ? 'recent' : 'none');
            }, { description: imageDef.description });
            const imageText = imageToggle.el.querySelector('span');
            if (imageText) {
              const note = document.createElement('span');
              note.className = 'sense-qzone-inline-note';
              note.textContent = '使用最近 QQ 图片';
              imageText.appendChild(note);
            }
            imageToggle.el.classList.add('sense-qzone-image-toggle');
            left.appendChild(imageToggle.el);
          }
          appendField(left, 'worlds.qqbot.qzone.dailyQuota');
          const permissionKey = 'worlds.qqbot.qzone.permission';
          const permissionLabels: Record<string, string> = {
            '1': '公开',
            '4': '好友',
            '16': '指定人',
            '64': '仅自己',
            '128': '黑名单',
          };
          const permissionRaw = Number(values[permissionKey]);
          const permissionValue = [1, 4, 16, 64, 128].includes(permissionRaw) ? permissionRaw : 1;
          const permissionExtra = document.createElement('div');
          permissionExtra.className = 'sense-qzone-permission-extra';
          const permissionExtraDef = byKey.get('worlds.qqbot.qzone.permissionUins');
          if (permissionExtraDef) {
            permissionExtra.appendChild(renderField(
              ctx,
              permissionExtraDef,
              values['worlds.qqbot.qzone.permissionUins'],
              (v) => commit('worlds.qqbot.qzone.permissionUins', v),
              { infoOnly: true, hideRestartHint: true, unbold: true, multiline: true, rows: 1 },
            ));
          }
          const updatePermissionExtra = (v: number) => {
            permissionExtra.hidden = v !== 16 && v !== 128;
          };
          const permissionDef = byKey.get(permissionKey);
          if (permissionDef) {
            const permissionField = renderField(
              ctx,
              { ...permissionDef, type: 'string', enum: ['1', '4', '16', '64', '128'] },
              String(permissionValue),
              (v) => {
                const n = Number(v);
                updatePermissionExtra(n);
                commit(permissionKey, n);
              },
              { infoOnly: true, hideRestartHint: true, unbold: true, labels: permissionLabels },
            );
            left.appendChild(permissionField);
          }
          updatePermissionExtra(permissionValue);
          left.appendChild(permissionExtra);
          appendField(right, 'worlds.qqbot.qzone.publicFeedEnabled');
          appendField(right, 'worlds.qqbot.qzone.autoReplyComments.enabled');
          appendField(right, 'worlds.qqbot.qzone.autoReplyComments.pollEnabled');
          appendField(right, 'worlds.qqbot.qzone.autoReplyComments.pollIntervalSec');
          appendField(right, 'worlds.qqbot.qzone.commentAction');
          cols.append(left, right);
          more.appendChild(cols);
        } else if (item.key === 'routine') {
          const cols = document.createElement('div');
          cols.className = 'sense-two-col';
          const left = document.createElement('div');
          left.className = 'sense-col';
          const right = document.createElement('div');
          right.className = 'sense-col';
          appendField(left, 'worlds.qqbot.routine.sleepStart');
          appendField(left, 'worlds.qqbot.routine.sleepEnd');
          appendField(right, 'worlds.qqbot.routine.lazyStart');
          appendField(right, 'worlds.qqbot.routine.lazyEnd');
          cols.append(left, right);
          more.appendChild(cols);
          for (const key of ['worlds.qqbot.routine.greetSleep', 'worlds.qqbot.routine.greetWake', 'worlds.qqbot.routine.greetLazy']) {
            appendField(more, key);
          }
        } else {
          for (const def of schema.properties) {
            if (def.key !== item.enabledKey) appendField(more, def.key);
          }
        }

        const masterDef = enabledDef && item.key === 'autosplit'
          ? { ...enabledDef, title: '自动拆句' }
          : enabledDef;
        if (masterDef && item.key !== 'sticker') {
          master.appendChild(inlineCheck(masterDef, enabled, undefined, restartHint(hasColdField)));
        }
        const body = document.createElement('div');
        body.className = 'sense-settings';
        if (enabledDef && item.key !== 'sticker') body.appendChild(master);
        if (item.key === 'vision') {
          const animation = byKey.get('worlds.qqbot.vision.animationEnabled');
          if (animation) {
            const row = document.createElement('div');
            row.className = 'sense-master';
            const fields = document.createElement('div');
            fields.hidden = !values[animation.key];
            const modeKey = 'worlds.qqbot.vision.animationMode';
            const limit = document.createElement('div');
            limit.hidden = values[modeKey] !== 'full';
            appendField(fields, modeKey, mode => { limit.hidden = mode !== 'full'; });
            appendField(fields, 'worlds.qqbot.vision.animationFramesPerSheet');
            appendField(limit, 'worlds.qqbot.vision.animationMaxFrames');
            fields.appendChild(limit);
            row.append(inlineCheck(animation, !!values[animation.key], on => { fields.hidden = !on; }), fields);
            row.appendChild(animationDiagnostics(ctx, () => gen === generation && openKey === 'vision'));
            body.appendChild(row);
          }
        }
        if (guideEl) body.appendChild(guideEl);
        body.append(item.key === 'sticker' ? more : settings, status);
        if (asrBoxSlot) body.insertBefore(asrBoxSlot, status);
        stage.replaceChildren(body);
      } catch (e) {
        if (gen !== generation) return;
        stage.replaceChildren(ui.placeholder(`读取${item.name}设置失败：` + (e instanceof Error ? e.message : String(e))));
      }
    };

    const select = (item: (typeof SENSE_PAGES)[number]) => {
      if (openKey === item.key) return;
      openKey = item.key;
      setActive();
      generation++;
      void loadPage(item, generation);
    };

    for (const item of SENSE_PAGES) {
      const tab = document.createElement('button');
      tab.type = 'button';
      tab.className = 'sense-tab';
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-selected', 'false');
      tab.tabIndex = -1;
      tab.addEventListener('click', () => select(item));
      const name = document.createElement('div');
      name.className = 'sense-tab-name';
      name.textContent = item.name;
      const dot = document.createElement('span');
      dot.className = 'sense-tab-state';
      dot.title = '未启用';
      dot.setAttribute('aria-label', '未启用');
      tab.append(name, dot);
      nav.appendChild(tab);
      tabs.set(item.key, tab);
      statusDots.set(item.key, dot);
    }
    const initial = SENSE_PAGES[0];
    page.append(nav, stage);
    ctx.root.appendChild(page);
    select(initial);
    for (const item of SENSE_PAGES) void loadStatus(item);
  },
};

// 事件与记录：给人类看的精简文本，去掉群号/批量头/消息 ID/时区，保留发送时间、
// 说话人（含 QQ 号）和正文；群名/私聊对象放进「类型」列，避免每行重复。
function senderKeyConversation(key?: string): string {
  const m = (key || '').match(/^(group|private):(.+)$/);
  if (!m) return '';
  return m[1] === 'group' ? `群 ${m[2]}` : `QQ ${m[2]}`;
}

function looseGroupName(raw: string, senderKey?: string): string {
  const gid = (senderKey || '').match(/^group:(\d+)$/)?.[1];
  for (const original of raw.replace(/\r\n/g, '\n').split('\n')) {
    const line = original.trim();
    if (!line || line.startsWith('【') || line.startsWith('[')) continue;
    const m = line.match(/^(.+?)(?:：|\s+中\s+)/);
    if (m && m[1].length <= 80) return `群 · ${m[1].trim()}${gid ? `（${gid}）` : ''}`;
  }
  return '';
}

function compactEventText(raw: string, senderKey?: string): { text: string; conversation: string } {
  const out: string[] = [];
  let conversation = '';
  for (const original of raw.replace(/\r\n/g, '\n').split('\n')) {
    const line = original.trim();
    if (!line) {
      if (out.length && out[out.length - 1] !== '') out.push('');
      continue;
    }
    if (/^【(?:此前群聊片段，仅供参考|上次投递以来的群聊片段.*|本次触发消息)】$/.test(line)) continue;
    const groupHeader = line.match(/^【QQ群\s+(.*?)（群号\s*(\d+)）(?:批量消息|唤醒\/对话消息)/);
    if (groupHeader && !/】\s*\d{4}-\d{2}-\d{2}T/.test(line)) {
      if (!conversation) conversation = `群 · ${groupHeader[1].trim()}（${groupHeader[2]}）`;
      continue;
    }
    const group = line.match(
      /^【QQ群\s+(.*?)（群号\s*(\d+)）\s*(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2}:\d{2})(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})?】\s*(.+?)：\s*(?:#-?\d+\s*)?(.*)$/u,
    );
    const priv = line.match(
      /^【QQ私聊\s*(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2}:\d{2})(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})?】\s*(.+?)：\s*(?:#-?\d+\s*)?(.*)$/u,
    );
    if (group) {
      if (!conversation) conversation = `群 · ${group[1].trim()}（${group[2]}）`;
      const content = (group[6] ?? '').trim();
      if (content) out.push(`${group[3]} ${group[4]} ${group[5]}：${content}`);
      continue;
    }
    if (priv) {
      if (!conversation) conversation = `私聊 · ${priv[3].trim()}`;
      const content = (priv[4] ?? '').trim();
      if (content) out.push(`${priv[1]} ${priv[2]} ${priv[3]}：${content}`);
      continue;
    }
    out.push(line.replace(/^#-?\d+\s*/, ''));
  }
  while (out.length && out[out.length - 1] === '') out.pop();
  while (out[0] === '') out.shift();
  if (!conversation && (senderKey || '').startsWith('group:')) conversation = looseGroupName(raw, senderKey);
  return { text: out.join('\n'), conversation: conversation || senderKeyConversation(senderKey) };
}

type WakeLogInfo = { configured: string; path: string; exists: boolean; size: number };

// 事件与记录：实时事件用表格展示，唤醒记录文件放在表格下方。
const recordsPanel: WebUiPanel = {
  mount(ctx: WebUiPanelContext) {
    const ui = ctx.ui;
    const sheet = ui.sheet({ title: '实时事件', desc: 'QQ 消息与通知的实时流（离线也能看已存储的）。' });
    const status = document.createElement('div');
    status.style.fontSize = '11px';
    status.style.opacity = '0.6';
    status.style.marginBottom = '6px';
    status.textContent = '连接中…';
    const tableWrap = document.createElement('div');
    tableWrap.className = 'sense-events-table-wrap';
    const table = document.createElement('table');
    table.className = 'sense-events-table';
    const thead = document.createElement('thead');
    const headRow = document.createElement('tr');
    for (const [label, cls] of [
      ['时间', 'sense-events-time'],
      ['类型', 'sense-events-type'],
      ['文本', 'sense-events-text'],
    ]) {
      const th = document.createElement('th');
      th.className = cls;
      th.textContent = label;
      headRow.appendChild(th);
    }
    thead.appendChild(headRow);
    const tbody = document.createElement('tbody');
    let emptyRow: HTMLTableRowElement | null = document.createElement('tr');
    emptyRow.className = 'sense-events-empty';
    const emptyCell = document.createElement('td');
    emptyCell.colSpan = 3;
    emptyCell.textContent = '暂无事件';
    emptyRow.appendChild(emptyCell);
    tbody.appendChild(emptyRow);
    table.append(thead, tbody);
    tableWrap.appendChild(table);
    let rawText = false;
    const showRaw = ui.checkbox('显示事件原文', { checked: false, onChange: value => {
      rawText = value;
      for (const cell of tbody.querySelectorAll<HTMLElement>('.sense-events-text')) {
        cell.textContent = (value ? cell.dataset.raw : cell.dataset.compact) ?? '';
      }
    }});
    sheet.body.append(status, showRaw.el, tableWrap);
    ctx.root.appendChild(sheet.el);
    const wakeSheet = ui.sheet({
      title: '唤醒记录文件',
      desc: '唤醒与接管记录（JSONL，一行一条）。点击完整路径即可复制。',
    });
    wakeSheet.el.classList.add('wake-log-sheet');
    const wakeRow = document.createElement('div');
    wakeRow.className = 'wake-log-row';
    const wakePath = document.createElement('button');
    wakePath.type = 'button';
    wakePath.className = 'wake-log-path';
    wakePath.textContent = '读取中…';
    wakePath.disabled = true;
    const wakeEdit = document.createElement('button');
    wakeEdit.type = 'button';
    wakeEdit.className = 'wake-log-action';
    wakeEdit.textContent = '修改';
    const wakeMeta = document.createElement('div');
    wakeMeta.className = 'wake-log-meta';
    wakeRow.append(wakePath, wakeEdit);
    wakeSheet.body.append(wakeRow, wakeMeta);
    ctx.root.appendChild(wakeSheet.el);
    let wakeInfo: WakeLogInfo | null = null;
    const errText = (e: unknown): string => (e instanceof Error ? e.message : String(e));
    const copyText = async (text: string): Promise<boolean> => {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch {
        // 非安全上下文或权限被拒时退回 execCommand。
      }
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch { ok = false; }
      ta.remove();
      return ok;
    };
    const paintWake = (info: WakeLogInfo) => {
      wakeInfo = info;
      wakeEdit.hidden = false;
      wakePath.textContent = info.path || '未设置（留空=不记录）';
      wakePath.disabled = !info.path;
      wakePath.title = info.path ? `点击复制完整路径\n${info.path}` : '还没有填写唤醒记录文件';
      wakeEdit.textContent = info.configured ? '修改' : '设置';
      if (info.path) {
        const size = info.exists ? `${(info.size / 1024).toFixed(1)} KB` : '文件尚未生成';
        wakeMeta.textContent = `点击地址复制完整路径 · ${size}`;
      } else {
        wakeMeta.textContent = '点击「设置」填写文件名或绝对路径；留空=不记录。';
      }
      wakeMeta.classList.remove('bad');
    };
    const loadWake = async () => {
      try {
        paintWake(await ctx.invoke<WakeLogInfo>('getWakeLogPath', []));
      } catch (e) {
        wakeInfo = null;
        wakePath.textContent = '读取失败';
        wakePath.disabled = true;
        wakeEdit.hidden = true;
        wakeMeta.textContent = `唤醒记录文件读取失败：${errText(e)}`;
        wakeMeta.classList.add('bad');
      }
    };
    const beginWakeEdit = () => {
      const input = document.createElement('input');
      input.type = 'text';
      input.className = 'wake-log-input';
      input.value = wakeInfo?.configured ?? '';
      input.placeholder = '例如 wake-log.jsonl，或 D:\\logs\\qq-wake.jsonl';
      input.spellcheck = false;
      const save = document.createElement('button');
      save.type = 'button';
      save.className = 'wake-log-action';
      save.textContent = '保存';
      const cancel = document.createElement('button');
      cancel.type = 'button';
      cancel.className = 'wake-log-action';
      cancel.textContent = '取消';
      const restore = () => {
        wakeRow.replaceChildren(wakePath, wakeEdit);
        if (wakeInfo) paintWake(wakeInfo);
        else void loadWake();
      };
      const commit = () => {
        const next = input.value.trim();
        input.disabled = true;
        save.disabled = true;
        cancel.disabled = true;
        wakeMeta.textContent = '正在保存…';
        wakeMeta.classList.remove('bad');
        void ctx.setConfig('world:qqbot', { 'worlds.qqbot.wakeLogFile': next }).then(
          async () => {
            await loadWake();
            wakeRow.replaceChildren(wakePath, wakeEdit);
            ui.toast('唤醒记录文件已保存');
          },
          (e: unknown) => {
            input.disabled = false;
            save.disabled = false;
            cancel.disabled = false;
            wakeMeta.textContent = `保存失败：${errText(e)}`;
            wakeMeta.classList.add('bad');
          },
        );
      };
      save.addEventListener('click', commit);
      cancel.addEventListener('click', restore);
      input.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') {
          event.preventDefault();
          commit();
        } else if (event.key === 'Escape') {
          event.preventDefault();
          restore();
        }
      });
      wakeRow.replaceChildren(input, save, cancel);
      input.focus();
      input.select();
    };
    wakePath.addEventListener('click', () => {
      const path = wakeInfo?.path;
      if (!path) return;
      wakePath.focus();
      void copyText(path).then((ok) => {
        ui.toast(ok ? '已复制完整路径' : '复制失败，请手动选择路径');
      });
    });
    wakeEdit.addEventListener('click', beginWakeEdit);
    void loadWake();
    const handle = ctx.stream({
      open: () => { status.textContent = '● 已连接'; },
      close: (willRetry: boolean) => { status.textContent = willRetry ? '○ 已断开，重连中…' : '○ 已断开'; },
      message: (text: string) => {
        let e: { ts?: string; type?: string; text?: string; senderKey?: string } = {};
        try { e = JSON.parse(text); } catch { e = { text }; }
        if (emptyRow) {
          emptyRow.remove();
          emptyRow = null;
        }
        const row = document.createElement('tr');
        const timeCell = document.createElement('td');
        timeCell.className = 'sense-events-time';
        timeCell.textContent = (e.ts || '').slice(11, 19);
        const typeCell = document.createElement('td');
        typeCell.className = 'sense-events-type';
        typeCell.textContent = e.type || '';
        const compact = compactEventText(e.text || '', e.senderKey);
        if (compact.conversation) {
          const conv = document.createElement('span');
          conv.className = 'sense-events-conv';
          conv.textContent = compact.conversation;
          conv.title = compact.conversation;
          typeCell.appendChild(conv);
        }
        const textCell = document.createElement('td');
        textCell.className = 'sense-events-text';
        textCell.dataset.raw = e.text || '';
        textCell.dataset.compact = compact.text || e.text || '';
        textCell.textContent = rawText ? textCell.dataset.raw : textCell.dataset.compact;
        row.append(timeCell, typeCell, textCell);
        tbody.appendChild(row);
        while (tbody.childElementCount > 300) tbody.removeChild(tbody.firstElementChild as Node);
        tableWrap.scrollTop = tableWrap.scrollHeight;
      },
    });
    return handle;
  },
};

const bundle: WebUiClientBundle = {
  panels: { listen: listenPanel, delivery: deliveryPanel, sense: sensePanel, records: recordsPanel },
};
export default bundle;
