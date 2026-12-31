# 更新日志

本文件记录 cortico-world-qq-final 每个版本的改动，供扩展市场的「更新说明」直接读取。

## 0.8.6

- 修复 Vertex AI 报告的 `qq_send` 参数缺少明确类型的问题。整段情绪用 `voiceEmotion`，逐句情绪用 `voiceEmotions`。扩展继续兼容旧数组和模型补入的空参数。
- 修复多条图片消息合并后难以区分附件归属的问题。主动查收按消息列出附件序号、名称和宿主返回的句柄。批量投递标注对应附件序号，图片未能下载或解码时在原消息旁说明原因。
- 动图理解默认开启，保留已保存的关闭设置。默认仍使用关键帧模式，不会自动开启辅助视觉服务。

## 0.8.5

- 开启「动图理解」后，GIF 优先使用「语音收发」中指定的 FFmpeg。指定程序不可用或抽帧失败时，自动改用内置的 `sharp` 解码。路径留空时先用 `sharp`，无需安装 FFmpeg 即可查看多帧 GIF。
- 聊天、引用、转发和辅助视觉重看都支持上述处理方式。Agent 和扩展页的动图诊断会注明实际使用的解码器和切换原因。
- 动态 WebP、APNG 和视频仍需 FFmpeg。动图理解开关保持默认关闭。

## 0.8.4

- 新增动图诊断。聊天、引用、转发和辅助视觉重看时，Agent 会收到与扩展页编号一致的处理结果，包括实际格式、帧数、拼图数量或只得到静图的原因。
- 在「感知与行动 → 辅助视觉 → 动图理解」下查看最近 20 条诊断。关闭动图理解也可查看。诊断记录只保存在内存里，不保留图片、聊天内容、下载地址或模型回复。
- 拼图提示明确说明单张图可以包含多个时间点，提醒模型按顺序逐格比较。

## 0.8.3

- 修复 #42。普通文字消息遇到空语音参数或引用占位值 0 时可以正常发送。真实语音请求和跨会话引用仍会校验。
- 修复 #43。私聊自动提醒默认冷却 30 分钟。连续跳过时延长等待，跳过不消耗发送配额。控制台可调轮询间隔、触发概率、私聊和群聊冷却及跳过后的等待时间。
- 改进动图理解。关键帧模式优先保留首尾和变化明显的画面。新增完整识别模式，按顺序将全部画面分成多张拼图。每张拼图的帧数和完整模式的帧数上限均可调整。超过上限会改选关键帧并注明实际帧数。

## 0.8.2

- 在「感知与行动 → 辅助视觉」新增「动图理解」开关，默认关闭，保存后立即生效。主模型能识图时可单独开启。
- 聊天、引用和合并转发中的 GIF、动态 WebP 和 APNG 可按顺序抽取最多 6 帧，拼成一张图交给模型。辅助视觉和主动重看也支持读取拼图。
- 复用「语音收发」中的 FFmpeg 路径，保留动图原件。抽帧失败时回退到静态预览。动态 WebP 需要 FFmpeg 支持 `webp_anim`。

## 0.8.1

- 更换 QQ 扩展图标。
- 修复普通语音失败后直接把原稿发到聊天的问题。默认停止并提示重写，可在「语音收发」选择回退文字。发送结果不明时不会自动补发。单独语音带引用或 @ 时会提示另发文字。
- 新增可选的逗号分句。默认关闭，开启后无句末标点和换行的长消息达到 20 字时尝试按逗号拆分，起始字数可调。
- 「连接与监听」新增私聊黑名单模式和新好友自动加入监听。默认沿用白名单，自动加入默认关闭。黑名单和暂停优先于私聊分流。
- 主动聊天、空间发帖可分别自定义提示词，默认允许模型跳过自动提醒。主动聊天成功发送后才计入配额。

## 0.8.0

这是 qq-final 在 npm 的第 100 个正式版本。感谢每一位反馈问题、提供补丁和参与测试的用户。

- 合入 Uesugikumo 的 PR #38，调整投递面板、接管与防抖设置。新增「推送接管」，默认关闭。可与「批量回复后临时接管」分别使用，窗口重叠时以较晚的截止时间为准。保留默认 15 秒的群聊最小投递间隔。
- 自动回传视频支持限定群白名单。下载前和回传前都会检查。时区显示保留半小时和 45 分钟偏移。
- `qq_send` 新增 `voiceFile`，可从预制语音目录或 Cortico 附件直接发送 WAV 语音条，无需重复合成。
- `qq_send` 新增 `voiceEmotion`。兼容的 local 和 custom 服务支持整段指定情绪，也可以按句指定。全局 TTS 配置保持不变。

## 0.7.3

- 群聊输入最小间隔默认 15 秒，每群独立计时。批量投递默认满条即投，可将「满后延迟」设为 0 到 720 分钟。已保存的间隔和延迟继续生效。
- 「接收与发送」的批量模式新增「批量回复后临时接管」，默认开启。模型在本轮成功回复原群后，按「唤醒后临时接管」设置的时长跟进全群消息。时长为 0 时关闭接管。普通消息和继续回复不会延长窗口。
- 已攒满的批次超出单次投递条数时，剩余消息按投递间隔继续发送。等待期间超过未读上限时，批量消息会提示已丢弃的条数。

## 0.7.2

- 合入 #37，改进群视频链接自动回传。B 站短链保留分 P，下载失败时可切换清晰度或使用同一分 P 的备用地址。已失效的短链会单独提示。
- 分离的音视频轨道通过 FFmpeg 合并。缺少音轨或合并失败时跳过回传，避免发送静音视频或残留文件。主下载和备用下载共用公开内容检查与 60 MiB 上限。
- Windows 跳过应用商店的 Python 占位程序，可用 `QQBOT_VIDEO_PYTHON` 指定装有 yt-dlp 的解释器。

## 0.7.1

- 控制台整合为「连接与监听」「接收与发送」「感知与行动」「事件与记录」四页。原有的反向 Token、批量名单、会话状态、语音状态、ASR 下载日志、时区名称和事件原文入口已移至对应页面。

## 0.7.0

- 整合 #35、#36 的新控制台、监听暂停、空间可见名单和群戳识别。模糊群戳默认沿用原识别规则，可在接收侧切换为自戳。
- 发送侧新增「QQ 发送后结束本轮」，默认开启。关闭并重启后可在 QQ 发消息后继续任务。
- 语音消息转写、音频附件回退与视频音轨识别分别遵守各自设置。指定人或黑名单中有无效 QQ 号时阻止发布。

## 0.6.63

- @全体成员后正文另起一行，保留已有换行。语音合成前清理表情标记和装饰符号，保留方括号正文、单位和数字范围。感谢 ashfsdd 提交 #32、#33。
- 新增可选的无内容群消息过滤，覆盖实时收取和断档补收，避免纯表情、标点和短数字进入历史或收件箱。感谢 ashfsdd 提交 #34。
- 新增空间评论轮询兜底，首次静默建立基线，与协议推送去重，沿用接收模式、冷却与每日上限（#29）。
- 新增群视频链接与分享卡片自动回传，需 Python 和 yt-dlp，FFmpeg 可选。限制站点、大小和频率，发送超时不重试（#31）。
- 三项新增开关均默认关闭。空间轮询设置需重启生效。

## 0.6.62

- 修复 `triggerKeywords` 热更新为字符串时被逐字展开成单字唤醒词的问题（例如 `小鲤鱼,@全体成员` 会命中「员」「成」）。关键词匹配统一走 `keywordList()`，按逗号/换行拆分并兼容旧配置；`wakeWords` 仍按自身分隔符处理。
- 新增「私聊始终直投」，默认关闭。开启后私聊消息、通知和实时窗口内的私聊补收直接投递；过旧补收仍只进入未读箱。
- 戳一戳文案全局区分“戳了自己”：群聊/私聊里发起者与被戳者相同则显示“戳了自己一下（被戳者=发起者本人）”，不再出现容易误解的 `X 戳了 X`。
- 新增 `groupPokeWake`（默认关）：群聊戳 bot 自己时按 @ 唤醒逻辑处理，复用发送者防抖、清 batch 积压、取消满计时和固定接管。
- 新增 `directMemberEvents`（默认关）：群成员加入/退出直接投递为 `qq.member`，关闭时仍进未读箱。

## 0.6.61

- 修复仅按编号评论好友动态时可能定位到自己空间的问题。最近一次动态列表可自动补全贴主；编号有歧义时会提示指定贴主。协议端同时提供 feed key 和说说 tid 时，使用说说 tid 查询详情和评论。
- 每群未读攒满后的等待起点随队列保存。溢出后重启，仍会按原定时间推送。

- batch 改为每群独立未读上限（`batchMaxMessages`，默认 20，满后丢最旧）：达到上限后固定等待 `batchFullDelayMinutes`（最低 7，默认 7）推送一次；未满时最后一条消息后静默 `batchSilenceMinutes`（默认 30）推送一次。满计时不会被新消息续期。
- batch 唤醒改为一次推完当前未读箱全部消息与 notice（文件/撤回/进退群/表情回应等），按时间顺序合并，并取消该群的后台满计时；唤醒仍保留发送者防抖。
- 废弃 `batchWindowMinutes`、`idleWakeMinutes`；batch 不再按“最老一条等 N 分钟”或“沉默后下一条消息唤醒”投递。
- 修复临时接管被普通群消息无限续期的问题：接管只在 @ / 唤醒关键词（以及开启后的引用唤醒）投递成功后启动，窗口固定为 `followWindowMinutes`；接管期内的普通消息仍然实时投递，但不再顺延窗口。沉默唤醒不再启动临时接管。
- 唤醒与 follow 按“发送者 + 投递类型”分组，避免接管中新的 @ 被同一发送者待投递的 follow 批次吞掉，确保新唤醒能重新计时。

## 0.6.60

