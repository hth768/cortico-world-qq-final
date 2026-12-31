import type { ConfigGroup } from 'cortico/core/types.ts';
import type { WorldSection } from 'cortico/world.ts';
import type { QZoneConfig } from './qzone.ts';
import type { RoutineConfig } from './proactive.ts';
import { voiceProviderIds } from './voice.ts';

/** fat-fish qq_bot 的关键参数 + Cortico 内置 world 的可选项，统一为一份配置。 */


/** 语音识别（ASR）共享配置：语音收发（收语音）用同一套 ASR，避免重复配置。
 *  实现由 asrLocalEngine 决定（侧车 asr_sidecar.py 的 load_engine 分支），类型开放为 string，新增引擎无需改类型。
 *  默认 local + funasr（SenseVoiceSmall，中文更准，自动从 ModelScope 下载），后续可切 228MB 的 sherpa-onnx 版。 */
export interface QQAsrConfig {
  /** ASR 模式：local=本扩展自动拉起的本地侧车（默认 funasr）；cloud=远程 OpenAI 兼容端点。
   *  总开关是 voice.asr（「收语音转文字」）；off 仅为旧配置迁移保留。 */
  mode: 'off' | 'local' | 'cloud';
  /** 本地 ASR 引擎：funasr（默认，SenseVoiceSmall，自动从 ModelScope 下载）；sherpaOnnx（228MB int8，省内存更快，后续接入）。
   *  类型开放为 string，新增引擎（vosk/fasterWhisper 等）只需在侧车 load_engine 加分支，无需改此处类型。 */
  localEngine: string;
  /** 本地模型/权重目录绝对路径：留空则运行时自动下载/缓存（funasr 自动从 ModelScope 拉 iic/SenseVoiceSmall）。
   *  vosk/fasterWhisper 等需本地目录的引擎必须填。 */
  localModelPath: string;
  /** 本地侧车 python 依赖所在 venv 目录绝对路径；空=自动探测 <扩展>/venv_vox。 */
  localVenv: string;
  /** 本地侧车监听端口。 */
  localPort: number;
  /** 云端 ASR 端点基址（POST {url}/asr 或 {url}/audio/transcriptions 收音频→{text}）。 */
  cloudUrl: string;
  /** 云端 ASR 的 API Key 环境变量名；留空=不带鉴权头（本地/免密服务）。 */
  cloudApiKeySecret: string;
  /** 云端 ASR 模型名（OpenAI 兼容 /audio/transcriptions 用，如 whisper-1 / glm-asr-2512）。 */
  cloudModel: string;
  /** 动图、视频抽帧和通用语音解码等共用的 FFmpeg 可执行文件路径。 */
  ffmpegPath: string;
  /** 识别单次超时（毫秒，默认 60000）：解码与 /asr 请求共用。 */
  transcribeTimeout: number;
}

/** 断档补收：连接断开/协议端掉线时漏掉的消息，用 OneBot 历史接口按会话补回来。
 *  私聊补回后照常投递并要求回复；群聊补回时超过 stale 时限的只进未读箱、不唤醒。 */
export interface QQGapRecoveryConfig {
  /** 总开关；关闭后不补收、不写游标。 */
  enabled: boolean;
  /** 群聊补档超过多少分钟就算“太久”：只归档不唤醒，不要求回复。 */
  groupStaleMinutes: number;
  /** 单个会话一次最多补多少条（防止长时间离线后一次灌爆上下文）。 */
  maxMessages: number;
}

export interface QQWorldConfig {
  /** 连接模式：reverse=Cortico 开 WS 服务端等 NapCat 连（fat-fish 风格）；forward=Cortico 连 NapCat 的 wsUrl（内置风格）。 */
  mode: 'reverse' | 'forward';
  /** forward 模式：NapCat 暴露的 WebSocket 地址。 */
  wsUrl: string;
  /** reverse 模式：Cortico 在哪个 host/port/path 监听 NapCat 反向连接。 */
  wsHost: string;
  wsPort: number;
  wsPath: string;
  /** NapCat 接入 Token（OneBot access_token），二选一生效。 */
  token: string;
  /** 监听中的群（fat-fish 的 GROUP_WHITELIST / 内置的 activeGroupIds）；控制台以空格/逗号分隔字符串编辑。 */
  groups: string | number[];
  /** 已加入监听目录但暂时取消监听的群；只在目录面板使用。 */
  pausedGroups: string | number[];
  mentionOnlyGroups: string | number[];
  /** 监听中的私聊对方 QQ（activePrivatePeers）；同上，字符串或数组皆可。 */
  privates: string | number[];
  privateMode: 'whitelist' | 'blacklist';
  privateBlacklist: string | number[];
  autoListenNewFriends: boolean;
  /** 已加入监听目录但暂时取消监听的私聊 QQ。 */
  pausedPrivates: string | number[];
  /** 私聊聚合窗口（ms），fat-fish PRIVATE_AGGREGATION_WINDOW。 */
  privateAggregationWindow: number;
  /** passive 自动投递，active 主动查收，hybrid 私聊和唤醒优先投递，batch 额外按群积攒并投递普通群消息。 */
  receiveMode: 'passive' | 'active' | 'hybrid' | 'batch';
  /** 群聊唤醒词：群消息正文命中任一词时等同被 @——实时投递并触发回复，不参与批量合批。
   * 多个词用逗号/顿号/分号/空格分隔；匹配不区分大小写；空=关闭。只在 hybrid/batch 模式下生效。 */
  wakeWords: string;
  /** batch 每个群的普通消息未读上限（条）：满后丢最旧，达到上限时开始计算满后延迟。1–200，默认 20。 */
  batchMaxMessages: number;
  /** @deprecated batch 已改为“满后延迟 + 未满沉默”，此键不再参与投递；保留仅为兼容旧配置。 */
  batchWindowMinutes: number;
  /** batch 满后的固定延迟（分钟）：达到未读上限后固定等这么多分钟推送；0=满上限立即推送。0–720，默认 0。 */
  batchFullDelayMinutes: number;
  /** 批量消息送达模型后，向原群成功接话时开启固定接管窗口。 */
  followAfterBatchReply: boolean;
  /** batch 未满时的沉默推送（分钟）：未达到上限时，最后一条普通消息后静默这么多分钟推送一次。1–1440，默认 30。 */
  batchSilenceMinutes: number;
  /** 临时接管时长（分钟）：被 @/唤醒词（及开启的引用唤醒）叫醒后，整个群进入固定窗口；普通消息不续期。0=关闭，1–720，默认 0。 */
  followWindowMinutes: number;
  /** 批量推送后的临时接管（分钟）：每次 batch 推送成功后给该群开一段实时窗口；与唤醒接管取较晚的截止时间。0=关闭，0–720，默认 0。 */
  batchFollowWindowMinutes: number;
  /**
   * @deprecated 当前 hybrid 普通消息不再带 delivery=batch，batch 唤醒又走全量未读分支，
   * 该字段已取不到可用的唤醒前情；实际历史补全由 historyBackfillLimit 负责。
   * 保留字段仅为兼容旧配置，后续版本删除。
   */
  wakeContextMessages: number;
  /** 唤醒记录文件（JSONL）：谁在哪个群用什么词唤醒、追踪期间谁的消息被实时投递、何时解除。相对路径基于扩展数据目录；留空=不记录。 */
  wakeLogFile: string;
  /** @deprecated batch 已改为“满后延迟 + 未满沉默”，此键不再参与投递；保留仅为兼容旧配置。 */
  idleWakeMinutes: number;
  /** 防抖窗口（秒）：每条待投递消息按发送者各自计时，等这么多秒看他还说不说下一句，然后合并投递。0=关闭，1–30，默认 3。 */
  wakeDebounceSeconds: number;
  /** 防抖封顶条数：同一个人的缓冲里攒满这么多条就立即合并投递（不等窗口到期）。1–50，默认 6。 */
  wakeDebounceMaxMessages: number;
  triggerKeywords: string[];
  replyWake: boolean;
  /** 私聊消息和通知始终直接投递；默认遵守所选接收模式。 */
  alwaysDirectPrivate: boolean;
  /** 群聊里戳 bot 自己时，按 @ 唤醒逻辑处理（防抖、清 batch、固定接管）。默认关闭。 */
  groupPokeWake: boolean;
  ambiguousGroupPokeIsSelf: boolean;
  sendEndsTurn: boolean;
  /** 群成员加入/退出直接投递；关闭时仍进未读箱。默认关闭。 */
  directMemberEvents: boolean;
  historyBackfillLimit: number;
  inputMinIntervalSec: number;
  inputMaxMessagesPerWindow: number;
  /** 断档补收：连接中断期间协议端没推过来的消息，用 OneBot 历史接口补回来。 */
  gapRecovery: QQGapRecoveryConfig;
  /** 连续消息最大间隔（ms），超出视为新主题（fat-fish MAX_SEQUENCE_GAP）。 */
  maxSequenceGap: number;
  /** 引用回看窗口（秒），fat-fish REPLY_MAX_GAP_SEC。 */
  replyMaxGapSec: number;
  /** 长文本按此字节数强制分句（fat-fish IMAGE_URL_MAX_CHARS 思路复用）。 */
  maxMessageBytes: number;
  /** 合并转发消息最多展开条数。 */
  forwardExpandLimit: number;
  /** 是否允许「按消息 id 合并转发」：把本 bot 已接收/已发出的多条消息，用 send_forward_msg 合成一张合并转发卡片发出（卡片身份是 bot 自己，卡片内每条用文本标注原始发送者并保留原文，不伪造）。依赖 OneBot 的 send_forward_msg 与 get_msg。 */
  forwardByMessageId: boolean;
  /** 本地表情包图片目录（相对部署数据目录或绝对路径），供发送 `[表情包:文件名]` 标记使用。 */
  emojiDir: string;
  /** 本地图片库目录（相对部署数据目录或绝对路径），与 emojiDir 分开，供发送 `[图片:文件名]` 标记使用。 */
  imageDir: string;
  /** 普通文件资料库目录（相对部署数据目录或绝对路径），与 emojiDir/imageDir 分开。 */
  fileDir: string;
  /** 表情池目录（任意本地路径，绝对或相对部署数据目录）：一级子目录名=分类，供 `[表情]`/`[表情:分类]` 随机附加。空=关闭。 */
  stickerPoolDir: string;
  /** 表情池附加概率（0–100）：正文写了 `[表情…]` 标记后，按此概率决定这条回复是否真的附图。 */
  stickerPoolChance: number;
  /** 是否在提示词里强制要求每条回复都带一个 `[表情:分类]` 标记（真正是否附图仍由 stickerPoolChance 决定）。 */
  stickerPoolForceTag: boolean;
  /**
   * 允许「单发表情」：整条正文只写一个 `[表情:分类]`，不写文字，只发一张图，
   * 且**跳过附加概率、必定给图**（否则只写标记时会因概率未中而什么都不发）。
   */
  stickerPoolSoloEnabled: boolean;
  /** 图片发送传输方式：auto=按协议端地址判断，path=本地路径，base64=内联传输。 */
  imageTransport: 'auto' | 'path' | 'base64';
  /** 是否把图片作为附件交给模型（需要模型支持图像）。 */
  deliverImageAttachments: boolean;
  splitByComma: boolean;
  splitCommaMinChars: number;
  /** 发送时按句拆分多条（fat-fish SPLIT_REPLY_BY_SENTENCE）。 */
  splitReplyBySentence: boolean;
  atPosition: 'head' | 'tail';
  /** 每条消息最多容纳句数（fat-fish SENTENCES_PER_MESSAGE）。 */
  sentencesPerMessage: number;
  /** 短句合并：一句字数低于该值时不单独成条，并入相邻一条（0=关闭）。 */
  splitMinSentenceChars: number;
  /** 整段字数达到该值时放弃拆句、整段作为一条发送（0=关闭）。 */
  splitNoSplitChars: number;
  /** 整段字数达到该值时改用「合并转发」一张卡片发送（0=关闭）。 */
  splitForwardChars: number;
  /**
   * 丢弃「无内容」的群消息：纯表情、纯标点符号、1~6 位纯数字（如「666」「1」）。
   * 这类打卡式消息既不值得回复，也不该占上下文。默认关闭。
   * 只作用于群聊，且 @ 自己、引用回复、带图片/语音/文件/视频/转发的消息一律放行。
   */
  dropNoiseGroupText: boolean;
  autoVideoLink: boolean;
  /** 视频链接转视频文件的群白名单；空=所有监听群。 */
  videoLinkGroups: string | number[];
  /** 表情池附图时先单独发一条图片消息、再发文字（不开则把图片塞进标记所在那条气泡）。 */
  stickerPoolSeparate: boolean;
  /** 表情池图片最长边（px）：超过就先等比压到该尺寸内再发，0=不压缩。 */
  stickerPoolMaxSide: number;
  /** 启动时把表情池里超尺寸的图片整体压一次（等价于手动点「压缩」按钮）。 */
  stickerPoolShrinkOnStart: boolean;
  /** 逐条发送之间的间隔毫秒（fat-fish SEND_INTERVAL_SECONDS），0 表示不限速。 */
  sendIntervalMs: number;
  /** 是否按本条消息的字数延长发送间隔（模拟「越长越久」的打字节奏）。 */
  sendIntervalByChars: boolean;
  /** 按字数延长时：字数不超过该值，间隔取 sendIntervalMsMin（默认 20）。 */
  sendIntervalCharsMin: number;
  /** 按字数延长时：字数达到该值，间隔取 sendIntervalMsMax（默认 200）。 */
  sendIntervalCharsMax: number;
  /** 按字数延长时：最短间隔毫秒（默认 3000）。 */
  sendIntervalMsMin: number;
  /** 按字数延长时：最长间隔毫秒（默认 10000）。 */
  sendIntervalMsMax: number;
  /** 被动视觉：自动用 VLM 描述图片（off 则不调用外部 API，仅留占位）。 */
  vision: {
    enabled: boolean;
    endpoint: string;
    apiKeySecret: string;
    model: string;
    maxConcurrent: number;
    maxBytes: number;
    timeoutMs: number;
    /** 将收到的动画按帧序拼成一张预览图。 */
    animationEnabled: boolean;
    animationMode: 'keyframes' | 'full';
    animationFramesPerSheet: number;
    animationMaxFrames: number;
    /** 是否自动下载并理解收到的视频。 */
    videoEnabled: boolean;
    /** 视频文件目录（相对部署数据目录或绝对路径）。 */
    videoDir: string;
    /** 抽帧间隔（秒）。 */
    videoFrameIntervalSec: number;
    /** 每个时间窗最多抽取的帧数，拼成一张 PNG。 */
    videoMaxFrames: number;
    /** 视频时间窗长度（秒）。 */
    videoSegmentSec: number;
    /** 最多处理多少个时间窗。 */
    videoMaxSegments: number;
    /** 是否把每个时间窗的音频送入 ASR 转写。 */
    videoAudioEnabled: boolean;
    /** 单个视频下载上限（字节）。 */
    videoMaxBytes: number;
  };
  /** 表情包自动收藏：下载 + 情感/用处标注 + 内容去重。 */
  sticker: {
    /** 是否自动收藏表情包。 */
    enabled: boolean;
    /** 采集范围：sticker=仅 OneBot sticker/image.subType=sticker；allImages=所有图片都当表情候选。 */
    captureMode: 'sticker' | 'allImages';
    /** 表情包落盘目录（相对部署数据目录或绝对），空则复用 emojiDir。 */
    dir: string;
    /** 是否在收藏表情包的同时把它加入 QQ 的「收藏表情」（custom face）。需协议端支持 add_custom_face（如 SnowLuma）；不支持时自动降级（仍存盘，但不进 QQ）。开启后 bot 收藏的表情会直接出现在你 QQ 客户端里。 */
    addToQQFavorites: boolean;
  };
  /** 主动说话调度器：后台按状态机向监听会话主动冒泡闲聊（事件驱动：只推 nudge，由主模型生成发送，不再用第二模型）。 */
  proactive: {
    enabled: boolean;
    mode: 'private' | 'group' | 'both';
    tickSec: number;
    warmupMin: number;
    stableChancePerTick: number;
    warmupChance: number;
    privateCooldownSec: number;
    groupCooldownSec: number;
    skipCooldownMin: number;
    minGapMin: number;
    unrepliedThreshold: number;
    silentHours: number;
    dailyQuota: number;
    dedupWindow: number;
    prompt: string;
    allowSkip: boolean;
    /** 主动说话是否带对象昵称/称呼；关闭后不称呼对方具体名字，直接用「你」。默认 true。 */
    withNickname: boolean;
  };
  /** QQ 空间（动态/说说）：按对话与记忆发表自己的看法/吐槽/简介，可附图与@，支持删除与评论回复。 */
  qzone: QZoneConfig;
  /** 群聊发言频率限制：限制每个群在单位时间窗口内被 bot 主动+回复发出的消息总量，防止刷屏。 */
  groupSpeak: {
    /** 是否启用群聊发言频率限制。 */
    enabled: boolean;
    /** 滑动窗口内允许发出的最大消息条数。 */
    maxPerWindow: number;
    /** 滑动窗口长度（秒）。 */
    windowSec: number;
  };
  /** 话题自动结束 / 防死循环：统计单会话内 bot 连续发言次数，超过阈值或对方长时间未接话则自动收尾。 */
  antiLoop: {
    /** 是否启用防死循环。 */
    enabled: boolean;
    /** 单会话内 bot 连续发言上限（对方发来任意消息即清零），超过则本次发言被拦截并提示收尾。 */
    maxConsecutiveBotTurns: number;
    /** 对方静默超过该秒数且 bot 已发过言，则自动收尾（0=关闭该规则）。 */
    idleToEndSec: number;
  };
  /** 时区，用于时间戳与 env 提示。 */
  timeShowSeconds: boolean;
  timezone: string;
  /** 作息功能：按真实时间切换「睡眠/午休/活跃」状态，睡眠段暂停主动冒泡并到点播报。 */
  routine: RoutineConfig;
  /** 闹钟 / 记事本：记录需要定时做的事或约定，到点自动提醒。 */
  reminder: {
    /** 是否启用“到点自动发提醒”。记录 / 查询 / 取消不受此开关影响（始终可用）。 */
    enabled: boolean;
  };
  /** 自称（第一人称昵称）：用于主动说话调度器与作息状态文本。
   *  - 留空（默认）：回退到登录 QQ 昵称，再不行回退「我」。
   *  - 填了：强制用这个值（如「小鱼」），换称呼零改码。 */
  selfName: string;
  /** 语音收发：发语音(TTS)+收语音(ASR)。ASR 统一走顶层 asr.* 配置（共享识别引擎，默认 funasr），
   *  此处只管 TTS 与供应商选择；实现由 voice.ts 注册表供应商决定（当前内置 native/custom/local/voxcpm，可扩展）。 */
  voice: {
    /** 总开关。 */
    enabled: boolean;
    /** 实现方式（语音供应商 id）：当前内置 native=OneBot 原生 tts(零依赖)；custom=远程 OpenAI 兼容 TTS（填语音模型网址+API Key）；local=本地/自建 TTS（免 Key）；voxcpm=本地 VoxCPM2 TTS 服务。可在 voice.ts 注册更多供应商。ASR 不在本处配置（见顶层 asr）。 */
    provider: string;
    /** 收：把用户语音转成文字进入对话（走顶层 asr.* 引擎）。 */
    asr: boolean;
    /** 发：是否允许主模型通过 qq_send 的 voice=true 发送语音回复。 */
    tts: boolean;
    /** ASR 失败且无文字时的回退：把音频作为 blob 丢给多模态模型听（需模型支持 audio/wav）。 */
    audioFallback: boolean;
    /** 自定义(custom/local)语音供应商的 OpenAI 兼容音频端点基址（仅 TTS 用）；选 custom/local 供应商时必填。 */
    voiceBaseUrl: string;
    /** 自定义语音供应商 API Key 的环境变量名（控制台密钥库填写）。 */
    voiceApiKeySecret: string;
    /** 音色/声音名：仅当所选语音模型支持时填写（如 tongtong）；留空用默认音色。 */
    voiceVoice: string;
    /** 自定义供应商 TTS 模型名（/audio/speech 用，缺省 tts-1）。 */
    voiceTtsModel: string;
    /** TTS 请求超时（秒）：单次合成最长等待，本地推理慢可调大（默认 120）。custom 与 local 共用。ASR 超时见顶层 asr.transcribeTimeout。 */
    voiceTimeout: number;
    /** TTS 额外参数(JSON 字符串)：合并进 /audio/speech 请求体，用于本地模型的声音克隆/声音设计等高级特性（如 VoxCPM2 的 reference_audio / voice_design / language）。留空 {} 表示无。 */
    voiceExtraTts: string;
    /** 预制 WAV 根目录，相对路径基于 dataDir，留空关闭本地文件。 */
    voiceFileDir: string;
    ttsFailure: 'stop' | 'text';
    /** VoxCPM 本地 TTS 服务基址（provider 选 voxcpm 时必填），如 http://127.0.0.1:8765。 */
    voxcpmUrl: string;
    /** VoxCPM 音色描述（自然语言），如「温柔女声」。 */
    voxcpmVoiceDesc: string;
    /** VoxCPM 语速（0.5~2），默认 1.0。 */
    voxcpmSpeed: number;
    /** VoxCPM 推理步数（越小越快越夸张），默认 10。 */
    voxcpmTimesteps: number;
    /** VoxCPM 随机种子（0=随机，>0 固定可复现）。 */
    voxcpmSeed: number;
  };
  /** 语音识别（ASR）共享配置：语音收发（收语音）用同一套 ASR，避免重复配置。
   *  默认 local + funasr（SenseVoiceSmall，中文更准，自动从 ModelScope 下载）；后续可切 228MB 的 sherpa-onnx 版（更省内存）。 */
  asr: QQAsrConfig;
  /** 群管理员能力：群撤回 / @全体成员 / 发群通知 / 审核进群 / 给予群头衔 / 禁言（及全员禁言）/ 踢出群聊。
   *  需要 bot 账号是对应群的管理员或群主，否则 QQ 会拒绝操作。qq_admin 工具始终可用（用一个 action 选子功能），此开关决定是否生效。 */
  admin: {
    /** 是否启用群管理员能力。关闭则qq_admin 工具返回“功能未开启”，不执行任何操作。 */
    enabled: boolean;
    /** 发群通知（公告）使用的 OneBot action 名。不同 NapCat 版本可能为 send_group_notice 或 _send_group_notice。 */
    noticeAction: string;
    /**
     * 授权指挥官白名单：允许通过对话命令 bot 执行管理员操作的 QQ 号数组。
     * 在名单内的人，无论群内身份，都能命令 bot 撤消息/禁言等。空数组表示不单独授权任何人。
     */
    allowlist: string[];
    /**
     * 是否允许群内管理员/群主通过对话命令 bot 执行管理员操作。
     * 默认 true：群管/群主在群里发话即可指挥 bot。设为 false 则只有 allowlist 里的人能指挥。
     */
    allowGroupAdmins: boolean;
    /**
     * 仅群主可指挥：为 true 时，即便 allowGroupAdmins 开启，也只有群主（外加 allowlist）能命令 bot，
     * 普通管理员不行。默认 false（群主+管理员均可）。
     */
    ownerOnly: boolean;
    /**
     * 保护群主：禁止任何人（含管理员）用 bot 撤回/禁言群主。默认 true。
     */
    protectOwner: boolean;
    /**
     * 保护管理员：只有群主能用 bot 撤回/禁言另一名管理员。默认 true。
     */
    protectAdmins: boolean;
    /**
     * 允许 bot 自行处理加群请求（通过/拒绝），而无需某个人在对话里指挥。默认 true。
     * 设为 false 则 qq_admin（action=join_approve/reject） 返回“未开启自动审核”。
     */
    allowJoin: boolean;
    /**
     * 允许 AI（bot 自身）主动执行管理操作：当 bot 自行判断需要撤消息/禁言/发公告等时，
     * 无需某个人下令即可执行。默认 true。设为 false 则仅「授权指挥官」（白名单/群管/群主）能触发，
     * 普通成员无法让 bot 行动，但 bot 自身也不会在有人刚发言的会话里自主行动。
     */
    allowSelf: boolean;
    /**
     * 允许 AI（bot 自身）自主踢人：踢人比禁言更重且不可逆，默认 false，
     * 即只有「授权指挥官」（白名单/群管/群主）明确下令才能踢。设为 true 则 bot 可自行判断踢人。
     */
    allowSelfKick: boolean;
    /**
     * 踢人时是否同时拒绝对方再次加群（OneBot reject_add_request）。默认 true。
     * 说明：这不等于拉黑名单，只是让本次踢出附带「拒绝加群」；对方仍可能通过其他方式进群。
     */
    kickRejectRejoin: boolean;
  };
  /**
   * 允许 AI 在群里判断话题涉及隐私/尴尬/敏感时，把回复改为私聊发送给当事人（而非群里公开）。
   * 开启后，qq_send 对 private:<QQ> 目标跳过私聊监听名单限制，可向任意群成员发起私聊分流。默认 true。
   */
  allowPrivateRedirect?: boolean;
}


