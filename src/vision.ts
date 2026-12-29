import { downloadBytes } from './download.ts';
import type { Logger } from 'cortico/core/types.ts';
import type { QQWorldConfig } from './config.ts';
import { AnimationError, animationPreview, type AnimationPreview } from './animation.ts';
import { AnimationDiagnostic } from './animation-diagnostics.ts';
import { animationMime, imageAttachments } from './image-attachments.ts';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync, appendFileSync } from 'node:fs';
import { join } from 'node:path';

export interface VisionPreview {
  images: Uint8Array[];
  mime: string;
  hint?: string;
}

function previewStats(preview: VisionPreview): { sha: string; size: number } {
  const hash = createHash('sha256');
  let size = 0;
  for (const bytes of preview.images) {
    hash.update(bytes);
    size += bytes.byteLength;
  }
  return { sha: hash.digest('hex'), size };
}

interface ImageJob {
  url: string;
  expireAt: number;
  preview?: VisionPreview;
  diagnostic: AnimationDiagnostic;
  resolve: (s: string | null) => void;
}

/** 动图预览可单独使用。辅助视觉按内容去重并记录模型用量，主动重看时绕过去重。 */
export class Vision {
  private readonly cfg: QQWorldConfig['vision'];
  private readonly log: Logger;
  /** sha256 -> 上次成功描述的时间（内容级去重，跨重启持久化）。 */
  private readonly seen = new Map<string, number>();
  private inflight = 0;
  private readonly queue: ImageJob[] = [];
  private readonly ffmpeg: string[];
  private readonly configuredFfmpeg: string;
  private extracting = 0;
  private readonly dataDir: string;
  private readonly seenFile: string;
  private saveTimer: ReturnType<typeof setTimeout> | undefined;
  /**
   * 模型来源解析器，由 QQWorld 注入（三项配置经框架 ctx.secret() 解析密钥）。
   * 未注入或配置不全时 describe 直接放弃，不再自行查 process.env。
   */
  private readonly resolveModel:
    | (() => { endpoint: string; apiKey: string; model: string } | null)
    | undefined;
  /** 用量上报（宿主 WorldHost.reportUsage）。 */
  private readonly reportUsage?: (usage: {
    promptTokens: number;
    completionTokens: number;
    cacheHitTokens: number;
    cacheMissTokens: number;
  }, model: string) => void;

  constructor(
    cfg: QQWorldConfig['vision'],
    log: Logger,
    dataDir = '',
    resolveModel?: () => { endpoint: string; apiKey: string; model: string } | null,
    reportUsage?: (usage: {
      promptTokens: number;
      completionTokens: number;
      cacheHitTokens: number;
      cacheMissTokens: number;
    }, model: string) => void,
    ffmpeg: string[] = ['ffmpeg'],
    configuredFfmpeg = '',
  ) {
    this.cfg = cfg;
    this.ffmpeg = ffmpeg;
    this.configuredFfmpeg = configuredFfmpeg.trim();
    this.log = log.child('vision');
    this.dataDir = dataDir;
    this.seenFile = dataDir ? join(dataDir, 'vision-seen.json') : '';
    this.resolveModel = resolveModel;
    this.reportUsage = reportUsage;
    this.loadSeen();
  }

  /** 主模型与辅助视觉共用的动图预览，独立于辅助模型开关。 */
  async previewAnimation(bytes: Uint8Array, mime?: AnimationPreview['mime'],
    diagnostic = new AnimationDiagnostic('聊天'), paused = false): Promise<AnimationPreview | null> {
    const skip = paused ? '宿主暂停中' : this.extracting >= this.cfg.maxConcurrent ? '动图处理并发已满' : '';
    const reserve = this.cfg.animationEnabled && !skip;
    if (reserve) this.extracting++;
    try {
      return await animationPreview(bytes, this.ffmpeg, this.cfg, mime, diagnostic, skip, this.configuredFfmpeg);
    } catch (err) {
      diagnostic.reason = err instanceof AnimationError ? err.message : '动图读取或拼图失败';
      this.log.warn('动图抽帧失败，沿用静态预览', { err: String(err) });
      return null;
    } finally {
      if (reserve) this.extracting--;
    }
  }

