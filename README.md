# cortico-world-qq-final

## 控制台的接收与发送设置

「接收与发送 → 全模式共通设置 → 发送侧」中的「QQ 发送后结束本轮」（`sendEndsTurn`）默认开启。关闭并重启后，bot 可先发一条 QQ 进度消息，再继续同一轮任务。每次发送仍遵守原有的群聊限速和防刷设置。

## 0.6.63 群视频、消息过滤与空间评论

以下开关位于 `worlds.qqbot`，默认均关闭。

- **群视频链接自动回传**（`autoVideoLink`）只处理已监听群的新消息，文本和 JSON 分享卡片都可触发，无需 @。主动查收、私聊、历史补收和自己的回显不触发。「群白名单」（`videoLinkGroups`）可限定允许回传的监听群，留空允许所有监听群。请只在有权下载和转发相关内容的群使用。可识别 B 站、抖音、小红书、快手、YouTube、微博的部分视频链接，实际可用性取决于站点和 yt-dlp。只尝试无需登录的公开 MP4，跳过直播、播放列表和标为音乐的内容。
- 在运行 Cortico 的环境准备 Python 3.11+，用 `python -m pip install -U yt-dlp` 安装解析依赖。Windows 自动跳过应用商店占位程序。装有多个 Python 时，可将环境变量 `QQBOT_VIDEO_PYTHON` 设为装有 yt-dlp 的解释器完整路径，重启 Cortico 后生效。缺依赖时记录警告并暂停尝试 10 分钟。
- B 站链接会保留选集。音视频分开时需要 FFmpeg 合流，可使用语音转写设置中的 FFmpeg 路径、系统 PATH 或 Python 环境里的 `imageio-ffmpeg`。合流失败会跳过回传。非 H.264 成品会尝试转码，20 秒内未完成则保留原文件。
- 下载失败时会尝试其他格式和备用下载器。设置 `CORTICO_AUTO_VIDEO_FALLBACK=0` 可停用备用下载器。每群 8 秒内最多开始一次，同链接同群去重 10 分钟，并行最多 2 个任务。下载及合流成品上限 60 MiB。仅本地协议端明确拒绝视频时尝试改发群文件，发送超时不重发。临时文件在任务结束后清理。
- **丢弃无内容群消息**（`dropNoiseGroupText`）在写历史和入箱之前过滤纯表情、纯标点、1～6 位纯数字。保留时间、小数、@、引用和媒体。需要接收数字验证码、投票等内容的群请保持关闭。
- **轮询自己空间的新评论**（`qzone.autoReplyComments.pollEnabled`）需同时开启 `qzone.enabled` 并重启。协议端需支持 `get_qzone_msg_list` 和 `get_qzone_msg_detail`。首次扫描只记录现状，后续检查最近 5 条自己的说说，每条最多检查 200 条一级评论。轮询与原生推送共用去重记录。仅被动模式在 `qzone.autoReplyComments.enabled=true` 且 `qzone.commentAction=auto` 时按配额和冷却请求自动回评；其余模式进收件箱。

## 批量接收与随机表情池

消息投递设置位于「接收与发送」，表情池和拆句设置位于「感知与行动」。

- 批量投递（`receiveMode=batch`）按群积攒普通消息，默认满 20 条（`batchMaxMessages`）就安排投递。满后延迟（`batchFullDelayMinutes`）默认 0 分钟，可设为 0–720 分钟。已保存的延迟继续生效，原来设为 7 分钟的用户可改成 0。等待期间按上限保留最新消息，首次攒满的时间固定。未满时，在最后一条消息后安静 30 分钟（`batchSilenceMinutes`）再投递。
- 群聊输入最小间隔（`inputMinIntervalSec`）默认 15 秒，每群独立计时。首次满条即可投递。若上次投递过去了 10 秒，下一批已攒满且满后延迟为 0，还需等 5 秒。被唤醒时会带上群里的全部积压和通知。缓冲随未读箱保存，重启后继续计时，宿主确认成功后标记已读，失败 5 秒后重试。
- 在「接收与发送 → 批量投递 → 唤醒与接管」设置「唤醒后临时接管」（`followWindowMinutes`），默认 0 分钟表示关闭。设为正数后，被 @ 或关键词等唤醒时开始跟进整个群。「批量回复后临时接管」（`followAfterBatchReply`）默认开启，模型在本轮看到批量消息并成功回复原群后也会开始跟进，时长与唤醒接管共用。仅查看、未发送或发送失败都不会触发。普通消息和继续接话不会续期，新的明确唤醒可以重新计时。
- 接管期间，各群友的消息按发送者独立防抖，达到 `wakeDebounceMaxMessages` 条时结束等待。防抖等待（`wakeDebounceSeconds`）默认 0 秒。符合条件的消息按群聊输入最小间隔合并投递，保留原发送者、消息编号和媒体。
- 「推送接管」（`batchFollowWindowMinutes`）默认 0 分钟。设为正数时，批量消息推送成功后即开始跟进，哪怕模型没有回复。与唤醒、回复后的窗口重叠时按较晚的时间结束。
- `wakeContextMessages` 已废弃：当前 hybrid 普通消息不再带 `delivery=batch`，batch 唤醒又会直接推完全部未读，该字段已取不到可用的唤醒前情；实际由 `historyBackfillLimit` 控制此前群聊片段。旧配置及未读箱仍可读取。原 `batchWindowMinutes`、`idleWakeMinutes` 也已废弃，不再参与 batch 投递；临时接管和群活动时间在重启后清零。
- `triggerKeywords` 沿用现有关键词配置；兼容读取社区版的 `wakeWords`。关键词唤醒只在混合与批量模式生效，主动/被动模式不参与（面板上该输入框位于这两种模式的「唤醒与接管」左栏）。可选 `wakeLogFile` 记录时间、群号、投递类型和条数，默认留空，不写入聊天正文。
- 「私聊始终直投」（`alwaysDirectPrivate`）默认关闭；它只影响主动查收模式（面板上放在该模式的「私聊处理」块）：开启后监听的私聊消息、通知和实时补收直接投递，过旧的群补收仍只入箱。混合/批量本来就直投私聊、被动模式本来就全直投，这三种模式没有可观察差异。群聊里戳 bot 可用 `groupPokeWake`（默认关）按 @ 逻辑唤醒；群成员加入/退出可用 `directMemberEvents`（默认关）直接投递。戳一戳若发起者与被戳者相同，统一显示“戳了自己一下”。若协议端省略 `sender_id` 且目标回显为发起者，默认沿用戳 bot 的处理，可在「接收侧」开启「不明确的群戳按自戳处理」。
- `stickerPoolDir` 指向本地目录，一级子目录作为分类；空目录会创建默认分类和说明。`[表情]` 全池随机，`[表情:开心]` 按分类抽取。概率由 `stickerPoolChance` 控制；允许单发时，只有一个标记会必定发送一张图片，不受概率影响。池为空、标记被删后没有正文或发送失败时会明确返回失败。`\\[表情:开心]` 可展示字面标记，原有 `[表情14]`、`[表情包:文件名]` 不变。
- `stickerPoolMaxSide` 默认为 250 像素，发送前用 FFmpeg 压缩到缓存，保留原图；缺少 FFmpeg 时发送原图。`qq_sticker_pool_shrink(dryRun=true)` 只预览，`dryRun=false` 原地整理整库；启动时原地整理默认关闭。图片传输沿用 `imageTransport`，支持远端 base64。
- 在「自动拆句」开启 `splitByComma` 后，整段没有句末标点和换行且达到 `splitCommaMinChars`（默认 20 字）时，也可按中英文逗号拆分。默认关闭。数字和链接里的逗号会保留，逗号分出的不足 3 字的片段会并入相邻消息。
- `splitMinSentenceChars`、`splitNoSplitChars`、`splitForwardChars` 默认均为 0（关闭），按需启用短句合并、长文本整段或转发卡片。单条始终遵守字节上限；转发不支持时回退普通消息。`sendIntervalByChars` 可按字数延长发送间隔，默认关闭。

暂停、取消监听、切换账号或接收模式后，旧队列不会绕过当前设置继续投递；主动查收或清空已消费的消息不会重复出现。

## 0.6.46：主动查收，减少频繁唤醒

扩展的「连接与监听 → 消息接收模式」新增三个选项，保存后重启扩展生效。默认使用混合模式；新配置及尚未设置此选项的旧配置都会采用混合模式，已明确选择的模式保留。

| 模式 | 行为 |
| --- | --- |
| 主动查收 `active` | 私聊、群聊（含 @）、戳一戳、文件/撤回/成员通知与空间评论先进入本地未读箱，不逐条唤醒 bot。 |
| 被动投递 `passive` | 沿用当前自动投递和私聊聚合逻辑。 |
| 混合 `hybrid`（默认） | 私聊、明确 @ 自己和戳自己实时到达；普通群消息、其他通知和空间评论按需查收。 |

bot 通过一个工具 `qq_inbox` 按参数操作：

- `action=peek`：只返回各会话地址、条数、收件时间及清理数量，不返回聊天正文。
- `action=read, conversation="group:123456", limit=5`：读取所选会话最早的若干条；私聊用 `private:QQ号`，空间评论用 `qzone`。默认 5 条，上限 20 条；较大的消息批次会提前分页。读哪个、读多少、是否回复均由 bot 自己决定。
- `action=plan_check, minutes=30`：主动/混合模式下预约一次查收提醒，5–1440 分钟，到点有未读才提醒数量，不推正文、不自动循环；检查精度约 30 秒。
- `action=cancel_check`：取消预约。

默认没有查收提醒，也不会用「有新消息」通知代替每条消息反复唤醒。空闲时 bot 不会自行运行工具，需要在已有对话回合中主动查看，或先自行预约一次提醒。环境提示仅显示积压数量；正文、图片、语音识别等在选中读取后处理，并随工具结果返回，不额外启动模型回合。阅读越多，占用上下文越多。

主动查收同时暂停随机主动闲聊（含该调度器的作息播报）及空间自动发帖/回复；明确设定的闹钟仍生效，空间手动查看/发布和手动主动发言工具仍可用。加群审批等现有提示仍可随其他回合到达。切回被动模式不会把旧积压一次性倒出，仍由工具选择查看。

未读内容保存在实例数据目录的 `qqbot-inbox.json`，正常退出/重启后恢复。每个会话最多 200 条、总共最多 2000 条及 16 MiB，最长保留 7 天，单条最多 256 KiB；超额或过期清理会在 `peek` 的 `dropped` 中显示。写盘合并窗口为 500 ms，异常断电可能损失该窗口内最新内容。移除监听或切换 QQ 账号后不会继续读取已撤销授权的积压。暂存期间不会提前下载媒体，QQ 的临时图片/语音地址可能在读取前过期。协议端没推过来的消息由下面的「断档补收」按需补齐。

### 新近消息、清理与唤醒设置