- 「时间 → 当前时间精确到秒」默认关闭，`qq.now` 显示到分钟，同一分钟内的多次请求可复用相同的时间前缀。开启后立即恢复秒级显示。
- 精简默认 20 个 QQ 工具的说明，保留工具名称、顺序和参数结构。按完整工具定义计数，`o200k_base` 减少 2,285 token（35.4%），`cl100k_base` 减少 2,959 token（39.0%）。
- QQ 图片和动画表情按文件头识别 GIF、动画 WebP 和 APNG。普通消息、引用及合并转发可保留原始动图句柄，同时给主模型提供静态预览。
- 新增 Breeze 语音供应商，支持按音色 ID 同步合成 MP3。语音密钥变量名会去除首尾空格；读取失败时，日志会列出供应商和所查询的变量名。

## 0.6.59

- QQ 空间评论会传入好友动态作者。支持楼中楼的协议端可以指定父评论及作者。结果不明确时提示核对，避免重复发布。
- 引用在接收时绑定同账号、同会话的本地快照。原消息缺失、过期或编号冲突时明确提示。
- 唤醒关键词改为明文多行输入。可按群开启名单外的只读点名提醒。群限速覆盖并发发送、按编号转发和 @全体。首次主动唤醒后切换到稳定期概率。
- B 站卡片显示视频链接和分 P，缺少可用链接时提示按标题搜索。表情候选轮换全库，发送时标记为自定义表情。显式图片标记指向缺失、损坏或不支持的文件时停止发送并说明原因。
- 语音转写和音频附件共用 SILK 解码及 FFmpeg 配置，支持协议端通过 file 提供下载地址。修复 Windows 配置 PYTHONPATH 后本地识别服务可能无法启动的问题。
- 发布包附带 TypeScript 源码，继续从 dist 加载。自定义补丁建议通过 PR 提交，直接修改安装目录中的文件会在升级时被覆盖。

## 0.6.58

- 修复私聊中机器人自己的回戳回显可能再次唤醒模型或进入未读箱的问题。好友随后再次戳机器人时仍可正常接收。
- 修复群内刚回复就触发主动冒泡的问题（#25）。机器人在群里成功发言后，默认等待 30 分钟再在同一群主动冒泡。等待期间跳过该群，不唤醒模型、不扣主动配额。间隔按群记录并跨重启保留，可在「主动说话」设置中调整，设为 0 可关闭。

## 0.6.57

- 支持给机器人更换 QQ 头像。用户可以引用聊天图片并指定第几张，也可以从配置的 image 或 emoji 目录列出文件、按文件名选择。动图取首帧。
- 支持按用户指定的名字修改机器人自己的 QQ 昵称。协议端确认成功后，AI 的 QQ 身份信息同步显示新昵称。

## 0.6.56

- QQ 空间设置新增「允许 AI 浏览空友爱看」开关。默认开启，已有配置升级后沿用原有行为，保存后立即生效。
- 关闭后，AI 无法浏览推荐、读取推荐评论，也无法对推荐动态点赞、推或转发。正在读取的推荐内容不会交给 AI。普通说说与好友动态仍可使用。

## 0.6.55

- QQ 空间工具新增「空友爱看」。AI 可以浏览推荐、翻页、阅读动态和评论，给选中的动态点赞或「推」，也可以取消对应操作。
- 支持将原动态转发到机器人自己的 QQ 空间，并添加附言。刷新推荐后仍可操作先前选中的条目，切换账号后旧引用失效。可先查询当前账号的空友爱看入口，具体动作需要协议端支持。

## 0.6.54

- 合并转发卡片中的图片可随原发言交给主模型，也可通过辅助视觉生成描述。开启「视频理解」并配置 FFmpeg 后，卡片中的视频也可分段看图，启用 ASR 后可同时读取对应时间段的转写。
- 支持直接投递、批量接收和主动查收。每张卡片最多处理 6 张图片、2 个视频，附件合计最多 16 MiB。无法读取或超限的媒体会在原位置标注。

## 0.6.53

- 「QQ空间」新增「提醒 bot 发说说」开关，默认开启。关闭后立即停止新的自动发帖提醒，仍可手动发布，空间评论沿用现有回复设置。

## 0.6.52

- 基于 0.6.51 按功能迁移社区 dsh.11 提案，保留文件库同步、断档补收、长图附件、引用与 @ 位置的已有修复。
- 新增 batch 接收模式、会话临时接管、按发送者防抖、沉默唤醒与可选投递日志。缓冲随未读箱持久化，成功投递后才确认已读；重启可恢复，失败可重试。合并时完整处理每条消息的图片、文件、视频和转发，投递前重查监听、账号、模式及暂停状态。
- 新增随机表情池、分类别名、概率附图、单独发表情、尺寸缓存压缩与配置汇总面板；连续标记不再粘连正文，保留转义语法，远端协议端沿用图片传输配置。
- 正文 @昵称转换成 QQ 号；重名、查无此人或成员接口异常时保留普通文本，避免整条回复发送失败。
- 新增可选的短句合并、长文本合并转发和按字数发送间隔；保留字节上限与 @/引用，转发不支持时回退普通消息。空消息明确报失败。
- 接管、防抖、改变拆句的策略默认关闭；关键词沿用 triggerKeywords，兼容读取社区配置 wakeWords。感谢社区 dsh 分支作者提供实现与验证思路。

## 0.6.51

- 文件库在查询、发送和保存前同步外部索引修改，运行期间加入正确索引的本地文件立即可用。
- 保存时按字段合并外部编辑与本地待保存修改，保留新增条目并同步删除；同字段冲突时本地待保存值优先。
- 索引暂时损坏或写入未完成时保留内存资料并暂停写回；补回或移走实体文件后，可用列表即时更新。

- 采纳 PR #22，修复拆句丢失 @ 并读取机器人 Markdown 正文；增加 @ 首尾位置选项。
- 未读箱增加 clear 和 newest 取件，成功后报告跳过范围；历史查询明确本地已收录范围（#17、#18、#21）。
- 混合模式可配置关键词、引用自己唤醒和差集文字补齐；增加同群输入节流与合并条数上限，默认关闭这些可选行为（#12、#13、#19）。
- 图片附件统一 JPEG 编码并分段处理长图，下载超时覆盖完整正文并限制实际字节数；本地 QQ 收藏表情使用临时路径，失败回退 base64（#10、#20、PR #1 的下载部分）。
- 合并转发上限加入设置页，截断时显示总数与省略数（#24）。
- 采纳并修正 PR #23 的断档补收，遵循当前接收模式，检查停用及账号切换，避免旧补收游标覆盖新消息进度。

## 0.6.50

- 空间附图统一校验，支持图片库与表情包标记；无效附件不再被静默丢弃或替换为最近图片。
- 相对媒体目录改为按部署 dataDir 解析；逐条核对索引，从旧包目录恢复匹配的收藏，隐藏缺失项并保留标注。发送失败回执点名附件，日志列出查找目录，正文支持转义标记。

## 0.6.49

- 发送表情包同时支持收藏目录与原表情包目录；本地图片标记解析失败时整条不发，并在工具回执与日志中说明原因。
- 入站 QQ 消息正文显示原发送时间（ISO 8601，含时区）；聚合私聊逐条保留时间。
- 说明 npm 运行包与 GitHub 源码的区别；新增 qq_sticker 单张收藏/删除工具，与已有收藏统计及标注共用索引。

## 0.6.48

- 消息分句发送新增换行分隔，兼容 LF、CRLF 和 CR；连续空行不生成空消息，原有标点分句和关闭分句时的整段发送行为保持不变。

## 0.6.47

- 修复发布脚本将 silk-wasm 内联进 ESM 导致入口加载时报 Dynamic require 的问题；运行时依赖保留独立安装。
- 修复视频时间窗：先裁剪当前窗口再抽帧拼图，避免混入后续画面并造成音画时间标注错位；空 ffmpeg 候选列表同步使用 PATH 的 ffprobe。
- 视频接收兼容 file 字段中的公开下载地址；下载失败或未能提取画面/声音时明确提示。
- 文件接收在直链失败后按文件 ID 刷新并有限重试；修复多文件部分失败时编号错位及正文占位误替换，并纠正文件通知失败提示。

## 0.6.46

- 新增主动查收、被动投递、混合三种接收模式，默认混合模式；尚未设置此选项的旧配置也采用混合模式，保留用户已明确选择的模式。主动模式把聊天、@、戳一戳等存入本地未读箱，默认不启动查收定时提醒，减少频繁唤醒。
- 新增折叠工具 `qq_inbox`，支持查看积压、按会话和条数读取、预约/取消单次计数提醒。正文和媒体随工具结果返回，不产生额外唤醒；读取失败保留未完成条目。
- 未读箱按实例落盘，有容量/有效期限制；撤销监听和切换账号时隔离积压。主动模式暂停随机闲聊及空间自动发帖/回复，显式闹钟保留。

## 0.6.45

- 修复 0.6.44 引入的 ASR 侧车回归（用户 2026-10-31 反馈：uv 造的 venv 下 `resolveAsrPython()` 把 python 换成 base 后，子进程脱离 venv 的 `site-packages`，import 依赖失败、exit code 2，语音转写整条不可用）。
  - 根因：`resolveAsrPython()` 之前**无条件**把 venv 的 `Scripts/python.exe` 换成 `pyvenv.cfg` 里的 base。但 uv 造的 venv 其 `Scripts/python.exe` 本身就是**真解释器**（不 re-exec、不弹窗），换成 base 反而丢了 venv 的 `site-packages`；只有标准 `python -m venv` 生成的才是 launcher（会 re-exec 弹窗，才需要替换）。
  - 修复：`resolveAsrPython()` 仅在 venv 的 `python.exe` 文件很小（≤1MB，判定为 launcher）时才替换为 base；并在 spawn 子进程时显式补 `VIRTUAL_ENV` 与 `PYTHONPATH`（指向 venv 的 `Lib/site-packages`），确保即便替换成 base 真解释器也能找到依赖。弹窗修复（0.6.44 初衷）仍保留：launcher 会被解析、且 `detached` 已去除 + `CREATE_NO_WINDOW`。