  /** 仅使用辅助视觉时也按相同顺序看动图，抽帧失败则提供合法的静态 JPEG。 */
  private async loadPreview(url: string, diagnostic: AnimationDiagnostic): Promise<VisionPreview | null> {
    const bytes = await this.fetchBytes(url, diagnostic);
    if (!bytes) { diagnostic.auxiliary = diagnostic.downloadFailure || '辅助视觉下载失败'; return null; }
    if (!diagnostic.suspected && !animationMime(bytes)) return { images: [bytes], mime: 'image/jpeg' };
    const animation = await this.previewAnimation(bytes, 'image/jpeg', diagnostic);
    if (animation) return animation;
    try {
      const parts = await imageAttachments(bytes, 'qq-image');
      return { images: parts.map(p => p.bytes), mime: 'image/jpeg' };
    }
    catch { diagnostic.auxiliary = '辅助视觉无法解码静态预览'; return null; }
  }

  /** 注册一张待描述图片；已有预览时复用，避免重复下载和抽帧。 */
  register(url: string, expireAt: number, preview?: VisionPreview,
    diagnostic = new AnimationDiagnostic('聊天', { url })): Promise<string | null> | null {
    if (!this.cfg.enabled) return null;
    if (this.inflight >= this.cfg.maxConcurrent) { diagnostic.auxiliary = '辅助视觉并发已满'; return null; }
    return new Promise<string | null>((resolve) => {
      this.queue.push({ url, expireAt, resolve, preview, diagnostic });
      this.pump();
    });
  }

  private pump(): void {
    if (this.inflight >= this.cfg.maxConcurrent) return;
    const job = this.queue.shift();
    if (!job) return;
    this.inflight++;
    void this.process(job).finally(() => {
      this.inflight--;
      this.pump();
    });
  }

  private async process(job: ImageJob): Promise<void> {
    const t0 = Date.now();
    try {
      const preview = job.preview ?? await this.loadPreview(job.url, job.diagnostic);
      if (!preview) {
        this.account('', 0, false, Date.now() - t0);
        return job.resolve(null);
      }
      const { sha, size } = previewStats(preview);
      const prev = this.seen.get(sha);
      if (prev !== undefined && Date.now() - prev < 6 * 3600_000) {
        job.diagnostic.auxiliary = '辅助视觉跳过重复图片';
        this.account(sha, size, false, Date.now() - t0); // 内容去重：同图 6h 内不再算一次
        return job.resolve(null);
      }
      const desc = await this.describe(preview);
      if (!desc) job.diagnostic.auxiliary = '辅助视觉未取得描述';
      if (desc) {
        this.seen.set(sha, Date.now());
        this.saveSeenDebounced();
      }
      this.account(sha, size, !!desc, Date.now() - t0);
      job.resolve(desc);
    } catch (e) {
      job.diagnostic.auxiliary = '辅助视觉处理失败';
      this.log.warn('视觉描述失败', { err: String(e) });
      job.resolve(null);
    }
  }

  /** 主动重看一张图片（qq_view_image 用）：绕过去重，重新向 VLM 取描述。 */
  async viewImage(url: string, diagnostic = new AnimationDiagnostic('重看', { url })): Promise<string | null> {
    const t0 = Date.now();
    const preview = await this.loadPreview(url, diagnostic);
    if (!preview) {
      this.account('', 0, false, Date.now() - t0);
      return null;
    }
    return this.describePreview(preview, t0);
  }

  /** 供视频抽帧等本地生成的图片走同一套辅助视觉模型；不接收外部 URL。 */
  async describeImageBytes(bytes: Uint8Array, mime = 'image/png'): Promise<string | null> {
    if (!bytes.length) return null;
    return this.describePreview({ images: [bytes], mime });
  }