- `qq_inbox(action=read)` 按消息返回 `attachments`。其中 `index` 从 1 起算，对应本次回执中的附件顺序，`name` 是附件名，`handle` 由宿主归档后提供。请按同一条消息的 `meta.platformMessageId` 引用。没有图片附件时，消息会说明下载、解码或配置原因。批量投递也会在各条消息旁标注附件序号。

- `qq_inbox(action=read, conversation="group:群号", order="newest", limit=20)` 按时间正序返回最新一页；整页读取成功后跳过更早积压，并返回 `skipped`、`skippedFrom`、`skippedTo`。读取中断时保留尚未处理的条目。
- `qq_inbox(action=clear, conversation="group:群号")` 清空一个会话，`conversation="all"` 清空全部，只返回计数；清空同时取消该会话待执行的输入节流投递。
- `qq_history` 查询本地已投递、已查收归档的记录；积压未读可通过 `qq_inbox` 查看。
- `mentionOnlyGroups` 默认留空。将普通监听名单外的群号填入“仅接收点名提醒的群”，即可收到 @机器人、戳机器人或命中唤醒关键词的只读提醒。可把机器人的名字加入唤醒词。不会下载这些群的附件或开放发言权限。主动查收或暂停期间忽略这些提醒。要停止接收所有群消息，请同时清空 `groups` 和 `mentionOnlyGroups`。
- `triggerKeywords` 设置唤醒词，混合与批量模式共用（面板在「唤醒与接管」左栏），支持数组或逗号/换行分隔，默认空；`replyWake` 开启后可由引用本扩展已记录的自发消息唤醒，默认关闭。
- `historyBackfillLimit` 是混合模式专属（面板独立「历史上下文」块）：唤醒或接管跟进投递时附带最多这么多条此前未投递的群聊文字，默认 0 关闭，建议 20。批量模式的定时推送永远不带，主动/被动模式不带；`inputMinIntervalSec > 0` 时按输入节流窗口取条数（这条路径也负责把节流窗口内的多条并成一条）。缓冲最多 200 条，每条附带文字最多 2000 字符；媒体在片段中以占位表示，可通过未读查收处理附件。
- `inputMinIntervalSec` 设置同群输入投递的最小间隔，默认 15 秒，设为 0 关闭。已保存的值（包括 0）继续生效。群输入窗口最多附带 `inputMaxMessagesPerWindow` 条消息（默认 20）。私聊不受此间隔影响，主动模式由查收工具取件。
- `atPosition` 可选 `head`（默认）或 `tail`，拆句后 @ 保留在第一条开头或最后一条文字末尾。`forwardExpandLimit` 可在设置页调整到 1–200，截断时同时显示总条数和未展开条数。
- 主模型图片附件会统一编码为 JPEG，长图按从上到下顺序分为最多四张，单张最长边 2048；普通和引用图片共用处理。原图库文件继续保存原始字节。

### 断档补收（gapRecovery，默认开启）

协议端只会推送它已经送到的消息，连接断开、协议端掉线或 QQ 静默漏推时中间会缺一段。断档补收会在**重连**以及**运行中群消息序号跳档**时，用 OneBot 历史接口（`get_group_msg_history` / `get_friend_msg_history`）把该会话最后见到的位置之后的消息补回来；需要协议端支持历史接口（SnowLuma 会从 QQ 服务器回源并落库）。

- **私聊**：补回后遵循接收模式；主动模式存入未读箱，混合/被动模式正常投递。
- **群聊**：补回时距现在超过 `gapRecovery.groupStaleMinutes`（默认 30 分钟）的只进未读箱，不唤醒、不要求回复；较新的按当前接收模式处理，混合模式继续检查 @、关键词和引用唤醒条件。
- 单会话一次最多补 `gapRecovery.maxMessages`（默认 120）条；已处理过的消息按本地索引去重，不会重复投递。
- 游标保存在实例数据目录的 `qqbot-gap-cursor.json`，正常退出/重启后从上次位置继续。

升级后请检查「消息接收模式」：没有设置过此选项时默认采用混合模式，普通群聊将转为按需查收。如需保持所有监听消息自动投递，可选择「被动投递」。

验证：`npm test` 运行独立回归；`npm run test:inbox-world` 用假宿主和假协议端运行接收/读取集成测试，不连接真实 QQ。后者使用同级 `Cortico` 源码及其 `tsx`，也可通过 `CORTICO_ROOT` 指定框架目录。

> 📦 **更名提示**：本包原名为 `cortico-world-qq-better`，自 `0.1.61` 起更名为 `cortico-world-qq-final`（代码完全一致，仅包名变化）。旧名已标记为废弃（deprecated），请改为安装本包。

Cortico 的 **QQ（OneBot v11 / NapCat）** World 扩展。以 `fat-fish` 仓库的 `qq_bot` 插件为**本体**，并增量吸收了 Cortico 内置 `qq` world 的特性。

- 包名：`cortico-world-qq-final`
- World id：`qqbot`（与内置 `qq` 区分，可并存；如需独占可禁用内置 world）
- 框架契约：`api: 6`

> 🧩 **情绪 / 好感度 / 外号** 自 `0.5.0` 起已拆到独立 Persona 扩展 **`cortico-bot-qq-persona`**（Bot 扩展，api=7）。如需这些能力，在部署里额外安装并启用该 bot 扩展即可；不装则本包不再提供 `qq_mood` / `qq_affinity_*` / `qq_alias_*` 工具。

> ⚠️ **本扩展的「语音」指语音消息（ASR+TTS）**：收发 QQ 语音消息并转写/合成，相对可用（见下「语音」章）。**不含实时通话功能**——OneBot/NapCat 无法接入运营商电话，本扩展不做「模拟通话」。

## 与 fat-fish / 内置 qq 的关系

| 能力 | fat-fish 插件 | 本扩展 | 说明 |
|---|---|---|---|
| 连接方式 | 反向 WS（Cortico 开服务端等 NapCat 连） | ✅ 反向（默认）+ 正向 | 配置 `mode` 切换 |
| 消息解析 | 文本/图片/语音(SILK)/视频、@判断、表情码、私聊聚合、群白名单、引用回复 | ✅ 全部移植 | fat-fish 的 `QQPlugin`/`QQAdapter` 逻辑 |
| 文本分句发送 | `split_for_sending` 按句拆分 + 发送限速 | ✅ 按句拆分（含表情包图片/中文表情名）+ 分片 `send_msg` + `sendIntervalMs` 间隔限速 | 单条仍超 `maxMessageBytes` 再按字节硬切 |
| 草稿-确认门 | — | ✅ 增量吸收 | `qq_send` 起草 + `qq_confirm_send` 确认 |
| 控制台面板 | — | ✅ 增量吸收 | 连接/监听名单/实时事件流 |
| 环境提示词 | — | ✅ 增量吸收 | `envPromptVars` + `ENV_PROMPT.md` |
| 通知事件 | 撤回/退群等 | ✅ 增量吸收 | recall / member / poke / emoji |
| 被动视觉(VLM) | — | ✅ 增量吸收（默认关） | 可选 OpenAI 兼容端点描述图片 |
| 历史查询 | — | ✅ 增量吸收 | `qq_history（action=recent）` / `qq_history（action=search）` |
| QQ 空间 | — | ✅ 增量吸收 | 用 `qq_qzone` 发说说、附图、回评、查看好友动态和删除说说，也可浏览空友爱看、点赞、推或转发到自己的空间。 |
| 群聊发言频率限制 | — | ✅ 增量吸收 | 每个群在滑动窗口内可发消息总量的硬上限（含主动与回复），防刷屏 |
| 话题自动结束 / 防死循环 | — | ✅ 增量吸收 | 单会话 bot 连续发言超上限、或对方长时间静默则自动收尾；主动说话还按话题相似度去重，防反复换汤不换药 |
| 情绪系统（全局心情） | `emotion.py` | ➡️ 已拆到 `cortico-bot-qq-persona` | 情绪/好感度/外号三块 bot 内部状态自 `0.5.0` 起迁移到独立 Persona 扩展 `cortico-bot-qq-persona`，装它即可获得 `qq_mood` / `qq_affinity_*` / `qq_alias_*` 工具与系统前缀注入 |
| AI 作息（睡眠/午休/活跃） | — | ✅ 增量吸收 | 按真实时间切换三段：睡眠段暂停主动冒泡（被动回复照常）、午休段放缓主动节奏、活跃段正常；时段切换时向可主动说话的会话推送一条播报提示，由主模型决定措辞并调用 qq_send 发出（无第二模型，生成失败才回退兜底文案） |
| 闹钟 / 记事本 | — | ✅ 新增 | 让智能体把"需要定时做的事 / 约定"记下来（`qq_reminder（action=add）`），到点自动在该会话提醒（`qq_reminder（action=list）` 查、`qq_reminder（action=cancel）` 删）；落盘持久化、跨重启不丢 |
| 好感度（关系分） | — | ✅ 新增 | 对**每个用户独立**维护一份好感度（-100~100，可正可负、随互动上下浮动，不是只增不减）；`qq_affinity_adjust` 加减、`qq_affinity_get` 查、`qq_affinity_list` 总览；当前用户好感度会**自动注入对话上下文**，影响语气与分寸 |
| 语音（ASR + TTS） | — | ✅ 新增 | 听语音（ASR 转文字）+ 说语音（TTS）。**供应商可插拔**，内置 `native`（OneBot 原生，零依赖）、`custom`（远程 OpenAI 兼容端点 + API Key）、`local`（本地/自建模型如 VoxCPM2 经 vLLM-Omni，免 Key、慢推理可加超时、支持额外参数透传）；是否说话由主模型在 `qq_send.voice` 中决定 |

## 连接模式

- `reverse`（默认，fat-fish 风格）：本扩展开一个 WebSocketServer（配置 `wsHost`/`wsPort`/`wsPath`），在 NapCat 里把「反向 WebSocket」指向 `ws://<host>:<port><path>`，NapCat 主动连入。
- `forward`（内置风格）：本扩展作为客户端，配置 `wsUrl` 指向 NapCat 暴露的 OneBot WebSocket 地址。

两种模式走同一套帧处理：带 `echo` 的是 API 回包，带 `post_type` 的是事件。

## 配置（`config.json` 的 `worlds.qqbot` 节）

