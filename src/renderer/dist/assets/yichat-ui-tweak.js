// YiChat UI 增强（会话页精简版 · 2026-11-01）
//   1) 右侧工具栏下方续 4 个速用键：最新 / 译文 / 截图 / AI 帮写（逐栏注入，各平台各一份）；
//   2) 话术库每条补「插入」「发送」；语音气泡补「转文字」；
//   3) 未读汇总与角标、当前会话截图进剪贴板；
//   4) 设置齿轮二次点击收起、退出弹窗会话数改真实值、顶栏时钟只到分钟、会话页账号卡瘦身。
// 不触碰 React 组件树；诊断日志走 window.yichat.logMessage → ui-diag.log。
(function () {
  'use strict';

  function log(m) {
    try {
      if (window.yichat && window.yichat.logMessage) window.yichat.logMessage('[tweak] ' + m);
    } catch (e) {}
  }
  window.addEventListener('error', function (e) {
    log('ERR ' + (e && e.message) + ' @' + (e && e.filename) + ':' + (e && e.lineno));
  });
  window.addEventListener('unhandledrejection', function (e) {
    log('REJ ' + (e && e.reason));
  });
  log('loaded, readyState=' + document.readyState);

  function mkEl(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  // —— 界面语言跟随（2026-11-01）
  // 应用自己的 i18n 只管它自己的文案；我们注入的这批（工作台、速用键、弹窗、提示）
  // 用一张小表跟着切。语言存 localStorage['yichat-lang']（zh / en），切换时应用会
  // dispatch 'yichat-lang' 事件，收到就把注入节点拆掉，下次心跳按新语言重建。
  var LANG_KEY = 'yichat-lang';
  function curLang() {
    try { return localStorage.getItem(LANG_KEY) || 'zh'; } catch (e) { return 'zh'; }
  }
  var EN = {
    'API Key 管理': 'API Keys',
    '指定 WhatsApp 账号类型': 'Set WhatsApp account types', '个人版': 'Personal', '商家版': 'Business',
    '保存': 'Save', '已保存': 'Saved', '请至少填一项': 'Fill in at least one field',
    '手填商家资料': 'Enter business details manually', '商企名称': 'Business name', '电话号码': 'Phone number',
    '手填资料': 'Fill in manually', '商家资料未自动抓到': 'Business details not captured', '指定类型': 'Set type',
    'WhatsApp 账号待指定类型': 'WhatsApp account type not set',
    '这些账号在指定类型前不会自动抓取资料，点右侧按钮一次性指定。': 'These accounts will not auto-capture profiles until a type is set. Use the button to set all types now.',
    '：商企名称和电话没有自动抓到，手填一次即可，之后不再自动抓取。': ': business name and phone were not captured automatically. Fill them in once; they will not be auto-captured again.',
    '从「WhatsApp 商家版」入口新建的账号已自动是商家版；这里只处理 WhatsApp 入口下的账号。类型选错随时可改，改完对应流程会重新抓取。': 'Accounts created from the "WhatsApp Business" entry are already business accounts. This only covers accounts under the WhatsApp entry. You can change a type anytime; the matching flow will re-capture afterwards.',
    '性能监控': 'Performance',
    '凌晨好': 'Good night',
    '上午好': 'Good morning',
    '中午好': 'Good afternoon',
    '下午好': 'Good afternoon',
    '晚上好': 'Good evening',
    '近7天翻译量': 'Translations · last 7 days',
    '本机统计': 'local stats',
    '已打开': 'Open',
    '未打开': 'Not open',
    '快捷键': 'Shortcuts',
    '收起 / 展开会话栏': 'collapse / expand the session column',
    '命令面板': 'Command palette',
    '点未读直达会话': 'click an unread item to jump in',
    '搜索平台、会话、话术或设置': 'Search platforms, chats, phrases, settings',
    '没有匹配结果': 'No results',
    '未读会话': 'Unread chats',
    '主题色': 'Accent color',
    '编辑': 'Edit',
    '谨慎': 'Caution',
    '搜索平台': 'Search platforms',
    '完成': 'Done',
    'AI 帮写': 'AI Compose',
    '工具': 'Tools',
    '生成回复': 'Generate',
    '生成中…': 'Generating…',
    '填入输入框': 'Insert into input',
    '复制': 'Copy',
    '已复制': 'Copied',
    '复制失败': 'Copy failed',
    '重新生成': 'Regenerate',
    '请先在 API Key 管理里添加大模型 Key': 'Add an LLM key in API Keys first',
    '先写点梗概再生成': 'Write a brief first',
    '译回中文（核对用）': 'Back-translation (for checking)',
    '语气': 'Tone',
    '礼貌': 'Polite',
    '简洁': 'Concise',
    '促单': 'Sales-y',
    '正式': 'Formal',
    '已隐藏': 'Hidden',
    '搜索平台、会话、话术…': 'Search platforms, chats, phrases…',
    '界面语言': 'Interface language',
    '退出登录': 'Log out',
    '设置（再点一次关闭）': 'Settings (click again to close)',
    '当前没有打开的平台页，直接退出应用？': 'No platform page is open. Quit the app now?',
    '先在左边打开一个会话，再点话术': 'Open a conversation on the left first, then use Phrases',
    '操作失败：': 'Failed: ',
    '左侧没有这个平台：': 'No such platform on the left: ',
    '这个入口在当前版本里没有': 'This entry is not available in this version',
    '最新': 'Latest', '译文': 'Trans', '截图': 'Shot', '搜记录': 'Search', '未读': 'Unread',
    '平台状态': 'Platforms', '已验证': 'Verified', '未验证': 'Unverified', '数据备份': 'Data backup', '导出备份': 'Export', '恢复备份': 'Restore', '已导出': 'Exported', '项配置': 'settings', '已取消导出': 'Export canceled', '已取消恢复': 'Restore canceled', '导出失败': 'Export failed', '读取备份失败': 'Could not read backup', '这不是 YiChat 的备份文件': 'Not a YiChat backup file', '将用备份覆盖当前配置': 'This will overwrite current settings with the backup', '项': 'items', '确定恢复吗？': 'Restore now?', '确认恢复': 'Restore', '取消': 'Cancel', '恢复完成，正在重新加载…': 'Restored. Reloading…', 'Key · 账号 · 设置': 'Keys · accounts · settings', '导出一个文件，含全部 Key、账号与设置；换电脑或重装时导入即可恢复。此文件等于钥匙串，请妥善保管。': 'One file with all keys, accounts and settings. Import it on a new PC or after a reinstall. Treat it like a keychain — keep it safe.', 'Key · API 配置': 'Keys · API settings', '导出一个文件，只含 API Key、功能默认指定与音色设置；账号不在备份内，换电脑或重装后重新扫码登录即可。此文件等于钥匙串，请妥善保管。': 'One file with only your API keys, feature key assignments and voice settings. Accounts are not included — sign in again by QR scan on the new PC. Treat it like a keychain — keep it safe.', 'Key 与账号登录态': 'Keys & account logins', '账号登录态': 'account login states', '，含账号登录态，恢复后软件会重启': ', includes account login states — the app will restart after restore', '恢复完成，正在重启…': 'Restored. Restarting…', '登录态恢复失败': 'Login-state restore failed', '导出一个文件，含 API Key、功能默认指定、音色设置与账号登录态；换电脑导入后，账号有机会免扫码直接上线（平台也可能要求重新验证）。此文件等于钥匙串，请妥善保管。': 'One file with your API keys, feature key assignments, voice settings and account login states. After importing on a new PC, accounts may come back online without a QR scan (the platform may still ask you to verify again). Treat it like a keychain — keep it safe.', '导出一个文件，含 API Key、功能默认指定、音色设置与账号登录态；导出时软件会重启一次以便完整打包登录态。换电脑导入后，账号有机会免扫码直接上线（平台也可能要求重新验证）。此文件等于钥匙串，请妥善保管。': 'One file with your API keys, feature key assignments, voice settings and account login states. The app restarts once during export so login states can be packed completely. After importing on a new PC, accounts may come back online without a QR scan (the platform may still ask you to verify again). Treat it like a keychain — keep it safe.', '未读待办': 'Unread', '快捷入口': 'Shortcuts', '今日翻译': 'Translations today',
    '快捷键速查': 'Shortcuts', '缩放平台页面': 'Zoom platform pages', '重置缩放 100%': 'Reset zoom to 100%',
    '会话置于顶部 / 恢复': 'Pin session to top / restore', '收起 / 展开该条译文': 'Collapse or expand a translation',
    '近 7 天': 'Last 7 days', '今日': 'today',
    '在线账号': 'Accounts online', '接入平台': 'Platforms', '未读消息': 'Unread',
    '条': '', '个会话待处理': 'chats pending', '全部已读': 'all read', '点击平台行切换': 'click a row to switch',
    '平台已接入': 'connected', '读取中': 'loading…', '在线': 'online', '未接入': 'not added',
    '点一条直接跳到对应平台': 'Click a row to jump to that platform',
    '翻译设置': 'Translation', '引擎 · 语言': 'engine · languages',
    '平台管理': 'Platforms', '账号 · 代理': 'accounts · proxy',
    '平台设置': 'Platforms', '显示哪些平台': 'choose platforms',
    '代理设置': 'Proxy', '网络出口 · 端口': 'network · port',
    'API 密钥': 'API keys', '翻译模型': 'models', '模型接入': 'models',
    '性能': 'Performance', '延迟 · 缓存': 'latency · cache', '延迟 · 失败': 'latency · failures',
    '点击一条直接跳转': 'Click a row to jump there',
    '重置': 'Reset', '清空本地数据': 'clear local data',
    '没有未读消息': 'No unread messages', '当前全部已读': 'All read', '关闭': 'Close',
    '未读汇总': 'Unread', '搜聊天记录': 'Search chat history',
    '在当前打开的平台页里找，原文和译文都算': 'Search the open platform pages, source and translation',
    '输入关键词，回车搜索': 'Type a keyword and press Enter',
    '已加载的聊天记录都会参与搜索；往上翻更多历史，能搜到的也更多': 'Loaded messages only — scroll up for more history',
    '搜索中…': 'Searching…', '原文': 'src', '译文2': 'trans',
    '平台页收到新消息会自动汇总在这里，窗口不在前台时还会弹系统通知': 'New messages are collected here; notifications show when the window is in the background',
    '近 7 天还没有翻译记录': 'No translations in the last 7 days',
    '翻译数据读取中…': 'Loading translation stats…',
    '会话面板已收起（Ctrl+B 恢复）': 'Session panel hidden (Ctrl+B to restore)',
    '已恢复会话面板': 'Session panel restored',
    '会话置于顶部': 'Pin session to top', '恢复会话面板': 'Restore session panel',
    '收起会话面板 (Ctrl+B)': 'Hide session panel (Ctrl+B)', '收起会话面板': 'Hide session panel',
    '+ 会话': '+ Chat', '新增会话': 'New chat',
    '上线（让选中账号上线）': 'Online (bring the selected account back)',
    '离线（让选中账号离开，登录数据保留）': 'Offline (log out the selected account, session kept)',
    '置于左侧': 'Dock left', '把会话面板放回左侧': 'Put the session panel back on the left',
    '展开全部': 'Expand all', '展开会话面板': 'Expand session panel', '收起为窄条': 'Collapse to strip',
    '账号': 'account', '点击让该账号离开': 'Click to take this account offline',
    '点击让该账号上线': 'Click to bring this account online',
    '已刷新平台页': 'Platform pages reloaded', '现在没有打开的平台页': 'No platform page is open',
    '译文开关': 'Toggle translation',
    '把聊天窗口滚到最新一条消息': 'Scroll the chat to the latest message',
    '把当前会话截成图片放进剪贴板': 'Copy this chat to the clipboard as an image',
    '在当前平台页里搜聊天记录（原文 + 译文）': 'Search this platform page (source + translation)',
    '未读消息汇总': 'Unread summary',
    '先在左侧打开一个会话': 'Open a chat on the left first',
    '当前页译文已关（点一下打开）': 'Translation is off on this page — click to turn on',
    '当前页译文开着（点一下关掉）': 'Translation is on — click to turn off',
    '当前页译文跟随翻译设置（点一下关掉）': 'Following your translation settings — click to turn off',
    '当前没有未读消息': 'No unread messages',
    '添加备注': 'Add note',
    '点击添加备注': 'Click to add a note',
    '点击修改备注': 'Click to edit the note',
    '正在截图…': 'Capturing…',
    '已复制到剪贴板（': 'Copied to clipboard (', '先在左边打开一个会话': 'Open a chat on the left first',
    '当前版本不支持截图': 'This build does not support screenshots',
    '已发送': 'Sent', '发送失败：先点一下平台页的输入框再试': 'Failed: click the platform input box and retry',
    '已插入输入框，确认后按回车发送': 'Inserted into the input box — press Enter to send',
    '当前版本不支持这个操作': 'This build does not support this action',
    '常用话术存在本机。点「插入」只把内容放进输入框，点「发送」按当前平台的翻译设置自动翻译并直接发出。': 'Saved on this device. "Insert" only fills the input box; "Send" translates and sends it.',
    '插入': 'Insert', '发送': 'Send', '只放进输入框，不发送': 'Fill the input box only',
    '按当前平台翻译设置翻译后直接发出': 'Translate and send right away',
    '删除': 'Delete',
    /* v30 官方版式新增词条 */
    '在线会话': 'Online', '常用平台': 'Platforms', '自动': 'Auto',
    '今日翻译（条）': 'Translated today', '今日成功率': 'Success rate',
    '主题：跟随系统 / 亮色 / 暗色': 'Theme: auto / light / dark',
    '快捷键与使用提示': 'Shortcuts & tips', '日常操作都在这里': 'everyday actions live here',
    '只缩放网页内容，侧栏和栏目大小不变': 'Zooms page content only — sidebar keeps its size',
    '一键回到 100%': 'Back to 100% in one press',
    '会话面板收起 / 恢复': 'Hide / restore session panel',
    '左侧会话栏一键收起，再按恢复': 'Collapse the left session panel; press again to restore',
    '收起 / 展开译文': 'Collapse / expand translation',
    '点译文右上角的小箭头': 'Click the small arrow at the top-right of a translation',
    '翻译 · 本机数据不上传': 'Translation · data stays on this device',
    '版本信息': 'Version', '当前版本': 'version',
    '今日概览': 'Today', '仅本统计': 'local stats',
    '成功率': 'Success', '覆盖平台': 'Platforms',
    '翻译节点': 'Translate node', '平均翻译延迟，点击查看性能详情': 'Average latency — click for performance details',
    '不通': 'Unreachable', '收起': 'Collapse',
    '翻译节点不通，翻译会明显变卡，去翻译设置看下节点': 'Translate node unreachable — translation will lag noticeably; check the node in Translation settings',
    '优秀': 'Excellent', '良好': 'Good', '偏慢': 'Slow', '暂无数据': 'No data',
    '暂无平台': 'No platforms yet',
    '每个平台默认翻译成哪种语言': 'default target language per platform',
    '所有平台共用一个代理出口': 'one proxy exit for all platforms',
    '填自己的 Key，翻译走你的额度': 'bring your own key & quota',
    '左侧图标栏显示哪些平台': 'which platforms show in the rail',
    '翻译延迟 · 成功率 · 失败分析': 'latency · success · failures',
    '重置缩放': 'Reset zoom',
    '新消息会自动汇总到这里': 'New messages are collected here automatically',
    /* 2026-11-27 home-screen i18n: strings the English UI still showed in Chinese (user-reported 2026-11-26) */
    '功能 Key 未配置': 'No API key configured',
    '翻译、看图、AI 帮写与语音功能暂不可用，先录入一把 Key 即可开始使用。': 'Translation, vision, AI Compose and voice are unavailable until you add a key.',
    '去录入 Key': 'Add a key',
    '翻译默认 Key 未指定': 'No default translation key',
    '大模型翻译不会工作，到翻译设置里选用一把 Key 即可。': 'LLM translation will not work — pick a key in Translation settings.',
    '去翻译设置': 'Open Translation settings',
    '打开会话': 'Open chat',
    '功能 Key 一览': 'API keys by feature',
    '各功能实际用的 Key': 'which key each feature actually uses',
    '语音识别': 'Speech recognition',
    '看图': 'Vision',
    '语音合成': 'Text-to-speech',
    '音色': 'Voice',
    '中性·平衡': 'Neutral · balanced', '男声·温和': 'Male · gentle', '男声·抒情': 'Male · lyrical',
    '女声·亲切': 'Female · warm', '男声·清晰': 'Male · clear', '男声·故事感': 'Male · storyteller',
    '女声·活力': 'Female · lively', '男声·低沉': 'Male · deep', '女声·沉稳': 'Female · calm',
    '女声·明亮': 'Female · bright', '男声·朗诵': 'Male · expressive',
    '我的音色': 'My voices', '＋ 自定义音色…': '+ Custom voice…',
    '粘贴 voice_id（如在 ElevenLabs 克隆页复制）': 'Paste a voice_id (copied from the ElevenLabs clone page)',
    '起个名（如 Ivy）': 'Name it (e.g. Ivy)', '保存': 'Save', '取消': 'Cancel', '删除': 'Delete',
    '管理音色': 'Manage voices', 'voice_id 太短，检查一下有没有粘全': 'That voice_id looks too short — check it was pasted in full',
    '女声·旁白': 'Female · narrator', '男声·沉稳': 'Male · calm', '女声·年轻': 'Female · young',
    '男声·年轻': 'Male · young', '男声·磁性': 'Male · rich', '男声·美式': 'Male · American',
    '合成 Key': 'TTS Key', '预置音色': 'Preset voices', '我的声音': 'My voice',
    '试听这个音色': 'Hear this voice', '当前': 'Current',
    '还没配语音合成': 'Text-to-speech is not configured yet', '语音合成失败': 'Speech synthesis failed',
    '未配置': 'Not configured',
    '未命名': 'Unnamed',
    '录入后自动检测连接': 'Connection is checked automatically after adding',
    '保存 Key 时自动检测连接': 'Connection is checked automatically when saving a key',
    '管理 Key': 'Manage keys',
    '语音 / 看图用量': 'Voice / vision usage',
    '近7天': 'Last 7 days',
    '今天': 'Today',
    '语音': 'Voice',
    '合成': 'TTS',
    '上线（打开会话）': 'Online (open chat)',
    '还没有会话': 'No chats yet',
    '新增一个会话，登录后就能在这里收发和翻译消息': 'Add a chat — sign in and start messaging with translation here',
    '＋ 新增会话': '+ New chat',
    '未打开会话': 'No chat open',
    '点击上方账号即可打开会话': 'Click an account above to open a chat',
    '点击左侧账号卡即可打开会话': 'Click an account card on the left to open a chat',
    '暂无会话': 'No chats',
    '未打开聊天对象': 'No chat open',
    '打开一个会话后，这里会显示对方的画像信息': 'Open a chat and the other person’s profile will show here',
    '暂无告警': 'No alerts',
    '翻译节点偏慢': 'Translate node is slow',
    '翻译会明显变卡，去翻译设置看下节点': 'translation will lag noticeably — check the node in Translation settings',
    '今日翻译失败': 'Failed translations today',
    '条，去翻译设置检查节点或 Key': '— check the node or keys in Translation settings',
    '翻译节点不通，翻译会明显变卡，去翻译设置看下节点': 'Translate node unreachable — translation will lag noticeably; check the node in Translation settings'
  };
  function L(s) { return curLang() === 'en' ? (EN[s] || s) : s; }
  var uiLang = curLang();
  window.addEventListener('yichat-lang', function () {
    try {
      var wb = document.getElementById('yc-wb');
      if (wb && wb.parentNode) wb.parentNode.removeChild(wb);
      var ds = document.querySelectorAll('.yc-dock');
      for (var i = 0; i < ds.length; i++) if (ds[i].parentNode) ds[i].parentNode.removeChild(ds[i]);
      ['yc-side-toggle', 'yc-mini-bar', 'yc-narrow-col', 'yc-rail-toggle'].forEach(function (id) {
        var n = document.getElementById(id);
        if (n && n.parentNode) n.parentNode.removeChild(n);
      });
      var hb = document.getElementById('yc-head-toggle');
      if (hb && hb.parentNode) hb.parentNode.removeChild(hb);
      uiLang = curLang();
    } catch (e) {}
  });

  // 主题切换后立刻重绘工作台（3.6.8，审计 UI-6）：异常条颜色原先只在 paint 节奏里
  // 按 data-theme 重算，切到深色后最长 900ms+ 仍是浅色奶油底；问候区深色另有 CSS 兜底
  window.addEventListener('yichat-theme', function () { try { paintWorkbench(true); } catch (e) {} });
  try {
    new MutationObserver(function () { try { paintWorkbench(true); } catch (e) {} })
      .observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  } catch (e) {}

  // —— 右栏「翻译」角标的数据源：15 秒节流拉一次本机计数（只存在内存，不落盘、不外传）
  var lastStats = null;
  var lastStatsAt = 0;
  function refreshStats(force) {
    try {
      var api = window.yichat;
      if (!api || typeof api.getDailyStats !== 'function') return;
      var now = Date.now();
      if (!force && now - lastStatsAt < 15000) return;
      lastStatsAt = now;
      var p = api.getDailyStats();
      if (p && typeof p.then === 'function') p.then(function (s) { lastStats = s; }).catch(function () {});
    } catch (e) {}
  }

  // —— 翻译节点呈现统一（2026-11-21 3.6.12）——
  // 同一延迟值曾经在同屏两种写法：标题栏（编译包渲染）「偏慢 -5747ms」（bundle
  // 把 '-' 写死成分隔符，读起来像负数），异常条「5747 ms」。现在口径只有一个：
  // nodeMsInfo 给 {state, ms, text}——有效数值 →「5747 ms」；主进程判 down
  // （今日请求全失败/延迟样本损坏）→「不通」、不带数字；无数据 → nodata。
  // 标题栏数值格式已在 bundle 里定点修正（'-' 改空格）；down 态编译包分不出来
  // （avgMs<=0 只显示暂无数据），由 patchNodeStatus 改写其文本节点，退出 down 时
  // 按 bundle 口径还原（bundle 自身状态未变时不会重渲染，不还原会把不通挂死）。
  function nodeMsInfo(st) {
    if (!st) return { state: 'nodata', ms: 0, text: '' };
    if (st.nodeState === 'down') return { state: 'down', ms: 0, text: L('不通') };
    if (st.avgMs > 0) return { state: st.avgMs > 1200 ? 'slow' : 'ok', ms: Math.round(st.avgMs), text: Math.round(st.avgMs) + ' ms' };
    return { state: 'nodata', ms: 0, text: '' };
  }
  var NODE_GRADE_COLORS = { excellent: '#52c41a', normal: '#fa8c16', high: '#f5222d', none: '#98a2b3' };
  function patchNodeStatus() {
    try {
      refreshStats(false);
      var el = document.querySelector('[data-t="node-status"]');
      if (!el) return;
      var st = lastStats;
      if (!st) return;
      var info = nodeMsInfo(st);
      var tn = null;
      for (var i = 0; i < el.childNodes.length; i++) {
        if (el.childNodes[i].nodeType === 3 && /\S/.test(el.childNodes[i].nodeValue || '')) { tn = el.childNodes[i]; break; }
      }
      if (!tn) return;
      var en = curLang() === 'en';
      if (info.state === 'down') {
        var want = en ? 'Translate node: Unreachable' : '翻译节点：不通';
        if (tn.nodeValue !== want) tn.nodeValue = want;
        el.setAttribute('data-yc-nodedown', '1');
        if (el.style.color !== 'rgb(245, 34, 45)') el.style.color = '#f5222d';
      } else if (el.getAttribute('data-yc-nodedown')) {
        el.removeAttribute('data-yc-nodedown');
        var label, color;
        if (info.state === 'nodata') { label = en ? 'No data' : '暂无数据'; color = NODE_GRADE_COLORS.none; }
        else if (st.avgMs <= 400) { label = en ? 'Excellent' : '优秀'; color = NODE_GRADE_COLORS.excellent; }
        else if (st.avgMs <= 1200) { label = en ? 'Good' : '良好'; color = NODE_GRADE_COLORS.normal; }
        else { label = en ? 'Slow' : '偏慢'; color = NODE_GRADE_COLORS.high; }
        tn.nodeValue = (en ? 'Translate node: ' : '翻译节点：') + label + (info.state === 'nodata' ? '' : ' ' + info.text);
        el.style.color = color;
      }
    } catch (e) {}
  }
  setInterval(patchNodeStatus, 1000);



  // 数一下当前真正打开的平台页（退出弹窗里的「会话数」用它，应用自己写死成了 2）
  function countOpenPages() {
    var list = document.querySelectorAll('webview');
    var n = 0;
    for (var i = 0; i < list.length; i++) {
      try {
        var src = list[i].getAttribute('src') || '';
        if (src && src !== 'about:blank') n++;
      } catch (e) {}
    }
    return n;
  }

  // 退出确认弹窗：应用把会话数写死成 2（bundle 里直接 children:`2`），改成真实打开的平台页数
  function patchLogoutModal() {
    try {
      var mask = document.querySelector('.logout-mask');
      if (!mask) return;
      var body = mask.querySelector('.logout-body');
      if (!body || body.getAttribute('data-yc-fixed') === '1') return;
      body.setAttribute('data-yc-fixed', '1');
      var n = countOpenPages();
      var num = mask.querySelector('.logout-num');
      if (n > 0) {
        if (num) num.textContent = String(n);
      } else {
        body.textContent = L('当前没有打开的平台页，直接退出应用？');
      }
    } catch (e) {}
  }
  function bindLogoutCount() {
    if (window.__ycLogoutBound) return;
    window.__ycLogoutBound = true;
    document.addEventListener('click', function (e) {
      try {
        var t = e.target;
        while (t && t !== document && !(t.getAttribute && t.getAttribute('data-t') === 'logout-btn')) t = t.parentNode;
        if (!t || t === document) return;
        setTimeout(patchLogoutModal, 0);
        setTimeout(patchLogoutModal, 80);
      } catch (err) {}
    }, true);
  }


  // —— 右上角两个按钮收成图标（语言 / 退出登录），补 title 提示
  function ensureTopIcons() {
    var l = document.querySelector('[data-t="lang-btn"]');
    if (l && !l.getAttribute('title')) l.setAttribute('title', L('界面语言'));
    var o = document.querySelector('[data-t="logout-btn"]');
    if (o && !o.getAttribute('title')) o.setAttribute('title', L('退出登录'));
  }


  // —— 顶栏时钟只到分钟：秒位每秒跳一次，除了抢注意力没有信息量
  function trimClock() {
    try {
      var pills = document.querySelectorAll('.dash-pills .dash-pill');
      for (var i = 0; i < pills.length; i++) {
        var el = pills[i];
        if (!/\d{1,2}:\d{2}:\d{2}/.test(el.textContent || '')) continue;
        if (!el.__ycClockObs && typeof MutationObserver === 'function') {
          // applyClock 自带重入保护：已截断过的文本不会再匹配到秒
          el.__ycClockObs = new MutationObserver(function () { applyClock(el); });
          el.__ycClockObs.observe(el, { childList: true, subtree: true, characterData: true });
        }
        applyClock(el);
      }
    } catch (e) {}
  }
  function applyClock(el) {
    try {
      if (el.__ycBusy) return;
      var walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null, false);
      var tn, hit = null;
      while ((tn = walker.nextNode())) {
        if (/\d{4}-\d{1,2}-\d{1,2}\s+\d{1,2}:\d{2}:\d{2}/.test(tn.nodeValue || '')) { hit = tn; break; }
      }
      if (!hit) return;
      var full = hit.nodeValue.trim();
      el.title = full;   // 完整时间留给悬停
      var short = full.replace(/(\d{1,2}:\d{2}):\d{2}/, '$1');
      if (short === full) return;   // 已经截过，不再重复
      lockClockWidth(el);
      el.__ycBusy = true;
      hit.nodeValue = hit.nodeValue.replace(full, short);
      el.__ycBusy = false;
    } catch (e) { el.__ycBusy = false; }
  }

  // 秒位每秒被 React 写回完整值、我们再截掉，胶囊宽度就在 16/19 字符之间来回变，
  // 右边的「自动」胶囊被推着左右跳一下。首次截断前此刻 DOM 还是完整文本，量一次宽锁死。
  function lockClockWidth(el) {
    try {
      if (el.__ycMinW != null) return;
      var w = el.getBoundingClientRect().width;
      if (!w || w < 40) return;
      var cs = window.getComputedStyle(el);
      // min-width 在 border-box 下含 padding，content-box 下不含，先换算成同一个口径
      if (cs && cs.boxSizing !== 'border-box') {
        w -= (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
      }
      w = Math.ceil(w);
      el.style.minWidth = w + 'px';
      el.__ycMinW = w;
    } catch (e) {}
  }


  // —— 会话页：账号卡瘦身 + 空态一次性提示
  // 卡片里的「无」「📝 暂无备注」这类占位行，自用场景纯属噪音，逐行按内容隐藏，
  // 不依赖类名（不同版本类名变过，按文本更稳）
  function compactAccCards() {
    try {
      var cards = document.querySelectorAll('.sess-acc-card');
      for (var i = 0; i < cards.length; i++) {
        var meta = cards[i].querySelector('.sess-acc-meta');
        if (!meta) continue;
        // ⚠️ 不能用 data-yc-slim 做"只跑一次"标记：React 重渲染会洗掉内联
        // display:none，标记还在就再也不补，状态点和「无」就漏出来了
        // （2026-11-01 用户截图实锤）。改成每次心跳幂等重扫，代价可忽略。
        var kids = meta.children;
        for (var j = 0; j < kids.length; j++) {
          var t = (kids[j].textContent || '').trim();
          if (kids[j].classList.contains('sess-acc-name')) continue;
          if (t === '无' || t.indexOf('暂无备注') >= 0 || t === '') kids[j].style.display = 'none';
        }
      }
    } catch (e) {}
  }

  // 3.7.0 单击直达：点账号卡本体（避开卡上按钮/链接/输入）且账号离线时，等同点上线钮；
  // 会话列表只在上线后出现，这是注入层能达到的最近一步「单击打开」
  function ensureCardClick() {
    if (ensureCardClick.done) return;
    ensureCardClick.done = true;
    document.addEventListener('click', function (e) {
      try {
        var t = e.target;
        if (!t || !t.closest) return;
        if (t.closest('button, a, input, select, textarea, [data-t="card-online-btn"], [data-t="card-offline-btn"]')) return;
        var card = t.closest('.sess-acc-card');
        if (!card || isCardOnline(card)) return;
        var btn = cardOnlineBtn(card);
        if (btn) btn.click();
      } catch (err) {}
    }, false);
  }
  // 图标按钮必带说明：上线钮补原生 tooltip
  function ensureOnlineTitles() {
    var btns = document.querySelectorAll('[data-t="card-online-btn"]:not([data-yc-title])');
    for (var i = 0; i < btns.length; i++) { btns[i].setAttribute('data-yc-title', '1'); btns[i].setAttribute('title', L('上线（打开会话）')); }
  }

  var HINT_KEY = 'yichat_hint_pick_chat';
  function ensureEmptyHint() {
    try {
      var empty = document.querySelector('.sess-main-empty');
      var exist = document.getElementById('yc-empty-hint');
      var dismissed = localStorage.getItem(HINT_KEY) === '1';
      if (!empty || dismissed) {
        if (exist && exist.parentNode) exist.parentNode.removeChild(exist);
        return;
      }
      if (exist) return;
      var box = mkEl('div', 'yc-empty-hint');
      box.id = 'yc-empty-hint';
      box.appendChild(mkEl('span', 'yc-empty-hint-txt', curLang() === 'en'
        ? 'Pick a chat under any account on the left to start; Ctrl+B (⌘B) pins the session panel to the top'
        : '选中左侧任一账号下的会话即可开始；顶部「会话置于顶部」能把面板收起来'));
      var x = mkEl('span', 'yc-empty-hint-x', curLang() === 'en' ? 'Got it' : '知道了');
      x.addEventListener('click', function (e) {
        e.stopPropagation();
        try { localStorage.setItem(HINT_KEY, '1'); } catch (e2) {}
        if (box.parentNode) box.parentNode.removeChild(box);
      });
      box.appendChild(x);
      empty.appendChild(box);
    } catch (e) {}
  }


  // —— 右侧工具栏底部速用区（v13）：回到最新 / 译文开关
  //     React 重渲染会把注入节点整块换掉，所以每轮 tick 检查一次，缺了就重建。
  var TRANS_OFF_KEY = 'yichat_trans_off_manual';
  var dockTick = 0;

  // '1'=手动关 / '0'=手动开 / null=没动过（跟随应用里的翻译设置）
  function transRaw() {
    try { return localStorage.getItem(TRANS_OFF_KEY); } catch (e) { return null; }
  }
  function transOff() { return transRaw() === '1'; }

  // 只认当前真正可见的那个 webview：面板打开时其它页面还在 DOM 里但尺寸为 0
  function liveWebviews() {
    var out = [];
    var list = document.querySelectorAll('webview');
    for (var i = 0; i < list.length; i++) {
      var r = list[i].getBoundingClientRect();
      if (r.width > 200 && r.height > 150) out.push(list[i]);
    }
    return out;
  }

  function applyTransOverride() {
    var off = transOff();
    var list = liveWebviews();
    for (var i = 0; i < list.length; i++) {
      try { list[i].send('scrm:set-enabled', !off); } catch (e) {}
      if (off) {
        // 只关开关不会擦掉已经画好的译文，这里把注入的译文块一并摘掉；再打开会重新扫描生成
        try {
          list[i].executeJavaScript(
            "(function(){var n=document.querySelectorAll('.scrm-trans-overlay');" +
            "for(var i=0;i<n.length;i++){if(n[i].parentNode)n[i].parentNode.removeChild(n[i]);}" +
            "return n.length;})()", true).catch(function () {});
        } catch (e) {}
      }
    }
  }

  function scrollLatest() {
    var list = liveWebviews();
    if (!list.length) { return false; }
    var js = '(function(){' +
      'var hit=0;' +
      'document.querySelectorAll(".bubbles,.scrollable-y,.chat-container,#column-center .scrollable,#main .copyable-area").forEach(function(e){' +
      '  try{ e.scrollTop=e.scrollHeight; hit++; }catch(x){}' +
      '});' +
      'window.scrollTo(0,document.body.scrollHeight);' +
      'return hit;' +
      '})()';
    for (var i = 0; i < list.length; i++) {
      try { list[i].executeJavaScript(js, true).catch(function () {}); } catch (e) {}
    }
    return true;
  }

  var SVG_DOWN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11"/><path d="m6.5 11.5 5.5 5.5 5.5-5.5"/><path d="M5 20h14"/></svg>';
  var SVG_CAMERA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l1.5-2h7L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.2"/></svg>';
  var SVG_SEARCH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/></svg>';
  var SVG_BELL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9a6 6 0 1 1 12 0c0 4 1.5 5.5 2 6H4c.5-.5 2-2 2-6z"/><path d="M10 19a2 2 0 0 0 4 0"/></svg>';
  var SVG_SPARK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3c.7 4.1 2.2 5.6 6.3 6.3-4.1.7-5.6 2.2-6.3 6.3-.7-4.1-2.2-5.6-6.3-6.3C9.8 8.6 11.3 7.1 12 3z"/></svg>';

  // 每个平台的会话页都自带一个 .sess-toolbar，应用切换平台时并不会复用同一份 DOM，
  // 所以速用区必须在「每一栏」各挂一份；且只能用 class 定位 —— 用 id 的话
  // getElementById 永远命中第一个平台那一份，其它平台就永远补不上。
  function dockBtn(key, label, html, title) {
    var b = mkEl('div', 'yc-dock-btn yc-dock-' + key);
    b.setAttribute('data-k', key);
    b.setAttribute('data-yc', '1');
    b.title = L(title || label);
    var ico = mkEl('span', 'yc-dock-ico');
    ico.innerHTML = html;
    b.appendChild(ico);
    b.appendChild(mkEl('span', 'yc-dock-lb', L(label)));
    return b;
  }

  function paintTransBtn() {
    var raw = transRaw();
    var tip = raw === '1' ? L('当前页译文已关（点一下打开）')
      : (raw === '0' ? L('当前页译文开着（点一下关掉）') : L('当前页译文跟随翻译设置（点一下关掉）'));
    var list = document.querySelectorAll('.yc-dock-trans');
    for (var i = 0; i < list.length; i++) {
      var b = list[i];
      b.classList.toggle('on', raw === '0');
      b.classList.toggle('dim', raw === '1');
      b.title = tip;
    }
  }

  function buildToolDock() {
    var dock = mkEl('div', 'yc-dock');
    dock.setAttribute('data-yc', '1');

    // 2026-11-20 用户点名不要「最新」键：不再生成（scrollLatest 函数保留，其他入口可能还用）

    var b2 = dockBtn('trans', '译文', '<span class="yc-dock-glyph">译</span>', '译文开关');
    b2.addEventListener('click', function (e) {
      e.stopPropagation();
      var next = !transOff();
      try { localStorage.setItem(TRANS_OFF_KEY, next ? '1' : '0'); } catch (e2) {}
      applyTransOverride();
      paintTransBtn();
    });

    var b3 = dockBtn('shot', '截图', SVG_CAMERA, '把当前会话截成图片放进剪贴板');
    b3.addEventListener('click', function (e) { e.stopPropagation(); captureChat(); });
    var b4 = dockBtn('ai', 'AI 帮写', SVG_SPARK, '用中文梗概生成外语回复（单击打开，双击关闭）');
    // 3.8.8：帮写钮回归标准开关——点一下开、再点一下关（3.8.2 的「单击只开+双击关」
    // 是给遮罩盖钮打的补丁；遮罩早已给工具栏让位，补丁本身成了别扭交互，用户点名改回）
    b4.addEventListener('click', function (e) { e.stopPropagation(); if (document.getElementById('yc-ai-mask')) aiClose(); else aiOpen(true); });

    // v21：搜记录 / 未读两个键按需求移除（未读汇总从主页未读卡打开，系统通知不受影响）

    dock.appendChild(b2);
    dock.appendChild(b3);
    dock.appendChild(b4);
    return dock;
  }

  // 逐栏注入：应用会把每个平台的会话页 DOM 都留着，只有当前平台可见。
  // 之前只 querySelector 第一个 .sess-toolbar，导致只有 WS 那一栏有速用区。
  function ensureToolDock() {
    try {
      var bars = document.querySelectorAll('.sess-toolbar');
      for (var i = 0; i < bars.length; i++) {
        var bar = bars[i];
        var old = bar.querySelector('.yc-dock');
        if (bar.classList.contains('sess-toolbar-collapsed')) {
          // 折叠态只剩一个细把手，塞不下五个键
          if (old && old.parentNode) old.parentNode.removeChild(old);
          continue;
        }
        if (!old) bar.appendChild(buildToolDock());
      }
      paintTransBtn();
      // 关掉译文后页面一刷新就会被应用重新打开；每 4 秒补一刀，不必每秒都发 IPC
      if (transOff()) { dockTick++; if (dockTick % 4 === 0) applyTransOverride(); }
      // 角标要跟着未读数走，所以每轮都同步一次（原来只在首次注入时算过，之后永不更新）
      syncUnread();
      arrangeDock();
    } catch (e) {}
  }

  // —— 右侧工具栏排序＋分组（2026-11-20 用户定：只做置顶＋分组，不做展开宽条）
  // 常用置顶：话术库 / AI 帮写 / 截图 / 会话；分隔线以下：翻译 / 画像 / 素材 / 关键词 / 最新 / 译文。
  // 只写 CSS order、不挪 DOM 节点，React 重渲染不会被打乱；每轮 tick 幂等重贴。
  var DOCK_ORDER = { phrases: 10, ai: 20, shot: 30, translate: 60, profile: 70, material: 80, keywords: 90, trans: 110 };
  function arrangeDock() {
    try {
      var bars = document.querySelectorAll('.sess-toolbar');
      for (var i = 0; i < bars.length; i++) {
        var bar = bars[i];
        if (bar.classList.contains('sess-toolbar-collapsed')) {
          var stale = bar.querySelector('.yc-dock-sep');
          if (stale && stale.parentNode) stale.parentNode.removeChild(stale);
          continue;
        }
        // 速用区拍平成 flex 子项，四个键才能和应用自带的键一起排序
        var dock = bar.querySelector('.yc-dock');
        if (dock && dock.style.display !== 'contents') dock.style.display = 'contents';
        var tools = bar.querySelectorAll('.sess-tool');
        for (var j = 0; j < tools.length; j++) {
          var dt = tools[j].getAttribute('data-t') || '';
          if (dt.indexOf('tool-') === 0) {
            var k = dt.slice(5);
            // 2026-11-20 用户点名不要「会话」键：应用自带键删不掉，每轮 tick 压住隐藏
            if (k === 'session') { if (tools[j].style.display !== 'none') tools[j].style.setProperty('display', 'none', 'important'); continue; }
            if (DOCK_ORDER[k] != null && tools[j].style.order !== String(DOCK_ORDER[k])) tools[j].style.order = String(DOCK_ORDER[k]);
          }
        }
        var mine = bar.querySelectorAll('.yc-dock-btn');
        for (var q = 0; q < mine.length; q++) {
          var dk = mine[q].getAttribute('data-k') || '';
          if (DOCK_ORDER[dk] != null && mine[q].style.order !== String(DOCK_ORDER[dk])) mine[q].style.order = String(DOCK_ORDER[dk]);
        }
        var sep = bar.querySelector('.yc-dock-sep');
        if (!sep) {
          sep = mkEl('div', 'yc-dock-sep');
          sep.setAttribute('data-yc', '1');
          sep.style.cssText = 'order:50;width:36px;height:1px;background:rgba(0,0,0,.14);margin:6px 0;flex-shrink:0;';
          bar.appendChild(sep);
        }
      }
    } catch (e) {}
  }

  // ================= 工具箱（v14）：话术插入 / 截图 / 未读汇总 / 搜记录 / 语音转文字 =================

  // preload 里 window.scrm 是平台适配器那套（getConversations 之类），
  // 截图 / 话术填写 / 通知 / 语音识别这些是本应用自己加的，挂在 window.yichat 上。
  // v14 当初错调了 window.scrm，导致这四个功能点了都提示「当前版本不支持」。
  function yapi() {
    if (typeof window === 'undefined') return null;
    return window.yichat || null;
  }

  function toast(msg, bad) {
    try {
      var el = document.getElementById('yc-toast');
      if (!el) {
        el = mkEl('div', 'yc-toast');
        el.id = 'yc-toast';
        document.body.appendChild(el);
      }
      el.textContent = msg;
      el.className = 'yc-toast show' + (bad ? ' bad' : '');
      clearTimeout(el.__t);
      el.__t = setTimeout(function () { el.className = 'yc-toast'; }, 2600);
    } catch (e) {}
  }

  // 当前正在看的那个平台页：取可见面积最大的（面板打开时其它页尺寸为 0）
  function activePage() {
    var list = liveWebviews();
    var best = null, area = 0;
    for (var i = 0; i < list.length; i++) {
      var r = list[i].getBoundingClientRect();
      var a = r.width * r.height;
      if (a > area) { area = a; best = list[i]; }
    }
    return best;
  }
  function wcIdOf(el) {
    try { return el && el.getWebContentsId ? el.getWebContentsId() : 0; } catch (e) { return 0; }
  }

  // —— 1) 话术库：每条话术补「插入」「发送」（React 不管这两个按钮，掉了下次 tick 再补）
  function phraseTextOf(row) {
    try {
      var box = row.firstElementChild;
      if (!box) return '';
      var t = box.lastElementChild || box;
      return String(t.innerText || t.textContent || '').trim();
    } catch (e) { return ''; }
  }

  function phraseAction(kind, text, btn) {
    var api = yapi();
    var page = activePage();
    var id = wcIdOf(page);
    if (!id) { toast(L('先在左边打开一个会话，再点话术'), true); return; }
    if (!api || !api.fillText) { toast(L('当前版本不支持这个操作'), true); return; }
    var old = btn.textContent;
    btn.disabled = true;
    btn.textContent = kind === 'send' ? '发送中…' : '插入中…';
    var task;
    try {
      task = kind === 'send' ? api.fillAndEnter(id, text) : api.fillText(id, text);
    } catch (e) {
      task = Promise.resolve({ ok: false, message: String(e && e.message || e) });
    }
    Promise.resolve(task).then(function (r) {
      btn.disabled = false;
      btn.textContent = old;
      if (kind === 'send') {
        var ok = r === true || (r && r.ok);
        toast(ok ? '已发送' : '发送失败：先点一下平台页的输入框再试', !ok);
      } else {
        var good = r && r.ok;
        toast(good ? '已插入输入框，确认后按回车发送' : ('插入失败：' + ((r && r.message) || '未知原因')), !good);
      }
    }).catch(function (e) {
      btn.disabled = false;
      btn.textContent = old;
      toast(L('操作失败：') + (e && e.message ? e.message : e), true);
    });
  }

  function ensurePhraseActions() {
    try {
      var panel = document.querySelector('.sess-slide > .set-panel');
      if (!panel) return;
      var desc = panel.querySelector('.set-panel-desc');
      if (desc && desc.getAttribute('data-yc-desc') !== '1') {
        desc.setAttribute('data-yc-desc', '1');
        desc.textContent = L('常用话术存在本机。点「插入」只把内容放进输入框，点「发送」按当前平台的翻译设置自动翻译并直接发出。');
      }
      var btns = panel.querySelectorAll('button');
      for (var i = 0; i < btns.length; i++) {
        var del = btns[i];
        if (String(del.textContent || '').trim() !== '删除') continue;
        var row = del.parentNode;
        if (!row || !row.querySelectorAll) continue;
        if (row.querySelector('.yc-ph-act')) continue;
        row.classList.add('yc-ph-row');
        var text = phraseTextOf(row);
        if (!text) continue;
        var ins = mkEl('button', 'yc-ph-act', '插入');
        ins.type = 'button';
        ins.title = L('只放进输入框，不发送');
        (function (t, b) {
          b.addEventListener('click', function (e) { e.stopPropagation(); phraseAction('insert', t, b); });
        })(text, ins);
        var send = mkEl('button', 'yc-ph-act yc-ph-send', '发送');
        send.type = 'button';
        send.title = L('按当前平台翻译设置翻译后直接发出');
        (function (t, b) {
          b.addEventListener('click', function (e) { e.stopPropagation(); phraseAction('send', t, b); });
        })(text, send);
        row.insertBefore(ins, del);
        row.insertBefore(send, del);
      }
    } catch (e) {}
  }

  // —— 2) 截图当前会话到剪贴板
  function captureChat() {
    var api = yapi();
    var id = wcIdOf(activePage());
    var en = curLang() === 'en';
    if (!id) { toast(L('先在左侧打开一个会话'), true); return; }
    if (!api || !api.capturePage) { toast(L('当前版本不支持截图'), true); return; }
    toast(L('正在截图…'));
    Promise.resolve(api.capturePage(id)).then(function (r) {
      if (r && r.ok) toast(en ? ('Copied to clipboard (' + r.width + '×' + r.height + ')')
        : ('已复制到剪贴板（' + r.width + '×' + r.height + '）'));
      else toast((en ? 'Capture failed: ' : '截图失败：') + ((r && r.message) || (en ? 'unknown reason' : '未知原因')), true);
    }).catch(function (e) {
      toast((en ? 'Capture failed: ' : '截图失败：') + (e && e.message ? e.message : e), true);
    });
  }

  // —— 账号数据快照（2026-11-01）——
  // localStorage 全表遍历 + JSON.parse 很贵：原来 collectUnread / acctMap / acctListFor
  // 各扫一遍，工作台刷新一次就要解析 N+2 遍。现在统一读这份 1.5 秒缓存。
  var ACCT_SNAP = { at: 0, data: null };
  function acctSnapshot() {
    var now = Date.now();
    if (ACCT_SNAP.data && (now - ACCT_SNAP.at) < 1500) return ACCT_SNAP.data;
    var byPlat = {}, keys = [], flat = [];
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i) || '';
        if (k.indexOf('yichat_accounts_') !== 0) continue;
        var key = k.slice(16);
        var arr = [];
        try { arr = JSON.parse(localStorage.getItem(k) || '[]'); } catch (e) { arr = []; }
        if (!Array.isArray(arr)) arr = [];
        byPlat[key] = arr;
        keys.push(key);
        for (var j = 0; j < arr.length; j++) flat.push({ plat: key, acc: arr[j] || {} });
      }
    } catch (e) {}
    var data = { byPlat: byPlat, keys: keys, flat: flat };
    ACCT_SNAP = { at: now, data: data };
    return data;
  }
  function dropAcctSnapshot() { ACCT_SNAP = { at: 0, data: null }; }
  try { window.addEventListener('storage', dropAcctSnapshot); } catch (e) {}

  // —— 3) 未读汇总：读本机账号表的 unread 字段（不外传），涨了才弹通知
  function collectUnread() {
    var total = 0, items = [];
    var snap = acctSnapshot();
    for (var i = 0; i < snap.flat.length; i++) {
      var it = snap.flat[i], a = it.acc;
      var n = Number(a.unread) || 0;
      if (n <= 0) continue;
      total += n;
      items.push({ name: a.name || a.nick || '未命名', platform: it.plat, n: n });
    }
    items.sort(function (x, y) { return y.n - x.n; });
    return { total: total, items: items };
  }

  var lastUnreadTotal = -1;
  function syncUnread() {
    var data = collectUnread();
    var list = document.querySelectorAll('.yc-dock-unread');
    for (var i = 0; i < list.length; i++) {
      var b = list[i];
      var badge = b.querySelector('.yc-dock-badge');
      if (!badge && data.total > 0) {
        badge = mkEl('i', 'yc-dock-badge');
        b.appendChild(badge);
      }
      if (badge) {
        if (data.total > 0) { badge.textContent = data.total > 99 ? '99+' : String(data.total); badge.style.display = ''; }
        else badge.style.display = 'none';
      }
      b.classList.toggle('on', data.total > 0);
      var names = data.items.slice(0, 3).map(function (x) { return x.name + '(' + x.n + ')'; }).join('、');
      b.title = data.total > 0
        ? (curLang() === 'en' ? (data.total + ' unread: ' + names) : (data.total + ' 条未读：' + names))
        : L('当前没有未读消息');
    }
    if (lastUnreadTotal >= 0 && data.total > lastUnreadTotal && document.hidden) {
      var api = yapi();
      var top = data.items.slice(0, 2).map(function (x) { return x.name + ' ' + x.n; }).join('、');
      if (api && api.notify) {
        try { api.notify({ title: 'YiChat · ' + (data.total - lastUnreadTotal) + ' 条新消息', body: top || '有新消息进来' }); } catch (e) {}
      }
    }
    lastUnreadTotal = data.total;
    return data;
  }

  function closeUnreadModal() {
    var m = document.getElementById('yc-unread-mask');
    if (m && m.parentNode) m.parentNode.removeChild(m);
  }

  function openUnreadModal() {
    closeUnreadModal();
    var data = collectUnread();
    var mask = mkEl('div', '');
    mask.id = 'yc-unread-mask';
    var en = curLang() === 'en';
    var box = mkEl('div', 'yc-modal');
    box.appendChild(mkEl('h3', '', L('未读汇总')));
    box.appendChild(mkEl('div', 'yc-modal-sub', data.total > 0
      ? (en ? (data.total + ' unread in ' + data.items.length + ' chats') : ('共 ' + data.total + ' 条未读，' + data.items.length + ' 个会话'))
      : L('当前全部已读')));
    var wrap = mkEl('div', 'yc-online-list');
    if (!data.total) {
      var empty = mkEl('div', 'yc-online-empty');
      empty.appendChild(mkEl('b', '', L('没有未读消息')));
      empty.appendChild(mkEl('div', '', L('平台页收到新消息会自动汇总在这里，窗口不在前台时还会弹系统通知')));
      wrap.appendChild(empty);
    } else {
      for (var i = 0; i < data.items.length; i++) {
        var row = mkEl('div', 'yc-online-row');
        row.appendChild(mkEl('i', 'yc-online-dot'));
        row.appendChild(mkEl('span', 'yc-online-name', data.items[i].name));
        row.appendChild(mkEl('span', 'yc-online-plat', data.items[i].platform + ' · ' + data.items[i].n));
        wrap.appendChild(row);
      }
    }
    box.appendChild(wrap);
    var foot = mkEl('div', 'yc-modal-foot');
    var btn = mkEl('span', 'yc-modal-btn', L('关闭'));
    btn.addEventListener('click', closeUnreadModal);
    foot.appendChild(btn);
    box.appendChild(foot);
    mask.appendChild(box);
    mask.addEventListener('click', function (e) { if (e.target === mask) closeUnreadModal(); });
    document.body.appendChild(mask);
  }

  // —— Key 条目单一解析（2026-11-21 3.6.8 收敛，审计 S1）——
  // 原先三套口径并存：编译包翻译管线认 yichat-default-key 映射 + recv/send.keyId；
  // tweak 四个功能各自按模型名正则现挑；主页卡片/核心提醒只反映 tweak 的挑法。
  // 任一侧改规则（条目改名、调序），显示与实际行为就分叉，且全程静默——
  // 2026-11-21「Key 录了、通道改了、就是不翻译」正是这么来的。
  // 现收敛为一个解析函数 resolveEntry(feature)，feature ∈ translate/vision/asr/tts/ai：
  //   1) 显式指定优先：yichat-default-key 里该功能的条目 id（与编译包管线同一张表；
  //      翻译的 'translate' 由 设置→翻译设置 写入），指定还在就用它；
  //   2) 没有指定才按模型名匹配（下方各 match*，保留各功能原规则）。
  // 四个功能入口、主页「功能 Key 一览」、异常提醒全部走这个解析，同源不再分叉。
  function apiKeyList() {
    try {
      var arr = JSON.parse((localStorage.getItem('yichat-api-keys') || localStorage.getItem('yichat_api_keys')) || '[]');
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  }
  function defaultKeyId(feature) {
    try { return JSON.parse(localStorage.getItem('yichat-default-key') || '{}')[feature] || ''; } catch (e) { return ''; }
  }
  function resolveEntry(feature) {
    var arr = apiKeyList();
    var id = defaultKeyId(feature);
    if (id) {
      for (var i = 0; i < arr.length; i++) {
        var e0 = arr[i] || {};
        if (e0.id === id && e0.key) return e0;
      }
    }
    var m = KEY_MATCHERS[feature] || KEY_MATCHERS.ai;
    return m(arr);
  }
  function matchAsr(arr) {
    var fallback = null;
    for (var i = 0; i < arr.length; i++) {
      var e = arr[i] || {};
      if (!e.key) continue;
      if (e.type === 'Claude' || e.type === 'Gemini' || e.type === 'DeepL') continue;
      if (e.asrModel || /asr|whisper|transcribe/i.test(String(e.model || ''))) return e;
      if (!fallback) fallback = e;
    }
    return fallback;
  }
  function matchVision(arr) {
    var fallback = null;
    var voiceFallback = null;
    for (var i = 0; i < arr.length; i++) {
      var e = arr[i] || {};
      if (!e.key) continue;
      if (e.type === 'Claude' || e.type === 'Gemini' || e.type === 'DeepL' || e.type === 'DeepSeek') continue;
      // 3.6.8 修序（审计 S2）：先排除语音类模型再按类型选，与 aiEntry 同口径。
      // 原实现先 `if type==='OpenAI' return`，语音条目（同为 OpenAI 类型）只要排第一，
      // 看图就会把图片发给语音模型——当前能用纯属三条 Key 的创建顺序凑巧。
      if (/asr|whisper|transcribe|tts/i.test(String(e.model || ''))) { if (!voiceFallback) voiceFallback = e; continue; }
      if (e.type === 'OpenAI') return e;
      if (!fallback) fallback = e;
    }
    return fallback || voiceFallback;
  }
  function matchTts(arr) {
    for (var i = 0; i < arr.length; i++) {
      var e = arr[i] || {};
      if (!e.key) continue;
      if (/tts/i.test(String(e.model || '')) || /tts/i.test(String(e.ttsModel || ''))) return e;
    }
    return null;
  }
  function matchAi(arr) {
    for (var i = 0; i < arr.length; i++) {
      var e = arr[i] || {};
      if (!e.key) continue;
      // 语音类模型（ASR/TTS）干不了写文字的活，跳过——否则会报 ASR requires input_audio
      if (/asr|whisper|transcribe|tts/i.test(String(e.model || ''))) continue;
      return e;
    }
    return null;
  }
  var KEY_MATCHERS = { translate: matchAi, vision: matchVision, asr: matchAsr, tts: matchTts, ai: matchAi };

  // —— 5) 语音转文字：页内点「转文字」→ 这里转给主进程识别（条目走单一解析 resolveEntry）
  function asrEntry() { return resolveEntry('asr'); }

  // llmAsr 实际挂在 window.scrm 上（preload 的 scrm 命名空间），不在 window.yichat 上：
  // v14 那次「错调 scrm」的结论把这里带反了，bindVoice 用 yapi() 永远拿不到 llmAsr，
  // 语音转文字一直回「当前版本不支持」。这里照 llmApi() 的方式先 scrm 后 yichat。
  function asrApi() {
    try { if (window.scrm && typeof window.scrm.llmAsr === 'function') return window.scrm; } catch (e) {}
    try { if (window.yichat && typeof window.yichat.llmAsr === 'function') return window.yichat; } catch (e) {}
    return null;
  }

  // —— 用量统计（本机，2026-11-20 用户点选加）：语音/看图/合成成功次数按天存，留 31 天
  function usageDayKey(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function bumpUsage(kind) {
    try {
      var all = JSON.parse(localStorage.getItem('yc-usage-v1') || '{}');
      var day = usageDayKey(new Date());
      if (!all[day]) all[day] = { v: 0, i: 0, t: 0 };
      all[day][kind] = (all[day][kind] || 0) + 1;
      var keys = Object.keys(all).sort();
      while (keys.length > 31) { delete all[keys.shift()]; }
      localStorage.setItem('yc-usage-v1', JSON.stringify(all));
    } catch (e) {}
  }
  function usageSum(days) {
    var out = { v: 0, i: 0, t: 0 };
    try {
      var all = JSON.parse(localStorage.getItem('yc-usage-v1') || '{}');
      var now = new Date();
      for (var k = 0; k < days; k++) {
        var r = all[usageDayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - k))];
        if (!r) continue;
        out.v += r.v || 0; out.i += r.i || 0; out.t += r.t || 0;
      }
    } catch (e) {}
    return out;
  }

  function bindVoice(el) {
    if (!el || el.__ycVoiceBound) return;
    el.__ycVoiceBound = true;
    el.addEventListener('ipc-message', function (e) {
      try {
        if (!e || e.channel !== 'yichat:voice-req') return;
        var d = e.args && e.args[0];
        if (!d) return;
        var api = asrApi();
        var entry = asrEntry();
        if (!api || !api.llmAsr) {
          el.send('yichat:voice-res', { reqId: d.reqId, ok: false, text: '当前版本不支持语音识别' });
          return;
        }
        if (!entry) {
          el.send('yichat:voice-res', {
            reqId: d.reqId, ok: false,
            text: '还没配语音识别：设置 → API Key 里加一个 OpenAI（或自定义）Key，模型填 whisper-1；用小米 MiMo 的话地址填 api.xiaomimimo.com/v1、模型填 mimo-v2.5-asr',
          });
          return;
        }
        Promise.resolve(api.llmAsr(entry, d.b64, d.mime)).then(function (r) {
          if (r && r.ok) bumpUsage('v');
          el.send('yichat:voice-res', {
            reqId: d.reqId, ok: !!(r && r.ok),
            text: (r && (r.text || r.message)) || '识别失败',
          });
        }).catch(function (err) {
          el.send('yichat:voice-res', { reqId: d.reqId, ok: false, text: '识别失败：' + (err && err.message || err) });
        });
      } catch (x) {}
    });
  }

  function bindVoiceAll() {
    var list = document.querySelectorAll('webview');
    for (var i = 0; i < list.length; i++) bindVoice(list[i]);
  }

  // —— 5b) 图片看懂：页内点「看图」→ 这里转给主进程视觉模型（走 llmChat 的多模态消息）
  var IMG_PROMPT = '你是帮我看懂图片的助手，请用简体中文回复。规则：1）图片里有文字时，先逐行抄出原文，再给出中文翻译；2）没有文字时，用一两句话说清图片内容（人物/物品/场景/关键信息）；3）如果是截图、单据或聊天记录，重点说明关键信息（金额、时间、名称、联系方式等）。不要寒暄，直接给结果。';
  function visionEntry() { return resolveEntry('vision'); }

  function bindImg(el) {
    if (!el || el.__ycImgBound) return;
    el.__ycImgBound = true;
    el.addEventListener('ipc-message', function (e) {
      try {
        if (!e || e.channel !== 'yichat:img-req') return;
        var d = e.args && e.args[0];
        if (!d || !d.dataUrl) return;
        var api = llmApi();
        var entry = visionEntry();
        if (!api || !api.llmChat) {
          el.send('yichat:img-res', { reqId: d.reqId, ok: false, text: '当前版本不支持看图' });
          return;
        }
        if (!entry) {
          el.send('yichat:img-res', {
            reqId: d.reqId, ok: false,
            text: '还没配看图模型：设置 → API Key 里加一个 OpenAI（或自定义）Key，模型填 gpt-4o-mini 这类带视觉的',
          });
          return;
        }
        var useEntry = entry.visionModel ? Object.assign({}, entry, { model: entry.visionModel }) : entry;
        var messages = [{
          role: 'user',
          content: [
            { type: 'text', text: IMG_PROMPT },
            { type: 'image_url', image_url: { url: d.dataUrl } },
          ],
        }];
        Promise.resolve(api.llmChat(useEntry, messages, 900)).then(function (r) {
          if (r && r.ok) bumpUsage('i');
          el.send('yichat:img-res', {
            reqId: d.reqId, ok: !!(r && r.ok),
            text: (r && (r.text || r.message)) || '识别失败',
          });
        }).catch(function (err) {
          el.send('yichat:img-res', { reqId: d.reqId, ok: false, text: '识别失败：' + (err && err.message || err) });
        });
      } catch (x) {}
    });
  }

  function bindImgAll() {
    var list = document.querySelectorAll('webview');
    for (var i = 0; i < list.length; i++) bindImg(list[i]);
  }

  // —— 5c) 弹窗登录接力：页内 window.open 被拦下后，经这里交给主进程开真窗口（继承账号 session）
  function bindPopup(el) {
    if (!el || el.__ycPopupBound) return;
    el.__ycPopupBound = true;
    el.addEventListener('ipc-message', function (e) {
      try {
        if (!e || e.channel !== 'yichat:popup-req') return;
        var d = e.args && e.args[0];
        if (!d || !d.url) return;
        var api = null;
        try { if (window.yichat && typeof window.yichat.openPopup === 'function') api = window.yichat; } catch (err) {}
        if (!api) return;
        var part = '';
        try { part = el.getAttribute('partition') || ''; } catch (err) {}
        api.openPopup(part, String(d.url));
      } catch (x) {}
    });
  }

  function bindPopupAll() {
    var list = document.querySelectorAll('webview');
    for (var i = 0; i < list.length; i++) bindPopup(list[i]);
  }

  // —— 5d) 健康自检（2026-11-21 3.6.10）：overlay 判定某平台翻译静默失效后报上来，
  // 并入工作台异常条（paintAlert）。签名 = 平台+原因，各自独立关闭记录；
  // overlay 报恢复（state:'ok'）时连同关闭记录一起清掉，下次再犯能重新出现。
  var healthMap = {}; // signature -> { platform, reason }
  var HEALTH_DISMISS_KEY = 'yc-health-dismissed';
  function healthDismissed() {
    try { return JSON.parse(localStorage.getItem(HEALTH_DISMISS_KEY) || '{}') || {}; } catch (e) { return {}; }
  }
  function setHealthDismissed(m) {
    try { localStorage.setItem(HEALTH_DISMISS_KEY, JSON.stringify(m)); } catch (e) {}
  }
  var PLAT_FALLBACK_NAMES = {
    metabiz: 'Meta Business', facebook: 'Facebook', messenger: 'Messenger',
    instagram: 'Instagram', telegram: 'Telegram', whatsapp: 'WhatsApp', whatsappbiz: 'WhatsApp 商家版',
    line: 'Line', linebiz: 'Line Business', zalo: 'Zalo', x: 'X', tiktok: 'TikTok',
    textnow: 'TextNow', gmessages: 'Google Messages', gvoice: 'Google Voice',
    gchat: 'Google Chat', snapchat: 'Snapchat', signal: 'Signal', chrome: 'Chrome'
  };
  function platDisplayName(key) {
    try {
      var ps = railPlatforms();
      for (var i = 0; i < ps.length; i++) if (ps[i].key === key) return ps[i].name;
    } catch (e) {}
    return PLAT_FALLBACK_NAMES[key] || key;
  }
  function bindHealth(el) {
    if (!el || el.__ycHealthBound) return;
    el.__ycHealthBound = true;
    el.addEventListener('ipc-message', function (e) {
      try {
        if (!e || e.channel !== 'yichat:health') return;
        var d = e.args && e.args[0];
        if (!d || !d.signature) return;
        if (d.state === 'ok') {
          if (healthMap[d.signature]) delete healthMap[d.signature];
          var dm = healthDismissed();
          if (dm[d.signature]) { delete dm[d.signature]; setHealthDismissed(dm); }
        } else {
          healthMap[d.signature] = { platform: d.platform || '', reason: d.reason || '' };
        }
        var wb = document.getElementById('yc-wb');
        if (wb) paintAlert(wb);
      } catch (x) {}
    });
  }
  function bindHealthAll() {
    var list = document.querySelectorAll('webview');
    for (var i = 0; i < list.length; i++) bindHealth(list[i]);
  }

  // —— WhatsApp 平台键定型 + 商家手填兜底（宿主侧）——
  // 平台列表里「WhatsApp」与「WhatsApp 商家版」是同级入口，入口即类型：
  // 账号类型只由所属平台键决定（whatsapp→个人版、whatsappbiz→商家版），
  // overlay 按宿主下发的 platformKey 自行定型，宿主侧不再保存任何账号级
  // 类型事实。3.9.4 曾加过存量号一次性指定（yc-wa-types-v1 指定表 +
  // 启动弹窗 + setWaType 下发），3.9.5 按用户拍板全部删除——那是平台键
  // 之外的第二事实源；改类型唯一方式是换入口重新登录。宿主侧只剩与
  // 类型无关的手填兜底：手填值经 executeJavaScript 同步进对应 webview
  // 的页面 localStorage（yc-manual-profile-v1），overlay 读到即优先于
  // 自动抓取（口径与 3.9.4 不变）。
  var WA_MANUAL_KEY = 'yc-manual-profiles-v1';
  var WA_NEEDED_KEY = 'yc-manual-needed-v1';
  function waJson(key, dft) {
    try { var v = JSON.parse(localStorage.getItem(key) || 'null'); return (v && typeof v === 'object') ? v : dft; } catch (e) { return dft; }
  }
  function waSetJson(key, obj) { try { localStorage.setItem(key, JSON.stringify(obj)); } catch (e) {} }
  function waManualStore() { return waJson(WA_MANUAL_KEY, {}); }
  function waNeededStore() { return waJson(WA_NEEDED_KEY, {}); }
  function waAccounts(plat) {
    try { var a = JSON.parse(localStorage.getItem('yichat_accounts_' + plat) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; }
  }
  function waFindAccount(plat, id) {
    var arr = waAccounts(plat);
    for (var i = 0; i < arr.length; i++) if (arr[i] && arr[i].id === id) return arr[i];
    return null;
  }
  function waParsePartition(el) {
    var p = (el && el.getAttribute && el.getAttribute('partition')) || '';
    var m = /^persist:(whatsapp|whatsappbiz)-(.+)$/.exec(p);
    return m ? { plat: m[1], acct: m[2] } : null;
  }
  function bindWaManual(el) {
    if (!el || el.__ycWaBound) return;
    el.__ycWaBound = true;
    el.addEventListener('ipc-message', function (e) {
      try {
        if (!e || e.channel !== 'scrm:profile-manual-needed') return;
        var info = waParsePartition(el);
        if (!info) return;
        if (waManualStore()[info.acct]) return;
        var nd = waNeededStore();
        if (!nd[info.acct]) {
          nd[info.acct] = { plat: info.plat, ts: Date.now() };
          waSetJson(WA_NEEDED_KEY, nd);
        }
      } catch (err) {}
    });
  }
  function syncWaWebview(el) {
    var info = waParsePartition(el);
    if (!info) return;
    bindWaManual(el);
    var url = '';
    try { url = el.getURL ? String(el.getURL() || '') : ''; } catch (e) {}
    if (url.indexOf('whatsapp') < 0) return; // 页面还没落到 WA：本拍不推，下拍再来
    // 3.9.5：只同步手填值。类型不再下发——overlay 按 platformKey 定型
    // （平台键由 bundle 的翻译配置通道下发，与账号所属平台恒一致）。
    var manual = waManualStore()[info.acct] || null;
    var sig = manual ? manual.name + '|' + manual.phone : '';
    if (el.__ycWaSyncSig === sig) return;
    el.__ycWaSyncSig = sig;
    var js = "(function(){try{" +
      "var m=" + JSON.stringify(manual) + ";" +
      "if(m){localStorage.setItem('yc-manual-profile-v1',JSON.stringify(m));}else{localStorage.removeItem('yc-manual-profile-v1');}" +
      "return 1;}catch(e){return 0;}})()";
    try {
      var p = el.executeJavaScript(js, true);
      if (p && p.then) p.then(function (r) { if (!r) el.__ycWaSyncSig = ''; }, function () { el.__ycWaSyncSig = ''; });
    } catch (e) { el.__ycWaSyncSig = ''; }
  }
  // 手填值对账号卡记录有最高优先级：bundle 状态回写若把记录改回旧值，
  // 这里按手填存储纠正回来（只在不一致时写，避免无谓 churn）
  function waEnforceManual() {
    var mp = waManualStore();
    var plats = ['whatsapp', 'whatsappbiz'];
    for (var pi = 0; pi < plats.length; pi++) {
      var arr = waAccounts(plats[pi]);
      var dirty = false;
      for (var i = 0; i < arr.length; i++) {
        var a = arr[i], m = a && mp[a.id];
        if (!m) continue;
        if (a.name !== m.name || (m.phone && a.phone !== m.phone)) {
          a.name = m.name;
          if (m.phone) a.phone = m.phone;
          dirty = true;
        }
      }
      if (dirty) {
        try { localStorage.setItem('yichat_accounts_' + plats[pi], JSON.stringify(arr)); } catch (e) {}
        try { window.dispatchEvent(new CustomEvent('yichat-accounts-changed')); } catch (e) {}
        dropAcctSnapshot();
      }
    }
  }
  function syncWaAll() {
    var list = document.querySelectorAll('webview');
    for (var i = 0; i < list.length; i++) { try { syncWaWebview(list[i]); } catch (e) {} }
    waEnforceManual();
  }
  function waClearSyncSigs() {
    var list = document.querySelectorAll('webview');
    for (var i = 0; i < list.length; i++) list[i].__ycWaSyncSig = '';
  }
  // —— 弹窗（与未读弹窗同形态：遮罩 + 卡片，点遮罩关）——
  function waModalShell(id, titleText) {
    waCloseModal(id);
    var dark = document.documentElement.getAttribute('data-theme') === 'dark';
    var mask = mkEl('div', '');
    mask.id = id;
    mask.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:99999;display:flex;align-items:center;justify-content:center;';
    var card = mkEl('div', '');
    card.style.cssText = 'border-radius:14px;padding:20px 22px;width:440px;max-width:92vw;max-height:84vh;overflow:auto;box-shadow:0 12px 40px rgba(0,0,0,.25);' +
      (dark ? 'background:#1f242b;color:#e8eaed;' : 'background:#fff;color:#111;');
    var h = mkEl('div', '', titleText);
    h.style.cssText = 'font-size:16px;font-weight:600;margin-bottom:6px;';
    card.appendChild(h);
    mask.appendChild(card);
    document.body.appendChild(mask);
    mask.addEventListener('click', function (e) { if (e.target === mask) waCloseModal(id); });
    return { mask: mask, card: card };
  }
  function waCloseModal(id) {
    var m = document.getElementById(id);
    if (m && m.parentNode) m.parentNode.removeChild(m);
  }
  function waModalBtns(card, saveId, onSave) {
    var row = mkEl('div', '');
    row.style.cssText = 'display:flex;justify-content:flex-end;gap:10px;margin-top:16px;';
    var no = mkEl('button', '', L('取消'));
    no.setAttribute('data-yc', '1');
    no.style.cssText = 'padding:6px 16px;border-radius:8px;border:1px solid rgba(128,128,128,.4);background:transparent;color:inherit;cursor:pointer;font-size:13px;';
    no.addEventListener('click', function () { waCloseModal(card.parentNode.id); });
    var ok = mkEl('button', '', L('保存'));
    ok.id = saveId;
    ok.setAttribute('data-yc', '1');
    ok.style.cssText = 'padding:6px 18px;border-radius:8px;border:1px solid #25d366;background:#25d366;color:#fff;cursor:pointer;font-size:13px;';
    ok.addEventListener('click', onSave);
    row.appendChild(no);
    row.appendChild(ok);
    card.appendChild(row);
  }
  function openWaManualModal(plat, acctId) {
    if (!acctId) return;
    var acc = waFindAccount(plat, acctId) || {};
    var cur = waManualStore()[acctId] || {};
    var sh = waModalShell('yc-wamanual-modal', L('手填商家资料'));
    var tip = mkEl('div', '', String(acc.name || acctId) + L('：商企名称和电话没有自动抓到，手填一次即可，之后不再自动抓取。'));
    tip.style.cssText = 'font-size:12px;opacity:.65;margin-bottom:12px;line-height:1.6;';
    sh.card.appendChild(tip);
    function field(labelText, cls, val, ph) {
      var lab = mkEl('div', '', labelText);
      lab.style.cssText = 'font-size:13px;margin:10px 0 4px;';
      sh.card.appendChild(lab);
      var inp = mkEl('input', cls);
      inp.value = val || '';
      inp.setAttribute('placeholder', ph || '');
      inp.style.cssText = 'width:100%;box-sizing:border-box;padding:8px 10px;border-radius:8px;border:1px solid rgba(128,128,128,.45);background:transparent;color:inherit;font-size:14px;';
      sh.card.appendChild(inp);
      return inp;
    }
    var nameInp = field(L('商企名称'), 'ycwam-name', cur.name || (acc.name && acc.name !== '业务信息' ? acc.name : ''), 'AXPM Services');
    var phoneInp = field(L('电话号码'), 'ycwam-phone', cur.phone || acc.phone || '', '+852 6123 4567');
    waModalBtns(sh.card, 'yc-wamanual-save', function () {
      var name = String(nameInp.value || '').trim().slice(0, 64);
      var phone = String(phoneInp.value || '').trim().slice(0, 20);
      if (!name && !phone) { toast(L('请至少填一项'), true); return; }
      var mp = waManualStore();
      mp[acctId] = { name: name, phone: phone, ts: Date.now() };
      waSetJson(WA_MANUAL_KEY, mp);
      // 同步落账号记录：卡片即刻显示手填值；之后由 waEnforceManual 保优先级
      var arr = waAccounts(plat);
      for (var i = 0; i < arr.length; i++) {
        if (arr[i] && arr[i].id === acctId) {
          if (name) arr[i].name = name;
          if (phone) arr[i].phone = phone;
        }
      }
      try { localStorage.setItem('yichat_accounts_' + plat, JSON.stringify(arr)); } catch (e) {}
      try { window.dispatchEvent(new CustomEvent('yichat-accounts-changed')); } catch (e) {}
      var nd = waNeededStore();
      if (nd[acctId]) { delete nd[acctId]; waSetJson(WA_NEEDED_KEY, nd); }
      dropAcctSnapshot();
      waClearSyncSigs();
      waCloseModal('yc-wamanual-modal');
      toast(L('已保存'));
    });
  }
  // —— 5e) Key 加密状态（2026-11-21 3.6.11）：key-vault shim 在主世界留下
  // window.__ycVaultState，这里在 paintAlert 的节奏里读它并入异常条浮层。
  // 三种异常各有签名与独立关闭记录（yc-vault-dismissed，沿用健康自检口径）；
  // 状态恢复正常时清掉关闭记录，同因复发能重新出现。
  var VAULT_DISMISS_KEY = 'yc-vault-dismissed';
  function vaultDismissed() {
    try { return JSON.parse(localStorage.getItem(VAULT_DISMISS_KEY) || '{}') || {}; } catch (e) { return {}; }
  }
  function setVaultDismissed(m) {
    try { localStorage.setItem(VAULT_DISMISS_KEY, JSON.stringify(m)); } catch (e) {}
  }
  function vaultAlert() {
    var st = null;
    try { st = window.__ycVaultState || null; } catch (e) {}
    if (!st) return { sig: 'vault:off', text: '🔑 ' + L('Key 加密未启用') };
    if (st.error === 'decrypt-failed') return { sig: 'vault:decrypt-failed', text: '⚠ ' + L('API Key 解密失败：本机密钥与数据不匹配（可能拷贝了其他电脑的数据），请重新录入 Key') };
    if (st.ready && st.backend === 'fallback-plain') return { sig: 'vault:fallback-plain', text: '🔑 ' + L('系统密钥环不可用，Key 保护已降级') };
    if (!st.ready) return { sig: 'vault:off', text: '🔑 ' + L('Key 加密未启用') };
    return null;
  }
  // —— 5c) 语音发送：页内面板打字 →（可选）翻成英文 → TTS 合成 → 回页内塞进聊天附件
  function ttsEntry() { return resolveEntry('tts'); }

  // —— 保存 Key 后自动自检（2026-11-21 3.6.8，审计 S1 收尾）——
  // 设置页保存条目（pq）与写默认指定（gq）都会派发 yichat-apikeys。原先保存完没人验：
  // Key 对不对、翻译默认指定没指定，全靠用户实际使用撞墙才发现，还都是静默失败。
  // 这里在保存事件后自动：①对新增/变更的条目逐个测连接，结果用 toast 明说；
  // ②有条目、通道走大模型API、却没指定翻译默认 Key → 明确提示去指定（同一状态只提一次）。
  // 首次事件只记基线不打扰（启动时组件可能补发事件）。
  function testKeyApi() {
    try { if (window.scrm && typeof window.scrm.llmTestKey === 'function') return window.scrm; } catch (e) {}
    try { if (window.yichat && typeof window.yichat.llmTestKey === 'function') return window.yichat; } catch (e) {}
    return null;
  }
  var keyCheckState = null; // { entrySig: {id: sig}, baseline: bool, hintSig: string }
  try { keyCheckState = JSON.parse(localStorage.getItem('yc-keycheck-v1') || 'null'); } catch (e) {}
  if (!keyCheckState || typeof keyCheckState !== 'object') keyCheckState = { entrySig: {}, baseline: false, hintSig: '' };
  var keyCheckLoadTs = Date.now(); // 基线只认启动 10 秒内的补发事件，之后的都是真实保存
  function saveKeyCheckState() { try { localStorage.setItem('yc-keycheck-v1', JSON.stringify(keyCheckState)); } catch (e) {} }
  function entryCheckSig(e) {
    return [e.id || '', String(e.key || '').slice(-4), e.baseUrl || '', e.model || '', e.type || ''].join(':');
  }
  var keyCheckTimer = null;
  window.addEventListener('yichat-apikeys', function () {
    if (keyCheckTimer) clearTimeout(keyCheckTimer);
    keyCheckTimer = setTimeout(runKeySelfCheck, 700);
  });
  function runKeySelfCheck() {
    try {
      var arr = apiKeyList();
      var isBaseline = !keyCheckState.baseline && (Date.now() - keyCheckLoadTs < 10000);
      keyCheckState.baseline = true;
      // 清掉已删除条目的旧签名
      var alive = {};
      arr.forEach(function (e) { if (e && e.id) alive[e.id] = 1; });
      Object.keys(keyCheckState.entrySig).forEach(function (id) { if (!alive[id]) delete keyCheckState.entrySig[id]; });
      var changed = arr.filter(function (e) { return e && e.id && keyCheckState.entrySig[e.id] !== entryCheckSig(e); });
      arr.forEach(function (e) { if (e && e.id) keyCheckState.entrySig[e.id] = entryCheckSig(e); });
      saveKeyCheckState();
      if (isBaseline) return;
      var api = testKeyApi();
      if (api && changed.length) {
        changed.slice(0, 4).forEach(function (e) {
          Promise.resolve(api.llmTestKey(e)).then(function (r) {
            if (r && r.ok) toast('✅ Key「' + (e.name || '未命名') + '」连接成功');
            else toast('❌ Key「' + (e.name || '未命名') + '」测试失败：' + ((r && r.message) || '未知原因'), true);
          }).catch(function () {
            toast('❌ Key「' + (e.name || '未命名') + '」测试失败：请求没发出去', true);
          });
        });
      }
      // 翻译默认 Key 未指定的明确提示（与 paintAlert 同条件；这里在保存当口再提一次，同状态不重复）
      try {
        if (arr.length && !defaultKeyId('translate')) {
          var tc1 = {};
          try { tc1 = JSON.parse(localStorage.getItem('yichat_trans_config') || '{}'); } catch (e2) {}
          var chS1 = (tc1.send && tc1.send.channel) || '谷歌';
          var chR1 = (tc1.recv && tc1.recv.channel) || '谷歌';
          if (chS1 === '大模型API' || chR1 === '大模型API') {
            var hSig = arr.map(function (e) { return e.id; }).join(',');
            if (keyCheckState.hintSig !== hSig) {
              keyCheckState.hintSig = hSig;
              saveKeyCheckState();
              toast('🔑 还差一步：到 设置 → 翻译设置 里选用一把翻译默认 Key，大模型翻译才会工作', true);
            }
          }
        }
      } catch (e) {}
      try { paintWorkbench(true); } catch (e) {}
    } catch (e) {}
  }
  function bindTts(el) {
    if (!el || el.__ycTtsBound) return;
    el.__ycTtsBound = true;
    el.addEventListener('ipc-message', function (e) {
      try {
        if (!e) return;
        // 3.9.8：面板打开时问宿主当前合成条目的音色名单——OpenAI 体系
        // 条目回 11 个预置音色（默认设置页选定的 cq.ttsVoice），MiMo
        // 条目回 MiMo 名单。此前名单在面板里写死 MiMo，走鑫源合成时
        // 名字与实际出声音色对不上。
        if (e.channel === 'yichat:tts-voices-req') {
          var vEntry = ttsEntry();
          // 3.9.9：名单分支只按条目模式判断，与 finish() 的音色校验同一
          // 口径。3.9.8 这里另用 /tts/ 正则测模型名字符串——真机上鑫源
          // 语音条目经 ttsModel||model 读到的模型名不带 tts 字样，被误判
          // 成 MiMo 回了茉莉名单（设置页走模式判断所以一直正常）。
          var vMode = ycTtsEntryMode(vEntry);
          if (vEntry && vMode === 'elevenlabs') {
            // 3.9.8：ElevenLabs 条目——自定义音色（克隆声）在前、官方预置在后
            var elVoices = ycTtsCustoms().map(function (c) { return { v: String(c.id), t: String(c.name || c.id) }; });
            EL_VOICE_OPTS.forEach(function (p) { elVoices.push({ v: p[0], t: p[1] }); });
            var elStored = ycTtsVoiceStored();
            var elHas = elVoices.some(function (x) { return x.v === elStored; });
            el.send('yichat:tts-voices-res', {
              kind: 'elevenlabs', selected: elHas ? elStored : (elVoices.length ? elVoices[0].v : ''),
              voices: elVoices,
            });
          } else if (vEntry && vMode === 'openai') {
            el.send('yichat:tts-voices-res', {
              kind: 'openai', selected: ycTtsVoiceStored() || 'alloy',
              voices: TTS_VOICE_OPTS.map(function (p) { return { v: p[0], t: p[1] + ' · ' + p[0] }; }),
            });
          } else {
            el.send('yichat:tts-voices-res', {
              kind: 'mimo', selected: '茉莉',
              voices: ['茉莉', '冰糖', 'Mia', 'Chloe', '苏打', '白桦', 'Milo', 'Dean'].map(function (v) { return { v: v, t: v }; }),
            });
          }
          return;
        }
        if (e.channel !== 'yichat:tts-req') return;
        var d = e.args && e.args[0];
        if (!d || !d.text) return;
        var api = llmApi();
        var tEntry = ttsEntry();
        if (!api || typeof api.llmTts !== 'function') {
          el.send('yichat:tts-res', { reqId: d.reqId, ok: false, text: '当前版本不支持语音合成' });
          return;
        }
        if (!tEntry) {
          el.send('yichat:tts-res', { reqId: d.reqId, ok: false, text: '还没配语音合成：设置 → API Key 里加一条「小米合成」——同一把小米 Key、地址 api.xiaomimimo.com/v1、模型填 mimo-v2.5-tts' });
          return;
        }
        var finish = function (spoken) {
          // 3.9.7：解析到的合成条目是非 MiMo 的 TTS 模型（OpenAI 体系）时，
          // 聊天面板带来的 MiMo 音色名不适用，改用设置页选定的音色
          // （cq.ttsVoice，未选回 alloy；与 llm.js 的音色归一互为兜底）
          // 3.9.8：面板名单已按条目类型下发，面板带来的合法音色就是用户
          // 的逐条选择，优先于设置页默认值；不合法才回设置页值。合法＝
          // 本体系预置音色，或 cq.ttsCustomVoices 里的自定义音色（克隆声）。
          // ElevenLabs 条目：面板值/设置值原样透传，llm 方言分支做最终校验。
          var effVoice = d.voice || '茉莉';
          try {
            var fMode = ycTtsEntryMode(tEntry);
            if (fMode === 'elevenlabs') {
              var dv = String(d.voice || '');
              effVoice = (dv && dv !== '茉莉' && dv.indexOf('__') !== 0) ? dv : (ycTtsVoiceStored() || '');
            } else if (fMode === 'openai') {
              var okOpenAi = { alloy: 1, ash: 1, ballad: 1, coral: 1, echo: 1, fable: 1, nova: 1, onyx: 1, sage: 1, shimmer: 1, verse: 1 };
              var isCustom = ycTtsCustoms().some(function (c) { return String(c.id) === String(d.voice || ''); });
              effVoice = (okOpenAi[d.voice] || isCustom) ? d.voice : (ycTtsVoiceStored() || 'alloy');
            }
          } catch (e) {}
          Promise.resolve(api.llmTts(tEntry, spoken, effVoice)).then(function (r) {
            if (r && r.ok) bumpUsage('t');
            el.send('yichat:tts-res', {
              reqId: d.reqId, ok: !!(r && r.ok), spoken: spoken,
              audioBase64: (r && r.audioBase64) || '',
              mime: (r && r.mime) || 'audio/wav',
              text: (r && (r.text || r.message)) || '',
            });
          }).catch(function (err) {
            el.send('yichat:tts-res', { reqId: d.reqId, ok: false, spoken: spoken, text: '合成失败：' + (err && err.message || err) });
          });
        };
        var src = String(d.text || '');
        // 3.9.9：目标语言由面板手动选（d.lang）；旧面板只有 translate
        // 布尔（=英文）。lang=none 或无中文时不翻译、原样合成。
        var TGT_LANGS = { en: '英文', vi: '越南语', hi: '印地语', es: '西班牙语', id: '印尼语', th: '泰语', ko: '韩语', ja: '日语', ru: '俄语', ar: '阿拉伯语', pt: '葡萄牙语' };
        var tgtName = TGT_LANGS[String(d.lang || '')] || (d.translate ? '英文' : '');
        if (tgtName && /[一-鿿]/.test(src)) {
          var wEntry = aiEntry();
          if (!wEntry || typeof api.llmChat !== 'function') { finish(src); return; }
          Promise.resolve(api.llmChat(wEntry, [{ role: 'user', content: '把下面这段话翻译成自然、地道的口语' + tgtName + '，只输出译文，不要加任何解释：\n' + src }], 600)).then(function (r) {
            var t = (r && r.ok && (r.text || r.message)) ? String(r.text || r.message).trim() : '';
            finish(t || src);
          }).catch(function () { finish(src); });
        } else {
          finish(src);
        }
      } catch (x) {}
    });
  }
  function bindTtsAll() {
    var list = document.querySelectorAll('webview');
    for (var i = 0; i < list.length; i++) bindTts(list[i]);
  }


  // ================= 主页工作台（v16 · 2026-11-01） =================
  // 主页原来就三块：时钟胶囊 / 「在线会话 N」/ 两张卡，剩下 400 多像素全空。
  // 这里把整块换成工作台：
  //   左栏  平台状态矩阵（点一下切到该平台）+ 跨平台未读待办（点一下跳过去）
  //   右栏  快捷入口（复用应用自己的卡片点击）+ 今日翻译用量
  // 应用自己的 .dash-grid / .dash-side 只做 display:none 留着当"隐形按钮盒"，
  // 路由逻辑、代理弹窗、重置确认框全都沿用原版，不重写。
  var wbTick = 0;
  var wbWasHidden = false;

  var ICO = {
    translate: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h9"/><path d="M8.5 6v-2"/><path d="M11 6c0 3.5-3 6.5-7 8"/><path d="M6 9.5c1 2 2.6 3.4 4.5 4.2"/><path d="m12.5 20 4-9 4 9"/><path d="M14 17h5"/></svg>',
    platform: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.6"/></svg>',
    proxy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17"/><path d="M12 3.5c2.4 2.4 3.6 5.3 3.6 8.5S14.4 18.1 12 20.5c-2.4-2.4-3.6-5.3-3.6-8.5S9.6 5.9 12 3.5z"/></svg>',
    apikey: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="12" r="3.6"/><path d="M11.6 12H20"/><path d="M17 12v3"/><path d="M14 12v2.4"/></svg>',
    performance: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 20V4"/><path d="M3.5 20h17"/><path d="m7 15 3.6-4.4 3 2.6L20 6"/></svg>',
    reset: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12a8 8 0 1 1-2.7-6"/><path d="M20 4v4.5h-4.5"/></svg>'
  };

  // v17 工作台附加图标
  var ICO_USERS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.4"/><path d="M3.5 19c.7-3 2.9-4.6 5.5-4.6S13.8 16 14.5 19"/><path d="M15.5 5.2a3.4 3.4 0 0 1 0 5.6"/><path d="M17.5 14.6c1.6.7 2.6 2.1 3 4.4"/></svg>';
  var ICO_BELL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M18 10a6 6 0 1 0-12 0c0 4.4-1.5 5.6-2 6.4-.2.4 0 .6.4.6h15.2c.4 0 .6-.2.4-.6-.5-.8-2-2-2-6.4z"/><path d="M10 20a2.2 2.2 0 0 0 4 0"/></svg>';
  var ICO_CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><path d="m8.3 12.2 2.5 2.5 5-5.2"/></svg>';
  var ICO_BOLT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M13 3 5.5 13.5H11L10 21l7.5-10.5H12L13 3z"/></svg>';
  var ICO_CHART = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20V10"/><path d="M10 20V4"/><path d="M16 20v-7"/><path d="M22 20H2"/></svg>';
  var ICO_EMPTY_OK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="m8.5 12.4 2.4 2.4 4.8-5"/></svg>';
  // v30 顶条 / 右栏小图标
  var ICO_CLOCK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 1.8"/></svg>';
  var ICO_CHAT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5c0 4.1-4 7.5-9 7.5-1 0-2-.1-2.9-.4L4 20l1.2-3.6C3.8 15.1 3 13.4 3 11.5 3 7.4 7 4 12 4s9 3.4 9 7.5z"/></svg>';
  var ICO_GEM = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 3.5h10l4 5.5-9 11.5L3 9z"/><path d="M3 9h18"/><path d="m9.5 9 2.5 11 2.5-11"/></svg>';

  // v30：恢复原版 6 张快捷卡（WK 数组本就有这 6 个入口，全部真实可点）
  var QUICK_DEFS = [
    { k: 'translate', t: '翻译设置', s: '每个平台默认翻译成哪种语言', c: '#fa8c16' },
    { k: 'proxy', t: '代理设置', s: '所有平台共用一个代理出口', c: '#1890ff' },
    { k: 'apikey', t: 'API Key 管理', s: '填自己的 Key，翻译走你的额度', c: '#722ed1' },
    { k: 'platform', t: '平台设置', s: '左侧图标栏显示哪些平台', c: '#2f6bff' },
    { k: 'performance', t: '性能监控', s: '翻译延迟 · 成功率 · 失败分析', c: '#13c2c2' },
    { k: 'reset', t: '重置', s: '清空本地数据', c: '#f5222d' }
  ];

  // 左侧导航上实际显示的平台（顺序跟着用户拖拽的排序走）
  function railPlatforms() {
    var out = [];
    var list = document.querySelectorAll('.rail-item');
    for (var i = 0; i < list.length; i++) {
      var el = list[i];
      var t = el.getAttribute('data-t') || '';
      if (t.indexOf('rail-') !== 0) continue;
      var key = t.slice(5);
      if (key === 'home' || key === 'settings' || key === 'phone') continue;
      // svg 抓不到时兜底 img：真实应用导航图标两种都可能用
      var svg = el.querySelector('svg') || el.querySelector('img');
      var title = el.getAttribute('title') || key;
      out.push({
        key: key,
        name: title.replace(/（[^）]*）\s*$/, ''),
        svg: svg ? svg.outerHTML : ''
      });
    }
    return out;
  }

  // 本机账号表：yichat_accounts_<platform> → {账号数, 在线数, 未读数}
  function acctMap() {
    var snap = acctSnapshot(), map = {};
    for (var key in snap.byPlat) {
      if (!Object.prototype.hasOwnProperty.call(snap.byPlat, key)) continue;
      var arr = snap.byPlat[key], n = 0, on = 0, un = 0;
      for (var j = 0; j < arr.length; j++) {
        var a = arr[j] || {};
        n++;
        if (a.online === true || a.online === 'true' || a.online === 1 || a.online === '1') on++;
        un += Number(a.unread) || 0;
      }
      map[key] = { n: n, on: on, un: un };
    }
    return map;
  }

  function aggFor(map, key) {
    if (map[key]) return map[key];
    var ks = Object.keys(map);
    for (var i = 0; i < ks.length; i++) {
      var k2 = ks[i];
      if (k2 === key || k2.indexOf(key) >= 0 || key.indexOf(k2) >= 0) return map[k2];
    }
    return { n: 0, on: 0, un: 0 };
  }

  // 平台品牌色：导航没给图标时用色块兜底，保持每行有辨识度
  var PLAT_COLORS = {
    whatsapp: '#25d366', telegram: '#229ed9', line: '#06c755', messenger: '#0084ff',
    instagram: 'linear-gradient(135deg,#f58529,#dd2a7b,#8134af)', tiktok: '#111111',
    x: '#111111', twitter: '#111111', facebook: '#1877f2', kakao: '#fee500', signal: '#3a76f0'
  };
  function platColor(key) {
    var k = String(key || '').toLowerCase();
    var ks = Object.keys(PLAT_COLORS);
    for (var i = 0; i < ks.length; i++) if (k.indexOf(ks[i]) >= 0) return PLAT_COLORS[ks[i]];
    return '#98a2b3';
  }

  // 单平台账号明细（名字 / 在线 / 未读），供头像点使用
  function acctListFor(key) {
    var snap = acctSnapshot();
    if (snap.byPlat[key]) return snap.byPlat[key];
    for (var i = 0; i < snap.keys.length; i++) {
      var kk = snap.keys[i];
      if (kk.indexOf(key) >= 0 || key.indexOf(kk) >= 0) return snap.byPlat[kk];
    }
    return [];
  }

  function gotoPlatform(key) {
    var el = document.querySelector('.rail-item[data-t="rail-' + key + '"]');
    if (el) { el.click(); return; }
    toast(L('左侧没有这个平台：') + key, true);
  }

  // 快捷入口：转手去点应用自己那张隐形卡片，路由 / 弹窗 / 确认框全走原逻辑
  function clickQuick(k) {
    var dt = k === 'proxy' ? 'quick-undefined' : ('quick-' + k);
    var card = document.querySelector('.dash-grid .dash-card[data-t="' + dt + '"]');
    if (!card) { toast(L('这个入口在当前版本里没有'), true); return; }
    card.click();
  }

  // v28：单列四横带（KPI → 平台状态 → 翻译|未读 → 工具条 + 快捷键行）
  // 诊断：旧版"内容挤左、状态甩右、中间悬空"= flex 撑两端；四卡同权重 = 没有视觉重心。
  // 处方：平台行改固定栅格、标题降级为小节标签、只留一个 26px 重心、低频入口压到底部。
  // v30：对齐官方版式——顶条(时钟/主题/在线会话/常用平台) + 左主区(快捷入口六宫格 + 快捷键提示卡 + 底部行)
  //      + 右栏(版本信息 / 今日概览 / 翻译节点 / 未读待办)。
  //      原版顶条由 React 每秒重渲，不能注入节点，所以整条自建；主题胶囊点击时转触发应用自带的隐藏胶囊。
  // —— v32.1 增补：六宫格排序/隐藏、左栏角标、今日目标、AI 帮写 ——
  var TILE_ORDER_KEY = 'yichat_tile_order', TILE_HIDDEN_KEY = 'yichat_tile_hidden';
  function tilePrefs() {
    var order = null, hidden = [];
    try { order = JSON.parse(localStorage.getItem(TILE_ORDER_KEY) || 'null'); } catch (e) {}
    try { hidden = JSON.parse(localStorage.getItem(TILE_HIDDEN_KEY) || '[]'); } catch (e) {}
    var keys = QUICK_DEFS.map(function (d) { return d.k; });
    if (!Array.isArray(order)) order = keys.slice();
    order = order.filter(function (k) { return keys.indexOf(k) >= 0; });
    keys.forEach(function (k) { if (order.indexOf(k) < 0) order.push(k); });
    if (!Array.isArray(hidden)) hidden = [];
    hidden = hidden.filter(function (k) { return keys.indexOf(k) >= 0; });
    return { order: order, hidden: hidden };
  }
  function saveTilePrefs(p) {
    try {
      localStorage.setItem(TILE_ORDER_KEY, JSON.stringify(p.order));
      localStorage.setItem(TILE_HIDDEN_KEY, JSON.stringify(p.hidden));
    } catch (e) {}
  }
  function tileSig(wb) {
    var p = tilePrefs();
    return p.order.join(',') + '|' + p.hidden.join(',') + '|' + (wb.classList.contains('yc3-editing') ? 'E' : '');
  }
  function renderTiles(wb) {
    var tiles = wb.querySelector('.yc2-tiles');
    var hrow = wb.querySelector('.yc3-hidden-row');
    if (!tiles) return;
    var p = tilePrefs();
    var editing = wb.classList.contains('yc3-editing');
    tiles.setAttribute('data-sig', tileSig(wb));
    tiles.innerHTML = '';
    for (var i = 0; i < p.order.length; i++) {
      var k = p.order[i];
      if (!editing && p.hidden.indexOf(k) >= 0) continue;
      var d = null;
      for (var j = 0; j < QUICK_DEFS.length; j++) if (QUICK_DEFS[j].k === k) d = QUICK_DEFS[j];
      if (!d) continue;
      var q = mkEl('div', 'yc2-tile' + (p.hidden.indexOf(k) >= 0 ? ' is-hidden' : ''));
      q.setAttribute('data-k', d.k);
      q.setAttribute('data-quick', '1');
      q.setAttribute('data-yc', '1');
      if (editing) q.setAttribute('draggable', 'true');
      var ic = mkEl('i', 'yc2-tile-ico');
      ic.innerHTML = ICO[d.k] || '';
      ic.style.color = d.c;
      ic.style.background = d.c + '14';
      var tx = mkEl('div', 'yc2-tile-tx');
      tx.appendChild(mkEl('b', '', L(d.t)));
      tx.appendChild(mkEl('span', '', L(d.s)));
      q.appendChild(ic);
      q.appendChild(tx);
      if (editing) {
        var x = mkEl('span', 'yc3-tile-x', '✕');
        x.setAttribute('data-act', 'tile-hide');
        x.setAttribute('data-k', d.k);
        x.setAttribute('data-yc', '1');
        q.appendChild(x);
      }
      tiles.appendChild(q);
    }
    if (hrow) {
      hrow.innerHTML = '';
      if (editing && p.hidden.length) {
        hrow.appendChild(mkEl('span', 'yc3-hidden-lb', L('已隐藏')));
        p.hidden.forEach(function (hk) {
          var def = null;
          QUICK_DEFS.forEach(function (dd) { if (dd.k === hk) def = dd; });
          if (!def) return;
          var chip = mkEl('span', 'yc3-hidden-chip', L(def.t) + ' ＋');
          chip.setAttribute('data-act', 'tile-show');
          chip.setAttribute('data-k', hk);
          chip.setAttribute('data-yc', '1');
          hrow.appendChild(chip);
        });
      }
    }
    if (!tiles.__ycDragBound) {
      tiles.__ycDragBound = true;
      var dragK = null;
      tiles.addEventListener('dragstart', function (e) {
        var t = e.target;
        if (!t.classList || !t.classList.contains('yc2-tile')) return;
        dragK = t.getAttribute('data-k');
        try { e.dataTransfer.setData('text/plain', dragK); e.dataTransfer.effectAllowed = 'move'; } catch (err) {}
        t.classList.add('dragging');
      });
      tiles.addEventListener('dragover', function (e) {
        if (!dragK) return;
        e.preventDefault();
        var t = e.target;
        while (t && t !== tiles && !(t.classList && t.classList.contains('yc2-tile'))) t = t.parentNode;
        var olds = tiles.querySelectorAll('.yc2-tile.drop-hint');
        for (var oi = 0; oi < olds.length; oi++) olds[oi].classList.remove('drop-hint');
        if (t && t !== tiles) t.classList.add('drop-hint');
      });
      tiles.addEventListener('drop', function (e) {
        e.preventDefault();
        var t = e.target;
        while (t && t !== tiles && !(t.classList && t.classList.contains('yc2-tile'))) t = t.parentNode;
        if (!t || t === tiles || !dragK) return;
        var targetK = t.getAttribute('data-k');
        if (targetK && targetK !== dragK) {
          var p2 = tilePrefs();
          var from = p2.order.indexOf(dragK), to = p2.order.indexOf(targetK);
          if (from >= 0 && to >= 0) {
            p2.order.splice(from, 1);
            p2.order.splice(to, 0, dragK);
            saveTilePrefs(p2);
          }
        }
        dragK = null;
        renderTiles(wb);
      });
      tiles.addEventListener('dragend', function () {
        dragK = null;
        var ds = tiles.querySelectorAll('.yc2-tile.dragging, .yc2-tile.drop-hint');
        for (var di = 0; di < ds.length; di++) { ds[di].classList.remove('dragging'); ds[di].classList.remove('drop-hint'); }
      });
    }
  }

  // 左栏平台图标：在线绿点 + 未读角标（数据走 acctMap/collectUnread 同一套）
  // v333 动效：数字滚动（从上次的值滚到新值，550ms）
  var rollCache = {};
  function rollNum(el, key, to, suffix) {
    if (!el) return;
    to = Math.round(Number(to) || 0);
    var from = rollCache[key];
    rollCache[key] = to;
    if (from == null) from = 0;
    var txt = String(to) + (suffix || '');
    if (from === to) { if (el.textContent !== txt) el.textContent = txt; return; }
    if (el._rollRaf) cancelAnimationFrame(el._rollRaf);
    var t0 = performance.now(), dur = 550;
    var step = function (t) {
      var pr = Math.min(1, (t - t0) / dur);
      var e = 1 - Math.pow(1 - pr, 3);
      el.textContent = String(Math.round(from + (to - from) * e)) + (suffix || '');
      el._rollRaf = pr < 1 ? requestAnimationFrame(step) : 0;
    };
    el._rollRaf = requestAnimationFrame(step);
  }
  var lastUnTotal = null;
  var railUnPrev = {};
  function paintRailBadges() {
    var map = acctMap();
    var items = document.querySelectorAll('.rail-item');
    for (var i = 0; i < items.length; i++) {
      var el = items[i];
      var dt = el.getAttribute('data-t') || '';
      if (dt.indexOf('rail-') !== 0) continue;
      var agg = aggFor(map, dt.slice(5));
      var dot = el.querySelector('.yc-rail-dot');
      if (agg.on > 0) {
        if (!dot) { dot = mkEl('i', 'yc-rail-dot'); el.appendChild(dot); }
        dot.style.display = '';
      } else if (dot) dot.style.display = 'none';
      var bd = el.querySelector('.yc-rail-badge');
      if (agg.un > 0) {
        if (!bd) { bd = mkEl('i', 'yc-rail-badge'); el.appendChild(bd); }
        var txt = agg.un > 99 ? '99+' : String(agg.un);
        if (bd.textContent !== txt) bd.textContent = txt;
        bd.style.display = '';
        if (railUnPrev[dt] != null && agg.un > railUnPrev[dt]) { bd.classList.remove('yc-pop-a'); void bd.offsetWidth; bd.classList.add('yc-pop-a'); }
      } else if (bd) bd.style.display = 'none';
      railUnPrev[dt] = agg.un;
    }
  }

  // —— 会话页账号卡未读角标：按 data-acc-id 对上账号的 unread，红点数字挂在账号名后面
  function paintAccBadges() {
    try {
      var snap = acctSnapshot();
      var byId = {};
      for (var i = 0; i < snap.flat.length; i++) {
        var a = snap.flat[i].acc || {};
        if (a.id != null) byId[String(a.id)] = Number(a.unread) || 0;
      }
      var cards = document.querySelectorAll('.sess-acc-card');
      for (var j = 0; j < cards.length; j++) {
        var card = cards[j];
        var id = card.getAttribute('data-acc-id');
        if (id == null) continue;
        var n = byId[String(id)] || 0;
        var bd = card.querySelector('.yc-acc-badge');
        if (n > 0) {
          var host = card.querySelector('.sess-acc-name') || card;
          if (!bd) {
            bd = mkEl('i', 'yc-acc-badge');
            bd.style.cssText = 'display:inline-block;background:#ff3b30;color:#fff;font-size:10px;font-style:normal;font-weight:600;line-height:1.5;min-width:16px;text-align:center;padding:0 5px;border-radius:8px;margin-left:6px;vertical-align:2px;';
          }
          if (bd.parentNode !== host) host.appendChild(bd);
          var txt = n > 99 ? '99+' : String(n);
          if (bd.textContent !== txt) bd.textContent = txt;
          bd.style.display = 'inline-block';
        } else if (bd) bd.style.display = 'none';
      }
    } catch (e) {}
  }

  // 今日目标（进度环点击循环切换，存本机）
  function cycleGoal() {
    var steps = [100, 200, 300, 500, 1000];
    var cur = 200;
    try { cur = Number(localStorage.getItem('yichat_daily_goal') || 200) || 200; } catch (e) {}
    var next = steps[0];
    for (var i = 0; i < steps.length; i++) if (steps[i] > cur) { next = steps[i]; break; }
    try { localStorage.setItem('yichat_daily_goal', String(next)); } catch (e) {}
    toast((curLang() === 'en' ? 'Daily goal: ' : '今日目标改为 ') + next + (curLang() === 'en' ? '' : ' 条'));
  }

  // —— AI 帮写：中文梗概 → 目标语言的可发送回复（走用户自己的大模型 Key）——
  var AI_LANGS = [
    { v: '英语', en: 'English' }, { v: '韩语', en: 'Korean' }, { v: '日语', en: 'Japanese' },
    { v: '越南语', en: 'Vietnamese' }, { v: '泰语', en: 'Thai' }, { v: '西班牙语', en: 'Spanish' }, { v: '俄语', en: 'Russian' }
  ];
  var AI_TONES = ['礼貌', '简洁', '促单', '正式'];
  var aiState = { lang: '英语', tone: '礼貌', text: '' };
  function aiEntry() { return resolveEntry('ai'); }
  function llmApi() {
    try { if (window.scrm && typeof window.scrm.llmChat === 'function') return window.scrm; } catch (e) {}
    try { if (window.yichat && typeof window.yichat.llmChat === 'function') return window.yichat; } catch (e) {}
    return null;
  }
  function aiClose() {
    var m = document.getElementById('yc-ai-mask');
    if (m && m.parentNode) m.parentNode.removeChild(m);
  }
  function aiOpen(fromDock) {
    if (document.getElementById('yc-ai-mask')) return;
    var en = curLang() === 'en';
    var mask = mkEl('div', '');
    mask.id = 'yc-ai-mask';
    if (fromDock) mask.classList.add('yc-from-dock');
    var box = mkEl('div', 'yc-ai');
    var head = mkEl('div', 'yc-ai-head');
    head.appendChild(mkEl('span', 'yc-ai-star', '✦'));
    head.appendChild(mkEl('b', '', L('AI 帮写')));
    var x = mkEl('span', 'yc-ai-x', '✕');
    x.addEventListener('click', aiClose);
    head.appendChild(x);
    box.appendChild(head);
    var body = mkEl('div', 'yc-ai-body');
    // 目标语言
    body.appendChild(mkEl('div', 'yc-ai-lb', en ? 'Language' : '目标语言'));
    var lrow = mkEl('div', 'yc-ai-chips');
    AI_LANGS.forEach(function (lg) {
      var c = mkEl('span', 'yc-ai-chip' + (aiState.lang === lg.v ? ' on' : ''), en ? lg.en : lg.v);
      c.addEventListener('click', function () {
        aiState.lang = lg.v;
        var cs = lrow.querySelectorAll('.yc-ai-chip');
        for (var i = 0; i < cs.length; i++) cs[i].classList.toggle('on', cs[i] === c);
      });
      lrow.appendChild(c);
    });
    body.appendChild(lrow);
    // 语气
    body.appendChild(mkEl('div', 'yc-ai-lb', L('语气')));
    var trow = mkEl('div', 'yc-ai-chips');
    AI_TONES.forEach(function (tn) {
      var c = mkEl('span', 'yc-ai-chip' + (aiState.tone === tn ? ' on' : ''), L(tn));
      c.addEventListener('click', function () {
        aiState.tone = tn;
        var cs = trow.querySelectorAll('.yc-ai-chip');
        for (var i = 0; i < cs.length; i++) cs[i].classList.toggle('on', cs[i] === c);
      });
      trow.appendChild(c);
    });
    body.appendChild(trow);
    // 梗概
    body.appendChild(mkEl('div', 'yc-ai-lb', en ? 'Your brief (Chinese is fine)' : '你想说什么（中文写梗概）'));
    var inp = document.createElement('textarea');
    inp.className = 'yc-ai-inp';
    inp.rows = 3;
    inp.placeholder = en ? 'e.g. Ask his quantity; bulk gets wholesale price; ask country for shipping' : '例：问他要多少量，量大给批发价，让他先发收货国家算运费';
    body.appendChild(inp);
    var gen = mkEl('div', 'yc-ai-gen', L('生成回复'));
    body.appendChild(gen);
    // 结果
    var res = mkEl('div', 'yc-ai-res');
    res.style.display = 'none';
    res.appendChild(mkEl('div', 'yc-ai-lb', en ? 'Result' : '生成结果（可直接发）'));
    var out = mkEl('div', 'yc-ai-out', '');
    res.appendChild(out);
    var back = mkEl('div', 'yc-ai-back', '');
    back.style.display = 'none';
    res.appendChild(back);
    var acts = mkEl('div', 'yc-ai-acts');
    var bIns = mkEl('span', 'yc-ai-act primary', L('填入输入框'));
    bIns.addEventListener('click', function () {
      if (aiState.text) phraseAction('insert', aiState.text, document.createElement('button'));
    });
    var bCopy = mkEl('span', 'yc-ai-act', L('复制'));
    bCopy.addEventListener('click', function () {
      if (!aiState.text) return;
      function done() { toast(L('已复制')); }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(aiState.text).then(done).catch(function () { toast(L('复制失败'), true); });
      } else {
        var ta = document.createElement('textarea');
        ta.value = aiState.text;
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand('copy'); done(); } catch (e) { toast(L('复制失败'), true); }
        document.body.removeChild(ta);
      }
    });
    var bRe = mkEl('span', 'yc-ai-act', L('重新生成'));
    bRe.addEventListener('click', function () { aiRun(inp, gen, res, out, back); });
    acts.appendChild(bIns);
    acts.appendChild(bCopy);
    acts.appendChild(bRe);
    res.appendChild(acts);
    body.appendChild(res);
    box.appendChild(body);
    mask.appendChild(box);
    mask.addEventListener('mousedown', function (e) { if (e.target === mask) aiClose(); });
    document.body.appendChild(mask);
    gen.addEventListener('click', function () { aiRun(inp, gen, res, out, back); });
    setTimeout(function () { try { inp.focus(); } catch (e) {} }, 40);
  }
  function aiRun(inp, gen, res, out, back) {
    var brief = String(inp.value || '').trim();
    if (!brief) { toast(L('先写点梗概再生成'), true); return; }
    var entry = aiEntry();
    var api = llmApi();
    if (!entry || !api) { toast(L('请先在 API Key 管理里添加大模型 Key'), true); return; }
    var oldTxt = gen.textContent;
    gen.textContent = L('生成中…');
    gen.classList.add('busy');
    var prompt = '把下面这段中文梗概写成一条可以直接发给客户的' + aiState.lang + '消息。要求：语气' + aiState.tone
      + '，自然得体，只输出消息正文，不要解释、不要加引号、不要附中文翻译。\n梗概：' + brief;
    api.llmChat(entry, [{ role: 'user', content: prompt }], 600).then(function (r) {
      gen.textContent = oldTxt;
      gen.classList.remove('busy');
      if (!r || !r.ok || !r.text) {
        toast((r && r.message) || (curLang() === 'en' ? 'Generation failed' : '生成失败'), true);
        return;
      }
      aiState.text = String(r.text).trim();
      out.textContent = aiState.text;
      res.style.display = '';
      back.style.display = 'none';
      api.llmChat(entry, [{ role: 'user', content: '把下面这段话翻译成中文，只输出译文：\n' + aiState.text }], 400).then(function (r2) {
        if (r2 && r2.ok && r2.text) {
          back.textContent = L('译回中文（核对用）') + '：' + String(r2.text).trim();
          back.style.display = '';
        }
      }).catch(function () {});
    }).catch(function (err) {
      gen.textContent = oldTxt;
      gen.classList.remove('busy');
      toast((curLang() === 'en' ? 'Generation failed: ' : '生成失败：') + (err && err.message ? err.message : err), true);
    });
  }

  // —— v32 工作台（2026-11-02 按定版效果图重建）——
  // 结构：顶条（时钟 / 在线会话 / 主题色 / 常用平台）→ 问候区 → 两栏：
  //   左：快捷入口六宫格 + 近 7 天翻译量柱状图 + 快捷键条
  //   右：平台状态 + 未读待办 + 翻译节点
  // 数据全部走既有管道：acctSnapshot / collectUnread / getDailyStats，不新增数据源。
  var ACCENTS = { blue: '#2F6BFF', purple: '#722ed1', teal: '#08979c', orange: '#fa8c16' };
  function curAccent() {
    try { return localStorage.getItem('yichat_accent') || 'blue'; } catch (e) { return 'blue'; }
  }
  function applyAccent(wb, name) {
    var c = ACCENTS[name] || ACCENTS.blue;
    try { localStorage.setItem('yichat_accent', name); } catch (e) {}
    if (wb) {
      wb.style.setProperty('--wb-brand', c);
      var ds = wb.querySelectorAll('.yc3-acc-dot');
      for (var i = 0; i < ds.length; i++) ds[i].classList.toggle('on', ds[i].getAttribute('data-acc') === name);
    }
    try { document.body.style.setProperty('--wb-brand', c); } catch (e) {}
  }
  function greetWord() {
    var h = new Date().getHours();
    if (h < 6) return L('凌晨好');
    if (h < 12) return L('上午好');
    if (h < 14) return L('中午好');
    if (h < 19) return L('下午好');
    return L('晚上好');
  }

  // ===== 数据备份 / 恢复（2026-11-23，3.8.9）=====
  // 读写都走正常 Storage API：yichat-api-keys 经 vault shim 读时解密、写时
  // 加密，故备份是明文视图、可跨机恢复；平台登录态在各自分区里，不在备份
  // 范围，恢复也不动它。
  // 备份范围（用户 2026-12-01 最终定版）：只备 API 重要信息——Key 条目、
  // 功能默认指定、音色与自定义音色（cq）。账号与登录态一概不进备份
  // （3.9.9 曾做含登录态的 ZIP 备份，真机导出被 Windows 文件锁 EBUSY
  // 挡下后用户拍板放弃这条路，3.9.10 起导出回到纯配置 JSON 直写）。
  // 恢复只碰范围内键，绝不删改目标机范围外的数据（旧版恢复会清掉
  // 备份里没有的同范围键，范围收窄后若不改，恢复一次就会抹掉目标机
  // 的其它配置）。注：导入仍兼容 3.9.9 格式的 .zip（含登录态的旧包
  // 若存在可正常恢复），只是不再产出那种包。
  var YC_BACKUP_KEYS = { 'yichat-api-keys': 1, 'yichat-default-key': 1, 'cq': 1 };
  function ycIsBackupKey(k) {
    return !!k && !!YC_BACKUP_KEYS[k];
  }
  function ycCollectBackup() {
    var data = {};
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (ycIsBackupKey(k)) { try { data[k] = localStorage.getItem(k); } catch (e) {} }
      }
    } catch (e) {}
    return { app: 'YiChat', kind: 'yichat-config-backup', version: 1, exportedAt: new Date().toISOString(), data: data };
  }
  function ycBackupStatus(msg, isErr) {
    try {
      var st = document.querySelector('.yc3-backup-status');
      if (st) { st.textContent = msg; st.style.color = isErr ? '#d33' : ''; }
    } catch (e) {}
  }
  var ycPendingBackup = null;
  function ycBackupExport() {
    var payload = ycCollectBackup();
    var n = Object.keys(payload.data).length;
    var json = JSON.stringify(payload, null, 1);
    if (window.yichat && window.yichat.exportBackup) {
      window.yichat.exportBackup(json).then(function (r) {
        if (r && r.ok) ycBackupStatus(L('已导出') + ' ' + n + ' ' + L('项配置') + (r.name ? '：' + r.name : ''));
        else if (r && r.canceled) ycBackupStatus(L('已取消导出'));
        else ycBackupStatus(L('导出失败') + '：' + ((r && r.message) || ''), true);
      }, function () { ycBackupStatus(L('导出失败'), true); });
    } else {
      try {
        var blob = new Blob([json], { type: 'application/json' });
        var a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'yichat-backup.json';
        document.body.appendChild(a); a.click();
        setTimeout(function () { try { URL.revokeObjectURL(a.href); a.remove(); } catch (e) {} }, 500);
        ycBackupStatus(L('已导出') + ' ' + n + ' ' + L('项配置'));
      } catch (e) { ycBackupStatus(L('导出失败'), true); }
    }
  }
  function ycBackupImport() {
    if (!(window.yichat && window.yichat.importBackup)) { toast(L('当前版本不支持这个操作'), true); return; }
    window.yichat.importBackup().then(function (r) {
      if (!r || !r.ok) { if (r && !r.canceled) ycBackupStatus(L('读取备份失败') + '：' + ((r && r.message) || ''), true); return; }
      var parsed = null;
      try { parsed = JSON.parse(r.text); } catch (e) {}
      if (!parsed || parsed.kind !== 'yichat-config-backup' || !parsed.data || typeof parsed.data !== 'object') {
        ycBackupStatus(L('这不是 YiChat 的备份文件'), true); return;
      }
      ycPendingBackup = parsed;
      ycPendingBackup.hasPartitions = !!r.hasPartitions;
      ycBackupShowConfirm();
    }, function () { ycBackupStatus(L('读取备份失败'), true); });
  }
  function ycBackupShowConfirm() {
    var st = document.querySelector('.yc3-backup-status');
    if (!st || !ycPendingBackup) return;
    var n = Object.keys(ycPendingBackup.data).length;
    var when = String(ycPendingBackup.exportedAt || '').slice(0, 10);
    st.style.color = '';
    st.textContent = '';
    st.appendChild(document.createTextNode(L('将用备份覆盖当前配置') + '（' + n + ' ' + L('项') + (when ? ' · ' + when : '') + '）' + (ycPendingBackup.hasPartitions ? L('，含账号登录态，恢复后软件会重启') : '') + '，' + L('确定恢复吗？') + ' '));
    var ok = mkEl('button', 'yc3-keys-btn', L('确认恢复')); ok.setAttribute('data-act', 'backup-confirm'); ok.setAttribute('data-yc', '1');
    var no = mkEl('button', 'yc3-keys-btn', L('取消')); no.setAttribute('data-act', 'backup-cancel'); no.setAttribute('data-yc', '1');
    st.appendChild(ok); st.appendChild(document.createTextNode(' ')); st.appendChild(no);
  }
  function ycBackupApply() {
    if (!ycPendingBackup) return;
    var data = ycPendingBackup.data;
    var withParts = !!ycPendingBackup.hasPartitions;
    try {
      var kill = [];
      for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (ycIsBackupKey(k) && !(k in data)) kill.push(k); }
      kill.forEach(function (k) { try { localStorage.removeItem(k); } catch (e) {} });
      Object.keys(data).forEach(function (k) {
        try { if (!ycIsBackupKey(k)) return; if (data[k] == null) localStorage.removeItem(k); else localStorage.setItem(k, String(data[k])); } catch (e) {}
      });
    } catch (e) {}
    ycPendingBackup = null;
    // 含登录态：配置已写回，再让主进程落标记并重启，启动时换入 partition
    if (withParts && window.yichat && window.yichat.applyBackupPartitions) {
      ycBackupStatus(L('恢复完成，正在重启…'));
      window.yichat.applyBackupPartitions().then(function (r) {
        if (!r || !r.ok) { ycBackupStatus(L('登录态恢复失败') + '：' + ((r && r.message) || ''), true); setTimeout(function () { try { location.reload(); } catch (e) {} }, 900); }
      }, function () { ycBackupStatus(L('登录态恢复失败'), true); });
      return;
    }
    ycBackupStatus(L('恢复完成，正在重新加载…'));
    setTimeout(function () { try { location.reload(); } catch (e) {} }, 700);
  }
  // 排障/自测钩子（与 __ycVaultState 同例）：无 UI 入口，供仿真与售后核对备份内容
  try { window.__ycBackupTest = { collect: ycCollectBackup, isKey: ycIsBackupKey }; } catch (e) {}

  function buildWorkbench() {
    var wb = mkEl('div', 'yc-wb yc-wb3');
    wb.id = 'yc-wb';
    var hr0 = new Date().getHours();
    wb.setAttribute('data-part', hr0 < 6 ? 'night' : hr0 < 12 ? 'morning' : hr0 < 14 ? 'noon' : hr0 < 19 ? 'afternoon' : 'evening');



    // ② 头部带：问候 + 今日指标 + 搜索 / AI 帮写 / 主题色，一行收齐（v3.3.1 定版）
    var gr = mkEl('div', 'yc3-greet');
    var gmn = mkEl('div', 'yc3-greet-main');
    gmn.appendChild(mkEl('h1', 'yc3-greet-t', greetWord()));
    var gsub = mkEl('span', 'yc3-greet-sub');
    gsub.appendChild(mkEl('span', 'yc3-gs-date', ''));
    gsub.appendChild(mkEl('span', 'yc3-gs-time', ''));
    gsub.appendChild(mkEl('span', 'yc3-gs-sess', ''));
    gmn.appendChild(gsub);
    gr.appendChild(gmn);
    var gst2 = mkEl('div', 'yc3-gstats');
    [['yc3-gs-ok', '今日翻译（条）'], ['yc3-gs-rate', '今日成功率'], ['yc3-gs-un', '未读消息']].forEach(function (gd) {
      var gs1 = mkEl('div', 'yc3-gstat ' + gd[0]);
      gs1.appendChild(mkEl('b', 'yc3-gstat-v', '—'));
      gs1.appendChild(mkEl('span', 'yc3-gstat-l', L(gd[1])));
      gst2.appendChild(gs1);
    });
    gr.appendChild(gst2);
    var gact = mkEl('div', 'yc3-gactions');
    var srch = mkEl('span', 'yc3-search');
    srch.setAttribute('data-act', 'palette');
    srch.setAttribute('data-yc', '1');
    srch.appendChild(mkEl('span', '', '⌕ ' + (curLang() === 'en' ? 'Search platforms, chats, features' : '搜索平台、会话、功能')));
    srch.appendChild(mkEl('b', 'yc3-kbd', 'Ctrl+K'));
    gact.appendChild(srch);
    var aib = mkEl('span', 'yc3-ai-btn', '✦ ' + L('AI 帮写'));
    aib.setAttribute('data-act', 'ai');
    aib.setAttribute('data-yc', '1');
    gact.appendChild(aib);
    var acc = mkEl('span', 'yc3-acc');
    acc.title = L('主题色');
    ['blue', 'purple', 'teal', 'orange'].forEach(function (nm) {
      var dd = mkEl('i', 'yc3-acc-dot');
      dd.setAttribute('data-act', 'accent');
      dd.setAttribute('data-acc', nm);
      dd.setAttribute('data-yc', '1');
      dd.style.background = ACCENTS[nm];
      acc.appendChild(dd);
    });
    gact.appendChild(acc);
    // 深色切换钮（第 4 步）：优先点应用自带的 theme-switch，没有就直接翻 data-theme（样式表已带整套深色变量）
    var thb = mkEl('span', 'yc3-theme-btn', '🌙');
    thb.id = 'ycThemeBtn';
    thb.title = L('切换深色 / 浅色');
    thb.setAttribute('data-yc', '1');
    thb.style.cssText = 'cursor:pointer;font-size:15px;margin-left:10px;';
    thb.addEventListener('click', function () {
      // 应用自带的 theme-switch 是下拉菜单钮（点它只弹菜单），这里直接切属性＋发同款 yichat-theme 事件让应用状态同步
      var de = document.documentElement;
      var dark = de.getAttribute('data-theme') !== 'dark';
      de.setAttribute('data-theme', dark ? 'dark' : 'light');
      try { window.dispatchEvent(new CustomEvent('yichat-theme', { detail: { mode: dark ? 'dark' : 'light', dark: dark } })); } catch (e) {}
    });
    gact.appendChild(thb);
    gr.appendChild(gact);
    wb.appendChild(gr);
    // 异常提醒条：平时藏着，出事（节点偏慢/失败多/Key 缺失/平台掉线）才出现，可关、异常集合变了再出
    // 3.6.8 改浮层（审计 UI-5）：wrapper 高度恒为 0、条本身绝对定位浮在内容上方，
    // 出现/消失不再推挤顶排（原实现整页跳 124px）；关闭状态由 paintAlert 按异常签名存 localStorage
    var alWrap = mkEl('div', 'yc3-alert-wrap');
    alWrap.style.cssText = 'position:relative;height:0;z-index:60;flex:none;';
    var alBar = mkEl('div', 'yc3-alert');
    alBar.id = 'ycAlert';
    alBar.style.cssText = 'display:none;position:absolute;left:0;right:0;top:0;border:1px solid;border-radius:12px;padding:10px 16px;font-size:13px;line-height:1.9;box-shadow:0 10px 28px rgba(16,24,40,.16);';
    alWrap.appendChild(alBar);
    wb.appendChild(alWrap);

    // 需处理区（3.7.0 设计系统）：配置类阻断项的页内专区——与异常条分工：
    // 异常条管运行时异常（健康/节点/失败/掉线），需处理区管配置阻断（Key 未配置/
    // 默认 Key 未指定）。无阻断项时整区收起不占位；paintNeed 按签名填充。
    var needWrap = mkEl('div', 'yc3-need-wrap');
    needWrap.style.display = 'none';
    wb.appendChild(needWrap);

    // ③ 两栏
    var cols = mkEl('div', 'yc3-cols');
    var left = mkEl('div', 'yc3-left');

    // 快捷入口（第 2 步改版：下沉到图表下方、紧凑一行，见编译 CSS 的 6 列覆盖）
    var qw = mkEl('div', 'yc3-quick-wrap');
    var sh = mkEl('div', 'yc2-sect');
    sh.appendChild(mkEl('b', '', L('快捷入口')));
    var etb = mkEl('span', 'yc3-sect-edit', L('编辑'));
    etb.setAttribute('data-act', 'tiles-edit');
    etb.setAttribute('data-yc', '1');
    sh.appendChild(etb);
    qw.appendChild(sh);
    var tiles = mkEl('div', 'yc2-tiles');
    qw.appendChild(tiles);
    var hrow = mkEl('div', 'yc3-hidden-row');
    qw.appendChild(hrow);
    renderTiles(wb);
    // 3.7.0：快捷入口整行上提到第一屏（原在左栏图表下方，需滚动才够得着）
    wb.appendChild(qw);
    // 异常条浮层锚点随迁到快捷入口之后：条浮在栅格顶部，不再盖住需处理区与瓷砖行
    wb.appendChild(alWrap);

    // 近 7 天翻译量（本机统计 history，paint 填充）
    var chart = mkEl('div', 'yc3-card yc3-chart-card');
    var chH = mkEl('div', 'yc3-card-h');
    chH.appendChild(mkEl('b', '', L('近7天翻译量')));
    chH.appendChild(mkEl('span', 'yc3-card-s', L('本机统计')));
    var chTot = mkEl('span', 'yc3-chart-tot');
    chTot.appendChild(mkEl('span', 'yc3-chart-pre', ''));
    chTot.appendChild(mkEl('b', 'yc3-chart-n', '—'));
    chTot.appendChild(mkEl('span', 'yc3-chart-suf', ''));
    var goalEl = mkEl('span', 'yc3-goal');
    goalEl.setAttribute('data-act', 'goal');
    goalEl.setAttribute('data-yc', '1');
    goalEl.innerHTML = '<svg width="30" height="30" viewBox="0 0 36 36"><circle cx="18" cy="18" r="15.5" fill="none" stroke="rgba(127,127,127,.18)" stroke-width="3.5"/><circle class="yc3-goal-fg" cx="18" cy="18" r="15.5" fill="none" stroke-width="3.5" stroke-linecap="round" stroke-dasharray="97.4" stroke-dashoffset="97.4" transform="rotate(-90 18 18)"/></svg>';
    goalEl.appendChild(mkEl('span', 'yc3-goal-t', ''));
    // 第 2 步：目标环与「已超额」一并去掉（假警报）——goalEl 不再挂进标题行，paint 的目标段随之失效
    chH.appendChild(chTot);
    chart.appendChild(chH);
    chart.appendChild(mkEl('div', 'yc3-chart'));
    var chEmpty = mkEl('div', 'yc3-chart-empty yc7-empty');
    var chIco = mkEl('span', 'yc7-empty-ico'); chIco.innerHTML = ICO_CHART; chEmpty.appendChild(chIco);
    chEmpty.appendChild(mkEl('b', 'yc7-empty-t', L('暂无数据')));
    chEmpty.appendChild(mkEl('span', 'yc7-empty-d', L('翻译后这里会长出柱子')));
    // 3.7.1：图表卡空态按设计说明只给图标＋标题＋描述，不带动作按钮
    // （「打开会话」是未读卡的动作；此按钮曾是真机溢出卡界的元凶之一，已删除）
    chart.appendChild(chEmpty);
    left.appendChild(chart);

    // 快捷键条
    var en0 = curLang() === 'en';
    var tips = mkEl('div', 'yc3-tips');
    tips.appendChild(mkEl('b', '', L('快捷键')));
    var tipDefs = [
      ['Ctrl+B', L('收起 / 展开会话栏')],
      ['Ctrl+K', L('命令面板')],
      ['', L('点未读直达会话')]
    ];
    for (var ti = 0; ti < tipDefs.length; ti++) {
      var ts = mkEl('span', 'yc3-tip');
      if (tipDefs[ti][0]) ts.appendChild(mkEl('b', 'yc3-kbd', tipDefs[ti][0]));
      ts.appendChild(document.createTextNode(tipDefs[ti][1]));
      tips.appendChild(ts);
    }
    chart.appendChild(tips);
    cols.appendChild(left);

    // 右栏
    var right = mkEl('div', 'yc3-right');

    var pc3 = mkEl('div', 'yc3-card');
    var pcH = mkEl('div', 'yc3-card-h');
    pcH.appendChild(mkEl('b', '', L('平台状态')));
    pcH.appendChild(mkEl('span', 'yc3-card-s yc3-plats-sub', ''));
    pc3.appendChild(pcH);
    pc3.appendChild(mkEl('div', 'yc3-plats'));
    var pl3 = pc3.querySelector('.yc3-plats');
    // 3.6.8：限高/滚动样式收进编译 CSS 的工作台定版段（160px = 4 个整行），不再内联写死
    if (pl3) pl3.style.cssText = '';

    var uc = mkEl('div', 'yc3-card yc3-unread-card');
    var ucH = mkEl('div', 'yc3-card-h');
    ucH.appendChild(mkEl('b', '', L('未读待办')));
    ucH.appendChild(mkEl('span', 'yc3-card-s yc3-un-sub', ''));
    uc.appendChild(ucH);
    uc.appendChild(mkEl('div', 'yc3-unread'));
    // 3.7.0 信息架构：左列＝未读待办 → 图表；右列＝平台状态 → Key → 用量
    left.appendChild(uc);
    left.appendChild(chart);
    right.appendChild(pc3);

    // 翻译节点卡已删（2026-11-20 用户采纳建议）：信息与顶栏状态＋头部统计重复，改为异常才在顶部出提醒条（paintAlert）

    // 功能 Key 一览（2026-11-20 用户点选加）：各功能实际会用哪把 Key，一眼核对防选错
    var kc = mkEl('div', 'yc3-card yc3-keys-card');
    var kcH = mkEl('div', 'yc3-card-h');
    kcH.appendChild(mkEl('b', '', L('功能 Key 一览')));
    kcH.appendChild(mkEl('span', 'yc3-card-s', L('各功能实际用的 Key')));
    kc.appendChild(kcH);
    kc.appendChild(mkEl('div', 'yc3-keys'));
    var kcF = mkEl('div', 'yc3-keys-foot');
    kcF.appendChild(mkEl('span', 'yc3-keys-note', ''));
    var kcB = mkEl('button', 'yc3-keys-btn', L('管理 Key'));
    kcB.setAttribute('data-act', 'keys-manage');
    kcB.setAttribute('data-yc', '1');
    kcF.appendChild(kcB);
    kc.appendChild(kcF);
    right.appendChild(kc);

    // 语音 / 看图用量（2026-11-20 用户点选加）：本机按天统计，paint 填充
    var uc2 = mkEl('div', 'yc3-card yc3-usage-card');
    var uc2H = mkEl('div', 'yc3-card-h');
    uc2H.appendChild(mkEl('b', '', L('语音 / 看图用量')));
    uc2H.appendChild(mkEl('span', 'yc3-card-s', L('本机统计')));
    uc2.appendChild(uc2H);
    uc2.appendChild(mkEl('div', 'yc3-usage'));
    right.appendChild(uc2);

    // 数据备份卡（2026-11-23，3.8.9）：配置止血入口，行为走 wb 事件委托 data-act
    var bc = mkEl('div', 'yc3-card yc3-backup-card');
    var bcH = mkEl('div', 'yc3-card-h');
    bcH.appendChild(mkEl('b', '', L('数据备份')));
    bcH.appendChild(mkEl('span', 'yc3-card-s', L('Key · API 配置')));
    bc.appendChild(bcH);
    var bcB = mkEl('div', 'yc3-backup');
    bcB.appendChild(mkEl('div', 'yc3-backup-note', L('导出一个文件，只含 API Key、功能默认指定与音色设置；账号不在备份内，换电脑或重装后重新扫码登录即可。此文件等于钥匙串，请妥善保管。')));
    var bcRow = mkEl('div', 'yc3-backup-row');
    var bExp = mkEl('button', 'yc3-keys-btn', L('导出备份')); bExp.setAttribute('data-act', 'backup-export'); bExp.setAttribute('data-yc', '1');
    var bImp = mkEl('button', 'yc3-keys-btn', L('恢复备份')); bImp.setAttribute('data-act', 'backup-import'); bImp.setAttribute('data-yc', '1');
    bcRow.appendChild(bExp); bcRow.appendChild(bImp);
    bcB.appendChild(bcRow);
    bcB.appendChild(mkEl('div', 'yc3-backup-status', ''));
    bc.appendChild(bcB);
    right.appendChild(bc);

    cols.appendChild(right);
    wb.appendChild(cols);

    // 页脚
    var foot = mkEl('div', 'yc2-foot');
    foot.appendChild(mkEl('span', 'yc2-foot-l', L('翻译 · 本机数据不上传') + ' · v3.9.12'));
    wb.appendChild(foot);

    // 事件委托：卡片被反复重建也不会丢点击
    wb.addEventListener('click', function (e) {
      var t = e.target;
      while (t && t !== wb && !(t.getAttribute && (t.getAttribute('data-k') || t.getAttribute('data-act')))) t = t.parentNode;
      if (!t || t === wb) return;
      var act = t.getAttribute('data-act');
      if (act === 'accent') { applyAccent(wb, t.getAttribute('data-acc')); return; }
      if (act === 'palette') { palOpen(); return; }
      if (act === 'ai') { aiOpen(); return; }
      if (act === 'keys-manage' || act === 'need-keys') { clickQuick('apikey'); return; }
      if (act === 'backup-export') { ycBackupExport(); return; }
      if (act === 'backup-import') { ycBackupImport(); return; }
      if (act === 'backup-confirm') { ycBackupApply(); return; }
      if (act === 'backup-cancel') { ycPendingBackup = null; ycBackupStatus(L('已取消恢复')); return; }
      if (act === 'need-translate') { clickQuick('translate'); return; }
      if (act === 'need-wa-manual') { openWaManualModal(t.getAttribute('data-plat') || 'whatsapp', t.getAttribute('data-acct')); return; }
      if (act === 'open-session') { var rp0 = railPlatforms(); if (rp0.length) gotoPlatform(rp0[0].key); else toast(L('暂无平台'), true); return; }
      if (act === 'goal') { cycleGoal(); paintWorkbench(true); return; }
      if (act === 'tiles-edit') { wb.classList.toggle('yc3-editing'); renderTiles(wb); return; }
      if (act === 'tile-hide') { var tp1 = tilePrefs(); var hk3 = t.getAttribute('data-k'); if (tp1.hidden.indexOf(hk3) < 0) tp1.hidden.push(hk3); saveTilePrefs(tp1); renderTiles(wb); return; }
      if (act === 'tile-show') { var tp2 = tilePrefs(); var sk3 = t.getAttribute('data-k'); tp2.hidden = tp2.hidden.filter(function (xx) { return xx !== sk3; }); saveTilePrefs(tp2); renderTiles(wb); return; }
      if (act === 'unread-more') { openUnreadModal(); return; }
      if (act === 'theme') {
        var sw = document.querySelector('[data-t="theme-switch"]');
        if (sw) sw.click(); else toast(L('当前版本不支持这个操作'), true);
        return;
      }
      var k = t.getAttribute('data-k');
      if (!k) return;
      if (wb.classList.contains('yc3-editing') && t.getAttribute('data-quick')) return;
      if (k === '__unread') { openUnreadModal(); return; }
      if (t.getAttribute('data-quick')) { clickQuick(k); return; }
      gotoPlatform(k);
    });

    applyAccent(wb, curAccent());
    return wb;
  }

  // 主页两张新卡的填充：Key 一览（调各功能的选 Key 逻辑现算）+ 用量（读本机统计）；签名变了才重画
  function paintKeysUsage(wb) {
    try {
      var kc = wb.querySelector('.yc3-keys');
      if (kc) {
        var rows = [
          ['语音识别', asrEntry()],
          ['看图', visionEntry()],
          ['AI 帮写', aiEntry()],
          ['语音合成', ttsEntry()],
        ];
        var sig = rows.map(function (r) { return r[1] ? (r[1].name || '') + '|' + (r[1].model || r[1].ttsModel || r[1].asrModel || '') : 'none'; }).join(';');
        if (kc.getAttribute('data-sig') !== sig) {
          kc.setAttribute('data-sig', sig);
          kc.innerHTML = '';
          rows.forEach(function (r) {
            var row = mkEl('div', 'yc3-kv');
            row.appendChild(mkEl('span', 'yc3-kv-l', L(r[0])));
            var v = mkEl('span', 'yc3-kv-v' + (r[1] ? '' : ' none'));
            v.textContent = r[1] ? ((r[1].name || L('未命名')) + ' · ' + (r[1].model || r[1].ttsModel || r[1].asrModel || '')) : L('未配置');
            row.appendChild(v);
            kc.appendChild(row);
          });
          // 页脚随配置状态换文案（有缺失→去录入；齐全→管理）
          var anyMiss = rows.some(function (r) { return !r[1]; });
          var knote = wb.querySelector('.yc3-keys-note');
          if (knote) knote.textContent = anyMiss ? L('录入后自动检测连接') : L('保存 Key 时自动检测连接');
          var kbtn = wb.querySelector('.yc3-keys-btn');
          if (kbtn) kbtn.textContent = anyMiss ? L('去录入 Key') : L('管理 Key');
        }
      }
      var uc = wb.querySelector('.yc3-usage');
      if (uc) {
        var t1 = usageSum(1), t7 = usageSum(7);
        var usig = [t1.v, t1.i, t1.t, t7.v, t7.i, t7.t].join(',');
        if (uc.getAttribute('data-sig') !== usig) {
          uc.setAttribute('data-sig', usig);
          uc.innerHTML = '';
          [['今日', t1], ['近7天', t7]].forEach(function (pr) {
            var row = mkEl('div', 'yc3-kv');
            row.appendChild(mkEl('span', 'yc3-kv-l', L(pr[0])));
            var v = mkEl('span', 'yc3-kv-v');
            [['语音', pr[1].v], ['看图', pr[1].i], ['合成', pr[1].t]].forEach(function (seg, si) {
              if (si) v.appendChild(document.createTextNode(' · '));
              v.appendChild(document.createTextNode(L(seg[0]) + ' '));
              v.appendChild(mkEl('b', 'yc3-kv-n', String(seg[1])));
            });
            row.appendChild(v);
            uc.appendChild(row);
          });
        }
      }
    } catch (e) {}
  }

  // 异常条折叠态（3.6.12）：默认收起只露一行，展开由用户点 chip；异常集合变化
  // （签名变）时重建并自动收回——新异常要先以摘要形态跳出来，而不是藏在展开里
  var alertExpanded = false;
  function alertMoreText(n) {
    return curLang() === 'en' ? (n + ' more ▾') : ('还有 ' + n + ' 条 ▾');
  }

  // 异常提醒（替你盯）：节点偏慢 / 今日失败≥3 / 核心 Key 缺失 / 平台掉线，四类异常才出声
  function paintAlert(wb) {
    var al = wb.querySelector('#ycAlert');
    if (!al) return;
    var st = lastStats;
    var items = [];
    var itemPrio = []; // 与 items 平行：显示优先级（见下方 dispLines 排序说明）
    // 3.6.12：节点行走统一口径 nodeMsInfo——down 显示「不通」不带数字，slow 带「XXXX ms」
    var nInfoA = nodeMsInfo(st);
    if (nInfoA.state === 'down') { items.push('🌐 ' + L('翻译节点不通，翻译会明显变卡，去翻译设置看下节点')); itemPrio.push(5); }
    else if (nInfoA.state === 'slow') { items.push('🌐 ' + L('翻译节点偏慢') + '（' + nInfoA.text + '），' + L('翻译会明显变卡，去翻译设置看下节点')); itemPrio.push(5); }
    if (st && (st.fail || 0) >= 3) { items.push('⚠️ ' + L('今日翻译失败') + ' ' + st.fail + ' ' + L('条，去翻译设置检查节点或 Key')); itemPrio.push(3); }
    // 3.7.0 分工：配置类阻断（核心 Key 未配置 / 翻译默认 Key 未指定）不再进异常条，
    // 改由 paintNeed 的需处理区承载（页内常驻、一项一动作）；异常条只管运行时异常。
    var seen = paintAlert._seen || (paintAlert._seen = {});
    var rows = wb.querySelectorAll('.yc3-prow');
    for (var i = 0; i < rows.length; i++) {
      var k = rows[i].getAttribute('data-k');
      var on = !!rows[i].querySelector('.yc3-sdot.on');
      var nmEl = rows[i].querySelector('.yc3-pname');
      if (on) seen[k] = nmEl ? nmEl.textContent : k;
      else if (seen[k]) { items.push('🔌 ' + seen[k] + ' ' + L('已断开，点左侧它的图标重新打开')); itemPrio.push(4); }
    }
    // 健康自检行（3.6.10）：与主异常集合分开管理——每条健康异常有自己的签名与
    // 关闭记录（yc-health-dismissed），恢复时由 bindHealth 连签名一起清掉
    var hdMap = healthDismissed();
    var hSigs = Object.keys(healthMap).filter(function (s) { return !hdMap[s]; }).sort();
    var hLines = hSigs.map(function (s) {
      var h = healthMap[s];
      return '⚠ ' + platDisplayName(h.platform) + ' ' + L('翻译未生效：') + h.reason + L('（软件已自动记录日志）');
    });
    // Key 加密行（3.6.11）：与健康行同管线——独立签名与关闭记录，恢复正常时清场
    var va = null;
    try { va = vaultAlert(); } catch (e) {}
    var vdMap = vaultDismissed();
    var vLines = [];
    if (va) { if (!vdMap[va.sig]) vLines.push(va.text); }
    else if (Object.keys(vdMap).length) setVaultDismissed({});
    var vsig = va ? va.sig : '';
    var sig = items.join('|');
    var hsig = hSigs.join(',');
    // 3.6.12：显示顺序按优先级重排（旧顺序是节点行在最前、健康行最后，与轻重缓急
    // 相反）：健康·翻译未生效 0 ＞ vault·Key 加密 1 ＞ Key 配置类 2 ＞ 今日失败 3 ＞
    // 平台掉线 4 ＞ 节点提醒 5。同级保原序（稳定排序）。sig/hsig 仍按原集合计算，
    // 关闭记录口径不变。
    var dispLines = [];
    for (var hp = 0; hp < hLines.length; hp++) dispLines.push({ t: hLines[hp], p: 0 });
    for (var vp = 0; vp < vLines.length; vp++) dispLines.push({ t: vLines[vp], p: 1 });
    for (var ip = 0; ip < items.length; ip++) dispLines.push({ t: items[ip], p: itemPrio[ip] != null ? itemPrio[ip] : 5 });
    dispLines.sort(function (a, b) { return a.p - b.p; });
    if (al.getAttribute('data-sig') !== sig || al.getAttribute('data-hsig') !== hsig || al.getAttribute('data-vsig') !== vsig) {
      al.setAttribute('data-sig', sig);
      al.setAttribute('data-hsig', hsig);
      al.setAttribute('data-vsig', vsig);
      alertExpanded = false;
      al.innerHTML = '';
      // 折叠态只露第一行（最高优先级），其余行 display:none；chip 负责展开/收起
      for (var dj = 0; dj < dispLines.length; dj++) {
        var dl = mkEl('div', 'yc3-alert-line', dispLines[dj].t);
        if (dj > 0) dl.style.display = 'none';
        al.appendChild(dl);
      }
      if (dispLines.length > 1) {
        var chip = mkEl('div', 'yc3-alert-more', alertMoreText(dispLines.length - 1));
        chip.setAttribute('data-yc', '1');
        chip.style.cssText = 'cursor:pointer;opacity:.7;font-size:12px;line-height:1.7;';
        chip.addEventListener('click', function () {
          alertExpanded = !alertExpanded;
          var rows2 = al.querySelectorAll('.yc3-alert-line');
          for (var rr = 1; rr < rows2.length; rr++) rows2[rr].style.display = alertExpanded ? '' : 'none';
          chip.textContent = alertExpanded ? (L('收起') + ' ▴') : alertMoreText(rows2.length - 1);
        });
        al.appendChild(chip);
      }
      if (dispLines.length) {
        var dx = mkEl('span', 'yc3-alert-x', '✕');
        dx.style.cssText = 'float:right;cursor:pointer;opacity:.65;';
        dx.setAttribute('data-yc', '1');
        // 3.6.8：关闭按异常签名存 localStorage（原来只写 DOM 属性，工作台一重建就复活）
        // 3.6.10：同一次关闭把当前可见的健康签名也一并记下，各回各的记录
        dx.addEventListener('click', function () {
          try { localStorage.setItem('yc-alert-dismissed', al.getAttribute('data-sig') || ''); } catch (e) {}
          try {
            var dm2 = healthDismissed();
            (al.getAttribute('data-hsig') || '').split(',').forEach(function (s) { if (s) dm2[s] = 1; });
            setHealthDismissed(dm2);
          } catch (e) {}
          try {
            var vs2 = al.getAttribute('data-vsig') || '';
            if (vs2) { var vd2 = vaultDismissed(); vd2[vs2] = 1; setVaultDismissed(vd2); }
          } catch (e) {}
          al.style.display = 'none';
        });
        al.appendChild(dx);
      }
    }
    var dismissed = '';
    try { dismissed = localStorage.getItem('yc-alert-dismissed') || ''; } catch (e) {}
    al.style.display = ((items.length && dismissed !== sig) || hLines.length || vLines.length) ? 'block' : 'none';
    var dark = document.documentElement.getAttribute('data-theme') === 'dark';
    // 3.7.0 配色令牌化：含健康/vault 阻断行 → danger 色系；其余运行时提醒 → 沿用琥珀色
    if (hLines.length || vLines.length) {
      al.style.background = dark ? '#3a2320' : '#fef4f2';
      al.style.borderColor = dark ? '#6e3a32' : '#f6d8d3';
      al.style.color = dark ? '#f5b5ac' : '#7a271a';
    } else {
      al.style.background = dark ? '#2a1f08' : '#fff7e6';
      al.style.borderColor = dark ? '#6b4e12' : '#ffd591';
      al.style.color = dark ? '#f0c97a' : '#7a4a00';
    }
  }

  // —— 需处理区（3.7.0）：配置阻断项的页内专区，一项一动作 ——
  var NEED_ICO = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>';
  function configBlockers() {
    var out = [];
    try {
      if (!visionEntry()) {
        out.push({ k: 'nokey', t: L('功能 Key 未配置'), d: L('翻译、看图、AI 帮写与语音功能暂不可用，先录入一把 Key 即可开始使用。'), btn: L('去录入 Key'), act: 'need-keys' });
      } else if (apiKeyList().length && !defaultKeyId('translate')) {
        // 与旧异常条同条件：条目都在、通道走大模型API、唯独没选默认 Key → 静默不翻
        var tc9 = {};
        try { tc9 = JSON.parse(localStorage.getItem('yichat_trans_config') || '{}'); } catch (e9) {}
        var chS9 = (tc9.send && tc9.send.channel) || '谷歌';
        var chR9 = (tc9.recv && tc9.recv.channel) || '谷歌';
        if (chS9 === '大模型API' || chR9 === '大模型API') {
          out.push({ k: 'nodefault', t: L('翻译默认 Key 未指定'), d: L('大模型翻译不会工作，到翻译设置里选用一把 Key 即可。'), btn: L('去翻译设置'), act: 'need-translate' });
        }
      }
    } catch (e) {}
    // 商家资料待手填（逐号一项）。3.9.5：原「WhatsApp 账号待指定类型」
    // 汇总项已删——类型只认平台键，没有待指定状态。
    try {
      var nd = waNeededStore(), mp = waManualStore();
      for (var nk in nd) {
        if (!Object.prototype.hasOwnProperty.call(nd, nk)) continue;
        if (mp[nk]) continue;
        var nplat = (nd[nk] && nd[nk].plat) || 'whatsapp';
        var nacc = waFindAccount(nplat, nk);
        out.push({ k: 'wamanual-' + nk, t: L('商家资料未自动抓到'), d: String((nacc && nacc.name) || nk) + L('：商企名称和电话没有自动抓到，手填一次即可，之后不再自动抓取。'), btn: L('手填资料'), act: 'need-wa-manual', acct: nk, plat: nplat });
      }
    } catch (e) {}
    return out;
  }
  function paintNeed(wb) {
    var wrap = wb.querySelector('.yc3-need-wrap');
    if (!wrap) return;
    var items = configBlockers();
    var sig = items.map(function (x) { return x.k; }).join(',');
    if (wrap.getAttribute('data-sig') === sig) return;
    wrap.setAttribute('data-sig', sig);
    wrap.innerHTML = '';
    items.forEach(function (it) {
      var row = mkEl('div', 'yc3-need-item');
      var ic = mkEl('span', 'yc3-need-ico'); ic.innerHTML = NEED_ICO; row.appendChild(ic);
      var tx = mkEl('span', 'yc3-need-tx');
      tx.appendChild(mkEl('b', '', it.t));
      tx.appendChild(document.createTextNode(' — ' + it.d));
      row.appendChild(tx);
      var btn = mkEl('button', 'yc3-need-btn', it.btn);
      btn.setAttribute('data-act', it.act);
      if (it.acct) btn.setAttribute('data-acct', it.acct);
      if (it.plat) btn.setAttribute('data-plat', it.plat);
      btn.setAttribute('data-yc', '1');
      row.appendChild(btn);
      wrap.appendChild(row);
    });
    wrap.style.display = items.length ? 'flex' : 'none';
  }

  function paintWorkbench(force) {
    var en = curLang() === 'en';
    var wb = document.getElementById('yc-wb');
    if (!wb) return;

    // 常用平台图标：跟随左侧导航排序；svg 抓不到时用品牌色字母块兜底
    var map = acctMap();
    var plats = railPlatforms();
    var svgMap = {};
    plats.forEach(function (p) { svgMap[p.key] = p.svg; });
    // 在线会话数：全部账号里的在线数
    var onSum = 0;
    for (var mk in map) {
      if (!Object.prototype.hasOwnProperty.call(map, mk)) continue;
      onSum += map[mk].on;
    }
    var sn = wb.querySelector('.yc3-gs-sess');
    if (sn) { var stx = ' · ' + (en ? (onSum > 0 ? (onSum + ' online') : 'sessions connect when opened') : (onSum > 0 ? ('在线会话 ' + onSum) : '会话将在打开后连接')); if (sn.textContent !== stx) sn.textContent = stx; }

    // 数据：本机翻译统计 + 未读
    refreshStats(false);
    paintKeysUsage(wb);
    paintNeed(wb);
    paintAlert(wb);
    var thb2 = wb.querySelector('#ycThemeBtn');
    if (thb2) { var thIc = document.documentElement.getAttribute('data-theme') === 'dark' ? '☀️' : '🌙'; if (thb2.textContent !== thIc) thb2.textContent = thIc; }
    var st = lastStats;
    var data = collectUnread();
    var hist = st && Array.isArray(st.history) ? st.history : [];
    var histSum = hist.reduce(function (s2, x) { return s2 + (x.ok || 0); }, 0);

    // 问候副行：日期（时间由 wbClock 每秒刷，在线会话在上方已刷）
    var sub = wb.querySelector('.yc3-gs-date');
    var okN = st ? (st.ok || 0) : 0;
    var totN = st ? (st.total || 0) : 0;
    var rateN = st ? (st.rate || 0) : 0;
    if (sub) {
      var d = new Date();
      var wk = en
        ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()]
        : ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'][d.getDay()];
      var dateTxt = en
        ? (d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate() + ' ' + wk)
        : ((d.getMonth() + 1) + '月' + d.getDate() + '日 ' + wk);
      if (sub.textContent !== dateTxt) sub.textContent = dateTxt;
    }
    // 头部指标块：今日翻译 / 今日成功率 / 未读（未读 0 时弱化）
    var gvOk = wb.querySelector('.yc3-gs-ok .yc3-gstat-v');
    if (gvOk) rollNum(gvOk, 'ok', okN);
    var gvRate = wb.querySelector('.yc3-gs-rate .yc3-gstat-v');
    if (gvRate) { if (totN > 0) rollNum(gvRate, 'rate', rateN, '%'); else { rollCache.rate = null; if (gvRate.textContent !== '—') gvRate.textContent = '—'; } }
    // 3.7.0 设计说明 3.7：统计数一律 text-1 同色同重（取代 3.6.8 的成功率分档着色；
    // 红色只给需处理区/异常条里的真问题，不给数字）
    if (gvRate && gvRate.style.color) gvRate.style.color = '';
    var gvUn = wb.querySelector('.yc3-gs-un .yc3-gstat-v');
    if (gvUn) rollNum(gvUn, 'un', data.total);
    var gsUn = wb.querySelector('.yc3-gs-un');
    if (gsUn) gsUn.classList.toggle('zero', data.total === 0);

    // 近 7 天柱状图
    var chart = wb.querySelector('.yc3-chart');
    if (chart) {
      var csig = hist.map(function (x) { return x.ok || 0; }).join(',');
      if (force || chart.getAttribute('data-sig') !== csig) {
        chart.setAttribute('data-sig', csig);
        chart.innerHTML = '';
        var mx = Math.max.apply(null, hist.map(function (x) { return x.ok || 0; }).concat([1]));
        for (var ci = 0; ci < hist.length; ci++) {
          var cell = hist[ci], v = cell.ok || 0;
          var wrap = mkEl('div', 'yc3-bar-wrap');
          wrap.appendChild(mkEl('span', 'yc3-bar-v', String(v)));
          var bar = mkEl('div', 'yc3-bar' + (ci === hist.length - 1 ? ' today' : '') + (v === 0 ? ' zero' : ''));
          bar.style.height = Math.max(3, Math.round(v / mx * 100)) + '%';
          bar.style.animationDelay = (550 + ci * 80) + 'ms';
          wrap.appendChild(bar);
          if (v > 0) wrap.appendChild(mkEl('span', 'yc3-bar-tip', String(cell.d || '').slice(5) + ' · ' + v + (en ? '' : ' 条')));
          wrap.appendChild(mkEl('span', 'yc3-bar-d', ci === hist.length - 1 ? L('今天') : String(cell.d || '').slice(5)));
          chart.appendChild(wrap);
        }
        if (histSum > 0 && hist.length) {
          var avg = Math.round(histSum / hist.length);
          var avgEl = mkEl('div', 'yc3-avg');
          avgEl.style.bottom = 'calc(18px + ' + Math.round(avg / mx * 100) + '%)';
          avgEl.appendChild(mkEl('span', '', (en ? 'Avg ' : '日均 ') + avg));
          chart.appendChild(avgEl);
        }
      }
      var cempty = wb.querySelector('.yc3-chart-empty');
      if (cempty) {
        var showEmpty = hist.length > 0 && histSum === 0;
        cempty.style.display = showEmpty ? 'flex' : 'none';
        if (chart.style.display !== (showEmpty ? 'none' : '')) chart.style.display = showEmpty ? 'none' : '';
        if (showEmpty) {
          var et9 = cempty.querySelector('.yc7-empty-t');
          var ed9 = cempty.querySelector('.yc7-empty-d');
          var eT9 = en ? 'No data yet' : '暂无数据';
          var eD9 = en ? 'Bars will grow here as you translate' : '翻译后这里会长出柱子';
          if (et9 && et9.textContent !== eT9) et9.textContent = eT9;
          if (ed9 && ed9.textContent !== eD9) ed9.textContent = eD9;
        }
      }
      var cpre = wb.querySelector('.yc3-chart-pre');
      var csuf = wb.querySelector('.yc3-chart-suf');
      var cn = wb.querySelector('.yc3-chart-n');
      if (cpre) cpre.textContent = en ? '7-day total ' : '7 天共 ';
      if (csuf) csuf.textContent = en ? '' : ' 条';
      if (cn) rollNum(cn, 'sum', histSum);
    }

    // 平台状态（已验证＝翻译+资料抓取在真机验到底的平台，2026-11-23 3.8.9 明示）
    // 2026-12-25 用户真机确认 Meta Business 登录且翻译正常，批准加入已验证；
    // 注意 metabiz 本人资料/头像抓取尚未接通（见 overlay 探针），此标记
    // 对 Meta 只代表登录+翻译已验，不代表头像抓取已验。
    var YC_VERIFIED_PLATS = { telegram: 1, whatsapp: 1, whatsappbiz: 1, metabiz: 1 };
    var pbox = wb.querySelector('.yc3-plats');
    if (pbox) {
      var unByPlat = {};
      for (var ui = 0; ui < data.items.length; ui++) {
        unByPlat[data.items[ui].platform] = (unByPlat[data.items[ui].platform] || 0) + data.items[ui].n;
      }
      var psig = plats.map(function (p) {
        var a = aggFor(map, p.key);
        return p.key + ':' + a.on + ':' + (unByPlat[p.key] || a.un || 0);
      }).join(',');
      if (force || pbox.getAttribute('data-sig') !== psig) {
        pbox.setAttribute('data-sig', psig);
        pbox.innerHTML = '';
        var onN = 0;
        var built = [];
        for (var pi = 0; pi < plats.length; pi++) {
          var pp = plats[pi];
          var ag = aggFor(map, pp.key);
          var isOn = ag.on > 0;
          if (isOn) onN++;
          var row = mkEl('div', 'yc3-prow');
          row.setAttribute('data-k', pp.key);
          row.setAttribute('data-yc', '1');
          var pic = mkEl('span', 'yc3-pico2');
          if (pp.svg) {
            pic.innerHTML = pp.svg;
          } else {
            pic.classList.add('brand');
            var pcv = platColor(pp.key);
            if (pcv.indexOf('gradient') >= 0) pic.style.background = pcv; else pic.style.color = pcv;
            pic.innerHTML = '<span>' + String(pp.name).slice(0, 1).toUpperCase() + '</span>';
          }
          row.appendChild(pic);
          row.appendChild(mkEl('span', 'yc3-pname', pp.name));
          var stBox = mkEl('span', 'yc3-pst');
          stBox.appendChild(mkEl('span', 'yc3-ver ' + (YC_VERIFIED_PLATS[pp.key] ? 'ok' : 'no'), L(YC_VERIFIED_PLATS[pp.key] ? '已验证' : '未验证')));
          var un = unByPlat[pp.key] || ag.un || 0;
          if (un > 0) stBox.appendChild(mkEl('i', 'yc3-badge', un > 99 ? '99+' : String(un)));
          var dt = mkEl('span', 'yc3-pstat');
          dt.appendChild(mkEl('i', 'yc3-sdot' + (isOn ? ' on' : '')));
          dt.appendChild(document.createTextNode(isOn ? L('已打开') : L('未打开')));
          stBox.appendChild(dt);
          row.appendChild(stBox);
          built.push({ el: row, on: isOn });
        }
        built.sort(function (a, b) { return (b.on ? 1 : 0) - (a.on ? 1 : 0); });
        var seenOff = false;
        for (var bi = 0; bi < built.length; bi++) {
          if (!built[bi].on && onN > 0 && !seenOff) { pbox.appendChild(mkEl('div', 'yc3-pdiv')); seenOff = true; }
          pbox.appendChild(built[bi].el);
        }
        if (!plats.length) pbox.appendChild(mkEl('div', 'yc3-pnone', L('暂无平台')));
        var psub = wb.querySelector('.yc3-plats-sub');
        if (psub) psub.textContent = en ? (onN + ' open') : (onN + ' 个已打开');
      }
    }

    // 未读待办
    var unBox = wb.querySelector('.yc3-unread');
    var unSub = wb.querySelector('.yc3-un-sub');
    if (unSub) unSub.textContent = data.total > 0 ? (en ? (data.total + ' unread') : ('共 ' + data.total + ' 条')) : L('全部已读');
    var usig = data.items.map(function (x) { return x.platform + '|' + x.name + '|' + x.n; }).join(',');
    if (unBox && unBox.getAttribute('data-sig') !== usig) {
      unBox.setAttribute('data-sig', usig);
      unBox.innerHTML = '';
      // 3.6.8（审计 UI-3）：空状态不再藏标题行、不再改内边距——标题与邻卡同线、
      // padding 与所有卡统一，空状态内容由 CSS 在卡内垂直居中（.yc-un-empty margin:auto）
      if (!data.total) {
        var em = mkEl('div', 'yc-un-empty yc7-empty');
        var eic = mkEl('span', 'yc7-empty-ico ok'); eic.innerHTML = ICO_EMPTY_OK; em.appendChild(eic);
        em.appendChild(mkEl('b', 'yc7-empty-t', L('没有未读消息')));
        em.appendChild(mkEl('span', 'yc7-empty-d', L('新消息会自动汇总到这里')));
        var ebtn = mkEl('button', 'yc7-empty-btn', L('打开会话'));
        ebtn.setAttribute('data-act', 'open-session'); ebtn.setAttribute('data-yc', '1');
        em.appendChild(ebtn);
        unBox.appendChild(em);
      } else {
        var MAXU = 3;
        var nShow = Math.min(data.items.length, MAXU);
        for (var m = 0; m < nShow; m++) {
          var it = data.items[m];
          var row2 = mkEl('div', 'yc-un-row');
          row2.setAttribute('data-k', it.platform);
          row2.setAttribute('data-yc', '1');
          var uic = mkEl('span', 'yc3-pico2 yc-un-ico');
          var usvg = svgMap[it.platform];
          if (usvg) {
            uic.innerHTML = usvg;
          } else {
            uic.classList.add('brand');
            var pcw = platColor(it.platform);
            if (pcw.indexOf('gradient') >= 0) uic.style.background = pcw; else uic.style.color = pcw;
            uic.innerHTML = '<span>' + String(it.platform).slice(0, 1).toUpperCase() + '</span>';
          }
          row2.appendChild(uic);
          row2.appendChild(mkEl('span', 'yc-un-name', it.name));
          row2.appendChild(mkEl('span', 'yc-un-plat', it.platform));
          row2.appendChild(mkEl('em', 'yc-un-n', it.n > 99 ? '99+' : String(it.n)));
          unBox.appendChild(row2);
        }
        var tail = mkEl('div', 'yc-un-tail');
        tail.setAttribute('data-act', 'unread-more');
        tail.setAttribute('data-yc', '1');
        tail.appendChild(mkEl('span', '', data.items.length > MAXU
          ? (en ? ('+' + (data.items.length - MAXU) + ' more chats unread') : ('还有 ' + (data.items.length - MAXU) + ' 个会话未读'))
          : L('点击一条直接跳转')));
        unBox.appendChild(tail);
      }
    }

    // v333：新未读提醒——总数变多时未读卡轻闪一次（不弹窗不出声）
    if (lastUnTotal !== null && data.total > lastUnTotal && unBox) {
      var ucardEl = unBox.closest ? unBox.closest('.yc3-card') : null;
      if (ucardEl) { ucardEl.classList.remove('yc3-flash'); void ucardEl.offsetWidth; ucardEl.classList.add('yc3-flash'); }
    }
    lastUnTotal = data.total;

    // 翻译节点卡：平均延迟分档（优秀 ≤400ms / 良好 ≤1200ms / 偏慢）
    var nms = wb.querySelector('.yc3-node-ms');
    var nst = wb.querySelector('.yc3-node-st');
    var ndot = wb.querySelector('.yc3-node-dot');
    if (nms && nst) {
      var grade, gcls;
      var nInfoW = nodeMsInfo(st);
      if (nInfoW.state === 'down') { grade = L('不通'); gcls = 'bad'; }
      else if (!st || !(st.avgMs > 0)) { grade = L('暂无数据'); gcls = 'off'; }
      else if (st.avgMs <= 400) { grade = L('优秀'); gcls = 'good'; }
      else if (st.avgMs <= 1200) { grade = L('良好'); gcls = 'mid'; }
      else { grade = L('偏慢'); gcls = 'bad'; }
      if (nInfoW.state === 'down') {
        if (nms._rollRaf) { try { cancelAnimationFrame(nms._rollRaf); } catch (e) {} nms._rollRaf = 0; }
        if (nms.textContent !== nInfoW.text) nms.textContent = nInfoW.text;
      }
      else if (!st || !(st.avgMs > 0)) { if (nms.textContent !== '—') nms.textContent = '—'; }
      else rollNum(nms, 'ms', st.avgMs);
      if (nst.textContent !== grade) nst.textContent = grade;
      if (ndot) ndot.className = 'yc3-node-dot ' + gcls;
      var nsub = wb.querySelector('.yc3-node-sub');
      if (nsub) {
        if (st && !(st.avgMs > 0) && nInfoW.state !== 'down') {
          var hint = en ? 'Average latency will appear here once you translate' : '翻译后这里会显示平均延迟';
          if (nsub.textContent !== hint) nsub.textContent = hint;
        } else {
          var t2 = st ? (en
            ? ('Success ' + (st.rate || 0) + '% · ' + (st.fail || 0) + ' failed today')
            : ('今日成功率 ' + (st.rate || 0) + '% · 失败 ' + (st.fail || 0) + ' 条')) : '';
          if (nsub.textContent !== t2) nsub.textContent = t2;
        }
      }
      if (nms) nms.classList.toggle('nodata', nInfoW.state === 'nodata');
    }

    // 今日目标进度环
    var gfg = wb.querySelector('.yc3-goal-fg');
    var gt = wb.querySelector('.yc3-goal-t');
    if (gfg && gt) {
      var goalN = 200;
      try { goalN = Number(localStorage.getItem('yichat_daily_goal') || 200) || 200; } catch (e) {}
      var okToday = st ? (st.ok || 0) : 0;
      var pct = Math.max(0, Math.min(1, okToday / goalN));
      gfg.style.strokeDashoffset = String(97.4 * (1 - pct));
      var gtxt = en ? ('Today ' + okToday + '/' + goalN) : ('今日 ' + okToday + '/' + goalN + ' 条');
      if (gt.textContent !== gtxt) gt.textContent = gtxt;
      var gw = wb.querySelector('.yc3-goal');
      if (gw) gw.title = en ? 'Daily goal — click to change' : '今日目标（点击切换）';
      // v333：目标达成——环庆祝一次 + 常驻「达成」小标（按天+目标值记一次）
      if (gw) {
        var doneEl = gw.querySelector('.yc3-done');
        var isDone = goalN > 0 && okToday >= goalN;
        if (isDone) {
          var overN = okToday - goalN;
          var doneTxt = overN > 0 ? (en ? ('🎉 +' + overN + ' over goal') : ('🎉 已超额 ' + overN + ' 条')) : (en ? '🎉 Done' : '🎉 达成');
          if (!doneEl) { doneEl = mkEl('span', 'yc3-done', doneTxt); gw.appendChild(doneEl); }
          else if (doneEl.textContent !== doneTxt) doneEl.textContent = doneTxt;
          var dayKey = (st && st.date ? st.date : '') + ':' + goalN;
          var seenKey = '';
          try { seenKey = localStorage.getItem('yichat_goal_done') || ''; } catch (e) {}
          if (seenKey !== dayKey) {
            try { localStorage.setItem('yichat_goal_done', dayKey); } catch (e) {}
            gw.classList.remove('yc3-celeb'); void gw.offsetWidth; gw.classList.add('yc3-celeb');
          }
        } else if (doneEl) doneEl.remove();
      }
    }

    // 六宫格编辑钮文案 + 排序/隐藏同步
    var et = wb.querySelector('.yc3-sect-edit');
    if (et) {
      var wantEt = wb.classList.contains('yc3-editing') ? L('完成') : L('编辑');
      if (et.textContent !== wantEt) et.textContent = wantEt;
    }
    var tc = wb.querySelector('.yc2-tiles');
    if (tc && tc.getAttribute('data-sig') !== tileSig(wb)) renderTiles(wb);
  }

  // 顶条时钟：自有节点，每秒 textContent 一次（很便宜），和原版顶条行为一致
  function wbClock() {
    var el = document.querySelector('#yc-wb .yc3-gs-time');
    if (!el) return;
    var d = new Date();
    function p2(x) { return String(x).padStart(2, '0'); }
    el.textContent = ' · ' + p2(d.getHours()) + ':' + p2(d.getMinutes());
  }

  function ensureWorkbench() {
    var main = document.querySelector('.dash-main');
    if (!main) return;
    var wb = document.getElementById('yc-wb');
    if (!wb || !main.contains(wb)) {
      var old = document.getElementById('yc-wb');
      if (old && old.parentNode) old.parentNode.removeChild(old);
      var nwb = buildWorkbench();
      nwb.classList.add('yc3-enter');
      main.appendChild(nwb);
      setTimeout(function () { nwb.classList.remove('yc3-enter'); }, 1700);
      paintWorkbench(true);
      wbClock();
      return;
    }
    // 切回首页重播入场动画：工作台被隐藏过又重新可见，视为一次回到首页
    var wbVis = !!(wb.offsetParent || (wb.getClientRects && wb.getClientRects().length));
    if (wbVis && wbWasHidden && !wb.classList.contains('yc3-enter')) {
      wb.classList.add('yc3-enter');
      setTimeout(function () { wb.classList.remove('yc3-enter'); }, 1700);
      paintWorkbench(true);
    }
    wbWasHidden = !wbVis;
    wbClock();
    wbTick++;
    if (wbTick % 2 === 1 && !document.hidden) paintWorkbench(false);   // 2 秒刷一次数字；后台不重排
  }

  // 1 秒心跳：React 每次重渲染都会把这些注入节点冲掉，缺什么补什么。
  // 每一项都单独 try，一项出错不影响其它项。

  /* ---------- 账号备注兜底缓存 ----------
     演示/模拟模式下，原版把备注只存在内存里（刷新即丢），这里做一份本地缓存：
     ① 看到非空备注就记下来；② 下次启动看到「暂无备注」就把缓存内容补回显示；
     ③ 用户主动清空（编辑完为空）就删掉缓存，不会反复复活。 */
  var REMARK_KEY = 'yichat_acc_remarks_cache';
  var remarkMap = {};
  try { remarkMap = JSON.parse(localStorage.getItem(REMARK_KEY) || '{}') || {}; } catch (e) { remarkMap = {}; }
  var remarkEditing = {};
  function remarkFlush() {
    try { localStorage.setItem(REMARK_KEY, JSON.stringify(remarkMap)); } catch (e) {}
  }
  // 备注行的三种显示形态（2026-11-01 用户要求：每个账号下面都要能写备注，方便区分）
  //   · 有备注   → 「✎ 备注内容」，点击进入编辑
  //   · 没备注   → 「＋ 添加备注」，点击进入编辑
  //   · 正在编辑 → 不碰（应用自己渲染 input，改文案会打断输入）
  var NOTE_MARK = '\u270e ';   // ✎
  var NOTE_ADD = '\uff0b ';    // ＋
  function remarkLabelEmpty(raw) {
    var t = String(raw || '').replace(/^[\u270e\uff0b\s]+/, '').trim();
    if (!t) return true;
    return t === '暂无备注' || t === 'No remark' || t === '添加备注' || t === 'Add note';
  }
  function keepRemarks() {
    // ⚠️ 2026-11-01 白屏事故教训：绝不能写 React 管理的节点（textContent 会杀掉
    // React 持有的文本节点引用，应用一重渲染就 NotFoundError → 整页白屏）。
    // 所以方案是：备注行完全用我们自己的元素 .yc-acc-note 渲染，
    // 应用的原生行只做 display 隐藏/显示 + 只读取文本，一个字都不改。
    var cards = document.querySelectorAll('.sess-acc-card[data-acc-id]');
    var addTxt = L('添加备注');
    for (var i = 0; i < cards.length; i++) {
      var card = cards[i];
      var id = card.getAttribute('data-acc-id');
      if (!id) continue;
      var lab = card.querySelector('.sess-acc-remark');
      if (!lab) continue;
      var row = lab.parentNode;
      var editing = !!card.querySelector('.sess-acc-remark-edit');

      // 只读同步：编辑结束的一瞬把结果写进缓存（读原生行的文本，不写）
      if (editing) {
        remarkEditing[id] = 1;
      } else if (remarkEditing[id]) {
        delete remarkEditing[id];
        var done = remarkLabelEmpty(lab.textContent) ? '' : String(lab.textContent).replace(/^[\u270e\uff0b]\s*/, '').trim();
        if (done) { if (remarkMap[id] !== done) { remarkMap[id] = done; remarkFlush(); } }
        else if (remarkMap[id]) { delete remarkMap[id]; remarkFlush(); }
      } else if (!remarkLabelEmpty(lab.textContent)) {
        // 非编辑态下应用自己显示了真实备注（真实登录模式），也记进缓存
        var live = String(lab.textContent).replace(/^[\u270e\uff0b]\s*/, '').trim();
        if (remarkMap[id] !== live) { remarkMap[id] = live; remarkFlush(); }
      }

      // 我们自己的备注行：点击时转触发应用原生的备注 span（element.click 安全）
      var note = card.querySelector('.yc-acc-note');
      if (!note) {
        note = mkEl('div', 'yc-acc-note');
        if (row && row.parentNode) row.parentNode.insertBefore(note, row.nextSibling);
        else card.appendChild(note);
        (function (btn, c) {
          btn.addEventListener('click', function (e) {
            e.stopPropagation();
            var sp = c.querySelector('.sess-acc-remark');
            if (sp) {
              sp.click();
              // 立刻让位给编辑框，不等下一次心跳（React 稍后才把 span 换成 input，行先显示出来）
              var r2 = sp.parentNode;
              if (r2) r2.style.display = '';
              btn.style.display = 'none';
              return;
            }
            toast(L('当前版本不支持这个操作'), true);
          });
        })(note, card);
      }
      var cached = remarkMap[id] || '';
      var want = cached ? (NOTE_MARK + cached) : (NOTE_ADD + addTxt);
      if (note.textContent !== want) note.textContent = want;
      var title = cached ? L('点击修改备注') : L('点击添加备注');
      if (note.title !== title) note.title = title;
      note.classList.toggle('is-empty', !cached);

      // 原生行：平时隐藏；编辑时显示（输入框在里面），我们的行让位
      if (row) {
        if (row.getAttribute('data-yc-slim') === '1') {
          row.removeAttribute('data-yc-slim');
        }
        row.style.display = editing ? '' : 'none';
      }
      note.style.display = editing ? 'none' : '';
    }
  }

  // —— 会话页左下「会话置于顶部」浮钮：应用渲染的无 class 裸 div，按文本＋位置认领。
  // 定位不用内联样式（应用重渲染会把内联 left/width 抹回它自己的值，再被心跳改回来
  // 就成了肉眼可见的「跳」）：改走 html 上的 CSS 变量，.yc-pintop 规则以 !important 读变量，
  // 应用怎么重写都动不了计算位置。再加 MutationObserver 在节点被重建时即时补类，不等心跳。
  var ycPinVars = '';
  function tagPinTop() {
    var side = null;   // 18 个平台的 .sess-side 都在 DOM 里，只认当前可见（有宽度）的那个
    var allSides = document.querySelectorAll('.sess-side');
    for (var j = 0; j < allSides.length; j++) { if (allSides[j].getBoundingClientRect().width > 0) { side = allSides[j]; break; } }
    if (!side) return;
    var sr = side.getBoundingClientRect();
    if (!sr.width) return;
    var key = Math.round(sr.left + 12) + '/' + Math.round(sr.width - 24);
    if (key !== ycPinVars) {
      ycPinVars = key;
      var root = document.documentElement.style;
      root.setProperty('--yc-pin-left', Math.round(sr.left + 12) + 'px');
      root.setProperty('--yc-pin-w', Math.round(sr.width - 24) + 'px');
    }
    var divs = document.querySelectorAll('div');
    for (var i = 0; i < divs.length; i++) {
      var el = divs[i];
      if (el.children.length > 1) continue;
      var t = (el.textContent || '').trim();
      if (t.length > 24) continue;
      if (!/置于顶部|取消置顶|置於頂部|Pin to top|Unpin|Ghim/.test(t)) continue;
      var r = el.getBoundingClientRect();
      if (window.innerHeight - r.bottom > 90) continue;   // 只认贴在窗口底部的那个浮钮，不误伤菜单项
      if (!el.classList.contains('yc-pintop')) el.classList.add('yc-pintop');
    }
  }
  var ycPinObsPending = false;
  function armPinObserver() {
    try {
      if (!document.body || armPinObserver.done) return;
      armPinObserver.done = true;
      new MutationObserver(function () {
        if (ycPinObsPending) return;
        ycPinObsPending = true;
        setTimeout(function () { ycPinObsPending = false; try { tagPinTop(); } catch (e) {} }, 60);
      }).observe(document.body, { childList: true, subtree: true });
    } catch (e) {}
  }

  // —— 设置页：翻译配置平台列搜索过滤（只加输入框 + 显隐行，不动应用的列表渲染）——
  function ensurePlatSearch() {
    var wrap = document.querySelector('.settings-plats');
    if (!wrap || wrap.querySelector('.yc-plat-search')) return;
    var list = wrap.querySelector('.settings-plats-list');
    if (!list) return;
    var inp = document.createElement('input');
    inp.className = 'yc-plat-search';
    inp.type = 'text';
    inp.placeholder = L('搜索平台');
    inp.addEventListener('input', function () { applyPlatFilter(); });
    inp.addEventListener('click', function (e) { e.stopPropagation(); });
    wrap.insertBefore(inp, list);
  }
  function applyPlatFilter() {
    var inp = document.querySelector('.yc-plat-search');
    var list = document.querySelector('.settings-plats-list');
    if (!inp || !list) return;
    var q = (inp.value || '').trim().toLowerCase();
    var rows = list.querySelectorAll('.settings-plat-row');
    for (var i = 0; i < rows.length; i++) {
      var hit = !q || (rows[i].textContent || '').toLowerCase().indexOf(q) >= 0;
      if (rows[i].style.display !== (hit ? '' : 'none')) rows[i].style.display = hit ? '' : 'none';
    }
  }
  // —— 设置页 · 性能监控：页面结构快照导出（2026-11-21 3.6.10）——
  // 平台页改版是翻译静默失效的头号原因。把当前打开的会话页结构（由 overlay 生成、
  // 只含 tag/class/role/尺寸/存在性标记，绝无聊天文字）落盘到数据目录 snapshots/，
  // 为「真页面回归基线」备料。卡片只挂在性能监控面板（诊断类）末尾。
  function ensureSnapCard() {
    var panel = document.querySelector('.settings-main .set-panel');
    if (!panel || !panel.querySelector('.perf-top')) return;
    if (panel.querySelector('.yc-snap-card')) return;
    var card = mkEl('div', 'perf-card yc-snap-card');
    card.style.marginTop = '16px';
    card.appendChild(mkEl('div', 'perf-metric-label', L('页面结构快照')));
    // 入口不在设置页：应用离开会话页就销毁 webview（实测设置页内 guest 已不存在），
    // 导出只能在会话页内触发——按钮以浮动形式挂在会话页右下角，这里只放说明
    card.appendChild(mkEl('div', 'perf-metric-sub', L('打开任意会话页面时，右下角会出现「导出结构快照」按钮：点它即可把当时打开的会话页面结构导出到本机（只含结构，不含任何聊天文字），用于定位平台改版导致的翻译失效。文件保存在数据目录的 snapshots 文件夹。')));
    panel.appendChild(card);
  }
  // 会话页浮动导出按钮：DOM 里有会话 webview 时才存在（无会话自动撤下）
  function ensureSnapFab() {
    var has = false;
    var list = document.querySelectorAll('webview');
    for (var i = 0; i < list.length; i++) {
      var src = '';
      try { src = list[i].getAttribute('src') || ''; } catch (e) {}
      if (src && src !== 'about:blank') { has = true; break; }
    }
    var fab = document.querySelector('.yc-snap-fab');
    if (!has) { if (fab) fab.remove(); return; }
    if (fab) return;
    fab = mkEl('button', 'yc-snap-fab', L('导出结构快照'));
    fab.type = 'button';
    fab.setAttribute('data-yc', '1');
    fab.style.cssText = 'position:fixed;right:18px;bottom:18px;z-index:99990;background:#2F6BFF;color:#fff;border:none;border-radius:999px;padding:9px 18px;font-size:13px;cursor:pointer;box-shadow:0 4px 16px rgba(0,0,0,.35);';
    fab.addEventListener('click', function () { exportSnapshots(fab); });
    document.body.appendChild(fab);
  }
  function exportSnapshots(btn) {
    var api = yapi();
    if (!api || typeof api.saveSnapshot !== 'function') { toast(L('当前版本不支持快照导出'), true); return; }
    var wvs = [];
    var list = document.querySelectorAll('webview');
    for (var i = 0; i < list.length; i++) {
      var src = '';
      try { src = list[i].getAttribute('src') || ''; } catch (e) {}
      if (src && src !== 'about:blank') wvs.push(list[i]);
    }
    if (!wvs.length) { toast(L('还没有打开的会话页面，先去打开一个会话再导出'), true); return; }
    var old = btn.textContent;
    btn.disabled = true;
    btn.textContent = L('导出中…');
    var okNames = [], missed = [];
    var jobs = wvs.map(function (el) {
      var label = '页面';
      try { label = new URL(el.getAttribute('src')).host || label; } catch (e) {}
      var job = Promise.resolve()
        .then(function () { return el.executeJavaScript('window.__yichatSnapshot ? window.__yichatSnapshot() : null'); })
        .then(function (snap) {
          if (!snap || !snap.tree) { missed.push(label); return null; }
          return Promise.resolve(api.saveSnapshot({ platform: snap.platform || '', data: snap })).then(function (r) {
            if (r && r.ok) okNames.push(r.name || ((snap.platform || 'page') + '.json'));
            else missed.push(label);
          });
        })
        .catch(function () { missed.push(label); });
      // 单个页面卡住不能拖死整批：6 秒超时按没拿到计
      return Promise.race([job, new Promise(function (res) { setTimeout(res, 6000); })]);
    });
    Promise.all(jobs).then(function () {
      btn.disabled = false;
      btn.textContent = old;
      if (okNames.length) {
        var msg = L('已导出 ') + okNames.length + L(' 个页面结构快照');
        if (missed.length) msg += '；' + missed.length + L(' 个没拿到（') + missed.join('、') + '）';
        toast(msg);
      } else {
        toast(L('一个快照都没拿到：') + missed.join('、'), true);
      }
    });
  }

  // —— 设置页：「禁止发送…」两项是哑雷（误开会静默拦消息），给标签加橙色「谨慎」标 ——
  function markWarnRows() {
    var labels = document.querySelectorAll('.set-switch-label');
    for (var i = 0; i < labels.length; i++) {
      var el = labels[i];
      if (el.querySelector('.yc-warn-badge')) continue;
      if ((el.textContent || '').trim().indexOf('禁止发送') === 0) {
        var b = document.createElement('span');
        b.className = 'yc-warn-badge';
        b.textContent = L('谨慎');
        el.appendChild(b);
      }
    }
  }

  // ================================================================
  // 3.7.2 会话页三帧＋设置五页 A 类落地（《UI 评审汇总 20261122》）
  // 呈现与轻逻辑层：空状态接管 / 入口唯一化 / 工具置灰 / 置顶降级 /
  // 窄条与顶栏收紧 / 设置五页呈现修正 / 面板联动。B 类不碰。
  // 动态部分在本节，纯呈现在编译 CSS 的 3.7.2 段（yc372- 前缀）。
  // ================================================================
  var ICO_PIN372 = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V5"/><path d="m6.5 9.5 5.5-5.5 5.5 5.5"/><path d="M4 20h16"/></svg>';
  var ICO_SWAP372 = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M17 2.5 21 6.5l-4 4"/><path d="M21 6.5H9.5"/><path d="m7 21.5-4-4 4-4"/><path d="M3 17.5h11.5"/></svg>';
  var ICO_KEY372 = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="15.5" r="4.5"/><path d="M11.3 12.3 20 3.6"/><path d="m15.5 8 3 3"/></svg>';
  var ICO_IMG372 = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="9" cy="10" r="1.8"/><path d="m4.5 19 5-5 3 3 3-3 4.5 4.5"/></svg>';

  function yc372Vis(el) { if (!el) return false; var r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; }
  function yc372Side() { var ss = document.querySelectorAll('.sess-side'); for (var i = 0; i < ss.length; i++) { if (ss[i].getBoundingClientRect().width > 0) return ss[i]; } return null; }
  function yc372Main() { var ms = document.querySelectorAll('.sess-main'); for (var i = 0; i < ms.length; i++) { if (ms[i].getBoundingClientRect().width > 0) return ms[i]; } return null; }
  function yc372EmptyBox(icon, title, desc) {
    var box = mkEl('div', 'yc7-empty');
    var ico = mkEl('span', 'yc7-empty-ico'); ico.innerHTML = icon; box.appendChild(ico);
    box.appendChild(mkEl('b', 'yc7-empty-t', title));
    if (desc) box.appendChild(mkEl('span', 'yc7-empty-d', desc));
    return box;
  }

  // —— 条1：会话页空状态分场景接管 ——
  // 会话打开后 React 会把空状态节点改作他用（类名变更，如 wa-mode-wrap），
  // 注入盒失去宿主时必须自清，避免残留在编译功能区里。
  function yc372SweepOrphans() {
    var boxes = document.querySelectorAll('.yc372-sess-empty');
    for (var i = 0; i < boxes.length; i++) {
      if (!boxes[i].closest('.sess-main-empty')) boxes[i].remove();
    }
  }
  function yc372ClickAddSession() {
    var go = function () { var s = yc372Side(); var b = s && s.querySelector('.sess-add-session'); if (b) b.click(); };
    if (getMode() !== 'normal') { setMode('normal'); setTimeout(go, 320); } else go();
  }
  function yc372SessEmpty() {
    yc372SweepOrphans();
    var main = yc372Main(); if (!main) return;
    var empty = main.querySelector('.sess-main-empty');
    if (!empty || !yc372Vis(empty)) return;
    if (!empty.querySelector('.sess-main-empty-title')) return;   // 只接管真正的空状态
    var host = main.closest('.sess') || document;
    var n = host.querySelectorAll('.sess-acc-card').length;
    var mode = getMode();
    var scene = n === 0 ? 'zero' : 'some';
    var sig = scene + '|' + mode + '|' + curLang();
    empty.classList.add('yc372-empty-on');
    if (empty.getAttribute('data-yc372-sig') === sig && empty.querySelector('.yc372-sess-empty')) return;
    empty.setAttribute('data-yc372-sig', sig);
    var old = empty.querySelector('.yc372-sess-empty'); if (old) old.remove();
    var box;
    if (scene === 'zero') {
      box = yc372EmptyBox(ICO_CHAT, L('还没有会话'), L('新增一个会话，登录后就能在这里收发和翻译消息'));
      box.classList.add('yc372-sess-empty');
      var btn = mkEl('button', 'yc7-empty-btn yc372-primary-btn', L('＋ 新增会话'));
      btn.setAttribute('data-yc', '1');
      btn.addEventListener('click', function (e) { e.stopPropagation(); yc372ClickAddSession(); });
      box.appendChild(btn);
    } else {
      box = yc372EmptyBox(ICO_CHAT, L('未打开会话'), L(mode === 'collapsed' ? '点击上方账号即可打开会话' : '点击左侧账号卡即可打开会话'));
      box.classList.add('yc372-sess-empty');
    }
    empty.appendChild(box);
  }
  // —— 条2：左栏空区只留一行低调灰字（大字入口与悬停说明已由 CSS 隐藏） ——
  function yc372NoSessLine() {
    var list = document.querySelectorAll('.sess-empty');
    for (var i = 0; i < list.length; i++) {
      if (list[i].querySelector('.yc372-no-sess')) continue;
      list[i].appendChild(mkEl('div', 'yc372-no-sess', L('暂无会话')));
    }
  }
  // —— 条3：右栏工具按会话状态置灰（话术库为全局工具，保持可用） ——
  function yc372Tools() {
    var main = yc372Main(); if (!main) return;
    var empty = main.querySelector('.sess-main-empty');
    var open = !(empty && yc372Vis(empty));
    var tb = main.querySelector('.sess-toolbar'); if (!tb) return;
    var dt = ['tool-translate', 'tool-profile', 'tool-material'];
    for (var i = 0; i < dt.length; i++) {
      var el = tb.querySelector('[data-t="' + dt[i] + '"]');
      if (el) el.classList.toggle('yc372-tool-off', !open);
    }
    var dc = ['yc-dock-trans', 'yc-dock-shot', 'yc-dock-ai'];
    for (var j = 0; j < dc.length; j++) {
      var d = tb.querySelector('.' + dc[j]);
      if (d) d.classList.toggle('yc372-tool-off', !open);
    }
  }
  // —— 条4：置顶钮降级为栏头小图标钮（点击转发给原 #yc-rail-toggle 的切换逻辑） ——
  function yc372PinBtns() {
    var heads = document.querySelectorAll('.sess-side-head');
    for (var i = 0; i < heads.length; i++) {
      var head = heads[i];
      if (head.querySelector('.yc372-pin-btn')) continue;
      var btn = mkEl('span', 'yc372-pin-btn');
      btn.innerHTML = ICO_PIN372;
      btn.title = L('会话置于顶部');
      btn.setAttribute('data-yc372', 'pin');
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        var t = document.getElementById('yc-rail-toggle');
        if (t) t.click();
      });
      var anchor = head.querySelector('#yc-head-toggle') || head.lastElementChild;
      if (anchor && anchor.parentNode === head) head.insertBefore(btn, anchor);
      else head.appendChild(btn);
    }
  }
  // —— 条6：顶栏加会话钮与侧栏态同名 ——
  function yc372MiniBar() {
    var add = document.querySelector('#yc-mini-bar .yc-mini-add');
    if (!add) return;
    var want = L('＋ 新增会话');
    if (add.textContent !== want) add.textContent = want;
  }

  // ================= 设置五页 =================
  function yc372Settings() {
    var settings = document.querySelector('.settings');
    var active = document.querySelector('.settings-menu-item.active');
    var name = active ? (active.textContent || '') : '';
    if (settings) settings.classList.toggle('yc372-disp-single', name.indexOf('显示设置') !== -1);
    var panel = document.querySelector('.settings-main .set-panel');
    if (!panel) return;
    if (panel.querySelector('.plat-grid')) yc372PlatPage(panel);
    else if (panel.querySelector('.disp-plat-list')) yc372DispPage(panel);
    else if (panel.querySelector('.perf-top')) yc372PerfPage(panel);
    else if (panel.querySelector('[data-t="apikey-table"]')) yc372ApiKeyPage(panel);
    else if (panel.querySelector('[data-t="translate-send-auto"]')) yc372TransPage(panel);
  }
  // —— 条9：平台设置 ——
  function yc372PlatFilter(panel) {
    var inp = panel.querySelector('.yc372-plat-search');
    var grid = panel.querySelector('.plat-grid');
    if (!inp || !grid) return;
    var q = (inp.value || '').trim().toLowerCase();
    var cards = grid.querySelectorAll('.plat-card');
    for (var i = 0; i < cards.length; i++) {
      var nm = cards[i].querySelector('.plat-card-name');
      var hit = !q || ((nm ? nm.textContent : cards[i].textContent) || '').toLowerCase().indexOf(q) >= 0;
      cards[i].style.display = hit ? '' : 'none';
    }
    var hs = grid.querySelectorAll('.yc372-plat-group-h');
    for (var j = 0; j < hs.length; j++) hs[j].style.display = q ? 'none' : '';
  }
  function yc372PlatPage(panel) {
    var grid = panel.querySelector('.plat-grid');
    if (!grid) return;
    if (!panel.querySelector('.yc372-plat-tools')) {
      var tools = mkEl('div', 'yc372-plat-tools');
      var inp = document.createElement('input');
      inp.className = 'yc372-plat-search'; inp.type = 'text'; inp.placeholder = L('搜索平台');
      inp.addEventListener('input', function () { yc372PlatFilter(panel); });
      inp.addEventListener('click', function (e) { e.stopPropagation(); });
      tools.appendChild(inp);
      grid.parentNode.insertBefore(tools, grid);
    }
    var cards0 = grid.querySelectorAll('.plat-card');
    for (var i = 0; i < cards0.length; i++) {
      if (cards0[i].querySelector('.yc372-grip')) continue;
      var grip = mkEl('span', 'yc372-grip'); grip.title = L('拖拽更换顺序');
      cards0[i].insertBefore(grip, cards0[i].firstChild);
    }
    // 分组：已显示在前（搜索中不重排，交给过滤）
    var inp2 = panel.querySelector('.yc372-plat-search');
    var searching = inp2 && (inp2.value || '').trim();
    var cards = Array.prototype.slice.call(grid.querySelectorAll('.plat-card'));
    var sig = cards.map(function (c) { return c.querySelector('.ant-switch-checked') ? '1' : '0'; }).join('') + '|' + cards.length;
    if (!searching && grid.getAttribute('data-yc372-gsig') !== sig) {
      grid.setAttribute('data-yc372-gsig', sig);
      var on = cards.filter(function (c) { return !!c.querySelector('.ant-switch-checked'); });
      var off = cards.filter(function (c) { return !c.querySelector('.ant-switch-checked'); });
      var hOn = grid.querySelector('.yc372-gh-on') || mkEl('div', 'yc372-plat-group-h yc372-gh-on');
      var hOff = grid.querySelector('.yc372-gh-off') || mkEl('div', 'yc372-plat-group-h yc372-gh-off');
      hOn.textContent = L('已显示') + ' (' + on.length + ')';
      hOff.textContent = L('未显示') + ' (' + off.length + ')';
      grid.appendChild(hOn);
      on.forEach(function (c) { grid.appendChild(c); });
      grid.appendChild(hOff);
      off.forEach(function (c) { grid.appendChild(c); });
    }
    // 高级三行：收进一张卡＋人话短说明
    if (!panel.querySelector('.yc372-adv-card')) {
      var descs = panel.querySelectorAll('.plat-row-desc');
      var pairs = [];
      var SHORT = { '硬件加速': L('开启后使用显卡提升流畅度，需重启客户端生效'), '系统代理': L('启用系统范围的代理设置，修改后新建或重启会话生效'), '兼容模式': L('开启后需重启电脑生效，可正常拖拽文件及使用第三方截图工具') };
      for (var d = 0; d < descs.length; d++) {
        var row = descs[d].nextElementSibling;
        if (!row || !row.querySelector('.set-switch-label')) continue;
        var lab = row.querySelector('.set-switch-label').textContent || '';
        var key = null;
        for (var k in SHORT) { if (lab.indexOf(k) !== -1) { key = k; break; } }
        if (key) pairs.push({ desc: descs[d], row: row, short: SHORT[key] });
      }
      if (pairs.length) {
        var card = mkEl('div', 'yc372-adv-card');
        pairs[0].desc.parentNode.insertBefore(card, pairs[0].desc);
        pairs.forEach(function (p) {
          card.appendChild(p.desc);
          card.appendChild(p.row);
          p.desc.classList.add('yc372-hidden');
          var labBox = p.row.querySelector('.set-switch-label').parentElement;
          if (labBox && !labBox.querySelector('.yc372-adv-desc')) labBox.appendChild(mkEl('span', 'yc372-adv-desc', p.short));
        });
      }
    }
    // 诊断独立成组
    var subs = panel.querySelectorAll('.set-sub-title');
    for (var s = 0; s < subs.length; s++) {
      if (!/诊断/.test(subs[s].textContent || '')) continue;
      if (subs[s].parentElement && subs[s].parentElement.classList.contains('yc372-diag-card')) break;
      var btn = subs[s].nextElementSibling;
      if (!btn) break;
      var dc = mkEl('div', 'yc372-diag-card');
      subs[s].parentNode.insertBefore(dc, subs[s]);
      dc.appendChild(subs[s]);
      dc.appendChild(mkEl('div', 'yc372-diag-desc', L('上传本机诊断信息和日志，用于问题排查')));
      dc.appendChild(btn);
      break;
    }
  }
  // —— 条10：显示设置 ——
  function yc372DispPage(panel) {
    var row = panel.querySelector('.disp-color-row');
    if (row && !row.querySelector('.yc372-color-lab')) {
      var picker = row.querySelector('.disp-color-picker');
      var swatch = row.querySelector('.disp-swatch');
      if (picker) row.insertBefore(mkEl('span', 'yc372-color-lab', L('文字颜色')), picker);
      if (swatch) row.insertBefore(mkEl('span', 'yc372-color-lab', L('预览')), swatch);
    }
    var subs = panel.querySelectorAll('.set-sub-title');
    for (var s = 0; s < subs.length; s++) {
      if (!/工单粉丝/.test(subs[s].textContent || '')) continue;
      if (subs[s].parentElement && subs[s].parentElement.classList.contains('yc372-group-card')) break;
      var r1 = subs[s].nextElementSibling, r2 = r1 && r1.nextElementSibling;
      var gc = mkEl('div', 'yc372-group-card');
      subs[s].parentNode.insertBefore(gc, subs[s]);
      gc.appendChild(subs[s]);
      if (r1) gc.appendChild(r1);
      if (r2) gc.appendChild(r2);
      break;
    }
  }
  // —— 条11：性能监控 ——
  function yc372PerfPage(panel) {
    var cards = panel.querySelectorAll('.perf-card');
    for (var i = 0; i < cards.length; i++) {
      var lab = cards[i].querySelector('.perf-metric-label');
      if (!lab) continue;
      var lt = (lab.textContent || '').trim();
      if (lt === '健康评分' && !cards[i].querySelector('.yc372-perf-note')) {
        var sub = cards[i].querySelector('.perf-metric-sub');
        if (sub) sub.classList.add('yc372-hidden');
        cards[i].appendChild(mkEl('div', 'yc372-perf-note', L('85 以上为正常')));
      }
      if (lt === '本机启动情况' && !cards[i].querySelector('.yc372-perf-split')) {
        var tags = cards[i].querySelectorAll('.ant-tag');
        var mem = '', cpu = '';
        for (var t = 0; t < tags.length; t++) {
          var tx = (tags[t].textContent || '').trim();
          if (tx.indexOf('内存') === 0) mem = tx;
          if (tx.indexOf('CPU') === 0) cpu = tx;
        }
        var big = cards[i].querySelector('.perf-metric-big');
        var num = big ? (parseInt(big.textContent, 10) || 0) : 0;
        var split = mkEl('div', 'yc372-perf-split');
        split.appendChild(mkEl('div', '', L('软件自身') + ' ' + mem + (cpu ? ' · ' + cpu : '')));
        split.appendChild(mkEl('div', '', num === 0 ? L('账号合计') + ' —' : L('账号合计 已含在整机统计中')));
        var sub2 = cards[i].querySelector('.perf-metric-sub');
        if (sub2) cards[i].insertBefore(split, sub2); else cards[i].appendChild(split);
      }
    }
    // 3.8.1（#21）：真实指标轮询接管本页数字（见 yc381Perf* 一组函数）
    try { yc381PerfStart(); } catch (e) {}
  }
  // —— 3.8.1（#21）：性能监控真实数据 ——
  // 本页数字原来是编译包写死的字面量（86 分/22%/652.66MB/假告警日期）。
  // 数据经 window.yichat.getPerfMetrics() 从主进程 app.getAppMetrics() 聚合而来，
  // 页面可见时每 2 秒拉一次并替换；溯源不了的量显示「—」，绝不编造。
  var yc381PerfTimer = null, yc381PerfBusy = false;
  function yc381FmtGB(mb) { return (mb / 1024).toFixed(2) + ' GB'; }
  function yc381FmtMem(mb) { return mb >= 1024 ? yc381FmtGB(mb) : Math.round(mb) + ' MB'; }
  function yc381NowStr() {
    var d = new Date();
    var p = function (n) { return String(n).padStart(2, '0'); };
    return d.getFullYear() + '/' + p(d.getMonth() + 1) + '/' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds());
  }
  function yc381PerfStart() {
    if (yc381PerfTimer) return;
    yc381PerfTimer = setInterval(yc381PerfTick, 2000);
    yc381PerfTick();
  }
  function yc381PerfTick() {
    try {
      var panel = document.querySelector('.settings-main .set-panel');
      if (!panel || !panel.querySelector('.perf-top')) return;
      var api = null;
      try { api = window.yichat; } catch (e) {}
      if (!api || typeof api.getPerfMetrics !== 'function' || yc381PerfBusy) return;
      yc381PerfBusy = true;
      Promise.resolve(api.getPerfMetrics()).then(function (m) {
        yc381PerfBusy = false;
        if (!m || !m.ok) return;
        var p2 = document.querySelector('.settings-main .set-panel');
        if (p2 && p2.querySelector('.perf-top')) yc381PerfPaint(p2, m);
      }).catch(function () { yc381PerfBusy = false; });
    } catch (e) { yc381PerfBusy = false; }
  }
  function yc381PerfPaint(panel, m) {
    var osUsedPct = m.osTotalMB > 0 ? Math.round((1 - m.osFreeMB / m.osTotalMB) * 1000) / 10 : 0;
    var nowStr = yc381NowStr();
    // 告警：阈值与本页「监控规则」自述一致（内存偏高 85% / CPU 偏高 88%），量全部来自真实指标
    var alerts = [];
    if (m.osTotalMB > 0 && osUsedPct >= 85) alerts.push(L('整机内存占用偏高') + '：' + osUsedPct + '%');
    if (m.osCpuPct != null && m.osCpuPct >= 88) alerts.push(L('整机 CPU 占用偏高') + '：' + m.osCpuPct + '%');
    if (m.appMemMB >= 2048) alerts.push(L('本软件内存占用偏高') + '：' + yc381FmtMem(m.appMemMB));
    // 健康评分：只用能溯源的量——本软件内存占整机比例、本软件 CPU、整机内存水位
    var sharePct = m.osTotalMB > 0 ? (m.appMemMB / m.osTotalMB) * 100 : 0;
    var pen = Math.min(30, sharePct * 3)
      + Math.min(40, Math.max(0, m.appCpuPct - 20) * 0.5)
      + (osUsedPct > 85 ? Math.min(15, osUsedPct - 85) : 0);
    var score = Math.max(1, Math.min(100, Math.round(100 - pen)));
    var cards = panel.querySelectorAll('.perf-card');
    for (var i = 0; i < cards.length; i++) {
      var lab = cards[i].querySelector('.perf-metric-label');
      if (!lab) continue;
      var lt = (lab.textContent || '').trim();
      var big = cards[i].querySelector('.perf-metric-big');
      if (lt === L('健康评分') || lt === '健康评分') {
        if (big) big.textContent = String(score);
        var note = cards[i].querySelector('.yc372-perf-note');
        if (!note) { note = mkEl('div', 'yc372-perf-note', ''); cards[i].appendChild(note); }
        note.textContent = L('按本软件内存、CPU 占用与整机内存综合估算，每 2 秒刷新') + ' · ' + L('85 以上为正常');
      } else if (lt === '内存') {
        if (big) big.textContent = m.osTotalMB > 0 ? osUsedPct + '%' : '—';
        var prog = cards[i].querySelector('.ant-progress');
        if (prog && m.osTotalMB > 0) {
          prog.setAttribute('aria-valuenow', String(Math.round(osUsedPct)));
          var track = prog.querySelector('.ant-progress-track');
          if (track) track.style.width = osUsedPct + '%';
        }
        var msub = cards[i].querySelector('.perf-metric-sub');
        if (msub) msub.textContent = m.osTotalMB > 0
          ? L('可用') + ' ' + yc381FmtGB(m.osFreeMB) + '，' + L('共') + ' ' + yc381FmtGB(m.osTotalMB)
          : '—';
      } else if (lt === 'CPU') {
        if (big) big.textContent = m.osCpuPct != null ? m.osCpuPct + '%' : '—';
      } else if (lt === '本机启动情况') {
        if (big && big.firstChild && big.firstChild.nodeType === 3) big.firstChild.nodeValue = m.guestCount + ' ';
        var tags = cards[i].querySelectorAll('.ant-tag');
        for (var t = 0; t < tags.length; t++) {
          var tx = (tags[t].textContent || '').trim();
          if (tx.indexOf('内存') === 0) tags[t].textContent = L('内存') + ' ' + yc381FmtMem(m.appMemMB) + ' / ' + (m.osTotalMB > 0 ? yc381FmtGB(m.osTotalMB) : '—');
          if (tx.indexOf('CPU') === 0) tags[t].textContent = 'CPU ' + m.appCpuPct + '%';
        }
        var split = cards[i].querySelector('.yc372-perf-split');
        if (split && split.children.length >= 2) {
          split.children[0].textContent = L('软件自身') + ' ' + L('内存') + ' ' + yc381FmtMem(m.appMemMB) + ' · CPU ' + m.appCpuPct + '%';
          split.children[1].textContent = L('账号合计') + ' ' + yc381FmtMem(m.guestMemMB) + '（' + m.guestCount + ' ' + L('个账号页') + '）';
        }
      }
    }
    var upd = panel.querySelector('.perf-updated');
    if (upd) upd.textContent = L('更新于') + ' ' + nowStr;
    var okEl = panel.querySelector('.perf-ok');
    if (okEl) okEl.textContent = alerts.length ? L('注意') : L('正常');
    var arow = panel.querySelector('.perf-alert-row');
    if (arow) {
      var asub = arow.querySelector('.perf-metric-sub');
      if (asub) asub.textContent = alerts.length ? (nowStr + ' ' + alerts.join('；')) : L('暂无告警');
    }
  }
  // —— 条12：API Key 管理 ——
  function yc372ApiKeyPage(panel) {
    var wrap = panel.querySelector('.ant-table-wrapper');
    var addBtn = panel.querySelector('[data-t="apikey-add"]');
    if (wrap) {
      var hasEmpty = !!wrap.querySelector('.ant-table-empty, .ant-empty');
      var tpl = panel.querySelector('.yc372-key-empty');
      if (hasEmpty) {
        wrap.classList.add('yc372-hidden');
        if (!tpl) {
          tpl = yc372EmptyBox(ICO_KEY372, L('还没有 API Key'), L('添加后即可用于翻译、AI 帮写与语音功能，Key 加密保存在本机'));
          tpl.classList.add('yc372-key-empty');
          var btn = mkEl('button', 'yc7-empty-btn yc372-primary-btn', L('添加 Key'));
          btn.setAttribute('data-yc', '1');
          btn.addEventListener('click', function () { var b = panel.querySelector('[data-t="apikey-add"]'); if (b) b.click(); });
          tpl.appendChild(btn);
          var headRow = panel.querySelector('.set-panel-head-row');
          if (headRow && headRow.nextSibling) headRow.parentNode.insertBefore(tpl, headRow.nextSibling);
          else panel.appendChild(tpl);
        }
      } else {
        wrap.classList.remove('yc372-hidden');
        if (tpl) tpl.remove();
      }
    }
    var sel = panel.querySelector('[data-t="tts-key-select"]');
    var gen = panel.querySelector('[data-t="tts-generate"]');
    if (sel && gen) {
      var hasVal = !sel.querySelector('.ant-select-placeholder');
      gen.classList.toggle('yc372-btn-off', !hasVal);
    }
    var au = panel.querySelector('audio[data-t="tts-audio"]');
    if (au) {
      var hasSrc = !!au.getAttribute('src');
      var note = au.parentElement ? au.parentElement.querySelector('.yc372-tts-note') : null;
      if (!hasSrc) {
        au.classList.add('yc372-hidden');
        if (!note && au.parentElement) {
          var nt = mkEl('span', 'yc372-tts-note', L('生成后可在此试听'));
          au.parentElement.insertBefore(nt, au.nextSibling);
        }
      } else {
        au.classList.remove('yc372-hidden');
        if (note) note.remove();
      }
    }
    var ta = panel.querySelector('[data-t="tts-text"]');
    if (ta && !ta.getAttribute('data-yc372-ph')) {
      ta.setAttribute('data-yc372-ph', '1');
      var v = ta.value || '';
      if (/语音合成测试/.test(v)) {
        try {
          var setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value').set;
          setter.call(ta, '');
          ta.setAttribute('placeholder', v);
          ta.dispatchEvent(new Event('input', { bubbles: true }));
        } catch (e) {}
      }
    }
  }
  // —— 条13：翻译设置 ——
  function yc372Boltify(label) {
    if (!label || label.getAttribute('data-yc372-bolt')) return;
    var t = label.textContent || '';
    if (t.indexOf('👉') === -1) { label.setAttribute('data-yc372-bolt', 'skip'); return; }
    label.setAttribute('data-yc372-bolt', '1');
    label.textContent = t.replace(/👉/g, '').trim();
    var s = mkEl('span', 'yc372-bolt'); s.innerHTML = ICO_BOLT;
    label.insertBefore(s, label.firstChild);
  }
  function yc372SelText(sel) { var c = sel.querySelector('.ant-select-content'); return c ? (c.textContent || '').trim() : ''; }
  function yc372PickOption(sel, text, done) {
    try { sel.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); } catch (e) {}
    setTimeout(function () {
      var dds = document.querySelectorAll('.ant-select-dropdown:not(.ant-select-dropdown-hidden)');
      var opt = null;
      for (var i = 0; i < dds.length && !opt; i++) {
        var items = dds[i].querySelectorAll('.ant-select-item-option');
        for (var j = 0; j < items.length; j++) { if ((items[j].textContent || '').trim() === text) { opt = items[j]; break; } }
      }
      if (opt) { opt.click(); done(true); return; }
      try { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', keyCode: 27, bubbles: true })); } catch (e) {}
      done(false);
    }, 220);
  }
  function yc372Swap(col) {
    var sels = col.querySelectorAll('.ant-select');
    if (sels.length < 2) return;
    var a = sels[0], b = sels[1];
    var ta = yc372SelText(a), tb = yc372SelText(b);
    if (!ta || !tb || ta === tb) return;
    yc372PickOption(b, ta, function (okB) {
      if (!okB) { toast(L('源语言与目标语言不能直接交换'), true); return; }
      yc372PickOption(a, tb, function (okA) {
        if (!okA) yc372PickOption(b, tb, function () {});
      });
    });
  }
  function yc372TransPage(panel) {
    var btns = [];
    var all = panel.querySelectorAll('button');
    for (var i = 0; i < all.length; i++) {
      var tx = (all[i].textContent || '').trim();
      if (tx === '全局模式' || tx === '独立模式') btns.push(all[i]);
    }
    if (btns.length === 2) {
      var wrap = btns[0].parentElement;
      var mode;
      if (wrap.getAttribute('data-yc372-mode')) {
        mode = wrap.getAttribute('data-yc372-mode');
      } else {
        // 首次：先撤掉分段样式再读编译激活色（#1890ff），避免被自己的覆写干扰
        wrap.classList.remove('yc372-seg');
        mode = getComputedStyle(btns[0]).backgroundColor === 'rgb(24, 144, 255)' ? 'global' : 'indep';
        wrap.setAttribute('data-yc372-mode', mode);
        btns.forEach(function (b) {
          b.addEventListener('click', function () {
            var m = (b.textContent || '').trim() === '全局模式' ? 'global' : 'indep';
            wrap.setAttribute('data-yc372-mode', m);
          });
        });
      }
      wrap.classList.add('yc372-seg');
      btns[0].classList.toggle('yc372-seg-on', mode === 'global');
      btns[1].classList.toggle('yc372-seg-on', mode !== 'global');
      var hint = wrap.querySelector('span');
      if (hint) hint.classList.add('yc372-hidden');
      var banner = panel.querySelector('.yc372-global-banner');
      if (!banner) {
        banner = mkEl('div', 'yc372-global-banner', L('当前为全局模式，在这里的修改会同步到所有平台'));
        wrap.parentNode.insertBefore(banner, wrap.nextSibling);
      }
      banner.style.display = mode === 'global' ? '' : 'none';
    }
    var labels = panel.querySelectorAll('.set-switch-label');
    for (var l = 0; l < labels.length; l++) yc372Boltify(labels[l]);
    var cols = panel.querySelectorAll('.set-two-col');
    for (var c = 0; c < cols.length; c++) {
      if (cols[c].classList.contains('yc372-has-swap')) continue;
      cols[c].classList.add('yc372-has-swap');
      var sb = mkEl('button', 'yc372-swap');
      sb.type = 'button'; sb.title = L('交换源语言与目标语言'); sb.innerHTML = ICO_SWAP372;
      sb.setAttribute('data-yc', '1');
      (function (col) { sb.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); yc372Swap(col); }); })(cols[c]);
      cols[c].appendChild(sb);
    }
  }

  // ================= 右栏面板 =================
  function yc372SlidePanels() {
    var sp = document.querySelector('.slide-panel');
    if (sp && yc372Vis(sp)) {
      var sw = sp.querySelector('[data-t="panel-chat-indep"]');
      if (sw) {
        // 条14：本会话独立设置关 → 其余字段组禁用呈现＋禁点
        var on = sw.classList.contains('ant-switch-checked');
        var rows = sp.querySelectorAll('.panel-row, .panel-field, .ant-btn-block');
        for (var i = 0; i < rows.length; i++) {
          if (rows[i].contains(sw)) continue;
          rows[i].classList.toggle('yc372-f-off', !on);
        }
        var labs = sp.querySelectorAll('.panel-row-label div');
        for (var l = 0; l < labs.length; l++) yc372Boltify(labs[l]);
      }
    }
    // 条16：用户画像空状态接管
    var mp = document.querySelector('.mgmt-empty[data-t="profile-no-contact"]');
    if (mp && !mp.classList.contains('yc372-prof-on')) {
      mp.classList.add('yc372-prof-on');
      var pb = yc372EmptyBox(ICO_IMG372, L('未打开聊天对象'), L('打开一个会话后，这里会显示对方的画像信息'));
      pb.classList.add('yc372-prof-empty');
      mp.appendChild(pb);
    }
    // 条17：话术库面板——列表优先＋搜索过滤＋空模板
    var panels = document.querySelectorAll('.set-panel');
    for (var p = 0; p < panels.length; p++) {
      var ttl = panels[p].querySelector('.set-panel-title');
      if (!ttl || (ttl.textContent || '').trim() !== '话术库') continue;
      var panel = panels[p];
      if (panel.closest('.settings-main')) continue;
      var kids = Array.prototype.slice.call(panel.children);
      var formDiv = null, listDiv = null;
      for (var k = 0; k < kids.length; k++) {
        if (kids[k].querySelector && kids[k].querySelector('textarea')) formDiv = kids[k];
        else if (kids[k].tagName === 'DIV' && !kids[k].classList.contains('set-panel-title') && !kids[k].classList.contains('set-panel-desc')) listDiv = kids[k];
      }
      if (!formDiv || !listDiv) continue;
      if (panel.querySelector('.yc372-phrase-search')) {
        // 已处理过：只维护空态
      } else {
        var search = document.createElement('input');
        search.className = 'yc372-phrase-search'; search.type = 'text'; search.placeholder = L('搜索话术');
        search.addEventListener('click', function (e) { e.stopPropagation(); });
        search.addEventListener('input', function () {
          var q = (search.value || '').trim().toLowerCase();
          var es = listDiv.children;
          for (var e2 = 0; e2 < es.length; e2++) {
            if (es[e2].classList.contains('yc372-phrase-empty')) continue;
            es[e2].style.display = (!q || (es[e2].textContent || '').toLowerCase().indexOf(q) >= 0) ? '' : 'none';
          }
        });
        panel.insertBefore(search, listDiv);
        panel.insertBefore(listDiv, formDiv);
      }
      var hasEntry = false;
      var es2 = listDiv.children;
      for (var e3 = 0; e3 < es2.length; e3++) { if (!es2[e3].classList.contains('yc372-phrase-empty')) { hasEntry = true; break; } }
      var tpl = listDiv.querySelector('.yc372-phrase-empty');
      if (!hasEntry) {
        listDiv.classList.add('yc372-phrases-baretxt');
        if (!tpl) {
          tpl = yc372EmptyBox(ICO_CHAT, L('暂无话术'), L('添加常用回复后，可一键插入或发送'));
          tpl.classList.add('yc372-phrase-empty');
          listDiv.appendChild(tpl);
        }
      } else {
        listDiv.classList.remove('yc372-phrases-baretxt');
        if (tpl) tpl.remove();
      }
    }
  }
  // —— 条15：AI 帮写生成钮随输入 ——
  function yc372AiPanel() {
    var body = document.querySelector('.yc-ai-body');
    if (!body) return;
    var ta = body.querySelector('.yc-ai-inp');
    var gen = body.querySelector('.yc-ai-gen');
    if (!ta || !gen) return;
    gen.classList.toggle('yc372-gen-off', !(ta.value || '').trim());
    if (!ta.getAttribute('data-yc372-l')) {
      ta.setAttribute('data-yc372-l', '1');
      ta.addEventListener('input', function () { gen.classList.toggle('yc372-gen-off', !(ta.value || '').trim()); });
    }
  }

  function yc372Tick() {
    try { yc372SessEmpty(); } catch (e) {}
    try { yc372NoSessLine(); } catch (e) {}
    try { yc372Tools(); } catch (e) {}
    try { yc372PinBtns(); } catch (e) {}
    try { yc372MiniBar(); } catch (e) {}
    try { yc372Settings(); } catch (e) {}
    try { yc372SlidePanels(); } catch (e) {}
    try { yc372AiPanel(); } catch (e) {}
  }


  function dashTick() {
    try { yc372Tick(); } catch (e) {}              // 3.7.2：会话页三帧＋设置五页 A 类
    try { ensurePhraseActions(); } catch (e) {}   // 话术库：插入 / 发送
    try { syncUnread(); } catch (e) {}            // 未读角标 + 新消息通知
    try { paintRailBadges(); } catch (e) {}       // 左栏平台图标：在线绿点 + 未读角标
    try { paintAccBadges(); } catch (e) {}        // 会话页账号卡：名字后未读角标
    try { bindVoiceAll(); } catch (e) {}
    try { bindImgAll(); } catch (e) {}
    try { bindPopupAll(); } catch (e) {}
    try { bindHealthAll(); } catch (e) {}         // 健康自检：平台翻译静默失效上报
    try { syncWaAll(); } catch (e) {}             // WA 手填值同步进 webview + 手填优先级回写（3.9.5：类型不再下发，平台键定型）
    try { bindTtsAll(); } catch (e) {}            // 图片消息：看图          // 语音气泡：转文字
    try { ensureToolDock(); } catch (e) {}        // 右栏底部 5 个速用键（逐栏）
    try { /* 右栏「翻译」角标已删除（2026-11-01） */ } catch (e) {}
    try { ensureTopIcons(); } catch (e) {}        // 右上角两键收成图标
    try { trimClock(); } catch (e) {}             // 顶栏时钟只到分钟
    try { keepRemarks(); } catch (e) {}           // 账号备注：本地缓存兜底（演示模式原版不落盘）
    try { compactAccCards(); } catch (e) {}       // 会话页账号卡瘦身
    try { ensureCardClick(); } catch (e) {}        // 会话页：单击账号卡直达上线（3.7.0）
    try { ensureOnlineTitles(); } catch (e) {}     // 上线钮补 tooltip（3.7.0）
    try { tagPinTop(); } catch (e) {}             // 「会话置于顶部」浮钮收成账号栏通栏钮
    try { ensurePlatSearch(); } catch (e) {}      // 设置页：平台列表搜索框
    try { applyPlatFilter(); } catch (e) {}       // 设置页：平台搜索过滤（重渲染后补回）
    try { markWarnRows(); } catch (e) {}          // 设置页：「禁止发送」两项加谨慎标
    try { ensureSnapCard(); } catch (e) {}        // 设置页 · 性能监控：页面结构快照说明卡
    try { ensureSnapFab(); } catch (e) {}         // 会话页：结构快照导出浮动按钮（有会话 webview 才在）
    try { armPinObserver(); } catch (e) {}        // 浮钮被重建时即时补类（不等心跳，防闪跳）
    try { ensureEmptyHint(); } catch (e) {}       // 空态一次性提示
    try { markSettingsTitle(); } catch (e) {}     // 齿轮 title 提示
    try { patchLogoutModal(); } catch (e) {}      // 退出弹窗会话数改真实值
    try { ensureWorkbench(); } catch (e) {}       // 主页工作台：平台状态 / 未读待办 / 快捷入口 / 今日用量
  }

  // 离线标记：webview → 断开前的真实页面地址（上线时恢复）
  var realSrcMap = new WeakMap();
  // Chrome 平台首屏只自动打开一次首页（防止心跳反复触发）
  var chromeBooted = new WeakSet();

  var STORAGE_KEY = 'yichat_side_collapsed';
  var BTN_ID = 'yc-side-toggle';
  var BAR_ID = 'yc-mini-bar';
  var HEAD_BTN_ID = 'yc-head-toggle';
  // 平台判定：Mac 上修饰键是 ⌘，提示文案与键盘监听都要跟着换
  var IS_MAC = (function () {
    try {
      var p = navigator.platform || '';
      if (/mac/i.test(p)) return true;
      if (navigator.userAgentData && /mac/i.test(navigator.userAgentData.platform || '')) return true;
      return /Macintosh|Mac OS X/i.test(navigator.userAgent || '');
    } catch (e) { return false; }
  })();
  var MOD = IS_MAC ? '\u2318' : 'Ctrl';

  function getMode() {
    if (document.body.classList.contains('yc-side-collapsed')) return 'collapsed';
    if (document.body.classList.contains('yc-side-narrow')) return 'narrow';
    return 'normal';
  }

  function isCollapsed() { return getMode() === 'collapsed'; }

  // 三态：normal（全宽）→ narrow（窄条，YIFAF 一级收起）→ collapsed（通栏顶栏，二级收起）
  function setMode(mode, remember) {
    document.body.classList.toggle('yc-side-collapsed', mode === 'collapsed');
    document.body.classList.toggle('yc-side-narrow', mode === 'narrow');
    if (remember !== false) {
      try { localStorage.setItem(STORAGE_KEY, mode); } catch (e) {}
    }
    layout();
  }

  function setCollapsed(on, remember) {
    setMode(on ? 'collapsed' : 'normal', remember);
  }

  // 面板可能同时存在多个（各平台一个，隐藏的留在 DOM 里，left≈0），
  // 必须选"可见区"的那个：left > 20（图标栏右侧），否则按钮会加到隐藏面板上
  function sideEl() {
    var list = document.querySelectorAll('.sess-side');
    var best = null;
    for (var i = 0; i < list.length; i++) {
      var r = list[i].getBoundingClientRect();
      if (r.left > 20 && !best) best = list[i];
    }
    return best;
  }

  // ---------- 展开（普通）态控件 ----------

  // 面板右边缘 ‹ 按钮
  function ensureButton() {
    var btn = document.getElementById(BTN_ID);
    if (btn) return btn;
    btn = document.createElement('div');
    btn.id = BTN_ID;
    btn.style.opacity = '0.92';
    btn.setAttribute('title', L('收起会话面板 (Ctrl+B)'));
    btn.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      setMode(getMode() === 'narrow' ? 'normal' : 'narrow'); // 窄条 ⇄ 全宽
    });
    document.body.appendChild(btn);
    return btn;
  }

  // 面板标题行右侧 ☰（YIFAF 同款触发位）；挂在"可见面板"的标题行
  function ensureHeaderBtn(side) {
    var head = side && side.querySelector('.sess-side-head');
    if (!head) return;
    var exist = document.getElementById(HEAD_BTN_ID);
    if (exist && exist.parentElement === head) return;
    if (exist) exist.remove();
    var b = document.createElement('span');
    b.id = HEAD_BTN_ID;
    b.textContent = '\u2630'; // ☰
    b.title = L('收起会话面板');
    b.style.cssText = 'cursor:pointer;user-select:none;font-size:16px;color:#8a94a6;'
      + 'padding:2px 6px;border-radius:4px;line-height:1;flex:none;';
    b.addEventListener('mouseenter', function () { b.style.color = '#2f6bff'; b.style.background = '#eef3ff'; });
    b.addEventListener('mouseleave', function () { b.style.color = '#8a94a6'; b.style.background = 'transparent'; });
    b.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      setMode(getMode() === 'narrow' ? 'normal' : 'narrow'); // 窄条 ⇄ 全宽
    });
    head.appendChild(b);
  }

  // ---------- 收起态：通栏顶栏 ----------

  // 当前选中账号卡片（收起态顶栏的上线/离线以"选中账号"为操作对象）
  function selectedCard(side) {
    if (!side) side = sideEl();
    if (!side) return null;
    var list = side.querySelectorAll('.sess-acc-card');
    if (!list.length) list = side.querySelectorAll('.acc-card, [class*="acc-card"]');
    for (var i = 0; i < list.length; i++) {
      if (/\bselected\b/.test(list[i].className)) return list[i];
    }
    return list[0] || null;
  }
  function cardOnlineBtn(card) { return card ? card.querySelector('[data-t="card-online-btn"]') : null; }
  function cardOfflineBtn(card) { return card ? card.querySelector('[data-t="card-offline-btn"]') : null; }
  function isCardOnline(card) { return !!(card && card.querySelector('.sess-acc-online-ico')); }
  // 交给应用自身的上线/离线逻辑（不是我们伪造的 reload / about:blank）
  // want=true 上线，want=false 离线；已经是目标状态则返回 false 交给调用方兜底
  function setAccountOnline(card, want) {
    if (!card) return false;
    if (isCardOnline(card) === !!want) return false;
    var b = want ? cardOnlineBtn(card) : cardOfflineBtn(card);
    if (!b) return false;
    try {
      b.click();
      lastSig = ''; // 强制下一帧刷新卡片状态点
      setTimeout(layout, 400);
      return true;
    } catch (e) { return false; }
  }

  function ensureBar() {
    var bar = document.getElementById(BAR_ID);
    if (bar) return bar;
    bar = document.createElement('div');
    bar.id = BAR_ID;

    // 左列：上「+ 会话」，下两个上线/离线小圆钮（YIFAF 同款布局）
    var leftCol = document.createElement('div');
    leftCol.className = 'yc-left';

    // 左：+ 会话
    var add = document.createElement('div');
    add.className = 'yc-mini-add';
    add.textContent = L('+ 会话');
    add.title = L('新增会话');
    add.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      setCollapsed(false);
      setTimeout(function () {
        try {
          // 应用里的「新增会话」是 span.sess-add-session（不是 button），优先直接点它
          var side = sideEl();
          var span = side && side.querySelector('.sess-add-session');
          if (span) { span.click(); return; }
          var btns = document.querySelectorAll('.sess-side button');
          for (var i = 0; i < btns.length; i++) {
            var t = (btns[i].textContent || '').replace(/\s/g, '');
            if (t.indexOf('新增会话') !== -1 || t.indexOf('新建会话') !== -1) {
              btns[i].click(); return;
            }
          }
        } catch (e2) {}
      }, 260);
    });

    // 上线 / 离线：作用于当前可见的账号页面（webview）
    // 上线 = 重新连接（恢复页面）；离线 = 断开（页面置空，登录数据保留）
    function visibleWebview() {
      try {
        var list = document.querySelectorAll('webview');
        for (var i = 0; i < list.length; i++) {
          var r = list[i].getBoundingClientRect();
          if (r.width > 50 && r.height > 50) return list[i];
        }
      } catch (e) {}
      return null;
    }
    var mkRound = function (glyph, title, fn) {
      var b = document.createElement('div');
      b.className = 'yc-round-btn';
      b.textContent = glyph;
      b.title = title;
      b.addEventListener('click', function (e) {
        e.preventDefault(); e.stopPropagation();
        fn(b);
      });
      return b;
    };
    var onBtn = mkRound('\u21BB', L('上线（让选中账号上线）'), function (b) {
      // 优先走应用自己的「上线」：卡片上的 card-online-btn（离线时才有）
      var card = selectedCard();
      if (setAccountOnline(card, true)) {
        b.classList.add('active');
        var off0 = b.nextElementSibling;
        if (off0) off0.classList.remove('active');
        return;
      }
      // 已在线：刷新当前页面
      var wv = visibleWebview();
      if (!wv) return;
      try {
        var real = realSrcMap.get(wv);
        if (real) { realSrcMap.delete(wv); wv.loadURL(real); }
        else { wv.reload(); }
      } catch (e) {}
      b.classList.add('active');
      var off = b.nextElementSibling;
      if (off) off.classList.remove('active');
    });
    var offBtn = mkRound('\u2298', L('离线（让选中账号离开，登录数据保留）'), function (b) {
      var card = selectedCard();
      if (setAccountOnline(card, false)) {
        b.classList.add('active');
        var prev0 = b.previousElementSibling;
        if (prev0) prev0.classList.remove('active');
        return;
      }
      var wv = visibleWebview();
      if (!wv) return;
      try {
        if (!realSrcMap.has(wv)) realSrcMap.set(wv, wv.getAttribute('src') || '');
        wv.loadURL('about:blank');
      } catch (e) {}
      b.classList.add('active');
      var prev = b.previousElementSibling;
      if (prev) prev.classList.remove('active');
    });
    // 两个圆钮放进左列第二行
    var rounds = document.createElement('div');
    rounds.className = 'yc-rounds';
    rounds.appendChild(onBtn);
    rounds.appendChild(offBtn);
    leftCol.appendChild(add);
    leftCol.appendChild(rounds);
    bar.appendChild(leftCol);

    // 中：账号卡片容器
    var chips = document.createElement('div');
    chips.className = 'yc-chips';
    bar.appendChild(chips);

    // 右：置于左侧 / 展开全部
    var actions = document.createElement('div');
    actions.className = 'yc-actions';
    var mk = function (label, title) {
      var b = document.createElement('div');
      b.className = 'yc-top-btn';
      b.textContent = label;
      b.title = title;
      b.addEventListener('click', function (e) {
        e.preventDefault(); e.stopPropagation();
        setCollapsed(false); // 把会话面板放回左侧
      });
      return b;
    };
    actions.appendChild(mk(L('置于左侧'), L('把会话面板放回左侧')));
    actions.appendChild(mk(L('展开全部'), L('展开会话面板')));
    bar.appendChild(actions);

    document.body.appendChild(bar);
    return bar;
  }

  // 从「可见面板」克隆账号卡片（YIFAF 行为：顶栏只显示当前平台的账号；
  // 有 selected 的只显示选中的，否则显示该面板全部账号——本来就只有当前平台）
  var lastSig = '';
  var dumped = false;
  function refreshChips(host, side) {
    var sig = '';
    var scope = side || document;
    var all = scope.querySelectorAll('.sess-acc-card');
    if (!all.length) all = scope.querySelectorAll('.acc-card, .acc-row, [class*="acc-card"]');
    if (!all.length && !dumped) {
      dumped = true;
      try {
        log('no acc-card found, side HTML: ' + String(side.innerHTML).replace(/\s+/g, ' ').slice(0, 500));
      } catch (e) {}
      return;
    }
    // YIFAF 行为：显示当前平台全部账号，选中的加高亮（蓝框）
    var cards = all;
    var infos = [];
    for (var i = 0; i < cards.length; i++) {
      var c = cards[i];
      var isSel = /\bselected\b/.test(c.className);
      var img = c.querySelector('img.sess-acc-avatar-img, img[class*="avatar"], img');
      var name = c.querySelector('[class*="sess-acc-name"], .acc-name, [class*="acc-name"]');
      var nm = name ? (name.textContent || '').trim() : '';
      var src = img ? (img.getAttribute('src') || '') : '';
      if (!nm && !src) continue;
      infos.push({ src: src, name: nm, card: c, sel: isSel, online: !!c.querySelector('.sess-acc-online-ico') });
      sig += src + '|' + nm + '|' + (isSel ? 1 : 0) + (c.querySelector('.sess-acc-online-ico') ? 1 : 0) + ';';
    }
    if (sig === lastSig) return;
    lastSig = sig;
    log('chips rebuilt: ' + infos.length);
    var olds = host.querySelectorAll('.yc-mini-chip');
    for (var j = 0; j < olds.length; j++) olds[j].remove();
    infos.forEach(function (info) {
      var chip = document.createElement('div');
      chip.className = 'yc-mini-chip' + (info.sel ? ' yc-chip-sel' : '');
      chip.title = info.name || L('账号');
      if (info.src) {
        var im = document.createElement('img');
        im.src = info.src;
        im.onerror = function () { im.style.visibility = 'hidden'; };
        chip.appendChild(im);
      } else {
        var ph = document.createElement('div');
        ph.className = 'yc-mini-ph';
        ph.textContent = (info.name || '?').charAt(0).toUpperCase();
        chip.appendChild(ph);
      }
      if (info.name) {
        var sp = document.createElement('span');
        sp.textContent = info.name;
        chip.appendChild(sp);
      }
      // 在线状态点（绿=在线，橙=离线/连接中），点它 = 让这个账号上线/离开
      var dot = document.createElement('i');
      dot.className = 'yc-dot ' + (info.online ? 'yc-dot-on' : 'yc-dot-off');
      dot.title = info.online ? L('点击让该账号离开') : L('点击让该账号上线');
      dot.addEventListener('click', function (e) {
        e.preventDefault(); e.stopPropagation();
        var side3 = sideEl();
        if (!side3) return;
        var cards3 = side3.querySelectorAll('.sess-acc-card');
        for (var k = 0; k < cards3.length; k++) {
          var ne = cards3[k].querySelector('[class*="sess-acc-name"]');
          var nm3 = ne ? (ne.textContent || '').trim() : '';
          if (nm3 === info.name) { setAccountOnline(cards3[k], !info.online); return; }
        }
      });
      chip.appendChild(dot);
      chip.addEventListener('click', function (e) {
        e.preventDefault(); e.stopPropagation();
        // YIFAF 行为：收起态点账号卡片 = 只切换账号，面板保持收起不展开
        setTimeout(function () {
          try {
            var side2 = sideEl();
            if (!side2) { log('chip click: no visible side'); return; }
            var cards2 = side2.querySelectorAll('.sess-acc-card');
            if (!cards2.length) cards2 = side2.querySelectorAll('.acc-card, [class*="acc-card"]');
            for (var k = 0; k < cards2.length; k++) {
              var ne = cards2[k].querySelector('[class*="acc-name"]');
              var nm2 = ne ? (ne.textContent || '').trim() : '';
              if (nm2 === info.name) { cards2[k].click(); log('chip click: selected ' + nm2); return; }
            }
            // 没对上名字（重名等）：退回旧引用
            info.card.click();
            log('chip click: fallback old ref ' + info.name);
          } catch (e2) { log('chip click ERR ' + e2.message); }
        }, 60);
      });
      host.appendChild(chip);
    });
  }

  // ---------- 全局折叠按钮：左侧图标栏底部（YIFAF 同款位置，所有平台可见） ----------
  function ensureRailBtn() {
    var b = document.getElementById('yc-rail-toggle');
    if (b) return b;
    b = document.createElement('div');
    b.id = 'yc-rail-toggle';
    b.textContent = L('\u2630 ') + L('会话置于顶部'); // ☰ + 文字（YIFAF 同款带字按钮；收起态变图标小方块）
    b.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      setMode(getMode() === 'collapsed' ? 'normal' : 'collapsed');
    });
    document.body.appendChild(b);
    return b;
  }

  // ---------- 窄条模式：自绘竖栏（平台名 + ☰ + 账号小卡竖排） ----------
  function ensureNarrowCol() {
    var col = document.getElementById('yc-narrow-col');
    if (col) return col;
    col = document.createElement('div');
    col.id = 'yc-narrow-col';
    var head = document.createElement('div');
    head.className = 'yc-narrow-head';
    var nm = document.createElement('span');
    nm.className = 'yc-narrow-name';
    head.appendChild(nm);
    var tg = document.createElement('div');
    tg.className = 'yc-narrow-toggle';
    tg.textContent = '\u2630';
    tg.title = L('展开会话面板');
    tg.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      setMode('normal');
    });
    head.appendChild(tg);
    col.appendChild(head);
    var cards = document.createElement('div');
    cards.className = 'yc-narrow-cards';
    col.appendChild(cards);
    document.body.appendChild(col);
    return col;
  }

  var lastNarrowSig = '';
  function refreshNarrowCards(host, side) {
    var cards = side.querySelectorAll('.sess-acc-card');
    if (!cards.length) cards = side.querySelectorAll('.acc-card, [class*="acc-card"]');
    var sig = '';
    var infos = [];
    for (var i = 0; i < cards.length; i++) {
      var c = cards[i];
      var img = c.querySelector('img.sess-acc-avatar-img, img[class*="avatar"], img');
      var name = c.querySelector('[class*="sess-acc-name"], .acc-name, [class*="acc-name"]');
      var nm = name ? (name.textContent || '').trim() : '';
      var src = img ? (img.getAttribute('src') || '') : '';
      if (!nm && !src) continue;
      infos.push({ src: src, name: nm, card: c });
      sig += src + '|' + nm + ';';
    }
    if (sig === lastNarrowSig) return;
    lastNarrowSig = sig;
    var olds = host.querySelectorAll('.yc-narrow-card');
    for (var j = 0; j < olds.length; j++) olds[j].remove();
    infos.forEach(function (info) {
      var card = document.createElement('div');
      card.className = 'yc-narrow-card';
      card.title = info.name || L('账号');
      if (info.src) {
        var im = document.createElement('img');
        im.src = info.src;
        im.onerror = function () { im.style.visibility = 'hidden'; };
        card.appendChild(im);
      } else {
        var ph = document.createElement('div');
        ph.className = 'yc-mini-ph';
        ph.textContent = (info.name || '?').charAt(0).toUpperCase();
        card.appendChild(ph);
      }
      if (info.name) {
        var sp = document.createElement('span');
        sp.textContent = info.name;
        card.appendChild(sp);
      }
      card.addEventListener('click', function (e) {
        e.preventDefault(); e.stopPropagation();
        try { info.card.click(); } catch (e2) {} // 选中该账号，保持窄条
      });
      host.appendChild(card);
    });
  }

  // 布局心跳
  function layout() {
    var side = sideEl();
    var collapsed = isCollapsed();
    var btn = document.getElementById(BTN_ID);
    var bar = document.getElementById(BAR_ID);

    // 全局折叠按钮：左侧图标栏存在就显示（YIFAF 同款位置，所有平台一致）
    var railBtn = ensureRailBtn();
    var railRight = 0;
    if (side) {
      railRight = side.getBoundingClientRect().left;
    } else {
      try {
        var logo = document.querySelector('.rail-logo-circle');
        if (logo) railRight = logo.getBoundingClientRect().right + 12;
      } catch (e) {}
    }
    if (side && railRight > 30) {
      var mode = getMode();
      railBtn.style.bottom = '10px';
      if (mode === 'normal') {
        // 展开态：带字按钮（齿轮右侧）
        railBtn.style.display = 'flex';
        railBtn.classList.remove('yc-icon-only');
        railBtn.textContent = L('\u2630 ') + L('会话置于顶部');
        railBtn.title = L('会话置于顶部');
        railBtn.style.left = Math.round(railRight + 24) + 'px';
      } else if (mode === 'narrow') {
        // 窄条态：小方块，居中在窄条正下方（YIFAF 同款）
        railBtn.style.display = 'flex';
        railBtn.classList.add('yc-icon-only');
        railBtn.textContent = '\u2630';
        railBtn.title = L('展开会话面板');
        railBtn.style.left = Math.round(railRight + 16) + 'px';
      } else {
        // 收起态：隐藏左下角小方块（会浮在网页版列表上很别扭；顶栏右侧已有「展开全部/置于左侧」）
        railBtn.style.display = 'none';
      }
    } else {
      railBtn.style.display = 'none';
    }

    // Chrome 平台首屏：视图默认是 about:blank（地址栏留空），自动打开首页，
    // 避免看起来像白屏。每个 webview 只做一次，否则每轮心跳都会重新加载。
    try {
      var cwv = document.querySelector('webview[data-t="platform-webview-el-chrome"]');
      if (cwv && !realSrcMap.has(cwv) && !chromeBooted.has(cwv)) {
        var csrc = cwv.getAttribute('src');
        if (!csrc || csrc === 'about:blank' || csrc === '') {
          chromeBooted.add(cwv);
          cwv.loadURL('https://www.google.com/');
        }
      }
    } catch (e) {}

    // 面板不存在（首页/登录页）：其它控件隐藏
    if (!side) {
      if (btn) btn.style.display = 'none';
      if (bar) bar.style.display = 'none';
      try { document.documentElement.style.setProperty('--yc-bar-h', '0px'); } catch (eBar) {}
      return;
    }
    ensureBar();
    bar = document.getElementById(BAR_ID);
    var chipsHost = bar.querySelector('.yc-chips');

    if (collapsed) {
      if (btn) btn.style.display = 'none';
      var ncol = document.getElementById('yc-narrow-col');
      if (ncol) ncol.style.display = 'none';
      // 顶栏高度 = 主区顶边（与原顶栏对齐），取不到就用 56px
      var topH = 56;
      try {
        var main = document.querySelector('.sess-main') || side.nextElementSibling;
        if (main) {
          var mt = main.getBoundingClientRect().top;
          if (mt > 20 && mt < 140) topH = Math.round(mt);
        }
      } catch (e) {}
      var r = side.getBoundingClientRect();
      bar.style.display = 'flex';
      bar.style.left = Math.max(0, Math.round(r.left)) + 'px';
      bar.style.right = '0px';
      // 高度交给内容撑开（不再写死），保证头像+名字完整显示不被裁切
      bar.style.height = 'auto';
      bar.style.minHeight = Math.max(topH, 58) + 'px';
      // 把主区往下推，让网页内容正好从顶栏下沿开始：
      // 主区自身顶部离窗口顶还有 topH（标题栏等），所以 padding 只需要补差值，
      // 否则会多出一条灰色空带（之前就是多推了一段）。
      // 再额外留 8px 呼吸位，内容不贴顶栏边（用户 2026-10-31 要求）
      try {
        var BAR_GAP = 8;
        var barH = bar.offsetHeight || Math.max(topH, 58);
        var padH = Math.max(0, barH - Math.max(0, topH)) + BAR_GAP;
        document.documentElement.style.setProperty('--yc-bar-h', padH + 'px');
      } catch (eBar) {}
      refreshChips(chipsHost, side);
    } else if (getMode() === 'narrow') {
      try { document.documentElement.style.setProperty('--yc-bar-h', '0px'); } catch (eBar) {}
      // 窄条：自绘竖栏覆盖在 64px 面板位置
      bar.style.display = 'none';
      if (btn) btn.style.display = 'none';
      var col = ensureNarrowCol();
      var r3 = side.getBoundingClientRect();
      col.style.display = 'flex';
      col.style.left = Math.round(r3.left) + 'px';
      col.style.top = Math.round(r3.top) + 'px';
      col.style.height = Math.max(200, Math.round(r3.height) - 52) + 'px'; // 底部留出小方块按钮的空间
      try {
        var pn = side.querySelector('.sess-platform-name');
        var nmEl = col.querySelector('.yc-narrow-name');
        nmEl.textContent = pn ? pn.textContent : '';
        nmEl.title = nmEl.textContent;
      } catch (e) {}
      refreshNarrowCards(col.querySelector('.yc-narrow-cards'), side);
    } else {
      bar.style.display = 'none';
      try { document.documentElement.style.setProperty('--yc-bar-h', '0px'); } catch (eBar) {}
      var ncol2 = document.getElementById('yc-narrow-col');
      if (ncol2) ncol2.style.display = 'none';
      ensureHeaderBtn(side);
      var hb = document.getElementById(HEAD_BTN_ID);
      if (hb) hb.title = L('收起为窄条');
      if (btn) {
        var r2 = side.getBoundingClientRect();
        if (r2.width) {
          btn.style.display = 'flex';
          btn.style.left = Math.round(r2.right - 1) + 'px';
          btn.style.top = Math.round(r2.top + r2.height / 2 - 24) + 'px';
          btn.textContent = getMode() === 'narrow' ? '\u203a' : '\u2039'; // › / ‹
        } else {
          btn.style.display = 'none';
        }
      }
    }
  }

  function boot() {
    log('boot ok, readyState=' + document.readyState);
  }

  // —— 会话面板三态收起（2026-10-31 版整套找回）：全宽 ⇄ 窄条 ⇄ 通栏顶栏。
  //     功能键：左侧图标栏底部「☰ 会话置于顶部」、面板标题行 ☰、面板右缘 ‹、
  //     收起态顶栏右侧「置于左侧 / 展开全部」；Ctrl/Cmd+B 同效。
  function bootSide() {
    if (!sideEl()) { setTimeout(bootSide, 500); return; }
    log('side panel found, bootSide ok');
    ensureButton();
    try { localStorage.setItem(STORAGE_KEY, 'normal'); } catch (e) {}   // 启动默认展开（旧版同款）
    layout();
    window.addEventListener('resize', layout);
    setInterval(layout, 800);
    window.addEventListener('keydown', function (e) {
      try {
        if (!e || e.altKey || e.shiftKey) return;
        if (IS_MAC ? (!e.metaKey || e.ctrlKey) : (!e.ctrlKey || e.metaKey)) return;
        if (String(e.key).toLowerCase() !== 'b') return;
        e.preventDefault();
        setMode(getMode() === 'collapsed' ? 'normal' : 'collapsed');
      } catch (e2) {}
    });
  }

  // —— 左侧栏「设置」齿轮：点一下开、再点一下关（退回进来之前那个页面）
  //     应用自己的 onClick 只会 `view=settings`，压根没有 toggle；这里在捕获阶段拦一次。
  var lastViewRoute = 'home';
  function bindSettingsToggle() {
    if (window.__ycSettingsBound) return;
    window.__ycSettingsBound = true;
    document.addEventListener('click', function (e) {
      try {
        var t = e.target;
        while (t && t !== document && !(t.getAttribute && t.getAttribute('data-t') === 'rail-settings')) t = t.parentNode;
        if (!t || t === document) return;
        if (!t.classList.contains('active')) {
          // 还没进设置：记住当前页，等下次再点齿轮时退回来
          var act = document.querySelector('.rail-item.active[data-t^="rail-"]');
          if (act && act !== t) {
            var k = (act.getAttribute('data-t') || '').replace('rail-', '');
            if (k && k !== 'settings') lastViewRoute = k;
          }
          return; // 交给应用正常打开设置
        }
        // 已经在设置页 → 拦掉应用的跳转，回到上一个视图
        e.preventDefault();
        e.stopPropagation();
        var target = lastViewRoute || 'home';
        if (typeof window.__scrmNav === 'function') {
          window.__scrmNav(target);
        } else {
          var back = document.querySelector('[data-t="rail-' + target + '"]');
          if (back) back.click();
        }
      } catch (err) {}
    }, true);
  }
  function markSettingsTitle() {
    try {
      var el = document.querySelector('[data-t="rail-settings"]');
      if (!el || el.getAttribute('data-yc-title') === '1') return;
      el.setAttribute('data-yc-title', '1');
      el.setAttribute('title', L('设置（再点一次关闭）'));
    } catch (e) {}
  }
  bindSettingsToggle();
  bindLogoutCount();

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { boot(); bootSide(); });
  } else {
    boot(); bootSide();
  }

  // 主页心跳：与应用是否加载了会话面板无关，独立补卡片/提示/右栏绑定
  // 窗口在后台时降到 5 秒一拍（backgroundThrottling=no 已关掉系统节流，否则等于一直 1s 全量跑）
  var dashBeat = 0;
  setInterval(function () {
    dashBeat++;
    if (document.hidden && dashBeat % 5 !== 0) return;
    dashTick();
  }, 1000);
  dashTick();

  // —— 设置页退出入口（2026-11-20 用户要）：第一版做成右上角悬浮钮，用户嫌像贴上去的；
  // 改版：不用悬浮钮，在设置左侧菜单末尾加一项同款样式的「← 返回主页」，点击＝点左侧栏首页。
  function ensureSettingsClose() {
    try {
      var old = document.getElementById('ycSetClose');
      if (old && old.parentNode) old.parentNode.removeChild(old);
      var list = document.querySelector('.settings-menu-list');
      var back = document.getElementById('ycSetBack');
      if (!list) { if (back && back.parentNode) back.parentNode.removeChild(back); return; }
      if (back && back.parentNode === list) return;
      if (back && back.parentNode) back.parentNode.removeChild(back);
      back = document.createElement('div');
      back.id = 'ycSetBack';
      back.className = 'settings-menu-item';
      back.style.marginTop = '10px';
      back.innerHTML = '<span class="settings-menu-icon" style="font-size:15px;line-height:1">←</span><span>返回主页</span>';
      back.addEventListener('click', function () {
        var home = document.querySelector('.rail-item[data-t="rail-home"]');
        if (home) home.click();
      });
      list.appendChild(back);
    } catch (e) {}
  }
  setInterval(ensureSettingsClose, 1000);
  ensureSettingsClose();

  // —— 设置页「文本转语音」音色选择（3.9.7 落地、3.9.8 按条目分模式＋自定义音色）——
  // 应用原版只选 Key、音色写死 alloy。3.9.7 落地：①Key/音色双标签；
  // ②音色下拉分组（预置音色＋我的声音）；③试听钮；④「当前：…」小字。
  // 3.9.8（用户定版：软件不绑死一家接口、不做克隆功能，只做自定义）：
  // 下拉内容随当前合成条目切换——
  //   · ElevenLabs 条目（按地址 api.elevenlabs.io 识别）：「我的音色」放
  //     用户填入的克隆声（任何平台克隆的 voice_id＋自起名），「预置音色」
  //     放 ElevenLabs 官方 8 个；另有「自定义音色…」就地展开填写。
  //   · OpenAI 体系条目：11 个预置音色＋「我的声音」组（自定义音色同上，
  //     值原样透传给端点，中转站自家音色 id 也能填）。
  //   · MiMo 条目：MiMo 名单（与聊天面板一致）。
  // 自定义音色存 cq.ttsCustomVoices（[{id, name}]，随备份走）；选择仍存
  // cq.ttsVoice，全局生效（设置页生成、试听、聊天面板三处同读）。
  var TTS_VOICE_OPTS = [
    ['alloy', '中性·平衡'], ['ash', '男声·温和'], ['ballad', '男声·抒情'],
    ['coral', '女声·亲切'], ['echo', '男声·清晰'], ['fable', '男声·故事感'],
    ['nova', '女声·活力'], ['onyx', '男声·低沉'], ['sage', '女声·沉稳'],
    ['shimmer', '女声·明亮'], ['verse', '男声·朗诵']
  ];
  var EL_VOICE_OPTS = [
    ['21m00Tcm4TlvDq8ikWAM', 'Rachel', '女声·旁白'], ['pNInz6obpgDQGcFmaJgB', 'Adam', '男声·沉稳'],
    ['EXAVITQu4vr4xnSDxMaL', 'Bella', '女声·明亮'], ['ErXwobaYiN019PkySvjV', 'Antoni', '男声·温和'],
    ['MF3mGyEYCl7XYWbV9V6O', 'Elli', '女声·年轻'], ['TxGEqnHWrfWFTfGW9XjX', 'Josh', '男声·年轻'],
    ['VR6AewLTigWG4xSOukaG', 'Arnold', '男声·磁性'], ['yoZ06aMxZJJ28mfd3POQ', 'Sam', '男声·美式']
  ];
  var MIMO_VOICE_OPTS = ['茉莉', '冰糖', 'Mia', 'Chloe', '苏打', '白桦', 'Milo', 'Dean'];
  function ycTtsVoiceStored() {
    try { var v = JSON.parse(localStorage.getItem('cq') || '{}').ttsVoice; return v ? String(v) : ''; } catch (e) { return ''; }
  }
  function ycSetTtsVoice(v) {
    try { var cq = {}; try { cq = JSON.parse(localStorage.getItem('cq') || '{}'); } catch (e) {} cq.ttsVoice = v; localStorage.setItem('cq', JSON.stringify(cq)); } catch (e) {}
  }
  function ycTtsCustoms() {
    try { var a = JSON.parse(localStorage.getItem('cq') || '{}').ttsCustomVoices; return Array.isArray(a) ? a.filter(function (x) { return x && x.id; }) : []; } catch (e) { return []; }
  }
  function ycSetTtsCustoms(a) {
    try { var cq = {}; try { cq = JSON.parse(localStorage.getItem('cq') || '{}'); } catch (e) {} cq.ttsCustomVoices = a; localStorage.setItem('cq', JSON.stringify(cq)); } catch (e) {}
  }
  function ycTtsEntryMode(entry) {
    if (!entry) return 'openai';
    try { if (new URL(String(entry.baseUrl || '')).hostname.toLowerCase() === 'api.elevenlabs.io') return 'elevenlabs'; } catch (e) {}
    if (/mimo/i.test(String(entry.ttsModel || entry.model || ''))) return 'mimo';
    return 'openai';
  }
  function ycTtsSelectedEntry() {
    try {
      var id = '';
      try { id = JSON.parse(localStorage.getItem('cq') || '{}').tts || ''; } catch (e) {}
      var list = apiKeyList();
      for (var i = 0; i < list.length; i++) if (list[i] && list[i].id === id) return list[i];
    } catch (e) {}
    return ttsEntry();
  }
  function ycCustomLabel(c) {
    var id = String(c.id || '');
    return String(c.name || id) + ' · ' + (id.length > 10 ? id.slice(0, 6) + '…' : id);
  }
  var ycAuditionBusy = false;
  function ycTtsAudition() {
    if (ycAuditionBusy) return;
    var api = llmApi();
    var entry = ycTtsSelectedEntry();
    if (!api || typeof api.llmTts !== 'function' || !entry) {
      toast('🔑 ' + L('还没配语音合成'), true);
      return;
    }
    ycAuditionBusy = true;
    var sample = curLang() === 'en' ? 'Hello, this is a YiChat text-to-speech test.' : '你好，这是译聊 YiChat 的语音合成测试。';
    Promise.resolve(api.llmTts(entry, sample, ycTtsVoiceStored() || 'alloy')).then(function (r) {
      ycAuditionBusy = false;
      if (r && r.ok && r.audioBase64) {
        try { new Audio('data:' + (r.mime || 'audio/mpeg') + ';base64,' + r.audioBase64).play().catch(function () {}); } catch (e) {}
      } else {
        toast('❌ ' + ((r && (r.text || r.message)) || L('语音合成失败')), true);
      }
    }).catch(function () { ycAuditionBusy = false; });
  }
  // —— 自定义音色编辑行（就地展开，不弹窗）：填 voice_id＋名字，保存即用 ——
  var ycCustomEditing = null; // 正在编辑的自定义 id；''=新建；null=未打开
  function ycCloseCustomEditor() {
    ycCustomEditing = null;
    var ed = document.getElementById('yc-tts-custom');
    if (ed) ed.style.display = 'none';
  }
  function ycOpenCustomEditor(editId) {
    var panel = document.querySelector('[data-t="tts-key-select"]');
    panel = panel && panel.parentElement && panel.parentElement.parentElement;
    var ed = document.getElementById('yc-tts-custom');
    if (!panel || !ed) return;
    var c = null;
    ycTtsCustoms().forEach(function (x) { if (String(x.id) === String(editId || '')) c = x; });
    ycCustomEditing = c ? String(c.id) : '';
    document.getElementById('yc-tts-cid').value = c ? String(c.id) : '';
    document.getElementById('yc-tts-cname').value = c ? String(c.name || '') : '';
    document.getElementById('yc-tts-cdel').style.display = c ? '' : 'none';
    ed.style.display = 'flex';
  }
  function ycEnsureCustomEditor(panel, row) {
    var ed = document.getElementById('yc-tts-custom');
    if (ed && ed.parentElement === panel) return ed;
    if (ed && ed.parentNode) ed.parentNode.removeChild(ed);
    ed = document.createElement('div');
    ed.id = 'yc-tts-custom';
    ed.style.cssText = 'display:none;gap:8px;align-items:center;margin:2px 0 8px;flex-wrap:wrap;';
    ed.innerHTML =
      '<input id="yc-tts-cid" type="text" style="flex:2;min-width:220px;height:32px;border:1px solid #d9d9d9;border-radius:6px;padding:0 10px;font-size:13.5px;" />' +
      '<input id="yc-tts-cname" type="text" style="flex:1;min-width:110px;height:32px;border:1px solid #d9d9d9;border-radius:6px;padding:0 10px;font-size:13.5px;" />' +
      '<button id="yc-tts-csave" type="button" style="height:32px;border:none;border-radius:6px;padding:0 16px;font-size:13.5px;background:#1677ff;color:#fff;cursor:pointer;"></button>' +
      '<button id="yc-tts-ccancel" type="button" style="height:32px;border:1px solid #d9d9d9;border-radius:6px;padding:0 14px;font-size:13.5px;background:#fff;color:rgba(0,0,0,.88);cursor:pointer;"></button>' +
      '<button id="yc-tts-cdel" type="button" style="height:32px;border:1px solid #ffccc7;border-radius:6px;padding:0 14px;font-size:13.5px;background:#fff;color:#cf1322;cursor:pointer;display:none;"></button>';
    panel.insertBefore(ed, row.nextSibling);
    document.getElementById('yc-tts-cid').placeholder = L('粘贴 voice_id（如在 ElevenLabs 克隆页复制）');
    document.getElementById('yc-tts-cname').placeholder = L('起个名（如 Ivy）');
    document.getElementById('yc-tts-csave').textContent = L('保存');
    document.getElementById('yc-tts-ccancel').textContent = L('取消');
    document.getElementById('yc-tts-cdel').textContent = L('删除');
    document.getElementById('yc-tts-csave').addEventListener('click', function () {
      var id = document.getElementById('yc-tts-cid').value.trim();
      var name = document.getElementById('yc-tts-cname').value.trim();
      if (id.length < 6) { toast('⚠️ ' + L('voice_id 太短，检查一下有没有粘全'), true); return; }
      var list = ycTtsCustoms().filter(function (x) { return String(x.id) !== String(ycCustomEditing) && String(x.id) !== id; });
      list.push({ id: id, name: name || id });
      ycSetTtsCustoms(list);
      ycSetTtsVoice(id);
      ycCloseCustomEditor();
    });
    document.getElementById('yc-tts-ccancel').addEventListener('click', ycCloseCustomEditor);
    document.getElementById('yc-tts-cdel').addEventListener('click', function () {
      var list = ycTtsCustoms().filter(function (x) { return String(x.id) !== String(ycCustomEditing); });
      ycSetTtsCustoms(list);
      if (ycTtsVoiceStored() === String(ycCustomEditing)) ycSetTtsVoice('');
      ycCloseCustomEditor();
    });
    return ed;
  }
  function ensureTtsVoice() {
    try {
      var keySel = document.querySelector('[data-t="tts-key-select"]');
      var sel = document.getElementById('yc-tts-voice');
      if (!keySel || !keySel.parentElement) {
        ['yc-tts-voice', 'yc-tts-key-lab', 'yc-tts-voice-lab', 'yc-tts-audition', 'yc-tts-cur', 'yc-tts-custom', 'yc-tts-manage'].forEach(function (id) {
          var n = document.getElementById(id);
          if (n && n.parentNode) n.parentNode.removeChild(n);
        });
        ycCustomEditing = null;
        return;
      }
      var row = keySel.parentElement;
      var lang = curLang();
      row.style.position = 'relative';
      row.style.paddingTop = '22px';
      var panel = row.parentElement;
      if (panel) {
        var sub = panel.querySelector('.set-sub-title');
        if (sub) { sub.style.borderTop = '1px solid rgba(0,0,0,.08)'; sub.style.paddingTop = '18px'; }
      }
      function mkLabel(id, text) {
        var lab = document.getElementById(id);
        if (!lab) {
          lab = document.createElement('span');
          lab.id = id;
          lab.style.cssText = 'position:absolute;top:0;font-size:12.5px;color:rgba(0,0,0,.65);white-space:nowrap;pointer-events:none;';
          row.appendChild(lab);
        }
        if (lab.textContent !== text) lab.textContent = text;
        return lab;
      }
      var keyLab = mkLabel('yc-tts-key-lab', L('合成 Key'));
      keyLab.style.left = keySel.offsetLeft + 'px';
      // —— 音色 select：内容随条目模式＋自定义清单签名变化时重建 ——
      var entry = null;
      try { entry = ycTtsSelectedEntry(); } catch (e) {}
      var mode = ycTtsEntryMode(entry);
      var customs = ycTtsCustoms();
      var sig = mode + '|' + lang + '|' + customs.map(function (c) { return c.id; }).join(',');
      if (!sel || sel.parentElement !== row || sel.getAttribute('data-sig') !== sig) {
        if (sel && sel.parentNode) sel.parentNode.removeChild(sel);
        sel = document.createElement('select');
        sel.id = 'yc-tts-voice';
        sel.className = 'yc-tts-voice-sel';
        sel.setAttribute('data-sig', sig);
        sel.title = L('音色');
        sel.style.cssText = 'height:32px;border:1px solid #d9d9d9;border-radius:6px;padding:0 8px;font-size:14px;background:#fff;color:rgba(0,0,0,.88);max-width:240px;flex:none;';
        function addCustomGroup(gLabel) {
          var g = document.createElement('optgroup');
          g.label = L(gLabel);
          customs.forEach(function (c) {
            var op = document.createElement('option');
            op.value = String(c.id);
            op.textContent = ycCustomLabel(c);
            g.appendChild(op);
          });
          var add = document.createElement('option');
          add.value = '__custom__';
          add.textContent = L('＋ 自定义音色…');
          g.appendChild(add);
          sel.appendChild(g);
        }
        if (mode === 'mimo') {
          MIMO_VOICE_OPTS.forEach(function (v) {
            var op = document.createElement('option');
            op.value = v; op.textContent = v;
            sel.appendChild(op);
          });
        } else if (mode === 'elevenlabs') {
          addCustomGroup('我的音色');
          var gEl = document.createElement('optgroup');
          gEl.label = L('预置音色');
          EL_VOICE_OPTS.forEach(function (p) {
            var op = document.createElement('option');
            op.value = p[0];
            op.textContent = p[1] + ' · ' + L(p[2]);
            gEl.appendChild(op);
          });
          sel.appendChild(gEl);
        } else {
          var g1 = document.createElement('optgroup');
          g1.label = L('预置音色');
          TTS_VOICE_OPTS.forEach(function (pair) {
            var op = document.createElement('option');
            op.value = pair[0];
            op.textContent = L(pair[1]) + ' · ' + pair[0];
            g1.appendChild(op);
          });
          sel.appendChild(g1);
          addCustomGroup('我的声音');
        }
        sel.addEventListener('change', function () {
          if (sel.value === '__custom__') {
            sel.value = ycTtsVoiceStored() || (mode === 'elevenlabs' ? EL_VOICE_OPTS[0][0] : mode === 'mimo' ? '茉莉' : 'alloy');
            ycOpenCustomEditor('');
            return;
          }
          ycSetTtsVoice(sel.value);
        });
        row.insertBefore(sel, keySel.nextSibling);
        var want = ycTtsVoiceStored();
        var has = false;
        for (var i = 0; i < sel.options.length; i++) if (sel.options[i].value === want) { has = true; break; }
        sel.value = has ? want : (mode === 'elevenlabs' ? (customs.length ? String(customs[0].id) : EL_VOICE_OPTS[0][0]) : mode === 'mimo' ? '茉莉' : 'alloy');
      }
      var cur = ycTtsVoiceStored();
      if (cur && sel.value !== cur && document.activeElement !== sel && ycCustomEditing === null) {
        for (var j = 0; j < sel.options.length; j++) if (sel.options[j].value === cur) { sel.value = cur; break; }
      }
      var voiceLab = mkLabel('yc-tts-voice-lab', L('音色'));
      voiceLab.style.left = sel.offsetLeft + 'px';
      // —— 试听钮＋管理钮：放在「生成语音」之后 ——
      var genBtn = row.querySelector('[data-t="tts-generate"]');
      var aud = document.getElementById('yc-tts-audition');
      if (genBtn && (!aud || aud.parentElement !== row)) {
        if (aud && aud.parentNode) aud.parentNode.removeChild(aud);
        aud = document.createElement('button');
        aud.id = 'yc-tts-audition';
        aud.type = 'button';
        aud.textContent = L('试听这个音色');
        aud.style.cssText = 'height:32px;border:1px solid #d9d9d9;border-radius:6px;padding:0 14px;font-size:14px;background:#fff;color:rgba(0,0,0,.88);cursor:pointer;flex:none;';
        aud.addEventListener('click', ycTtsAudition);
        row.insertBefore(aud, genBtn.nextSibling);
      }
      var man = document.getElementById('yc-tts-manage');
      if (aud && customs.length && mode !== 'mimo' && (!man || man.parentElement !== row)) {
        if (man && man.parentNode) man.parentNode.removeChild(man);
        man = document.createElement('button');
        man.id = 'yc-tts-manage';
        man.type = 'button';
        man.textContent = L('管理音色');
        man.style.cssText = 'height:32px;border:1px solid #d9d9d9;border-radius:6px;padding:0 14px;font-size:14px;background:#fff;color:rgba(0,0,0,.88);cursor:pointer;flex:none;';
        man.addEventListener('click', function () {
          var curId = ycTtsVoiceStored();
          var target = '';
          ycTtsCustoms().forEach(function (c) { if (String(c.id) === curId) target = curId; });
          if (!target && ycTtsCustoms().length) target = String(ycTtsCustoms()[0].id);
          ycOpenCustomEditor(target);
        });
        row.insertBefore(man, aud.nextSibling);
      }
      if (man && (!customs.length || mode === 'mimo')) { man.parentNode && man.parentNode.removeChild(man); }
      // —— 自定义编辑行 ——
      if (panel) ycEnsureCustomEditor(panel, row);
      // —— 当前组合小字：行后一行 ——
      var curLine = document.getElementById('yc-tts-cur');
      if (!curLine || curLine.parentElement !== panel) {
        if (curLine && curLine.parentNode) curLine.parentNode.removeChild(curLine);
        curLine = document.createElement('div');
        curLine.id = 'yc-tts-cur';
        curLine.style.cssText = 'font-size:12px;color:rgba(0,0,0,.45);margin:2px 0 6px;';
        panel.insertBefore(curLine, row.nextSibling);
      }
      var keyName = (entry && entry.name) || '';
      var voiceText = '';
      if (sel.selectedIndex >= 0) voiceText = sel.options[sel.selectedIndex].textContent;
      var curText = L('当前') + (lang === 'en' ? ': ' : '：') + keyName + (keyName ? ' · ' : '') + voiceText;
      if (curLine.textContent !== curText) curLine.textContent = curText;
    } catch (e) {}
  }
  setInterval(ensureTtsVoice, 1000);
  ensureTtsVoice();