- 修复空间/主动说话事件缺 `ts`（用户 2026-10-31 读源码反馈：缺 `ts` 会让 core `event-store` 按时间窗检索失准、分片边界变 NaN、消息行缺 `[HH:MM]`）。补三处：`qq.qzone.comment`（`src/qzone.ts`）、`qq.qzone.reply`/`qq.qzone.post`（world.ts 的 `requestLLM` 回调）、`qq.proactive`（world.ts 的 `requestSpeech` 回调）。顺带将 `QZonePoster.pushEvent` 参数类型由 `(e: unknown)=>void` 收紧为带 `ts` 的 `QZoneEventEnvelope`，以后漏字段编译期即报错（原 `as never` 绕过了类型检查才让这 bug 漏过）。
- 修复关机误报假 P0（用户 2026-10-31 反馈：QQ 未连接时，从托盘正常退出 Coopanion 每次都多一条 `[P0] 外部状态未确认结束:NapCat 连接`）。`shutdownVerification()` 未连接时原返回 `still-live`，现改为两种都 `verified-ended`（连着时 WS 会关、没连着本就无外部状态，都是干净结束），未连接时不再附加 `manualAction`。

## 0.6.44

- 修复 Windows 下「拉起 ASR 侧车每次弹黑框控制台」（用户 2026-10-30 反馈，截图复现：qq-final 自动拉 `asr_sidecar.py` 时弹出黑色 cmd 窗口）。
  - 根因：之前 spawn 虽设了 `windowsHide:true`，但 `asr.localVenv` 指向的 `Scripts/python.exe` 是 venv **launcher**（如 uv 生成，约 262KB），它会 re-exec 到 `pyvenv.cfg` 里的 base 真解释器；re-exec 新建的控制台窗口不在 Node `windowsHide` 的管辖范围（`windowsHide` 只作用于直接子进程），所以每次都弹。此外原 `detached:true` 在 Windows 会分配独立控制台，与 `windowsHide` 冲突且对 re-exec 无效。
  - 修复：`resolveAsrPython()` 把 launcher 解析成 `pyvenv.cfg` 指向的 base 真 `python.exe` 再 spawn，终点进程不再 re-exec，`windowsHide` 直接生效；去掉 `detached`、显式加 `CREATE_NO_WINDOW(0x08000000)`。`asr_sidecar.py` 本身用 `pythonw` + 日志文件，`asr_mode.py` 用 stdbuf，已规避二次弹窗。
- 顺带修复：自动拉起的侧车子进程此前**未透传任何代理变量**，走代理的部署里 funasr/sherpaOnnx 首次下载模型会卡死（用户反馈的次要问题）。现在 spawn env 在最小环境之外补充 `HTTPS_PROXY/HTTP_PROXY/https_proxy/http_proxy/NO_PROXY/no_proxy`（仍不含任何密钥，QQ_ACCESS_TOKEN / 各 API Key 不外泄）。
- 提示：若仍想彻底杜绝任何弹窗，可在控制台把「ASR 模式」设为 `cloud` 并填「云端 ASR 网址」（连你自己用 `pythonw`/计划任务静默常驻的侧车，本扩展不再 spawn 子进程）；或把 `asr.localVenv` 直接指向 base runtime 的 `python.exe`（真解释器，无 launcher）。

## 0.6.43

- 修复群监听白名单对 notice 类事件不生效（用户 2026-10-30 反馈：`groups` 已清空、群消息不再收，但群里的戳一戳仍会漏进来）。
  - 根因：普通消息在 `handleEvent` 里有 `isListened` 白名单检查，但 notice 事件（文件上传/撤回/进退群/戳一戳/表情回应）走独立的 `handleNotice` 入口，没有这道闸——群关了之后 poke 等事件照样推送。
  - 修复：`handleNotice` 入口统一补上白名单检查——带 `group_id` 的事件须在 `groups` 名单里，纯私聊事件（如好友戳一戳/好友撤回）须在 `privates` 名单里，否则直接丢弃。
  - 顺带修正：控制台「监听群」输入框占位符仍写着「留空=全部群」，与 0.6.41 的白名单语义相反，改为「留空=不监听任何群」（`console/client.ts` 已重新构建 `dist/console.js`）。

## 0.6.42

- 修复 `asr.mode=local` 下 QQ 语音 100% 无法识别（用户提交的 bug 报告：SILK 语音转文字不可用）。
  - 根因：QQ 语音真身是腾讯私有 **SILK_V3**（扩展名却常是 `.amr`），而 ffmpeg 全平台、全版本均无 SILK 解码器。原 `decodeToWav` 直接把下载到的字节丢给 ffmpeg，必返回 `Invalid data found`，识别服务 `/asr` 永远不会被调用；回退的 OneBot `translate_record` 在 NapCat 下又返回 `retcode=1404`（不支持），于是整条链无可用识别路径，用户只看到 `[语音]`。失败文案还误导用户去查 ffmpeg 路径。
  - 修复：新增依赖 `silk-wasm`（纯 WASM，零系统依赖，跨平台），在交给 ffmpeg **之前**先判 `#!SILK_V3` 魔数，命中即用内置解码转 16k 单声道 WAV，**彻底不依赖 ffmpeg**；只有真实 AMR/MP3 等非 SILK 格式才走 ffmpeg（保留该分支，不破坏既有能力）。
  - 文案/契约修正：失败日志改为按原因区分——`QQ 语音下载失败`/`SILK 语音解码失败（ffmpeg 也不支持 SILK_V3）`/`未配置 ffmpeg`，不再一条笼统的「请检查 ffmpeg 路径」；并移除进程级一次性 `ffmpegWarned` 开关（会导致后续每条语音静默丢弃），改为 60s 节流告警。
  - 文档同步：`README.md`（配置表、`asr.ffmpegPath` 说明、收语音段落、语音解码段落）与 `config.ts` 控制台字段/接口注释，删除「ffmpeg 可解 SILK」的错误表述，明确 QQ 语音由内置 silk-wasm 解码。

## 0.6.41

- 群监听改为白名单模式（用户 2026-10-30 要求）：此前 `groups` 留空=监听接入的全部群；现改为与私聊一致——`groups` 留空=**不监听任何群**，只有在 `groups` 里显式配置的群号才会被监听。
  - 改动点：`world.ts` 的 `isListened('group', id)` 去掉 `ids.length === 0 ||` 这一「空=全监听」分支。
  - 同步更新：控制台 `groups` 字段描述（`config.ts`）、`README.md` 特性表，明确「空=不监听任何群」。

## 0.6.40

- 修复戳一戳对象错乱（用户 2026-10-29 反馈：戳了 bot 一下，bot 却说「你戳了你一下」）。
  - 根因：NapCat 在「被戳的是 bot 自己」时，`notify(poke)` 事件的 `target_id` 会误回显成 `user_id`（两者相同），原代码直接拼 `${user_id} 戳了 ${target_id}` 得到 `X 戳了 X`，主模型据此误读成「用户戳了自己」。
  - 修复：以 bot 自身 QQ（`identity.selfId`）校正被戳方——`target_id` 缺失、等于 poker（误回显）或等于 bot 自身时，一律记为「被戳的是 bot 自己」，事件文案改为 `X 戳了你一下`；只有真有第三方被戳（群内 A 戳 B）时才显示 `X 戳了 Y`。

## 0.6.39

- 修复「一次只能说一句话」（用户 2026-10-28 反馈：桌宠每次只回一句、要对方回复才能接着说话）。
  - 根因：`qq_send` 自 0.2.3 起带 `endsTurn:true`（发完即结束本轮，模型无法在同轮补第二条）；而 ENV_PROMPT 从未告诉模型「把整段话写进同一次调用、由插件按句拆条」，模型于是习惯一次只写一句 → 每轮只出一个气泡。按句拆分机制本身没有坏（实例数据证实多段连发正常）。
  - 修复：`ENV_PROMPT.md` 与 `qq_send` 工具描述明确写入契约——想连说几句就把整段话（哪怕三五句）放进**同一次** `qq_send` 的 text，插件自动按句号/问号/感叹号/换行拆成多条逐条发出；不要一次只发一句，也不要试图连续调用（第一次调用后本轮即结束）。零成本恢复自然的连发多气泡体验。

## 0.6.38

- 修复控制台告警「未在 describe 中声明的事件：qq.proactive, qq.qzone.post」：代码实际发出了 5 个事件（qq.proactive、qq.qzone.post、qq.qzone.reply、qq.qzone.comment、qq.reminder）但 `src/definition.ts` 的 EVENTS 只声明了 9 个。`describe:extension` 只从 EVENTS 生成 describe.json，故这些事件未被声明、运行时每次 emit 都告警。现已在 EVENTS 补齐这 5 个事件并重新生成 describe.json（events 9→14）。

## 0.6.37

- 修复 `qq_view_image` 在辅助视觉（VLM）关闭时误导 agent 自我否定：旧报错「被动视觉未开启（config.vision.enabled=false），无法看图。」被 agent 读成「自己看不见图」，从而撤回本已正确的图片描述。新回执明确区分「本重描述工具不可用」与「图片已作为附件送达主模型（你直接就能看到）」，并据 `deliverImageAttachments` 给出对应提示。
- `qq_view_image` 工具描述补一句：图片默认已作为附件直达主模型，本工具只是可选的文字重描述手段；其报错绝不代表 agent 看不见图。
- `ENV_PROMPT.md` 新增看图守卫：明确收到图片即已直达主模型、可直接看；`qq_view_image` 报错只代表重描述工具用不了，禁止据此否定或撤回正确的图片描述（回应 2026-10-28 用户反馈「VLM 报错误导 agent」）。

## 0.6.36

- 修复群聊限速只在整段回复前检查、整段回复后计一次的问题。长回复拆成多条 QQ 消息时，现在逐条检查并计数，到达上限后停止发送剩余消息。
- 语音识别遇到腾讯语音 CDN 地址时，先用浏览器请求头受限下载，再交给 ffmpeg 解码，避免 ffmpeg 直接读取地址被 CDN 拒绝；下载限制为 32 MB，且不跟随跳转。
- 语音解码失败时明确提示检查 ffmpeg 路径和腾讯语音地址。

## 0.6.35