export const QQ_DEFAULTS: QQWorldConfig = {
  mode: 'reverse',
  // 默认关闭：qq_send 发 private:<QQ> 时一律查监听名单，群里任何人无法让 bot 私聊任意 QQ 号。
  // 仅当你确实需要 bot 主动私聊「非监听会话里的某个人」时再开（此时仍受监听/授权约束保护）。
  allowPrivateRedirect: false,
  wsUrl: 'ws://127.0.0.1:3001',
  // 反向监听默认只绑回环：绑 0.0.0.0 会让同网段任何机器都能连进来，
  // 拿到 bot 要发的消息、伪造事件，甚至借群管鉴权接口越权。要对外监听请显式改这一项。
  wsHost: '127.0.0.1',
  wsPort: 8080,
  wsPath: '/onebot/v11/ws',
  // 反向模式下留空会自动生成并持久化一个随机 token（见 world.ts 的 ensureReverseToken），
  // 不会退化成「无鉴权监听」。正向连接留空表示不校验。
  token: '',
  groups: [],
  pausedGroups: [],
  mentionOnlyGroups: [],
  privates: [],
  privateMode: 'whitelist',
  privateBlacklist: [],
  autoListenNewFriends: false,
  pausedPrivates: [],
  privateAggregationWindow: 0,
  receiveMode: 'hybrid',
  triggerKeywords: [],
  replyWake: false,
  alwaysDirectPrivate: false,
  groupPokeWake: false,
  ambiguousGroupPokeIsSelf: false,
  sendEndsTurn: true,
  directMemberEvents: false,
  historyBackfillLimit: 0,
  inputMinIntervalSec: 15,
  inputMaxMessagesPerWindow: 20,
  gapRecovery: {
    enabled: true,
    // 群聊补档超过 30 分钟视为“太久”：只进未读箱，不要求回复；私聊不受此限。
    groupStaleMinutes: 30,
    maxMessages: 120,
  },
  wakeWords: '',
  batchMaxMessages: 20,
  batchWindowMinutes: 10,
  batchFullDelayMinutes: 0,
  followAfterBatchReply: true,
  batchSilenceMinutes: 30,
  followWindowMinutes: 0,
  batchFollowWindowMinutes: 0,
  wakeContextMessages: 20,
  wakeLogFile: '',
  idleWakeMinutes: 30,
  wakeDebounceSeconds: 0,
  wakeDebounceMaxMessages: 6,
  maxSequenceGap: 8000,
  replyMaxGapSec: 600,
  maxMessageBytes: 1500,
  forwardExpandLimit: 20,
  forwardByMessageId: false,
  emojiDir: 'emoji',
  imageDir: 'images',
  fileDir: 'files',
  stickerPoolDir: '',
  stickerPoolChance: 35,
  stickerPoolForceTag: false,
  stickerPoolSoloEnabled: true,
  imageTransport: 'auto',
  deliverImageAttachments: true,
  splitReplyBySentence: true,
  atPosition: 'head',
  sentencesPerMessage: 1,
  splitByComma: false,
  splitCommaMinChars: 20,
  splitMinSentenceChars: 0,
  splitNoSplitChars: 0,
  splitForwardChars: 0,
  dropNoiseGroupText: false,
  autoVideoLink: false,
  videoLinkGroups: [],
  stickerPoolSeparate: true,
  stickerPoolMaxSide: 250,
  stickerPoolShrinkOnStart: false,
  sendIntervalMs: 600,
  sendIntervalByChars: false,
  sendIntervalCharsMin: 20,
  sendIntervalCharsMax: 200,
  sendIntervalMsMin: 3000,
  sendIntervalMsMax: 10000,
  vision: {
    enabled: false,
    // 开启辅助视觉后这三项必填：密钥只写名字，值放密钥库（部署 .env），由框架 secret() 读。
    // 主模型本身能看图时不必开本功能——图片已作为附件直达主模型。
    endpoint: '',
    apiKeySecret: '',
    model: '',
    maxConcurrent: 3,
    maxBytes: 8_000_000,
    timeoutMs: 30000,
    animationEnabled: true,
    animationMode: 'keyframes',
    animationFramesPerSheet: 6,
    animationMaxFrames: 60,
    videoEnabled: false,
    videoDir: 'videos',
    videoFrameIntervalSec: 1,
    videoMaxFrames: 12,
    videoSegmentSec: 8,
    videoMaxSegments: 12,
    videoAudioEnabled: true,
    videoMaxBytes: 64 * 1024 * 1024,
  },
  sticker: {
    enabled: true,
    captureMode: 'sticker',
    dir: '',
    addToQQFavorites: false,
  },
  proactive: {
    enabled: false,
    mode: 'private',
    tickSec: 45,
    warmupMin: 2,
    stableChancePerTick: 0.2,
    warmupChance: 0.7,
    privateCooldownSec: 1800,
    groupCooldownSec: 20,
    skipCooldownMin: 30,
    minGapMin: 30,
    unrepliedThreshold: 3,
    silentHours: 6,
    dailyQuota: 20,
    dedupWindow: 12,
    prompt: '',
    allowSkip: true,
    withNickname: true,
  },
  qzone: {
    enabled: false,
    postPrompt: '',
    allowSkip: true,
    postReminderEnabled: true,
    publicFeedEnabled: true,
    tickSec: 900,
    chancePerTick: 0.15,
    dailyQuota: 5,
    permission: 1,
    permissionUins: '',
    imageMode: 'none',
    autoReplyComments: {
      pollEnabled: false,
      pollIntervalSec: 180,
      enabled: false,
      dailyQuota: 20,
      cooldownSec: 30,
    },
    commentAction: 'auto',
  },
  groupSpeak: {
    enabled: true,
    maxPerWindow: 12,
    windowSec: 60,
  },
  antiLoop: {
    enabled: true,
    maxConsecutiveBotTurns: 5,
    idleToEndSec: 300,
  },
  timeShowSeconds: false,
  timezone: 'Asia/Shanghai',
  routine: {
    enabled: false,
    sleepStart: '23:00',
    sleepEnd: '07:30',
    lazyStart: '12:00',
    lazyEnd: '14:00',
    greetSleep: '时间不早啦，我先去睡一会儿，你们也别熬太狠~有事留言，我醒了回。',
    greetWake: '早呀，我醒啦，今天也要好好摸鱼。',
    greetLazy: '中午啦，我去扒口饭眯一眯，有事儿留言~',
  },
  reminder: {
    enabled: true,
  },
  selfName: '',
  voice: {
    enabled: false,
    provider: 'native',
    asr: true,
    tts: true,
    audioFallback: true,
    voiceBaseUrl: '',
    voiceApiKeySecret: 'VOICE_API_KEY',
    voiceVoice: '',
    voiceTtsModel: 'tts-1',
    voiceTimeout: 120,
    voiceExtraTts: '{}',
    voiceFileDir: 'voices',
    ttsFailure: 'stop',
    voxcpmUrl: 'http://127.0.0.1:8765',
    voxcpmVoiceDesc: '一个可爱的二次元萌妹，声音娇俏甜美软糯，语速轻快活泼，带点撒娇黏人的语气，像游戏里的吉祥物少女',
    voxcpmSpeed: 1.0,
    voxcpmTimesteps: 10,
    voxcpmSeed: 0,
  },
  // 语音识别（ASR）共享配置：语音收发（收语音）用同一套 ASR。默认 local + funasr。
  asr: {
    mode: 'local',
    localEngine: 'funasr',
    localModelPath: '',
    localVenv: '',
    localPort: 8778,
    cloudUrl: '',
    cloudApiKeySecret: 'ASR_API_KEY',
    cloudModel: 'glm-asr-2512',
    ffmpegPath: '',
    transcribeTimeout: 60000,
  },
  admin: {
    enabled: false,
    noticeAction: 'send_group_notice',
    allowlist: [],
    allowGroupAdmins: true,
    ownerOnly: false,
    protectOwner: true,
    protectAdmins: true,
    allowJoin: true,
    allowSelf: true,
    allowSelfKick: false,
    kickRejectRejoin: true,
  },
};