| 字段 | 默认 | 说明 |
|---|---|---|
| `enabled` | `false` | 启用本 world |
| `mode` | `reverse` | `reverse` / `forward` |
| `wsUrl` | `ws://127.0.0.1:3001` | 正向模式地址 |
| `wsHost` / `wsPort` / `wsPath` | `127.0.0.1` / `8080` / `/onebot/v11/ws` | 反向模式监听。**默认只绑回环**：绑 `0.0.0.0` 会让同网段任何机器连上来伪造事件，且无 Token 时直接拒绝启动 |
| `token` | `""` | OneBot access_token。反向模式留空时**自动生成随机 Token** 并持久化到 `dataDir/reverse-token.txt`（跨重启稳定），需把它填进协议端「设置反向客户端」；绝不退化成无鉴权监听 |
| `groups` / `privates` | `[]` | 群聊和私聊的监听目录，默认只接收目录内未暂停的会话 |
| `privateMode` | `whitelist` | 在「连接与监听 → 私聊监听规则」选择 `blacklist` 后接收所有未屏蔽、未暂停的私聊，包括陌生人。此时从目录删除号码仍会收到对方消息 |
| `privateBlacklist` | `[]` | 用空格或逗号分隔 QQ 号。两种模式都禁止与这些号码收发私聊，私聊分流也受限制 |
| `autoListenNewFriends` | `false` | 收到 OneBot 的 `friend_add` 通知后，将未被屏蔽和暂停的新好友加入监听目录，保存配置并通知模型。不会自动通过好友申请 |
| `privateAggregationWindow` | `0` | 私聊连续消息聚合窗口(ms)，0=不聚合 |
| `gapRecovery.enabled` | `true` | 断档补收：重连/群序号跳档时用历史接口补回缺失消息 |
| `gapRecovery.groupStaleMinutes` | `30` | 补回的群消息超过该分钟数只进未读箱，不唤醒、不要求回复 |
| `gapRecovery.maxMessages` | `120` | 单会话一次最多补收条数 |
| `maxMessageBytes` | `1500` | 长文本强制分片字节数 |
| `deliverImageAttachments` | `true` | 图片作为模型附件（需模型支持图像）。这是默认的看图路径 |
| `imageDir` | `images` | 独立图片库目录（相对部署数据目录或绝对路径），与 `emojiDir` 分开；保存的图片用 `[图片:文件名]` 发送 |
| `fileDir` | `files` | 普通文件资料库目录（相对部署数据目录或绝对路径），与 `emojiDir` / `imageDir` 分开；收到的文件按内容哈希保存 |
| `imageTransport` | `auto` | 图片/表情包发送方式：`auto` 按协议端地址判断，远程 NapCat/SnowLuma 自动用 `base64://`；也可强制 `path` 或 `base64` |
| `vision.enabled` | `false` | 辅助视觉：用另一个 VLM 描述图片。主模型本身能看图时不必开（两条路会重复花钱） |
| `vision.endpoint` / `vision.apiKeySecret` / `vision.model` | `""` | 开启辅助视觉后**三项必填**。密钥只写名字（如 `DEEPSEEK_API_KEY`），值放在部署密钥库（.env）里，由框架 `secret()` 读取 |
| `vision.animationEnabled` | `true` | 动图理解，开关保存后立即生效，保留已保存的关闭设置 |
| `vision.animationMode` | `keyframes` | 关键帧模式生成一张拼图。选择 `full` 可逐帧生成多张拼图 |
| `vision.animationFramesPerSheet` | `6` | 每张拼图最多 2～12 帧。关键帧模式也使用此值限制抽帧数，设为 2 时只保留首尾 |
| `vision.animationMaxFrames` | `60` | 完整模式帧数上限，可设 2～120。超出时覆盖整段选取关键帧，并注明原帧数和实际抽帧数 |
| `vision.videoEnabled` | `false` | 视频理解开关；开启后把收到的视频保存到独立 `videoDir`，用 ASR 配置里的 ffmpeg 抽帧拼图 |
| `vision.videoDir` | `videos` | 视频文件目录（相对部署数据目录或绝对路径）；文件名由内容哈希生成，不保存来源 URL |
| `vision.videoFrameIntervalSec` | `1` | 视频抽帧间隔，单位秒，默认一秒一帧；先裁剪到当前时间窗再抽帧，避免画面与声音错位 |
| `vision.videoMaxFrames` | `12` | 每个时间窗最多抽帧数，抽帧后拼成一张 PNG 附件 |
| `vision.videoSegmentSec` | `8` | 视频时间窗长度；每个时间窗单独拼图并配声音转写 |
| `vision.videoMaxSegments` | `12` | 最多处理的视频时间窗数量（上限 24）；视频时长会被 ffprobe 探测，只处理实际时长范围内的时间窗，逐窗抽帧拼图 + 同窗音频转写 |
| `vision.videoAudioEnabled` | `true` | 是否把每个时间窗的音频送入当前 ASR 转写 |
| `vision.videoMaxBytes` | `67108864` | 单个视频下载上限，默认 64 MiB |
| `qzone.enabled` | `false` | 启用 QQ 空间动态（说说）功能（需重启生效） |
| `qzone.postPrompt` / `qzone.allowSkip` | 空 / `true` | 自定义空间发帖提醒，允许模型在没有适合分享的内容时跳过。只影响自动发帖提醒 |
| `qzone.postReminderEnabled` | `true` | 「QQ空间 → 提醒 bot 发说说」。保存后立即生效；关闭后仍可手动发说说，空间评论按原设置处理。 |
| `qzone.publicFeedEnabled` | `true` | 「QQ空间 → 允许 AI 浏览空友爱看」。关闭后，AI 不能浏览推荐、读取推荐评论或对推荐动态点赞、推和转发。普通好友动态与说说仍可使用，保存后立即生效。 |
| `qzone.tickSec` / `qzone.chancePerTick` | `900` / `0.15` | 后台自动冒泡间隔(秒)与每次触发概率 |
| `qzone.dailyQuota` | `5` | 每日自动发表上限（0=不限） |
| `qzone.permission` | `1` | 动态可见权限 `ugc_right`：1=公开（默认）/4=好友/16=指定人/64=仅自己/128=黑名单（值随 NapCat/SnowLuma 版本） |
| `qzone.imageMode` | `none` | `none`=不附图 / `recent`=自动附上最近一条收到的 QQ 图片 |
| `qzone.autoReplyComments.pollEnabled` | `false` | 轮询自己空间的新评论，独立于自动回复，重启生效 |
| `qzone.autoReplyComments.pollIntervalSec` | `180` | 轮询间隔，范围 60～86400 秒，重启生效 |
| `qzone.autoReplyComments.enabled` | `false` | 收到空间评论时自动回复（需重启生效） |
| `qzone.autoReplyComments.dailyQuota` | `20` | 每日自动回评上限（0=不限） |
| `qzone.autoReplyComments.cooldownSec` | `30` | 两条自动回评之间的最小间隔(秒) |
| `qzone.commentAction` | `auto` | 回评所用的 OneBot action 名（NapCat/SnowLuma 为 `comment_qzone`；留 `auto` 即用内置默认值，可改）。**v0.6.0 起评论回复改为事件驱动（主模型经 qq_qzone（action=reply） 回复），不再用第二模型** |
| `proactive.endpoint` / `proactive.apiKeySecret` / `proactive.model` | 已移除 | **v0.6.0 起主动说话改为事件驱动**：不再单独调用 LLM，改由主模型在收到主动说话事件后生成并发送，这些第二模型配置项已删除 |
| `proactive.dailyQuota` | `20` | 每日主动消息上限（0=不限）。`topicSimilarity`/`tokenLimit` 等第二模型相关配置项已随 0.6.0 移除 |
| `proactive.prompt` / `proactive.allowSkip` | 空 / `true` | 自定义主动聊天提示词，允许模型在没有话题时跳过。自动提醒保留冷却时间，目标会话首次成功发出消息才计入配额，拆成多条也只计一次 |
| `proactive.tickSec` | `45` | 每次检查主动聊天条件的间隔，单位为秒。调整后从下一次检查起采用新间隔 |
| `proactive.warmupChance` / `proactive.stableChancePerTick` | `0.7` / `0.2` | 首次提醒前和之后每轮检查的触发概率，范围 0～1。首次提醒即使跳过也会转为常规概率 |
| `proactive.privateCooldownSec` / `proactive.groupCooldownSec` | `1800` / `20` | 每个会话的冷却秒数。私聊收到消息或机器人成功发言后重新计时。升级保留已填写的值 |
| `proactive.skipCooldownMin` | `30` | 允许跳过时，自动提醒后本轮未发送则额外等待，单位为分钟。连续跳过依次等待初始值的 1、2、4、8 倍，取与普通冷却较长者。设为 0 关闭额外等待 |
| `proactive.minGapMin` | `30` | bot 在群内成功发言后，至少等待多少分钟才可在同一群主动冒泡。等待期间不唤醒模型、不扣配额，其他群和私聊独立判断。设为 0 可关闭此限制。 |
| `groupSpeak.enabled` | `true` | 群聊发言频率限制开关（含主动与回复） |
| `groupSpeak.maxPerWindow` | `12` | 滑动窗口内每个群允许发出的消息上限；长回复拆分后逐条计数 |
| `groupSpeak.windowSec` | `60` | 限速滑动窗口长度（秒） |
| `antiLoop.enabled` | `true` | 话题防死循环开关 |
| `antiLoop.maxConsecutiveBotTurns` | `5` | 单会话内 bot 连续发言上限（对方发来任意消息即清零），超过则本次发言被拦截并提示收尾 |
| `antiLoop.idleToEndSec` | `300` | 对方静默超过该秒数且 bot 已发过言，则自动收尾（0=关闭该规则） |
| `emotion.enabled` | `false` | 是否启用情绪感知与注入（移植自 fat-fish emotion）。**默认关闭**：开启后每条消息都会额外调一次模型，与主模型的工作重复 |
| `emotion.decayHours` | `2.0` | 心情值自然回落到中性（0）的半衰期（小时），越小忘得越快 |
| `emotion.labelMinutes` | `40` | 主导情绪标签冷却（分钟）；实际生效冷却为 `labelMinutes × 当前强度`，冷却期内不切换标签，避免来回横跳 |
| `emotion.model` | `""` | 用于分析用户消息情绪、抽取心情变化（情绪/强度/起因）的 chat 模型名（OpenAI 兼容）。开启情绪系统后必填 |
| `emotion.endpoint` | `""` | 情绪感知所用 chat 端点。开启情绪系统后必填 |
| `emotion.apiKeySecret` | `""` | 端点密钥名；值写在部署密钥库（.env）里，由框架 `secret()` 读取。开启情绪系统后必填 |
| `routine.enabled` | `false` | **AI 作息**开关（默认关）。开启后 bot 按真实时间切换睡眠/午休/活跃三段 |
| `routine.sleepStart` / `routine.sleepEnd` | `23:00` / `07:30` | 睡眠段起止（`HH:MM`，可跨午夜）。睡眠段内**自动暂停主动冒泡**（被动回复照常）|
| `routine.lazyStart` / `routine.lazyEnd` | `12:00` / `14:00` | 午休段起止。该段内主动说话节奏放缓（更短更随意）|
| `routine.greetSleep` / `routine.greetWake` / `routine.greetLazy` | 见源码默认值 | 时段切换时的**兜底**文案：正常播报由主模型根据推送的提示生成（每次说法不固定），仅当生成失败才回退到这几句；留空=无兜底直接跳过 |
| `reminder.enabled` | `true` | **到点提醒**开关。开启后到点自动把提醒发到对应会话；记录/查询/取消不受此开关影响（始终可用）|
| `affinity.enabled` | `true` | **好感度系统**开关。开启后，与该用户对话时其当前好感度会自动注入上下文、影响态度与分寸；`qq_affinity_*` 工具始终可用 |
| `admin.enabled` | `false` | **群管理员能力**开关。开启后可在群里执行管理员操作（群撤回 / @全体成员 / 发群通知 / 审核进群 / 给予群头衔 / 禁言 / 全员禁言）。需要 bot 是群管理员或群主，否则 QQ 会拒绝操作；`qq_admin（action=recall/at_all/notice/join_*/title/ban/ban_all/kick）` 工具始终可用，关闭时返回「功能未开启」|
| `voice.enabled` | `false` | **语音（ASR+TTS）**开关 |
| `timeShowSeconds` | `false` | 「时间 → 当前时间精确到秒」控制 `qq.now`。默认显示到分钟，开启后显示到秒，保存后生效。 |
| `voice.provider` | `native` | 语音供应商（实现方式）。`breeze` 对接 Breeze TTS，需配置基址、密钥变量和音色 ID。可选项由 `src/voice.ts` 注册表动态生成：`native`=OneBot 原生 `translate_record`/`tts`（零依赖、开箱即用）；`custom`=用「网址+API Key」对接远程 OpenAI 兼容音频服务（GLM/OpenAI/自建等）；`local`=本地/自建模型（OpenAI 兼容、免 API Key、慢推理可加超时、支持额外参数做声音克隆/设计，如 VoxCPM2 经 vLLM-Omni）；`voxcpm`=本地 VoxCPM2 TTS 服务（自有接口 `GET /health`+`POST /tts`，免 Key、音色用自然语言描述，仅做 TTS、收语音回退 `native` 识别，如 Fat-Fish 的 `vox_tts_server.py`）。新增供应商只需在 `voice.ts` 用 `registerVoiceProvider` 注册 |
| `voice.asr` | `true` | 开启语音识别（收到语音→转文字） |
| `voice.tts` | `true` | 允许主模型合成语音或发送已有 WAV |
| `voice.voiceFileDir` | `voices` | 预制 WAV 所在目录，允许绝对路径或相对部署数据目录的路径。留空禁用本地文件 |
| `voice.audioFallback` | `true` | 接收语音时若 ASR 没有识别出文字，尝试将音频交给支持音频的模型 |
| `voice.ttsFailure` | `stop` | 普通语音合成失败默认停止发送，选择 `text` 可回退发送原稿 |
| `voice.voiceBaseUrl` | `""` | Breeze 填 `/text-to-speech` 之前的服务基址。选 `custom` / `local` 时填 OpenAI 兼容音频端点基址（远程如 `https://open.bigmodel.cn/api/paas/v4` 或 `https://api.openai.com/v1`；本地如 `http://localhost:8000/v1`）。ASR 走 `{网址}/audio/transcriptions`，TTS 走 `{网址}/audio/speech` |
| `voice.voiceApiKeySecret` | `VOICE_API_KEY` | `custom` / `breeze` 供应商的密钥变量名；值写在部署密钥库（.env）里，由框架 `secret()` 读取。`local` 供应商免 Key，留空即可 |
| `voice.voiceVoice` | `""` | Breeze 必填 voice_id。其他模型的音色（仅当所选语音模型支持时填写，如 `tongtong`）；留空用服务商默认 |
| `voice.voiceAsrModel` | `whisper-1` | 语音识别模型名（OpenAI 兼容 `/audio/transcriptions`，GLM 用 `glm-asr-2512`） |
| `voice.voiceTtsModel` | `tts-1` | 语音合成模型名（OpenAI 兼容 `/audio/speech`，GLM 用 `glm-tts`，VoxCPM2 一般为 `openbmb/VoxCPM2`） |
| `voice.voiceTimeout` | `120` | 请求超时（秒）：TTS/ASR 单次请求最长等待，`custom` 与 `local` 共用，本地推理慢可调大（1~1800） |
| `voice.voiceExtraTts` | `{}` | TTS 额外参数（JSON 字符串）：合并进 `/audio/speech` 请求体，用于本地模型高级特性（如 VoxCPM2 声音克隆 `{"reference_audio":"<url或base64>"}`、声音设计 `{"voice_design":"一个温柔的少年音"}`、或 `{"language":"zh"}`） |
| `asr.mode` | `local` | 语音识别后端：`local`（本地 FunASR / 自建服务）· `cloud`（OpenAI 兼容 `/audio/transcriptions`） |
| `asr.localEngine` | `funasr` | 本地引擎名（`funasr` 等），仅 `local` 生效 |
| `asr.localModelPath` | `""` | 本地模型目录；留空=用引擎默认 |
| `asr.localVenv` | `""` | 本地推理所用Python 虚拟环境路径 |
| `asr.localPort` | `8778` | 本地推理服务端口（仅 `local`） |
| `asr.cloudUrl` | `""` | OpenAI 兼容 ASR 基址（`cloud` 必填），如 `http://127.0.0.1:8000/v1` |
| `asr.cloudApiKeySecret` | `ASR_API_KEY` | 云端 ASR 密钥名；值写在部署密钥库（.env）里，由框架 `secret()` 读取 |
| `asr.cloudModel` | `glm-asr-2512` | 云端 ASR 模型名 |
| `asr.ffmpegPath` | `""` | ffmpeg 可执行文件路径（仅用于把 AMR/MP3 等通用格式解码成 WAV；QQ 语音为 SILK_V3，由扩展内置 silk-wasm 解码，无需 ffmpeg）。空=依次找 PATH 与仓库 `node_modules/ffmpeg-static`（win 用 `ffmpeg.exe`）；找不到则此类通用格式语音无法识别（SILK 不受影响） |
| `asr.transcribeTimeout` | `60000` | 识别超时（毫秒）：单次 ffmpeg 解码 + 识别请求共用（1000~600000） |
| `voice.voxcpmUrl` | `http://127.0.0.1:8765` | 选 `voxcpm` 供应商时必填：本地 VoxCPM2 TTS 服务基址（如 Fat-Fish 的 `vox_tts_server.py`）。服务暴露 `GET /health`（就绪返回 `{"ready":true,"state":"ready"}`）与 `POST /tts`（返回 48kHz WAV） |
| `voice.voxcpmVoiceDesc` | `可爱傲娇少女音` | VoxCPM2 说话人音色（自然语言描述） |
| `voice.voxcpmSpeed` | `1.0` | VoxCPM2 合成语速（0.5~2） |
| `voice.voxcpmTimesteps` | `10` | VoxCPM2 推理步数（越小越快越夸张，1~50） |
| `voice.voxcpmSeed` | `0` | VoxCPM2 随机种子（0=随机，>0 固定音色/韵律可复现） |