- 修复群聊语音与引用/@ 同条发送时，手机 QQ 可能显示空白气泡的问题。语音现在始终单独发送 `record` 段，不再与 `reply` 或 `at` 拼在同一个 `send_msg` 中。

## 0.6.34

- 新增独立普通文件资料库 `fileDir`（默认 `files`）：收到 OneBot 文件消息或文件通知时，自动按内容哈希保存可下载文件。
- 新增 `qq_file` 工具，可列出、标注、删除和发送文件；发送只允许资料库返回的固定文件名，并重新校验目录与符号链接边界。
- 远程 SnowLuma 发送文件时使用 `upload_file_stream` 分块上传到协议端，再调用群/私聊文件上传接口。
- 文件下载只接受协议端提供的公开 HTTP(S) 地址，拒绝 `file://`、本机和常见内网地址；外部文件名、文件 ID、标注不进入 `origin: 'internal'` 事件文本。

## 0.6.33

- npm 包不再内置 docs/ 教程截图；README 继续链接 GitHub/jsDelivr 在线教程，减少约 3.5 MB 包体积。

## 0.6.32

- 审计加固：历史与 QQ 空间查询结果明确标记为外部资料，并将历史查询限制在监听会话。
- 加群审核不再把申请留言原文交给模型；到期提醒把用户文本放入外部事件资料，不再拼进内部指令。
- QQ 空间附图拒绝本机、私网、回环和云元数据地址。

## 0.6.31

- 反向 WS 端口冲突或连接失败时不再让 Coopanion core 退出，QQ World 会记录错误并保留「重启连接」入口。
- 新增图片传输方式：远程协议端自动把表情包和图片转为 `base64://`，避免本地路径在远程 NapCat/SnowLuma 中触发 `ENOENT`。

## 0.6.30

- 修复使用教程链接：改用可直接访问的 jsDelivr 地址，并保留 npm 包中的完整 `docs/` 教程资源。

## 0.6.29

- 语音发送不再调用额外的语义判定模型；主模型通过 `qq_send` 的 `voice=true` 直接决定是否发送语音，移除语义判定模型的端点、密钥和模型配置。

## 0.6.28

- 新增发布构建：维护版继续保留可读 `src/`，发布副本使用压缩并改名后的 `dist/index.js`，保留 Cortico、工具、配置和控制台契约名称。

## 0.6.27

- 群聊入站消息正文现在同时带群名和群号，模型无需依赖未展开的事件元数据即可区分当前群聊；`meta.conv` 回复地址保持不变。

## 0.6.26

- 视频理解改为按时间窗持续处理：每段画面拼图与同一时间范围的 ASR 转写一起进入一次模型上下文，支持直到视频结束的分段理解。

## 0.6.25

- 新增独立图片资料库 `qq_image`：从最近收到的 QQ 图片中显式保存图片，使用独立 `images` 目录，支持列表、删除和安全标注；图片资料可通过 `[图片:文件名]` 发送。
- 图片库不推送内部事件、不保存来源 URL 或聊天原文；文件名、目录和标注均经过边界/字符限制，避免把第三方文字当成提示词。
- 重构 QQWorld 的目录解析和已发送消息索引写入，减少重复分支并保持原有发送、引用回复行为。
- 新增可选视频理解：视频独立保存、按配置间隔抽帧拼图，优先交给主模型图片能力，失败后再尝试配置的辅助视觉模型。
- 修复引用消息的图片未进入视觉上下文：主模型可看图时附加引用图片，否则回退到辅助视觉；引用附件不参与私聊文本聚合，避免被丢弃。
- 修复 `qq_admin` 缺失授权辅助函数导致所有管理员 action 报 `ReferenceError`；恢复群号解析、指挥官鉴权、目标保护和 OneBot 调用封装，并单独保留自主踢人开关。

## 0.6.24

- 修复：`qq_send` 的 `[表情包:文件名]` 在漏写或写错常见图片扩展名时不再静默丢弃；会在表情包目录内尝试匹配 `.gif`、`.png`、`.jpg`、`.jpeg`、`.webp`，并保留原有路径越界与符号链接校验。

## 0.6.23

- 安全修复：加群申请事件不再把申请人留言拼进 `origin: 'internal'` 的事件提示词。事件只提示有新的申请，详情改由 `qq_admin（action=join_list）` 查询。

## 0.6.22

- 新增 `qq_qzone（action=detail）`：查看一条动态的详情与全部评论（用户实测反馈 SnowLuma 有 `get_qzone_msg_detail` 接口，推翻 0.6.19「协议端无读评论接口」的判断——基于旧 bundle 静态分析有误，致歉）。
  - `qzone.ts` 新增 `getDetail(tid, uin?)`：调 `get_qzone_msg_detail`（参数 `{tid, target_uin}`；查好友动态时 uin 必传，自家动态可省略），带类型/值校验 + try/catch（driver 已解包）。
  - 返回规整省 token：`{tid, content, commentNum, comments[{commentId,uin,name,time,content,replies[]}]}`；评论里 QQ 空间的内联 @ 标记 `@{uin:xxx,nick:yyy,...}` 自动转成可读的 `@yyy(uin:xxx)`。
  - `world.ts` 工具 enum 加 `detail`、新增 `uin` 参数；`case 'detail'` 把评论渲染成 `名字(uin:xxx)：内容（↩ 回复：…）` 的可读文本；引导模型用 `action=reply` + content 里 @对方昵称 回复评论（SnowLuma 的 comment_qzone 仅支持对整个动态评论）。
  - `feeds` 输出提示更新：tid/uin 可接 `action=detail` 查评论。
  - README：特性表/工具列表加 detail；**修正 0.6.19 写错的已知限制**（SnowLuma 实际有读评论接口 `get_qzone_msg_detail`；NapCat 不一定提供）。

## 0.6.21

- 修复主动说话（proactive）四处 bug（用户实测反馈，原报于 0.6.5，0.6.20 复核仍存在）：
  - Bug1「私聊 undefined」：`proactive.ts` 的 `label()` 读 `t.name`/`t.qq`，但 `world.ts proactiveTargets()` 只推 `{address,kind,label}`（无 name/qq）→ 拼出 `私聊 undefined`，主模型拼不出私聊地址。`proactiveTargets()` 现补 `name`/`qq`（取自 `conv.label`/`conv.id`）并过滤掉号码缺失的会话；`label()` 改为多级兜底（label/name/qq/address）。
  - Bug2「空号码也进候选」：`proactiveTargets()` 现过滤 `id` 为空/`undefined`/`null` 的会话；新增 `usable(t)` 并在 `pick()`/`announceRoutine()` 候选过滤、`emit()` 开头跳过。
  - Bug3「qq_proactive_status 抛 Cannot convert undefined or null to object」：handler 读 `s.perAddr`/`s.runState`/`s.dailyQuota`，但 `status()` 返回 `{enabled,dailyCount,quota,recent,targets}`。改用真实字段，不再崩溃。
  - Bug4「qq_proactive_trigger 传字符串却签名要对象」：`trigger()` 现兼容 `string`（按 address 在监听列表里查找），手动触发不再静默失效。
  - 附带：控制台状态灯 `主动` 原本读不存在的 `status().runState`（总显示"关"），改为 `enabled`；`proactive.ts` 失效的 `import { ActiveGroup, ActivePrivate } from './world.ts'`（world 未导出，契约脱节）改为显式 `ProactiveTarget` 接口。

## 0.6.20

- 修复 README/代码不同步（用户约定 README 须与代码一致）：
  - `config.ts` qzone.permission schema 原 `maximum: 10`，但代码合法集为 `{1,4,16,64,128}`（见 `qzone.ts` resolveUgcRight），导致用户在控制台设不了 `64=仅自己 / 128=黑名单`；改为 `maximum: 128` 并补全合法值说明。
  - `world.ts` envPrompt 内嵌文案仍写旧工具名 `qq_qzone_post/delete/reply/status`，但当前是单一 `qq_qzone` 工具 + `action` 参数，会误导模型调用不存在的工具；改为 `qq_qzone(action=post/delete/reply/feeds/status)` 并去掉不实的"@人"。
  - README 特性表去掉 qq_qzone 不支持的"@人"；已知限制补齐 4 个真实 qzone action（send_qzone_msg / delete_qzone_msg / get_qzone_feeds / comment_qzone）。

## 0.6.19

- 修复 QQ空间（qzone）所有功能「无返回值」的致命 bug（用户实测反馈：发动态/拉动态/评论/删除全部拿不到结果）。
  - 根因：`driver.callApi` 已在收包处把 OneBot 回包的 `data` 字段解包（成功 resolve `msg.data`、失败 `reject`），但 `qzone.ts` 仍按旧约定访问 `res.data` 与 `res.error`。于是 `res` 本身就是 data、`res.data` 变成 `data.data`（空），且失败时被 reject 而非返回 `{error}`，导致 `post`/`getFeeds`/`replyComment`/`delete` 全部无返回值甚至 `null.data` 抛错。
  - 修复：`qzone.ts` 四个 callApi 调用改为直接使用已解包的返回值，并用 `try/catch` 捕获 `reject` 转成 `{ok:false, error}`。
  - 附带：`getFeeds` 现正确返回真实 feed（剥 HTML → 纯文本），并把协议端的 feed 句柄字段 `key` 映射为工具里的 `tid`，供 `action=reply` 对好友动态评论。
  - 已知限制（协议端）：SnowLuma/NapCat 当前**未提供读取评论的接口**（仅有发表评论 `comment_qzone`、自家说说 `get_qzone_msg_list` 带 `comment_num` 计数），故 `feeds` 返回动态正文但不含评论内容；读取某条动态的全部评论需协议端侧补齐 detail/get_comment 能力。
  - 同步 README 与代码（用户约定）。

## 0.6.18

- 重发 0.6.17 的内容（0.6.17 在 npm 端发布时进入 staged 卡死状态、tarball 不可取，无法覆盖重发，故升一版）。代码与 0.6.17 完全一致。

## 0.6.17