// 本扩展真正用到的密钥：反向 WS 鉴权 token（QQ_ACCESS_TOKEN）与语音服务密钥（VOICE_API_KEY）。
// 原先的 OPENROUTER_API_KEY / DEEPSEEK_API_KEY 已随第二模型移除而无处使用，删除。
export const QQ_SECRETS = ['QQ_ACCESS_TOKEN', 'VOICE_API_KEY'];

/** worlds.qq 配置段：业务参数 + 必需的 enabled 开关。 */
export type QQConfigSection = QQWorldConfig & WorldSection;

/**
 * 关键词统一取值：正常配置已是数组，但热更新/旧配置可能把 triggerKeywords
 * 直接写成字符串。这里按分隔符拆分，绝不能依赖对字符串做 ... 展开（会逐字变成单字唤醒词）。
 */
export function keywordList(cfg: Pick<QQWorldConfig, 'triggerKeywords' | 'wakeWords'>): string[] {
  const raw = cfg.triggerKeywords as unknown;
  const triggers = Array.isArray(raw) ? raw : String(raw ?? '').split(/[,，\r\n]+/);
  const wake = typeof cfg.wakeWords === 'string' ? cfg.wakeWords.split(/[\s,，、;；]+/) : [];
  return [...triggers, ...wake]
    .filter((s): s is string => typeof s === 'string')
    .map(s => s.trim())
    .filter(Boolean)
    .filter((s, i, all) => all.indexOf(s) === i);
}

export function qqDefaults(): QQConfigSection {
  return { ...QQ_DEFAULTS, enabled: false };
}