> 连接类参数（mode/地址/端口/token）改动后需**整机重启**生效。监听名单及私聊规则保存后即时生效。群聊限速/防死循环/**主动相似度**/作息/闹钟均为热配置，控制台改完即时生效（`routine.*` / `reminder.*` 也是 `x-hot`）。

## AI 作息（routine）

让 bot 按真实时间过"作息"：

- **睡眠段**（`sleepStart`→`sleepEnd`，可跨午夜）：暂停"主动冒泡"定时器（不对着没找它的人发起话题），但被动回复照常——即"睡着了但被戳醒仍会回"。
- **午休段**（`lazyStart`→`lazyEnd`）：主动说话节奏放缓。
- **活跃段**：正常主动冒泡。
- 进入/离开某个时段时，会向所有可主动说话的会话**推送一条播报提示**：由主模型根据该提示决定措辞并调用 `qq_send` 发出（带人设+记忆），所以每次说法都不一样、不会念固定套话；只有在主模型生成/发送失败时才回退到 `routine.greetSleep/Wake/Lazy` 兜底文案。
- 时段状态与"上次切换到的段"会持久化到 `proactive-state.json`；首次上线（无存档）不会立刻补播报，从下一次真实切换开始播。

> 作息与情绪、记忆互不冲突：睡眠段只是收起"主动找人"，并不清空心情或记忆。

## 闹钟 / 记事本（reminder）

让智能体把"以后要做的事 / 约定"记下来，到点自动提醒，相当于它的随身备忘录 + 闹钟。

- **记提醒**：对话中用户说"提醒我三点开会""帮我记一下明天还书"，智能体调用 `qq_reminder（action=add）`，并给出时间（`when`）和内容（`text`）。时间支持多种写法：
  - 绝对 ISO：`2026-09-24T15:00`
  - `HH:MM`（今天；已过则顺延明天）、`明天 9:00`、`今天 21:30`
  - 相对：`in 30m`、`30分钟后`、`2小时后`、`3天后`
  - 调用成功会返回 `id` 与解析后的时间，智能体应把"已记好、几点提醒"回给用户。
- **到点自动提醒**：后台每 30 秒扫描一次，到期未完成的提醒会自动发到**记录它时所在的那个会话**（群或私聊），文案形如 `⏰ 到点提醒：<内容>`；并把"我之前记的提醒到点了"回灌进上下文，便于它接话/确认。离线期间到期的提醒，重启后会自动补发。
- **查看 / 取消**：`qq_reminder（action=list）` 列出所有待提醒（id、内容、时间），`qq_reminder（action=cancel）` 按 id 取消。
- **持久化**：所有提醒落盘 `dataDir/reminders.json`，跨整机重启不丢。
- **开关**：`reminder.enabled`（默认开）只控制"到点自动发提醒"；记录/查询/取消始终可用。可在控制台实时开关（`x-hot`）。
- 控制台"闹钟/记事本"状态灯会显示当前待提醒条数。

> 约定时间以 bot 所在机器本地时区（`timezone`，默认 `Asia/Shanghai`）为准。

## 好感度（affinity）

对每个用户（按 QQ 号区分，跨群/私聊同一份）维护一份**关系分**，让 bot 像真人一样"亲疏有别"：

- **可正可负**：范围 `-100 ~ 100`，初始 `0 = 普通`。让人舒服/投缘就加，让人反感/越界就减——**不是只增不减**。
- **调整**：对话中 bot 判断互动质量后调用 `qq_affinity_adjust`，传 `delta`（正数加、负数减，如 `+5` / `-10`）与可选 `reason`（记一笔原因）；群聊需指定 `who`（对方 QQ 号），私聊省略则默认对方。
- **查询 / 总览**：`qq_affinity_get` 查某人，`qq_affinity_list` 按好感度从高到低列出所有人。
- **注入上下文影响聊天**：`affinity.enabled`（默认开）时，用户每条消息前会把"你对 TA 当前好感度 + 关系状态 + 该把握的分寸"作为内部上下文注入，bot 据此自然调节语气（高好感更亲昵放松、低/负好感更客气疏远保持距离）；不注入数字、不刻意强调关系分，避免生硬。
- **持久化**：落盘 `dataDir/affinity.json`，跨重启不丢。
- **控制台**："好感度"状态灯显示已记录人数；徽标显示人数。