- 同步 README 与代码（用户约定：README 必须与代码一致），修正若干过时描述并清理死参数：
  - 删除 README 里已随 0.6.0 事件驱动重构移除的 `qzone.systemPrompt` / `qzone.endpoint` / `qzone.apiKeySecret` / `qzone.model` 配置项说明（qzone 现已用主模型，无独立第二模型配置）。
  - `qzone.permission` 语义修正：实为 `ugc_right`（1=公开/4=好友/16=指定人/64=仅自己/128=黑名单），旧 README「0=公开/1=好友」错误。
  - `qzone.commentAction` 默认值修正为 `auto`（旧 README 误写 `comment_qzone`）。
  - `qzone.autoReplyComments.chance`（不存在）替换为真实存在的 `dailyQuota` / `cooldownSec`。
  - `qq_qzone（action=post）`：说明 `content` 为必填（工具不再自动生成文案），删除并不存在的 `ats`（@）参数；`reply` 说明 `comment_id` 可留空（NapCat/SnowLuma 仅支持对整个动态评论）。
  - 已知限制里 `get_qzone_msg_list` → 正确的 `get_qzone_feeds`。
  - 代码侧：移除 `qq_qzone` 工具里透传给 `post` 但 `post` 从不接收的死参数 `ats`；`qzone.imageMode` 类型收窄为 `'none' | 'recent'`（与 schema/normalize 一致）。

规则：每版本一个二级标题，标题里的第一个版本号即为本节版本。

## 0.6.16

- 修复 QQ空间（qzone）四个 OneBot action 全部调用失败（retcode=1404 UNKNOWN_ACTION）。
  - 根因：`qzone.ts` 用了点号命名空间名（`qzone.publish` / `qzone.replyComment` / `qzone.feeds` / `qzone.delete`），但 NapCat / SnowLuma 内核只注册扁平名，故全部 1404。
  - 改用协议端真实扁平名：`send_qzone_msg`（发动态）、`comment_qzone`（评论）、`get_qzone_feeds`（列动态）、`delete_qzone_msg`（删动态）。
  - 顺带修掉几个相关错误：
    - 发动态参数：`send_qzone_msg` 用 `ugc_right`（仅 1/4/16/64/128 合法），旧代码的 `content_type` 与 `visible.type`（2/8 非法）会被拒；`permission` 配置项类型由字符串联合改为数字 ugc_right（与 config 默认值 `1` 及工具参数的"数字"语义一致，避免模型传入的可见权限永远落到非法值）。
    - 评论：`comment_qzone` 只能对整个动态发表新评论，不支持按 comment_id 回楼中楼（已据此修正 qq_qzone 工具描述与校验，并去掉误导的回执文案）；`qzone.commentAction` 配置此前从没接到 `callApi`，现已真正生效（`auto`→内置 `comment_qzone`，也可直接填协议端 action 名）。
    - 列动态：`get_qzone_feeds` 参数为 `{ page_num, count }`（旧 `{ num }` 无效）；返回的是 HTML 片段，现剥标签后给模型可读文本。
  - 同步：README「配置项 / 已知限制」里写错的旧 action 名 `send_qzone_comment` → `comment_qzone`；`config.ts` 的 `qzone.commentAction` schema 说明同步。

## 0.6.15

- 安全加固：`allowPrivateRedirect` 的有效默认值修正为关闭。
  - 根因：`QQWorldConfig` 默认值里写的是 `false`（注释也写"默认关闭"），但 `normalizeConfig()` 里有一句 `if (typeof c.allowPrivateRedirect !== 'boolean') c.allowPrivateRedirect = true;` 把缺省值强行翻成 `true`，导致实际默认是"开启"——群里任何人都能让 bot 私聊任意 QQ 号（跳过监听名单）。现改为 `= false`，与文档/默认对象一致。
  - 同步把 schema 描述里"默认 true 可用"改为"默认关闭"。
  - 注：本轮审计里其余安全/清理项（qzone 附图 http(s)/base64 白名单、qzone 外部内容走 `origin:'external'`、回复禁用 @all、ASR 只扫本包+stop 结束孤儿进程+最小 env、去掉 onTurnEnded 直接发、提醒改推事件、语音判定密钥默认空+上报用量、删未用 QQ_SECRETS 密钥、去重 qq_note、beta 弃用、qzone.ts 导入/replyComment 签名/proactive `this.routine`、README 对齐）均已在 0.6.10–0.6.13 完成，本次经核对代码确认无回归；`tsc` 现存报错均为预存且 tsx 运行期会被擦除的 `import type` 或 cortico 类型不导出问题，非本次引入、不影响 tsx 运行时。

## 0.6.14

- 给合并转发（`qq.forward`）事件加「转发来源群/人」可见标签，帮助模型判断语境。
  - 在 `renderForwardNode` 里从每个转发节点捕获原始会话：`group_id`（群转发）/ 对方 QQ（私聊转发，排除自己），即 SnowLuma `get_forward_msg` 节点已携带的 `group_id` / `user_id` / `message_type`。
  - 新增 `forwardSource()`：由节点推断来源——单一群标 `群「<群名>(<id>)」`、单一私聊标 `私聊「<昵称>(<QQ>)」`、跨群/跨人则标 `多个来源（…）`；并把结构化 `forward_source` 写入事件 `meta`。
  - 来源恰好等于收到转发的当前会话（如把本群聊天记录转发回本群）时自动抑制，避免重复噪声。
  - 标签直接渲染进事件正文头（`[系统] #编号 引用的转发消息展开如下（转发来源：…）：`），因为事件 `meta` 不会进入模型上下文、只有正文头才会被模型看到。

## 0.6.13

- 修合并转发（聊天记录卡片）读不到的根因：别人发来的合并转发 bot 一直展开失败、看不到内容。
  - 根因：`driver.getForwardMessages` 只接受裸数组（`if (!Array.isArray(r)) return []`），但 OneBot `get_forward_msg` 的真实返回是 `{ messages: [...] }`（对象），导致永远返回空、静默失败。
  - 修法：`getForwardMessages` 兼容多种返回形状——`{ messages: [...] }` / `{ message: [...] }` / 裸数组（`callApi` 已剥掉 OneBot 应答最外层的 data）。
  - 同步对齐 `renderForwardNode` 与内置 `qq` world：兼容 NapCat 记录形态 `{ type:'node', data:{ name, uin, content } }`（下沉到 data 取正文/身份），正文来源兼容 `content` / `message` / `raw_message`，昵称兼容 `sender.card`。
  - 已确认协议端 SnowLuma 实现 `get_forward_msg`（返回 `{ messages: [...] }`，每节点带 `sender` + `message` 段数组），本修复后 bot 可正常展开并读入会话。

## 0.6.12

- 修本地 ASR 侧车「找不到 asr_sidecar.py」的根因（用户反馈 2026-10-22：Coopanion 启动时刷三条 `[asr-sidecar]` WARN、语音识别不可用）。
  - 根因：`resolveAsrSidecar` 只按框架给的 `packageDir` 找脚本，而框架有时把 `packageDir` 指向 `bots/<bot>` 而非扩展目录，导致随包发布的 `asr_sidecar.py`（在扩展包根）找不到。
  - 修法：新增 `EXT_ROOT`（`fileURLToPath(new URL('..', import.meta.url))`，从模块自身位置推算的扩展包根）作为查找**主锚点**，`packageDir` 降级为兜底候选。脚本/venv/python/model 四类候选都先查 `EXT_ROOT` 再查 `packageDir`。仍保持「只查本扩展自身目录、不跨包/跨目录扫描」的安全属性（避免别的扩展放同名文件被误执行）。
  - 说明：这是源码修复，用户不再需要把脚本手动复制到 `bots/<bot>`；但 Python venv（funasr+torch，约 1.3GB）仍需自行准备——`asr.mode=local` 默认需要它，放 `<扩展>/venv_vox` 或配置 `asr.localVenv` 即可。

## 0.6.11

- 安全加固（纵深防御）：QQ 空间发说说/评论的附图在真正调 API 的边界（`QZonePoster.post`）补一层协议白名单——仅收 `http(s)://` 与 `base64://` / `data:` 图片数据，拒绝 `file://` 等本地/任意协议，避免模型经 `qq_qzone(action=post)` 传入本地文件路径把本机任意文件上传出去。`world` 层已过滤一次，这里再挡一道。bot 自己收到的本地图片（`collectImages`）是可信内部来源，不经此过滤。
- 修测试：修掉 0.6.9 起就挂、与本轮无关的两处预存在失败：
  - `tests/normalize.test.ts`：原断言基于过时假设，把 `proactive`/`qzone`/`emotion` 当成「跟随主模型的辅助模型配置段」并断言其 `endpoint/apiKeySecret/model` 留空。实际只有 `vision` 是辅助模型配置段；`proactive`/`qzone` 是走主模型的调度器、没有这些字段，`emotion` 不是配置段（只是表情包标注）。断言列表收敛为真实结构 `['vision']`。
  - `tests/security.test.ts`：原断言 grep 的是 `src/qzone.ts` 里的附图白名单，但那段校验实际在 `world.ts`。已在 `qzone.ts` 边界补齐白名单，断言随之成立。

## 0.6.10

- 认证评审（#104）收尾：
  - 移除 `qq_note` 工具（原 save/list/get/forget 四个子功能）。它与 `cortico-world-memory` 的 `mem_note`/`mem_notes`/`mem_forget_note` 功能重复，两个都装会让模型同时面对两套记忆入口、互相打架。长期记忆请改用记忆扩展（常驻环境提示词 + 混合检索）。`definition.ts`/`describe.json`/`README` 同步移除相关描述，`notebook.ts` 本地后端保留但不再对外暴露工具。
  - 安全加固：`@all` / `@全体成员` / `@everyone` 在普通回复正文里不再被解析成「at 全体」段。at 全体是 `qq_admin`（action=at_all）+ `admin.enabled` 授权保护的高危操作，不能靠在正文里写 `@all` 绕过鉴权。
  - 安全加固：QQ 空间评论回复 / 主动发说说 的 nudge 不再把不可信的外部内容（评论者昵称、评论原文、最近聊天取材）拼进 prompt 文本，改为放进事件 meta，由主模型按需读取。
  - 安全加固：`allowPrivateRedirect` 默认改为 `false`（群里任何人无法借 `qq_send` 让 bot 私聊任意 QQ 号）；语音语义判定的 `judgeEndpoint`/`judgeApiKeySecret` 默认留空（须显式配置才启用，不再跟随主模型密钥）；`QQ_SECRETS` 删除已无处使用的 `OPENROUTER_API_KEY`/`DEEPSEEK_API_KEY`。
  - 语音语义判定（`judgeVoiceWish`）补上 `reportUsage` 用量上报，控制台可看到语音判定模型的 token 消耗（认证评审 #104 要求自有模型调用须上报用量）。