/** 控制台可编辑的连接/监听配置组（JSON Schema 形态）。 */
export const QQ_CONFIG_GROUP: ConfigGroup = {
  id: 'world:qqbot',
  owner: 'world:qqbot',
  schema: {
    type: 'object',
    title: 'QQ · 连接与监听',
    description: 'OneBot v11 / NapCat 连接参数与监听名单；连接类改动需重启生效。',
    properties: {
      'worlds.qqbot.mode': {
        type: 'string',
        title: '连接模式',
        enum: ['reverse', 'forward'],
        'x-hot': false,
        description: 'reverse=Cortico 开 WS 服务端等 NapCat 反向连（fat-fish 风格）；forward=Cortico 主动连 NapCat 的 wsUrl。',
      },
      'worlds.qqbot.timeShowSeconds': { type: 'boolean', title: '当前时间精确到秒', 'x-hot': true, description: '默认显示到分钟。开启后，注入对话的当前时间显示到秒。' },
      'worlds.qqbot.timezone': {
        type: 'string',
        title: '时区',
        'x-options': 'qq-timezone',
        'x-hot': true,
        description: '注入到提示词「现在时间」与事件时间戳的时区。填 UTC+8 这样的固定偏移，或 Asia/Shanghai 这样的时区名；默认中国 UTC+8。改完即时生效，无需重启。',
      },
      'worlds.qqbot.wsUrl': { type: 'string', title: '正向 WS 地址', 'x-hot': false, description: '仅当连接模式为 forward（正向）时使用：桌宠主动去连协议端，填协议端「设置正向服务器」里给的地址（默认 ws://127.0.0.1:3001）。' },
      'worlds.qqbot.wsHost': { type: 'string', title: '反向监听地址', 'x-hot': false, description: '默认 127.0.0.1，只允许本机接入。改成 0.0.0.0 会让同网段任何机器都能连上并伪造事件——若确需对外监听，必须同时设置下面的 OneBot Token，否则桌宠会拒绝启动。' },
      'worlds.qqbot.wsPort': { type: 'integer', title: '反向监听端口', minimum: 1, maximum: 65535, 'x-hot': false, description: '需与协议端「设置反向客户端」里填的端口一致（出厂默认 8080）。' },
      'worlds.qqbot.wsPath': { type: 'string', title: '反向监听路径', 'x-hot': false, description: '需与协议端「设置反向客户端」里填的路径一致，默认 /onebot/v11/ws。注意结尾的 /ws 不能少。' },
      'worlds.qqbot.token': { type: 'string', title: 'OneBot Token', 'x-hot': false, description: '【反向连接必填】桌宠启动时会自动生成一串随机 Token 并保存到 dataDir/reverse-token.txt（跨重启不变），就显示在下方输入框里。把它整串复制到协议端「设置反向客户端」的鉴权 Token，然后在协议端点「保存连接」，即可连上。仅当连接模式为 forward（正向）时，才改填协议端「设置正向服务器」里那个 Token。' },
      'worlds.qqbot.replyMaxGapSec': { type: 'integer', title: '可引用原消息的最长间隔（秒）', 'x-hot': true, minimum: 0, description: '默认 600 秒。0 表示不限制时间，仍只使用本次运行保存的最近 2000 条本地快照。' },
      'worlds.qqbot.mentionOnlyGroups': { type: 'string', title: '仅接收点名提醒的群', 'x-hot': true, description: '填写普通监听名单外的群号。仅接收 @机器人、正文包含唤醒关键词或戳机器人的文字提醒，不授权发言。主动查收和暂停期间忽略。留空关闭。' },
      'worlds.qqbot.groups': { type: 'string', title: '监听群', 'x-hot': true, description: '监听的群号，用空格或逗号分隔；空=不监听任何群（白名单模式，与私聊一致）。改完即时生效，不用重启。' },
      'worlds.qqbot.pausedGroups': { type: 'string', title: '暂停监听的群', 'x-hot': true, 'x-hidden': true, description: '已加入监听目录但暂时取消监听的群；由「连接与监听」页维护。' } as any,
      'worlds.qqbot.privates': { type: 'string', title: '监听私聊', 'x-hot': true, description: '监听的私聊对方 QQ 号，用空格或逗号分隔。改完即时生效，不用重启。' },
      'worlds.qqbot.privateMode': { type: 'string', enum: ['whitelist', 'blacklist'], title: '私聊监听模式', 'x-hot': true, description: '默认仅监听目录内的私聊。黑名单模式接收所有未被屏蔽或暂停的私聊，包括陌生人。' },
      'worlds.qqbot.privateBlacklist': { type: 'string', title: '私聊黑名单', 'x-hot': true, description: '用空格或逗号分隔 QQ 号。两种模式均禁止与这些号码收发私聊，私聊分流也不例外。' },
      'worlds.qqbot.autoListenNewFriends': { type: 'boolean', title: '新好友自动加入监听', 'x-hot': true, description: '收到 OneBot 的 friend_add 后将新好友加入目录并通知模型。不自动通过好友申请。默认关闭。' },
      'worlds.qqbot.pausedPrivates': { type: 'string', title: '暂停监听的私聊', 'x-hot': true, 'x-hidden': true, description: '已加入监听目录但暂时取消监听的私聊 QQ；由「连接与监听」页维护。' } as any,
      'worlds.qqbot.receiveMode': {
        type: 'string', title: '消息接收模式', enum: ['hybrid', 'batch', 'active', 'passive'], 'x-hot': false,
        description: 'hybrid=混合（默认），私聊、@自己、戳自己优先投递，其余主动查收。batch=批量投递，普通群消息按群积攒，满条或未满但群里安静一段时间后推送。唤醒时一次推完积压，重启后未读继续计时。active=主动查收，消息和空间评论只存未读箱，暂停随机主动闲聊和空间自动发帖或回复，明确设置的闹钟仍生效。passive=被动投递，消息自动投递。改完重启扩展。',
      },
      'worlds.qqbot.batchMaxMessages': {
        type: 'integer', title: '批量·未读上限（条）', minimum: 1, maximum: 200, 'x-hot': true,
        description: '每群积攒到此条数就触发批量投递，默认 20 条。等待投递期间若继续收到消息，按上限保留最新消息。',
      },
      'worlds.qqbot.batchFullDelayMinutes': {
        type: 'integer', title: '批量·满后延迟（分钟）', minimum: 0, maximum: 720, 'x-hot': true,
        description: '默认 0，满条后立即安排投递。设为正数时从首次攒满起等待指定分钟数，新消息不会重新计时。仍遵守群聊输入最小间隔。',
      },
      'worlds.qqbot.followAfterBatchReply': {
        type: 'boolean', title: '批量回复后临时接管', 'x-hot': true,
        description: '默认开启。模型看到批量消息并在本轮成功回复原群后，按「唤醒后临时接管」的时长跟进全群消息。时长为 0 时关闭。普通消息和继续回复均不延长接管时间。',
      },
      'worlds.qqbot.batchSilenceMinutes': {
        type: 'integer', title: '批量·未满沉默推送（分钟）', minimum: 1, maximum: 1440, 'x-hot': true,
        description: 'batch 模式专用：未读没有达到上限时，最后一条普通群消息后静默这么多分钟，就把当前积压合并推送一次。有新的普通消息会重新计时。默认 30。改完即时生效。',
      },
      'worlds.qqbot.followWindowMinutes': {
        type: 'integer', title: '唤醒后临时接管·固定分钟', minimum: 0, maximum: 720, 'x-hot': true,
        description: '默认 0 分钟，关闭临时接管。设为正数后，唤醒投递成功时开始跟进整个群，各群友的消息遵守防抖和群聊输入最小间隔。批量回复后的接管也用这个时长。普通消息和接话不会续期，新的明确唤醒可以重新计时。重启后窗口清零。',
      },
      'worlds.qqbot.batchFollowWindowMinutes': {
        type: 'integer', title: '批量推送后接管（分钟）', minimum: 0, maximum: 720, 'x-hot': true,
        description: '默认 0，关闭推送后接管。设为正数后，批量推送成功就跟进该群，即使模型没有回复。仍遵守防抖和群聊最小间隔。与唤醒、回复后的接管取较晚的结束时间。',
      },
      'worlds.qqbot.wakeContextMessages': {
        type: 'integer', title: '混合模式唤醒附带上下文条数（已废弃）', minimum: 0, maximum: 200, 'x-hot': true, 'x-hidden': true,
        description: '已废弃：当前 hybrid 普通消息不再带 delivery=batch，batch 唤醒又直接推完全部未读，本项已取不到可用的唤醒前情；实际历史补全由 historyBackfillLimit（唤醒时附带更早历史）负责。字段保留仅为兼容旧配置，后续版本删除，不要再使用。默认 20。',
      } as any,
      'worlds.qqbot.wakeLogFile': {
        type: 'string', title: '唤醒记录文件', 'x-hot': true,
        description: '唤醒与接管记录（JSONL，一行一条，可直接用记事本打开）：记录群号、投递类型和条数，不记录聊天正文或昵称。相对路径基于扩展数据目录（与 qqbot-inbox.json 同目录），也可填绝对路径，如 D:\\logs\\qq-wake.jsonl；留空=不记录。默认留空。改完即时生效。',
      },
      'worlds.qqbot.wakeDebounceSeconds': {
        type: 'integer', title: '防抖·每人等几秒', minimum: 0, maximum: 30, 'x-hot': true,
        description: '投递前先等这么多秒，看这个人还说不说第二、三句：说了就并进同一批，不说就把这几句合并成一条事件投出。防抖按发送者各自计时（A 的缓冲和 B 的缓冲互不影响，各投各的），目的是把一个人一口气说的话整合好再投，不会把两个人的话混成一条。唤醒消息和临时接管窗口内的普通消息都走这套防抖。0=关闭防抖（来一条投一条，完全实时）。默认 0（关闭）。改完即时生效。',
      },
      'worlds.qqbot.wakeDebounceMaxMessages': {
        type: 'integer', title: '防抖·封顶几条', minimum: 1, maximum: 50, 'x-hot': true,
        description: '同一个人的防抖缓冲里攒满这么多条就立刻合并投递，不等窗口到期（防止对方一口气刷几十条把投递无限推迟）。与「防抖·每人等几秒」谁先到算谁：超时或封顶都会立即把这一批作为独立事件投出。默认 6。改完即时生效。',
      },
      'worlds.qqbot.gapRecovery.enabled': {
        type: 'boolean', title: '断档补收', 'x-hot': true,
        description: '连接断开、协议端掉线或 QQ 漏推期间缺失的消息，重连时用 OneBot 历史接口（get_group_msg_history / get_friend_msg_history）补回来；运行中群消息序号跳档也会立即补。补回消息遵循当前接收模式；群聊超过「补档时限」的只进未读箱。需要协议端支持历史接口（SnowLuma 会从 QQ 服务器回源）。',
      },
      'worlds.qqbot.triggerKeywords': { type: 'string', title: '唤醒关键词（混合/批量）', 'x-hot': true, description: '用逗号或换行分隔，大小写不敏感，只匹配消息正文。混合与批量模式下命中即唤醒；主动/被动模式不生效（主动查收一律进未读箱）。留空关闭关键词唤醒。' },
      'worlds.qqbot.replyWake': { type: 'boolean', title: '引用自己时唤醒', 'x-hot': true, description: '混合模式下引用本扩展已记录的自发消息时实时投递。' },
      'worlds.qqbot.alwaysDirectPrivate': { type: 'boolean', title: '私聊始终直投（主动查收专属）', 'x-hot': true, description: '主动查收模式下，监听名单内的私聊消息、私聊通知及实时补收的私聊直接投递，不进未读箱。混合/批量本来就直投私聊、被动模式本来就全直投，所以这项只在主动查收下产生差异。过旧的群补收仍只进未读箱。' },
      'worlds.qqbot.ambiguousGroupPokeIsSelf': { type: 'boolean', title: '不明确的群戳按自戳处理', 'x-hot': true, description: '群戳缺少 sender_id 且目标与发起人相同时，默认沿用戳 bot 的处理。开启后按群友戳自己显示和投递。' },
      'worlds.qqbot.sendEndsTurn': { type: 'boolean', title: 'QQ 发送后结束本轮', 'x-hot': false, description: '默认开启。关闭后，bot 可用 qq_send 发进度消息，再继续当前任务。保存并重启后生效。' },
      'worlds.qqbot.groupPokeWake': { type: 'boolean', title: '群聊戳戳 bot 视为唤醒', 'x-hot': true, description: '开启后，群里戳 bot 自己按 @ 唤醒逻辑处理：按发送者防抖、一次推完当前 batch 积压与 notice、取消满计时，并按 followWindowMinutes 进入固定接管。默认关闭。' },
      'worlds.qqbot.directMemberEvents': { type: 'boolean', title: '群成员加入/退出直投', 'x-hot': true, description: '开启后，群成员加入/退出直接投递为 qq.member 事件；关闭时仍进入未读箱（active 模式同样适用本开关）。默认关闭。' },
      'worlds.qqbot.historyBackfillLimit': { type: 'integer', title: '唤醒时附带历史（混合专属）', minimum: 0, maximum: 50, 'x-hot': true, description: '混合模式专属：唤醒（或接管跟进）投递时，在正文前附带此前尚未投递的群聊正文，最多这么多条；0=关闭，建议 20。批量模式的定时推送永远不带，主动/被动模式也不带。inputMinIntervalSec>0 时按输入节流窗口取条数。' },
      'worlds.qqbot.inputMinIntervalSec': { type: 'integer', title: '群聊输入最小间隔(秒)', minimum: 0, maximum: 3600, 'x-hot': true, description: '同一群两次消息投递的最小间隔，默认 15 秒，0 关闭。首批无需等待，各群独立计时，私聊不受影响。' },
      'worlds.qqbot.inputMaxMessagesPerWindow': { type: 'integer', title: '输入窗口最多附带条数', minimum: 1, maximum: 50, 'x-hot': true, description: '开启输入节流时，单次投递最多含多少条消息（含最后一条触发消息）；更早内容保留在未读箱。' },
      'worlds.qqbot.gapRecovery.groupStaleMinutes': {
        type: 'integer', title: '群聊补档时限(分钟)', minimum: 1, maximum: 1440, 'x-hot': true,
        description: '补回的群消息距现在超过多少分钟就不唤醒、不要求回复（仅存入未读箱供 bot 自行查收）。默认 30 分钟。',
      },
      'worlds.qqbot.gapRecovery.maxMessages': {
        type: 'integer', title: '单会话最多补收', minimum: 1, maximum: 200, 'x-hot': true,
        description: '单个会话一次最多补多少条，防止长时间离线后一次灌爆上下文。默认 120 条。',
      },
      'worlds.qqbot.deliverImageAttachments': { type: 'boolean', title: '主模型识图', 'x-hot': true, description: '开启时把收到的图片直接作为附件喂给主模型（主模型需支持看图）。这是默认的看图路径；「辅助视觉」是另一条用独立 VLM 描述图片的路，两条同时开会重复花钱，主模型能看图时就留着这个、关掉辅助视觉。' },
      'worlds.qqbot.forwardExpandLimit': { type: 'integer', title: '合并转发最多展开条数', minimum: 1, maximum: 200, 'x-hot': true, description: '默认 20；超过上限时正文和元数据会明确提示未展开条数。' },
      'worlds.qqbot.emojiDir': { type: 'string', title: '表情包目录', 'x-hot': false, description: '本地表情包图片目录（相对部署数据目录或绝对路径），供发送 [表情包:文件名] 标记。' },
      'worlds.qqbot.imageDir': { type: 'string', title: '图片库目录', 'x-hot': false, description: '本地图片库目录（相对部署数据目录或绝对路径），与表情包目录分开，供发送 [图片:文件名] 标记。' },
      'worlds.qqbot.fileDir': { type: 'string', title: '文件库目录', 'x-hot': false, description: '收到的普通文件保存目录（相对部署数据目录或绝对路径），与表情包和图片库分开；默认 files。' },
      'worlds.qqbot.stickerPoolDir': { type: 'string', title: '表情池目录', 'x-hot': false, description: '随机附加表情用的图片池：填任意本地文件夹（绝对路径，如 D:\\YouuWorkspace\\表情包；或相对部署数据目录）。一级子目录名就是分类名（happy/sad/angry/confused…），子目录里的图片归该分类；直接放在池根目录的散图归入「随机」分类。回复正文写 [表情] 从全池随机抽、写 [表情:happy] 或 [表情:开心] 从指定分类抽。目录不存在会自动创建；目录为空时会自动铺好 18 个默认分类子目录（happy/sad/angry/surprised/confused/shy/like/sigh/sleep/fool/baka/cpu/meow/see/reply/morning/givemoney/color）和一份《如何添加表情.md》说明，你把图拖进对应分类即可；目录里已有内容则不会改动任何文件。留空=关闭表情池。' },
      'worlds.qqbot.stickerPoolChance': { type: 'integer', title: '表情池附加概率(%)', minimum: 0, maximum: 100, 'x-hot': true, description: '正文写了 [表情] / [表情:分类] 标记后，按这个百分比决定这次回复是否真的附一张图：命中才发图，没命中就只发文字（标记本身永远不会发出去）。所以可以让模型经常写标记、但不会每条都刷图。0=永不附图，100=必定附图。默认 35。' },
      'worlds.qqbot.stickerPoolForceTag': { type: 'boolean', title: '每条回复强制带表情标记', 'x-hot': true, description: '开启后提示词会要求模型在每条 QQ 回复里都带一个 [表情:分类] 标记（写在任意一句话里），真正是否附图仍由上面的「表情池附加概率」筛：命中才发图，没命中标记被删掉、只发文字。关闭则回到「想配图时才写标记」的自由模式。' },
      'worlds.qqbot.stickerPoolSoloEnabled': { type: 'boolean', title: '允许单发表情（只发一张图）', 'x-hot': true, description: '开启后模型可以整条回复只写一个 [表情:分类]（不带任何文字），这时跳过「表情池附加概率」、必定发一张图，用来只丢一个表情包回应。关掉则单发标记会被当成空正文、什么都不发（只剩文字时概率照常生效）。默认开启。' },
      'worlds.qqbot.imageTransport': { type: 'string', title: '图片发送方式', enum: ['auto', 'path', 'base64'], 'x-hot': false, description: 'auto=本机协议端用路径、远程协议端自动改用 base64；path=始终发送本地路径；base64=始终内联图片。远程 NapCat/SnowLuma 建议用 auto 或 base64。' },
      'worlds.qqbot.splitReplyBySentence': { type: 'boolean', title: '按句拆分发送', 'x-hot': true, description: '开启后回复按句标拆成多条消息（对齐 fat-fish）。' },
      'worlds.qqbot.forwardByMessageId': { type: 'boolean', title: '允许按消息 id 合并转发', 'x-hot': false, description: '开启后可使用 qq_forward_by_id 工具：把本 bot 已接收或已发出的多条消息，用 send_forward_msg 合成「一张合并转发卡片」发出（卡片由本 bot 发出，node 身份只能是 bot 自己；卡片内每条消息用文本标注原始发送者昵称+QQ号并保留原文内容，不伪造任何身份）。需要协议端支持 send_forward_msg 与 get_msg（NapCat/Lagrange/SnowLuma 等 OneBot v11 实现大多支持）。只能转发本 bot 见过的消息（message id 必须在本地记录内），无法转发从未见过的消息。' },
      'worlds.qqbot.sentencesPerMessage': { type: 'integer', title: '每条句数', minimum: 1, maximum: 10, 'x-hot': true },
      'worlds.qqbot.atPosition': { type: 'string', title: '@ 放置位置', enum: ['head', 'tail'], 'x-hot': true, description: 'head默认放在第一条开头；tail放在最后一条文字消息末尾。' },
      'worlds.qqbot.splitByComma': { type: 'boolean', title: '无句末标点时按逗号分句', 'x-hot': true, description: '仅在开启按句拆分、整段没有句末标点和换行且字数足够时尝试。默认关闭。' },
      'worlds.qqbot.splitCommaMinChars': { type: 'integer', title: '逗号分句起始字数', minimum: 1, maximum: 5000, 'x-hot': true, description: '不计标点和空白，默认 20 字。仍遵守短句合并、整段发送和合并转发设置。' },
      'worlds.qqbot.splitMinSentenceChars': { type: 'integer', title: '短句合并·字数内不单独成条', minimum: 0, maximum: 100, 'x-hot': true, description: '一句的「字数」（不计空白和标点）低于该值时，不单独发一条，直接并到相邻那条消息里，避免「太棒了！」「确实。」这种碎气泡。0=关闭。默认 0（关闭）。' },
      'worlds.qqbot.splitNoSplitChars': { type: 'integer', title: '超长整段·字数达到就不拆', minimum: 0, maximum: 5000, 'x-hot': true, description: '整段回复字数达到该值时放弃按句拆分，整段作为一条消息发出（仍是普通气泡，仍遵守单条字节上限）。0=关闭。默认 0（关闭）。应与下面的「转合并转发」同序：本项小于它。' },
      'worlds.qqbot.splitForwardChars': { type: 'integer', title: '转合并转发·字数达到就发卡片', minimum: 0, maximum: 20000, 'x-hot': true, description: '整段回复字数达到该值时，改用「合并转发」一张卡片发送（每 sentencesPerMessage 句一个节点）。协议端不支持 send_forward_msg 时自动回退成普通分段发送，不会丢内容。0=关闭。默认 0（关闭）。' },
      'worlds.qqbot.autoVideoLink': { type: 'boolean', title: '视频链接转视频文件', 'x-hot': true, description: '仅在有权下载并分享视频的监听群启用。无需 @，主动查收模式不发送。依赖 Python 和 yt-dlp，可选 FFmpeg；单个上限 60 MiB，默认关闭。' },
      'worlds.qqbot.videoLinkGroups': { type: 'string', title: '视频链接白名单群', 'x-hot': true, description: '只有这些群里的视频链接会被转成视频文件，用空格或逗号分隔；留空=所有监听群。' },
      'worlds.qqbot.dropNoiseGroupText': { type: 'boolean', title: '丢弃无内容群消息', 'x-hot': true, description: '开启后，群里「纯表情」「纯标点」「1~6 位纯数字」（666 / 1 / 2333）这类打卡消息既不回复、也不进上下文，省 token 也免刷屏。只作用于群聊；@ 自己、引用回复、带图片 / 语音 / 文件 / 视频 / 转发的消息一律放行。默认关闭。' },
      'worlds.qqbot.stickerPoolSeparate': { type: 'boolean', title: '表情单独发一条（先图后文）', 'x-hot': true, description: '开启后表情池命中的图不再塞进正文气泡，而是先单独发一条图片消息、再发文字（拆成多条时也是整张图在前）。关闭则图片和标记所在那句话放同一条消息里。默认开启。' },
      'worlds.qqbot.stickerPoolMaxSide': { type: 'integer', title: '表情图片最长边(px)', minimum: 0, maximum: 4096, 'x-hot': true, description: '表情池的图超过这个尺寸时，发送前用 ffmpeg 等比压到框内（例如 250 → 最长边 250px），压缩结果缓存在部署数据目录下的 data/sticker-shrink 里复用。0=不压缩，按原图发送。默认 250。' },
      'worlds.qqbot.stickerPoolShrinkOnStart': { type: 'boolean', title: '启动时压缩表情池', 'x-hot': false, description: '打开后，每次启动会把表情池目录里超过「表情图片最长边」的图**整体原地压一次**（等价于让 COO 调 qq_sticker_pool_shrink）。文件名与分类不变，压过的不会再压。适合一次性整理，整理完建议关掉。默认关。' },
      'worlds.qqbot.sendIntervalMs': { type: 'integer', title: '发送间隔(ms)', minimum: 0, maximum: 5000, 'x-hot': true, description: '逐条发送之间的固定间隔，0 表示不限速。开启下面的「按字数延长」后，本项被忽略。' },
      'worlds.qqbot.sendIntervalByChars': { type: 'boolean', title: '按字数延长发送间隔', 'x-hot': true, description: '开启后每条消息发完的等待时间按本条字数线性增长：字数 ≤「间隔起点·字数」时取最短间隔，≥「间隔终点·字数」时取最长间隔，中间按字数插值。模拟真人打字/阅读节奏。默认关闭。' },
      'worlds.qqbot.sendIntervalCharsMin': { type: 'integer', title: '间隔起点·字数', minimum: 0, maximum: 5000, 'x-hot': true, description: '字数不超过该值时，等待「最短间隔」。默认 20。' },
      'worlds.qqbot.sendIntervalCharsMax': { type: 'integer', title: '间隔终点·字数', minimum: 1, maximum: 20000, 'x-hot': true, description: '字数达到该值时，等待「最长间隔」；超过也不再增加。默认 200。' },
      'worlds.qqbot.sendIntervalMsMin': { type: 'integer', title: '最短间隔(ms)', minimum: 0, maximum: 60000, 'x-hot': true, description: '字数 ≤ 起点时的等待毫秒。默认 3000。' },
      'worlds.qqbot.sendIntervalMsMax': { type: 'integer', title: '最长间隔(ms)', minimum: 0, maximum: 60000, 'x-hot': true, description: '字数 ≥ 终点时的等待毫秒。默认 10000。' },
      'worlds.qqbot.vision.enabled': { type: 'boolean', title: '开启辅助视觉', 'x-hot': false, description: '用另一个 VLM 描述图片。主模型本身能看图时不必开（图片已作为附件直达主模型，见「主模型识图」）；仅当主模型不支持图片、或想用专门的视觉模型时才开。' },
            'worlds.qqbot.vision.endpoint': { type: 'string', title: '辅助视觉·模型地址', 'x-hot': false, description: 'VLM 的 OpenAI 兼容地址（如 https://api.deepseek.com/v1）。开启辅助视觉后必填。' },
      'worlds.qqbot.vision.apiKeySecret': { type: 'string', title: '辅助视觉·密钥名', 'x-hot': false, description: '密钥在密钥库（部署 .env）里的名字，如 DEEPSEEK_API_KEY；值由框架 secret() 读取，不写在本插件里。开启辅助视觉后必填。' },
'worlds.qqbot.vision.model': { type: 'string', title: 'VLM 模型', 'x-hot': false, description: '描述图片用的视觉模型名。开启辅助视觉后必填。' },
      'worlds.qqbot.vision.animationEnabled': { type: 'boolean', title: '动图理解', 'x-hot': true, description: '默认开启，主模型识图和辅助视觉均可使用。GIF 优先使用「语音收发」中指定的 FFmpeg，路径留空或解码失败时使用内置 sharp。动态 WebP 和 APNG 仍需 FFmpeg。' },
      'worlds.qqbot.vision.animationMode': { type: 'string', enum: ['keyframes', 'full'], title: '动图识别模式', 'x-hot': true, description: '关键帧模式保留首尾和变化明显的画面，生成一张拼图。完整模式按帧序生成多张拼图，可能增加视觉用量。' },
      'worlds.qqbot.vision.animationFramesPerSheet': { type: 'integer', minimum: 2, maximum: 12, title: '每张拼图最多帧数', 'x-hot': true, description: '范围 2～12，默认 6。关键帧模式下也是整张动图的抽帧数量上限，设为 2 时只看首尾。' },
      'worlds.qqbot.vision.animationMaxFrames': { type: 'integer', minimum: 2, maximum: 120, title: '完整模式帧数上限', 'x-hot': true, description: '范围 2～120，默认 60。超过上限时从整段选择关键帧，消息中注明实际抽帧数。' },
      'worlds.qqbot.vision.videoEnabled': { type: 'boolean', title: '视频理解', 'x-hot': false, description: '开启后自动下载收到的视频，使用 ASR 配置里的 ffmpeg 抽帧拼图；主模型支持图片时直接附图，否则尝试辅助视觉模型。' },
      'worlds.qqbot.vision.videoDir': { type: 'string', title: '视频文件目录', 'x-hot': false, description: '收到的视频保存目录（相对部署数据目录或绝对路径），默认 videos；只保存内容哈希文件名，不保存来源地址。' },
      'worlds.qqbot.vision.videoFrameIntervalSec': { type: 'number', title: '视频抽帧间隔(秒)', minimum: 0.1, maximum: 3600, 'x-hot': false, description: '视频理解时每隔多少秒取一帧，默认 1 秒一帧。' },
      'worlds.qqbot.vision.videoMaxFrames': { type: 'integer', title: '每窗最多抽帧数', minimum: 1, maximum: 36, 'x-hot': false, description: '每个时间窗抽取的帧会拼成一张图发给主模型或辅助视觉，默认最多 12 帧。' },
      'worlds.qqbot.vision.videoSegmentSec': { type: 'number', title: '视频时间窗(秒)', minimum: 1, maximum: 60, 'x-hot': false, description: '按时间窗分批理解视频，默认每 8 秒拼一张图并配一段声音转写。' },
      'worlds.qqbot.vision.videoMaxSegments': { type: 'integer', title: '最多视频时间窗', minimum: 1, maximum: 24, 'x-hot': false, description: '从头到尾最多处理多少个时间窗，默认 12 个。' },
      'worlds.qqbot.vision.videoAudioEnabled': { type: 'boolean', title: '视频声音转写', 'x-hot': false, description: '把每个视频时间窗的声音送入当前 ASR 配置，按时间范围作为文字交给主模型。' },
      'worlds.qqbot.vision.videoMaxBytes': { type: 'integer', title: '视频大小上限(字节)', minimum: 1048576, maximum: 67108864, 'x-hot': false, description: '单个视频下载上限，默认 64 MiB；超过上限会静默跳过视觉处理。' },
      'worlds.qqbot.sticker.enabled': { type: 'boolean', title: '自动收藏表情包', 'x-hot': false, description: '开启后自动下载消息里的表情包并标注情感/用处、内容去重。' },
      'worlds.qqbot.sticker.captureMode': {
        type: 'string',
        title: '采集范围',
        enum: ['sticker', 'allImages'],
        'x-hot': false,
        description: 'sticker=仅 OneBot 表情包段；allImages=所有图片都当表情候选收藏。',
      },
      'worlds.qqbot.sticker.addToQQFavorites': { type: 'boolean', title: '同步到 QQ 收藏表情', 'x-hot': true, description: '开启后，bot 每收藏一张表情包都会同时加入登录账号的 QQ「收藏表情」（custom face），你能在 QQ 客户端里直接看到/使用。依赖协议端支持 add_custom_face（如 SnowLuma）；不支持时自动降级（仍存盘，但不进 QQ）。注意 QQ 收藏表情有数量上限，超出会失败（可用 qq_sticker_to_favorites 的结果看到哪些没加进去）。' },
      'worlds.qqbot.proactive.enabled': { type: 'boolean', title: '主动说话调度器', 'x-hot': false, description: '开启后后台按状态机向监听会话主动冒泡闲聊（移植自 fat-fish ProactiveSpeaker）。' },
      'worlds.qqbot.proactive.mode': {
        type: 'string',
        title: '主动范围',
        enum: ['private', 'group', 'both'],
        'x-hot': true,
        description: 'private=仅私聊；group=仅群；both=都主动。',
      },
      'worlds.qqbot.proactive.dailyQuota': { type: 'integer', title: '每日上限', minimum: 0, maximum: 200, 'x-hot': true, description: '每日主动消息条数上限（0=不限）。' },
      'worlds.qqbot.proactive.privateCooldownSec': { type: 'integer', title: '私聊冷却（秒）', minimum: 0, 'x-hot': true, description: '默认 1800 秒。每次私聊收发或主动提醒后，该会话在冷却期内不会再触发自动提醒。' },
      'worlds.qqbot.proactive.groupCooldownSec': { type: 'integer', title: '群聊冷却（秒）', minimum: 0, 'x-hot': true, description: '同一群两次主动提醒的最短间隔，默认 20 秒。另受群内发言间隔限制。' },
      'worlds.qqbot.proactive.skipCooldownMin': { type: 'integer', title: '跳过后等待（分钟）', minimum: 0, maximum: 1440, 'x-hot': true, description: '自动提醒后本轮未发送时生效。默认依次等待 30、60、120、240 分钟，最多为初始值的 8 倍。与普通冷却取较长者。0 表示关闭额外等待。' },
      'worlds.qqbot.proactive.tickSec': { type: 'integer', title: '轮询间隔（秒）', minimum: 5, maximum: 86400, 'x-hot': true, description: '后台检查是否需要主动聊天，默认每 45 秒一次。更改在下次检查后生效。' },
      'worlds.qqbot.proactive.warmupChance': { type: 'number', title: '首次提醒概率（0～1）', minimum: 0, maximum: 1, 'x-hot': true, description: '第一次主动提醒前，每轮检查的触发概率，默认 0.7。跳过后也会转入常规概率。' },
      'worlds.qqbot.proactive.stableChancePerTick': { type: 'number', title: '常规提醒概率（0～1）', minimum: 0, maximum: 1, 'x-hot': true, description: '首次提醒后，每轮检查的触发概率，默认 0.2 即 20%。0 表示停止后续自动提醒。' },
      'worlds.qqbot.proactive.minGapMin': { type: 'integer', title: '群内发言后多久可主动冒泡（分钟）', minimum: 0, 'x-hot': true, description: '从机器人在该群最近一次成功发言算起。间隔内跳过该群，不唤醒模型、不占主动配额。0 表示关闭此限制。' },
      'worlds.qqbot.qzone.enabled': { type: 'boolean', title: 'QQ空间动态', 'x-hot': false, description: '开启后可在 QQ 空间发动态、自动冒泡、回复评论。需重启生效。' },
      'worlds.qqbot.qzone.postPrompt': { type: 'string', title: '发说说提示词', 'x-hot': true, description: '自定义自动提醒时的选题和表达风格，留空使用内置提示。不影响手动发帖和评论。' },
      'worlds.qqbot.qzone.allowSkip': { type: 'boolean', title: '允许跳过发说说', 'x-hot': true, description: '收到定时发帖提醒时，允许模型在没有合适内容时不发说说。' },
      'worlds.qqbot.qzone.postReminderEnabled': { type: 'boolean', title: '提醒发说说', 'x-hot': true, description: '开启后按设定的间隔和概率提醒 bot 发空间动态。关闭后仍可手动发说说，评论回复由原设置控制。保存后立即生效。' },
      'worlds.qqbot.qzone.publicFeedEnabled': { type: 'boolean', title: '允许浏览空友爱看', 'x-hot': true, description: '允许 AI 浏览空友爱看的推荐和评论，以及点赞、推和转发。关闭后仍可查看好友动态、发普通说说。保存后立即生效。' },
      'worlds.qqbot.qzone.dailyQuota': { type: 'integer', title: '每日自动动态上限', minimum: 0, maximum: 50, 'x-hot': true, description: '后台自动发动态的每日条数上限（0=不限）。' },
      'worlds.qqbot.qzone.permission': { type: 'integer', title: '动态可见权限', minimum: 1, maximum: 128, 'x-hot': true, description: 'ugc_right：1=公开（默认）/4=好友/16=指定人/64=仅自己/128=黑名单（值随 NapCat/SnowLuma 版本）。' },
      'worlds.qqbot.qzone.permissionUins': { type: 'string', title: '指定人/黑名单 QQ 号', 'x-hot': true, description: '仅“指定人/黑名单”生效；多个 QQ 号用逗号、空格或换行分隔。' },
      'worlds.qqbot.qzone.imageMode': { type: 'string', title: '自动附图', enum: ['none', 'recent'], 'x-hot': true, description: '未指定 images 时生效：none=不附图，recent=使用最近 QQ 图片。显式 images 支持公开链接、base64 和库内图片/表情包标记（不支持任意本机路径）。' },
      'worlds.qqbot.qzone.autoReplyComments.pollEnabled': { type: 'boolean', title: '轮询自己空间的新评论', 'x-hot': false, description: '协议端不上报评论时使用。首次静默记录最近 5 条说说的一级评论，之后按接收模式处理。自动回复需另开，重启生效。' },
      'worlds.qqbot.qzone.autoReplyComments.pollIntervalSec': { type: 'integer', minimum: 60, maximum: 86400, title: '空间评论轮询间隔（秒）', 'x-hot': false, description: '默认 180 秒。重启生效。' },
      'worlds.qqbot.qzone.autoReplyComments.enabled': { type: 'boolean', title: '自动回复空间评论', 'x-hot': false, description: '收到空间评论时自动生成并回复。需重启生效。' },
      'worlds.qqbot.qzone.commentAction': { type: 'string', title: '评论回复 action', 'x-hot': true, description: '回复评论用的 OneBot action（NapCat/SnowLuma 为 `comment_qzone`；不同版本可能不同，留 `auto` 即用内置默认值）。' },
      'worlds.qqbot.proactive.prompt': { type: 'string', title: '主动聊天提示词', 'x-hot': true, description: '自定义主动聊天的选题和表达风格，留空使用内置提示。目标和发送方式自动附加。' },
      'worlds.qqbot.proactive.allowSkip': { type: 'boolean', title: '允许跳过主动聊天', 'x-hot': true, description: '自动提醒时允许模型判断是否适合开口。跳过不占用发送配额，仍遵守提醒冷却。手动触发不受影响。' },
      'worlds.qqbot.proactive.withNickname': { type: 'boolean', title: '主动说话带昵称/称呼', 'x-hot': true, description: '开启时主动消息会称呼对方昵称；关闭后不称呼对方具体名字，直接用「你」即可。改完即时生效。' },
      'worlds.qqbot.groupSpeak.enabled': { type: 'boolean', title: '群聊发言限速', 'x-hot': true, description: '开启后限制每个群在单位窗口内被 bot 发出的消息总量，防止刷屏/死循环灌水。' },
      'worlds.qqbot.groupSpeak.maxPerWindow': { type: 'integer', title: '窗口内最大条数', minimum: 1, maximum: 200, 'x-hot': true, description: '滑动窗口内允许发出的群消息上限（含主动与回复）。' },
      'worlds.qqbot.groupSpeak.windowSec': { type: 'integer', title: '窗口长度(秒)', minimum: 1, maximum: 3600, 'x-hot': true, description: '限速滑动窗口长度。' },
      'worlds.qqbot.antiLoop.enabled': { type: 'boolean', title: '话题自动结束', 'x-hot': true, description: '开启后统计单会话 bot 连续发言次数与对方静默时长，超限自动收尾，避免话题死循环。' },
      'worlds.qqbot.antiLoop.maxConsecutiveBotTurns': { type: 'integer', title: '连续发言上限', minimum: 1, maximum: 50, 'x-hot': true, description: '单会话内 bot 连续发言达到该次数（对方发消息即清零），下次发言被拦截并提示收尾。' },
      'worlds.qqbot.antiLoop.idleToEndSec': { type: 'integer', title: '对方静默收尾(秒)', minimum: 0, maximum: 86400, 'x-hot': true, description: '对方静默超过该秒数且 bot 已发过言则自动收尾；0=关闭该规则。' },
      'worlds.qqbot.routine.enabled': { type: 'boolean', title: '作息功能', 'x-hot': true, description: '开启后按真实时间切换「睡眠/午休/活跃」状态：睡眠段暂停主动冒泡并到点播报，午休段仅在语气里体现。改完即时生效。' },
      'worlds.qqbot.routine.sleepStart': { type: 'string', title: '睡眠开始(HH:MM)', 'x-hot': true, description: '进入睡眠时段的时间（24h，可早于 sleepEnd 形成跨午夜，如 23:00）。睡眠段内不主动冒泡，但仍能被动回复。' },
      'worlds.qqbot.routine.sleepEnd': { type: 'string', title: '睡眠结束(HH:MM)', 'x-hot': true, description: '离开睡眠时段的时间（24h）。离开时主动说「醒来」播报文案。' },
      'worlds.qqbot.routine.lazyStart': { type: 'string', title: '午休开始(HH:MM)', 'x-hot': true, description: '进入午休/打盹时段的时间；仅作为状态注入，不影响主动冒泡是否发出。' },
      'worlds.qqbot.routine.lazyEnd': { type: 'string', title: '午休结束(HH:MM)', 'x-hot': true, description: '离开午休时段的时间。' },
      'worlds.qqbot.routine.greetSleep': { type: 'string', title: '去睡播报(兜底)', 'x-hot': true, description: '进入睡眠段的兜底文案：正常播报由 LLM 现场生成（每次说法不固定），仅当生成失败才回退到这句。空=无兜底直接跳过。' },
      'worlds.qqbot.routine.greetWake': { type: 'string', title: '醒来播报(兜底)', 'x-hot': true, description: '离开睡眠段的兜底文案：正常由 LLM 生成，失败才回退。空=无兜底。' },
      'worlds.qqbot.routine.greetLazy': { type: 'string', title: '午休播报(兜底)', 'x-hot': true, description: '进入午休段的兜底文案：正常由 LLM 生成，失败才回退。空=无兜底。' },
      'worlds.qqbot.reminder.enabled': { type: 'boolean', title: '到点提醒', 'x-hot': true, description: '开启后，记下的定时提醒会在到点时自动发到对应会话；记录/查询/取消不受此开关影响（始终可用）。' },
      'worlds.qqbot.admin.enabled': { type: 'boolean', title: '群管理员能力', 'x-hot': true, description: '开启后可在群里执行管理员操作：群撤回 / @全体成员 / 发群通知 / 审核进群 / 给予群头衔 / 禁言（及全员禁言）/ 踢出群聊。需要 bot 是群管理员或群主，否则 QQ 会拒绝。qq_admin 工具始终可用（action 选子功能：recall/at_all/notice/join_*/title/ban/ban_all/kick），关闭则提示“功能未开启”。' },
      'worlds.qqbot.admin.allowlist': { type: 'string', title: '授权指挥官(QQ号,逗号分隔)', 'x-hot': true, description: '白名单：这些 QQ 号的人可在对话里命令 bot 执行管理员操作（撤消息/禁言等），不受群身份限制。多个用逗号分隔，如 123456,654321。留空=不单独授权任何人。' },
      'worlds.qqbot.admin.allowGroupAdmins': { type: 'boolean', title: '允许群管/群主指挥', 'x-hot': true, description: '为 true 时，群里的管理员/群主在对话里发话即可指挥 bot 执行管理操作。设为 false 则只有白名单里的人能指挥。' },
      'worlds.qqbot.admin.ownerOnly': { type: 'boolean', title: '仅群主可指挥', 'x-hot': true, description: '为 true 时，即便“允许群管指挥”开启，也只有群主（外加白名单）能命令 bot，普通管理员不行。' },
      'worlds.qqbot.admin.protectOwner': { type: 'boolean', title: '保护群主(禁撤/禁言)', 'x-hot': true, description: '为 true 时，任何人（含管理员）都不能用 bot 撤回/禁言群主。' },
      'worlds.qqbot.admin.protectAdmins': { type: 'boolean', title: '保护管理员(仅群主可动)', 'x-hot': true, description: '为 true 时，只有群主能用 bot 撤回/禁言另一名管理员。' },
      'worlds.qqbot.admin.allowJoin': { type: 'boolean', title: 'bot自动审加群', 'x-hot': true, description: '为 true 时 bot 可自行通过/拒绝加群请求（qq_admin（action=join_*） 可用）；为 false 则这两个工具返回“未开启自动审核”。' },
      'worlds.qqbot.admin.allowSelf': { type: 'boolean', title: 'AI可自主管理', 'x-hot': true, description: '为 true 时，bot（AI 本人）可自行判断并执行管理操作（撤回/禁言/公告等），无需某个人下令。为 false 则仅“授权指挥官”（白名单/群管/群主）能触发，普通成员无法让 bot 行动，但 bot 也不会在有人刚发言的会话里自主管理。群主/管理员始终受 protectOwner/protectAdmins 保护。注意：踢人（qq_admin 的 action=kick）不受此项放行，由“AI可自主踢人”单独控制。' },
      'worlds.qqbot.admin.allowSelfKick': { type: 'boolean', title: 'AI可自主踢人', 'x-hot': true, description: '为 true 时，bot 可自行判断把成员踢出群（无需人下令）。默认 false：踢人不可逆，只认“授权指挥官”（白名单/群管理员/群主）在对话里明确下令，普通成员与 AI 自主都不行。群主/管理员仍受 protectOwner/protectAdmins 保护。' },
      'worlds.qqbot.admin.kickRejectRejoin': { type: 'boolean', title: '踢人时拒绝再加群', 'x-hot': true, description: '为 true（默认）时，踢出群聊的同时附带“拒绝该用户再次加群”。为 false 则只踢出，对方仍可重新申请（能否进来取决于审核设置）。' },
      'worlds.qqbot.allowPrivateRedirect': { type: 'boolean', title: '允许私聊分流', 'x-hot': true, description: '为 true 时，群里若话题涉及隐私 / 尴尬 / 敏感，bot 可把回复改为私聊发送给当事人（而非群里公开）：qq_send 对 private:<QQ> 目标可向白名单以外的群成员私聊，黑名单和暂停仍生效。默认关闭：为 false 时只能在群里回复，无法私聊分流（private 目标仍须先经监听名单）。' },
      'worlds.qqbot.selfName': { type: 'string', title: '自称(第一人称)', 'x-hot': true, description: '主动说话调度器与作息状态文本里使用的自称。留空=回退到登录 QQ 昵称、再回退「我」；填了则强制用此值，换称呼零改码。' },
  },
  },
  };