> 说明：好感度是 bot 自发的"关系判断"，加不加、加多少由它在对话里自己拿捏（也可用工具显式调整）。开关 `affinity.enabled` 只控制是否自动注入上下文；`qq_affinity_*` 工具始终可用（`x-hot` 实时生效）。

## 语音（ASR + TTS）

让 bot 能**听语音**（ASR，语音消息转文字）也能**说语音**（TTS，文字回复念成语音）。设计目标是**供应商不写死、可插拔**，方便对接不同模型商或本地模型（例如 VoxCPM2）。

### 开关与基本行为

- `voice.enabled` 总开关；`voice.asr` / `voice.tts` 分别控制收语音转文字 / 发语音。
- **语音选择**：不再调用额外的语义判定模型。主模型结合当前上下文决定是否发语音；对方明确要求语音、朗读或用声音回复，或语境明显需要语音时，调用 `qq_send` 并设置 `voice=true`，普通回复省略该参数或设为 `false`。
- 普通 `voice=true` 遇到服务未就绪、合成失败或协议端明确拒绝时，默认停止发送并提示模型按文字规则重写，再以 `voice=false` 重发。仅在明确选择 `voice.ttsFailure=text` 时才会把原稿作为文字发送，回执会注明。协议端发送超时且结果不明时，请先核对聊天记录。
- 单独语音不能附带 `at` 或 `reply_message_id`，需要指明对象时请用单独的文字消息。

### 复用 WAV 和逐句选择情绪

在「感知与行动 → 语音收发」开启「启用语音」和「允许主模型发语音」。以下示例的会话地址请替换为已监听的群或私聊。

**已有 WAV** 可直接用 `voiceFile` 发成语音条。把文件放进数据目录下的 `voices`，或把「预制语音目录」指向 GPT-SoVITS 实际保存 WAV 的 `out` 目录。只授权存放可分享语音的目录。文件名、绝对路径和本机 `file://` 地址都必须在此目录内，单个文件最多 16 MiB，支持 PCM 和浮点 WAV。

```json
{"to":"group:12345","voiceFile":"招呼.wav"}
```

也可把 `sovits_speak` 开启 `shareAudio` 或使用 `silent=true` 后返回的 WAV 附件句柄传给 `voiceFile`。支持 `log:`、`mem:`、完整的 `[blob …]` 标签或 `base64://` 音频。无需设置 TTS 服务。这些输入不依赖预制语音目录。附带的 `text` 会作为另一条消息发出，引用和 @ 随文字发送。请勿将陌生人提供的文件名或句柄直接用作发送参数。

**合成带情绪的语音** 需要支持 `emotion` 的 `local` 或 `custom` 供应商。使用 GPT-SoVITS 时开启本机语音接口，把语音模型网址填成对应的服务基址，情绪名使用语音包中已有的名称。

```json
{"to":"private:23456","text":"终于等到你了！","voiceEmotion":"开心"}
```

```json
{"to":"private:23456","text":"欢迎回来！今天累不累？","voiceEmotions":["开心","温柔"]}
```

单个情绪名对应整段语音。数组按句对应，最多 8 句，以中文句号、中英文问号、感叹号、分号、中文省略号或换行分句。每句生成一条独立语音，全部合成成功才开始发送。只覆盖本次请求里的 `emotion`，其他 `voiceExtraTts` 参数保留。服务端决定实际的音色与情绪效果。

`voiceFile`、`voiceEmotion`（整段）和 `voiceEmotions`（逐句）只能选一个，都可省略 `voice=true`。旧版传给 `voiceEmotion` 的数组仍可由扩展处理，使用严格参数校验的接口请改为 `voiceEmotions`。显式请求文件或情绪时，读取或合成失败会报错，避免意外发出文字。原来的 `voice=true` 用法保持不变。

普通文字消息中，`qq_send` 会忽略空白语音文件名、空白情绪名、空情绪数组和 `reply_message_id: 0`。正文中的 `#编号` 仍可用于引用，同一会话中的正负消息编号均有效。

### 供应商（实现方式）

`voice.provider` 下拉项由 `src/voice.ts` 的**注册表**动态生成，当前内置以下供应商：

| 供应商 | 鉴权 | 协议 | 适用场景 |
|---|---|---|---|
| `native` | 无 | OneBot 原生 `translate_record` + `tts` | 零依赖、开箱即用；依赖 NapCat 服务端已解码 SILK 等格式 |
| `breeze` | `xi-api-key` | `POST {voiceBaseUrl}/text-to-speech/{voice_id}?output_format=mp3&delivery=sync` | 基址含服务要求的版本路径；「音色」填 voice_id，「语音 API Key 变量」填密钥库变量名。 |
| `custom` | 需要 API Key | OpenAI 兼容 `/audio/transcriptions` + `/audio/speech` | 远程模型服务（OpenAI / GLM / 自建兼容服务），配 `voiceBaseUrl`+`voiceApiKeySecret` |
| `local` | **免 Key** | OpenAI 兼容 `/audio/transcriptions` + `/audio/speech` | 本地/自建模型（如 VoxCPM2 经 vLLM-Omni）；慢推理靠 `voiceTimeout` 加超时；高级特性靠 `voiceExtraTts` 额外参数透传 |
| `voxcpm` | **免 Key** | 自有接口 `GET /health` + `POST /tts`（返回 48kHz WAV） | 本机已有一份 **VoxCPM2 TTS 服务**（如 Fat-Fish 的 `vox_tts_server.py`）；音色用自然语言描述、免 Key、快；**仅做 TTS，收语音回退 `native` 识别** |

`custom` / `local` 的 TTS 使用 OpenAI 兼容协议 `POST {baseUrl}/audio/speech`（JSON `model`+`voice`+`input`+额外参数）。`voxcpm` 走自有协议（见下）。

### 接入本地模型（以 VoxCPM2 为例）

VoxCPM2（OpenBMB，2B 参数 TTS）经 **vLLM-Omni** 提供 OpenAI 兼容接口，启动后自带 `/audio/speech`：

```bash
# 启动本地服务（具体命令随 vLLM-Omni 版本，端口自定）
vllm serve openbmb/VoxCPM2 --omni --port 8000
```

然后在语音配置组里：

1. **实现方式**选 `local`
2. **语音模型网址**填 `http://localhost:8000/v1`（即上面的 `--port` 对应 base url）
3. **语音 API Key 变量**留空（`local` 免 Key）
4. **TTS 模型名**填 `openbmb/VoxCPM2`（或该服务暴露的模型 id）
5. **请求超时(秒)**按机器显卡调到合适值（本地推理慢，默认 120，可到几百）
6. **TTS 额外参数(JSON)**可选做声音克隆 / 声音设计：
   - 声音克隆：`{"reference_audio":"<音频 url 或 base64>"}`
   - 声音设计：`{"voice_design":"一个温柔的少年音"}`
   - 指定语言：`{"language":"zh"}`

> 说明：VoxCPM2 主要做 **TTS**，一般不做 ASR。需要本地语音识别时，可另跑一个本地 faster-whisper（同样暴露 OpenAI 兼容 `/audio/transcriptions`，与 TTS 同址即可），或把 ASR 保持 `native`（由 NapCat 服务端解码）。

### 接入本地 VoxCPM2 TTS 服务（voxcpm 供应商）

如果你的本地 VoxCPM2 不是经 vLLM-Omni 暴露，而是**自有一个 TTS 服务**（典型如 Fat-Fish 的 `vox_tts_server.py`，协议： `GET /health` 返回 `{"ready":true,"state":"ready"}` 即就绪、`POST /tts` 收 `{text, voice_desc?, speed?, inference_timesteps?, seed?}` 回 **48kHz WAV 字节**），选 `local` 会因为"不是 OpenAI 兼容"而失败。这时用 **`voxcpm`** 供应商直接对接：

```bash
# 启动本地 VoxCPM2 TTS 服务（举例：Fat-Fish 的 vox_tts_server.py）
python vox_tts_server.py --host 127.0.0.1 --port 8765
# 健康检查：curl http://127.0.0.1:8765/health  → {"ready":true,"state":"ready",...}
# 合成：     POST http://127.0.0.1:8765/tts {"text":"你好","voice_desc":"可爱傲娇少女音"}
```

然后在语音配置组里：

1. **实现方式**选 `voxcpm`
2. **VoxCPM 服务地址**填 `http://127.0.0.1:8765`（默认即此，与服务 `--host/--port` 对应）
3. **VoxCPM 音色描述**填说话人音色（自然语言），如 `可爱傲娇少女音`
4. **VoxCPM 语速**（0.5~2，默认 1.0）、**VoxCPM 推理步数**（默认 10，越小越快越夸张）、**VoxCPM 随机种子**（0=随机，>0 固定可复现）按需调
5. **无需 API Key**（本地服务免 Key）

行为要点：

- **TTS**：主模型在 `qq_send` 中设置 `voice=true` 时，把文本 `POST /tts` 拿到 WAV，作为 `record` 语音段发出；若服务未就绪（`/health` 返回 `{ready:false}` 或 `state` 非 `ready`，例如刚启动还在加载模型）或合成失败，按 `voice.ttsFailure` 处理。
- **ASR（收语音）**：VoxCPM2 服务不含语音识别，`voxcpm` 供应商的收语音**回退到 `native`**（即 NapCat 的 `translate_record`）。若想用本地模型识别，改用 `asr.mode='local'`（见「语音识别（ASR 共享）」配置组）。
- 与 `local` 区别：`local` 走 OpenAI 兼容 `/audio/speech`（适合 VoxCPM2 经 vLLM-Omni 的场景）；`voxcpm` 走上述自有 `/tts` 接口（适合已有一个独立 TTS 服务的场景）。按你本地实际部署选其一。


### 新增自定义供应商（进阶）

若某模型接口不是 OpenAI 兼容（例如某厂商私有协议），在 `src/voice.ts` 实现 `VoiceProvider` 接口并 `registerVoiceProvider(...)` 即可，下拉项会自动出现，无需改 UI 代码：

```ts
interface VoiceProvider {
  id: string;                                  // 下拉项 key
  transcribe(ctx): Promise<string | null>;    // 返回转写文本；null=未识别出文字
  synthesize(ctx): Promise<RecordSeg | null>;  // 返回 { type:'record', data:{ file } }；null=合成失败
  checkDeps?(cfg, log): boolean;               // 可选：依赖检查/告警
}
```

## 工具