  async describePreview(preview: VisionPreview, t0 = Date.now()): Promise<string | null> {
    if (!this.cfg.enabled || !preview.images.length) return null;
    const { sha, size } = previewStats(preview);
    const desc = await this.describe(preview);
    this.account(sha, size, !!desc, Date.now() - t0);
    return desc;
  }

  private loadSeen(): void {
    if (!this.seenFile || !existsSync(this.seenFile)) return;
    try {
      const raw = JSON.parse(readFileSync(this.seenFile, 'utf8')) as Record<string, number>;
      for (const [k, v] of Object.entries(raw)) this.seen.set(k, v);
    } catch {
      /* 忽略损坏的归账文件 */
    }
  }

  private saveSeenDebounced(): void {
    if (!this.seenFile || this.saveTimer) return;
    this.saveTimer = setTimeout(() => {
      this.saveTimer = undefined;
      this.saveSeen();
    }, 2000);
  }

  private saveSeen(): void {
    if (!this.seenFile) return;
    try {
      writeFileSync(this.seenFile, JSON.stringify(Object.fromEntries(this.seen)), 'utf8');
    } catch {
      /* 忽略写入失败 */
    }
  }

  /** 写一次 VLM 调用归账（内容摘要 + 字节数 + 是否成功 + 耗时）。 */
  private account(digest: string, bytes: number, ok: boolean, ms: number): void {
    if (!this.dataDir) return;
    try {
      appendFileSync(
        join(this.dataDir, 'vision-accounting.jsonl'),
        JSON.stringify({ ts: new Date().toISOString(), digest, bytes, ok, ms }) + '\n',
        'utf8',
      );
    } catch {
      /* 忽略写入失败 */
    }
  }

  private async fetchBytes(url: string, diagnostic: AnimationDiagnostic): Promise<Uint8Array | null> {
    return downloadBytes(url, this.cfg.maxBytes, this.cfg.timeoutMs, 'follow', reason => { diagnostic.downloadFailure = reason; });
  }

  private async describe({ images, mime, hint }: VisionPreview): Promise<string | null> {
    // 模型来源一律走注入的解析器（由 QQWorld 经框架 ctx.secret() 解析密钥）。
    // 曾在这里直查 process.env，认证评审（#104）要求收敛到框架密钥读取器。
    const injected = this.resolveModel?.();
    if (!injected) {
      this.log.warn('辅助视觉未配置模型（模型地址/密钥名/模型名需在配置里填齐）');
      return null;
    }
    const endpoint = injected.endpoint;
    const apiKey = injected.apiKey;
    const model = injected.model;
    if (!apiKey) {
      this.log.warn('辅助视觉缺少 API Key', { secret: this.cfg.apiKeySecret || '(未指定)' });
      return null;
    }
    if (!model) {
      this.log.warn('辅助视觉未配置模型名', { endpoint });
      return null;
    }
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), this.cfg.timeoutMs);
    try {
      const res = await fetch(`${endpoint}/chat/completions`, {
        method: 'POST',
        signal: ctrl.signal,
        headers: { 'content-type': 'application/json', authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({
          model,
          messages: [
            {
              role: 'user',
              content: [
                { type: 'text', text: hint ? hint + '。用一句话描述连续画面中的动作和变化。' : '用一句话简要描述这张图片里的关键内容，用于群聊上下文。' },
                ...images.map(bytes => ({
                  type: 'image_url', image_url: { url: `data:${mime};base64,${Buffer.from(bytes).toString('base64')}` },
                })),
              ],
            },
          ],
        }),
      });
      if (!res.ok) return null;
      const json = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
        usage?: { prompt_tokens?: number; completion_tokens?: number };
      };
      // 自有模型调用上报用量（认证评审 #104 要求：控制台要能看到）。
      this.reportUsage?.({
        promptTokens: json.usage?.prompt_tokens ?? 0,
        completionTokens: json.usage?.completion_tokens ?? 0,
        cacheHitTokens: 0,
        cacheMissTokens: 0,
      }, model);
      const text = json.choices?.[0]?.message?.content?.trim();
      return text || null;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }
}