/**
 * 接收与发送策略面板的配置键；与原面板共用配置，不维护第二套状态。
 */
export const QQ_PATCH_KEYS: string[] = [
  // 接收与唤醒
  'receiveMode',
  'triggerKeywords',
  'replyWake',
  'alwaysDirectPrivate',
  'groupPokeWake',
  'ambiguousGroupPokeIsSelf',
  'sendEndsTurn',
  'directMemberEvents',
  'historyBackfillLimit',
  'inputMinIntervalSec',
  'inputMaxMessagesPerWindow',
  'batchMaxMessages',
  'batchFullDelayMinutes',
  'followAfterBatchReply',
  'batchSilenceMinutes',
  'followWindowMinutes',
  'batchFollowWindowMinutes',
  'wakeContextMessages',
  'wakeDebounceSeconds',
  'wakeDebounceMaxMessages',
  'wakeLogFile',
  // 拆句与发送间隔
  'splitReplyBySentence',
  'atPosition',
  'sentencesPerMessage',
  'splitByComma',
  'splitCommaMinChars',
  'splitMinSentenceChars',
  'splitNoSplitChars',
  'splitForwardChars',
  'dropNoiseGroupText',
  'autoVideoLink',
  'videoLinkGroups',
  'sendIntervalMs',
  'sendIntervalByChars',
  'sendIntervalCharsMin',
  'sendIntervalCharsMax',
  'sendIntervalMsMin',
  'sendIntervalMsMax',
  // 表情池
  'stickerPoolDir',
  'stickerPoolChance',
  'stickerPoolForceTag',
  'stickerPoolSoloEnabled',
  'stickerPoolSeparate',
  'stickerPoolMaxSide',
  'stickerPoolShrinkOnStart',
];

  /** 语音收发配置分组：收语音转文字、发语音，两种实现可切。路径/模型均不写死，由下方各字段或环境变量决定。 */
  export const QQ_VOICE_GROUP: ConfigGroup = {
  id: 'world:qqbot-voice',
  owner: 'world:qqbot',
  schema: {
  type: 'object',
  title: 'QQ · 语音收发',
  description: '发语音(TTS)+收语音(ASR)。ASR（识别引擎）已统一到「语音识别（ASR 共享）」配置组，此处只管 TTS 与供应商选择。「实现方式」下拉选择供应商：native=OneBot 原生 tts（零依赖，开箱即用）；custom=用「模型网址+API Key」对接远程 OpenAI 兼容音频 TTS 服务（GLM/OpenAI/自建等）；local=对接本地/自建 TTS 模型（OpenAI 兼容，免 Key，慢推理可加超时，支持额外参数做声音克隆/设计，如 VoxCPM2 经 vLLM-Omni）；voxcpm=对接本地 VoxCPM2 TTS 服务（自有接口，GET /health + POST /tts 返回 WAV，免 Key）。是否发语音由主模型调用 qq_send 时的 voice 参数直接决定。改完需重启生效。',
  properties: {
  'worlds.qqbot.voice.enabled': { type: 'boolean', title: '启用语音', 'x-hot': true, description: '总开关：关闭则完全不处理语音（收按原方式、发只文字）。控制台「语音收发」面板可实时切换。' },
  'worlds.qqbot.voice.provider': {
    type: 'string', title: '实现方式', enum: voiceProviderIds(), 'x-hot': false,
    description: '语音供应商（实现方式）：下拉项由 voice.ts 注册的供应商动态生成。native=OneBot 原生 translate_record/tts（零依赖）；breeze=Breeze TTS（需基址、密钥变量和音色 ID）；custom=用配置页填写的模型网址+API Key 对接远程 OpenAI 兼容音频服务；local=本地/自建模型（免 API Key，慢推理可加超时，支持额外参数做声音克隆/设计，如 VoxCPM2 经 vLLM-Omni）；voxcpm=本地 VoxCPM2 TTS 服务（自有接口，音色用自然语言描述，免 API Key，收语音回退 native 识别）。新增供应商只需在 voice.ts 用 registerVoiceProvider 注册。',
  },
  'worlds.qqbot.voice.asr': { type: 'boolean', title: '收语音转文字', 'x-hot': false, description: '控制收到的语音消息是否转写。音频附件回退和视频音轨识别分别由各自设置控制。' },
  'worlds.qqbot.voice.tts': { type: 'boolean', title: '允许主模型发语音', 'x-hot': false, description: '允许通过 qq_send 合成语音或发送已有的 WAV。支持 emotion 的 local、custom 服务可用 voiceEmotion 指定整段情绪，或用 voiceEmotions 逐句选择情绪。' },
  'worlds.qqbot.voice.voiceFileDir': { type: 'string', title: '预制语音目录', 'x-hot': true, description: '仅允许读取此目录内的 WAV，最多 16 MiB。相对路径基于部署数据目录，默认 voices。可指定 GPT-SoVITS 的 out 目录，留空禁用本地文件。其他扩展提供的 WAV 附件不依赖该目录。' },
  'worlds.qqbot.voice.ttsFailure': {
    type: 'string', title: '语音发送失败时', enum: ['stop', 'text'], 'x-hot': true,
    description: '普通语音合成失败或被协议端明确拒绝后，默认停止并提示模型重写。选「回退文字」会发送原稿。若发送超时、语音已关闭或指定了文件或情绪，均不会自动补发。',
  },
  'worlds.qqbot.voice.audioFallback': { type: 'boolean', title: 'ASR 失败回退音频', 'x-hot': false, description: 'ASR 取不到文字时，把音频作为 blob 丢给多模态模型听（需模型支持 audio/wav）。' },
  'worlds.qqbot.voice.voiceBaseUrl': { type: 'string', title: '语音模型网址', 'x-hot': false, description: 'Breeze 填 /text-to-speech 前的基址（含服务所需版本路径）。custom / local 填OpenAI 兼容音频端点基址。远程如 https://open.bigmodel.cn/api/paas/v4 或 https://api.openai.com/v1；本地如 http://localhost:8000/v1（VoxCPM2 经 vLLM-Omni）。ASR 走 {网址}/audio/transcriptions，TTS 走 {网址}/audio/speech。' },
  'worlds.qqbot.voice.voiceApiKeySecret': { type: 'string', title: '语音 API Key 变量', 'x-hot': false, description: 'custom / breeze 的密钥变量名（密钥在控制台密钥库填写，默认 VOICE_API_KEY）。local 供应商免 API Key，留空即可。' },
  'worlds.qqbot.voice.voiceVoice': { type: 'string', title: '音色', 'x-hot': false, description: 'Breeze 必填 voice_id。其他供应商仅当所选模型支持音色时填写（如 tongtong）；留空使用服务商默认音色。' },
  'worlds.qqbot.voice.voiceTtsModel': { type: 'string', title: 'TTS 模型名', 'x-hot': false, description: '语音合成模型名（OpenAI 兼容 /audio/speech 用，缺省 tts-1；GLM 用 glm-tts；VoxCPM2 一般为 openbmb/VoxCPM2）。' },
  'worlds.qqbot.voice.voiceTimeout': { type: 'integer', title: 'TTS 请求超时(秒)', minimum: 1, maximum: 1800, 'x-hot': false, description: 'TTS 单次请求最长等待秒数（默认 120）。本地模型推理慢可调大，超时则回退。custom 与 local 共用。ASR 识别超时单独在「语音识别」配置组设置。' },
  'worlds.qqbot.voice.voiceExtraTts': { type: 'string', title: 'TTS 额外参数(JSON)', 'x-hot': false, description: '合并进 /audio/speech 请求体的额外 JSON，用于本地模型高级特性：如 VoxCPM2 声音克隆传 {"reference_audio":"<音频url或base64>"}, 或声音设计传 {"voice_design":"一个温柔的少年音"}。留空 {} 表示无。' },
  'worlds.qqbot.voice.voxcpmUrl': { type: 'string', title: 'VoxCPM 服务地址', 'x-hot': false, description: '选 voxcpm 供应商时必填：本地 VoxCPM2 TTS 服务基址，如 http://127.0.0.1:8765。服务暴露 GET /health（就绪返回 {"ready":true,"state":"ready"}）与 POST /tts（返回 48kHz WAV）。' },
  'worlds.qqbot.voice.voxcpmVoiceDesc': { type: 'string', title: 'VoxCPM 音色描述', 'x-hot': false, description: 'VoxCPM2 说话人音色（自然语言描述），如「温柔女声」「温柔御姐音」。' },
  'worlds.qqbot.voice.voxcpmSpeed': { type: 'number', title: 'VoxCPM 语速', minimum: 0.5, maximum: 2, 'x-hot': false, description: 'VoxCPM2 合成语速（0.5~2，默认 1.0）。' },
  'worlds.qqbot.voice.voxcpmTimesteps': { type: 'integer', title: 'VoxCPM 推理步数', minimum: 1, maximum: 50, 'x-hot': false, description: 'VoxCPM2 推理步数（越小越快越夸张，默认 10）。' },
  'worlds.qqbot.voice.voxcpmSeed': { type: 'integer', title: 'VoxCPM 随机种子', minimum: 0, maximum: 2147483647, 'x-hot': false, description: 'VoxCPM2 随机种子（0=随机，>0 固定音色/韵律可复现）。' },
  },
  },
  };



