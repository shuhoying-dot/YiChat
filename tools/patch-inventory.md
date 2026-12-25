# YiChat 补丁清单（patch inventory）

2026-11-23 随 3.9.0「源码固化」建立。记录 3.6.11（仓库基线提交 60fe683）之后
对编译产物与源码的每一处外科补丁：动了哪个文件、为什么、怎么验。
基线之前的变更见各版本提交记录；3.6.12–3.8.0 的完整差异即提交
60fe683 → a925d89 的 diff，本清单自 3.8.1 起逐版登记。

涉及文件简称：
- BUNDLE = src/renderer/dist/assets/index-VcmNZFOh.js（编译渲染层，无源码）
- CSS = src/renderer/dist/assets/index-Dl50fv36.css（编译样式）
- TWEAK = src/renderer/dist/assets/yichat-ui-tweak.js（自有 UI 增强脚本，明文）
- OVERLAY = src/webview-preload/translate-overlay.js（平台页注入脚本，明文）
- MAIN = src/main.js，PRELOAD = src/preload.js（明文）

纪律：改编译产物必须先备份（备份不入仓）、锚点唯一命中校验、node --check、
改完跑 tools/check_invariants.py 与 tools/regression/run_all.py，成品包再验一遍。

## 3.8.1 问题清仓（asar MD5 c7dc37e023c909df9e41533f9642abac）

- S9 翻译缓存键改为「目标语言＋通道＋原文」，切语言不再端旧译文（OVERLAY）。
- S10 复核为 3.6.8 已修，仿真复证 Meta row 看图钮正常（无改动）。
- S11 llm 边角（MAIN/llm.js）：TTS/ASR 首跳用条目模型不再先吃 404；translate
max_tokens 按长度放大封顶 4000；testKey 增验模型存在；Gemini 数组 content 提文本。
- S6 IPC 信任边界（MAIN）：asr/tts/fill/capture/open-popup/quit/scrm 全套/
wa:preload-path 统一加 assertTrusted，正负向实测 14/14。
- S8 探针节流（OVERLAY）：8s→20s＋hidden 跳过；三 ensure 合并为一个 4s；
scope 走缓存复用。
- #21 性能页接真实数据（MAIN＋BUNDLE）：yichat:perf-metrics 采样
getAppMetrics/getSystemMemoryInfo/os.cpus，评分公式与口径说明注入页面。

## 3.8.2 四修（asar MD5 b29a1cae244d7c5eb2592646f98f3751）

- 账号卡头像白圈（CSS）：原生 CSS 把.sess-acc-avatar 撑到 40px+1px 边框而图
只有 34px；补.sess-acc-avatar-img{width/height:100%} 撑满（34/40→40/40）。
- 本人资料接收端（BUNDLE）：self-profile 同步回调 Ze 首行 return; 短路，删之
（发送端在 3.8.3 补完）。
- AI 帮写开关 v1（TWEAK）：单击只开＋dock 遮罩右让 50px＋dblclick 带 was-open
守卫关闭。
- TTS 选 Key（BUNDLE）：useState('') 改初始化链＝已存 hq('tts')→对口条目→唯一
候选，onChange 写回 gq('tts')。

## 3.8.3 本人资料抓取打通（asar MD5 cd3729060f5e2c587d3434c3ba87a3ee）

- 宿主 ipc-message 的 scrm:profile 空壳分支 {void 0} 改为调用
D.current.onProfileUpdate（BUNDLE）。
- OVERLAY 新增抓取模块：经 sendToHost('scrm:profile', {self,name,phone,
avatarUrl}) 回宿主，头像 fetch→blob→dataURL。
- TG reader：锚点.profile-content.is-me，名.profile-name，头像
.avatar-120 img，电话为.row-title 中 +号码形行（据真机快照 162509）。
- WA reader：类名混淆不可用，几何＋文本形状定位（左列面板内 100–140px
方形照片，下方第一段 ≥16px 文本为名，+号码形为电话；窄轨头像钮仅头像回退）。
- 附带修快照同名覆盖（MAIN）：yichat:save-snapshot 同秒冲突自动加 -2/-3。

## 3.8.4 TG 自动打开加固（asar MD5 a087498f592fef8460f80ae761da3515）