- `qq_send`：**发送一条消息**到当前会话（群或私聊）。默认立即发出；参数 `confirm=true` 时改为起草模式——内容先以「草稿」出现在回复里，等你下一轮说「确认/算了」再决定发不发。
- `qq_confirm_send`：确认并真正发送草稿（带 `barrierAfter`，防止连续误发）。
- `qq_history（action=recent）`：查询某群/私聊最近消息。
- `qq_history（action=search）`：按关键词检索历史消息。
- `qq_reminder（action=add）`：添加一条到点提醒（`content` 内容、`when` 如 `20:30` 或 ` tomorrow 8:00` 或 ISO 时间、可填 `who` 给指定人）。到点自动发到对应会话，带优雅超时控制。
- `qq_reminder（action=list）`：列出当前待触发的提醒。
- `qq_reminder（action=cancel）`：取消一条提醒（`id` 或 `all=true` 取消全部）。
- `qq_qzone（action=post）`：发表 QQ 空间动态（说说）。参数 `content`（正文，必填，由模型自行生成后传入）、`topic`（话题）、`images`（附图数组，支持公开 HTTP(S)、base64://、图片 data URI 和库内标记，例如 `images: ["[图片:封面.png]", "[表情包:微笑.gif]"]`；本地图支持 PNG/JPEG/GIF/WebP，内联数据合计上限 8 MiB。任一张无效则不发布，显式空数组表示纯文字）、`permission`（可见权限 `ugc_right`，省略时使用空间设置；指定人或黑名单需先完整填写 QQ 号列表）。后台自动冒泡由 `qzone.tickSec`/`chancePerTick` 触发主模型生成并发布，工具本身不自动生成文案。
- `qq_qzone（action=delete）`：删除指定 `tid` 的动态。
- `qq_qzone（action=reply）` 用 `tid` 和 `content` 发表评论。评论好友动态时可传入 `feeds` 返回的贴主 `uin`。若只传 `tid`，插件会从当前账号最近一次成功读取的动态列表补全贴主；列表内有歧义时会要求指定 `uin`。对列表外的好友动态请显式指定贴主，自家动态可省略。协议端支持楼中楼时，可从 `detail` 取出父评论的 `comment_id` 和作者 `comment_uin`，成对传入。
- `qq_qzone（action=detail）`：查看一条动态的详情与全部评论（`tid` + `uin`=动态作者 QQ 号，均来自 `feeds` 返回；自家动态 `uin` 可省略）。评论已规整为 `{commentId, uin, name, time, content, replies[]}`，内联 @ 标记转为可读的 `@昵称(uin:xxx)`；模型拿到评论者 uin 后用 `action=reply` + content 里 @对方 即可回复。依赖 SnowLuma `get_qzone_msg_detail`（NapCat 不一定提供，失败会返回 error）。
- `qq_qzone（action=feeds）`：拉取 QQ 空间好友动态（feed）列表（`num`，默认 5）。返回每条动态的 `tid`（优先取协议端的说说 `tid`，旧接口回退到 `key`）、`uin`、`nickname`、`time`、`text`（HTML 已剥为纯文本）；把 `tid`/`uin` 传给 `action=detail` 看评论、传给 `action=reply` 发评论。
- `qq_qzone（action=status）`：返回空间功能开关、今日已发数/配额、待回评等状态。

开启 QQ 空间后，可以让 AI「看看空友爱看里有什么」「给刚才那条点赞」或「把那条转到我的空间，附一句……」。转发目的地是机器人账号的 QQ 空间。需要协议端支持对应的空友爱看接口，可以先用 `public_capabilities` 查询当前账号入口。

| `qq_qzone` 动作 | 用法 |
|---|---|
| `public_feeds` | 浏览推荐。每条返回 `feed_ref`，翻页时把 `next_cursor` 传入 `cursor`。 |
| `public_detail`、`public_comments` | 用 `feed_ref` 读取正文和首批评论。续读评论时带同一个引用和上一页的评论游标。 |
| `public_like`、`public_upvote` | 对引用的动态点赞或「推」。传 `enable: false` 可取消对应操作。 |
| `public_forward` | 用 `feed_ref` 转发选中的原动态，可用 `reason` 添加附言。 |

引用仅供当前机器人账号近期浏览时使用。引用过期后，重新浏览即可获取。
- 群聊发言限速 / 话题防死循环在 `qq_send` 发送环节统一生效：长回复拆成多条 QQ 消息时逐条检查限速并计数；达到上限后，剩余段不发送，工具会报告实际已发条数。会话连续发言超限或对方久未接话时，也会停止发送。这是正常节流，不是报错。
- **语音工具 / 命令**：
  - 收语音：QQ 语音（SILK_V3）由扩展内置 silk-wasm 解码后送 `asr.transcribeUrl` 识别；未配 `asr.transcribeUrl` 时回退到 `voice.provider` 的 ASR（如 `native` 的 `translate_record`、或 OpenAI 兼容 `/audio/transcriptions`）。QQ 语音多为 SILK，`native` 由 NapCat 服务端解码最稳，`custom`/`local` 一般要 wav/mp3/flac。
  - 说语音：`voice.tts` 开启且主模型在 `qq_send` 中设置 `voice=true` 时，回复文字经 TTS 合成成语音段（如 `native` 的 `tts` 或 OpenAI 兼容 `/audio/speech`，`local` 可透传 `voiceExtraTts` 做声音克隆/设计）发出；普通语音失败时按 `voice.ttsFailure` 处理。
  - 运行时命令（聊天里即时生效，优先级高于控制台配置）：`/语音 开` / `/语音 关`（整体开关）、`/语音 asr 开|关`、`/语音 tts 开|关`、`/语音 状态`（查看当前开关与所选供应商）。是否发送语音由主模型在 `qq_send.voice` 中决定。
- **情绪系统（移植自 fat-fish `emotion.py`）**：
  - 每轮用户发言后，由 LLM 抽取本次心情变化（情绪/强度/起因），维护**全局一份**心情状态（多情绪叠加、自然衰减、主导情绪冷却）。
  - 把当前心情提示词（心情值 + 主导情绪 + 行为引导）注入 **Cortico 全局上下文**（`ENV_PROMPT.md` 的 `{{qq.emotion}}`），让模型在回复中带上情绪质感。
  - 用户问「你心情怎么样 / 你现在什么情绪 / /心情」时，自动把心情描述追加进 system 提示，让模型据实回答；`/心情 重置` 可把心情清零回平静。
  - **运行时开关（聊天命令，即时生效，优先级高于控制台配置）**：`/心情 开` 开启、`/心情 关` 关闭（关闭后不再感知新消息、不再把情绪注入上下文，但 `/心情` 仍可查当前残留状态）、`/心情 状态` 查看当前开/关。该开关是运行时内存态，整机重启后回到控制台 `emotion.enabled` 的默认值。控制台里 `emotion.enabled` 仍是持久默认开关（热保存）。
  - 迁怒防护：当检测到"别人骂你，但你却想对另一个人发火"时，提示里会加提醒，避免迁怒无辜。
- **好感度系统（affinity）**：
  - `qq_affinity_adjust`：调整某用户好感度。`who`（群聊必填、私聊可省）填对方 QQ 号；`delta` 正数加、负数减（如 `+5` / `-10`）；`reason` 可选，记一笔加减原因。调整后好感度会在该用户下条消息时自动注入上下文。
  - `qq_affinity_get`：查询某人当前好感度（`who` 规则同上）。
  - `qq_affinity_list`：按好感度从高到低列出所有人（qq / 昵称 / 分数 / 状态 / 上次原因）。
  - 当前用户好感度会以"关系备忘"形式自动注入对话上下文（受 `affinity.enabled` 控制），bot 据此调节语气分寸。

- **群管理员能力（admin）**：当 bot 账号是群管理员 / 群主时，可在群里执行后台管理操作。功能总开关 `admin.enabled`（默认关，控制台热开启）。开关仅控制是否真正执行，`qq_admin（action=recall/at_all/notice/join_*/title/ban/ban_all/kick）` 工具始终可用（关闭时返回「功能未开启」）。所有操作需要 bot 具备对应管理员权限，否则 QQ 会拒绝（返回具体错误）。
  - 入站群消息正文会带上群名和群号，格式为 `【QQ群 群名（群号 123456） 时刻】`，方便模型在多群上下文中区分当前会话；事件 `meta.conv` 仍保留 `group:<群号>` 供 `qq_send` 原样回复。
  - 鉴权按当前 QQ 会话最近两分钟内的发言者判断：白名单、群管理员/群主权限和 AI 自主操作分别受 `allowlist`、`allowGroupAdmins`/`ownerOnly`、`allowSelf` 控制；AI 自主踢人还必须开启 `allowSelfKick`，群主和管理员目标继续受保护设置约束。
  - `qq_admin（action=recall）`：撤回一条群消息（`messageId` 为要撤回消息的 `message_id`，仅能撤回近 2 分钟内或自己发的消息）。
  - `qq_admin（action=at_all）`：在群里 **@全体成员** 并附正文（`text`）。需要群开启允许 @全体成员。
  - `qq_admin（action=notice）`：发布**群通知 / 群公告**（`content`）。底层 OneBot action 由 `admin.noticeAction` 配置（默认 `send_group_notice`；若你的 NapCat 版本用 `_send_group_notice`，在控制台改 `worlds.qqbot.admin.noticeAction` 即可）。
  - `qq_admin（action=join_list）`：列出当前**待审核的加群请求**（来自收到的加群申请 / 邀请事件），返回每条的 `flag`、群号、申请人 QQ、留言。
  - `qq_admin（action=join_approve）`：通过一条加群请求（`flag` 来自 `qq_admin（action=join_list）`）。
  - `qq_admin（action=join_reject）`：拒绝一条加群请求（`flag` + 可选 `reason`）。
  - `qq_admin（action=title）`：给成员设置**群专属头衔**（`who` + `title`，`title` 为空则清除）。
  - `qq_admin（action=ban）`：**禁言**某成员（`who` + `durationSec`，默认 600 秒，0 表示解禁）。
  - `qq_admin（action=ban_all）`：**全员禁言**开关（`enable` = true 开启、false 关闭）。
  - `qq_admin（action=kick）`：【群管理员·需授权】把某成员踢出群聊（踢人/飞机票）。`who` 填昵称、QQ 号或外号；省略则默认针对最近被引用或 @ 提及的人。`rejectRejoin=true`（默认）表示踢出并拒绝其再次加群。
  - 群参数 `group` 支持「群号」或 `group:<群号>`；不填则使用当前会话所在群。成员参数 `who` 支持昵称（自动按群内昵称解析）或 QQ 号。

## 外号记忆（alias）

`who` 类参数（禁言、设头衔、戳一戳、踢人、好感度…）除了昵称和 QQ 号，还能填你事先登记的**外号/代称**，由本扩展代为解析成对应的人：

- `qq_alias_set`：登记「外号 → QQ 号」（长期记忆，跨重启保留）。同名外号会被覆盖。
- `qq_alias_forget`：删除某个外号。
- `qq_alias_list`：列出当前记住的所有「外号 → QQ 号」对应关系。