/** 语音识别（ASR）共享配置组：语音收发（收语音）用同一套识别引擎，只在此处配置一次。 */
export const QQ_ASR_GROUP: ConfigGroup = {
  id: 'world:qqbot-asr',
  owner: 'world:qqbot',
  schema: {
    type: 'object',
    title: '语音识别（ASR 共享）',
    description: '语音收发（收语音）用同一套识别引擎，只在此处配置一次。总开关是「语音收发」里的「收语音转文字」；开启后按 local/cloud 转写。默认 local + funasr（SenseVoiceSmall，中文更准，自动从 ModelScope 下载）；可切 228MB 的 sherpa-onnx 版（int8 量化，更省内存更快，已接入）——先在控制台「语音收发」的语音识别区点「下载」拉取模型，再切引擎。改完需重启生效。',
    properties: {
    'worlds.qqbot.asr.mode': {
      type: 'string', title: 'ASR 模式', enum: ['local', 'cloud', 'off'], 'x-hot': true,
      description: "'local'=本地侧车（默认 funasr，由扩展自动拉起）；'cloud'=远程 OpenAI 兼容转写端点。总开关见「语音收发」的「收语音转文字」；关闭后不再转写。",
    },
    'worlds.qqbot.asr.localEngine': {
      type: 'string', title: '本地 ASR 引擎', 'x-hot': true,
      description: 'funasr（默认，SenseVoiceSmall，自动从 ModelScope 下载）；sherpaOnnx（228MB int8 量化版，省内存更快，已支持）。sherpaOnnx 需先在控制台「语音收发」的语音识别区点「下载」（从 ModelScope xiaowangge/sherpa-onnx-sense-voice-small 取 model_q8.onnx + tokens.txt），或手动在 asr.localModelPath 指向含二者的目录。新增引擎只需在侧车 load_engine 加分支，无需改此处类型。',
    },
    'worlds.qqbot.asr.localModelPath': {
      type: 'string', title: '本地模型路径', 'x-hot': true,
      description: '本地 ASR 模型/权重目录绝对路径。funasr/sherpaOnnx 留空则默认 <扩展>/models/<模型名>（sherpaOnnx 默认 sherpa-onnx-sense-voice，需先下载）；填了则以指定目录优先。vosk/fasterWhisper 等需本地目录的引擎必须填。',
    },
    'worlds.qqbot.asr.localVenv': {
      type: 'string', title: '本地依赖 venv 路径', 'x-hot': true,
      description: '装了 ASR 依赖的虚拟环境目录绝对路径；空=自动探测 <扩展>/venv_vox。',
    },
    'worlds.qqbot.asr.localPort': {
      type: 'number', title: '本地侧车端口', 'x-hot': true,
      description: 'asr.mode=local 时由本扩展拉起 asr_sidecar.py 监听此端口（默认 8778）。',
    },
    'worlds.qqbot.asr.cloudUrl': {
      type: 'string', title: '云端 ASR 网址', 'x-hot': true,
      description: 'OpenAI 兼容转写端点基址（POST {url}/asr 或 /audio/transcriptions 收音频→{text}）。asr.mode=cloud 时填。',
    },
    'worlds.qqbot.asr.cloudApiKeySecret': {
      type: 'string', title: '云端 ASR 密钥变量名', 'x-hot': true,
      description: 'API Key 的环境变量名；实际密钥在控制台「密钥库」填写。留空=不带鉴权头（本地/免密服务）。',
    },
    'worlds.qqbot.asr.cloudModel': {
      type: 'string', title: '云端 ASR 模型名', 'x-hot': true,
      description: '智谱 GLM 用 glm-asr-2512；OpenAI 用 whisper-1。',
    },
    'worlds.qqbot.asr.ffmpegPath': {
      type: 'string', title: 'ffmpeg 路径', 'x-hot': false,
      description: '动图和视频抽帧、表情压缩、通用语音解码共用的 FFmpeg 路径。GIF 优先使用指定程序，留空或失败时用内置 sharp。其他功能留空时依次查找 PATH 和 node_modules/ffmpeg-static。Windows 可填写 ffmpeg.exe 的完整路径。QQ 的 SILK 语音由内置解码器处理。',
    },
    'worlds.qqbot.asr.transcribeTimeout': {
      type: 'integer', title: '识别超时(毫秒)', minimum: 1000, maximum: 600000, 'x-hot': false,
      description: '单次识别（ffmpeg 解码 + /asr 请求）最长等待毫秒数（默认 60000）。超时回退文字。',
    },
    },
  },
};

/**
 * 原地补全缺省值并保持对象身份：让 World 持有的 this.config 就是 ctx.cfg 的同一引用，
 * 这样控制台的 x-hot 配置改动（groups / privates / 发送节奏等）能即时对 World 生效，无需重启。
 */
/**
 * 把“空格/逗号分隔字符串”或“数字数组”统一成数字数组。控制台以字符串编辑，运行时以数组使用。
 *
 * **只收正整数**：群号与 QQ 号恒为正，`Number("")` 却得到 0（`isFinite(0)` 为真），所以
 * 「留空 = 不监听」会被解析成「监听 0 号」——面板清空后读回来永远是个 0，表现为“保存不了”。
 * （同文件的 `parseNumberSeq` 靠 `filter(Boolean)` 先滤空串，等效；这里额外拒掉 0/负数/小数。）
 */
export function toIds(raw: unknown): number[] {
  const ok = (n: number): boolean => Number.isInteger(n) && n > 0;
  if (Array.isArray(raw)) return raw.map(Number).filter(ok);
  if (typeof raw === 'string') return raw.split(/[\s,，]+/).map(Number).filter(ok);
  return [];
}