- ycRealClick 真实鼠标事件序列（pointerdown→…→click），治只认 mousedown 的钮。
- ycFindSettingsItem 两遍标签匹配（后代文本精确→整项短文本包含；多语言标签），
治菜单项图标字形污染 textContent。
- WA 自动路径同步改真实点击；window.__ycSelfDbg 步骤记录随 collectDiag 上报。

## 3.8.5 就绪门（asar MD5 165167783f1c33e383cec86f67b3e0ce）

- 根因（真机日志实锤）：新会话登录同步期菜单钮未渲染，旧版 3 次尝试预算烧光。
- ycSelfReady 就绪探针：未就绪不计数不尝试；就绪跃迁重置计数；每就绪期 6 次
真尝试、fn 返回 false 不扣次；ycTgBurger 加可见左上兜底。

## 3.8.6 每号一次（asar MD5 f3c1dce214c4c7bfbc2771fad5b426d3）

- 持久标记 yc-self-captured-v1（平台页 localStorage，随账号分区）：抓到带名字
资料即置标记，自动驱动见标记永久跳过；自动开页降为每号一次的首次引导，
日常新鲜度靠被动刷新。ycReadTelegram 加可见性门防读隐藏残留 DOM。

## 3.8.7 隐形罩（未单独交付，并入 3.8.8）

- 不取直读平台内部数据库（名字/电话在资料层渲染前不存在于页面；绑内部实现
更新即静默失效）。取渲染照常＋视觉隐形：TG 自动打开前注入
<style data-yc-cloak>，.btn-menu/.settings-layer 设 opacity:0+
pointer-events:none（不用 display/visibility），关层后撤罩＋9 秒安全阀；
WA 面板类名混淆，改 60ms 轮询就地隐形、关后还原。

## 3.8.8 帮写标准开关（asar MD5 a83af2666aef6b777532fd0d076d8ead）

- TWEAK dock 帮写钮改真 toggle（有 #yc-ai-mask 则关、否则开），删 3.8.2 的
aiDockWasOpen＋dblclick 补丁（其前提「遮罩盖钮」早被 yc-from-dock 让位消除）。

## 3.8.9 数据止血（asar MD5 8ff82428fa10a52a681ea2fd3995d20e）

- 数据备份卡（TWEAK＋CSS＋MAIN＋PRELOAD）：导出/恢复 localStorage 中
yichat*/yc-*/yc_*/cq 全部键；经 vault shim 解密视图导出、可跨机恢复；
新增 IPC yichat:export-backup / yichat:import-backup（assertTrusted＋系统
对话框）；恢复为真恢复、覆盖前二次确认、写回后自动重载。
- 平台验证徽标（TWEAK＋CSS.yc3-ver）：TG/WA「已验证」绿、其余「未验证」灰。
- 冷启动文案（TWEAK）：在线数 0 时顶条改「会话将在打开后连接」。
- 英文首页 i18n 补漏（2026-11-27，版本号不变 3.8.9）：TWEAK 的 EN 表
  缺 38 条首页文案，英文界面下横幅、功能 Key 一览卡、打开会话按钮、
  会话栏空状态等回退显示中文；已补齐 EN 表（214→251 条），另把 Key
  一览「未命名」与用量卡「语音/看图/合成」三处硬编码中文改走 L()。
  成品 asar MD5 c9ae003a241d8e53cba6987354313e4e（app-v3.8.9-i18n.asar），
  不变量校验全过、Playwright 渲染零报错、#yc-wb 在位。回归门 11/12：
  仅 A7 WA 隐形罩失败，属该测试本身的时序竞态——A7 只跑夹具页＋
  overlay.js、根本不加载 dist，故与本次改动无关；佐证：对未改动的
  原版 3.8.9 asar 解出的 dist 重跑回归门，A7 同样失败（另一次跑过
  12/12），同一份代码两次结果不同。

## 3.9.11 平台页加载失败误报修复（asar MD5 bdab794707b5b6e531622405a23b0582）