// —— Ctrl+K 命令面板（2026-11-02）：平台 / 快捷入口 / 未读会话 / 话术（面板在 DOM 时）——
  var palState = { items: [], active: 0 };
  function palCollect(q) {
    q = String(q || '').trim().toLowerCase();
    var out = [];
    function hit(txt) { return !q || String(txt || '').toLowerCase().indexOf(q) >= 0; }
    if (!q || hit('ai') || hit('帮写') || hit('compose')) out.push({ g: L('工具'), t: L('AI 帮写'), s: curLang() === 'en' ? 'Draft a reply from a Chinese brief' : '用中文梗概生成外语回复', run: function () { aiOpen(); } });
    var plats = railPlatforms();
    for (var i = 0; i < plats.length; i++) (function (p) {
      if (hit(p.name) || hit(p.key)) out.push({ g: L('平台'), t: p.name, s: p.key, svg: p.svg, run: function () { gotoPlatform(p.key); } });
    })(plats[i]);
    for (var j = 0; j < QUICK_DEFS.length; j++) (function (d) {
      if (hit(d.t) || hit(L(d.t)) || hit(d.k)) out.push({ g: L('快捷入口'), t: L(d.t), s: L(d.s), run: function () { clickQuick(d.k); } });
    })(QUICK_DEFS[j]);
    var un = collectUnread();
    for (var u = 0; u < un.items.length; u++) (function (it) {
      if (hit(it.name)) out.push({ g: L('未读会话'), t: it.name, s: it.platform + ' · ' + it.n, badge: it.n, run: function () { gotoPlatform(it.platform); } });
    })(un.items[u]);
    try {
      var panel = document.querySelector('.sess-slide > .set-panel');
      if (panel) {
        var btns = panel.querySelectorAll('button');
        var seenPh = {};
        for (var b = 0; b < btns.length; b++) {
          if (String(btns[b].textContent || '').trim() !== '删除') continue;
          var row = btns[b].parentNode;
          if (!row) continue;
          var text = phraseTextOf(row);
          if (!text || seenPh[text] || !hit(text)) continue;
          seenPh[text] = 1;
          (function (tx) {
            out.push({ g: L('话术库'), t: tx.length > 42 ? tx.slice(0, 42) + '…' : tx, s: L('只放进输入框，不发送'), run: function () { phraseAction('insert', tx, document.createElement('button')); } });
          })(text);
        }
      }
    } catch (e) {}
    return out.slice(0, 30);
  }
  function palClose() {
    var m = document.getElementById('yc-pal-mask');
    if (m && m.parentNode) m.parentNode.removeChild(m);
  }
  function palRun(idx) {
    var it = palState.items[idx];
    palClose();
    if (it) { try { it.run(); } catch (e) {} }
  }
  function palRender(listEl, q) {
    palState.items = palCollect(q);
    palState.active = 0;
    listEl.innerHTML = '';
    var lastG = null;
    palState.items.forEach(function (it, idx) {
      if (it.g !== lastG) { lastG = it.g; listEl.appendChild(mkEl('div', 'yc-pal-g', it.g)); }
      var row = mkEl('div', 'yc-pal-row' + (idx === 0 ? ' active' : ''));
      row.setAttribute('data-idx', String(idx));
      var ic = mkEl('span', 'yc-pal-ico');
      if (it.svg) ic.innerHTML = it.svg; else ic.textContent = '›';
      row.appendChild(ic);
      var tx = mkEl('span', 'yc-pal-tx');
      tx.appendChild(mkEl('b', '', it.t));
      if (it.s) tx.appendChild(mkEl('span', '', it.s));
      row.appendChild(tx);
      if (it.badge) row.appendChild(mkEl('i', 'yc3-badge', it.badge > 99 ? '99+' : String(it.badge)));
      row.addEventListener('mousedown', function (e) { e.preventDefault(); palRun(idx); });
      listEl.appendChild(row);
    });
    if (!palState.items.length) listEl.appendChild(mkEl('div', 'yc-pal-empty', L('没有匹配结果')));
  }
  function palOpen() {
    if (document.getElementById('yc-pal-mask')) { palClose(); return; }
    var mask = mkEl('div', '');
    mask.id = 'yc-pal-mask';
    var box = mkEl('div', 'yc-pal');
    var head = mkEl('div', 'yc-pal-head');
    head.appendChild(mkEl('span', 'yc-pal-mag', '⌕'));
    var inp = document.createElement('input');
    inp.className = 'yc-pal-inp';
    inp.type = 'text';
    inp.placeholder = L('搜索平台、会话、话术或设置');
    head.appendChild(inp);
    head.appendChild(mkEl('span', 'yc-pal-esc', 'ESC'));
    box.appendChild(head);
    var list = mkEl('div', 'yc-pal-list');
    box.appendChild(list);
    box.appendChild(mkEl('div', 'yc-pal-foot', curLang() === 'en' ? '↑↓ navigate · ↵ open · Ctrl+K anytime' : '↑↓ 选择 · ↵ 打开 · Ctrl+K 随时呼出'));
    mask.appendChild(box);
    mask.addEventListener('mousedown', function (e) { if (e.target === mask) palClose(); });
    document.body.appendChild(mask);
    palRender(list, '');
    inp.addEventListener('input', function () { palRender(list, inp.value); });
    inp.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        var n = palState.items.length;
        if (!n) return;
        palState.active = (palState.active + (e.key === 'ArrowDown' ? 1 : -1) + n) % n;
        var rows = list.querySelectorAll('.yc-pal-row');
        for (var i = 0; i < rows.length; i++) rows[i].classList.toggle('active', Number(rows[i].getAttribute('data-idx')) === palState.active);
        var act = list.querySelector('.yc-pal-row.active');
        if (act) act.scrollIntoView({ block: 'nearest' });
      } else if (e.key === 'Enter') {
        e.preventDefault();
        palRun(palState.active);
      } else if (e.key === 'Escape') {
        palClose();
      }
    });
    setTimeout(function () { try { inp.focus(); } catch (e) {} }, 30);
  }
  if (!window.__ycPalBound) {
    window.__ycPalBound = true;
    window.addEventListener('keydown', function (e) {
      try {
        if ((e.ctrlKey || e.metaKey) && !e.altKey && String(e.key || '').toLowerCase() === 'k') {
          e.preventDefault();
          palOpen();
        }
      } catch (err) {}
    }, true);
  }
})();