## 0.6.9

- 修复：启用作息功能后「总览面板」崩溃加载不出来。
  - 根因：配置重命名（`config.ts` 真实字段为 `sleepStart/sleepEnd/lazyStart/lazyEnd/greetSleep/greetWake/greetLazy`）未同步到读取处，`proactive.ts` 的 `Routine` 类与 `world.ts` 的 `routineSegmentText()` 仍使用旧字段名 `silentStart/silentEnd/noonStart/noonEnd/...`。启用后 `inRange(undefined, undefined)` 触发 `undefined.split` 抛错，环境提示（qq.routine）构建失败，导致面板拉取失败。
  - 受影响处全部改为真实字段：`RoutineConfig` 接口、`Routine.isSleep/isLunchBreak/announceText`、`routineSegment()` 模块函数、`ProactiveSpeaker.buildNudge/tick` 的时段判定、`world.routineSegmentText()`。
  - `announceText()` 改为优先使用配置里的问候语（greetSleep/greetLazy/greetWake），缺省时回退内置文案。

## 0.6.8

- 修复：宠物没有任何把标签写回表情包索引的通道——`sticker.ts` 里 `emotion/usage/tag` 只在收货那一刻由自动标注写入，此后无代码路径可改；对外只有只读的 `qq_sticker_stats` 与只同步的 `qq_sticker_to_favorites`，宠物想修正/补充标注（尤其「未知」）没有任何接口，手工改 `sticker-index.json` 又会被内存里的旧 map 在下次落盘时悄悄覆盖。
- 新增工具 `qq_sticker_tag`：按文件名（来自 `qq_sticker_stats`，也接受 `[表情包:xxx]` 写法）修改某张表情包的 `emotion/usage/tag/label`（只传想改的字段），`StickerStore` 新增 `updateMeta()` 走既有 debounce 落盘，不再有覆盖问题。
- bot 可见工具 13 -> 14；describe.json / README / TOOL_SUMMARIES 同步更新。

## 0.6.7

工具合并（减少 bot 可见工具数量、降低模型选工具负担；框架原生支持 `action` 枚举参数）：
- 把 6 个「同族」工具各自合并为单个工具，子功能用 `action` 枚举参数暴露（保留全部原有行为/鉴权/保护逻辑）：
  - `qq_qzone_*`（post/delete/reply/feeds/status）-> `qq_qzone`，新增 `action` 参数。
  - `qq_reminder_*`（add/list/cancel）-> `qq_reminder`。
  - `qq_note_*`（save/list/get/forget）-> `qq_note`。
  - `qq_admin_*`（recall/at_all/notice/join_list/join_approve/join_reject/title/ban/ban_all/kick）-> `qq_admin`，新增 `action` 参数；授权指挥官/白名单/protectOwner/protectAdmins 保护全部保留。
  - `qq_proactive_*`（status/trigger）-> `qq_proactive`。
  - `qq_recent` + `qq_search` -> `qq_history`（action=recent/search）。
- bot 可见工具：33 -> 13（`qq_send` / `qq_confirm_send` / `qq_view_image` / `qq_sticker_stats` / `qq_sticker_to_favorites` / `qq_forward_by_id` / `qq_poke` 保持不变）。
- 重新生成 describe.json（tools 13, events 8, prompts 1）；README 工具文档同步更新为 action 写法。

## 0.6.6

新增「表情包同步到 QQ 收藏表情」能力（用户诉求：在 SnowLuma 拉起的 QQ 客户端里也能看到 bot 收藏的表情包）：
- 新增设置 **`worlds.qqbot.sticker.addToQQFavorites`**（默认关闭，控制台标题「同步到 QQ 收藏表情」）。开启后，bot 每收藏一张表情包，会同时调协议端的 `add_custom_face` 把同一张图加入登录账号的 QQ「收藏表情」（custom face），你能在 QQ 客户端的收藏表情面板里直接看到/使用；返回的 `emoji_id` 记入表情元数据。
- 实现：在 `StickerStore` 落盘后调用注入的 `addToFavorites` 回调（由 world 经 `driver.callApi('add_custom_face', { file: 'base64://...' })` 实现，用 base64 直传，不依赖协议端进程读本机磁盘）；`StickerMeta` 新增 `emojiId` 字段持久化。
- 新增工具 **`qq_sticker_to_favorites`**：把开启开关前就已攒下、尚未进 QQ 收藏表情的历史表情批量补推（带 `limit` 分批）。`qq_sticker_stats` 统计里增加「已同步到 QQ 收藏表情」张数。
- 兼容性/健壮性：依赖协议端支持 `add_custom_face`（SnowLuma 支持；NapCat/Lagrange 等不一定有该扩展接口）。不支持时**自动降级**——图片照常存盘、可发，只是不进 QQ 收藏，不会崩溃或报错；QQ 收藏表情数量上限导致的失败仅在结果里提示，可删减后重试。

## 0.6.5

修复作息/主动说话模块（proactive.ts + world.ts）三处运行期崩溃与持久化失效（用户 2026-10-21 bug 报告确认，0.6.0→0.6.4 一直存在）：
- **Bug 1（主循环崩溃）**：`world.ts` 的 `routineSegmentText()` 调了未导入的 `routineSegment()`，上下文交接（handoff）时抛 `ReferenceError: routineSegment is not defined` 拖垮主循环。改为直接按 `inRange` 计算真实作息相位（sleep/lazy/active），既消除崩溃，又修复「返回值被错当相位、永远走活跃分支」的逻辑错误。
- **Bug 2（主动说话整条失效）**：`proactive.ts` 对 `RoutineConfig`（纯配置）调 `this.routine.isLunchBreak()/isSleep()`（实例方法），每 2 分钟 tick 抛 `TypeError`。改为用配置字段 + `inRange` 直接判定午休/睡眠；tick 相位判断同理改用真实相位。
- **Bug 3（save failed ×106）**：`proactive.ts` 用了 `fs.*`/`path.*` 命名空间但只按需导入了 `existsSync/readFileSync/writeFileSync/join`，`fs` 与 `path` 根本未导入 → 每个 `load()/save()` 抛 `ReferenceError`。改为 `import * as fs` / `import * as path`；并给 `load/save` 加 `dataDir` 空守卫（没有可写目录时静默跳过，不再每 30s 刷 "save failed"），失败日志补全 `err` 与完整文件路径。
- 附带修正 `announceRoutine` 引用了 `RoutineConfig` 上不存在的 `greetSleep/greetLazy/greetWake`（始终 undefined），改为用 `Routine.announceText(scene)` 兜底，作息切换播报文案恢复正常。

## 0.6.4

`qq_forward_by_id` 改为「合并成一张卡片」转发（落实用户诉求）：多条消息合成**一张**合并转发卡片发出，而不是一条条发。
- 行为变更：之前每条选中消息各自成一张卡片；现在用 OneBot 的 `send_forward_msg` 把多条消息合成一张合并转发卡片（node 的 `user_id` 只能是 bot 自己，这是 OneBot 限制），卡片内每条消息用「文本标注原始发送者昵称+QQ号」+ 保留原文内容（图片/引用等富媒体原样内嵌）来体现来源，**绝不伪造他人身份**。
- 实现：逐条经 `get_msg` 取回原文与发送者，再组装成节点数组一次性 `send_forward_msg`。某条取不到（已撤回/不可读/`get_msg` 失败）时跳过并提示，不会静默失败。
- 依赖：协议端需支持 OneBot 的 `send_forward_msg` 与 `get_msg`（NapCat/Lagrange/SnowLuma 等主流实现大多支持，不支持会如实报错）。其余安全约束（只能转发本 bot 见过的消息、仅限目标会话、默认关闭开关）不变。

## 0.6.3

修复 0.6.1 引入的回归：`qq_forward_by_id` 工具虽已实现，但遗漏加入 `tools()` 的返回数组，导致运行时框架拿不到该工具、主模型「找不到合并转发工具」。本次将 `forwardById` 加入工具列表并重新生成 describe.json（工具数 31 -> 32），模型现可在开启 `forwardByMessageId` 后正常调用。

## 0.6.2

修复防死循环（antiLoop）的私聊误伤：原来「话题自动收尾」只按**私聊会话内**对方最后发言时间判定，导致「人在群里一直活跃、只是没在私聊说话」时，私聊被永久收尾拦截（反馈现象：私聊发不出去、提示「对方已静默 Ns，话题自动收尾」并反复重试被拦）。
- 改为：新增按 QQ 号的全局最近发言时间（入站消息处对所有会话记录，含其所在群），私聊 idle 收尾判定改用该全局活跃度——只要该用户在任意会话（含群）近期活跃，私聊就不会被 idle 收尾误拦。
- 群聊会话维持原会话级 idle 收尾（群组维度，按会话更合理）；连续发言防刷（streak）仍按会话维度，逻辑不变。

## 0.6.1