- BUNDLE did-fail-load 处理器（patch-ui4.js）：原来不分主/子框架、也不滤
ERR_ABORTED，子框架加载失败或被中断即把整个平台页判为 failed 且不自恢复，
遮罩盖住正常页面。触发：Telegram K 往上翻聊天记录批量加载旧消息/媒体。
真机证据（2026-12-17 快照＋overlay 日志）：失败画面下页面 DOM 完整、
overlay 正常扫描、翻译成功。改为只认主框架真失败：isMainFrame===false
与 errorCode===-3 直接忽略，真断网仍照常报。
- bundle 两处版本串此前滞留在 3.9.8，本版与 package.json/title/tweak
页脚一并对齐 3.9.11，五处一致、不变量校验全过。

## 3.9.12 账号列表滚动修复 + Meta 头像探针 + Meta 已验证标记（asar MD5 5abe913e8e9fc693ea3da8e64021e119）

- TWEAK 主页「已验证」名单 YC_VERIFIED_PLATS 加 metabiz（用户
2026-12-25 真机确认 Meta Business 登录且翻译正常后批准）。口径注意：
原定义「已验证＝翻译+资料抓取验到底」，Meta 本人资料/头像抓取尚未
接通，此标记对 Meta 只代表登录+翻译已验，代码注释已注明。

- CSS（patch-ui5.js）：账号多时默认分组竖排显示不全（真机 2026-12-25：
Telegram 8 个账号只显示 7 个，置顶能看见、窄条能看见、展开/最大化不完整；
WhatsApp 多账号同样）。根因：.sess-side 是 flex column，但分组外层 div
无 flex/min-height:0 约束，.sess-acc-list 的 overflow-y:auto 被内容撑开
永不触发，超出面板的卡片被裁且无滚动。修法全局规则（不分平台）：
.sess-side>div:has(>.sess-acc-list) 与 .sess-acc-list 加 flex/min-height:0
让列表内部滚动，窄条 .yc-narrow-cards 同补。fixture 真实 CSS+DOM 复现
（760px 高 7 张刚好、8 张第 8 张被裁 canScroll=false）→ 修复后可滚到达、
7 张布局不变、多分组与 WA .wa 卡片均可达。
- OVERLAY Meta 头像探针：账号卡本人资料 reader 只接了 Telegram/WhatsApp
（YC_SELF_READERS），Meta Business 新号头像空白源于未接、无页面结构快照
按铁律不猜锚点。本版加只读探针 ycMetaAvatarProbe：metabiz/facebook/
messenger 每会话一次把顶部/左侧方形小图候选写进
selfDbg.lastMetaAvatarProbe 随 overlay-diag 回传，拿到真机结构后再接
reader。头像本身本版未修好，待用户导出 Meta 页结构快照。
- 版本五处统一 3.9.12；不变量全过；回归 44/44 两轮（源码 dist＋成品
asar 解出 dist）；成品实测零报错、#yc-wb 在位。真机验收点：8 个账号时
第八个能滚动看到。

## 3.9.13 Meta Business 本人头像 reader（asar MD5 83c302d4bf19f9c8153a6b328e6842a1）

- OVERLAY 新增 ycReadMetaBiz 并注册进 YC_SELF_READERS.metabiz：锚点为
左轨「切换账户」钮（aria-label 语义匹配，含繁体/英文变体）内的方形
小图，左轨位置（left<=120）与尺寸（16-64 方形）为辅，找不到静默不写。
证据：2026-12-25 真机探针 lastMetaAvatarProbe 唯一候选 x=16,y=82,w=24,
aria="切换账户"，src 为 fbcdn 头像 jpg，日志重复 26 次稳定；客户头像在
收件箱列表区且无此 aria。只回头像不回名字（avatar-only），经既有
ycAvatarFromEl 转 data:image/、ycSelfSend 回传。
- 探针 ycMetaAvatarProbe 保留给尚无 reader 的 facebook/messenger，
metabiz 不再跑探针。
- fixture（真实 reader 代码+探针证据 DOM）：选中切换账户头像、不误选
客户头像与右侧同 aria 诱饵、无锚点不写。
- 版本五处统一 3.9.13。真机验收点：Meta 账号卡头像是否显示。

## 版本号五处（每版必改、必须一致，check_invariants.py 校验）

package.json 的 version；dist/index.html 的 <title>；TWEAK 页脚「· vX.Y.Z」；
BUNDLE 两处（dash 的 v:`X.Y.Z`、settings 的 ver:`X.Y.Z`）。MAIN 动态读不改。