export function normalizeConfig(raw: QQConfigSection): QQWorldConfig {
  const c = raw as unknown as QQWorldConfig & Record<string, unknown>;
  for (const [k, v] of Object.entries(QQ_DEFAULTS)) {
    if (c[k] === undefined) c[k] = v;
  }
  c.groups = toIds(c.groups);
  c.pausedGroups = toIds(c.pausedGroups);
  c.mentionOnlyGroups = toIds(c.mentionOnlyGroups);
  c.privates = toIds(c.privates);
  if (c.privateMode !== 'blacklist') c.privateMode = 'whitelist';
  c.privateBlacklist = toIds(c.privateBlacklist);
  if (typeof c.autoListenNewFriends !== 'boolean') c.autoListenNewFriends = false;
  c.pausedPrivates = toIds(c.pausedPrivates);
  if (typeof c.privateAggregationWindow !== 'number') c.privateAggregationWindow = QQ_DEFAULTS.privateAggregationWindow;
  c.triggerKeywords = (Array.isArray(c.triggerKeywords) ? c.triggerKeywords : String(c.triggerKeywords ?? '').split(/[,，\r\n]+/))
    .filter((s): s is string => typeof s === 'string').map(s => s.trim()).filter(Boolean).slice(0, 50);
  if (typeof c.replyWake !== 'boolean') c.replyWake = QQ_DEFAULTS.replyWake;
  c.alwaysDirectPrivate = c.alwaysDirectPrivate === true;
  if (typeof c.groupPokeWake !== 'boolean') c.groupPokeWake = QQ_DEFAULTS.groupPokeWake;
  c.ambiguousGroupPokeIsSelf = c.ambiguousGroupPokeIsSelf === true;
  c.sendEndsTurn = c.sendEndsTurn !== false;
  if (typeof c.directMemberEvents !== 'boolean') c.directMemberEvents = QQ_DEFAULTS.directMemberEvents;
  c.historyBackfillLimit = typeof c.historyBackfillLimit === 'number' && Number.isFinite(c.historyBackfillLimit)
    ? Math.max(0, Math.min(50, Math.floor(c.historyBackfillLimit))) : QQ_DEFAULTS.historyBackfillLimit;
  c.inputMinIntervalSec = typeof c.inputMinIntervalSec === 'number' && Number.isFinite(c.inputMinIntervalSec)
    ? Math.max(0, Math.min(3600, c.inputMinIntervalSec)) : QQ_DEFAULTS.inputMinIntervalSec;
  c.inputMaxMessagesPerWindow = typeof c.inputMaxMessagesPerWindow === 'number' && Number.isFinite(c.inputMaxMessagesPerWindow)
    ? Math.max(1, Math.min(50, Math.floor(c.inputMaxMessagesPerWindow))) : 20;
  // gapRecovery 子对象原地合并，保持引用身份（x-hot 生效）
  const gr = (c.gapRecovery && typeof c.gapRecovery === 'object' ? c.gapRecovery : {}) as QQGapRecoveryConfig & Record<string, unknown>;
  c.gapRecovery = gr;
  Object.assign(gr, { ...QQ_DEFAULTS.gapRecovery, ...gr });
  if (typeof gr.enabled !== 'boolean') gr.enabled = QQ_DEFAULTS.gapRecovery.enabled;
  if (typeof gr.groupStaleMinutes !== 'number' || !Number.isFinite(gr.groupStaleMinutes) || gr.groupStaleMinutes < 0) {
    gr.groupStaleMinutes = QQ_DEFAULTS.gapRecovery.groupStaleMinutes;
  }
  if (typeof gr.maxMessages !== 'number' || !Number.isFinite(gr.maxMessages) || gr.maxMessages < 1) {
    gr.maxMessages = QQ_DEFAULTS.gapRecovery.maxMessages;
  }
  if (!['passive', 'active', 'hybrid', 'batch'].includes(c.receiveMode as string)) c.receiveMode = QQ_DEFAULTS.receiveMode;
  c.wakeWords = typeof c.wakeWords === 'string' ? c.wakeWords.slice(0, 200) : QQ_DEFAULTS.wakeWords;
  if (!Number.isInteger(c.batchMaxMessages) || c.batchMaxMessages < 1 || c.batchMaxMessages > 200) c.batchMaxMessages = QQ_DEFAULTS.batchMaxMessages;
  if (!Number.isInteger(c.batchWindowMinutes) || c.batchWindowMinutes < 1 || c.batchWindowMinutes > 720) c.batchWindowMinutes = QQ_DEFAULTS.batchWindowMinutes;
  if (!Number.isInteger(c.batchFullDelayMinutes) || c.batchFullDelayMinutes < 0 || c.batchFullDelayMinutes > 720) c.batchFullDelayMinutes = QQ_DEFAULTS.batchFullDelayMinutes;
  if (typeof c.followAfterBatchReply !== 'boolean') c.followAfterBatchReply = QQ_DEFAULTS.followAfterBatchReply;
  if (!Number.isInteger(c.batchSilenceMinutes) || c.batchSilenceMinutes < 1 || c.batchSilenceMinutes > 1440) c.batchSilenceMinutes = QQ_DEFAULTS.batchSilenceMinutes;
  if (!Number.isInteger(c.followWindowMinutes) || c.followWindowMinutes < 0 || c.followWindowMinutes > 720) c.followWindowMinutes = QQ_DEFAULTS.followWindowMinutes;
  if (!Number.isInteger(c.batchFollowWindowMinutes) || c.batchFollowWindowMinutes < 0 || c.batchFollowWindowMinutes > 720) c.batchFollowWindowMinutes = QQ_DEFAULTS.batchFollowWindowMinutes;
  if (!Number.isInteger(c.wakeContextMessages) || c.wakeContextMessages < 0 || c.wakeContextMessages > 200) c.wakeContextMessages = QQ_DEFAULTS.wakeContextMessages;
  c.wakeLogFile = typeof c.wakeLogFile === 'string' ? c.wakeLogFile.slice(0, 300) : QQ_DEFAULTS.wakeLogFile;
  if (!Number.isInteger(c.idleWakeMinutes) || c.idleWakeMinutes < 0 || c.idleWakeMinutes > 1440) c.idleWakeMinutes = QQ_DEFAULTS.idleWakeMinutes;
  if (!Number.isInteger(c.wakeDebounceSeconds) || c.wakeDebounceSeconds < 0 || c.wakeDebounceSeconds > 30) c.wakeDebounceSeconds = QQ_DEFAULTS.wakeDebounceSeconds;
  if (!Number.isInteger(c.wakeDebounceMaxMessages) || c.wakeDebounceMaxMessages < 1 || c.wakeDebounceMaxMessages > 50) c.wakeDebounceMaxMessages = QQ_DEFAULTS.wakeDebounceMaxMessages;
  if (typeof c.maxSequenceGap !== 'number') c.maxSequenceGap = QQ_DEFAULTS.maxSequenceGap;
  if (!Number.isSafeInteger(c.replyMaxGapSec) || c.replyMaxGapSec < 0) c.replyMaxGapSec = QQ_DEFAULTS.replyMaxGapSec;
  if (typeof c.maxMessageBytes !== 'number') c.maxMessageBytes = QQ_DEFAULTS.maxMessageBytes;
  c.forwardExpandLimit = typeof c.forwardExpandLimit === 'number' && Number.isFinite(c.forwardExpandLimit)
    ? Math.max(1, Math.min(200, Math.floor(c.forwardExpandLimit))) : QQ_DEFAULTS.forwardExpandLimit;
  if (typeof c.forwardByMessageId !== 'boolean') c.forwardByMessageId = QQ_DEFAULTS.forwardByMessageId;
  if (typeof c.splitReplyBySentence !== 'boolean') c.splitReplyBySentence = true;
  if (typeof c.dropNoiseGroupText !== 'boolean') c.dropNoiseGroupText = QQ_DEFAULTS.dropNoiseGroupText;
  c.autoVideoLink = c.autoVideoLink === true;
  // 保留无效的非空输入，避免把填错的白名单当作允许全部群。
  if (typeof c.videoLinkGroups !== 'string' && !Array.isArray(c.videoLinkGroups)) c.videoLinkGroups = [];
  if (typeof c.sentencesPerMessage !== 'number') c.sentencesPerMessage = 1;
  if (c.atPosition !== 'head' && c.atPosition !== 'tail') c.atPosition = 'head';
  if (typeof c.splitByComma !== 'boolean') c.splitByComma = QQ_DEFAULTS.splitByComma;
  if (!Number.isInteger(c.splitCommaMinChars) || c.splitCommaMinChars < 1 || c.splitCommaMinChars > 5000) c.splitCommaMinChars = QQ_DEFAULTS.splitCommaMinChars;
  if (!Number.isInteger(c.splitMinSentenceChars) || c.splitMinSentenceChars < 0 || c.splitMinSentenceChars > 100) c.splitMinSentenceChars = QQ_DEFAULTS.splitMinSentenceChars;
  if (!Number.isInteger(c.splitNoSplitChars) || c.splitNoSplitChars < 0 || c.splitNoSplitChars > 5000) c.splitNoSplitChars = QQ_DEFAULTS.splitNoSplitChars;
  if (!Number.isInteger(c.splitForwardChars) || c.splitForwardChars < 0 || c.splitForwardChars > 20000) c.splitForwardChars = QQ_DEFAULTS.splitForwardChars;
  if (typeof c.stickerPoolSeparate !== 'boolean') c.stickerPoolSeparate = QQ_DEFAULTS.stickerPoolSeparate;
  if (!Number.isInteger(c.stickerPoolMaxSide) || c.stickerPoolMaxSide < 0 || c.stickerPoolMaxSide > 4096) c.stickerPoolMaxSide = QQ_DEFAULTS.stickerPoolMaxSide;
  if (typeof c.stickerPoolShrinkOnStart !== 'boolean') c.stickerPoolShrinkOnStart = QQ_DEFAULTS.stickerPoolShrinkOnStart;
  if (typeof c.sendIntervalMs !== 'number') c.sendIntervalMs = QQ_DEFAULTS.sendIntervalMs;
  if (typeof c.sendIntervalByChars !== 'boolean') c.sendIntervalByChars = QQ_DEFAULTS.sendIntervalByChars;
  if (!Number.isInteger(c.sendIntervalCharsMin) || c.sendIntervalCharsMin < 0 || c.sendIntervalCharsMin > 5000) c.sendIntervalCharsMin = QQ_DEFAULTS.sendIntervalCharsMin;
  if (!Number.isInteger(c.sendIntervalCharsMax) || c.sendIntervalCharsMax < 1 || c.sendIntervalCharsMax > 20000) c.sendIntervalCharsMax = QQ_DEFAULTS.sendIntervalCharsMax;
  if (c.sendIntervalCharsMax <= c.sendIntervalCharsMin) c.sendIntervalCharsMax = Math.min(c.sendIntervalCharsMin + 1, 20000);
  if (!Number.isInteger(c.sendIntervalMsMin) || c.sendIntervalMsMin < 0 || c.sendIntervalMsMin > 60000) c.sendIntervalMsMin = QQ_DEFAULTS.sendIntervalMsMin;
  if (!Number.isInteger(c.sendIntervalMsMax) || c.sendIntervalMsMax < 0 || c.sendIntervalMsMax > 60000) c.sendIntervalMsMax = QQ_DEFAULTS.sendIntervalMsMax;
  if (typeof c.deliverImageAttachments !== 'boolean') c.deliverImageAttachments = QQ_DEFAULTS.deliverImageAttachments;
  if (typeof c.emojiDir !== 'string' || !c.emojiDir) c.emojiDir = QQ_DEFAULTS.emojiDir;
  if (typeof c.imageDir !== 'string' || !c.imageDir) c.imageDir = QQ_DEFAULTS.imageDir;
  if (typeof c.fileDir !== 'string' || !c.fileDir) c.fileDir = QQ_DEFAULTS.fileDir;
  if (typeof c.stickerPoolDir !== 'string') c.stickerPoolDir = QQ_DEFAULTS.stickerPoolDir;
  if (!Number.isInteger(c.stickerPoolChance) || c.stickerPoolChance < 0 || c.stickerPoolChance > 100) c.stickerPoolChance = QQ_DEFAULTS.stickerPoolChance;
  if (typeof c.stickerPoolForceTag !== 'boolean') c.stickerPoolForceTag = QQ_DEFAULTS.stickerPoolForceTag;
  if (typeof c.stickerPoolSoloEnabled !== 'boolean') c.stickerPoolSoloEnabled = QQ_DEFAULTS.stickerPoolSoloEnabled;
  if (c.imageTransport !== 'auto' && c.imageTransport !== 'path' && c.imageTransport !== 'base64') c.imageTransport = QQ_DEFAULTS.imageTransport;
  c.timeShowSeconds = c.timeShowSeconds === true;
  if (typeof c.timezone !== 'string' || !c.timezone) c.timezone = QQ_DEFAULTS.timezone;
  if (typeof c.mode !== 'string') c.mode = 'reverse';
  if (typeof c.token !== 'string') c.token = '';
  if (typeof c.wsUrl !== 'string') c.wsUrl = QQ_DEFAULTS.wsUrl;
  if (typeof c.wsHost !== 'string') c.wsHost = QQ_DEFAULTS.wsHost;
  if (typeof c.wsPort !== 'number') c.wsPort = QQ_DEFAULTS.wsPort;
  if (typeof c.wsPath !== 'string') c.wsPath = QQ_DEFAULTS.wsPath;
  // vision 子对象原地合并，保持引用身份（x-hot 生效）
  c.vision = c.vision ?? {};
  Object.assign(c.vision, { ...QQ_DEFAULTS.vision, ...(c.vision as object) });
  const vi = c.vision as Record<string, unknown>;
  if (typeof vi.enabled !== 'boolean') vi.enabled = false;
  if (typeof vi.endpoint !== 'string') vi.endpoint = '';
  if (typeof vi.apiKeySecret !== 'string') vi.apiKeySecret = '';
  if (typeof vi.model !== 'string') vi.model = '';
  if (typeof vi.maxConcurrent !== 'number' || vi.maxConcurrent < 1) vi.maxConcurrent = QQ_DEFAULTS.vision.maxConcurrent;
  if (typeof vi.maxBytes !== 'number' || vi.maxBytes < 1) vi.maxBytes = QQ_DEFAULTS.vision.maxBytes;
  if (typeof vi.timeoutMs !== 'number' || vi.timeoutMs < 1000) vi.timeoutMs = QQ_DEFAULTS.vision.timeoutMs;
  vi.animationEnabled = vi.animationEnabled == null ? QQ_DEFAULTS.vision.animationEnabled : vi.animationEnabled === true;
  if (vi.animationMode !== 'full') vi.animationMode = 'keyframes';
  for (const key of ['animationFramesPerSheet', 'animationMaxFrames'] as const) {
    const v = vi[key];
    if (typeof v !== 'number' || !Number.isInteger(v) || v < 2 || v > (key === 'animationFramesPerSheet' ? 12 : 120)) vi[key] = QQ_DEFAULTS.vision[key];
  }
  if (typeof vi.videoEnabled !== 'boolean') vi.videoEnabled = false;
  if (typeof vi.videoDir !== 'string' || !vi.videoDir) vi.videoDir = QQ_DEFAULTS.vision.videoDir;
  if (typeof vi.videoFrameIntervalSec !== 'number' || vi.videoFrameIntervalSec < 0.1) vi.videoFrameIntervalSec = QQ_DEFAULTS.vision.videoFrameIntervalSec;
  if (typeof vi.videoMaxFrames !== 'number' || vi.videoMaxFrames < 1) vi.videoMaxFrames = QQ_DEFAULTS.vision.videoMaxFrames;
  if (typeof vi.videoSegmentSec !== 'number' || vi.videoSegmentSec < 1) vi.videoSegmentSec = QQ_DEFAULTS.vision.videoSegmentSec;
  if (typeof vi.videoMaxSegments !== 'number' || vi.videoMaxSegments < 1) vi.videoMaxSegments = QQ_DEFAULTS.vision.videoMaxSegments;
  if (typeof vi.videoAudioEnabled !== 'boolean') vi.videoAudioEnabled = QQ_DEFAULTS.vision.videoAudioEnabled;
  if (typeof vi.videoMaxBytes !== 'number' || vi.videoMaxBytes < 1) vi.videoMaxBytes = QQ_DEFAULTS.vision.videoMaxBytes;
  // sticker 子对象原地合并
  c.sticker = c.sticker ?? {};
  Object.assign(c.sticker, { ...QQ_DEFAULTS.sticker, ...(c.sticker as object) });
  if (typeof c.sticker.enabled !== 'boolean') c.sticker.enabled = true;
  if (c.sticker.captureMode !== 'sticker' && c.sticker.captureMode !== 'allImages') c.sticker.captureMode = 'sticker';
  if (typeof c.sticker.dir !== 'string') c.sticker.dir = '';
  if (typeof c.sticker.addToQQFavorites !== 'boolean') c.sticker.addToQQFavorites = false;
  // proactive 子对象原地合并
  c.proactive = c.proactive ?? {};
  Object.assign(c.proactive, { ...QQ_DEFAULTS.proactive, ...(c.proactive as object) });
  const p = c.proactive as Record<string, unknown>;
  if (typeof p.enabled !== 'boolean') p.enabled = false;
  if (p.mode !== 'private' && p.mode !== 'group' && p.mode !== 'both') p.mode = 'private';
  if (typeof p.tickSec !== 'number' || !Number.isInteger(p.tickSec) || p.tickSec < 5 || p.tickSec > 86400) p.tickSec = QQ_DEFAULTS.proactive.tickSec;
  if (typeof p.warmupMin !== 'number') p.warmupMin = QQ_DEFAULTS.proactive.warmupMin;
  for (const key of ['warmupChance', 'stableChancePerTick'] as const) {
    const v = p[key];
    if (typeof v !== 'number' || !(v >= 0 && v <= 1)) p[key] = QQ_DEFAULTS.proactive[key];
  }
  for (const key of ['privateCooldownSec', 'groupCooldownSec', 'skipCooldownMin'] as const) {
    const v = p[key];
    if (typeof v !== 'number' || !Number.isSafeInteger(v) || v < 0 || (key === 'skipCooldownMin' && v > 1440)) p[key] = QQ_DEFAULTS.proactive[key];
  }
  if (typeof p.minGapMin !== 'number' || !Number.isSafeInteger(p.minGapMin) || p.minGapMin < 0) p.minGapMin = QQ_DEFAULTS.proactive.minGapMin;
  if (typeof p.unrepliedThreshold !== 'number') p.unrepliedThreshold = QQ_DEFAULTS.proactive.unrepliedThreshold;
  if (typeof p.silentHours !== 'number') p.silentHours = QQ_DEFAULTS.proactive.silentHours;
  if (typeof p.dailyQuota !== 'number') p.dailyQuota = QQ_DEFAULTS.proactive.dailyQuota;
  if (typeof p.dedupWindow !== 'number') p.dedupWindow = QQ_DEFAULTS.proactive.dedupWindow;
  if (typeof p.prompt !== 'string') p.prompt = '';
  if (typeof p.allowSkip !== 'boolean') p.allowSkip = true;
  if (typeof p.withNickname !== 'boolean') p.withNickname = QQ_DEFAULTS.proactive.withNickname;
  // qzone 子对象原地合并
  const q = c.qzone = c.qzone && typeof c.qzone === 'object'
    ? Object.assign(c.qzone, { ...QQ_DEFAULTS.qzone, ...c.qzone })
    : { ...QQ_DEFAULTS.qzone };
  if (typeof q.enabled !== 'boolean') q.enabled = false;
  if (typeof q.postPrompt !== 'string') q.postPrompt = '';
  if (typeof q.allowSkip !== 'boolean') q.allowSkip = true;
  if (typeof q.postReminderEnabled !== 'boolean') q.postReminderEnabled = QQ_DEFAULTS.qzone.postReminderEnabled;
  if (typeof q.publicFeedEnabled !== 'boolean') q.publicFeedEnabled = QQ_DEFAULTS.qzone.publicFeedEnabled;
  if (typeof q.tickSec !== 'number') q.tickSec = QQ_DEFAULTS.qzone.tickSec;
  if (typeof q.chancePerTick !== 'number') q.chancePerTick = QQ_DEFAULTS.qzone.chancePerTick;
  if (typeof q.dailyQuota !== 'number') q.dailyQuota = QQ_DEFAULTS.qzone.dailyQuota;
  // 无效值交给发帖校验，避免把受限权限悄悄改成公开。
  q.permission = Number(q.permission);
  if (typeof q.permissionUins !== 'string') q.permissionUins = '';
  if (q.imageMode !== 'none' && q.imageMode !== 'recent') q.imageMode = 'none' as const;
  if (!q.autoReplyComments || q.autoReplyComments === QQ_DEFAULTS.qzone.autoReplyComments) {
    q.autoReplyComments = { ...QQ_DEFAULTS.qzone.autoReplyComments };
  }
  const ar = q.autoReplyComments;
  Object.assign(ar, { ...QQ_DEFAULTS.qzone.autoReplyComments, ...ar });
  if (typeof ar.enabled !== 'boolean') ar.enabled = false;
  ar.pollEnabled = ar.pollEnabled === true;
  ar.pollIntervalSec = Number.isFinite(ar.pollIntervalSec) ? Math.max(60, Math.min(86400, Math.round(ar.pollIntervalSec))) : 180;
  if (typeof ar.dailyQuota !== 'number') ar.dailyQuota = QQ_DEFAULTS.qzone.autoReplyComments.dailyQuota;
  if (typeof ar.cooldownSec !== 'number') ar.cooldownSec = QQ_DEFAULTS.qzone.autoReplyComments.cooldownSec;
  if (typeof q.commentAction !== 'string' || !q.commentAction) q.commentAction = QQ_DEFAULTS.qzone.commentAction;
  // groupSpeak / antiLoop 子对象原地合并
  c.groupSpeak = c.groupSpeak ?? {};
  Object.assign(c.groupSpeak, { ...QQ_DEFAULTS.groupSpeak, ...(c.groupSpeak as object) });
  const gs = c.groupSpeak as Record<string, unknown>;
  if (typeof gs.enabled !== 'boolean') gs.enabled = true;
  if (typeof gs.maxPerWindow !== 'number' || (gs.maxPerWindow as number) < 1) gs.maxPerWindow = QQ_DEFAULTS.groupSpeak.maxPerWindow;
  if (typeof gs.windowSec !== 'number' || (gs.windowSec as number) < 1) gs.windowSec = QQ_DEFAULTS.groupSpeak.windowSec;
  c.antiLoop = c.antiLoop ?? {};
  Object.assign(c.antiLoop, { ...QQ_DEFAULTS.antiLoop, ...(c.antiLoop as object) });
  const al = c.antiLoop as Record<string, unknown>;
  if (typeof al.enabled !== 'boolean') al.enabled = true;
  if (typeof al.maxConsecutiveBotTurns !== 'number' || (al.maxConsecutiveBotTurns as number) < 1) al.maxConsecutiveBotTurns = QQ_DEFAULTS.antiLoop.maxConsecutiveBotTurns;
  if (typeof al.idleToEndSec !== 'number' || (al.idleToEndSec as number) < 0) al.idleToEndSec = QQ_DEFAULTS.antiLoop.idleToEndSec;
  // routine 子对象原地合并
  const rt = c.routine = c.routine && typeof c.routine === 'object'
    ? Object.assign(c.routine, { ...QQ_DEFAULTS.routine, ...c.routine })
    : { ...QQ_DEFAULTS.routine };
  if (typeof rt.enabled !== 'boolean') rt.enabled = false;
  if (typeof rt.sleepStart !== 'string' || !/^\d{1,2}:\d{2}$/.test(rt.sleepStart as string)) rt.sleepStart = QQ_DEFAULTS.routine.sleepStart;
  if (typeof rt.sleepEnd !== 'string' || !/^\d{1,2}:\d{2}$/.test(rt.sleepEnd as string)) rt.sleepEnd = QQ_DEFAULTS.routine.sleepEnd;
  if (typeof rt.lazyStart !== 'string' || !/^\d{1,2}:\d{2}$/.test(rt.lazyStart as string)) rt.lazyStart = QQ_DEFAULTS.routine.lazyStart;
  if (typeof rt.lazyEnd !== 'string' || !/^\d{1,2}:\d{2}$/.test(rt.lazyEnd as string)) rt.lazyEnd = QQ_DEFAULTS.routine.lazyEnd;
  if (typeof rt.greetSleep !== 'string') rt.greetSleep = QQ_DEFAULTS.routine.greetSleep;
  if (typeof rt.greetWake !== 'string') rt.greetWake = QQ_DEFAULTS.routine.greetWake;
  if (typeof rt.greetLazy !== 'string') rt.greetLazy = QQ_DEFAULTS.routine.greetLazy;
  // reminder 子对象原地合并
  const rm = c.reminder = c.reminder && typeof c.reminder === 'object'
    ? Object.assign(c.reminder, { ...QQ_DEFAULTS.reminder, ...c.reminder })
    : { ...QQ_DEFAULTS.reminder };
  if (typeof rm.enabled !== 'boolean') rm.enabled = true;
  // voice 子对象原地合并
  const vc = c.voice = c.voice && typeof c.voice === 'object'
    ? Object.assign(c.voice, { ...QQ_DEFAULTS.voice, ...c.voice })
    : { ...QQ_DEFAULTS.voice };
  if (typeof vc.enabled !== 'boolean') vc.enabled = false;
  if (!voiceProviderIds().includes(vc.provider as string)) vc.provider = 'native';
  if (typeof vc.asr !== 'boolean') vc.asr = true;
  if (typeof vc.tts !== 'boolean') vc.tts = true;
  if (typeof vc.audioFallback !== 'boolean') vc.audioFallback = true;
  if (vc.ttsFailure !== 'text') vc.ttsFailure = 'stop';
  if (typeof vc.voiceBaseUrl !== 'string') vc.voiceBaseUrl = QQ_DEFAULTS.voice.voiceBaseUrl;
  vc.voiceApiKeySecret = (typeof vc.voiceApiKeySecret === 'string' && vc.voiceApiKeySecret.trim()) || QQ_DEFAULTS.voice.voiceApiKeySecret;
  if (typeof vc.voiceVoice !== 'string') vc.voiceVoice = QQ_DEFAULTS.voice.voiceVoice;
  if (typeof vc.voiceTtsModel !== 'string' || !vc.voiceTtsModel) vc.voiceTtsModel = QQ_DEFAULTS.voice.voiceTtsModel;
  if (typeof vc.voiceTimeout !== 'number' || !(vc.voiceTimeout > 0)) vc.voiceTimeout = QQ_DEFAULTS.voice.voiceTimeout;
  if (typeof vc.voiceExtraTts !== 'string') vc.voiceExtraTts = QQ_DEFAULTS.voice.voiceExtraTts;
  vc.voiceFileDir = typeof vc.voiceFileDir === 'string' ? vc.voiceFileDir.trim() : QQ_DEFAULTS.voice.voiceFileDir;
  if (typeof vc.voxcpmUrl !== 'string' || !vc.voxcpmUrl) vc.voxcpmUrl = QQ_DEFAULTS.voice.voxcpmUrl;
  if (typeof vc.voxcpmVoiceDesc !== 'string' || !vc.voxcpmVoiceDesc) vc.voxcpmVoiceDesc = QQ_DEFAULTS.voice.voxcpmVoiceDesc;
  if (typeof vc.voxcpmSpeed !== 'number' || !(vc.voxcpmSpeed > 0)) vc.voxcpmSpeed = QQ_DEFAULTS.voice.voxcpmSpeed;
  if (typeof vc.voxcpmTimesteps !== 'number' || !(vc.voxcpmTimesteps > 0)) vc.voxcpmTimesteps = QQ_DEFAULTS.voice.voxcpmTimesteps;
  if (typeof vc.voxcpmSeed !== 'number' || vc.voxcpmSeed < 0) vc.voxcpmSeed = QQ_DEFAULTS.voice.voxcpmSeed;
  // asr 子对象原地合并（语音收发与语音通话共用的识别配置）
  const ac = c.asr = c.asr && typeof c.asr === 'object'
    ? Object.assign(c.asr, { ...QQ_DEFAULTS.asr, ...c.asr })
    : { ...QQ_DEFAULTS.asr };
  // 旧版 off 仍禁用共享 ASR 引擎（含视频）；语音消息继续遵守自己的收音与回退设置。
  if (!['off', 'cloud', 'local'].includes(ac.mode)) ac.mode = 'local';
  if (typeof ac.localEngine !== 'string' || !ac.localEngine) ac.localEngine = 'funasr';
  if (typeof ac.localModelPath !== 'string') ac.localModelPath = '';
  if (typeof ac.localVenv !== 'string') ac.localVenv = '';
  if (typeof ac.localPort !== 'number' || (ac.localPort as number) <= 0) ac.localPort = 8778;
  if (typeof ac.cloudUrl !== 'string') ac.cloudUrl = '';
  if (typeof ac.cloudApiKeySecret !== 'string') ac.cloudApiKeySecret = 'ASR_API_KEY';
  if (typeof ac.cloudModel !== 'string' || !(ac.cloudModel as string).trim()) ac.cloudModel = 'glm-asr-2512';
  if (typeof ac.ffmpegPath !== 'string') ac.ffmpegPath = '';
  if (typeof ac.transcribeTimeout !== 'number' || (ac.transcribeTimeout as number) < 1000) ac.transcribeTimeout = 60000;
  // admin 子对象原地合并：先摊平默认，再被用户配置覆盖（模式同 voice/routine）
  const adm = c.admin && typeof c.admin === 'object' ? (c.admin as Record<string, unknown>) : {};
  Object.assign(adm, { ...QQ_DEFAULTS.admin, ...adm });
  if (typeof adm.enabled !== 'boolean') adm.enabled = false;
  if (typeof adm.noticeAction !== 'string' || !adm.noticeAction) adm.noticeAction = QQ_DEFAULTS.admin.noticeAction;
  // allowlist 在控制台里是逗号分隔字符串，运行时统一规整成字符串数组
  if (typeof adm.allowlist === 'string') {
    adm.allowlist = adm.allowlist.split(',').map((s) => s.trim()).filter(Boolean);
  }
  if (!Array.isArray(adm.allowlist)) adm.allowlist = [];
  if (typeof adm.allowGroupAdmins !== 'boolean') adm.allowGroupAdmins = true;
  if (typeof adm.ownerOnly !== 'boolean') adm.ownerOnly = false;
  if (typeof adm.protectOwner !== 'boolean') adm.protectOwner = true;
  if (typeof adm.protectAdmins !== 'boolean') adm.protectAdmins = true;
  if (typeof adm.allowJoin !== 'boolean') adm.allowJoin = true;
  if (typeof adm.allowSelf !== 'boolean') adm.allowSelf = true;
  if (typeof adm.allowSelfKick !== 'boolean') adm.allowSelfKick = false;
  if (typeof adm.kickRejectRejoin !== 'boolean') adm.kickRejectRejoin = true;
  c.admin = adm as QQWorldConfig['admin'];
  if (typeof c.allowPrivateRedirect !== 'boolean') c.allowPrivateRedirect = false; // 默认关闭：private 目标须先经监听名单
  return c;
}