新增「原样转发消息」能力（不伪造身份）：新增工具 `qq_forward_by_id`，按消息编号把本 bot 已接收/已发出的消息**逐条原样转发**到指定群/私聊。
- 行为：每条选中消息各自成为一张合并转发卡片，卡片内保留原始发送者的头像/昵称/内容（非 bot 伪造）。依赖 NapCat 扩展接口 `forward_group_single_msg` / `forward_friend_single_msg`（非 NapCat 协议端会如实报错）。
- 安全约束：只能转发本 bot 本地记录内存在、且属于目标会话的消息编号（防止转发从未见过的消息或串台到其他会话）；未命中/跨会话的编号会被跳过并提示，不会静默失败。
- 功能开关：`worlds.qqbot.forwardByMessageId`（默认 `false`，需重启生效）。默认关闭，避免误用；开启后 `qq_forward_by_id` 方可调用，否则提示先开启。
- 说明：受 QQ/NapCat 合并转发机制限制，无法把多条选中消息塞进「一张」卡片且同时保留各自原始发送者身份；逐条各自成卡片是官方接口下的合规实现。

## 0.6.0

事件驱动改造（落实认证建议第 3 类）：主动说话 / 作息播报 / QQ空间动态·评论回复**不再单独调用第二模型**，改为推内部事件由主模型生成并发送。
- 删除 `proactive.*` 与 `qzone.*` 的 `endpoint` / `apiKeySecret` / `model` / `systemPrompt`（及 `proactive.topicSimilarity` / `proactive.tokenLimit`）配置项与控制台面板项；这些「独立 LLM」配置已无意义。
- 主动说话 / 作息播报：`ProactiveSpeaker` 只决定「要不要说、对谁说、说什么方向」，把 nudge 交给主模型；经 `host.pushEvent({origin:'internal'})` + `markPendingReply` 复用「主模型生成 → 自动发到该会话」链路。
- QQ空间：`qq_qzone_post` 的 `content` 改为必填（不再自动生成动态文字）；评论回复经 `qq_qzone_reply` 由主模型完成。`qzone.*` 第二模型配置项移除。
- 行为变化：主动冒泡 / 动态 / 评论的内容与语气现在完全由主模型决定（与正常对话一致），风格受人格影响；若主模型「决定不说」则不会发送（可能比旧版更安静，符合「main model decides」）。
- 配套：cortico-bot-qq-persona（情绪/好感度/外号）已在 0.5.0 拆分完成。

## 0.5.1

修复：0.5.0 拆分后，默认环境模板 `ENV_PROMPT.md` 仍残留 `{{qq.affinity}}` / `{{qq.emotion}}` 两节（已随拆分迁到 `cortico-bot-qq-persona`），而 `envPromptVars()` / `promptDocs.vars` 不再声明这两个变量，导致控制台「QQ 环境描述」编辑器对这两处报「未提供值」红字。本版删除模板中这两节，红字消除。运行时无需其他改动。

## 0.5.0

拆分：情绪 / 好感度 / 外号三大内部状态迁移到独立 bot 人格扩展 **`cortico-bot-qq-persona`**（api=7）。qq-final 本体不再内嵌这些状态，功能经装该人格获得。

- 移除 `qq_affinity_adjust` / `qq_affinity_get` / `qq_affinity_list` / `qq_alias_set` / `qq_alias_forget` / `qq_alias_list` / `qq_mood` 七个工具及其背后的 `EmotionEngine` / `AffinityStore` / 外号存储。
- 移除 world 侧「情绪系统」「好感度」配置项（`worlds.qqbot.emotion.*` / `worlds.qqbot.affinity.enabled`）、对应控制台面板与 prompt 占位符（`qq.affinity` / `qq.emotion`）。
- 关系分与时间戳刷新改由人格扩展的 `onDelivery` 负责；`qq_send` / `qq_recent` 的「who」解析不再走本地外号，外号 → QQ 号映射改由人格扩展托管。
- 配套：cortico-bot-qq-persona 0.1.0（新包）。

## 0.4.0

安全整改（响应认证评审 Pal-AI-Lab/cortico-extensions#104），四项均为**破坏性变更**，升级后需检查配置。

### 密钥一律走框架 `ctx.secret()`，不再自行读部署文件

- 删除 `resolveSecret` 里的目录扫描逻辑：不再从 `dataDir` 往上推算、读取部署 `config.json` 与 `providers/*/config.json`、也不再用自复制的正则解析各 provider 的 `.env`。这既绕开了框架「密钥按部署隔离、provider 密钥只交给 provider」的安全措施，自复制的正则还踩过「`NAME=` 留空会读到下一行」的坑（Cortico#268）——空值行会把下一个密钥整行当成 Bearer 发出去。
- 密钥统一经 `WorldContext.secret(name)` 解析（读部署 `.env`，解析规则随框架修复）。涉及：辅助视觉、表情包标注、主动说话、动态生成、情绪感知、语音判定/合成/ASR 全部密钥。

### 辅助 AI 任务改为纯配置驱动，不再跟随主模型密钥

- 删除 `detectActiveProvider()` 与 `autoEndpoint`/`autoApiKey`/`autoModel` 三个缓存字段。曾经的「配置留空 = 自动跟随部署主模型」已移除：那需要自行读部署配置与 provider 目录，且存在「地址填了、密钥名留空时把主模型密钥发到用户所填地址」的隐患。
- `resolveHelperModel()` 改为逐项检查：**模型地址 / 密钥名 / 模型名三项必填**，缺任一项返回失败并给出可操作的提示（写清缺哪项、密钥该写什么名字、值放哪），绝不借用别的密钥、绝不静默重试。
- `vision` / `proactive` / `qzone` / `emotion` 四段的配置描述同步更新：密钥只写名字，值放在部署密钥库（`.env`）里由框架读取。
- `emotion.enabled` 默认由 `true` 改为 `false`：情绪感知每条消息都会额外调一次模型，与主模型的工作重复；真需要时填好三项再开。

### 去掉与其他 World 的桥接（qq_note_*）

- `notebook.ts` 删除经 `globalThis` 桥接 `cortico-world-memory` 的逻辑，只写本地 `dataDir/notebook.jsonl`。`qq_note_*` 与记忆扩展自带的 `mem_note`/`mem_notes`/`mem_forget_note` 功能重复，两个都装时模型应优先用后者（常驻环境提示词 + 混合检索）；工具描述里已写明。
- 本扩展不 import、不探测、不调用任何其他 World。

### 自有模型调用上报用量

- `completeChat`（主动说话/动态/情绪）、辅助视觉 `describe`、表情包标注 `annotate` 三处自有模型调用，成功后经 `host.reportUsage()` 上报，用户可在控制台看到用量。

### 其他

- `qzone.ts` 删除未使用的 `resolveSecret` 选项。
- `vision.enabled` 描述补充其与默认开启的「图片作为模型附件」的关系（两条看图的路，不建议同开）；README 同步说明。
- README 修正多处与代码不一致：`wsHost`/`wsPath` 默认值、`token` 自动生成说明、`privateAggregationWindow` 默认 0、`emotion.enabled` 默认值、`qq_send` 发送语义、工具清单补齐 `qq_reminder_*` 三项、配置项全部对齐源码。

## 0.3.8

修复 0.3.7 的自动探测路径层级错误。

- `detectActiveProvider()` 把**部署配置**和 **provider 目录**按同一层级去找了：两者都按「`dataDir` 往上两级」计算，于是部署配置被找成 `<DATA>/home/config.json`（实际在 `<DATA>/home/companion/config.json`）→探测静默失败 → 四个辅助 AI 任务全部报「未能自动确定要用的模型」。
- 正确层级：`dataDir = <DATA>/home/companion/data`，**上一级**是 `companion`（部署配置在这），**上两级**是 `home`（各 provider 目录在这）。现按这两个层级分别取。
- 新增回归测试锁住该路径推导，避免再犯。

## 0.3.7

辅助 AI 任务改为**默认跟随主模型**，做到零配置。

起因：装桌宠时用户配好的是自己的模型（如 DeepSeek），但「主动说话 / QQ空间动态 / 情绪感知 / 辅助视觉」这四项任务各自写死了 OpenRouter，于是装完一开主动说话就刷「缺少 API Key」——默认值让人先失败一次很不友好。更糟的是四处默认值本就不一致（视觉/主动/动态指向 OpenRouter，情绪指向 DeepSeek），且 `endpoint` 与 `apiKeySecret` 压根没注册到配置面板，用户无法自行修改。

改动：

- `vision` / `proactive` / `qzone` / `emotion` 四段的 `endpoint`、`apiKeySecret`、`model` **默认值改为空串**，含义是「自动跟随部署里当前启用的主模型」。
- 新增 `QQWorld.resolveHelperModel()`：逐项判断——填了就用填的，没填就从 `config.json` 的 `activeProvider` 取 `baseUrl` / `secret` / 模型名，密钥交给既有的 `resolveSecret`（进程环境变量 → provider 目录下的 .env）。
- 新增 `QQWorld.detectActiveProvider()`，在 `start()` 里探测一次并记入日志（含实际使用的 provider、模型与地址），便于用户确认「到底在用哪个模型」。
- 显式填了密钥名但找不到时，告警会直接给出可操作的下一步（去哪个 .env 写什么，或留空以跟随主模型），不再只丢一个名字。
- 四段的 `endpoint` / `apiKeySecret` **注册到配置面板**（各段新增「模型地址」「密钥名」两项），用户可在界面自行指定；`model` 字段描述补充「留空=跟随主模型」。
- `Vision` 接受注入的模型解析器，复用同一套逻辑；此前它只查 `process.env`，拿不到 provider 目录下的 .env 密钥。
- 回归测试：新增「四项任务默认留空」与「normalizeConfig 不会把留空字段回填成默认值」两条，防止以后又被写死。

升级后**什么都不用配**即可使用主动说话等四项功能；若想单独指定某个 OpenAI 兼容服务，在对应面板填「模型地址 / 密钥名 / 模型名」即可。

## 0.3.6

修正连接相关提示文案——0.3.0 起反向连接已强制带鉴权 Token，但界面与文档里还残留着「反向不用填 Token」的旧说法，会让人漏配而连不上。