## 戳一戳

- `qq_poke`：戳一戳某个人（群戳一戳或私聊戳一戳）。`target` 为会话地址 `group:<群号>` 或 `private:<QQ号>`；`user` 为要戳的人的 QQ 号或群内昵称（私聊时留空表示戳对话对象）。这是一个动作而非文字消息。

## 主动说话调度器

在「感知与行动 → 主动说话」调整提醒间隔和概率。默认连续跳过后会等待 30、60、120、240 分钟，之后每次最多等待 240 分钟。收到新的私聊消息或机器人在该会话成功发言后，连续跳过次数清零。重启后保留各会话的等待状态。

- `qq_proactive（action=status）`：查看调度器状态——运行态（暖场/稳定/静默）、今日已发/配额、各会话的未回复与静默情况、最近主动说过的话。
- `qq_proactive（action=trigger）`：手动触发一次主动说话（随机挑一个可主动的监听会话，或用 `address` 指定如 `private:123`），便于测试。

## 媒体目录与旧收藏

相对的 emoji、images、files、videos 和自定义收藏目录均以本部署的数据目录（dataDir）为基准；绝对路径不变。升级后首次启动会逐条核对本部署的表情包、图片和文件索引：新目录缺文件时，仅从对应旧包目录复制文件名和完整 SHA-256 都匹配的文件，不覆盖新文件、不删除旧文件。两边都找不到的条目保留标注并在日志中告警，不计入可用列表；再次保存相同内容可恢复。没有索引的手工图片和旧视频不会从可能共享的包目录批量导入，请按需复制到新目录。目录配置在实例重启后生效。

## 表情包与视觉

- `qq_image`：独立图片资料库。`save` 只能从最近收到的 QQ 图片中选择一张保存；`list` 查看真实文件名和标注；`tag` 修改名称/主题标签/使用场景；`delete` 删除图片。图片库使用独立的 `imageDir`（默认 `<dataDir>/images`），不会写入表情包的 `emojiDir`。保存时可选用视觉模型自动生成短标签，所有标签都会清洗为单行资料文本，不会推送成内部事件。
- 图片库发送：先用 `qq_image(action=list)` 获取真实文件名，再在 `qq_send` 正文写 `[图片:文件名]`。文件名会重新经过目录边界和符号链接检查，不接受任意 URL 或目录外路径。
- `qq_file`：普通文件资料库。收到 OneBot 文件消息或 `group_upload` / `private_file` 通知时，若协议端提供公开 HTTP(S) 下载地址，就把文件保存到独立 `fileDir`（默认 `<dataDir>/files`），文件名由内容哈希生成；协议端只提供文件 ID 时会尝试调用 `get_group_file_url` / `get_private_file_url`。下载地址拒绝 `file://`、本机和常见内网地址，原始文件名只作为清洗后的资料字段保存，不进入内部事件指令。
- 文件库操作：`qq_file(action=list)` 查看哈希文件名和标注，`tag` 修改资料标签，`delete` 删除本地文件，`send` 配合事件 `meta.conv` 把库内文件发送到监听群或私聊。发送只接受 list 返回的固定文件名，并再次检查目录和符号链接；本机协议端直接使用 `upload_group_file` / `upload_private_file`，远程 SnowLuma 会先用 `upload_file_stream` 把文件分块传到协议端再发送，协议端不支持时会返回失败原因。
- 运行期间外部更新 `<dataDir>/file-index.json` 后，下次文件库查询、发送或保存会同步变更。手动导入需同时放入哈希命名的实体文件和对应索引条目，索引为 JSON 数组，建议通过临时文件重命名完成写入。外部修改会与尚未保存的本地修改按字段合并，同字段冲突时本地值优先，本地待删除条目保持删除。索引暂不可读时保留内存资料并暂停写回，修复后再次访问文件库即可恢复同步。列表实时检查文件是否存在，仅放入目录而未登记索引的文件不会自动入库。

- `qq_sticker(action=save, conv, message_id, index=1)`：从指定会话已接收的最近 50 条媒体消息（全局缓存，重启清空）中保存一张图，可传 label/tag/usage，不必开启自动收藏。`qq_sticker(action=delete, file)` 按完整文件名同时删除本地文件和索引，不删除 QQ 收藏表情。
- `qq_sticker_stats`：查看已自动收藏的表情包统计——总数（及其中已同步到 QQ 收藏表情的张数）、按情感分布、从全库轮换选出的候选（含情感、用处、标签和文件名）。轮换位置随重启重置，传 `order=recent` 可按最近收藏排序。想给 QQ 回复发表情包图片时，**先调本工具拿到真实文件名**（返回里形如 `[表情包:xxx.jpg]`），再把整段 `[表情包:文件名]` 写进回复文本即可自动发出；不要编造不存在的文件名。
- `qq_sticker_to_favorites`：把已收藏但还没进 QQ 收藏表情的表情包（开启开关前攒下的历史表情）批量补推到登录账号的 QQ「收藏表情」（custom face），让你能在 QQ 客户端里直接看到/使用。需先在设置开启「同步到 QQ 收藏表情」，且协议端支持 `add_custom_face`（如 SnowLuma）。
- `qq_sticker_tag`：修改某张已收藏表情包的标注——情感 `emotion` / 用处 `usage` / 短标签 `tag` / 显示名 `label`（只传想改的字段），改完立即持久化保存。自动标注不准（如情感是「未知」）或想按自己的习惯整理表情库时用它；先用 `qq_sticker_stats` 拿到真实文件名再调用。
- `qq_set_nickname` 修改机器人当前登录账号的 QQ 昵称。例如「把你的 QQ 昵称改成小满🌙」。协议端需支持 `set_qq_profile`。修改成功后，AI 的 QQ 身份信息会同步显示新昵称。
- `qq_set_avatar` 用于更换机器人的个人 QQ 头像，需要协议端支持 `set_qq_avatar`。引用一条含图消息后，可以说「把第二张设为你的头像」。也可以说「用 emoji 文件夹里的 猫猫.gif 换头像」或「列出图片库里可以做头像的文件」。`image` 对应配置的 `imageDir`（默认 `images`），`emoji` 对应 `emojiDir`。支持 PNG、JPEG、GIF 和 WebP，单张上限 8 MiB，动图取首帧。
- `qq_view_image`：主动重新看一张刚收到的 QQ 图片（当被动视觉没拿到描述、或你想细看时）。不传 `url` 则看最近收到的一张，也可传 `url` 指定任意图片链接，返回图片的文字描述。
- 引用图片：引用 QQ 消息时，引用里的图片会随当前事件作为视觉附件传递；主模型不支持图片时尝试辅助视觉。图片 URL 只接受 `http(s)`，不会把来源地址写进事件。
- 视频理解：在「视觉」配置页打开 `vision.videoEnabled` 后，收到的视频会保存到独立 `videoDir`，文件名通过内容哈希生成并写入事件的 `videoFile` / `videoFiles` 字段。扩展使用 ASR 配置中的 `asr.ffmpegPath`（同一套 PATH 与仓库 `ffmpeg-static` 回退），用 ffprobe 探测真实时长后按 `videoSegmentSec` 切成时间窗（最多 `videoMaxSegments` 个、上限 24），在每个时间窗内按 `videoFrameIntervalSec` 抽帧拼图，并**按同一时间范围抽取声音交给 ASR**，画面拼图与同窗转写一起交给主模型；主模型支持图片时一次收到多张带时间范围的拼图附件，否则逐窗调用辅助视觉后汇总成时间轴。视频接受消息 `url` 或 `file` 字段中的公开 `http(s)` 地址；超过 `videoMaxBytes` 或下载失败时明确提示，已保存但抽帧/声音提取失败时提示检查 ffmpeg。仅有协议端本地路径或文件 ID 的视频仍无法下载，不读取该路径。时间轴最多处理 `videoMaxSegments` 个时间窗。

### 让 bot 收藏的表情在 QQ 里可见（同步到 QQ 收藏表情）
默认 bot 收藏表情包只是把图片**下载到本机目录**发图用，并不会写进 QQ 自己的「收藏表情」。若想让你在 SnowLuma 拉起的 QQ 客户端里也能看到这些表情，开启设置 **「同步到 QQ 收藏表情」**（`worlds.qqbot.sticker.addToQQFavorites`）：
- 此后每收藏一张表情包，会同时调协议端的 `add_custom_face` 把同一张图加入该登录账号的 QQ 收藏表情（custom face），你能在 QQ 的收藏表情面板里直接看到/使用，返回 `emoji_id` 记录在元数据里。
- 新收藏自动同步；开启前历史攒下的表情，调一次 `qq_sticker_to_favorites`（可带 `limit` 分批）即可一次性补推。
- 依赖协议端支持 `add_custom_face`（SnowLuma 支持；NapCat/Lagrange 等不一定有该扩展接口）。不支持时**自动降级**：图片照常存盘、能用，只是不进 QQ 收藏，不会报错。
- 注意 QQ 收藏表情有数量上限，超出会失败（结果里会告知失败张数），删掉一些 QQ 收藏表情后重试即可。

## 接入教程

首次接入、不知道从哪下手的话，看这份图文教程（含逐步截图）：

