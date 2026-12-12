// src/console/client.ts
var TUTORIAL_URL = "https://github.com/hth768/cortico-world-qq-final/blob/main/docs/guide.md";
var REMINDER_GUIDE_TEXT = "\u300C\u5230\u70B9\u63D0\u9192\u300D\u76F8\u5F53\u4E8E bot \u7684\u95F9\u949F\uFF1A\u4F60\u53EF\u4EE5\u8BA9\u5B83\u8BB0\u4F4F\u67D0\u4EF6\u8981\u5728\u6307\u5B9A\u65F6\u95F4\u505A\u7684\u4E8B\uFF0C\u5230\u70B9\u540E\u5B83\u4F1A\u5728\u5BF9\u5E94\u804A\u5929\u91CC\u81EA\u7136\u63D0\u9192\u4F60\uFF0C\u6BD4\u5982\u201C\u660E\u5929 9 \u70B9\u63D0\u9192\u6211\u5F00\u4F1A\u201D\u3002\u8FD9\u4E2A\u5F00\u5173\u53EA\u63A7\u5236\u662F\u5426\u81EA\u52A8\u63D0\u9192\uFF1B\u5173\u95ED\u540E\u4ECD\u7136\u53EF\u4EE5\u8BB0\u5F55\u3001\u67E5\u770B\u548C\u53D6\u6D88\u63D0\u9192\u3002\u63D0\u9192\u4FDD\u5B58\u540E\u91CD\u542F\u4E0D\u4E22\u5931\uFF0C\u6BCF\u6761\u53EA\u63D0\u9192\u4E00\u6B21\uFF0C\u4E0D\u4F1A\u53CD\u590D\u50AC\u4FC3\u3002";
var SENSE_GUIDE_TEXTS = {
  vision: "\u300C\u8F85\u52A9\u89C6\u89C9\u300D\u662F\u7ED9\u4E3B\u6A21\u578B\u8865\u4E00\u53CC\u773C\u775B\uFF1A\u6536\u5230\u56FE\u7247\u65F6\uFF0C\u5148\u7528\u89C6\u89C9\u6A21\u578B\u628A\u753B\u9762\u63CF\u8FF0\u6210\u6587\u5B57\uFF0C\u518D\u4EA4\u7ED9\u4E3B\u6A21\u578B\u7406\u89E3\uFF0C\u9002\u5408\u4E3B\u6A21\u578B\u672C\u8EAB\u4E0D\u652F\u6301\u770B\u56FE\u7684\u60C5\u51B5\u3002\u5F00\u542F\u540E\u9700\u8981\u586B\u5199\u89C6\u89C9\u6A21\u578B\u5730\u5740\u3001\u5BC6\u94A5\u548C\u6A21\u578B\u540D\uFF1B\u89C6\u9891\u7406\u89E3\u53EF\u4EE5\u5728\u4E0B\u65B9\u5355\u72EC\u6253\u5F00\u3002",
  proactive: "\u300C\u4E3B\u52A8\u8BF4\u8BDD\u300D\u4F1A\u8BA9 bot \u5728\u6CA1\u4EBA\u627E\u5B83\u65F6\uFF0C\u6309\u81EA\u5DF1\u7684\u72B6\u6001\u548C\u65F6\u673A\u5728\u76D1\u542C\u4F1A\u8BDD\u91CC\u4E3B\u52A8\u5192\u6CE1\u95F2\u804A\u3002\u53EF\u4EE5\u9650\u5236\u53EA\u79C1\u804A\u3001\u53EA\u7FA4\u804A\u6216\u4E24\u8005\u90FD\u4E3B\u52A8\uFF0C\u5E76\u8BBE\u7F6E\u6BCF\u65E5\u6761\u6570\u548C\u7FA4\u5185\u53D1\u8A00\u540E\u7684\u51B7\u5374\uFF1B\u5173\u95ED\u540E\u53EA\u56DE\u5E94\u6D88\u606F\uFF0C\u4E0D\u4E3B\u52A8\u5F00\u53E3\u3002",
  voice: "\u300C\u8BED\u97F3\u6536\u53D1\u300D\u8BA9 bot \u80FD\u542C\u61C2\u548C\u53D1\u51FA\u8BED\u97F3\u3002\u603B\u5F00\u5173\u6253\u5F00\u540E\uFF0C\u53EF\u4EE5\u5206\u522B\u5F00\u542F\u300C\u6536\u8BED\u97F3\u8F6C\u6587\u5B57\u300D\u548C\u300C\u5141\u8BB8\u4E3B\u6A21\u578B\u53D1\u8BED\u97F3\u300D\uFF1B\u5173\u95ED\u603B\u5F00\u5173\u5219\u5B8C\u5168\u4E0D\u5904\u7406\u8BED\u97F3\uFF0C\u56DE\u590D\u53EA\u53D1\u6587\u5B57\u3002",
  admin: "\u300C\u7FA4\u7BA1\u7406\u5458\u300D\u5141\u8BB8 bot \u5728\u7FA4\u91CC\u64A4\u56DE\u6D88\u606F\u3001@\u5168\u4F53\u6210\u5458\u3001\u53D1\u901A\u77E5\u3001\u5BA1\u6838\u8FDB\u7FA4\u3001\u7ED9\u5934\u8854\u3001\u7981\u8A00\u548C\u8E22\u4EBA\u3002\u9700\u8981 bot \u672C\u8EAB\u662F\u7FA4\u7BA1\u7406\u5458\u6216\u7FA4\u4E3B\uFF1B\u5F00\u542F\u540E\u8FD8\u8981\u9009\u62E9\u8C01\u53EF\u4EE5\u6307\u6325\u5B83\uFF0C\u4EE5\u53CA\u662F\u5426\u5141\u8BB8\u5B83\u81EA\u4E3B\u7BA1\u7406\u3002",
  qzone: "\u300CQQ\u7A7A\u95F4\u300D\u8BA9 bot \u53EF\u4EE5\u53D1\u8BF4\u8BF4\u3001\u81EA\u52A8\u5192\u6CE1\u3001\u6D4F\u89C8\u63A8\u8350\u52A8\u6001\u548C\u56DE\u590D\u8BC4\u8BBA\u3002\u603B\u5F00\u5173\u9700\u8981\u91CD\u542F\u540E\u751F\u6548\uFF1B\u6253\u5F00\u540E\u53EF\u4EE5\u8BBE\u7F6E\u52A8\u6001\u53EF\u89C1\u8303\u56F4\uFF0C\u5E76\u5206\u522B\u63A7\u5236\u63D0\u9192\u53D1\u8BF4\u8BF4\u3001\u81EA\u52A8\u9644\u56FE\u548C\u81EA\u52A8\u56DE\u8BC4\u3002",
  routine: "\u300C\u4F5C\u606F\u529F\u80FD\u300D\u8BA9 bot \u6309\u771F\u5B9E\u65F6\u95F4\u5728\u7761\u7720\u3001\u5348\u4F11\u548C\u6D3B\u8DC3\u72B6\u6001\u4E4B\u95F4\u5207\u6362\uFF1A\u7761\u7720\u6BB5\u6682\u505C\u4E3B\u52A8\u5192\u6CE1\uFF0C\u5E76\u5230\u70B9\u64AD\u62A5\u53BB\u7761/\u9192\u6765\uFF1B\u5348\u4F11\u53EA\u5F71\u54CD\u8BED\u6C14\u3002\u5F00\u542F\u540E\u53EF\u4EE5\u8BBE\u7F6E\u5404\u65F6\u6BB5\u548C\u64AD\u62A5\u515C\u5E95\u6587\u6848\uFF0C\u5173\u95ED\u540E\u4E0D\u518D\u5207\u6362\u72B6\u6001\u3002",
  autosplit: "\u300C\u81EA\u52A8\u62C6\u53E5\u300D\u628A\u6574\u6BB5\u56DE\u590D\u6309\u53E5\u53F7\u3001\u95EE\u53F7\u3001\u611F\u53F9\u53F7\u7B49\u62C6\u6210\u591A\u6761\u6D88\u606F\uFF0C\u6A21\u62DF\u8FDE\u7EED\u53D1\u6D88\u606F\u7684\u8282\u594F\u3002\u53EF\u4EE5\u9650\u5236\u6BCF\u6761\u53E5\u6570\u3001\u5408\u5E76\u592A\u77ED\u7684\u788E\u53E5\u3001\u8D85\u957F\u6574\u6BB5\u4E0D\u62C6\u6216\u6539\u7528\u5408\u5E76\u8F6C\u53D1\uFF0C\u5E76\u8BBE\u7F6E\u9010\u6761\u53D1\u9001\u95F4\u9694\uFF1B\u5173\u95ED\u540E\u6574\u6BB5\u56DE\u590D\u53EA\u53D1\u4E00\u6761\u3002",
  reminder: REMINDER_GUIDE_TEXT
};
function guideBlock(text) {
  const el = document.createElement("div");
  el.className = "reminder-guide sense-guide";
  el.textContent = text;
  return el;
}
function reminderGuide() {
  return guideBlock(REMINDER_GUIDE_TEXT);
}
var MODULES = [
  { id: "patch", title: "\u63A5\u6536\u4E0E\u53D1\u9001\u7B56\u7565", desc: "\u914D\u7F6E\u9879\u6C47\u603B\uFF1A\u6279\u91CF\u6295\u9012\u3001\u5524\u9192\u8BCD\u4E0E\u4E34\u65F6\u63A5\u7BA1\u3001\u9632\u6296\u3001\u62C6\u53E5\u4E0E\u53D1\u9001\u95F4\u9694\u3001\u8868\u60C5\u6C60\u3002\u539F\u9762\u677F\u91CC\u4E5F\u80FD\u6539\uFF0C\u8FD9\u91CC\u662F\u96C6\u4E2D\u89C6\u56FE\u3002", group: "world:qqbot", prefix: "@patch", topOnly: false },
  { id: "time", title: "\u65F6\u95F4", desc: "\u5F53\u524D\u65F6\u95F4\u7684\u65F6\u533A\u4E0E\u663E\u793A\u7CBE\u5EA6\u3002", group: "world:qqbot", prefix: "worlds.qqbot.time", topOnly: false },
  { id: "general", title: "\u8FDE\u63A5\u4E0E\u76D1\u542C", desc: "OneBot \u8FDE\u63A5\u53C2\u6570\u4E0E\u76D1\u542C\u540D\u5355\uFF1B\u8FDE\u63A5\u7C7B\u6539\u52A8\u9700\u91CD\u542F\u751F\u6548\u3002", group: "world:qqbot", prefix: "", topOnly: true },
  { id: "vision", title: "\u89C6\u89C9", desc: "\u8F85\u52A9\u89C6\u89C9\uFF08VLM\uFF09\uFF1A\u63A5\u6536\u56FE\u7247\u65F6\u7528\u89C6\u89C9\u6A21\u578B\u7406\u89E3\u3002", group: "world:qqbot", prefix: "worlds.qqbot.vision.", topOnly: false },
  { id: "sticker", title: "\u8868\u60C5\u5305", desc: "\u81EA\u52A8\u6536\u85CF\u8868\u60C5\u5305\uFF1A\u4E0B\u8F7D\u6D88\u606F\u91CC\u7684\u56FE\u7247\u5E76\u6807\u6CE8\u60C5\u611F/\u7528\u5904\u3002", group: "world:qqbot", prefix: "worlds.qqbot.sticker.", topOnly: false },
  { id: "proactive", title: "\u4E3B\u52A8\u8BF4\u8BDD", desc: "\u540E\u53F0\u6309\u72B6\u6001\u673A\u5411\u76D1\u542C\u4F1A\u8BDD\u4E3B\u52A8\u5192\u6CE1\u95F2\u804A\u3002", group: "world:qqbot", prefix: "worlds.qqbot.proactive.", topOnly: false },
  { id: "qzone", title: "QQ\u7A7A\u95F4", desc: "QQ \u7A7A\u95F4\u52A8\u6001\u53D1\u5E03\u3001\u81EA\u52A8\u5192\u6CE1\u4E0E\u8BC4\u8BBA\u56DE\u590D\u3002", group: "world:qqbot", prefix: "worlds.qqbot.qzone.", topOnly: false },
  { id: "group-speak", title: "\u7FA4\u804A\u9650\u901F", desc: "\u9650\u5236\u6BCF\u4E2A\u7FA4\u5355\u4F4D\u7A97\u53E3\u5185 bot \u53D1\u51FA\u7684\u6D88\u606F\u603B\u91CF\u3002", group: "world:qqbot", prefix: "worlds.qqbot.groupSpeak.", topOnly: false },
  { id: "anti-loop", title: "\u9632\u5237/\u8BDD\u9898\u7ED3\u675F", desc: "\u7EDF\u8BA1\u8FDE\u7EED\u53D1\u8A00\u4E0E\u9759\u9ED8\u65F6\u957F\uFF0C\u8D85\u9650\u81EA\u52A8\u6536\u5C3E\u3002", group: "world:qqbot", prefix: "worlds.qqbot.antiLoop.", topOnly: false },
  { id: "routine", title: "\u4F5C\u606F\u529F\u80FD", desc: "\u7761\u7720/\u5348\u4F11/\u6D3B\u8DC3\u4F5C\u606F\uFF0C\u5230\u70B9\u64AD\u62A5\u3002", group: "world:qqbot", prefix: "worlds.qqbot.routine.", topOnly: false },
  { id: "reminder", title: "\u5230\u70B9\u63D0\u9192", desc: "\u5B9A\u65F6\u63D0\u9192\u5230\u70B9\u81EA\u52A8\u53D1\u5230\u5BF9\u5E94\u4F1A\u8BDD\u3002", group: "world:qqbot", prefix: "worlds.qqbot.reminder.", topOnly: false },
  { id: "admin", title: "\u7FA4\u7BA1\u7406\u5458", desc: "\u64A4\u56DE/@\u5168\u4F53/\u901A\u77E5/\u5BA1\u6838\u8FDB\u7FA4/\u5934\u8854/\u7981\u8A00/\u8E22\u4EBA\u3002", group: "world:qqbot", prefix: "worlds.qqbot.admin.", topOnly: false },
  { id: "voice", title: "\u8BED\u97F3\u6536\u53D1", desc: "\u5BF9\u65B9\u8BF4\u8BDD\u8F6C\u6587\u5B57\u3001AI \u56DE\u590D\u8F6C\u8BED\u97F3\uFF1B\u542B ASR \u5F15\u64CE\u4E0E\u6A21\u578B\u4E0B\u8F7D\u3002", group: "world:qqbot-voice", prefix: "", topOnly: false, status: "getVoiceState" },
  { id: "asr", title: "\u8BED\u97F3\u6A21\u578B", desc: "ASR \u5F15\u64CE\u4E0E\u6A21\u578B\u4E0B\u8F7D\uFF1Asherpa-onnx int8 \u91CF\u5316\u7248\u7EA6 228MB\u3002", group: "world:qqbot-asr", prefix: "", topOnly: false, status: "getAsrModelState", extra: "asr" }
];
function isLongText(key, def) {
  if (def.type !== "string") return false;
  if (key.endsWith(".triggerKeywords")) return true;
  if (/(?:secret|key|token|password)$/i.test(key)) return false;
  const k = key.toLowerCase();
  if (/prompt|greeting|farewell|notice|描述|systemprompt|voicedesc|voicedesign|extra|system/.test(k)) return true;
  if (def.description && def.description.length > 90) return true;
  return false;
}
function fmtVal(v) {
  if (v == null) return "\u2014";
  if (typeof v === "boolean") return v ? "\u5F00" : "\u5173";
  if (Array.isArray(v)) return v.length ? v.join(" / ") : "\uFF08\u7A7A\uFF09";
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}
function infoBadge(text) {
  const badge = document.createElement("span");
  badge.className = "info-badge";
  badge.textContent = "?";
  badge.title = text;
  badge.tabIndex = 0;
  badge.setAttribute("role", "img");
  badge.setAttribute("aria-label", text);
  badge.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
  });
  return badge;
}
function statusText(st) {
  return Object.entries(st).map(([k, v]) => `${k}: ${fmtVal(v)}`).join("\n");
}
function loadSchema(ctx, m) {
  return ctx.invoke("config", [m.group, m.prefix, m.topOnly]).catch(() => null);
}
function renderField(ctx, def, value, commit, opts) {
  const ui = ctx.ui;
  const wrap = document.createElement("div");
  wrap.style.margin = "10px 0";
  if (opts?.inlineBoolean && def.type === "boolean") {
    const box = ui.checkbox(def.title, { checked: !!value, onChange: (v) => commit(v) });
    const text = box.el.querySelector("span");
    if (text && opts?.infoOnly && def.description) text.appendChild(infoBadge(def.description));
    box.el.classList.add("sense-field-inline-check");
    if (!opts?.unbold) box.el.classList.add("is-bold");
    wrap.appendChild(box.el);
    return wrap;
  }
  const lab = document.createElement("div");
  lab.style.fontWeight = opts?.unbold ? "400" : "600";
  lab.style.marginBottom = "3px";
  lab.textContent = def.title + (opts?.hideRestartHint || def.xHot ? "" : "\uFF08\u6539\u5B8C\u9700\u91CD\u542F\u751F\u6548\uFF09");
  if (opts?.infoOnly && def.description) lab.appendChild(infoBadge(def.description));
  wrap.appendChild(lab);
  let control;
  if (def.type === "boolean") {
    control = ui.checkbox("", { checked: !!value, onChange: (v) => commit(v) }).el;
  } else if (def.enum && def.enum.length) {
    const v = def.enum.includes(String(value)) ? String(value) : def.enum[0];
    control = ui.select({
      value: v,
      options: def.enum.map((e) => ({ value: e, label: opts?.labels?.[e] ?? (def.key === "worlds.qqbot.receiveMode" ? { passive: "\u88AB\u52A8\u6295\u9012", active: "\u4E3B\u52A8\u67E5\u6536\uFF08\u51CF\u5C11\u5524\u9192\uFF09", hybrid: "\u6DF7\u5408\u6A21\u5F0F", batch: "\u6279\u91CF\u6295\u9012" }[e] ?? e : e) })),
      onChange: (v2) => commit(v2)
    });
  } else if (def.type === "integer" || def.type === "number") {
    const num = (v) => def.type === "integer" ? parseInt(v || "0", 10) : parseFloat(v || "0");
    control = ui.input({
      value: value == null ? "" : String(value),
      type: "number",
      onChange: (v) => commit(num(v)),
      onCommit: (v) => commit(num(v))
    });
  } else if (opts?.multiline || isLongText(def.key, def)) {
    control = ui.textarea({
      value: value == null ? "" : String(value),
      rows: opts?.rows ?? (opts?.multiline ? 1 : 4),
      onChange: (v) => commit(v),
      onCommit: (v) => commit(v)
    });
  } else if (/(?:secret|key|token|password)$/i.test(def.key) || /key|密钥|token/i.test(def.title)) {
    control = ui.input({
      value: value == null ? "" : String(value),
      type: "password",
      onChange: (v) => commit(v),
      onCommit: (v) => commit(v)
    });
  } else {
    control = ui.input({
      value: value == null ? "" : String(value),
      onChange: (v) => commit(v),
      onCommit: (v) => commit(v)
    });
  }
  wrap.appendChild(control);
  if (def.description && !opts?.infoOnly) {
    const h = document.createElement("div");
    h.style.fontSize = "11px";
    h.style.opacity = "0.6";
    h.style.marginTop = "3px";
    h.style.lineHeight = "1.4";
    h.textContent = def.description;
    wrap.appendChild(h);
  }
  return wrap;
}
function makePanel(m) {
  return {
    mount(ctx) {
      const ui = ctx.ui;
      const toast = (msg) => {
        try {
          ui.toast(msg);
        } catch {
        }
      };
      const sheet = ui.sheet({ title: m.title, desc: m.desc });
      const formWrap = document.createElement("div");
      const renderForm = (s) => {
        formWrap.replaceChildren();
        if (!s.properties.length) {
          const empty = document.createElement("div");
          empty.style.opacity = "0.6";
          empty.textContent = "\u8BE5\u6A21\u5757\u6682\u65E0\u53EF\u914D\u7F6E\u9879\u3002";
          formWrap.appendChild(empty);
          return;
        }
        const head = document.createElement("div");
        head.style.fontWeight = "700";
        head.style.margin = "4px 0 8px";
        head.textContent = "\u914D\u7F6E\u9879";
        formWrap.appendChild(head);
        for (const def of s.properties) {
          formWrap.appendChild(renderField(ctx, def, s.values[def.key], (v) => {
            const value = def.key === "worlds.qqbot.voice.voiceApiKeySecret" && typeof v === "string" ? v.trim() : v;
            void ctx.setConfig(m.group, { [def.key]: value }).then(() => toast("\u5DF2\u4FDD\u5B58\uFF1A" + def.key.split(".").pop())).catch((e) => toast("\u4FDD\u5B58\u5931\u8D25\uFF1A" + (e instanceof Error ? e.message : String(e))));
          }));
          if (m.id === "reminder" && def.key === "worlds.qqbot.reminder.enabled") {
            formWrap.appendChild(reminderGuide());
          }
        }
      };
      if (m.status) {
        const statusBox = document.createElement("div");
        statusBox.style.whiteSpace = "pre-wrap";
        statusBox.style.fontFamily = "ui-monospace, monospace";
        statusBox.style.fontSize = "12px";
        statusBox.style.background = "rgba(127,127,127,0.12)";
        statusBox.style.borderRadius = "6px";
        statusBox.style.padding = "8px 10px";
        statusBox.style.marginBottom = "10px";
        const refresh = ui.button("\u5237\u65B0\u72B6\u6001", {
          onClick: () => {
            void ctx.invoke(m.status, []).then(
              (st) => {
                statusBox.textContent = statusText(st);
              },
              (e) => {
                statusBox.textContent = "\u72B6\u6001\u8BFB\u53D6\u5931\u8D25\uFF1A" + (e instanceof Error ? e.message : String(e));
              }
            );
          }
        });
        sheet.body.appendChild(refresh);
        sheet.body.appendChild(statusBox);
        void ctx.invoke(m.status, []).then(
          (st) => {
            statusBox.textContent = statusText(st);
          },
          () => {
            statusBox.textContent = "\u72B6\u6001\u8BFB\u53D6\u5931\u8D25";
          }
        );
      }
      if (m.id === "general") {
        const bar = ui.rowbar();
        const link = document.createElement("a");
        link.href = TUTORIAL_URL;
        link.target = "_blank";
        link.rel = "noreferrer noopener";
        link.textContent = "\u{1F4D8} \u4F7F\u7528\u6559\u7A0B";
        link.style.fontSize = "13px";
        link.style.textDecoration = "none";
        link.style.color = "var(--accent, #16a34a)";
        link.title = "\u65B0\u7A97\u53E3\u6253\u5F00\u63A5\u5165\u6559\u7A0B";
        bar.appendChild(link);
        const restart = ui.button("\u91CD\u542F\u8FDE\u63A5", {
          size: "sm",
          onClick: () => {
            restart.disabled = true;
            restart.textContent = "\u91CD\u542F\u4E2D\u2026";
            void ctx.invoke("restartConnection", []).then(
              (r) => {
                const res = r;
                const msg = res?.message ?? (res?.ok ? "\u5DF2\u91CD\u542F\u8FDE\u63A5\u3002" : "\u91CD\u542F\u5931\u8D25\u3002");
                toast(msg);
                if (res?.target) restart.textContent = `\u5DF2\u91CD\u542F \xB7 ${res.target}`;
              },
              (e) => {
                toast("\u91CD\u542F\u5931\u8D25\uFF1A" + (e instanceof Error ? e.message : String(e)));
              }
            ).finally(() => {
              restart.disabled = false;
              setTimeout(() => {
                restart.textContent = "\u91CD\u542F\u8FDE\u63A5";
              }, 4e3);
            });
          }
        });
        restart.title = "\u6309\u5F53\u524D\u914D\u7F6E\u91CD\u5EFA OneBot \u8FDE\u63A5\uFF08\u6539\u5B8C\u8FDE\u63A5\u53C2\u6570\u70B9\u4E00\u4E0B\u5373\u53EF\u751F\u6548\uFF09";
        bar.appendChild(restart);
        if (m.id === "general") {
          void ctx.invoke("getReverseToken", []).then((r) => {
            const t = typeof r === "string" ? r.trim() : "";
            if (!t) return;
            const box = document.createElement("div");
            box.style.cssText = "margin-top:10px;padding:10px 12px;border-radius:8px;font-size:12px;line-height:1.7;border:1px solid rgba(220,38,38,.35);background:rgba(220,38,38,.06)";
            const title = document.createElement("div");
            title.style.cssText = "font-weight:600;margin-bottom:2px";
            title.textContent = "\u53CD\u5411\u8FDE\u63A5\u8FD8\u9700\u8981\u4E00\u6B65\uFF1A\u628A\u4E0B\u9762\u8FD9\u4E32 Token \u4EA4\u7ED9\u534F\u8BAE\u7AEF";
            const code = document.createElement("div");
            code.className = "mono";
            code.style.cssText = "word-break:break-all;padding:4px 6px;margin:4px 0;border-radius:4px;background:rgba(0,0,0,.06)";
            code.textContent = t;
            const steps = document.createElement("ol");
            steps.style.cssText = "margin:4px 0 0 18px;padding:0";
            for (const s of [
              "\u5728\u534F\u8BAE\u7AEF\uFF08NapCat / SnowLuma\uFF09\u91CC\u6253\u5F00\u8FD9\u4E2A Bot \u7684\u300C\u8BBE\u7F6E\u53CD\u5411\u5BA2\u6237\u7AEF\u300D",
              "\u628A\u4E0A\u9762\u8FD9\u4E32\u7C98\u8FDB\u300C\u9274\u6743 Token\u300D\u8F93\u5165\u6846",
              "\u70B9\u300C\u4FDD\u5B58\u8FDE\u63A5\u300D\u2014\u2014\u522B\u5FD8\u4E86\u8FD9\u4E00\u6B65\uFF0C\u4E0D\u4FDD\u5B58\u4E0D\u4F1A\u751F\u6548"
            ]) {
              const li = document.createElement("li");
              li.textContent = s;
              steps.appendChild(li);
            }
            const foot = document.createElement("div");
            foot.style.cssText = "margin-top:4px;opacity:.75";
            foot.textContent = "Token \u81EA\u52A8\u751F\u6210\u5E76\u4FDD\u5B58\u5728 dataDir/reverse-token.txt\uFF0C\u91CD\u542F\u4E0D\u4F1A\u53D8\uFF1B\u6F0F\u586B\u6216\u4E0D\u4FDD\u5B58\u90FD\u4F1A\u8FDE\u4E0D\u4E0A\u3002";
            box.append(title, code, steps, foot);
            bar.parentElement?.insertBefore(box, bar.nextSibling);
          }, () => {
          });
        }
        sheet.body.appendChild(bar);
        const tip = document.createElement("div");
        tip.style.fontSize = "12px";
        tip.style.opacity = "0.7";
        tip.style.margin = "0 0 10px";
        tip.innerHTML = "\u9ED8\u8BA4\u662F<b>\u53CD\u5411\u8FDE\u63A5</b>\uFF1A\u684C\u5BA0\u5F00\u76D1\u542C\u3001\u534F\u8BAE\u7AEF\uFF08NapCat / SnowLuma\uFF09\u4E3B\u52A8\u8FDE\u5165\u3002<b>Token \u5FC5\u586B</b>\u2014\u2014\u684C\u5BA0\u4F1A\u81EA\u52A8\u751F\u6210\u4E00\u4E32\uFF0C\u628A\u5B83\u586B\u8FDB\u534F\u8BAE\u7AEF\u300C\u8BBE\u7F6E\u53CD\u5411\u5BA2\u6237\u7AEF\u300D\u7684\u9274\u6743 Token \u5E76\u4FDD\u5B58\u3002\u53EA\u6709\u6539\u6210\u300C\u6B63\u5411\u8FDE\u63A5\u300D\u65F6\u624D\u6539\u586B\u534F\u8BAE\u7AEF<b>\u6B63\u5411 WS \u670D\u52A1\u5668</b>\u90A3\u4E2A Token\u3002";
        sheet.body.appendChild(tip);
      }
      if (m.extra === "asr") {
        const dl = ui.button("\u4E0B\u8F7D/\u6821\u9A8C ASR \u6A21\u578B", {
          onClick: () => {
            dl.textContent = "\u4E0B\u8F7D\u4E2D\u2026";
            void ctx.invoke("downloadAsrModel", []).then(
              (r) => {
                toast(JSON.stringify(r));
              },
              (e) => {
                toast("\u4E0B\u8F7D\u5931\u8D25\uFF1A" + (e instanceof Error ? e.message : String(e)));
              }
            ).finally(() => {
              dl.textContent = "\u4E0B\u8F7D/\u6821\u9A8C ASR \u6A21\u578B";
            });
          }
        });
        sheet.body.appendChild(dl);
      }
      sheet.body.appendChild(formWrap);
      ctx.root.appendChild(sheet.el);
      void loadSchema(ctx, m).then((schema) => {
        if (!schema) {
          formWrap.replaceChildren();
          formWrap.textContent = "\u914D\u7F6E\u8BFB\u53D6\u5931\u8D25\uFF08\u8BF7\u786E\u8BA4 Cortico \u5DF2\u6574\u8FDB\u7A0B\u91CD\u542F\u5E76\u5237\u65B0\u9875\u9762\uFF09\u3002";
        } else {
          renderForm(schema);
        }
      });
    }
  };
}
function sectionEl(title, items) {
  const wrap = document.createElement("div");
  const h = document.createElement("div");
  h.style.fontWeight = "600";
  h.style.margin = "8px 0 4px";
  h.textContent = title + (items.length ? ` (${items.length})` : "");
  wrap.appendChild(h);
  if (!items.length) {
    const p = document.createElement("div");
    p.style.opacity = "0.5";
    p.textContent = "\uFF08\u7A7A\uFF09";
    wrap.appendChild(p);
  }
  for (const it of items) {
    const d = document.createElement("div");
    d.style.padding = "2px 0";
    d.style.fontSize = "13px";
    d.textContent = it;
    wrap.appendChild(d);
  }
  return wrap;
}
var ROSTER_KEYS = {
  groups: "worlds.qqbot.groups",
  privates: "worlds.qqbot.privates"
};
var ROSTER_LABELS = { groups: "\u76D1\u542C\u7FA4", privates: "\u76D1\u542C\u79C1\u804A" };
var rosterPanel = {
  mount(ctx) {
    const ui = ctx.ui;
    const sheet = ui.sheet({ title: "\u76D1\u542C\u540D\u5355", desc: "\u5F53\u524D\u76D1\u542C\u7684\u7FA4\u4E0E\u79C1\u804A\uFF1B\u4E0B\u65B9\u53EF\u76F4\u63A5\u7F16\u8F91\uFF0C\u4FDD\u5B58\u5373\u65F6\u751F\u6548\uFF08\u65E0\u9700\u91CD\u542F\uFF09\u3002" });
    const status = ui.msgline("\u52A0\u8F7D\u76D1\u542C\u540D\u5355\u2026");
    sheet.body.appendChild(status);
    const formHost = document.createElement("div");
    sheet.body.appendChild(formHost);
    ctx.root.appendChild(sheet.el);
    const errText = (e) => e instanceof Error ? e.message : String(e);
    const build = (data) => {
      formHost.replaceChildren();
      const groupsVal = (data.groups || []).join(" ");
      const privatesVal = (data.privates || []).join(" ");
      const info = document.createElement("div");
      info.style.fontSize = "12px";
      info.style.opacity = "0.7";
      info.style.marginBottom = "8px";
      info.textContent = `selfId: ${data.selfId ?? "\u2014"}  mode: ${data.mode ?? "\u2014"}  \u7FA4\u6570: ${(data.groups || []).length}  \u79C1\u804A\u6570: ${(data.privates || []).length}`;
      const saveField = async (which, raw) => {
        status.textContent = `\u6B63\u5728\u4FDD\u5B58${ROSTER_LABELS[which]}\u2026`;
        try {
          await ctx.setConfig("world:qqbot", { [ROSTER_KEYS[which]]: raw.trim() });
          status.textContent = `${ROSTER_LABELS[which]}\u5DF2\u4FDD\u5B58 \u2713 \u5373\u65F6\u751F\u6548\uFF08\u65E0\u9700\u91CD\u542F\uFF09`;
        } catch (e) {
          status.textContent = `${ROSTER_LABELS[which]}\u4FDD\u5B58\u5931\u8D25\uFF1A${errText(e)}`;
          status.classList.add("bad");
          return;
        }
        status.classList.remove("bad");
        try {
          const r = await ctx.invoke("getRoster");
          info.textContent = `selfId: ${r.selfId ?? "\u2014"}  mode: ${r.mode ?? "\u2014"}  \u7FA4\u6570: ${(r.groups || []).length}  \u79C1\u804A\u6570: ${(r.privates || []).length}`;
        } catch {
        }
      };
      const commitGroups = (v) => {
        void saveField("groups", v);
      };
      const commitPrivates = (v) => {
        void saveField("privates", v);
      };
      const groupsInput = ui.textarea({
        value: groupsVal,
        rows: 3,
        placeholder: "\u76D1\u542C\u7684\u7FA4\u53F7\uFF0C\u7528\u7A7A\u683C\u6216\u9017\u53F7\u5206\u9694\uFF1B\u7559\u7A7A=\u4E0D\u76D1\u542C\u4EFB\u4F55\u7FA4",
        onChange: commitGroups,
        onCommit: commitGroups
      });
      const privatesInput = ui.textarea({
        value: privatesVal,
        rows: 3,
        placeholder: "\u76D1\u542C\u7684\u79C1\u804A QQ \u53F7\uFF0C\u7528\u7A7A\u683C\u6216\u9017\u53F7\u5206\u9694\uFF1B\u7559\u7A7A=\u4E0D\u76D1\u542C\u79C1\u804A",
        onChange: commitPrivates,
        onCommit: commitPrivates
      });
      const groupWrap = document.createElement("div");
      groupWrap.style.margin = "10px 0";
      const gl = document.createElement("div");
      gl.style.fontWeight = "600";
      gl.style.marginBottom = "3px";
      gl.textContent = "\u76D1\u542C\u7FA4\uFF08\u7A7A\u683C/\u9017\u53F7\u5206\u9694\uFF09";
      groupWrap.append(gl, groupsInput);
      const privWrap = document.createElement("div");
      privWrap.style.margin = "10px 0";
      const pl = document.createElement("div");
      pl.style.fontWeight = "600";
      pl.style.marginBottom = "3px";
      pl.textContent = "\u76D1\u542C\u79C1\u804A\uFF08\u7A7A\u683C/\u9017\u53F7\u5206\u9694\uFF09";
      privWrap.append(pl, privatesInput);
      const saveAll = ui.button("\u4FDD\u5B58\u4E24\u4E2A\u540D\u5355", {
        onClick: () => {
          status.textContent = "\u6B63\u5728\u4FDD\u5B58\u2026";
          void ctx.setConfig("world:qqbot", {
            [ROSTER_KEYS.groups]: groupsInput.value.trim(),
            [ROSTER_KEYS.privates]: privatesInput.value.trim()
          }).then(
            () => {
              status.textContent = "\u76D1\u542C\u7FA4\u4E0E\u76D1\u542C\u79C1\u804A\u5DF2\u4FDD\u5B58 \u2713 \u5373\u65F6\u751F\u6548";
              status.classList.remove("bad");
            },
            (e) => {
              status.textContent = "\u4FDD\u5B58\u5931\u8D25\uFF1A" + errText(e);
              status.classList.add("bad");
            }
          );
        }
      });
      formHost.append(info, groupWrap, privWrap, saveAll);
      formHost.appendChild(sectionEl("\u6D3B\u8DC3\u4F1A\u8BDD", (data.convs || []).map((c) => `${c.label || c.address} [${c.kind || "?"}]${c.active ? " \u2022\u5728\u7EBF" : ""} \u6210\u5458:${c.members ?? 0}`)));
    };
    const load = () => {
      status.textContent = "\u52A0\u8F7D\u76D1\u542C\u540D\u5355\u2026";
      status.classList.remove("bad");
      return ctx.invoke("getRoster").then(
        (r) => {
          status.textContent = "\u7F16\u8F91\u540E\u5931\u7126\u6216\u6309 Ctrl/\u2318+Enter \u5373\u81EA\u52A8\u4FDD\u5B58\u3002";
          build(r);
        },
        (e) => {
          status.textContent = "\u76D1\u542C\u540D\u5355\u8BFB\u53D6\u5931\u8D25\uFF1A" + errText(e);
          status.classList.add("bad");
        }
      );
    };
    void load();
  }
};
var listenPanel = {
  mount(ctx) {
    const ui = ctx.ui;
    const page = document.createElement("div");
    const status = ui.msgline("\u52A0\u8F7D\u76D1\u542C\u72B6\u6001\u2026");
    const host = document.createElement("div");
    host.className = "listen-stage";
    let refreshOverview = () => {
    };
    const toolbar = ui.rowbar();
    toolbar.appendChild(ui.button("\u5237\u65B0", { size: "sm", onClick: () => void load() }));
    page.append(toolbar, status, host);
    ctx.root.appendChild(page);
    const errText = (e) => e instanceof Error ? e.message : String(e);
    const save = (patch, label) => {
      status.textContent = `\u6B63\u5728\u4FDD\u5B58${label}\u2026`;
      status.classList.remove("bad");
      return ctx.setConfig("world:qqbot", patch).then(
        () => {
          status.textContent = `${label}\u5DF2\u4FDD\u5B58 \u2713 \u5373\u65F6\u751F\u6548`;
          status.classList.remove("bad");
        },
        (e) => {
          status.textContent = `${label}\u4FDD\u5B58\u5931\u8D25\uFF1A${errText(e)}`;
          status.classList.add("bad");
        }
      );
    };
    const render = (data) => {
      host.replaceChildren();
      if (!data.connected) {
        host.className = "listen-stage is-empty";
        status.textContent = "OneBot \u672A\u8FDE\u63A5\u3002";
        status.classList.remove("bad");
        host.appendChild(ui.placeholder(
          "OneBot \u672A\u8FDE\u63A5\u3002\u8BF7\u5148\u5728\u300C\u8FDE\u63A5\u4E0E\u76D1\u542C\u300D\u91CC\u8FDE\u63A5 SnowLuma \u6216 NapCat\uFF1B\u8FDE\u63A5\u6210\u529F\u540E\u8FD9\u91CC\u4F1A\u663E\u793A\u76D1\u542C\u76EE\u5F55\u91CC\u7684\u597D\u53CB\u548C\u7FA4\u3002"
        ));
        return;
      }
      host.className = "listen-stage is-ready";
      status.textContent = `\u5DF2\u8FDE\u63A5\uFF08QQ ${data.selfId ?? "\u2014"}\uFF09\uFF1A\u76D1\u542C\u76EE\u5F55\u4E2D\u6709 ${data.friends.length} \u4E2A\u597D\u53CB\u3001${data.groups.length} \u4E2A\u7FA4\u3002`;
      status.classList.remove("bad");
      const grid = ui.h("div", "listen-grid");
      const makeAdder = (key, label, placeholder, readIds, readPaused) => {
        const wrap = document.createElement("div");
        wrap.className = "listen-adder";
        const input = ui.input({ placeholder });
        const add = ui.button("\u52A0\u5165\u76EE\u5F55", {
          size: "sm",
          onClick: () => {
            const ids = input.value.split(/[\s,，]+/).map(Number).filter((n) => Number.isInteger(n) && n > 0);
            if (!ids.length) {
              status.textContent = `\u8BF7\u8F93\u5165\u6709\u6548\u7684${label}\u53F7\u7801\u3002`;
              status.classList.add("bad");
              return;
            }
            const merged = [.../* @__PURE__ */ new Set([...readIds(), ...ids])];
            const pausedKey = key === "worlds.qqbot.groups" ? "worlds.qqbot.pausedGroups" : "worlds.qqbot.pausedPrivates";
            const paused = readPaused().filter((id) => !ids.includes(id));
            void save({ [key]: merged.join(" "), [pausedKey]: paused.join(" ") }, label).then(() => {
              input.value = "";
              wrap.style.display = "none";
              refreshOverview();
            });
          }
        });
        const cancel = ui.button("\u53D6\u6D88", { size: "sm", onClick: () => {
          wrap.style.display = "none";
        } });
        wrap.append(input, add, cancel);
        return { wrap, input };
      };
      const makeMentionAdder = () => {
        const wrap = document.createElement("div");
        wrap.className = "listen-adder";
        const input = ui.input({ placeholder: "\u8F93\u5165\u4EC5\u63A5\u6536\u70B9\u540D\u63D0\u9192\u7684\u7FA4\u53F7\uFF0C\u591A\u4E2A\u7528\u7A7A\u683C\u6216\u9017\u53F7\u5206\u9694" });
        const add = ui.button("\u52A0\u5165\u76EE\u5F55", {
          size: "sm",
          onClick: () => {
            const ids = input.value.split(/[\s,，]+/).map(Number).filter((n) => Number.isInteger(n) && n > 0);
            if (!ids.length) {
              status.textContent = "\u8BF7\u8F93\u5165\u6709\u6548\u7684\u7FA4\u53F7\u3002";
              status.classList.add("bad");
              return;
            }
            const merged = [.../* @__PURE__ */ new Set([...(data.mentionGroups || []).map((x) => x.id), ...ids])];
            void save({ "worlds.qqbot.mentionOnlyGroups": merged.join(" ") }, "\u4EC5\u63A5\u6536\u70B9\u540D\u63D0\u9192\u7684\u7FA4").then(() => {
              input.value = "";
              wrap.style.display = "none";
              refreshOverview();
            });
          }
        });
        const cancel = ui.button("\u53D6\u6D88", { size: "sm", onClick: () => {
          wrap.style.display = "none";
        } });
        wrap.append(input, add, cancel);
        return { wrap, input };
      };
      const friendSheet = document.createElement("div");
      friendSheet.className = "listen-col";
      const friendAdder = makeAdder(
        "worlds.qqbot.privates",
        "\u79C1\u804A\u76EE\u5F55",
        "\u8F93\u5165\u8981\u76D1\u542C\u7684 QQ \u53F7\uFF0C\u591A\u4E2A\u7528\u7A7A\u683C\u6216\u9017\u53F7\u5206\u9694",
        () => data.friends.map((x) => x.id),
        () => data.friends.filter((x) => !x.listening).map((x) => x.id)
      );
      const friendBar = ui.rowbar();
      const friendAdd = ui.button("\u6DFB\u52A0\u597D\u53CB/\u79C1\u804A", {
        size: "sm",
        onClick: () => {
          friendAdder.wrap.style.display = "flex";
          friendAdder.input.focus();
        }
      });
      friendAdd.classList.add("listen-add-btn");
      friendBar.appendChild(friendAdd);
      friendSheet.append(friendBar, friendAdder.wrap);
      const friendTable = ui.table({ head: ["QQ\u53F7", "\u6635\u79F0", "\u76D1\u542C", "\u5220\u9664"], maxHeight: "calc(100vh - 380px)" });
      if (!data.friends.length) {
        friendTable.clear("\u8FD8\u6CA1\u6709\u52A0\u5165\u76D1\u542C\u76EE\u5F55\u3002\u70B9\u4E0A\u65B9\u300C\u6DFB\u52A0\u597D\u53CB/\u79C1\u804A\u300D\u8F93\u5165 QQ \u53F7\u3002");
      } else {
        for (const f of data.friends) {
          const listen = ui.checkbox("", {
            checked: f.listening,
            title: f.listening ? "\u53D6\u6D88\u76D1\u542C\uFF08\u4FDD\u7559\u5728\u76EE\u5F55\u4E2D\uFF09" : "\u6062\u590D\u76D1\u542C",
            onChange: (checked) => {
              f.listening = checked;
              const paused = data.friends.filter((x) => !x.listening).map((x) => x.id);
              void save({ "worlds.qqbot.pausedPrivates": paused.join(" ") }, "\u76D1\u542C\u79C1\u804A");
            }
          });
          const del = ui.button("\u274C", {
            size: "sm",
            variant: "danger",
            onClick: () => {
              const rest = data.friends.filter((x) => x.id !== f.id);
              void save({
                "worlds.qqbot.privates": rest.map((x) => x.id).join(" "),
                "worlds.qqbot.pausedPrivates": rest.filter((x) => !x.listening).map((x) => x.id).join(" ")
              }, "\u79C1\u804A\u76EE\u5F55").then(() => refreshOverview());
            }
          });
          del.classList.add("listen-del-btn");
          del.title = "\u4ECE\u76D1\u542C\u76EE\u5F55\u5220\u9664";
          friendTable.addRow([{ text: String(f.id), cls: "mono" }, f.nickname || "\u2014", listen.el, del]);
        }
      }
      friendSheet.appendChild(friendTable.el);
      grid.appendChild(friendSheet);
      const groupSheet = document.createElement("div");
      groupSheet.className = "listen-col";
      const groupAdder = makeAdder(
        "worlds.qqbot.groups",
        "\u7FA4\u76EE\u5F55",
        "\u8F93\u5165\u8981\u76D1\u542C\u7684\u7FA4\u53F7\uFF0C\u591A\u4E2A\u7528\u7A7A\u683C\u6216\u9017\u53F7\u5206\u9694",
        () => data.groups.map((x) => x.id),
        () => data.groups.filter((x) => !x.listening).map((x) => x.id)
      );
      const groupBar = ui.rowbar();
      const groupAdd = ui.button("\u6DFB\u52A0\u7FA4", {
        size: "sm",
        onClick: () => {
          groupAdder.wrap.style.display = "flex";
          groupAdder.input.focus();
        }
      });
      groupAdd.classList.add("listen-add-btn");
      const mentionAdder = makeMentionAdder();
      const mentionAdd = ui.button("\u6DFB\u52A0\u4EC5\u63A5\u6536\u70B9\u540D\u63D0\u9192\u7684\u7FA4", {
        size: "sm",
        onClick: () => {
          mentionAdder.wrap.style.display = "flex";
          mentionAdder.input.focus();
        }
      });
      mentionAdd.classList.add("listen-add-btn");
      groupBar.append(groupAdd, mentionAdd);
      groupSheet.append(groupBar, groupAdder.wrap, mentionAdder.wrap);
      const groupTable = ui.table({ head: ["\u7FA4\u53F7", "\u7FA4\u540D", "\u76D1\u542C", "\u5220\u9664"], maxHeight: "calc(100vh - 380px)" });
      if (!data.groups.length) {
        groupTable.clear("\u8FD8\u6CA1\u6709\u52A0\u5165\u76D1\u542C\u76EE\u5F55\u3002\u70B9\u4E0A\u65B9\u300C\u6DFB\u52A0\u7FA4\u300D\u8F93\u5165\u7FA4\u53F7\u3002");
      } else {
        for (const g of data.groups) {
          const listen = ui.checkbox("", {
            checked: g.listening,
            title: g.listening ? "\u53D6\u6D88\u76D1\u542C\uFF08\u4FDD\u7559\u5728\u76EE\u5F55\u4E2D\uFF09" : "\u6062\u590D\u76D1\u542C",
            onChange: (checked) => {
              g.listening = checked;
              const paused = data.groups.filter((x) => !x.listening).map((x) => x.id);
              void save({ "worlds.qqbot.pausedGroups": paused.join(" ") }, "\u76D1\u542C\u7FA4");
            }
          });
          const del = ui.button("\u274C", {
            size: "sm",
            variant: "danger",
            onClick: () => {
              const rest = data.groups.filter((x) => x.id !== g.id);
              void save({
                "worlds.qqbot.groups": rest.map((x) => x.id).join(" "),
                "worlds.qqbot.pausedGroups": rest.filter((x) => !x.listening).map((x) => x.id).join(" ")
              }, "\u7FA4\u76EE\u5F55").then(() => refreshOverview());
            }
          });
          del.classList.add("listen-del-btn");
          del.title = "\u4ECE\u76D1\u542C\u76EE\u5F55\u5220\u9664";
          groupTable.addRow([{ text: String(g.id), cls: "mono" }, g.name || "\u2014", listen.el, del]);
        }
      }
      groupSheet.appendChild(groupTable.el);
      const mentionTitle = document.createElement("div");
      mentionTitle.className = "listen-subtitle";
      mentionTitle.textContent = "\u4EC5\u63A5\u6536\u70B9\u540D\u63D0\u9192\u7684\u7FA4";
      mentionTitle.title = "@\u3001\u6233\u4E00\u6233\u6216\u5524\u9192\u8BCD\u624D\u63D0\u9192\uFF1B\u53EA\u8BFB\uFF0C\u4E0D\u80FD\u53D1\u8A00\u3002";
      const mentionTable = ui.table({ head: ["\u7FA4\u53F7", "\u7FA4\u540D", "\u5220\u9664"], maxHeight: "calc(100vh - 380px)" });
      if (!(data.mentionGroups || []).length) {
        mentionTable.clear("\u8FD8\u6CA1\u6709\u6DFB\u52A0\u4EC5\u63A5\u6536\u70B9\u540D\u63D0\u9192\u7684\u7FA4\u3002\u70B9\u4E0A\u65B9\u300C\u6DFB\u52A0\u4EC5\u63A5\u6536\u70B9\u540D\u63D0\u9192\u7684\u7FA4\u300D\u8F93\u5165\u7FA4\u53F7\u3002");
      } else {
        for (const m of data.mentionGroups || []) {
          const del = ui.button("\u274C", {
            size: "sm",
            variant: "danger",
            onClick: () => {
              const rest = (data.mentionGroups || []).filter((x) => x.id !== m.id);
              void save({ "worlds.qqbot.mentionOnlyGroups": rest.map((x) => x.id).join(" ") }, "\u4EC5\u63A5\u6536\u70B9\u540D\u63D0\u9192\u7684\u7FA4").then(() => refreshOverview());
            }
          });
          del.classList.add("listen-del-btn");
          del.title = "\u4ECE\u4EC5\u63A5\u6536\u70B9\u540D\u63D0\u9192\u540D\u5355\u5220\u9664";
          mentionTable.addRow([{ text: String(m.id), cls: "mono" }, m.name || "\u2014", del]);
        }
      }
      groupSheet.append(mentionTitle, mentionTable.el);
      grid.appendChild(groupSheet);
      host.appendChild(grid);
    };
    const load = async () => {
      status.textContent = "\u52A0\u8F7D\u76D1\u542C\u72B6\u6001\u2026";
      status.classList.remove("bad");
      try {
        render(await ctx.invoke("getListenOverview"));
      } catch (e) {
        status.textContent = `\u76D1\u542C\u72B6\u6001\u8BFB\u53D6\u5931\u8D25\uFF1A${errText(e)}`;
        status.classList.add("bad");
        host.className = "listen-stage is-empty";
        host.replaceChildren(ui.placeholder("\u76D1\u542C\u72B6\u6001\u8BFB\u53D6\u5931\u8D25\uFF0C\u8BF7\u70B9\u300C\u5237\u65B0\u300D\u91CD\u8BD5\u3002"));
      }
    };
    refreshOverview = () => {
      void load();
    };
    const MODE_KEY = "worlds.qqbot.mode";
    let configArea = null;
    let values = {};
    let propMap = /* @__PURE__ */ new Map();
    let currentMode = "reverse";
    let rebuildRight = () => {
    };
    const saveConfig = (key, value) => {
      values[key] = value;
      status.textContent = `\u6B63\u5728\u4FDD\u5B58 ${key.split(".").pop()}\u2026`;
      status.classList.remove("bad");
      if (key === MODE_KEY) rebuildRight();
      void ctx.setConfig("world:qqbot", { [key]: value }).then(
        () => {
          status.textContent = `${key.split(".").pop()} \u5DF2\u4FDD\u5B58 \u2713${propMap.get(key)?.xHot ? " \u5373\u65F6\u751F\u6548" : " \u91CD\u542F\u8FDE\u63A5\u540E\u751F\u6548"}`;
          status.classList.remove("bad");
        },
        (e) => {
          status.textContent = `\u4FDD\u5B58 ${key.split(".").pop()} \u5931\u8D25\uFF1A${errText(e)}`;
          status.classList.add("bad");
        }
      );
    };
    const fieldFor = (key, opts) => {
      const def = propMap.get(key);
      if (!def) return null;
      const displayDef = opts?.description ? { ...def, description: opts.description } : def;
      return renderField(ctx, displayDef, values[key], (v) => saveConfig(key, v), {
        hideRestartHint: opts?.hideRestartHint,
        inlineBoolean: opts?.inlineBoolean
      });
    };
    const renderConfig = (s) => {
      values = { ...s.values };
      propMap = new Map(s.properties.map((d) => [d.key, d]));
      configArea?.remove();
      const area = document.createElement("div");
      area.className = "listen-connect-area";
      const grid = ui.h("div", "listen-grid");
      const left = ui.sheet({ title: "\u8FDE\u63A5\u64CD\u4F5C" });
      const addRestartHint = (sheet) => {
        const head = sheet.el.querySelector("h3");
        if (!head) return;
        const hint = document.createElement("span");
        hint.className = "listen-restart-hint";
        hint.textContent = "\u91CD\u542F\u540E\u751F\u6548";
        head.appendChild(hint);
      };
      addRestartHint(left);
      const link = document.createElement("a");
      link.href = TUTORIAL_URL;
      link.target = "_blank";
      link.rel = "noreferrer noopener";
      link.textContent = "\u{1F4D8} \u4F7F\u7528\u6559\u7A0B";
      link.style.fontSize = "13px";
      link.style.textDecoration = "none";
      link.style.color = "var(--accent, #16a34a)";
      link.title = "\u65B0\u7A97\u53E3\u6253\u5F00\u63A5\u5165\u6559\u7A0B";
      const restart = ui.button("\u91CD\u542F\u8FDE\u63A5", {
        size: "sm",
        onClick: () => {
          restart.disabled = true;
          restart.textContent = "\u91CD\u542F\u4E2D\u2026";
          status.textContent = "\u6B63\u5728\u91CD\u542F\u8FDE\u63A5\u2026";
          status.classList.remove("bad");
          void ctx.invoke("restartConnection", []).then(
            (r) => {
              const res = r;
              status.textContent = res?.message ?? (res?.ok ? "\u5DF2\u91CD\u542F\u8FDE\u63A5\u3002" : "\u91CD\u542F\u5931\u8D25\u3002");
              if (res?.target) restart.textContent = `\u5DF2\u91CD\u542F \xB7 ${res.target}`;
            },
            (e) => {
              status.textContent = `\u91CD\u542F\u5931\u8D25\uFF1A${errText(e)}`;
              status.classList.add("bad");
            }
          ).finally(() => {
            restart.disabled = false;
            ctx.timeout(() => {
              restart.textContent = "\u91CD\u542F\u8FDE\u63A5";
            }, 4e3);
          });
        }
      });
      restart.title = "\u6309\u5F53\u524D\u914D\u7F6E\u91CD\u5EFA OneBot \u8FDE\u63A5\uFF08\u6539\u5B8C\u8FDE\u63A5\u53C2\u6570\u70B9\u4E00\u4E0B\u5373\u53EF\u751F\u6548\uFF09";
      const leftBar = ui.rowbar();
      leftBar.append(link, restart);
      left.body.appendChild(leftBar);
      currentMode = String(values[MODE_KEY] ?? "reverse") === "forward" ? "forward" : "reverse";
      const modeInfo = [
        {
          value: "reverse",
          label: "reverse\uFF08\u53CD\u5411\u8FDE\u63A5\uFF09",
          summary: "Cortico \u5F00 WebSocket \u670D\u52A1\u7AEF\uFF0CNapCat / SnowLuma \u4E3B\u52A8\u8FDE\u5165\uFF1B\u5730\u5740\u3001\u7AEF\u53E3\u548C\u8DEF\u5F84\u9700\u4E0E\u534F\u8BAE\u7AEF\u300C\u8BBE\u7F6E\u53CD\u5411\u5BA2\u6237\u7AEF\u300D\u4E00\u81F4\u3002"
        },
        {
          value: "forward",
          label: "forward\uFF08\u6B63\u5411\u8FDE\u63A5\uFF09",
          summary: "Cortico \u4E3B\u52A8\u8FDE\u63A5\u534F\u8BAE\u7AEF\u7684\u6B63\u5411 WebSocket \u670D\u52A1\uFF1B\u5730\u5740\u586B\u534F\u8BAE\u7AEF\u300C\u8BBE\u7F6E\u6B63\u5411\u670D\u52A1\u5668\u300D\u7ED9\u51FA\u7684 wsUrl\u3002"
        }
      ];
      const modeSelect = ui.select({
        value: currentMode,
        options: modeInfo.map((m) => ({ value: m.value, label: m.label })),
        onChange: (v) => {
          currentMode = v === "forward" ? "forward" : "reverse";
          saveConfig(MODE_KEY, currentMode);
        }
      });
      left.body.appendChild(ui.field("\u8FDE\u63A5\u6A21\u5F0F", modeSelect));
      const modeList = document.createElement("div");
      modeList.className = "delivery-mode-list listen-mode-list";
      for (const m of modeInfo) {
        const item = document.createElement("div");
        item.className = "delivery-mode-item";
        const name = document.createElement("div");
        name.className = "delivery-mode-name";
        name.textContent = m.label;
        const summary = document.createElement("div");
        summary.className = "delivery-mode-desc";
        summary.textContent = m.summary;
        item.append(name, summary);
        modeList.appendChild(item);
      }
      left.body.appendChild(modeList);
      const makeRight = (mode) => {
        const reverse = mode !== "forward";
        const right2 = ui.sheet({ title: "" });
        addRestartHint(right2);
        const keys = reverse ? ["worlds.qqbot.wsHost", "worlds.qqbot.wsPort", "worlds.qqbot.wsPath", "worlds.qqbot.token"] : ["worlds.qqbot.wsUrl", "worlds.qqbot.token"];
        for (const key of keys) {
          const field = fieldFor(key, {
            hideRestartHint: true,
            description: key === "worlds.qqbot.token" ? reverse ? "\u53CD\u5411\u8FDE\u63A5\uFF1ACortico \u4F1A\u81EA\u52A8\u751F\u6210\u5E76\u4FDD\u5B58 Token \u5230 dataDir/reverse-token.txt\uFF1B\u628A\u5B83\u590D\u5236\u5230\u534F\u8BAE\u7AEF\u300C\u8BBE\u7F6E\u53CD\u5411\u5BA2\u6237\u7AEF\u300D\u7684\u9274\u6743 Token \u5E76\u4FDD\u5B58\u3002" : "\u6B63\u5411\u8FDE\u63A5\uFF1A\u586B\u534F\u8BAE\u7AEF\u300C\u8BBE\u7F6E\u6B63\u5411\u670D\u52A1\u5668\u300D\u91CC\u914D\u7F6E\u7684\u9274\u6743 Token\uFF1B\u534F\u8BAE\u7AEF\u672A\u542F\u7528 Token \u65F6\u7559\u7A7A\u3002" : void 0
          });
          if (field) right2.body.appendChild(field);
        }
        return right2;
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
        renderConfig(await ctx.invoke("config", ["world:qqbot", "", true]));
      } catch (e) {
        status.textContent = `\u8FDE\u63A5\u914D\u7F6E\u8BFB\u53D6\u5931\u8D25\uFF1A${errText(e)}`;
        status.classList.add("bad");
      }
    };
    void load();
    void loadConfig();
  }
};
var DELIVERY_MODE_KEY = "worlds.qqbot.receiveMode";
var DELIVERY_MODES = [
  {
    value: "passive",
    label: "\u88AB\u52A8\u6295\u9012",
    summary: "\u6536\u5230\u6D88\u606F\u5C31\u6CBF\u7528\u539F\u6765\u7684\u81EA\u52A8\u6295\u9012\u884C\u4E3A\uFF1A\u4E0D\u7F13\u51B2\u3001\u4E0D\u4E3B\u52A8\u67E5\u6536\uFF0C\u9002\u5408\u5E0C\u671B\u4FDD\u6301\u5373\u65F6\u54CD\u5E94\u7684\u7528\u6CD5\u3002"
  },
  {
    value: "active",
    label: "\u4E3B\u52A8\u67E5\u6536",
    summary: "\u666E\u901A\u6D88\u606F\u53EA\u8FDB\u672A\u8BFB\u7BB1\uFF0C\u7531 bot \u7528 qq_inbox \u4E3B\u52A8\u67E5\u770B\uFF1B\u968F\u673A\u4E3B\u52A8\u95F2\u804A\u548C\u7A7A\u95F4\u81EA\u52A8\u53D1\u5E16/\u56DE\u590D\u6682\u505C\uFF0C\u5B9A\u65F6\u95F9\u949F\u4ECD\u751F\u6548\u3002"
  },
  {
    value: "hybrid",
    label: "\u6DF7\u5408\u6A21\u5F0F",
    summary: "\u79C1\u804A\u3001@\u3001\u5524\u9192\u8BCD\u3001\u5F15\u7528\u5524\u9192\u3001\u6233\u4E00\u6233\u548C\u4E34\u65F6\u63A5\u7BA1\u5B9E\u65F6\u6295\u9012\uFF1B\u5176\u4F59\u7FA4\u6D88\u606F\u8FDB\u672A\u8BFB\u7BB1\uFF0C\u7B49 bot \u4E3B\u52A8\u67E5\u6536\u3002"
  },
  {
    value: "batch",
    label: "\u6279\u91CF\u6295\u9012",
    summary: "\u5206\u6D41\u89C4\u5219\u540C\u6DF7\u5408\uFF1B\u666E\u901A\u7FA4\u6D88\u606F\u5148\u5B58\u8FDB\u6BCF\u7FA4\u72EC\u7ACB\u672A\u8BFB\u7BB1\uFF0C\u6EE1\u4E0A\u9650\u540E\u56FA\u5B9A\u5EF6\u8FDF\u63A8\u9001\uFF0C\u672A\u6EE1\u5219\u6309\u6C89\u9ED8\u65F6\u95F4\u63A8\u9001\uFF0C\u5524\u9192\u65F6\u4E00\u6B21\u63A8\u5B8C\u79EF\u538B\u3002"
  }
];
function fixedOffsetZone(hours) {
  if (hours === 0) return "UTC";
  return hours > 0 ? `Etc/GMT-${hours}` : `Etc/GMT+${Math.abs(hours)}`;
}
function timezoneHour(value) {
  try {
    const raw = new Intl.DateTimeFormat("en-US", {
      timeZone: value,
      timeZoneName: "shortOffset"
    }).formatToParts(/* @__PURE__ */ new Date()).find((p) => p.type === "timeZoneName")?.value ?? "";
    const match = raw.match(/GMT([+-])(\d{1,2})(?::(\d{2}))?/);
    if (!match) return 0;
    const hour = Number(match[2]) + Number(match[3] ?? 0) / 60;
    return match[1] === "-" ? -hour : hour;
  } catch {
    return 8;
  }
}
var deliveryPanel = {
  mount(ctx) {
    const ui = ctx.ui;
    const page = document.createElement("div");
    const status = ui.msgline("\u52A0\u8F7D\u6295\u9012\u8BBE\u7F6E\u2026");
    const host = document.createElement("div");
    host.className = "delivery-stage";
    page.append(status, host);
    ctx.root.appendChild(page);
    const errText = (e) => e instanceof Error ? e.message : String(e);
    let values = {};
    let propMap = /* @__PURE__ */ new Map();
    let modeHost = null;
    let currentMode = "hybrid";
    let onValuesChanged = () => {
    };
    const saveConfig = (key, value) => {
      values[key] = value;
      onValuesChanged();
      status.textContent = `\u6B63\u5728\u4FDD\u5B58 ${key.split(".").pop()}\u2026`;
      status.classList.remove("bad");
      void ctx.setConfig("world:qqbot", { [key]: value }).then(
        () => {
          status.textContent = `${key.split(".").pop()} \u5DF2\u4FDD\u5B58 \u2713${propMap.get(key)?.xHot ? " \u5373\u65F6\u751F\u6548" : " \u91CD\u542F\u540E\u751F\u6548"}`;
          status.classList.remove("bad");
        },
        (e) => {
          status.textContent = `\u4FDD\u5B58 ${key.split(".").pop()} \u5931\u8D25\uFF1A${errText(e)}`;
          status.classList.add("bad");
        }
      );
    };
    const fieldFor = (key) => {
      const def = propMap.get(key);
      if (!def) return null;
      return renderField(ctx, def, values[key], (v) => saveConfig(key, v), {
        infoOnly: true,
        inlineBoolean: true,
        hideRestartHint: true
      });
    };
    const fieldHint = (text) => {
      const hint = document.createElement("div");
      hint.className = "delivery-field-hint";
      hint.textContent = text;
      return hint;
    };
    const compactNumber = (key, label, unit, hint) => {
      const def = propMap.get(key);
      if (!def) return null;
      const wrap = document.createElement("div");
      wrap.className = "delivery-field";
      const lab = document.createElement("div");
      lab.className = "delivery-field-label";
      lab.textContent = label;
      if (def.description) lab.appendChild(infoBadge(def.description));
      const control = document.createElement("div");
      control.className = "delivery-number";
      const commit = (v) => saveConfig(key, def.type === "integer" ? parseInt(v || "0", 10) : parseFloat(v || "0"));
      const input = ui.input({
        value: values[key] == null ? "" : String(values[key]),
        type: "number",
        onChange: commit,
        onCommit: commit
      });
      control.appendChild(input);
      if (unit) {
        const suffix = document.createElement("span");
        suffix.className = "delivery-unit";
        suffix.textContent = unit;
        control.appendChild(suffix);
      }
      wrap.append(lab, control);
      if (hint) wrap.appendChild(fieldHint(hint));
      return wrap;
    };
    const compactToggle = (key, label, hint) => {
      const def = propMap.get(key);
      if (!def) return null;
      const wrap = document.createElement("div");
      wrap.className = "delivery-field delivery-toggle-field";
      const cb = ui.checkbox(label, {
        checked: values[key] === true,
        onChange: (v) => saveConfig(key, v)
      });
      cb.el.classList.add("delivery-toggle");
      if (def.description) cb.el.appendChild(infoBadge(def.description));
      wrap.appendChild(cb.el);
      if (hint) wrap.appendChild(fieldHint(hint));
      return wrap;
    };
    const compactText = (key, label, rows = 2, hint) => {
      const def = propMap.get(key);
      if (!def) return null;
      const wrap = document.createElement("div");
      wrap.className = "delivery-field";
      const lab = document.createElement("div");
      lab.className = "delivery-field-label";
      lab.textContent = label;
      if (def.description) lab.appendChild(infoBadge(def.description));
      const input = ui.textarea({
        value: values[key] == null ? "" : String(values[key]),
        rows,
        onChange: (v) => saveConfig(key, v),
        onCommit: (v) => saveConfig(key, v)
      });
      wrap.append(lab, input);
      if (hint) wrap.appendChild(fieldHint(hint));
      return wrap;
    };
    const compactSelect = (key, label, labels, hint) => {
      const def = propMap.get(key);
      if (!def || !def.enum?.length) return null;
      const wrap = document.createElement("div");
      wrap.className = "delivery-field";
      const lab = document.createElement("div");
      lab.className = "delivery-field-label";
      lab.textContent = label;
      if (def.description) lab.appendChild(infoBadge(def.description));
      const value = def.enum.includes(String(values[key])) ? String(values[key]) : def.enum[0];
      const select = ui.select({
        value,
        options: def.enum.map((e) => ({ value: e, label: labels?.[e] ?? e })),
        onChange: (v) => saveConfig(key, v)
      });
      wrap.append(lab, select);
      if (hint) wrap.appendChild(fieldHint(hint));
      return wrap;
    };
    const makeBlock = (...children) => {
      const block = document.createElement("div");
      block.className = "delivery-limit-block";
      for (const child of children) if (child) block.appendChild(child);
      return block;
    };
    const blockHead = (text) => {
      const head = document.createElement("div");
      head.className = "delivery-subhead";
      head.textContent = text;
      return head;
    };
    const inlineToggleBlock = (key, label, description) => {
      const def = propMap.get(key);
      if (!def) return null;
      const row = document.createElement("div");
      row.className = "delivery-inline-row";
      const cb = ui.checkbox(label, {
        checked: values[key] === true,
        onChange: (v) => saveConfig(key, v)
      });
      cb.el.classList.add("delivery-toggle");
      const desc = document.createElement("span");
      desc.className = "delivery-inline-desc";
      desc.textContent = description;
      row.append(cb.el, desc);
      return makeBlock(row);
    };
    const inlineNumberBlock = (key, label, unit) => {
      const def = propMap.get(key);
      if (!def) return null;
      const row = document.createElement("div");
      row.className = "delivery-inline-number-row";
      const lab = document.createElement("span");
      lab.className = "delivery-inline-label";
      lab.textContent = label;
      const control = document.createElement("div");
      control.className = "delivery-number";
      const commit = (v) => saveConfig(key, def.type === "integer" ? parseInt(v || "0", 10) : parseFloat(v || "0"));
      const input = ui.input({
        value: values[key] == null ? "" : String(values[key]),
        type: "number",
        onChange: commit,
        onCommit: commit
      });
      control.appendChild(input);
      const suffix = document.createElement("span");
      suffix.className = "delivery-unit";
      suffix.textContent = unit;
      row.append(lab, control, suffix);
      return makeBlock(row);
    };
    const toggleBlock = (key, label, hint) => {
      const field = compactToggle(key, label, hint);
      return field ? makeBlock(field) : null;
    };
    const textBlock = (key, label, hint) => {
      const field = compactText(key, label, 1, hint);
      return field ? makeBlock(field) : null;
    };
    const rebuildMode = () => {
      if (!modeHost) return;
      modeHost.replaceChildren();
      onValuesChanged = () => {
      };
      if (currentMode === "batch") {
        const summary = document.createElement("div");
        summary.className = "delivery-summary";
        const refreshSummary = () => {
          const n = (key) => Number(values[key] ?? 0);
          summary.textContent = `\u6BCF\u7FA4\u6700\u591A ${n("worlds.qqbot.batchMaxMessages")} \u6761\uFF1B\u6EE1\u540E\u56FA\u5B9A\u7B49 ${n("worlds.qqbot.batchFullDelayMinutes")} \u5206\u949F\u63A8\u9001\uFF1B\u672A\u6EE1\u5219\u6C89\u9ED8 ${n("worlds.qqbot.batchSilenceMinutes")} \u5206\u949F\u540E\u5408\u5E76\u63A8\u9001\uFF1B\u5524\u9192\u65F6\u4E00\u6B21\u63A8\u5B8C\u5168\u90E8\u79EF\u538B\u3002`;
        };
        onValuesChanged = refreshSummary;
        refreshSummary();
        modeHost.appendChild(summary);
        const coreTitle = document.createElement("div");
        coreTitle.className = "delivery-col-title";
        coreTitle.textContent = "\u6838\u5FC3\u7F13\u51B2";
        const core = document.createElement("div");
        core.className = "delivery-param-grid";
        for (const field of [
          compactNumber("worlds.qqbot.batchMaxMessages", "\u672A\u8BFB\u4E0A\u9650", "\u6761", "\u6BCF\u7FA4\u6700\u591A\u4FDD\u7559"),
          compactNumber("worlds.qqbot.batchFullDelayMinutes", "\u6EE1\u540E\u5EF6\u8FDF", "\u5206\u949F", "\u8FBE\u5230\u4E0A\u9650\u540E\u56FA\u5B9A\u7B49\u5F85"),
          compactNumber("worlds.qqbot.batchSilenceMinutes", "\u672A\u6EE1\u6C89\u9ED8\u63A8\u9001", "\u5206\u949F", "\u6700\u540E\u4E00\u6761\u540E\u9759\u9ED8\u591A\u4E45")
        ]) {
          if (field) core.appendChild(field);
        }
        const wake = document.createElement("div");
        wake.className = "delivery-two-col";
        const wakeLeft = document.createElement("div");
        const wakeRight = document.createElement("div");
        const wakeLeftTitle = document.createElement("div");
        wakeLeftTitle.className = "delivery-col-title";
        wakeLeftTitle.textContent = "\u5524\u9192\u89E6\u53D1";
        const wakeRightTitle = document.createElement("div");
        wakeRightTitle.className = "delivery-col-title";
        wakeRightTitle.textContent = "\u63A5\u7BA1\u4E0E\u9632\u6296";
        wakeLeft.appendChild(wakeLeftTitle);
        wakeRight.appendChild(wakeRightTitle);
        for (const field of [
          compactText("worlds.qqbot.triggerKeywords", "\u5524\u9192\u5173\u952E\u8BCD", 2, "\u9017\u53F7\u6216\u6362\u884C\u5206\u9694\uFF1B\u7559\u7A7A\u5173\u95ED"),
          compactToggle("worlds.qqbot.replyWake", "\u5F15\u7528\u81EA\u5DF1\u65F6\u5524\u9192"),
          compactToggle("worlds.qqbot.groupPokeWake", "\u6233 bot \u89C6\u4E3A\u5524\u9192")
        ]) {
          if (field) wakeLeft.appendChild(field);
        }
        for (const field of [
          compactNumber("worlds.qqbot.followWindowMinutes", "\u5524\u9192\u540E\u4E34\u65F6\u63A5\u7BA1", "\u5206\u949F", "0 = \u5173\u95ED\u63A5\u7BA1"),
          compactNumber("worlds.qqbot.wakeDebounceSeconds", "\u9632\u6296\u7B49\u5F85", "\u79D2", "0 = \u5173\u95ED\u9632\u6296"),
          compactNumber("worlds.qqbot.wakeDebounceMaxMessages", "\u9632\u6296\u5C01\u9876", "\u6761", "\u540C\u4E00\u4E2A\u4EBA\u6700\u591A\u6512\u51E0\u6761")
        ]) {
          if (field) wakeRight.appendChild(field);
        }
        wake.append(wakeLeft, wakeRight);
        modeHost.append(coreTitle, core, wake);
      } else if (currentMode === "hybrid") {
        const wake = document.createElement("div");
        wake.className = "delivery-two-col";
        const wakeLeft = document.createElement("div");
        const wakeRight = document.createElement("div");
        const wakeLeftTitle = document.createElement("div");
        wakeLeftTitle.className = "delivery-col-title";
        wakeLeftTitle.textContent = "\u5524\u9192\u89E6\u53D1";
        const wakeRightTitle = document.createElement("div");
        wakeRightTitle.className = "delivery-col-title";
        wakeRightTitle.textContent = "\u63A5\u7BA1\u4E0E\u9632\u6296";
        wakeLeft.appendChild(wakeLeftTitle);
        wakeRight.appendChild(wakeRightTitle);
        for (const field of [
          compactText("worlds.qqbot.triggerKeywords", "\u5524\u9192\u5173\u952E\u8BCD", 2, "\u9017\u53F7\u6216\u6362\u884C\u5206\u9694\uFF1B\u7559\u7A7A\u5173\u95ED"),
          compactToggle("worlds.qqbot.replyWake", "\u5F15\u7528\u81EA\u5DF1\u65F6\u5524\u9192"),
          compactToggle("worlds.qqbot.groupPokeWake", "\u6233 bot \u89C6\u4E3A\u5524\u9192"),
          compactNumber("worlds.qqbot.historyBackfillLimit", "\u5524\u9192\u65F6\u9644\u5E26\u66F4\u65E9\u5386\u53F2", "\u6761", "\u5728\u672A\u8BFB\u4E0A\u4E0B\u6587\u4E4B\u5916\u9644\u5E26\uFF1B0 = \u4E0D\u9644\u5E26")
        ]) {
          if (field) wakeLeft.appendChild(field);
        }
        for (const field of [
          compactNumber("worlds.qqbot.followWindowMinutes", "\u5524\u9192\u540E\u4E34\u65F6\u63A5\u7BA1", "\u5206\u949F", "0 = \u5173\u95ED\u63A5\u7BA1"),
          compactNumber("worlds.qqbot.wakeDebounceSeconds", "\u9632\u6296\u7B49\u5F85", "\u79D2", "0 = \u5173\u95ED\u9632\u6296"),
          compactNumber("worlds.qqbot.wakeDebounceMaxMessages", "\u9632\u6296\u5C01\u9876", "\u6761", "\u540C\u4E00\u4E2A\u4EBA\u6700\u591A\u6512\u51E0\u6761")
        ]) {
          if (field) wakeRight.appendChild(field);
        }
        wake.append(wakeLeft, wakeRight);
        modeHost.appendChild(wake);
      } else if (currentMode === "active") {
        const note = document.createElement("div");
        note.className = "delivery-empty";
        note.textContent = "\u4E3B\u52A8\u67E5\u6536\u6CA1\u6709\u5176\u4ED6\u4E13\u5C5E\u53C2\u6570\u3002\u666E\u901A\u6D88\u606F\u8FDB\u5165\u672A\u8BFB\u7BB1\uFF0C\u7531 bot \u4E3B\u52A8 peek/read\uFF1B\u79C1\u804A\u59CB\u7EC8\u76F4\u6295\u89C1\u672C\u680F\uFF0C\u8F93\u5165\u8282\u6D41\u548C\u65AD\u6863\u8865\u6536\u89C1\u5171\u901A\u8BBE\u7F6E\uFF0C\u7FA4\u6210\u5458\u52A0\u5165/\u9000\u51FA\u76F4\u6295\u89C1\u300C\u7FA4\u7BA1\u7406\u300D\u9875\u3002";
        modeHost.appendChild(note);
        const direct = fieldFor("worlds.qqbot.alwaysDirectPrivate");
        if (direct) modeHost.appendChild(direct);
      } else {
        const note = document.createElement("div");
        note.className = "delivery-empty";
        note.textContent = "\u88AB\u52A8\u6295\u9012\u6CBF\u7528\u539F\u81EA\u52A8\u6295\u9012\u884C\u4E3A\uFF0C\u6CA1\u6709\u4E13\u5C5E\u53C2\u6570\u3002\u9700\u8981\u65F6\u53EF\u8C03\u6574\u4E0B\u65B9\u7684\u5171\u901A\u8BBE\u7F6E\u3002";
        modeHost.appendChild(note);
      }
    };
    const renderConfig = (s) => {
      values = { ...s.values };
      propMap = new Map(s.properties.map((d) => [d.key, d]));
      currentMode = String(values[DELIVERY_MODE_KEY] ?? "hybrid");
      if (!DELIVERY_MODES.some((m) => m.value === currentMode)) currentMode = "hybrid";
      host.replaceChildren();
      const grid = ui.h("div", "delivery-grid");
      const left = ui.sheet({ title: "\u6D88\u606F\u6295\u9012\u6A21\u5F0F" });
      const leftTitle = left.el.querySelector("h3");
      if (leftTitle) {
        const restart = document.createElement("span");
        restart.className = "delivery-restart-hint";
        restart.textContent = "\u91CD\u542F\u540E\u751F\u6548";
        leftTitle.appendChild(restart);
      }
      const modeSelect = ui.select({
        value: currentMode,
        options: DELIVERY_MODES.map((m) => ({ value: m.value, label: m.label })),
        onChange: (v) => {
          currentMode = DELIVERY_MODES.some((m) => m.value === v) ? v : "hybrid";
          saveConfig(DELIVERY_MODE_KEY, currentMode);
          rebuildMode();
        }
      });
      left.body.appendChild(ui.field("\u6A21\u5F0F", modeSelect));
      modeHost = document.createElement("div");
      modeHost.className = "delivery-mode-body";
      left.body.appendChild(modeHost);
      const right = ui.sheet({ title: "\u56DB\u79CD\u6A21\u5F0F\u8BF4\u660E" });
      const modeList = document.createElement("div");
      modeList.className = "delivery-mode-list";
      for (const m of DELIVERY_MODES) {
        const item = document.createElement("div");
        item.className = "delivery-mode-item";
        const name = document.createElement("div");
        name.className = "delivery-mode-name";
        name.textContent = `${m.label}\uFF08${m.value}\uFF09`;
        const summary = document.createElement("div");
        summary.className = "delivery-mode-desc";
        summary.textContent = m.summary;
        item.append(name, summary);
        modeList.appendChild(item);
      }
      right.body.appendChild(modeList);
      grid.append(left.el, right.el);
      host.appendChild(grid);
      rebuildMode();
      const common = ui.foldSheet("delivery-common", {
        title: "\u5168\u6A21\u5F0F\u5171\u901A\u8BBE\u7F6E"
      });
      common.note.textContent = "\u63A5\u6536\u4FA7 / \u53D1\u9001\u4FA7 / \u8EAB\u4EFD / \u65F6\u95F4";
      common.body.classList.add("delivery-common-font");
      const limits = document.createElement("div");
      limits.className = "delivery-common-limits";
      const leftLimits = document.createElement("div");
      leftLimits.className = "delivery-limit-column";
      const rightLimits = document.createElement("div");
      rightLimits.className = "delivery-limit-column";
      const antiBlock = document.createElement("div");
      antiBlock.className = "delivery-limit-block";
      const antiHead = document.createElement("div");
      antiHead.className = "delivery-subhead";
      antiHead.textContent = "\u9632\u5237 / \u8BDD\u9898\u7ED3\u675F";
      const antiEnabled = values["worlds.qqbot.antiLoop.enabled"] === true;
      const antiBody = document.createElement("div");
      antiBody.className = "delivery-mini-grid";
      for (const field of [
        compactNumber("worlds.qqbot.antiLoop.maxConsecutiveBotTurns", "\u8FDE\u7EED\u53D1\u8A00\u4E0A\u9650", "\u6B21"),
        compactNumber("worlds.qqbot.antiLoop.idleToEndSec", "\u5BF9\u65B9\u9759\u9ED8\u6536\u5C3E", "\u79D2")
      ]) {
        if (field) antiBody.appendChild(field);
      }
      antiBody.style.display = antiEnabled ? "grid" : "none";
      const antiToggle = ui.checkbox("\u8BDD\u9898\u81EA\u52A8\u7ED3\u675F", {
        checked: antiEnabled,
        onChange: (v) => {
          saveConfig("worlds.qqbot.antiLoop.enabled", v);
          antiBody.style.display = v ? "grid" : "none";
        }
      });
      antiToggle.el.classList.add("delivery-toggle");
      const antiDef = propMap.get("worlds.qqbot.antiLoop.enabled");
      if (antiDef?.description) antiToggle.el.appendChild(infoBadge(antiDef.description));
      antiBlock.append(antiHead, antiToggle.el, antiBody, fieldHint("\u8FDE\u7EED\u53D1\u8A00\u8FC7\u591A\u6216\u5BF9\u65B9\u957F\u65F6\u95F4\u6C89\u9ED8\u65F6\u81EA\u52A8\u6536\u5C3E\uFF1B\u4F1A\u5F71\u54CD\u4E3B\u52A8\u6D88\u606F\u3002"));
      const groupBlock = document.createElement("div");
      groupBlock.className = "delivery-limit-block";
      const groupHead = document.createElement("div");
      groupHead.className = "delivery-subhead";
      groupHead.textContent = "\u7FA4\u804A\u9650\u901F";
      const groupEnabled = values["worlds.qqbot.groupSpeak.enabled"] === true;
      const groupBody = document.createElement("div");
      groupBody.className = "delivery-mini-grid";
      for (const field of [
        compactNumber("worlds.qqbot.groupSpeak.maxPerWindow", "\u7A97\u53E3\u5185\u6700\u591A", "\u6761"),
        compactNumber("worlds.qqbot.groupSpeak.windowSec", "\u7A97\u53E3\u957F\u5EA6", "\u79D2")
      ]) {
        if (field) groupBody.appendChild(field);
      }
      groupBody.style.display = groupEnabled ? "grid" : "none";
      const groupToggle = ui.checkbox("\u7FA4\u804A\u53D1\u8A00\u9650\u901F", {
        checked: groupEnabled,
        onChange: (v) => {
          saveConfig("worlds.qqbot.groupSpeak.enabled", v);
          groupBody.style.display = v ? "grid" : "none";
        }
      });
      groupToggle.el.classList.add("delivery-toggle");
      const groupDef = propMap.get("worlds.qqbot.groupSpeak.enabled");
      if (groupDef?.description) groupToggle.el.appendChild(infoBadge(groupDef.description));
      groupBlock.append(groupHead, groupToggle.el, groupBody, fieldHint("\u5305\u542B\u4E3B\u52A8\u53D1\u8A00\u548C\u56DE\u590D\uFF0C\u7528\u6765\u9632\u6B62\u5237\u5C4F/\u6B7B\u5FAA\u73AF\u3002"));
      const intervalBlock = document.createElement("div");
      intervalBlock.className = "delivery-limit-block";
      const intervalHead = document.createElement("div");
      intervalHead.className = "delivery-subhead";
      intervalHead.textContent = "\u7FA4\u804A\u8F93\u5165\u6700\u5C0F\u95F4\u9694";
      const intervalBody = document.createElement("div");
      intervalBody.className = "delivery-mini-grid";
      for (const field of [
        compactNumber("worlds.qqbot.inputMinIntervalSec", "\u6700\u5C0F\u95F4\u9694", "\u79D2"),
        compactNumber("worlds.qqbot.inputMaxMessagesPerWindow", "\u6700\u591A\u9644\u5E26", "\u6761")
      ]) {
        if (field) intervalBody.appendChild(field);
      }
      intervalBlock.append(intervalHead, intervalBody, fieldHint("\u53EA\u4F5C\u7528\u4E8E\u7FA4\u804A\uFF1B\u95F4\u9694\u5185\u5148\u79EF\u538B\uFF0C\u5230\u671F\u5408\u5E76\uFF0C0 = \u5173\u95ED\u3002"));
      const gapBlock = document.createElement("div");
      gapBlock.className = "delivery-limit-block";
      const gapHead = document.createElement("div");
      gapHead.className = "delivery-subhead";
      gapHead.textContent = "\u65AD\u6863\u8865\u6536";
      const gapEnabled = values["worlds.qqbot.gapRecovery.enabled"] === true;
      const gapBody = document.createElement("div");
      gapBody.className = "delivery-mini-grid";
      for (const field of [
        compactNumber("worlds.qqbot.gapRecovery.groupStaleMinutes", "\u7FA4\u804A\u8865\u6863\u65F6\u9650", "\u5206\u949F"),
        compactNumber("worlds.qqbot.gapRecovery.maxMessages", "\u5355\u4F1A\u8BDD\u6700\u591A\u8865\u6536", "\u6761")
      ]) {
        if (field) gapBody.appendChild(field);
      }
      gapBody.style.display = gapEnabled ? "grid" : "none";
      const gapToggle = ui.checkbox("\u542F\u7528\u65AD\u6863\u8865\u6536", {
        checked: gapEnabled,
        onChange: (v) => {
          saveConfig("worlds.qqbot.gapRecovery.enabled", v);
          gapBody.style.display = v ? "grid" : "none";
        }
      });
      gapToggle.el.classList.add("delivery-toggle");
      const gapDef = propMap.get("worlds.qqbot.gapRecovery.enabled");
      if (gapDef?.description) gapToggle.el.appendChild(infoBadge(gapDef.description));
      gapBlock.append(gapHead, gapToggle.el, gapBody, fieldHint("\u91CD\u8FDE\u6216\u5E8F\u53F7\u8DF3\u6863\u65F6\u7528 OneBot \u5386\u53F2\u63A5\u53E3\u8865\u56DE\uFF1B\u7FA4\u804A\u8D85\u8FC7\u65F6\u9650\u53EA\u8FDB\u672A\u8BFB\u7BB1\u3002"));
      const replyBlock = document.createElement("div");
      replyBlock.className = "delivery-limit-block";
      const replyHead = document.createElement("div");
      replyHead.className = "delivery-subhead";
      replyHead.textContent = "\u5F15\u7528\u539F\u6D88\u606F";
      const replyMaxGap = compactNumber(
        "worlds.qqbot.replyMaxGapSec",
        "\u6700\u957F\u95F4\u9694",
        "\u79D2",
        "0 = \u4E0D\u9650\u5236\u65F6\u95F4\uFF1B\u4ECD\u53D7\u672C\u5730\u6700\u8FD1 2000 \u6761\u5FEB\u7167\u9650\u5236"
      );
      if (replyMaxGap) replyBlock.append(replyHead, replyMaxGap);
      const timeBlock = document.createElement("div");
      timeBlock.className = "delivery-limit-block";
      const timeHead = document.createElement("div");
      timeHead.className = "delivery-subhead";
      timeHead.textContent = "\u65F6\u95F4\u8BBE\u7F6E";
      const tzValue = String(values["worlds.qqbot.timezone"] ?? "Asia/Shanghai");
      let tzHour = Math.max(-12, Math.min(12, Math.round(timezoneHour(tzValue))));
      const tzControl = document.createElement("div");
      tzControl.className = "delivery-number timezone-number";
      const tzUtc = document.createElement("span");
      tzUtc.className = "delivery-unit timezone-utc";
      tzUtc.textContent = "UTC";
      const tzInput = ui.input({
        value: String(tzHour),
        type: "number"
      });
      tzInput.min = "-12";
      tzInput.max = "12";
      tzInput.step = "1";
      tzInput.inputMode = "numeric";
      tzInput.title = "\u53EF\u7528\u6846\u5185\u4E0A\u4E0B\u7BAD\u5934\u8C03\u6574";
      const commitTimezone = () => {
        const raw = tzInput.value.trim();
        const parsed = raw === "" ? NaN : Number(raw);
        const next = Number.isFinite(parsed) ? Math.max(-12, Math.min(12, Math.round(parsed))) : tzHour;
        tzInput.value = String(next);
        if (next === tzHour) return;
        tzHour = next;
        saveConfig("worlds.qqbot.timezone", fixedOffsetZone(next));
      };
      tzInput.addEventListener("change", commitTimezone);
      tzInput.addEventListener("keydown", (event) => {
        if (event.key !== "Enter") return;
        event.preventDefault();
        tzInput.blur();
      });
      tzControl.append(tzUtc, tzInput);
      const secondsToggle = compactToggle("worlds.qqbot.timeShowSeconds", "\u5F53\u524D\u65F6\u95F4\u7CBE\u786E\u5230\u79D2");
      const tzField = ui.field("\u65F6\u533A", tzControl);
      tzField.classList.add("timezone-row");
      timeBlock.append(timeHead, tzField);
      if (secondsToggle) {
        secondsToggle.classList.add("timezone-seconds");
        timeBlock.appendChild(secondsToggle);
      }
      const imageAttachBlock = inlineToggleBlock(
        "worlds.qqbot.deliverImageAttachments",
        "\u56FE\u7247\u4F5C\u4E3A\u6A21\u578B\u9644\u4EF6",
        "\u4E3B\u6A21\u578B\u9700\u652F\u6301\u770B\u56FE\uFF1B\u4E0D\u652F\u6301\u65F6\u5173\u6389\u5E76\u6539\u7528\u8F85\u52A9\u89C6\u89C9"
      );
      const autoVideoBlock = toggleBlock("worlds.qqbot.autoVideoLink", "\u7FA4\u89C6\u9891\u94FE\u63A5\u81EA\u52A8\u56DE\u4F20");
      const dropNoiseBlock = toggleBlock("worlds.qqbot.dropNoiseGroupText", "\u4E22\u5F03\u65E0\u7528\u4FE1\u606F");
      const forwardLimitBlock = inlineNumberBlock("worlds.qqbot.forwardExpandLimit", "\u8F6C\u53D1\u6700\u591A\u770B", "\u6761");
      const fileDirBlock = textBlock(
        "worlds.qqbot.fileDir",
        "\u6587\u4EF6\u5E93\u76EE\u5F55",
        "\u6536\u5230\u7684\u666E\u901A\u6587\u4EF6\uFF1B\u76F8\u5BF9\u90E8\u7F72\u6570\u636E\u76EE\u5F55\u6216\u7EDD\u5BF9\u8DEF\u5F84"
      );
      const privateRedirectBlock = toggleBlock("worlds.qqbot.allowPrivateRedirect", "\u79C1\u804A\u5206\u6D41");
      const mergeForwardBlock = toggleBlock("worlds.qqbot.forwardByMessageId", "\u5408\u5E76\u8F6C\u53D1");
      const imageDirBlock = makeBlock(
        compactText("worlds.qqbot.imageDir", "\u56FE\u7247\u5E93\u76EE\u5F55", 1, "\u4F9B\u53D1\u9001 [\u56FE\u7247:\u6587\u4EF6\u540D] \u4F7F\u7528\uFF1B\u76F8\u5BF9\u90E8\u7F72\u6570\u636E\u76EE\u5F55\u6216\u7EDD\u5BF9\u8DEF\u5F84"),
        compactSelect(
          "worlds.qqbot.imageTransport",
          "\u56FE\u7247\u53D1\u9001\u65B9\u5F0F",
          { auto: "\u81EA\u52A8", path: "\u672C\u5730\u8DEF\u5F84", base64: "Base64 \u5185\u8054" },
          "\u8FDC\u7A0B\u534F\u8BAE\u7AEF\u5EFA\u8BAE\u81EA\u52A8\u6216 Base64"
        )
      );
      const identityBlock = document.createElement("div");
      identityBlock.className = "delivery-limit-block";
      identityBlock.appendChild(blockHead("\u81EA\u79F0"));
      if (propMap.has("worlds.qqbot.selfName")) {
        const selfNameInput = ui.input({
          value: values["worlds.qqbot.selfName"] == null ? "" : String(values["worlds.qqbot.selfName"]),
          onChange: (v) => saveConfig("worlds.qqbot.selfName", v),
          onCommit: (v) => saveConfig("worlds.qqbot.selfName", v)
        });
        selfNameInput.classList.add("delivery-short-input");
        identityBlock.appendChild(selfNameInput);
      }
      const receiveTitle = document.createElement("div");
      receiveTitle.className = "delivery-col-title";
      receiveTitle.textContent = "\u63A5\u6536\u4FA7";
      const sendTitle = document.createElement("div");
      sendTitle.className = "delivery-col-title";
      sendTitle.textContent = "\u53D1\u9001\u4FA7";
      for (const block of [
        receiveTitle,
        imageAttachBlock,
        autoVideoBlock,
        dropNoiseBlock,
        forwardLimitBlock,
        intervalBlock,
        gapBlock,
        fileDirBlock,
        timeBlock
      ]) {
        if (block) leftLimits.appendChild(block);
      }
      for (const block of [
        sendTitle,
        privateRedirectBlock,
        mergeForwardBlock,
        imageDirBlock,
        antiBlock,
        groupBlock,
        replyBlock,
        identityBlock
      ]) {
        if (block) rightLimits.appendChild(block);
      }
      limits.append(leftLimits, rightLimits);
      common.body.appendChild(limits);
      host.appendChild(common.el);
      status.textContent = "\u6295\u9012\u8BBE\u7F6E\u5DF2\u52A0\u8F7D\u3002";
      status.classList.remove("bad");
    };
    const load = async () => {
      status.textContent = "\u52A0\u8F7D\u6295\u9012\u8BBE\u7F6E\u2026";
      status.classList.remove("bad");
      try {
        renderConfig(await ctx.invoke("config", ["world:qqbot", "", false]));
      } catch (e) {
        status.textContent = `\u6295\u9012\u8BBE\u7F6E\u8BFB\u53D6\u5931\u8D25\uFF1A${errText(e)}`;
        status.classList.add("bad");
        host.replaceChildren(ui.placeholder("\u6295\u9012\u8BBE\u7F6E\u8BFB\u53D6\u5931\u8D25\uFF0C\u8BF7\u91CD\u65B0\u6253\u5F00\u672C\u9875\u91CD\u8BD5\u3002"));
      }
    };
    void load();
  }
};
var SENSE_PAGES = [
  { key: "sticker", name: "\u8868\u60C5\u6536\u53D1", group: "world:qqbot", prefix: "worlds.qqbot.sticker.", enabledKey: "worlds.qqbot.sticker.enabled" },
  { key: "autosplit", name: "\u81EA\u52A8\u62C6\u53E5", group: "world:qqbot", prefix: "@patch", enabledKey: "worlds.qqbot.splitReplyBySentence" },
  { key: "vision", name: "\u8F85\u52A9\u89C6\u89C9", group: "world:qqbot", prefix: "worlds.qqbot.vision.", enabledKey: "worlds.qqbot.vision.enabled" },
  { key: "proactive", name: "\u4E3B\u52A8\u8BF4\u8BDD", group: "world:qqbot", prefix: "worlds.qqbot.proactive.", enabledKey: "worlds.qqbot.proactive.enabled" },
  { key: "voice", name: "\u8BED\u97F3\u6536\u53D1", group: "world:qqbot-voice", prefix: "", enabledKey: "worlds.qqbot.voice.enabled" },
  { key: "admin", name: "\u7FA4\u7BA1\u7406\u5458", group: "world:qqbot", prefix: "worlds.qqbot.admin.", enabledKey: "worlds.qqbot.admin.enabled" },
  { key: "qzone", name: "QQ\u7A7A\u95F4", group: "world:qqbot", prefix: "worlds.qqbot.qzone.", enabledKey: "worlds.qqbot.qzone.enabled" },
  { key: "routine", name: "\u4F5C\u606F\u529F\u80FD", group: "world:qqbot", prefix: "worlds.qqbot.routine.", enabledKey: "worlds.qqbot.routine.enabled" },
  { key: "reminder", name: "\u5230\u70B9\u63D0\u9192", group: "world:qqbot", prefix: "worlds.qqbot.reminder.", enabledKey: "worlds.qqbot.reminder.enabled" }
];
var STICKER_EXTRA_KEYS = [
  "worlds.qqbot.emojiDir",
  "worlds.qqbot.stickerPoolDir",
  "worlds.qqbot.stickerPoolChance",
  "worlds.qqbot.stickerPoolForceTag",
  "worlds.qqbot.stickerPoolSoloEnabled",
  "worlds.qqbot.stickerPoolSeparate",
  "worlds.qqbot.stickerPoolMaxSide",
  "worlds.qqbot.stickerPoolShrinkOnStart"
];
var AUTOSPLIT_KEYS = [
  "worlds.qqbot.splitReplyBySentence",
  "worlds.qqbot.sentencesPerMessage",
  "worlds.qqbot.splitMinSentenceChars",
  "worlds.qqbot.splitNoSplitChars",
  "worlds.qqbot.splitForwardChars",
  "worlds.qqbot.atPosition",
  "worlds.qqbot.sendIntervalMs",
  "worlds.qqbot.sendIntervalByChars",
  "worlds.qqbot.sendIntervalCharsMin",
  "worlds.qqbot.sendIntervalCharsMax",
  "worlds.qqbot.sendIntervalMsMin",
  "worlds.qqbot.sendIntervalMsMax"
];
var PROACTIVE_MODE_LABELS = {
  private: "\u4EC5\u79C1\u804A",
  group: "\u4EC5\u7FA4",
  both: "\u79C1\u804A\u4E0E\u7FA4"
};
var VISION_VIDEO_ENABLED = "worlds.qqbot.vision.videoEnabled";
var VISION_MULTILINE_FIELDS = /* @__PURE__ */ new Set([
  "worlds.qqbot.vision.endpoint",
  "worlds.qqbot.vision.apiKeySecret",
  "worlds.qqbot.vision.model"
]);
var VISION_VIDEO_FIELDS = [
  "worlds.qqbot.vision.videoDir",
  "worlds.qqbot.vision.videoFrameIntervalSec",
  "worlds.qqbot.vision.videoMaxFrames",
  "worlds.qqbot.vision.videoSegmentSec",
  "worlds.qqbot.vision.videoMaxSegments",
  "worlds.qqbot.vision.videoAudioEnabled",
  "worlds.qqbot.vision.videoMaxBytes"
];
var ADMIN_MULTILINE_FIELDS = /* @__PURE__ */ new Set([
  "worlds.qqbot.admin.allowlist"
]);
var ROUTINE_MULTILINE_FIELDS = /* @__PURE__ */ new Set([
  "worlds.qqbot.routine.greetSleep",
  "worlds.qqbot.routine.greetWake",
  "worlds.qqbot.routine.greetLazy"
]);
var VOICE_PROVIDER_ENABLED = "worlds.qqbot.voice.provider";
var ASR_GROUP = "world:qqbot-asr";
var ASR_MODE_KEY = "worlds.qqbot.asr.mode";
var ASR_MODE_LABELS = {
  local: "local",
  cloud: "cloud"
};
var ASR_MODE_NOTES = {
  local: "\u7531\u6269\u5C55\u81EA\u52A8\u62C9\u8D77\u672C\u5730 ASR \u4FA7\u8F66\uFF0C\u9ED8\u8BA4 FunASR\uFF1B\u4E5F\u53EF\u5207 sherpaOnnx \u7701\u5185\u5B58\u3002",
  cloud: "\u8C03\u7528 OpenAI \u517C\u5BB9\u7684\u8FDC\u7A0B\u8F6C\u5199\u7AEF\u70B9\uFF0C\u9700\u8981\u7F51\u5740\u3001\u5BC6\u94A5\u53D8\u91CF\u548C\u6A21\u578B\u540D\u3002"
};
var ASR_MODE_FIELDS = {
  local: [
    "worlds.qqbot.asr.localEngine",
    "worlds.qqbot.asr.localModelPath",
    "worlds.qqbot.asr.localVenv",
    "worlds.qqbot.asr.localPort"
  ],
  cloud: [
    "worlds.qqbot.asr.cloudUrl",
    "worlds.qqbot.asr.cloudApiKeySecret",
    "worlds.qqbot.asr.cloudModel"
  ]
};
var ASR_COMMON_FIELDS = [
  "worlds.qqbot.asr.ffmpegPath",
  "worlds.qqbot.asr.transcribeTimeout"
];
var VOICE_PROVIDER_FIELDS = {
  native: [],
  custom: [
    "worlds.qqbot.voice.voiceBaseUrl",
    "worlds.qqbot.voice.voiceApiKeySecret",
    "worlds.qqbot.voice.voiceVoice",
    "worlds.qqbot.voice.voiceTtsModel",
    "worlds.qqbot.voice.voiceTimeout",
    "worlds.qqbot.voice.voiceExtraTts"
  ],
  breeze: [
    "worlds.qqbot.voice.voiceBaseUrl",
    "worlds.qqbot.voice.voiceApiKeySecret",
    "worlds.qqbot.voice.voiceVoice",
    "worlds.qqbot.voice.voiceTimeout",
    "worlds.qqbot.voice.voiceExtraTts"
  ],
  local: [
    "worlds.qqbot.voice.voiceBaseUrl",
    "worlds.qqbot.voice.voiceVoice",
    "worlds.qqbot.voice.voiceTtsModel",
    "worlds.qqbot.voice.voiceTimeout",
    "worlds.qqbot.voice.voiceExtraTts"
  ],
  voxcpm: [
    "worlds.qqbot.voice.voxcpmUrl",
    "worlds.qqbot.voice.voxcpmVoiceDesc",
    "worlds.qqbot.voice.voxcpmSpeed",
    "worlds.qqbot.voice.voxcpmTimesteps",
    "worlds.qqbot.voice.voxcpmSeed",
    "worlds.qqbot.voice.voiceTimeout"
  ]
};
var VOICE_MULTILINE_FIELDS = /* @__PURE__ */ new Set([
  "worlds.qqbot.voice.voiceBaseUrl",
  "worlds.qqbot.voice.voiceApiKeySecret",
  "worlds.qqbot.voice.voiceVoice",
  "worlds.qqbot.voice.voiceTtsModel",
  "worlds.qqbot.voice.voiceExtraTts",
  "worlds.qqbot.voice.voxcpmUrl",
  "worlds.qqbot.voice.voxcpmVoiceDesc"
]);
var VOICE_PROVIDER_NOTES = {
  native: "\u901A\u8FC7 OneBot \u539F\u751F\u63A5\u53E3\u8F6C\u5199\u548C\u5408\u6210\uFF0C\u96F6\u989D\u5916\u4F9D\u8D56\u3002",
  custom: "\u8FDE\u63A5\u8FDC\u7A0B OpenAI \u517C\u5BB9\u97F3\u9891\u63A5\u53E3\uFF0C\u9700\u8981\u7F51\u5740\u3001\u5BC6\u94A5\u548C\u6A21\u578B\u540D\u3002",
  breeze: "Breeze TTS\uFF0C\u9700\u8981\u670D\u52A1\u57FA\u5740\u3001\u5BC6\u94A5\u53D8\u91CF\u548C\u97F3\u8272 ID\u3002",
  local: "\u8FDE\u63A5\u672C\u5730\u6216\u81EA\u5EFA\u7684 OpenAI \u517C\u5BB9\u97F3\u9891\u670D\u52A1\uFF0C\u514D API Key\u3002",
  voxcpm: "\u8FDE\u63A5\u672C\u5730 VoxCPM2 \u670D\u52A1\uFF0C\u7528\u81EA\u7136\u8BED\u8A00\u63CF\u8FF0\u97F3\u8272\u3002"
};
var sensePanel = {
  mount(ctx) {
    const ui = ctx.ui;
    const page = document.createElement("div");
    page.className = "sense-page";
    const nav = document.createElement("div");
    nav.className = "sense-nav";
    nav.setAttribute("role", "tablist");
    nav.setAttribute("aria-orientation", "vertical");
    const stage = document.createElement("div");
    stage.className = "sense-stage";
    stage.setAttribute("role", "tabpanel");
    const tabs = /* @__PURE__ */ new Map();
    const statusDots = /* @__PURE__ */ new Map();
    const statusEpoch = /* @__PURE__ */ new Map();
    let openKey = "";
    let generation = 0;
    let restartNoticeShown = false;
    const paintStatus = (item, on) => {
      const dot = statusDots.get(item.key);
      if (!dot) return;
      dot.classList.toggle("is-on", on);
      dot.title = on ? "\u5DF2\u542F\u7528" : "\u672A\u542F\u7528";
      dot.setAttribute("aria-label", on ? "\u5DF2\u542F\u7528" : "\u672A\u542F\u7528");
    };
    const setStatus = (item, on) => {
      statusEpoch.set(item.key, (statusEpoch.get(item.key) ?? 0) + 1);
      paintStatus(item, on);
    };
    const loadStatus = async (item) => {
      const epoch = statusEpoch.get(item.key) ?? 0;
      try {
        const schema = await ctx.invoke("config", [item.group, item.prefix, false]);
        if ((statusEpoch.get(item.key) ?? 0) !== epoch) return;
        paintStatus(item, !!schema.values[item.enabledKey]);
      } catch {
      }
    };
    const setActive = () => {
      for (const [key, tab] of tabs) {
        const active = key === openKey;
        tab.classList.toggle("is-active", active);
        tab.setAttribute("aria-selected", active ? "true" : "false");
        tab.tabIndex = active ? 0 : -1;
      }
    };
    const loadPage = async (item, gen) => {
      stage.replaceChildren(ui.placeholder(`\u6B63\u5728\u52A0\u8F7D${item.name}\u8BBE\u7F6E\u2026`));
      try {
        const schema = await ctx.invoke("config", [item.group, item.prefix, false]);
        let asrSchema = null;
        let asrSchemaError = "";
        let stickerSchema = null;
        if (item.key === "voice") {
          try {
            asrSchema = await ctx.invoke("config", [ASR_GROUP, "", false]);
          } catch (e) {
            asrSchemaError = e instanceof Error ? e.message : String(e);
          }
        } else if (item.key === "sticker") {
          try {
            const general = await ctx.invoke("config", ["world:qqbot", "", false]);
            const properties = general.properties.filter((def) => STICKER_EXTRA_KEYS.includes(def.key));
            const extraValues = {};
            for (const def of properties) extraValues[def.key] = general.values[def.key];
            stickerSchema = { ...general, properties, values: extraValues };
          } catch {
          }
        }
        if (gen !== generation || openKey !== item.key) return;
        const values = {
          ...schema.values,
          ...asrSchema?.values ?? {},
          ...stickerSchema?.values ?? {}
        };
        const allDefs = [
          ...schema.properties,
          ...asrSchema?.properties ?? [],
          ...stickerSchema?.properties ?? []
        ];
        const byKey = new Map(allDefs.map((def) => [def.key, def]));
        const enabledDef = schema.properties.find((d) => d.key === item.enabledKey);
        const enabled = enabledDef ? !!values[item.enabledKey] : true;
        let guideEl = null;
        const guideText = SENSE_GUIDE_TEXTS[item.key];
        if (guideText) {
          guideEl = guideBlock(guideText);
          guideEl.hidden = enabled;
        }
        setStatus(item, enabled);
        const status = ui.msgline("\u4FEE\u6539\u540E\u81EA\u52A8\u4FDD\u5B58\uFF1B\u5E26 ? \u7684\u8BF4\u660E\u53EF\u60AC\u505C\u67E5\u770B\u3002");
        const more = document.createElement("div");
        more.className = "sense-settings-grid sense-more";
        more.hidden = item.key === "sticker" ? false : !enabled;
        let syncVoiceAsr = () => {
        };
        let asrBoxSlot = null;
        const master = document.createElement("div");
        master.className = "sense-master";
        const commit = (key, v, after) => {
          const changedDef = byKey.get(key);
          const needsRestart = changedDef?.xHot === false;
          const targetGroup = key.startsWith("worlds.qqbot.asr.") ? ASR_GROUP : item.group;
          status.textContent = "\u6B63\u5728\u4FDD\u5B58\u2026";
          status.classList.remove("bad");
          void ctx.setConfig(targetGroup, { [key]: v }).then(
            () => {
              status.textContent = needsRestart ? "\u5DF2\u4FDD\u5B58 \u2713 \xB7 \u91CD\u542F Coopanion \u540E\u751F\u6548" : "\u5DF2\u4FDD\u5B58 \u2713";
              status.classList.remove("bad");
              values[key] = v;
              if (needsRestart && !restartNoticeShown) {
                restartNoticeShown = true;
                ui.toast("\u8BBE\u7F6E\u5DF2\u4FDD\u5B58\uFF0C\u91CD\u542F Coopanion \u540E\u751F\u6548");
              }
              if (key === item.enabledKey) {
                if (item.key !== "sticker") more.hidden = !v;
                if (guideEl) guideEl.hidden = !!v;
                syncVoiceAsr(!!v);
                setStatus(item, !!v);
              }
              after?.();
            },
            (e) => {
              status.textContent = "\u4FDD\u5B58\u5931\u8D25\uFF1A" + (e instanceof Error ? e.message : String(e));
              status.classList.add("bad");
            }
          );
        };
        const fieldFor = (def, after) => {
          const opts = {
            infoOnly: true,
            hideRestartHint: true,
            unbold: true,
            inlineBoolean: true
          };
          if (def.key === "worlds.qqbot.proactive.mode") opts.labels = PROACTIVE_MODE_LABELS;
          if (def.key === "worlds.qqbot.atPosition") opts.labels = { head: "\u7B2C\u4E00\u6761\u5F00\u5934", tail: "\u6700\u540E\u4E00\u6761\u672B\u5C3E" };
          if (def.key === ASR_MODE_KEY) opts.labels = ASR_MODE_LABELS;
          if (def.key.startsWith("worlds.qqbot.asr.")) opts.rows = 1;
          if (item.key === "vision" && VISION_MULTILINE_FIELDS.has(def.key)) opts.multiline = true;
          if (item.key === "admin" && ADMIN_MULTILINE_FIELDS.has(def.key)) opts.multiline = true;
          if (item.key === "routine" && ROUTINE_MULTILINE_FIELDS.has(def.key)) opts.multiline = true;
          if (item.key === "voice" && VOICE_MULTILINE_FIELDS.has(def.key)) {
            opts.multiline = true;
            opts.rows = 1;
          }
          const field = renderField(ctx, def, values[def.key], (v) => commit(def.key, v, after ? () => after(v) : void 0), opts);
          if (isLongText(def.key, def)) field.classList.add("sense-field-wide");
          return field;
        };
        const appendField = (host, key, after) => {
          const def = byKey.get(key);
          if (def) host.appendChild(fieldFor(def, after));
        };
        const pageDefs = item.key === "autosplit" ? allDefs.filter((def) => AUTOSPLIT_KEYS.includes(def.key)) : allDefs;
        const hasColdField = pageDefs.some((def) => def.xHot === false);
        const restartHint = (needs) => needs ? "\u91CD\u542F\u540E\u751F\u6548" : void 0;
        const inlineCheck = (def, checked, after, rightHint) => {
          const box = ui.checkbox(def.title, {
            checked,
            onChange: (v) => commit(def.key, v, after ? () => after(v) : void 0)
          });
          const text = box.el.querySelector("span");
          if (text && def.description) text.appendChild(infoBadge(def.description));
          if (rightHint) {
            const hint = document.createElement("span");
            hint.className = "sense-restart-hint";
            hint.textContent = rightHint;
            box.el.appendChild(hint);
          }
          box.el.classList.add("sense-inline-check");
          return box.el;
        };
        const inlineToggle = (label, checked, onChange, opts) => {
          const box = ui.checkbox(label, {
            checked,
            disabled: opts?.disabled,
            onChange
          });
          const text = box.el.querySelector("span");
          if (text && opts?.description) text.appendChild(infoBadge(opts.description));
          box.el.classList.add("sense-field-inline-check");
          if (opts?.bold) box.el.classList.add("is-bold");
          if (opts?.disabled) box.el.classList.add("is-disabled");
          return box;
        };
        if (item.key === "sticker") {
          const autoKey = "worlds.qqbot.sticker.enabled";
          const forceKey = "worlds.qqbot.stickerPoolForceTag";
          const autoDef = byKey.get(autoKey);
          const forceDef = byKey.get(forceKey);
          const autoOn = !!values[autoKey];
          const forceOn = !!values[forceKey];
          const autoBody = document.createElement("div");
          autoBody.className = "sense-sticker-body";
          autoBody.hidden = !autoOn;
          const autoHead = document.createElement("div");
          autoHead.className = "sense-master";
          const autoToggle = inlineToggle("\u81EA\u52A8\u6536\u85CF", autoOn, (v) => {
            commit(autoKey, v, () => {
              autoBody.hidden = !v;
              setStatus(item, v || !!values[forceKey]);
            });
          }, { description: autoDef?.description, bold: true });
          if (["worlds.qqbot.sticker.enabled", "worlds.qqbot.sticker.captureMode", "worlds.qqbot.emojiDir"].some((key) => byKey.get(key)?.xHot === false)) {
            const hint = document.createElement("span");
            hint.className = "sense-restart-hint";
            hint.textContent = "\u91CD\u542F\u540E\u751F\u6548";
            autoToggle.el.appendChild(hint);
          }
          autoHead.appendChild(autoToggle.el);
          const autoCols = document.createElement("div");
          autoCols.className = "sense-two-col sense-sticker-cols";
          const autoLeft = document.createElement("div");
          autoLeft.className = "sense-col";
          const autoRight = document.createElement("div");
          autoRight.className = "sense-col";
          const captureRow = document.createElement("div");
          captureRow.className = "sticker-inline-row";
          const captureDef = byKey.get("worlds.qqbot.sticker.captureMode");
          if (captureDef) {
            const captureField = renderField(ctx, captureDef, values[captureDef.key], (v) => commit(captureDef.key, v), {
              infoOnly: true,
              hideRestartHint: true,
              unbold: true,
              labels: { sticker: "\u4EC5\u8868\u60C5\u5305", allImages: "\u6240\u6709\u56FE\u7247" }
            });
            captureField.classList.add("sticker-capture-field");
            captureField.style.margin = "10px 0 0";
            captureRow.appendChild(captureField);
          }
          const syncDef = byKey.get("worlds.qqbot.sticker.addToQQFavorites");
          if (syncDef) {
            const syncField = renderField(ctx, syncDef, values[syncDef.key], (v) => commit(syncDef.key, v), {
              infoOnly: true,
              hideRestartHint: true,
              unbold: true,
              inlineBoolean: true
            });
            syncField.classList.add("sticker-sync-field");
            syncField.style.margin = "0 0 2px";
            captureRow.appendChild(syncField);
          }
          autoLeft.appendChild(captureRow);
          const dirDef = byKey.get("worlds.qqbot.emojiDir");
          if (dirDef) {
            const dirField = renderField(ctx, dirDef, values[dirDef.key], (v) => commit(dirDef.key, v), {
              infoOnly: true,
              hideRestartHint: true,
              unbold: true,
              multiline: true,
              rows: 1
            });
            dirField.classList.add("sticker-dir-field");
            autoLeft.appendChild(dirField);
          }
          const captureNotes = document.createElement("div");
          captureNotes.className = "delivery-mode-list sense-sticker-notes";
          for (const [name, desc] of [
            ["\u4EC5\u8868\u60C5\u5305", "\u53EA\u6536\u85CF OneBot \u660E\u786E\u6807\u6210\u8868\u60C5\u5305/\u8868\u60C5\u56FE\u7684\u6D88\u606F\uFF0C\u666E\u901A\u56FE\u7247\u4E0D\u6536\u85CF\u3002"],
            ["\u6240\u6709\u56FE\u7247", "\u804A\u5929\u91CC\u7684\u6240\u6709\u56FE\u7247\u90FD\u4F1A\u4F5C\u4E3A\u8868\u60C5\u5019\u9009\u6536\u85CF\uFF0C\u666E\u901A\u7167\u7247\u4E5F\u4F1A\u8FDB\u6765\u3002"]
          ]) {
            const row = document.createElement("div");
            row.className = "delivery-mode-item";
            const rowName = document.createElement("div");
            rowName.className = "delivery-mode-name";
            rowName.textContent = name;
            const rowDesc = document.createElement("div");
            rowDesc.className = "delivery-mode-desc";
            rowDesc.textContent = desc;
            row.append(rowName, rowDesc);
            captureNotes.appendChild(row);
          }
          autoRight.appendChild(captureNotes);
          autoCols.append(autoLeft, autoRight);
          autoBody.appendChild(autoCols);
          const autoBlock = document.createElement("div");
          autoBlock.className = "sense-sticker-system";
          autoBlock.append(autoHead, autoBody);
          more.appendChild(autoBlock);
          const forceBody = document.createElement("div");
          forceBody.className = "sense-sticker-body";
          forceBody.hidden = !forceOn;
          const forceHead = document.createElement("div");
          forceHead.className = "sense-master";
          const forceToggle = inlineToggle("\u5F3A\u5236\u8868\u60C5", forceOn, (v) => {
            commit(forceKey, v, () => {
              forceBody.hidden = !v;
              setStatus(item, !!values[autoKey] || v);
            });
          }, { description: forceDef?.description, bold: true });
          if (["worlds.qqbot.stickerPoolShrinkOnStart", "worlds.qqbot.stickerPoolDir"].some((key) => byKey.get(key)?.xHot === false)) {
            const hint = document.createElement("span");
            hint.className = "sense-restart-hint";
            hint.textContent = "\u91CD\u542F\u540E\u751F\u6548";
            forceToggle.el.appendChild(hint);
          }
          forceHead.appendChild(forceToggle.el);
          const forceCols = document.createElement("div");
          forceCols.className = "sense-two-col sense-sticker-cols";
          const forceLeft = document.createElement("div");
          forceLeft.className = "sense-col";
          const forceRight = document.createElement("div");
          forceRight.className = "sense-col";
          appendField(forceLeft, "worlds.qqbot.stickerPoolChance");
          appendField(forceLeft, "worlds.qqbot.stickerPoolSoloEnabled");
          appendField(forceLeft, "worlds.qqbot.stickerPoolSeparate");
          const poolDirDef = byKey.get("worlds.qqbot.stickerPoolDir");
          if (poolDirDef) {
            const poolDirField = renderField(ctx, poolDirDef, values[poolDirDef.key], (v) => commit(poolDirDef.key, v), {
              infoOnly: true,
              hideRestartHint: true,
              unbold: true,
              multiline: true,
              rows: 1
            });
            forceRight.appendChild(poolDirField);
          }
          appendField(forceRight, "worlds.qqbot.stickerPoolShrinkOnStart");
          appendField(forceRight, "worlds.qqbot.stickerPoolMaxSide");
          forceCols.append(forceLeft, forceRight);
          forceBody.appendChild(forceCols);
          const forceBlock = document.createElement("div");
          forceBlock.className = "sense-sticker-system";
          forceBlock.append(forceHead, forceBody);
          more.appendChild(forceBlock);
        } else if (item.key === "autosplit") {
          const cols = document.createElement("div");
          cols.className = "sense-two-col";
          const left = document.createElement("div");
          left.className = "sense-col";
          const right = document.createElement("div");
          right.className = "sense-col";
          for (const key of [
            "worlds.qqbot.sentencesPerMessage",
            "worlds.qqbot.splitMinSentenceChars",
            "worlds.qqbot.splitNoSplitChars",
            "worlds.qqbot.splitForwardChars"
          ]) {
            appendField(left, key);
          }
          appendField(left, "worlds.qqbot.atPosition");
          const byCharsDef = byKey.get("worlds.qqbot.sendIntervalByChars");
          const byCharsOn = !!values["worlds.qqbot.sendIntervalByChars"];
          const fixedIntervalDef = byKey.get("worlds.qqbot.sendIntervalMs");
          const fixedIntervalField = fixedIntervalDef ? fieldFor(fixedIntervalDef) : null;
          const intervalBody = document.createElement("div");
          intervalBody.className = "sense-interval-body";
          intervalBody.hidden = !byCharsOn;
          if (byCharsDef) {
            const intervalMaster = document.createElement("div");
            intervalMaster.className = "sense-master sense-interval-master";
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
            fixedIntervalField.classList.add("sense-interval-fixed");
            fixedIntervalField.hidden = byCharsOn;
            right.appendChild(fixedIntervalField);
          }
          for (const key of [
            "worlds.qqbot.sendIntervalCharsMin",
            "worlds.qqbot.sendIntervalCharsMax",
            "worlds.qqbot.sendIntervalMsMin",
            "worlds.qqbot.sendIntervalMsMax"
          ]) {
            appendField(intervalBody, key);
          }
          right.appendChild(intervalBody);
          cols.append(left, right);
          more.appendChild(cols);
        } else if (item.key === "vision") {
          for (const key of ["worlds.qqbot.vision.endpoint", "worlds.qqbot.vision.apiKeySecret", "worlds.qqbot.vision.model"]) {
            appendField(more, key);
          }
          const videoDef = byKey.get(VISION_VIDEO_ENABLED);
          const videoMore = document.createElement("div");
          videoMore.className = "sense-settings-grid sense-video-more";
          const videoOn = videoDef ? !!values[VISION_VIDEO_ENABLED] : false;
          videoMore.hidden = !videoOn;
          if (videoDef) {
            const videoMaster = document.createElement("div");
            videoMaster.className = "sense-master sense-submaster";
            const videoCold = videoDef.xHot === false || VISION_VIDEO_FIELDS.some((key) => byKey.get(key)?.xHot === false);
            videoMaster.appendChild(inlineCheck(videoDef, videoOn, (v) => {
              videoMore.hidden = !v;
            }, restartHint(videoCold)));
            more.appendChild(videoMaster);
          }
          for (const key of VISION_VIDEO_FIELDS) appendField(videoMore, key);
          more.appendChild(videoMore);
        } else if (item.key === "proactive") {
          const cols = document.createElement("div");
          cols.className = "sense-two-col sense-voice-cols";
          const left = document.createElement("div");
          left.className = "sense-col";
          const right = document.createElement("div");
          right.className = "sense-col";
          appendField(left, "worlds.qqbot.proactive.mode");
          appendField(left, "worlds.qqbot.proactive.withNickname");
          appendField(right, "worlds.qqbot.proactive.dailyQuota");
          appendField(right, "worlds.qqbot.proactive.minGapMin");
          cols.append(left, right);
          more.appendChild(cols);
        } else if (item.key === "voice") {
          const cols = document.createElement("div");
          cols.className = "sense-two-col";
          const left = document.createElement("div");
          left.className = "sense-col";
          const right = document.createElement("div");
          right.className = "sense-col";
          const providerDef = byKey.get(VOICE_PROVIDER_ENABLED);
          const providerFields = document.createElement("div");
          providerFields.className = "sense-provider-fields";
          const providerRow = document.createElement("div");
          providerRow.className = "sense-voice-provider-row";
          const providerNotes = document.createElement("div");
          providerNotes.className = "sense-provider-notes sense-voice-provider-notes";
          const noteEls = /* @__PURE__ */ new Map();
          for (const [provider, note] of Object.entries(VOICE_PROVIDER_NOTES)) {
            const row = document.createElement("div");
            row.className = "sense-provider-note";
            const name = document.createElement("div");
            name.className = "sense-provider-note-name";
            name.textContent = provider;
            const desc = document.createElement("div");
            desc.className = "sense-provider-note-desc";
            desc.textContent = note;
            row.append(name, desc);
            providerNotes.appendChild(row);
            noteEls.set(provider, row);
          }
          const markProvider = (provider) => {
            for (const [id, el] of noteEls) el.classList.toggle("is-active", id === provider);
          };
          const renderProviderFields = (provider) => {
            providerFields.replaceChildren();
            const keys = VOICE_PROVIDER_FIELDS[provider] ?? [];
            for (const key of keys) appendField(providerFields, key);
            markProvider(provider);
          };
          if (providerDef) providerRow.appendChild(fieldFor(providerDef, (v) => renderProviderFields(String(v))));
          appendField(providerRow, "worlds.qqbot.voice.tts");
          left.appendChild(providerRow);
          left.appendChild(providerFields);
          right.appendChild(providerNotes);
          renderProviderFields(String(values[VOICE_PROVIDER_ENABLED] ?? "native"));
          cols.append(left, right);
          more.appendChild(cols);
          const asrEnabledKey = "worlds.qqbot.voice.asr";
          const asrDef = byKey.get(asrEnabledKey);
          const asrOn = Boolean(values[asrEnabledKey]);
          let asrSection = null;
          let refreshAsrState = () => {
          };
          const asrMaster = document.createElement("div");
          asrMaster.className = "sense-master";
          let asrInput = null;
          let asrPromptOpen = false;
          const promptAsrNeedsVoice = () => {
            if (asrPromptOpen || !asrInput?.disabled) return;
            asrPromptOpen = true;
            void ui.confirm({
              title: "\u9700\u8981\u542F\u7528\u8BED\u97F3",
              body: "\u8BF7\u5148\u52FE\u9009\u4E0A\u65B9\u7684\u300C\u542F\u7528\u8BED\u97F3\u300D\uFF0C\u518D\u5F00\u542F\u300C\u6536\u8BED\u97F3\u8F6C\u6587\u5B57\u300D\u3002"
            }).finally(() => {
              asrPromptOpen = false;
            });
          };
          asrMaster.addEventListener("click", (ev) => {
            if (!asrInput?.disabled) return;
            ev.preventDefault();
            ev.stopPropagation();
            promptAsrNeedsVoice();
          }, true);
          if (asrDef) {
            const asrToggle = inlineCheck(asrDef, asrOn, (v) => {
              if (asrSection) asrSection.hidden = !v;
              if (v) refreshAsrState();
            });
            asrInput = asrToggle.querySelector("input");
            asrMaster.appendChild(asrToggle);
            syncVoiceAsr = (on) => {
              if (!asrInput) return;
              asrInput.disabled = !on;
              asrInput.style.pointerEvents = on ? "" : "none";
              asrToggle.classList.toggle("is-disabled", !on);
              asrToggle.setAttribute("aria-disabled", String(!on));
              if (asrSection) asrSection.hidden = !on || !asrInput.checked;
            };
            syncVoiceAsr(enabled);
          } else {
            const noAsrHint = document.createElement("div");
            noAsrHint.className = "sense-asr-error";
            noAsrHint.textContent = "\u5F53\u524D\u7248\u672C\u672A\u63D0\u4F9B\u6536\u8BED\u97F3\u8F6C\u6587\u5B57\u5F00\u5173\u3002";
            asrMaster.appendChild(noAsrHint);
          }
          const asrBox = document.createElement("div");
          asrBox.className = "sense-asr-section";
          const asrBody = document.createElement("div");
          asrBody.className = "sense-asr-body";
          asrBody.hidden = !asrOn || !enabled;
          asrSection = asrBody;
          if (!asrSchema) {
            const error = document.createElement("div");
            error.className = "sense-asr-error";
            error.textContent = "\u8BFB\u53D6\u8BED\u97F3\u8BC6\u522B\u8BBE\u7F6E\u5931\u8D25\uFF1A" + (asrSchemaError || "\u672A\u77E5\u9519\u8BEF");
            asrBody.appendChild(error);
          } else {
            const asrHead = document.createElement("div");
            asrHead.className = "sense-asr-head";
            asrHead.textContent = "\u8BED\u97F3\u8BC6\u522B\uFF08ASR\uFF09";
            const asrCols = document.createElement("div");
            asrCols.className = "sense-two-col sense-voice-cols sense-asr-cols";
            const asrLeft = document.createElement("div");
            asrLeft.className = "sense-col";
            const asrRight = document.createElement("div");
            asrRight.className = "sense-col";
            const asrNotes = document.createElement("div");
            asrNotes.className = "sense-provider-notes sense-asr-notes";
            const asrNoteEls = /* @__PURE__ */ new Map();
            for (const [mode, note] of Object.entries(ASR_MODE_NOTES)) {
              const row = document.createElement("div");
              row.className = "sense-provider-note";
              const name = document.createElement("div");
              name.className = "sense-provider-note-name";
              name.textContent = mode;
              const desc = document.createElement("div");
              desc.className = "sense-provider-note-desc";
              desc.textContent = note;
              row.append(name, desc);
              asrNotes.appendChild(row);
              asrNoteEls.set(mode, row);
            }
            const markAsrMode = (mode) => {
              for (const [id, el] of asrNoteEls) el.classList.toggle("is-active", id === mode);
            };
            const asrTools = document.createElement("div");
            asrTools.className = "sense-asr-tools";
            const asrStateText = document.createElement("span");
            asrStateText.className = "sense-asr-state";
            const asrDownload = ui.button("\u4E0B\u8F7D/\u6821\u9A8C ASR \u6A21\u578B", {
              onClick: () => {
                asrDownload.disabled = true;
                asrDownload.textContent = "\u4E0B\u8F7D\u4E2D\u2026";
                void ctx.invoke("downloadAsrModel", []).then(
                  (r) => {
                    ui.toast(typeof r === "string" ? r : JSON.stringify(r));
                  },
                  (e) => {
                    ui.toast("\u4E0B\u8F7D\u5931\u8D25\uFF1A" + (e instanceof Error ? e.message : String(e)));
                  }
                ).finally(() => {
                  void refreshAsrState();
                });
              }
            });
            asrDownload.classList.add("sense-asr-download");
            asrTools.append(asrStateText, asrDownload);
            const asrFields = document.createElement("div");
            asrFields.className = "sense-settings-grid sense-asr-fields";
            let asrState = null;
            let asrPoll = null;
            const scheduleAsrPoll = () => {
              if (asrPoll) return;
              asrPoll = setTimeout(() => {
                asrPoll = null;
                void refreshAsrState();
              }, 2e3);
            };
            const paintAsrState = () => {
              if (!asrState) {
                asrStateText.textContent = "\u6A21\u578B\u72B6\u6001\u8BFB\u53D6\u5931\u8D25";
                asrDownload.disabled = false;
                asrDownload.textContent = "\u4E0B\u8F7D/\u6821\u9A8C ASR \u6A21\u578B";
                return;
              }
              const working = asrState.download?.phase === "working";
              if (working) {
                asrStateText.textContent = `\u6A21\u578B\u4E0B\u8F7D\u4E2D\uFF1A${asrState.download?.detail || "\u8BF7\u7A0D\u5019\u2026"}`;
                asrDownload.disabled = true;
                asrDownload.textContent = "\u4E0B\u8F7D\u4E2D\u2026";
                scheduleAsrPoll();
              } else {
                const engine = asrState.engine || String(values["worlds.qqbot.asr.localEngine"] ?? "funasr");
                asrStateText.textContent = `\u6A21\u578B\uFF1A${asrState.modelPresent ? "\u5DF2\u5C31\u7EEA" : "\u672A\u4E0B\u8F7D"} \xB7 \u5F15\u64CE ${engine}`;
                asrDownload.disabled = false;
                asrDownload.textContent = "\u4E0B\u8F7D/\u6821\u9A8C ASR \u6A21\u578B";
              }
              asrStateText.title = asrState.modelPath || "";
            };
            refreshAsrState = async () => {
              if (!asrSection || asrSection.hidden) return;
              try {
                asrState = await ctx.invoke("getAsrModelState", []);
              } catch {
                asrState = null;
              }
              if (gen !== generation || openKey !== item.key) return;
              paintAsrState();
            };
            const renderAsrMode = (mode) => {
              asrFields.replaceChildren();
              const modeFields = ASR_MODE_FIELDS[mode] ?? [];
              for (const key of modeFields) appendField(asrFields, key);
              for (const key of ASR_COMMON_FIELDS) appendField(asrFields, key);
              asrTools.hidden = mode !== "local";
              markAsrMode(mode);
              if (mode === "local") void refreshAsrState();
            };
            const asrModeDef = byKey.get(ASR_MODE_KEY);
            const asrModeRow = document.createElement("div");
            asrModeRow.className = "sense-asr-mode-row";
            if (asrModeDef) {
              asrModeRow.appendChild(fieldFor(asrModeDef, (v) => renderAsrMode(String(v))));
            }
            appendField(asrModeRow, "worlds.qqbot.voice.audioFallback");
            asrLeft.append(asrModeRow, asrTools);
            asrRight.appendChild(asrNotes);
            asrCols.append(asrLeft, asrRight);
            asrBody.append(asrHead, asrCols, asrFields);
            renderAsrMode(values[ASR_MODE_KEY] === "cloud" ? "cloud" : "local");
          }
          asrBox.append(asrMaster, asrBody);
          asrBoxSlot = asrBox;
        } else if (item.key === "admin") {
          const allowKey = "worlds.qqbot.admin.allowGroupAdmins";
          const ownerKey = "worlds.qqbot.admin.ownerOnly";
          appendField(more, "worlds.qqbot.admin.allowlist");
          const ownerOn = !!values[allowKey];
          const adminBox = inlineToggle("\u5141\u8BB8\u7FA4\u7BA1\u6307\u6325", ownerOn && !values[ownerKey], (v) => {
            commit(ownerKey, !v);
          }, {
            description: "\u52FE\u9009\u6B64\u6761\u65F6\u989D\u5916\u5141\u8BB8\u7FA4\u7BA1\u7406\u5458\u6307\u6325\uFF0C\u5305\u62EC\u7FA4\u4E3B",
            disabled: !ownerOn
          });
          const ownerBox = inlineToggle("\u7FA4\u4E3B\u53EF\u6307\u6325", ownerOn, (v) => {
            commit(allowKey, v, () => {
              adminBox.input.disabled = !v;
              adminBox.el.classList.toggle("is-disabled", !v);
              adminBox.input.checked = Boolean(v && !values[ownerKey]);
            });
          }, {
            description: "\u52FE\u9009\u6B64\u6761\u65F6\u5141\u8BB8\u6388\u6743\u6307\u6325\u5B98\u548C\u7FA4\u4E3B\u6307\u6325"
          });
          const cols = document.createElement("div");
          cols.className = "sense-two-col";
          const left = document.createElement("div");
          left.className = "sense-col";
          const right = document.createElement("div");
          right.className = "sense-col";
          const ownerPerm = document.createElement("div");
          ownerPerm.className = "sense-admin-perms";
          ownerPerm.append(ownerBox.el, adminBox.el);
          left.appendChild(ownerPerm);
          let memberDef;
          let memberValue;
          try {
            const general = await ctx.invoke("config", ["world:qqbot", "", false]);
            if (gen !== generation || openKey !== item.key) return;
            memberDef = general.properties.find((def) => def.key === "worlds.qqbot.directMemberEvents");
            memberValue = general.values["worlds.qqbot.directMemberEvents"];
          } catch {
            memberDef = void 0;
          }
          appendField(left, "worlds.qqbot.admin.allowJoin");
          const directDef = memberDef;
          if (directDef) {
            byKey.set(directDef.key, directDef);
            left.appendChild(renderField(ctx, directDef, memberValue, (v) => commit(directDef.key, v), {
              infoOnly: true,
              hideRestartHint: true,
              unbold: true,
              inlineBoolean: true
            }));
          }
          for (const key of [
            "worlds.qqbot.admin.allowSelf",
            "worlds.qqbot.admin.allowSelfKick",
            "worlds.qqbot.admin.kickRejectRejoin"
          ]) {
            appendField(right, key);
          }
          cols.append(left, right);
          more.appendChild(cols);
          const protect = ui.foldSheet("sense-admin-protect", { title: "\u4FDD\u62A4\u8BBE\u7F6E" });
          protect.note.textContent = "\u7FA4\u4E3B\u4E0E\u7BA1\u7406\u5458\u4FDD\u62A4";
          appendField(protect.body, "worlds.qqbot.admin.protectOwner");
          appendField(protect.body, "worlds.qqbot.admin.protectAdmins");
          more.appendChild(protect.el);
        } else if (item.key === "qzone") {
          const cols = document.createElement("div");
          cols.className = "sense-two-col";
          const left = document.createElement("div");
          left.className = "sense-col";
          const right = document.createElement("div");
          right.className = "sense-col";
          appendField(left, "worlds.qqbot.qzone.postReminderEnabled");
          const imageKey = "worlds.qqbot.qzone.imageMode";
          const imageDef = byKey.get(imageKey);
          if (imageDef) {
            const imageToggle = inlineToggle("\u81EA\u52A8\u9644\u56FE", values[imageKey] === "recent", (v) => {
              commit(imageKey, v ? "recent" : "none");
            }, { description: imageDef.description });
            const imageText = imageToggle.el.querySelector("span");
            if (imageText) {
              const note = document.createElement("span");
              note.className = "sense-qzone-inline-note";
              note.textContent = "\u4F7F\u7528\u6700\u8FD1 QQ \u56FE\u7247";
              imageText.appendChild(note);
            }
            imageToggle.el.classList.add("sense-qzone-image-toggle");
            left.appendChild(imageToggle.el);
          }
          appendField(left, "worlds.qqbot.qzone.dailyQuota");
          const permissionKey = "worlds.qqbot.qzone.permission";
          const permissionLabels = {
            "1": "\u516C\u5F00",
            "4": "\u597D\u53CB",
            "16": "\u6307\u5B9A\u4EBA",
            "64": "\u4EC5\u81EA\u5DF1",
            "128": "\u9ED1\u540D\u5355"
          };
          const permissionRaw = Number(values[permissionKey]);
          const permissionValue = [1, 4, 16, 64, 128].includes(permissionRaw) ? permissionRaw : 1;
          const permissionExtra = document.createElement("div");
          permissionExtra.className = "sense-qzone-permission-extra";
          const permissionExtraDef = byKey.get("worlds.qqbot.qzone.permissionUins");
          if (permissionExtraDef) {
            permissionExtra.appendChild(renderField(
              ctx,
              permissionExtraDef,
              values["worlds.qqbot.qzone.permissionUins"],
              (v) => commit("worlds.qqbot.qzone.permissionUins", v),
              { infoOnly: true, hideRestartHint: true, unbold: true, multiline: true, rows: 1 }
            ));
          }
          const updatePermissionExtra = (v) => {
            permissionExtra.hidden = v !== 16 && v !== 128;
          };
          const permissionDef = byKey.get(permissionKey);
          if (permissionDef) {
            const permissionField = renderField(
              ctx,
              { ...permissionDef, type: "string", enum: ["1", "4", "16", "64", "128"] },
              String(permissionValue),
              (v) => {
                const n = Number(v);
                updatePermissionExtra(n);
                commit(permissionKey, n);
              },
              { infoOnly: true, hideRestartHint: true, unbold: true, labels: permissionLabels }
            );
            left.appendChild(permissionField);
          }
          updatePermissionExtra(permissionValue);
          left.appendChild(permissionExtra);
          appendField(right, "worlds.qqbot.qzone.publicFeedEnabled");
          appendField(right, "worlds.qqbot.qzone.autoReplyComments.enabled");
          appendField(right, "worlds.qqbot.qzone.autoReplyComments.pollEnabled");
          appendField(right, "worlds.qqbot.qzone.autoReplyComments.pollIntervalSec");
          appendField(right, "worlds.qqbot.qzone.commentAction");
          cols.append(left, right);
          more.appendChild(cols);
        } else if (item.key === "routine") {
          const cols = document.createElement("div");
          cols.className = "sense-two-col";
          const left = document.createElement("div");
          left.className = "sense-col";
          const right = document.createElement("div");
          right.className = "sense-col";
          appendField(left, "worlds.qqbot.routine.sleepStart");
          appendField(left, "worlds.qqbot.routine.sleepEnd");
          appendField(right, "worlds.qqbot.routine.lazyStart");
          appendField(right, "worlds.qqbot.routine.lazyEnd");
          cols.append(left, right);
          more.appendChild(cols);
          for (const key of ["worlds.qqbot.routine.greetSleep", "worlds.qqbot.routine.greetWake", "worlds.qqbot.routine.greetLazy"]) {
            appendField(more, key);
          }
        } else {
          for (const def of schema.properties) {
            if (def.key !== item.enabledKey) appendField(more, def.key);
          }
        }
        const masterDef = enabledDef && item.key === "autosplit" ? { ...enabledDef, title: "\u81EA\u52A8\u62C6\u53E5" } : enabledDef;
        if (masterDef && item.key !== "sticker") {
          master.appendChild(inlineCheck(masterDef, enabled, void 0, restartHint(hasColdField)));
        }
        const body = document.createElement("div");
        body.className = "sense-settings";
        if (enabledDef && item.key !== "sticker") body.appendChild(master);
        if (guideEl) body.appendChild(guideEl);
        body.append(more, status);
        if (asrBoxSlot) body.insertBefore(asrBoxSlot, status);
        stage.replaceChildren(body);
      } catch (e) {
        if (gen !== generation) return;
        stage.replaceChildren(ui.placeholder(`\u8BFB\u53D6${item.name}\u8BBE\u7F6E\u5931\u8D25\uFF1A` + (e instanceof Error ? e.message : String(e))));
      }
    };
    const select = (item) => {
      if (openKey === item.key) return;
      openKey = item.key;
      setActive();
      generation++;
      void loadPage(item, generation);
    };
    for (const item of SENSE_PAGES) {
      const tab = document.createElement("button");
      tab.type = "button";
      tab.className = "sense-tab";
      tab.setAttribute("role", "tab");
      tab.setAttribute("aria-selected", "false");
      tab.tabIndex = -1;
      tab.addEventListener("click", () => select(item));
      const name = document.createElement("div");
      name.className = "sense-tab-name";
      name.textContent = item.name;
      const dot = document.createElement("span");
      dot.className = "sense-tab-state";
      dot.title = "\u672A\u542F\u7528";
      dot.setAttribute("aria-label", "\u672A\u542F\u7528");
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
  }
};
var eventsPanel = {
  mount(ctx) {
    const ui = ctx.ui;
    const sheet = ui.sheet({ title: "\u5B9E\u65F6\u4E8B\u4EF6", desc: "QQ \u6D88\u606F\u4E0E\u901A\u77E5\u7684\u5B9E\u65F6\u6D41\uFF08\u79BB\u7EBF\u4E5F\u80FD\u770B\u5DF2\u5B58\u50A8\u7684\uFF09\u3002" });
    const status = document.createElement("div");
    status.style.fontSize = "11px";
    status.style.opacity = "0.6";
    status.style.marginBottom = "6px";
    status.textContent = "\u8FDE\u63A5\u4E2D\u2026";
    const list = document.createElement("div");
    list.style.maxHeight = "calc(100vh - 320px)";
    list.style.overflowY = "auto";
    sheet.body.append(status, list);
    ctx.root.appendChild(sheet.el);
    const handle = ctx.stream({
      open: () => {
        status.textContent = "\u25CF \u5DF2\u8FDE\u63A5";
      },
      close: (willRetry) => {
        status.textContent = willRetry ? "\u25CB \u5DF2\u65AD\u5F00\uFF0C\u91CD\u8FDE\u4E2D\u2026" : "\u25CB \u5DF2\u65AD\u5F00";
      },
      message: (text) => {
        let e = {};
        try {
          e = JSON.parse(text);
        } catch {
          e = { text };
        }
        const row = document.createElement("div");
        row.style.display = "flex";
        row.style.gap = "6px";
        row.style.padding = "3px 0";
        row.style.borderBottom = "1px solid rgba(127,127,127,0.12)";
        row.style.fontSize = "12px";
        const t = document.createElement("span");
        t.style.opacity = "0.5";
        t.style.flex = "0 0 auto";
        t.textContent = (e.ts || "").slice(11, 19);
        const ty = document.createElement("span");
        ty.style.flex = "0 0 auto";
        ty.style.opacity = "0.7";
        ty.textContent = e.type || "";
        const tx = document.createElement("span");
        tx.style.flex = "1";
        tx.textContent = e.text || "";
        row.append(t, ty, tx);
        list.appendChild(row);
        while (list.childElementCount > 300) list.removeChild(list.firstChild);
        list.scrollTop = list.scrollHeight;
      }
    });
    return handle;
  }
};
function senderKeyConversation(key) {
  const m = (key || "").match(/^(group|private):(.+)$/);
  if (!m) return "";
  return m[1] === "group" ? `\u7FA4 ${m[2]}` : `QQ ${m[2]}`;
}
function looseGroupName(raw, senderKey) {
  const gid = (senderKey || "").match(/^group:(\d+)$/)?.[1];
  for (const original of raw.replace(/\r\n/g, "\n").split("\n")) {
    const line = original.trim();
    if (!line || line.startsWith("\u3010") || line.startsWith("[")) continue;
    const m = line.match(/^(.+?)(?:：|\s+中\s+)/);
    if (m && m[1].length <= 80) return `\u7FA4 \xB7 ${m[1].trim()}${gid ? `\uFF08${gid}\uFF09` : ""}`;
  }
  return "";
}
function compactEventText(raw, senderKey) {
  const out = [];
  let conversation = "";
  for (const original of raw.replace(/\r\n/g, "\n").split("\n")) {
    const line = original.trim();
    if (!line) {
      if (out.length && out[out.length - 1] !== "") out.push("");
      continue;
    }
    if (/^【(?:此前群聊片段，仅供参考|上次投递以来的群聊片段.*|本次触发消息)】$/.test(line)) continue;
    const groupHeader = line.match(/^【QQ群\s+(.*?)（群号\s*(\d+)）(?:批量消息|唤醒\/对话消息)/);
    if (groupHeader && !/】\s*\d{4}-\d{2}-\d{2}T/.test(line)) {
      if (!conversation) conversation = `\u7FA4 \xB7 ${groupHeader[1].trim()}\uFF08${groupHeader[2]}\uFF09`;
      continue;
    }
    const group = line.match(
      /^【QQ群\s+(.*?)（群号\s*(\d+)）\s*(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2}:\d{2})(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})?】\s*(.+?)：\s*(?:#-?\d+\s*)?(.*)$/u
    );
    const priv = line.match(
      /^【QQ私聊\s*(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2}:\d{2})(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})?】\s*(.+?)：\s*(?:#-?\d+\s*)?(.*)$/u
    );
    if (group) {
      if (!conversation) conversation = `\u7FA4 \xB7 ${group[1].trim()}\uFF08${group[2]}\uFF09`;
      const content = (group[6] ?? "").trim();
      if (content) out.push(`${group[3]} ${group[4]} ${group[5]}\uFF1A${content}`);
      continue;
    }
    if (priv) {
      if (!conversation) conversation = `\u79C1\u804A \xB7 ${priv[3].trim()}`;
      const content = (priv[4] ?? "").trim();
      if (content) out.push(`${priv[1]} ${priv[2]} ${priv[3]}\uFF1A${content}`);
      continue;
    }
    out.push(line.replace(/^#-?\d+\s*/, ""));
  }
  while (out.length && out[out.length - 1] === "") out.pop();
  while (out[0] === "") out.shift();
  if (!conversation && (senderKey || "").startsWith("group:")) conversation = looseGroupName(raw, senderKey);
  return { text: out.join("\n"), conversation: conversation || senderKeyConversation(senderKey) };
}
var recordsPanel = {
  mount(ctx) {
    const ui = ctx.ui;
    const sheet = ui.sheet({ title: "\u5B9E\u65F6\u4E8B\u4EF6", desc: "QQ \u6D88\u606F\u4E0E\u901A\u77E5\u7684\u5B9E\u65F6\u6D41\uFF08\u79BB\u7EBF\u4E5F\u80FD\u770B\u5DF2\u5B58\u50A8\u7684\uFF09\u3002" });
    const status = document.createElement("div");
    status.style.fontSize = "11px";
    status.style.opacity = "0.6";
    status.style.marginBottom = "6px";
    status.textContent = "\u8FDE\u63A5\u4E2D\u2026";
    const tableWrap = document.createElement("div");
    tableWrap.className = "sense-events-table-wrap";
    const table = document.createElement("table");
    table.className = "sense-events-table";
    const thead = document.createElement("thead");
    const headRow = document.createElement("tr");
    for (const [label, cls] of [
      ["\u65F6\u95F4", "sense-events-time"],
      ["\u7C7B\u578B", "sense-events-type"],
      ["\u6587\u672C", "sense-events-text"]
    ]) {
      const th = document.createElement("th");
      th.className = cls;
      th.textContent = label;
      headRow.appendChild(th);
    }
    thead.appendChild(headRow);
    const tbody = document.createElement("tbody");
    let emptyRow = document.createElement("tr");
    emptyRow.className = "sense-events-empty";
    const emptyCell = document.createElement("td");
    emptyCell.colSpan = 3;
    emptyCell.textContent = "\u6682\u65E0\u4E8B\u4EF6";
    emptyRow.appendChild(emptyCell);
    tbody.appendChild(emptyRow);
    table.append(thead, tbody);
    tableWrap.appendChild(table);
    sheet.body.append(status, tableWrap);
    ctx.root.appendChild(sheet.el);
    const wakeSheet = ui.sheet({
      title: "\u5524\u9192\u8BB0\u5F55\u6587\u4EF6",
      desc: "\u5524\u9192\u4E0E\u63A5\u7BA1\u8BB0\u5F55\uFF08JSONL\uFF0C\u4E00\u884C\u4E00\u6761\uFF09\u3002\u70B9\u51FB\u5B8C\u6574\u8DEF\u5F84\u5373\u53EF\u590D\u5236\u3002"
    });
    wakeSheet.el.classList.add("wake-log-sheet");
    const wakeRow = document.createElement("div");
    wakeRow.className = "wake-log-row";
    const wakePath = document.createElement("button");
    wakePath.type = "button";
    wakePath.className = "wake-log-path";
    wakePath.textContent = "\u8BFB\u53D6\u4E2D\u2026";
    wakePath.disabled = true;
    const wakeEdit = document.createElement("button");
    wakeEdit.type = "button";
    wakeEdit.className = "wake-log-action";
    wakeEdit.textContent = "\u4FEE\u6539";
    const wakeMeta = document.createElement("div");
    wakeMeta.className = "wake-log-meta";
    wakeRow.append(wakePath, wakeEdit);
    wakeSheet.body.append(wakeRow, wakeMeta);
    ctx.root.appendChild(wakeSheet.el);
    let wakeInfo = null;
    const errText = (e) => e instanceof Error ? e.message : String(e);
    const copyText = async (text) => {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch {
      }
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      let ok = false;
      try {
        ok = document.execCommand("copy");
      } catch {
        ok = false;
      }
      ta.remove();
      return ok;
    };
    const paintWake = (info) => {
      wakeInfo = info;
      wakeEdit.hidden = false;
      wakePath.textContent = info.path || "\u672A\u8BBE\u7F6E\uFF08\u7559\u7A7A=\u4E0D\u8BB0\u5F55\uFF09";
      wakePath.disabled = !info.path;
      wakePath.title = info.path ? `\u70B9\u51FB\u590D\u5236\u5B8C\u6574\u8DEF\u5F84
${info.path}` : "\u8FD8\u6CA1\u6709\u586B\u5199\u5524\u9192\u8BB0\u5F55\u6587\u4EF6";
      wakeEdit.textContent = info.configured ? "\u4FEE\u6539" : "\u8BBE\u7F6E";
      if (info.path) {
        const size = info.exists ? `${(info.size / 1024).toFixed(1)} KB` : "\u6587\u4EF6\u5C1A\u672A\u751F\u6210";
        wakeMeta.textContent = `\u70B9\u51FB\u5730\u5740\u590D\u5236\u5B8C\u6574\u8DEF\u5F84 \xB7 ${size}`;
      } else {
        wakeMeta.textContent = "\u70B9\u51FB\u300C\u8BBE\u7F6E\u300D\u586B\u5199\u6587\u4EF6\u540D\u6216\u7EDD\u5BF9\u8DEF\u5F84\uFF1B\u7559\u7A7A=\u4E0D\u8BB0\u5F55\u3002";
      }
      wakeMeta.classList.remove("bad");
    };
    const loadWake = async () => {
      try {
        paintWake(await ctx.invoke("getWakeLogPath", []));
      } catch (e) {
        wakeInfo = null;
        wakePath.textContent = "\u8BFB\u53D6\u5931\u8D25";
        wakePath.disabled = true;
        wakeEdit.hidden = true;
        wakeMeta.textContent = `\u5524\u9192\u8BB0\u5F55\u6587\u4EF6\u8BFB\u53D6\u5931\u8D25\uFF1A${errText(e)}`;
        wakeMeta.classList.add("bad");
      }
    };
    const beginWakeEdit = () => {
      const input = document.createElement("input");
      input.type = "text";
      input.className = "wake-log-input";
      input.value = wakeInfo?.configured ?? "";
      input.placeholder = "\u4F8B\u5982 wake-log.jsonl\uFF0C\u6216 D:\\logs\\qq-wake.jsonl";
      input.spellcheck = false;
      const save = document.createElement("button");
      save.type = "button";
      save.className = "wake-log-action";
      save.textContent = "\u4FDD\u5B58";
      const cancel = document.createElement("button");
      cancel.type = "button";
      cancel.className = "wake-log-action";
      cancel.textContent = "\u53D6\u6D88";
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
        wakeMeta.textContent = "\u6B63\u5728\u4FDD\u5B58\u2026";
        wakeMeta.classList.remove("bad");
        void ctx.setConfig("world:qqbot", { "worlds.qqbot.wakeLogFile": next }).then(
          async () => {
            await loadWake();
            wakeRow.replaceChildren(wakePath, wakeEdit);
            ui.toast("\u5524\u9192\u8BB0\u5F55\u6587\u4EF6\u5DF2\u4FDD\u5B58");
          },
          (e) => {
            input.disabled = false;
            save.disabled = false;
            cancel.disabled = false;
            wakeMeta.textContent = `\u4FDD\u5B58\u5931\u8D25\uFF1A${errText(e)}`;
            wakeMeta.classList.add("bad");
          }
        );
      };
      save.addEventListener("click", commit);
      cancel.addEventListener("click", restore);
      input.addEventListener("keydown", (event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          commit();
        } else if (event.key === "Escape") {
          event.preventDefault();
          restore();
        }
      });
      wakeRow.replaceChildren(input, save, cancel);
      input.focus();
      input.select();
    };
    wakePath.addEventListener("click", () => {
      const path = wakeInfo?.path;
      if (!path) return;
      wakePath.focus();
      void copyText(path).then((ok) => {
        ui.toast(ok ? "\u5DF2\u590D\u5236\u5B8C\u6574\u8DEF\u5F84" : "\u590D\u5236\u5931\u8D25\uFF0C\u8BF7\u624B\u52A8\u9009\u62E9\u8DEF\u5F84");
      });
    });
    wakeEdit.addEventListener("click", beginWakeEdit);
    void loadWake();
    const handle = ctx.stream({
      open: () => {
        status.textContent = "\u25CF \u5DF2\u8FDE\u63A5";
      },
      close: (willRetry) => {
        status.textContent = willRetry ? "\u25CB \u5DF2\u65AD\u5F00\uFF0C\u91CD\u8FDE\u4E2D\u2026" : "\u25CB \u5DF2\u65AD\u5F00";
      },
      message: (text) => {
        let e = {};
        try {
          e = JSON.parse(text);
        } catch {
          e = { text };
        }
        if (emptyRow) {
          emptyRow.remove();
          emptyRow = null;
        }
        const row = document.createElement("tr");
        const timeCell = document.createElement("td");
        timeCell.className = "sense-events-time";
        timeCell.textContent = (e.ts || "").slice(11, 19);
        const typeCell = document.createElement("td");
        typeCell.className = "sense-events-type";
        typeCell.textContent = e.type || "";
        const compact = compactEventText(e.text || "", e.senderKey);
        if (compact.conversation) {
          const conv = document.createElement("span");
          conv.className = "sense-events-conv";
          conv.textContent = compact.conversation;
          conv.title = compact.conversation;
          typeCell.appendChild(conv);
        }
        const textCell = document.createElement("td");
        textCell.className = "sense-events-text";
        textCell.textContent = compact.text || e.text || "";
        row.append(timeCell, typeCell, textCell);
        tbody.appendChild(row);
        while (tbody.childElementCount > 300) tbody.removeChild(tbody.firstElementChild);
        tableWrap.scrollTop = tableWrap.scrollHeight;
      }
    });
    return handle;
  }
};
var panels = {};
for (const m of MODULES) panels[m.id] = makePanel(m);
panels["roster"] = rosterPanel;
panels["listen"] = listenPanel;
panels["delivery"] = deliveryPanel;
panels["sense"] = sensePanel;
panels["events"] = eventsPanel;
panels["records"] = recordsPanel;
var bundle = { panels };
var client_default = bundle;
export {
  client_default as default
};