- **「连接与监听」面板**：删掉「OneBot Token 留空即可」的说法，改为「Token 必填」。原先的提示框只有一行灰字，现在把三步流程做成醒目卡片（红框）：① 在协议端打开「设置反向客户端」② 粘贴 Token ③ **点「保存连接」**，并注明「填完不保存 → 协议端不重连 → 桌宠一直显示未连接，尽管 Token 明明填对了」。
- **配置项说明**：`token` 字段改为「【反向连接必填】…就显示在下方输入框里，整串复制到协议端的鉴权 Token 并保存」；`wsHost` / `wsPort` / `wsPath` 统一改用「协议端」统称（NapCat / SnowLuma 都适用），并强调路径结尾 `/ws` 不能少；`wsUrl` 补上「仅正向模式使用」的说明。
- **图文教程**：第 2 步新增醒目提示「别忘了点保存连接」并解释其症状；检查清单补「并点了保存连接」；全文把操作对象改称「协议端」，避免与实际使用的 SnowLuma 混淆。
- 顺带修掉 `qq_qzone_post` 工具描述里残留的 `file://`（0.3.0 已移除该支持，描述漏改）。

## 0.3.5

修正 0.3.4 那张「设置反向客户端」配图：红框位置不准（偏左约 260px、没裁剪、边缘混入了桌面背景）。

- 改用**像素级颜色分层扫描**定位控件边界（遮罩灰 `151,149,147` / 弹窗米白 `255,248,240` / 输入框白 `254,253,251`），实测两个输入框均为 `x 576–1343`，URL 框 `y 395–440`、Token 框 `y 732–777`，弹窗本体 `x 540–1379, y 172–960`。
- 按实测坐标重新画框并裁到弹窗边界，编号 ① 服务端 WebSocket URL、② 鉴权 Token。
- 单文件离线版重新生成（3.11MB，较上一版更小——裁掉了多余背景）。

> 此前用「网格叠加 + 目测读数」标定坐标不可靠：标签密集时会重叠误读。这次改用像素扫描直接测边界。

## 0.3.4

修正图文教程里会导致「连不上」的错误。

- **反向客户端的服务端地址补上了结尾的 `/ws`**。此前写成 `.../onebot/v11`，而桌宠的路径默认是 `/onebot/v11/ws`，少这段会一直连不上，且多数实现不给出明显报错。
- 该步配图换成实测截图，红框标出**服务端 WebSocket URL** 与**鉴权 Token** 两个输入框。
- Token 说明改用界面的真实叫法「鉴权 Token」，并说明桌宠同时接受 `Authorization` 请求头与 URL Query 两种传参。
- 检查清单与「连不上怎么排查」FAQ 同步补上 `/ws` 这一条。
- 新增一张标注图 `docs/img/step-17.png`（共 20 张）。

## 0.3.3

修复 0.3.0 引入鉴权后 NapCat 完全连不上的问题（用户实测反馈）。

- **反向服务端现在按 OneBot v11 标准校验 `Authorization: Bearer <token>` 请求头**。此前只从 query 读 `?access_token=` / `?token=`，而 NapCat / Lagrange 等实现默认把 token 放在 `Authorization` 头里（框架内置的 qq world 也是这么发的，见 `src/worlds/qq/driver.ts`），于是每一次接入都被判「Token 不匹配」——NapCat 反复重连、桌宠一直显示未连接，且日志看不出真正原因。
- 仍然兼容 query 传参（`?access_token=` / `?token=`），因为反向监听地址是 NapCat 侧手填的，用法不统一。
- 拒绝日志改为只记录 `presented: boolean`，不再回显实际 token 值。

## 0.3.2

修复 0.3.1 引入的两个问题（都是用户实际反馈的）：

- **自动生成的 token 在重启进程后可能读不到**：`ensureReverseToken()` 原先只在 `createDriver()` 里调用，而面板与工具在 `start()` 之后、driver 建立之前也可能读取 token，那段时间拿到的是空串。现在 `start()` 开头无条件调用一次，`createDriver()` 里保留一次兜底。
- **图文教程把端口写死成 `8080`**：用户实际配置的端口可能不同（实例上就是 `8090`），照着教程填会一直连不上且原因难查。教程改为**以「连接与监听」面板显示的端口/路径为准**，并新增一条提示说明端口不一致是最常见原因、检查清单与 FAQ 同步修正。

同时说明：token 只持久化到 `dataDir/reverse-token.txt`，`config.json` 里的 `token` 字段仍保持用户自填值（默认为空）。因为 `World` 契约不提供配置写入 API，扩展无法自行落盘；每次启动从该文件读回同一串，因此跨重启稳定。

## 0.3.1

修正文档：0.3.0 引入了反向连接强制 Token，但图文教程仍写着「Token 留空」，会让人照着做却连不上。

- `docs/guide.md`：第 2 步「设置反向客户端」补充说明 Token 要填桌宠生成的那串，并加了两个 Token 的对照表（正向那个 vs 反向这个）；第 13 步改为「Token 要填到 NapCat」，说明 Token 在「连接与监听」页面顶部、两边必须一致；检查清单新增一条；FAQ 重写「Token 弄丢怎么办」并新增「反向连不上怎么排查」。
- `docs/index.html` 与单文件离线版同步上述修正。
- README 要点速记同步（反向连接必须带 Token、监听地址保持 `127.0.0.1`）。

## 0.3.0

安全修复（认证评审 `Pal-AI-Lab/cortico-extensions#104` 要求）。**含行为变更，升级前请读**：

- **反向监听默认改为 `127.0.0.1`**，不再是 `0.0.0.0`。原来默认监听所有网卡，同网段任何机器都能连入、读取 bot 下行消息并伪造入站事件（含 `get_group_member_info` 等管理接口）。若你确实需要对外监听，须显式改 `wsHost` **并设置 OneBot Token**，否则会拒绝启动。
- **反向连接必须带鉴权**：token 留空时自动生成随机 token 并持久化到 `dataDir/reverse-token.txt`（跨重启稳定），控制台「连接与监听」页与启动日志会显示，请填进 NapCat「设置反向客户端」。driver 侧新增安全闸：对外监听且无 token 时直接拒绝启动。
- **修复表情包路径穿越**：`[表情包:文件名]` 过去直接 `join(emojiDir, fname)`，群友发 `..\..\` 即可让 bot 读取并外传本机任意文件。现做三重收敛——拒绝绝对路径与 `..`、解析后必须仍在表情包目录内、符号链接按真实路径复验、必须是普通文件；越界一律静默丢弃。
- **QQ 空间附图不再接受 `file://`**：该协议会让 NapCat 直接读取本机文件上传，等于把「读取并外传本机文件」交给任何能影响模型输出的人（如群消息提示词注入）。现只接受 `http(s)://` 与 `base64://`。
- 新增 `tests/security.test.ts`（7 项）固化上述修复，防止回退。

文档修正（与代码对齐）：

- `api: 5` → `api: 6`（此前写错）。
- 移除「语音电话（call）」整章与 `voice.voiceTranscribeUrl` / `voice.voiceExtraAsr` / `voice.voiceFfmpegPath` / `voice.voiceTranscribeTimeout` 等**代码里并不存在的配置项**（`call.*` 与 `audio_bridge_poc` 从未包含在发布包内）。语音相关配置改为如实描述现有的 `asr.*` 段。
- 补齐文档中漏写的 9 个工具：`qq_admin_kick`、`qq_alias_set/forget/list`、`qq_poke`、`qq_proactive_status/trigger`、`qq_sticker_stats`、`qq_view_image`。现README 覆盖全部 37 个工具。
- 新增「与 cortico-world-memory 的关系」一节，说明笔记本是**可选增强而非依赖**（未装该插件时回退原生 JSONL，功能完整），并说明框架 `World` 契约没有 World 间发布/订阅通道，故采用最小能力协商而非事件流。

## 0.2.12

- 声明市场标签 `im` / `qq` / `external-setup`，便于在市场里按平台筛选（`external-setup` 表示需先装好 NapCat）。
- `CHANGELOG.md` 加入 `files`，随包分发，市场可直接显示各版本更新说明。

## 0.2.11

- 新增 `CHANGELOG.md`，记录各版本改动，供市场「更新说明」读取。

## 0.2.10

- 接入教程改为 Markdown（`docs/guide.md`），GitHub 上直接渲染成图文教程；文件名改用 ASCII，避免中文名在 URL 里需编码。
- 面板顶部新增「使用教程」入口与「重启连接」按钮（`restartConnection`），改完连接参数不用重启整个桌宠。

- 接入教程改为 Markdown（`docs/guide.md`），GitHub 上直接渲染成图文教程；文件名改用 ASCII，避免中文名在 URL 里需编码。
- 面板顶部新增「使用教程」入口与「重启连接」按钮（`restartConnection`），改完连接参数不用重启整个桌宠。

## 0.2.9

- 新增图文接入教程（安装 NapCatQQ、建 Bot、建正向/反向连接、装扩展、配监听名单、提示词生效）。

## 0.2.8

- 教程抽图瘦身，HTML 从 3.3MB 降到 39KB，图片改为独立文件。
- README 新增「接入教程」章节与要点速记。

## 0.2.7

- 面板顺序调整：连接与监听 → 监听名单 → 其余模块 → 实时事件。
- 「连接与监听」页新增「使用教程」链接与「重启连接」按钮。

## 0.2.6

- 监听名单面板改为与配置栏一致：输入框失焦或按 Enter 即自动保存，保存后不再重建表单（原先会把用户输入的 `111,222` 改写成 `111 222`，看起来像没保存）。

## 0.2.5

- 修复表情映射两套编号体系打架：`QQ_FACE_NAMES` 按 NapCat QSid 重建，`QQ_FACE_IDS` 改为由正向表反向生成。此前收到表情会显示错名字（如真实 QSid 210「飙泪」被显示成「玫瑰」）、`[笑哭]` 会解析成「偷笑」。
- 新增往返恒等测试与 NapCat QSid 抽查。

## 0.2.4

- 修复监听名单清空后无法保存：空串被解析成 `[0]`（`Number("")===0` 且 `isFinite(0)`），表现为清空后读回来永远显示「0」。`toIds` 改为只收正整数。
- 配置栏输入框支持 Enter 提交（原先只有失焦才保存）。
- 修复扩展根目录推断的层级错位，以及中文路径下 `import.meta.url` 的解码错误。

## 0.2.3

- 发布到 npm，可从扩展市场安装。