export function parseNumberSeq(v: unknown): number[] {
  if (Array.isArray(v)) return v.map((x) => Number(x)).filter((x) => Number.isFinite(x));
  if (typeof v === 'string') {
    return v
      .split(/[\s,;]+/)
      .map((s) => s.trim())
      .filter(Boolean)
      .map((s) => Number(s))
      .filter((n) => Number.isFinite(n));
  }
  return [];
}

/**
 * 常见国家/地区时区预设。value 为 IANA 时区名（供 Intl 使用），
 * flag+country 用于控制台下拉展示。默认中国（UTC+8）。
 */
export interface TzPreset {
  flag: string;
  country: string;
  iana: string;
}

export const TZ_PRESETS: TzPreset[] = [
  { flag: '🇨🇳', country: '中国', iana: 'Asia/Shanghai' },
  { flag: '🇭🇰', country: '中国香港', iana: 'Asia/Hong_Kong' },
  { flag: '🇯🇵', country: '日本', iana: 'Asia/Tokyo' },
  { flag: '🇰🇷', country: '韩国', iana: 'Asia/Seoul' },
  { flag: '🇸🇬', country: '新加坡', iana: 'Asia/Singapore' },
  { flag: '🇮🇳', country: '印度', iana: 'Asia/Kolkata' },
  { flag: '🇦🇪', country: '阿联酋', iana: 'Asia/Dubai' },
  { flag: '🇷🇺', country: '俄罗斯', iana: 'Europe/Moscow' },
  { flag: '🇬🇧', country: '英国', iana: 'Europe/London' },
  { flag: '🇫🇷', country: '法国', iana: 'Europe/Paris' },
  { flag: '🇩🇪', country: '德国', iana: 'Europe/Berlin' },
  { flag: '🇺🇸', country: '美国东部', iana: 'America/New_York' },
  { flag: '🇺🇸', country: '美国西部', iana: 'America/Los_Angeles' },
  { flag: '🇧🇷', country: '巴西', iana: 'America/Sao_Paulo' },
  { flag: '🇦🇺', country: '澳大利亚', iana: 'Australia/Sydney' },
  { flag: '🇳🇿', country: '新西兰', iana: 'Pacific/Auckland' },
  { flag: '🌐', country: 'UTC（协调世界时）', iana: 'UTC' },
];

/** 默认时区：中国 UTC+8（与 QQ_DEFAULTS.timezone 一致）。 */
export const TZ_DEFAULT_IANA = 'Asia/Shanghai';

/**
 * 返回某 IANA 时区当前的 UTC 偏移标签，如 "UTC+8" / "UTC+5:30" / "UTC-4"。
 * 自动反映夏令时；非法时区返回空串。
 */
export function tzOffsetLabel(iana: string): string {
  try {
    const parts = new Intl.DateTimeFormat('en-US', { timeZone: iana, timeZoneName: 'shortOffset' })
      .formatToParts(new Date())
      .find((p) => p.type === 'timeZoneName');
    const raw = parts?.value ?? '';
    // raw 形如 "GMT+8" / "GMT+5:30" / "GMT"；去掉 "GMT" 前缀换成 "UTC"。
    return raw ? 'UTC' + raw.slice(3) : '';
  } catch {
    return '';
  }
}

/**
 * 给 x-options 下拉（kind='qq-timezone'）提供「国家 (UTC偏移)」友好选项。
 * 存储值仍为 IANA 名，供 Intl 直接使用。
 */
export function qqTimezoneOptions(): Array<{ value: string; label: string }> {
  return TZ_PRESETS.map((p) => ({
    value: p.iana,
    label: `${p.flag} ${p.country} (${tzOffsetLabel(p.iana)})`,
  }));
}