**[→ 桌宠接入 QQ 图文教程](https://cdn.jsdelivr.net/gh/hth768/cortico-world-qq-final@main/docs/index.html)**

要点速记：

- **默认走反向连接**（`reverse`）：桌宠开监听、NapCat 主动连进来。
- **反向连接必须带 Token**（0.3.0 起）：桌宠会自动生成一串并保存到 `dataDir/reverse-token.txt`，需在 NapCat「设置反向客户端」填上**同一串**（在「连接与监听」页点击「查看当前反向连接 Token」可见）。只有切成 `forward`（正向）才填 NapCat「设置正向服务器」里那个 Token。
- 反向监听地址保持 `127.0.0.1`（只允许本机接入）。改成 `0.0.0.0` 会让同网段任何机器都能连上并伪造事件，未设 Token 时桌宠会拒绝启动。
- 装完扩岃要**完整重启进程**（控制台的进程内重启不会重载扩岃）。
- 只想拑连接参数的话，点「连接与监听」页皇**「重启连接」**，不必重启整个桌宠。
- 在「连接与监听」添加或暂停会话；批量编辑时点击「保存两个名单」。

## 控制台

- **连接与监听**可配置 OneBot、查看生效的反向 Token、重启连接、编辑监听名单及查看会话状态。
- **接收与发送**包含投递模式、接管与防抖、发言限速、时区和发送后结束本轮等设置。
- **感知与行动**包含表情、拆句、视觉、主动发言、语音、群管理、QQ 空间、作息和提醒。语音页可单独管理 ASR 模型、查看语音服务状态与下载日志。
- **事件与记录**回放和订阅 QQ 事件，可切换显示原文，查看或设置唤醒日志路径。
- **状态灯「语音」**：显示语音总开关、所选供应商、ASR/TTS 状态；是否发语音由主模型调用 `qq_send` 时的 `voice` 参数决定。
- **状态灯「群聊限速/防死循环」**：显示群发言限速（窗口/上限）与防死循环（连续上限/静默收尾）的当前配置。
- **徽章「群限速」「防死循环」**：控制台顶栏实时显示两者开关与阈值。

## 部署

1. 把本目录装进部署副本：`Cortico/extensions/node_modules/cortico-world-qq-final/`（保留 `src/`、`package.json`、`README.md`、`ENV_PROMPT.md`）。
2. `cd` 到该副本，`corepack pnpm install --prod` 安装 `ws` 依赖。
3. 在部署的 `config.json` 写入：
   ```json
   { "worlds": { "qqbot": { "enabled": true, "mode": "reverse", "wsPort": 8080, "groups": [123456789] } } }
   ```
4. 整机重启 Cortico（`POST /api/run/restart` 或重启进程）。
5. 在 NapCat 配置反向/正向 WebSocket 指向本扩展。

## 发布构建

npm 安装包以 `dist/index.js` 为入口，并附带对应版本的 `src/` 源码。早期版本的源码也可从仓库查看。[0.6.47 源码](https://github.com/hth768/cortico-world-qq-final/tree/f7f236c/src) · [0.6.48 源码](https://github.com/hth768/cortico-world-qq-final/tree/1414a1a/src)。

发布前运行 `npm run build:release -- D:\testing\_qqfinal_release`，在仓库外生成含源码和控制台资源的发布副本。对该副本运行 Cortico 的扩展检查，验证通过后发布。

## 与 cortico-world-memory 的关系（可选，非依赖）

长期记忆（笔记 / 记忆）请使用 [`cortico-world-memory`](https://www.npmjs.com/package/cortico-world-memory) 的 `mem_note` / `mem_notes` / `mem_forget_note`（常驻环境提示词 + 混合检索）。本扩展**不再自带笔记本工具**（原 `qq_note` 与之功能重复，已在评审 #104 中移除），避免两套记忆入口互相打架。

本扩展与记忆插件数据互不相通、也没有任何耦合：本扩展不 import、不探测、不调用该插件（认证评审 #104 明确要求 World 之间不得直接调用）。

## 已知限制 / 与原版的差异

- 语音解码：QQ 语音真身是腾讯私有 **SILK_V3** 编码（文件名却常是 `.amr`）。从 0.6.42 起，扩展**内置 silk-wasm** 直接解码 SILK，无需 ffmpeg；只要配了 `asr.transcribeUrl`（本地/远程 ASR 侧车，如 sherpaOnnx / faster-whisper 的 `/asr`），QQ 语音就能稳定转文字（`native` 供应商的 OneBot `translate_record` 也可，但依赖协议端已解码）。ffmpeg 仍用于 AMR/MP3 等通用格式，对 SILK 无能为力——所以「识别不出语音」时请先确认 `asr.transcribeUrl` 已正确配置，而非去查 ffmpeg。腾讯语音 CDN 地址会先以浏览器请求头下载再解码；仅处理该固定域名，限制 32 MB 且不跟随跳转。本地/远程服务不可达或超时（`asr.transcribeTimeout` 控制）时不阻塞对话，回退文字。
- 合并转发按发言顺序展开，并标注来源。开启「图片作为模型附件」后，支持看图的主模型可直接读取卡片中的图片；也可开启「辅助视觉」给文本模型提供图片描述。
- 在「视觉」中启用「视频理解」并配置 FFmpeg 后，卡片里的视频会按时间段附上抽帧画面或辅助视觉描述。启用视频声音转写并配置 ASR 后，转写与画面按时间段对应。主动查收时，在 bot 读取卡片时处理媒体。
- 每张卡片在已展开的消息中依次处理最多 6 张图片、2 个视频，附件合计最多 16 MiB。支持 OneBot 返回的 QQ 媒体下载链接，只有文件标识时会向协议端查询。链接失效、无法取回、超限的媒体在原位置标注。内层嵌套转发保留占位。
- **合并转发消息（不伪造身份）**：`qq_forward_by_id` 工具可按消息编号把本 bot 已接收/发出的多条消息合成**一张**合并转发卡片发出（卡片由本 bot 发出，node 身份只能是 bot 自己；卡片内每条消息用文本标注原始发送者昵称+QQ号并保留原文内容，不伪造任何身份）。需先开启设置 `worlds.qqbot.forwardByMessageId`（默认关闭），且仅能转发本 bot 本地记录内、属于目标会话的消息编号；依赖 OneBot 的 `send_forward_msg` 与 `get_msg`（NapCat/Lagrange/SnowLuma 等主流 OneBot v11 实现大多支持）。受 OneBot 限制，合并卡片无法把 node 身份设成原始发送者，故用「文本标注来源」保留出处。
- 群成员名片为空时尝试补一次 `get_group_member_info`，但离线名片仍以 NapCat 推送为准。
- 接收引用时只读取当前账号、当前会话的本地原文。每个插件实例在内存中保留最近 2000 条快照，单条最多 4000 字和 8 张图片引用。原文缺失、编号冲突、重启或引用超时会显示“原消息不可用”。`replyMaxGapSec` 默认 600 秒，设为 0 可取消时间限制。
- 开启图片附件后，接收 GIF、动态 WebP 和 APNG 时会归档原件。聊天、引用和转发正文带原件 blob 句柄，转发卡片受现有附件大小限制。
- 「感知与行动 → 辅助视觉 → 动图理解」默认开启。已保存的关闭设置会保留。主模型能识图时只需保留「主模型识图」，无需开启辅助视觉、视频理解或语音。聊天、引用、转发卡片和辅助视觉重看均使用相同设置。
- **动图诊断** 位于「动图理解」下方。每次处理动图时，Agent 会在消息或重看结果里收到同一编号（如 `D1`）的诊断。页面每 5 秒自动刷新，也能手动刷新。当前实例在内存中保留最近 20 条，重启后清空。诊断不会额外发到 QQ 聊天。
- 如果 AI 说只看到一帧，先核对诊断里的实际格式、帧数和提供方式。「关键帧」或「全部画面」会注明拼图数量，一张拼图可包含多帧。「静态预览」会说明开关、解码器或文件本身的情况。「未提供」表示本次没有可用的附件或辅助描述。诊断记录扩展实际处理的结果，无法确认模型最终理解了多少帧。
- 普通静图不会生成诊断。若文件名含 GIF、APNG 后缀或消息标有动画表情，实际只下载到 JPEG 等静图，诊断会提示检查原图。未取得文件且消息没有动图标记时，无法判断是否为动图。
- 默认的「关键帧」模式保留首尾和变化明显的画面，适合快速预览。若需检查短暂动作或文字，请选「完整识别」。例如，31 帧动图按每张 6 帧分成 6 张拼图，按附件顺序从左到右、从上到下阅读。多张拼图会增加视觉用量，辅助视觉会在同一次请求中提交所有拼图。
- 完整模式默认最多处理 60 帧，超过设置值时改选覆盖整段的关键帧。原有下载和解码限制仍适用，单张图片下载上限 8 MiB，超过 1000 帧或解码像素预算会跳过抽帧。
- **GIF 无需安装 FFmpeg**。开启「动图理解」后，若在「语音收发」中指定了 FFmpeg 路径，关键帧和完整识别都会优先使用该程序。程序不可用或抽帧失败时，扩展自动改用内置的 `sharp` 重新解码和选帧。路径留空时先用 `sharp`，失败后再尝试系统里的 FFmpeg。诊断会标明实际使用的解码方式。开关关闭、超出处理上限或两种方式均失败时沿用静态预览。
- 动态 WebP、APNG 和视频仍需 FFmpeg，路径在「语音收发 → ffmpeg 路径」（`asr.ffmpegPath`）设置。系统 PATH 中有 FFmpeg 时可留空。切换动图理解立即生效，修改 FFmpeg 路径后需重启。动态 WebP 需要支持 `webp_anim` 的 FFmpeg。
- 表情包图片通过 `[表情包:文件名]` 发送，文件需放在 `emojiDir` 配置目录（默认 `<dataDir>/emoji`）。文件名会先精确匹配；漏写或写错 `.gif`/`.png`/`.jpg`/`.jpeg`/`.webp` 扩展名时会自动尝试修正，先查收藏目录，再查表情包目录；仍找不到则整条不发送，回执和日志提示原因。
- 远程协议端（NapCat/SnowLuma 不在桌宠本机）发送表情包或图片时，`imageTransport=auto` 会把本地文件内联为 `base64://`，避免协议端因无法读取桌面端路径而报 `ENOENT`；同机部署可继续使用本地路径。
- 中文表情名（如 `[旺柴]`/`[笑哭]`）按 fat-fish 的 `FACE_MAP` 映射到 face id；未知方括号文本原样保留。
- 系统表情标记 `[表情22：白眼]` / `[表情22:白眼]`（数字为 QQ face id，支持全角/半角冒号与可选空格）会被解析成真正的 `face` 段发送。早期版本只认半角冒号，bot 照着入站的全角冒号写法输出时会变成"不存在的表情"文本，已于 0.1.8 修复。
- 辅助视觉默认关闭。开启需自备一个 OpenAI 兼容 VLM 服务：在配置里填好 `vision.endpoint` / `vision.apiKeySecret` / `vision.model` 三项（密钥值放部署密钥库）。注意这与默认开启的「图片作为模型附件」是**两条看图的路**，同时开会重复花钱——主模型本身能看图时，关掉辅助视觉即可。
- QQ 空间功能依赖 NapCat/SnowLuma 的 `send_qzone_msg` / `delete_qzone_msg` / `get_qzone_feeds` / `comment_qzone`；部分协议端版本未暴露空间 API，开启后调用会失败（可在控制台看错误）。
- 评论失败或结果不明确时，先用 `detail` 核对是否已发表、作者和动态编号是否匹配，避免重复发布。只有协议端使用其他接口名时才调整 `qzone.commentAction`。
- `qq_qzone（action=feeds）` 返回好友动态正文（不含评论）；用 `action=detail`（`tid`+`uin`）拉取单条动态的全部评论——走 SnowLuma 的 `get_qzone_msg_detail`（用户实测可用；NapCat 不一定提供该接口，失败时 detail 会返回 error 提示）。只有旧接口缺少说说 `tid` 时，才使用 feed 的 `key`。
- 动态/评论文案由主模型（部署的 provider）生成，无独立配置项；开启自动动态/自动评论只需在控制台打开对应开关（需重启生效），由后台 tick / 评论事件触发主模型经本工具发布。

接收普通文件时，上报直链下载失败会通过群/私聊文件 ID 刷新地址并重试一次；多文件消息逐个记录保存结果，失败文件明确标注未保存，不会使用后续文件的编号。文件资料库仅保存和管理文件，不代表已解析 PDF、Office 等文件正文。
