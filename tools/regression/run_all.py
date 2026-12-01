#!/usr/bin/env python3
# YiChat 发布前回归门（2026-11-23，3.9.0 源码固化）
#
# 用法：
#   python run_all.py [dist_dir]
#   dist_dir 省略时用仓库内 src/renderer/dist（源码 dist）；打包后应再对
#   「成品 asar 解出的 dist」跑一遍（打包流程的一部分，不过不发版）。
#
# 覆盖三套仿真（全部断言化，任一失败退出码非 0）：
#   A. overlay 资料抓取九场景（TG/WA × 被动/自动、WA 商家整页 ×2、每号一次标记、隐形罩）
#   B. AI 帮写开关七段序列（点开→点关→点开→双击→✕关→点开→点遮罩关）
#   C. 工作台与数据备份（备份卡、冷启动文案、平台验证徽标、备份收集/恢复全链路）
#
# 依赖：Python + Playwright（含 Chromium）。夹具页在 fixtures/ 下；
# overlay.js / tweak-new.js / app-new.css 每次运行都从仓库源码现拷，保证测的是当前代码。
import json
import os
import shutil
import subprocess
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, '..', '..'))
FIX = os.path.join(HERE, 'fixtures')
DIST = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else os.path.join(REPO, 'src', 'renderer', 'dist')
PORT_FIX, PORT_DIST = 8933, 8941

RESULTS = []


def report(name, ok, detail=''):
    RESULTS.append((name, ok))
    print(('PASS ' if ok else 'FAIL ') + name + ((' | ' + str(detail)[:220]) if detail else ''), flush=True)


def serve(directory, port):
    return subprocess.Popen([sys.executable, '-m', 'http.server', str(port), '--bind', '127.0.0.1'],
                            cwd=directory, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def wait_port(port, tries=40):
    import socket
    for _ in range(tries):
        try:
            with socket.create_connection(('127.0.0.1', port), timeout=0.5):
                return True
        except OSError:
            time.sleep(0.25)
    return False


INIT = """
window.require = function (name) {
  if (name === 'electron') return {
    ipcRenderer: {
      sendToHost: function (ch, payload) { (window.__sent = window.__sent || []).push({ ch: ch, payload: payload }); },
      send: function () {}, on: function () {}, once: function () {},
      removeListener: function () {}, invoke: function () { return Promise.resolve(null); }
    },
    contextBridge: { exposeInMainWorld: function (k, v) { window[k] = v; } }
  };
  throw new Error('unknown module ' + name);
};
"""


def set_plat(pg, plat):
    # 3.9.5 平台键定型：夹具以宿主同款通道（setTransConfig 的 platformKey，
    # bundle 对每个账号 webview 正是这样下发）声明页面所属平台。overlay
    # 由此定型——whatsapp→personal、whatsappbiz→biz——无第二事实源
    # （3.9.4 的页内 localStorage 类型种子已随定型机器一并删除）。
    if plat:
        pg.evaluate("(p) => { if (window.__scrmTransOverlay) window.__scrmTransOverlay.setTransConfig({ platformKey: p }); }", plat)


def suite_overlay(b):
    def scenario(url, wait_s, end_check=None, viewport=None, plat=None):
        pg = b.new_page(viewport=viewport or {'width': 1242, 'height': 864})
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:120]))
        pg.add_init_script(INIT)
        pg.goto(url)
        set_plat(pg, plat)
        deadline = time.time() + wait_s
        sent = []
        while time.time() < deadline:
            pg.wait_for_timeout(700)
            sent = pg.evaluate("() => (window.__sent || []).filter(x => x.ch === 'scrm:profile')")
            if sent and end_check is None:
                break
            if sent and end_check and pg.evaluate(end_check):
                break
        sent = pg.evaluate("() => (window.__sent || []).filter(x => x.ch === 'scrm:profile')")
        state = pg.evaluate(end_check) if end_check else None
        pg.close()
        return sent, state, errs

    def named(sent):
        return [x for x in sent if x.get('payload', {}).get('name')]

    base = f'http://127.0.0.1:{PORT_FIX}'
    sent, _, errs = scenario(base + '/telegram/?open=1', 14)
    report('A1 TG 被动抓取', bool(named(sent)) and not errs, f'sends={len(sent)} errs={errs[:2]}')
    sent, _, errs = scenario(base + '/telegram/?late=1', 45,
                             "() => document.getElementById('settings').style.display === 'none' && document.getElementById('menu').style.display === 'none'")
    report('A2 TG 自动抓取（侧栏延迟 35s 就绪门）', bool(named(sent)) and not errs, f'sends={len(sent)} errs={errs[:2]}')
    sent, _, errs = scenario(base + '/whatsapp/?open=1', 14, plat='whatsapp')
    report('A3 WA 被动抓取', bool(named(sent)) and not errs, f'sends={len(sent)} errs={errs[:2]}')
    sent, _, errs = scenario(base + '/whatsapp/', 45,
                             "() => document.getElementById('wa-panel').style.display === 'none' && (window.__sent || []).some(x => x.ch === 'scrm:profile' && x.payload && x.payload.name)",
                             plat='whatsapp')
    report('A4 WA 自动抓取', bool(named(sent)) and not errs, f'sends={len(sent)} errs={errs[:2]}')
    # A8/A9 商家版整页（仿真 whatsapp-20261127-232552 真机布局：列表列 420 常驻、
    # 整页壳 left=420；旧判据在此布局下误杀，2026-11-27 Mac 实测识别一次未触发）
    # 注意：自动场景的 end_check 必须同时验「已抓到带名字资料」，只验「面板已关」
    # 会在开局（面板本来就是关的）被 avatar-only 发送提前触发收工，自动流程
    # （9 秒才第一次尝试）还没跑就判失败——A9 曾因此假失败、A4 曾因此假通过。
    sent, _, errs = scenario(base + '/whatsapp-biz/?open=1', 14, plat='whatsappbiz')
    report('A8 WA 商家整页被动抓取', bool(named(sent)) and not errs, f'sends={len(sent)} errs={errs[:2]}')
    sent, _, errs = scenario(base + '/whatsapp-biz/', 45,
                             "() => document.getElementById('wa-biz').style.display === 'none' && (window.__sent || []).some(x => x.ch === 'scrm:profile' && x.payload && x.payload.name)",
                             plat='whatsappbiz')
    report('A9 WA 商家整页自动抓取', bool(named(sent)) and not errs, f'sends={len(sent)} errs={errs[:2]}')

    # A10–A12 Windows 宽窗（1529×968）真机布局（快照 whatsapp-20261129-124526 / -2）：
    # 商家整页内容列被拉宽到 1000（旧判据 560–840 摸不到）；个人号打开的是设置主页
    # （页眉只有账号名、无返回钮，照片下方是带图标的菜单行，页内无电话）。
    VP_WIN = {'width': 1529, 'height': 968}
    sent, _, errs = scenario(base + '/whatsapp-win-biz/?open=1', 14, viewport=VP_WIN, plat='whatsappbiz')
    ok10 = any(x.get('payload', {}).get('name') == 'AXPM Services' and x.get('payload', {}).get('phone') for x in sent)
    report('A10 WA 商家整页被动抓取（Windows 宽窗）', ok10 and not errs,
           f'sends={len(sent)} names={[x.get("payload", {}).get("name") for x in sent]} errs={errs[:2]}')
    sent, _, errs = scenario(base + '/whatsapp-win-biz/', 45,
                             "() => document.getElementById('wa-biz').style.display === 'none' && (window.__sent || []).some(x => x.ch === 'scrm:profile' && x.payload && x.payload.name)",
                             viewport=VP_WIN, plat='whatsappbiz')
    ok11 = any(x.get('payload', {}).get('name') == 'AXPM Services' and x.get('payload', {}).get('phone') for x in sent)
    report('A11 WA 商家整页自动抓取（Windows 宽窗）', ok11 and not errs,
           f'sends={len(sent)} names={[x.get("payload", {}).get("name") for x in sent]} errs={errs[:2]}')
    sent, _, errs = scenario(base + '/whatsapp-win-settings/', 45,
                             "() => document.getElementById('wa-settings').style.display === 'none' && (window.__sent || []).some(x => x.ch === 'scrm:profile' && x.payload && x.payload.name)",
                             viewport=VP_WIN, plat='whatsapp')
    ok12 = any(x.get('payload', {}).get('name') == 'Ching' for x in sent)
    report('A12 WA 设置主页自动抓取（Windows）', ok12 and not errs,
           f'sends={len(sent)} names={[x.get("payload", {}).get("name") for x in sent]} errs={errs[:2]}')

    # A13 Windows 设置主页「真机链」复刻（快照 whatsapp-20261129-132636-2）：
    # 面板根 459→458x0 零高套娃→五层 458→listbox→卡片，照片在深度 ~24；
    # 面板内无 img/canvas（快照实据），头像是纯 div 的分层 CSS 背景
    # （渐变叠图、计算值不以 url( 开头）——3.9.0 媒体判据要求 url( 在首位，
    # 对此完全失明：真机日志签名 rail-click 连点 + 只 sent:avatar-only、
    # wa:cloaked 一次未现。A12 的浅链 + 裸 url( 背景测不出这一类。
    sent, _, errs = scenario(base + '/whatsapp-win-settings-real/', 45,
                             "() => document.getElementById('wa-settings').style.display === 'none' && (window.__sent || []).some(x => x.ch === 'scrm:profile' && x.payload && x.payload.name)",
                             viewport=VP_WIN, plat='whatsapp')
    ok13 = any(x.get('payload', {}).get('name') == 'Ching' for x in sent)
    report('A13 WA 设置主页自动抓取（Windows 真机链·分层背景头像）', ok13 and not errs,
           f'sends={len(sent)} names={[x.get("payload", {}).get("name") for x in sent]} errs={errs[:2]}')

    # A5 每号一次标记：抓到后置标记，重载后不再自动打开
    pg = b.new_page(viewport={'width': 1242, 'height': 864})
    errs5 = []
    pg.on('pageerror', lambda e: errs5.append(str(e)[:120]))
    pg.add_init_script(INIT)
    pg.goto(base + '/telegram/')
    sent5 = []
    deadline = time.time() + 30
    while time.time() < deadline:
        pg.wait_for_timeout(700)
        sent5 = pg.evaluate("() => (window.__sent || []).filter(x => x.ch === 'scrm:profile' && x.payload.name)")
        if sent5:
            break
    flag = pg.evaluate("() => localStorage.getItem('yc-self-captured-v1')")
    pg.reload()
    opened_again = False
    deadline = time.time() + 30
    while time.time() < deadline:
        pg.wait_for_timeout(700)
        st = pg.evaluate("() => ({ s: document.getElementById('settings').style.display, m: document.getElementById('menu').style.display, n: (window.__sent || []).filter(x => x.ch === 'scrm:profile').length })")
        if st['s'] == 'block' or st['m'] == 'block' or st['n'] > 0:
            opened_again = True
            break
    report('A5 每号一次标记（抓后置标记、重载不再开）', bool(sent5) and bool(flag) and not opened_again and not errs5,
           f'named={len(sent5)} flag={"SET" if flag else "MISSING"} reopened={opened_again}')
    pg.close()

    # A6 TG 隐形罩：自动抓取全程菜单/设置层不得可见
    pg = b.new_page(viewport={'width': 1242, 'height': 864})
    errs6 = []
    pg.on('pageerror', lambda e: errs6.append(str(e)[:120]))
    pg.add_init_script(INIT)
    pg.goto(base + '/telegram/')
    viol6, sent6 = 0, 0
    deadline = time.time() + 40
    while time.time() < deadline:
        pg.wait_for_timeout(150)
        st = pg.evaluate("""() => {
          var out = { viol: 0, sent: (window.__sent || []).filter(x => x.ch === 'scrm:profile' && x.payload.name).length,
                      cloak: !!document.querySelector('style[data-yc-cloak]') };
          ['menu', 'settings'].forEach(function (id) {
            var el = document.getElementById(id);
            if (el && el.style.display === 'block' && getComputedStyle(el).opacity !== '0') out.viol++;
          });
          return out;
        }""")
        viol6 += st['viol']
        sent6 = st['sent']
        if sent6 and not st['cloak']:
            break
    report('A6 TG 隐形罩', sent6 >= 1 and viol6 == 0 and not errs6, f'named={sent6} violations={viol6}')
    pg.close()

    # A7 WA 隐形罩：面板打开期间必须被罩住
    pg = b.new_page(viewport={'width': 1242, 'height': 864})
    errs7 = []
    pg.on('pageerror', lambda e: errs7.append(str(e)[:120]))
    pg.add_init_script(INIT)
    pg.goto(base + '/whatsapp/')
    set_plat(pg, 'whatsapp')
    viol7, seen7, sent7 = 0, 0, 0
    deadline = time.time() + 40
    while time.time() < deadline:
        pg.wait_for_timeout(120)
        st = pg.evaluate("""() => {
          var p = document.getElementById('wa-panel');
          var open = !!(p && p.style.display !== 'none');
          var cloaked = false;
          if (open) { var n = p; while (n) { if (n.style && n.style.opacity === '0') { cloaked = true; break; } n = n.parentElement; } }
          return { open: open, cloaked: cloaked,
                   sent: (window.__sent || []).filter(x => x.ch === 'scrm:profile').length };
        }""")
        if st['open']:
            seen7 += 1
            if not st['cloaked']:
                viol7 += 1
        sent7 = st['sent']
        if sent7 and seen7 and viol7 == 0 and pg.evaluate("() => document.getElementById('wa-panel').style.display === 'none'"):
            break
    report('A7 WA 隐形罩', seen7 > 0 and viol7 == 0 and sent7 >= 1 and not errs7,
           f'open_samples={seen7} uncloaked={viol7} sends={sent7}')
    pg.close()

    # —— 3.9.3 新增五场景（真机证据：overlay-diag-c26a92c0.log + v=2 快照
    # whatsapp-20261129-143851 / -2，先复现后修复，旧代码必须全数失败）——
    # A14 窄窗（657×779）：个人根部门旧带 [360,620]∩<视口/2 为空集、真链仅 336 宽
    VP_NARROW = {'width': 657, 'height': 779}
    sent, _, errs = scenario(base + '/whatsapp-win-narrow/', 45,
                             "() => document.getElementById('wa-settings').style.display === 'none' && (window.__sent || []).some(x => x.ch === 'scrm:profile' && x.payload && x.payload.name)",
                             viewport=VP_NARROW, plat='whatsapp')
    ok14 = any(x.get('payload', {}).get('name') == 'Ching' for x in sent)
    report('A14 WA 设置主页自动抓取（窄窗 657·根部门）', ok14 and not errs,
           f'sends={len(sent)} names={[x.get("payload", {}).get("name") for x in sent]} errs={errs[:2]}')

    # A15 伪元素头像（1529）：照片自身 bg=none、无后代，图在 ::before 背景里
    sent, _, errs = scenario(base + '/whatsapp-win-settings-pseudo/', 45,
                             "() => document.getElementById('wa-settings').style.display === 'none' && (window.__sent || []).some(x => x.ch === 'scrm:profile' && x.payload && x.payload.name)",
                             viewport=VP_WIN, plat='whatsapp')
    ok15 = any(x.get('payload', {}).get('name') == 'Ching' for x in sent)
    report('A15 WA 设置主页自动抓取（伪元素头像·媒体门）', ok15 and not errs,
           f'sends={len(sent)} names={[x.get("payload", {}).get("name") for x in sent]} errs={errs[:2]}')

    # A16 diag 必达：面板永不匹配 + 第 6 次点击后就绪门翻 false（真机冻结签名）
    pg = b.new_page(viewport=VP_WIN)
    errs16 = []
    pg.on('pageerror', lambda e: errs16.append(str(e)[:120]))
    pg.add_init_script(INIT)
    pg.goto(base + '/whatsapp-diag-freeze/')
    set_plat(pg, 'whatsapp')
    diag16 = ''
    deadline = time.time() + 115
    while time.time() < deadline:
        pg.wait_for_timeout(1000)
        diag16 = pg.evaluate("() => (window.__ycSelfDbg && window.__ycSelfDbg.lastDiag) || ''")
        if diag16:
            break
    steps16 = pg.evaluate("() => (window.__ycSelfDbg ? window.__ycSelfDbg.steps : [])")
    ok16 = 'wa-personal:diag' in diag16 and any(str(s).startswith('wa-personal:diag') for s in steps16)
    report('A16 WA 个人诊断必达（耗尽后就绪门关闭仍留痕）', ok16 and not errs16,
           f'lastDiag={diag16[:130]} errs={errs16[:2]}')
    pg.close()

    # A17 商家标记中毒：v1 标记已置（3.9.0 误抓名置下）→ 旧代码自动流程永不跑；
    # 新代码 WA 标记键升 v2 → 自动重跑一轮、锚定扫描纠正名字并置 v2 标记
    pg = b.new_page(viewport=VP_WIN)
    errs17 = []
    pg.on('pageerror', lambda e: errs17.append(str(e)[:120]))
    pg.add_init_script(INIT)
    pg.add_init_script("try { localStorage.setItem('yc-self-captured-v1', '1'); } catch (e) {}")
    pg.goto(base + '/whatsapp-win-biz/')
    set_plat(pg, 'whatsappbiz')
    ok17, flag17, steps17 = False, None, []
    deadline = time.time() + 55
    while time.time() < deadline:
        pg.wait_for_timeout(800)
        st17 = pg.evaluate("""() => ({
          named: (window.__sent || []).some(x => x.ch === 'scrm:profile' && x.payload && x.payload.name === 'AXPM Services'),
          closed: document.getElementById('wa-biz').style.display === 'none',
          flag: localStorage.getItem('yc-self-captured-v2'),
          steps: window.__ycSelfDbg ? window.__ycSelfDbg.steps : [] })""")
        ok17, flag17, steps17 = st17['named'] and st17['closed'], st17['flag'], st17['steps']
        if ok17 and flag17:
            break
    ok17 = bool(ok17 and flag17) and any(str(s).startswith('wa-biz:scan') for s in steps17)
    report('A17 WA 商家标记中毒自愈（v1 毒标记→v2 重跑纠名）', ok17 and not errs17,
           f'flag2={"SET" if flag17 else "MISSING"} scan_step={any(str(s).startswith("wa-biz:scan") for s in steps17)} errs={errs17[:2]}')
    pg.close()

    # A18 忙锁看门狗：头像 fetch 被路由永久挂起（前两次请求），busy 占死后须被
    # 看门狗清零、自动尝试恢复推进到 try#2（第三次请求起放行小图）
    import base64 as _b64
    png18 = _b64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAgAAAAIAQMAAAD+wSzIAAAABlBMVEX///+/v7+jQ3Y5AAAADklEQVQI12P4AIX8EAgALgAD/aNpbtEAAAAASUVORK5CYII=')
    pg = b.new_page(viewport={'width': 1242, 'height': 864})
    errs18 = []
    pg.on('pageerror', lambda e: errs18.append(str(e)[:120]))
    pg.add_init_script(INIT)
    req18 = {'n': 0}

    def hang18(route):
        req18['n'] += 1
        if req18['n'] <= 2:
            pass  # 永不响应：请求挂起
        else:
            route.fulfill(status=200, content_type='image/png', body=png18)

    pg.route('**/hang.png', hang18)
    pg.goto(base + '/whatsapp-hang/', wait_until='domcontentloaded')  # 挂起的 img 会堵 load 事件，只能等 DOM 就绪
    set_plat(pg, 'whatsapp')
    steps18 = []
    deadline = time.time() + 115
    while time.time() < deadline:
        pg.wait_for_timeout(1000)
        steps18 = pg.evaluate("() => (window.__ycSelfDbg ? window.__ycSelfDbg.steps : [])")
        if 'busy:watchdog-reset' in steps18 and 'try:whatsapp#2' in steps18:
            break
    ok18 = 'busy:watchdog-reset' in steps18 and 'try:whatsapp#2' in steps18
    report('A18 WA 忙锁看门狗（头像转换挂死后自愈）', ok18 and not errs18,
           f'steps_tail={steps18[-5:]} errs={errs18[:2]}')
    pg.close()


def suite_overlay_new(b):
    # —— 3.9.4 新增、3.9.5 改写的场景组：平台键定型＋手填兜底＋结构记录器
    # ＋商家扁平读法 ——
    # 3.9.4 时 A21/A22 验「未指定/选错类型不跑抓取」、A23 验改判；3.9.5
    # 平台键成为唯一事实源后：A21 改验「页内残留旧类型存储不能改判」、
    # A22 改称平台错位、A23 改验「setWaType 已不存在、残留存储改不动
    # 平台键定型」。A25 为 3.9.5 定案场景（扁平读法整链），对 3.9.4 代码
    # 已由独立探针复现 scan n=0 p=0（夹具 whatsappbiz-win-flat）。
    base = f'http://127.0.0.1:{PORT_FIX}'
    VP_WIN = {'width': 1529, 'height': 968}

    def probe(url, wait_s, plat=None, end_check=None, viewport=None):
        pg = b.new_page(viewport=viewport or {'width': 1242, 'height': 864})
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:120]))
        pg.add_init_script(INIT)
        pg.goto(url)
        set_plat(pg, plat)
        deadline = time.time() + wait_s
        while time.time() < deadline:
            pg.wait_for_timeout(700)
            if end_check and pg.evaluate(end_check):
                break
        snap = pg.evaluate("""() => ({
          sent: window.__sent || [],
          steps: (window.__ycSelfDbg ? window.__ycSelfDbg.steps : []),
          dbg: window.__ycSelfDbg || {} })""")
        pg.close()
        return snap, errs

    def named_of(snap):
        return [x for x in snap['sent'] if x.get('ch') == 'scrm:profile' and x.get('payload', {}).get('name')]

    def has_step(snap, prefix):
        return any(str(s).startswith(prefix) for s in snap['steps'])

    # A19 个人模板号：只跑 personal 流程（对方步名零出现）
    snap, errs = probe(base + '/whatsapp-win-settings/', 45, plat='whatsapp',
                       end_check="() => document.getElementById('wa-settings').style.display === 'none' && (window.__sent || []).some(x => x.ch === 'scrm:profile' && x.payload && x.payload.name)",
                       viewport=VP_WIN)
    ok19 = any(x['payload'].get('name') == 'Ching' for x in named_of(snap)) \
        and has_step(snap, 'wa-personal:') and not has_step(snap, 'wa-biz')
    report('A19 平台定型·whatsapp 平台只跑 personal 流程', ok19 and not errs,
           f"steps={snap['steps'][:10]} errs={errs[:2]}")

    # A20 商家模板号：只跑 biz 流程（对方步名零出现）
    snap, errs = probe(base + '/whatsapp-win-biz/', 45, plat='whatsappbiz',
                       end_check="() => document.getElementById('wa-biz').style.display === 'none' && (window.__sent || []).some(x => x.ch === 'scrm:profile' && x.payload && x.payload.name)",
                       viewport=VP_WIN)
    ok20 = any(x['payload'].get('name') == 'AXPM Services' for x in named_of(snap)) \
        and has_step(snap, 'wa-biz:') and not has_step(snap, 'wa-personal')
    report('A20 平台定型·whatsappbiz 平台只跑 biz 流程', ok20 and not errs,
           f"steps={snap['steps'][:10]} errs={errs[:2]}")

    # A21 平台键唯一事实源（页内残留存储）：3.9.4 时代页内 localStorage
    # 'yc-acct-type-v1' 是定型通道之一；3.9.5 已停用——预置它为 'biz'
    # 也不能把 whatsapp 平台的号改判成商家版：商家页上仍只按 personal
    # 尝试（干净失败）、getWaType 恒 'personal'、零 named、零 wa-biz 步
    pg = b.new_page(viewport=VP_WIN)
    errs21 = []
    pg.on('pageerror', lambda e: errs21.append(str(e)[:120]))
    pg.add_init_script(INIT)
    pg.add_init_script("try { localStorage.setItem('yc-acct-type-v1', 'biz'); } catch (e) {}")
    pg.goto(base + '/whatsapp-win-biz/?open=1')
    set_plat(pg, 'whatsapp')
    pg.wait_for_timeout(16000)
    snap21 = pg.evaluate("""() => ({
      sent: window.__sent || [],
      steps: (window.__ycSelfDbg ? window.__ycSelfDbg.steps : []),
      wt: (window.__scrmTransOverlay && window.__scrmTransOverlay.getWaType) ? window.__scrmTransOverlay.getWaType() : '?' })""")
    pg.close()
    named21 = [x for x in snap21['sent'] if x.get('ch') == 'scrm:profile' and x.get('payload', {}).get('name')]
    ok21 = not named21 and snap21['wt'] == 'personal' \
        and not any(str(x).startswith('wa-biz') for x in snap21['steps'])
    report('A21 平台键唯一事实源（页内残留类型存储不能改判）', ok21 and not errs21,
           f"wt={snap21['wt']} named={len(named21)} steps={snap21['steps'][:10]} errs={errs21[:2]}")

    # A22a 平台错位（商家页×whatsapp 平台）：干净失败——不误抓、不跑对方流程
    snap, errs = probe(base + '/whatsapp-win-biz/?open=1', 16, plat='whatsapp', viewport=VP_WIN)
    ok22a = not named_of(snap) and not has_step(snap, 'wa-biz')
    report('A22a 平台错位干净失败（商家页×whatsapp 平台）', ok22a and not errs,
           f"named={[x['payload'].get('name') for x in named_of(snap)]} steps={snap['steps'][:10]} errs={errs[:2]}")

    # A22b 平台错位（个人页×whatsappbiz 平台）：干净失败——不误抓、不跑对方流程
    snap, errs = probe(base + '/whatsapp-win-settings/?open=1', 16, plat='whatsappbiz', viewport=VP_WIN)
    ok22b = not named_of(snap) and not has_step(snap, 'wa-personal')
    report('A22b 平台错位干净失败（个人页×whatsappbiz 平台）', ok22b and not errs,
           f"named={[x['payload'].get('name') for x in named_of(snap)]} steps={snap['steps'][:10]} errs={errs[:2]}")

    # A23 平台键唯一事实源（下发面）：setWaType 接口已删除、页内残留
    # 'yc-acct-type-v1'='personal' 也改不动 whatsappbiz 的定型——
    # getWaType 恒 'biz'，商家页仍按 biz 全链跑通（抓名+关页）
    pg = b.new_page(viewport=VP_WIN)
    errs23 = []
    pg.on('pageerror', lambda e: errs23.append(str(e)[:120]))
    pg.add_init_script(INIT)
    pg.add_init_script("try { localStorage.setItem('yc-acct-type-v1', 'personal'); } catch (e) {}")
    pg.goto(base + '/whatsapp-win-biz/')
    set_plat(pg, 'whatsappbiz')
    api23 = pg.evaluate("""() => ({
      hasSet: !!(window.__scrmTransOverlay && window.__scrmTransOverlay.setWaType),
      wt: (window.__scrmTransOverlay && window.__scrmTransOverlay.getWaType) ? window.__scrmTransOverlay.getWaType() : '?' })""")
    post23 = False
    deadline = time.time() + 50
    while time.time() < deadline:
        pg.wait_for_timeout(800)
        post23 = pg.evaluate("""() => (window.__sent || []).some(x => x.ch === 'scrm:profile' && x.payload && x.payload.name === 'AXPM Services')
          && document.getElementById('wa-biz').style.display === 'none'""")
        if post23:
            break
    pg.close()
    ok23 = (not api23['hasSet']) and api23['wt'] == 'biz' and post23
    report('A23 平台键唯一事实源（setWaType 已删、残留存储改不动定型）', ok23 and not errs23,
           f"hasSet={api23['hasSet']} wt={api23['wt']} post={post23} errs={errs23[:2]}")

    # A24 手填兜底链：扫描全空 → manual-needed 信号 + 结构记录（标签原文/值掩码）
    #     → 手填值落页存储后经既有通道发出（名字/电话与手填一致）
    pg = b.new_page(viewport=VP_WIN)
    errs24 = []
    pg.on('pageerror', lambda e: errs24.append(str(e)[:120]))
    pg.add_init_script(INIT)
    pg.goto(base + '/whatsapp-win-biz-empty/?open=1')
    set_plat(pg, 'whatsappbiz')
    sig24, struct24 = False, ''
    deadline = time.time() + 20
    while time.time() < deadline:
        pg.wait_for_timeout(700)
        st24 = pg.evaluate("""() => ({
          need: (window.__sent || []).some(x => x.ch === 'scrm:profile-manual-needed'),
          named: (window.__sent || []).some(x => x.ch === 'scrm:profile' && x.payload && x.payload.name),
          struct: (window.__ycSelfDbg && window.__ycSelfDbg.lastBizStruct) || '' })""")
        sig24, struct24 = st24['need'], st24['struct']
        if sig24 and struct24:
            break
    struct_ok = ('商企名称' in struct24) and ('v(len=' in struct24) and ('2026' not in struct24)
    pg.evaluate("() => { try { localStorage.setItem('yc-manual-profile-v1', JSON.stringify({ name: 'Manual Biz Co', phone: '+852 9999 8888' })); } catch (e) {} }")
    man24 = None
    deadline = time.time() + 16
    while time.time() < deadline:
        pg.wait_for_timeout(700)
        man24 = pg.evaluate("""() => { var s = (window.__sent || []).filter(x => x.ch === 'scrm:profile' && x.payload && x.payload.name === 'Manual Biz Co');
          return s.length ? s[s.length - 1].payload : null; }""")
        if man24:
            break
    pg.close()
    ok24 = sig24 and struct_ok and bool(man24) and man24.get('phone') == '+85299998888'
    report('A24 手填兜底链（读空→信号+记录器→手填发送）', ok24 and not errs24,
           f'need={sig24} struct={struct24[:150]} manual={man24} errs={errs24[:2]}')

    # A25 商家扁平读法整链（3.9.5 定案场景，夹具 whatsappbiz-win-flat 按
    # 真机 lastBizStruct 叶序搭建）：标签与值分属深层不同容器、仅文档
    # 顺序相邻，电话在序列尾部且值叶带 U+200E 方向标记。旧容器锚定法
    # 在此夹具复现 wa-biz:scan n=0 p=0（独立探针已验）；新法必须整链
    # 成立：scan 步带 flat 标记 → named 发送（名/电话与夹具一致）→ 整页自关
    pg = b.new_page(viewport=VP_WIN)
    errs25 = []
    pg.on('pageerror', lambda e: errs25.append(str(e)[:120]))
    pg.add_init_script(INIT)
    pg.goto(base + '/whatsappbiz-win-flat/')
    set_plat(pg, 'whatsappbiz')
    ok25, pay25, steps25 = False, None, []
    deadline = time.time() + 55
    while time.time() < deadline:
        pg.wait_for_timeout(800)
        st25 = pg.evaluate("""() => {
          var s = (window.__sent || []).filter(x => x.ch === 'scrm:profile' && x.payload && x.payload.name === 'AXPM Services');
          return { pay: s.length ? s[s.length - 1].payload : null,
                   closed: document.getElementById('wa-biz').style.display === 'none',
                   steps: window.__ycSelfDbg ? window.__ycSelfDbg.steps : [] }; }""")
        pay25, steps25 = st25['pay'], st25['steps']
        ok25 = bool(pay25) and st25['closed']
        if ok25:
            break
    ok25 = ok25 and bool(pay25) and pay25.get('phone') == '+85291234567' \
        and any(str(x).startswith('wa-biz:scan flat') for x in steps25)
    report('A25 商家扁平读法整链（标签→紧随叶→发送→关页）', ok25 and not errs25,
           f'pay={pay25} flat_step={any(str(x).startswith("wa-biz:scan flat") for x in steps25)} errs={errs25[:2]}')
    pg.close()

    # —— 3.9.6 新增两场景（真机证据：overlay-diag-c81980d4.log 全天 133 次
    # sent:named + 快照 whatsapp-20261130-222311 对方联系人信息抽屉）——
    # A26 对方抽屉被动误抓：联系人信息抽屉开着（方形照片+459 抽屉根，
    # 几何与本人资料抽屉无异），被动读绝不能把对方姓名/电话当本人发出。
    # 对 3.9.5 代码必失败（panel 命中 → Foreign Name + 电话整包发送）。
    snap, errs = probe(base + '/whatsapp-win-contact/', 20, plat='whatsapp', viewport=VP_WIN)
    names26 = [x['payload'].get('name') for x in named_of(snap)]
    phones26 = [x['payload'].get('phone') for x in snap['sent'] if x.get('ch') == 'scrm:profile' and x.get('payload', {}).get('phone')]
    ok26 = 'Foreign Name' not in names26 and not phones26 and has_step(snap, 'wa-personal:foreign-panel')
    report('A26 对方联系人抽屉不得误抓（被动读拒绝+留痕）', ok26 and not errs,
           f'names={names26} phones={phones26} foreign_step={has_step(snap, "wa-personal:foreign-panel")} errs={errs[:2]}')

    # A27 先本人后对方：本人设置抽屉先抓到 Ching，9 秒后换成对方抽屉，
    # 对方姓名绝不能覆盖已抓到的本人资料（面板拒绝 + 发送层同名冲突拦截）。
    snap, errs = probe(base + '/whatsapp-win-contact/?selfirst=1', 34, plat='whatsapp', viewport=VP_WIN)
    names27 = [x['payload'].get('name') for x in named_of(snap)]
    ok27 = 'Ching' in names27 and 'Foreign Name' not in names27
    report('A27 抓到本人后对方抽屉不得改名覆盖', ok27 and not errs,
           f'names={names27} errs={errs[:2]}')

    # A28 商家页标签锚定整链（3.9.9，真机 overlay-diag-2d736c9b 定案）：
    # 894×698 窄窗下几何门是数学空集（壳须 ≥900 且 <视口−8），旧代码在
    # 本夹具复现真机签名（只 sent:avatar-only、六次 rail-click、无任何
    # wa-biz 步）；标签锚定通道必须成立：panel-label → scan flat →
    # named 发送（名/电话与夹具一致）→ 整页自关。
    pg = b.new_page(viewport={'width': 894, 'height': 698})
    errs28 = []
    pg.on('pageerror', lambda e: errs28.append(str(e)[:120]))
    pg.add_init_script(INIT)
    pg.goto(base + '/whatsappbiz-narrow-label/')
    set_plat(pg, 'whatsappbiz')
    ok28, pay28, steps28 = False, None, []
    deadline = time.time() + 55
    while time.time() < deadline:
        pg.wait_for_timeout(800)
        st28 = pg.evaluate("""() => {
          var s = (window.__sent || []).filter(x => x.ch === 'scrm:profile' && x.payload && x.payload.name === 'AXPM Services');
          return { pay: s.length ? s[s.length - 1].payload : null,
                   closed: document.getElementById('wa-biz').style.display === 'none',
                   steps: window.__ycSelfDbg ? window.__ycSelfDbg.steps : [] }; }""")
        pay28, steps28 = st28['pay'], st28['steps']
        ok28 = bool(pay28) and st28['closed']
        if ok28:
            break
    ok28 = ok28 and bool(pay28) and pay28.get('phone') == '+85291234567' \
        and any(str(x).startswith('wa-biz:panel-label') for x in steps28) \
        and any(str(x).startswith('wa-biz:scan flat') for x in steps28)
    report('A28 商家页标签锚定整链（窄窗几何空集→标签识别→发送→关页）', ok28 and not errs28,
           f'pay={pay28} label_step={any(str(x).startswith("wa-biz:panel-label") for x in steps28)} errs={errs28[:2]}')
    pg.close()


def suite_workbench_new(b):
    # —— 手填资料落盘（3.9.4，保留）与平台键唯一事实源（3.9.5 改写 C5）——
    # C5 原验「存量号类型迁移」，3.9.5 功能已删、断言随之改写（见下）。
    dist_url = f'http://127.0.0.1:{PORT_DIST}/index.html'

    # C5 平台键唯一事实源（3.9.5 改写）：双平台账号就位、旧定型存储被
    # 预置（yc-wa-types-v1 毒化 + 迁移快照键移除，模拟 3.9.4 升级首启）
    # 时，观察多个心跳周期：启动全程不得出现类型弹窗 #yc-watype-modal、
    # 工作台不得出现类型指定入口 need-wa-type。对 3.9.4 的 tweak 本场景
    # 必然失败（迁移弹窗会自动弹出）——即本次删除的复现证据。平台分流
    # 本身（whatsapp 只跑 personal、whatsappbiz 只跑 biz）由 A19/A20/
    # A21/A23 在 overlay 层断言。
    pg = b.new_page(viewport={'width': 1242, 'height': 864})
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:140]))
    pg.goto(dist_url)
    pg.wait_for_timeout(3500)
    # 播种须在页面加载后：浏览器演示模式启动时会清账号键（真实 Electron
    # 持久化环境无此动作）
    pg.evaluate("""() => { try {
      localStorage.setItem('yichat_accounts_whatsapp', JSON.stringify([
        { id: 'acc-ching', name: 'Ching' }]));
      localStorage.setItem('yichat_accounts_whatsappbiz', JSON.stringify([
        { id: 'acc-axpm', name: '业务信息' }]));
      localStorage.setItem('yc-wa-types-v1', JSON.stringify({ 'acc-ching': 'biz' }));
      localStorage.removeItem('yc-wa-type-init-v1');
      localStorage.removeItem('yc-wa-legacy-v1');
    } catch (e) {} }""")
    seen_modal, seen_entry, wb_ok = False, False, False
    deadline = time.time() + 20
    while time.time() < deadline:
        pg.wait_for_timeout(800)
        st5 = pg.evaluate("""() => ({
          wb: !!document.getElementById('yc-wb'),
          modal: !!document.getElementById('yc-watype-modal'),
          entry: !!document.querySelector('[data-act="need-wa-type"]') })""")
        wb_ok = wb_ok or st5['wb']
        seen_modal = seen_modal or st5['modal']
        seen_entry = seen_entry or st5['entry']
    ok5 = wb_ok and not seen_modal and not seen_entry
    report('C5 平台键唯一事实源（无类型弹窗/入口、旧定型存储不采用）', bool(ok5) and not errs,
           f'wb={wb_ok} modal_seen={seen_modal} entry_seen={seen_entry} errs={errs[:2]}')
    pg.close()

    # C6 手填资料：need 区出现手填入口 → 填名/电话保存 → 手填存储落盘、
    # 账号卡记录同步改名、待填标记清除
    pg = b.new_page(viewport={'width': 1242, 'height': 864})
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:140]))
    pg.goto(dist_url)
    pg.wait_for_timeout(3500)
    # 同 C5：加载后播种（演示模式启动会清账号键），口径与真实环境一致
    pg.evaluate("""() => { try {
      localStorage.setItem('yichat_accounts_whatsapp', JSON.stringify([{ id: 'acc-axpm', name: '业务信息', phone: '' }]));
      localStorage.setItem('yc-manual-needed-v1', JSON.stringify({ 'acc-axpm': { plat: 'whatsapp', ts: 1 } }));
    } catch (e) {} }""")
    item = False
    deadline = time.time() + 25
    while time.time() < deadline:
        pg.wait_for_timeout(800)
        item = pg.evaluate("() => !!document.querySelector('.yc3-need-wrap [data-act=\"need-wa-manual\"]')")
        if item:
            break
    man_saved = None
    if item:
        pg.click('.yc3-need-wrap [data-act="need-wa-manual"]')
        pg.wait_for_timeout(800)
        pg.fill('#yc-wamanual-modal .ycwam-name', 'AXPM Services')
        pg.fill('#yc-wamanual-modal .ycwam-phone', '+852 6123 4567')
        pg.click('#yc-wamanual-save')
        pg.wait_for_timeout(900)
        man_saved = pg.evaluate("""() => {
          var mp = {}; try { mp = JSON.parse(localStorage.getItem('yc-manual-profiles-v1') || '{}'); } catch (e) {}
          var accts = []; try { accts = JSON.parse(localStorage.getItem('yichat_accounts_whatsapp') || '[]'); } catch (e) {}
          var nd = {}; try { nd = JSON.parse(localStorage.getItem('yc-manual-needed-v1') || '{}'); } catch (e) {}
          return { manual: mp['acc-axpm'] || null,
                   rec: accts.length ? accts[0] : null,
                   needed_left: Object.prototype.hasOwnProperty.call(nd, 'acc-axpm') };
        }""")
    ok6 = item and bool(man_saved) and bool(man_saved['manual']) \
        and man_saved['manual'].get('name') == 'AXPM Services' \
        and bool(man_saved['rec']) and man_saved['rec'].get('name') == 'AXPM Services' \
        and not man_saved['needed_left']
    report('C6 手填资料入口与落盘（存储＋卡片改名＋清标记）', bool(ok6) and not errs,
           f'item={item} saved={man_saved} errs={errs[:2]}')
    pg.close()


def suite_voice(b):
    # —— 3.9.7 新增：设置页 TTS 音色选择 ——
    # 应用原版合成调用不传 voice（llm 默认 alloy）。3.9.7：tweak 在 Key
    # 下拉后注入音色 select（11 预置 + 克隆占位灰置），选择存 cq.ttsVoice，
    # bundle 合成调用直读 cq 透传给 llmTts。本场景以 Proxy 桩替换
    # window.scrm 捕获 llmTts 实参（演示模式无 scrm 时 bq 直接短路，
    # 捕获不到——桩在页面脚本前注入，应用按桌面端路径走）。
    dist_url = f'http://127.0.0.1:{PORT_DIST}/index.html'
    SCRM_INIT = """
    window.__ttsCalls = [];
    window.scrm = new Proxy({}, { get: function (t, k) {
      if (k === 'llmTts') return function (e, txt, v) { window.__ttsCalls.push({ model: e && e.model, voice: (v === undefined ? '__undef__' : v), text: txt }); return Promise.resolve({ ok: true, audioBase64: 'AAAA', mime: 'audio/mpeg' }); };
      if (k === 'llmTestKey') return function () { return Promise.resolve({ ok: true, message: 'ok' }); };
      return function () { return Promise.resolve(null); };
    } });
    """
    pg = b.new_page(viewport={'width': 1242, 'height': 864})
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:140]))
    pg.add_init_script(SCRM_INIT)
    pg.goto(dist_url)
    pg.wait_for_timeout(3500)
    # 同 C5：加载后播种（演示模式启动会清账号键）
    pg.evaluate("""() => { try {
      localStorage.setItem('yichat-api-keys', JSON.stringify([{ id: 'k-tts', name: 'Xinyuan TTS', type: 'OpenAI', key: 'sk-x', baseUrl: 'https://yuangeluyou.com/v1', model: 'gpt-4o-mini-tts', status: 'ok' }]));
      localStorage.setItem('cq', JSON.stringify({ tts: 'k-tts' }));
    } catch (e) {} }""")
    pg.click('[data-t="rail-settings"]')
    pg.wait_for_timeout(1200)
    pg.click('[data-t="set-menu-apikey"]')
    info = None
    deadline = time.time() + 20
    while time.time() < deadline:
        pg.wait_for_timeout(600)
        info = pg.evaluate("""() => { var s = document.getElementById('yc-tts-voice'); if (!s) return null;
          return { n: s.options.length, val: s.value,
                   lastVal: s.options[s.options.length - 1].value,
                   lastDisabled: s.options[s.options.length - 1].disabled,
                   hasClonePh: Array.from(s.options).some(o => o.value === '__clone__'),
                   groups: Array.from(s.querySelectorAll('optgroup')).map(g => g.label),
                   keyLab: !!document.getElementById('yc-tts-key-lab'),
                   voiceLab: !!document.getElementById('yc-tts-voice-lab'),
                   audition: !!document.getElementById('yc-tts-audition'),
                   cur: (document.getElementById('yc-tts-cur') || {}).textContent || '' }; }""")
        if info:
            break
    # 3.9.8：原灰置克隆占位（__clone__）已被「自定义音色…」（__custom__）取代
    ok_d1 = bool(info) and info['n'] == 12 and info['val'] == 'alloy' \
        and info['lastVal'] == '__custom__' and not info['lastDisabled'] and not info['hasClonePh'] \
        and info['groups'] == ['预置音色', '我的声音'] \
        and info['keyLab'] and info['voiceLab'] and info['audition'] \
        and 'alloy' in info['cur']
    report('D1 TTS 音色下拉注入（分组+双标签+试听钮+当前行、默认 alloy、自定义入口）', ok_d1 and not errs,
           f'info={info} errs={errs[:2]}')
    saved = None
    calls = []
    if info:
        pg.select_option('#yc-tts-voice', 'nova')
        pg.wait_for_timeout(300)
        saved = pg.evaluate("() => { try { return JSON.parse(localStorage.getItem('cq') || '{}').ttsVoice || ''; } catch (e) { return ''; } }")
        pg.fill('[data-t="tts-text"]', 'hello voice test')
        pg.click('[data-t="tts-generate"]')
        pg.wait_for_timeout(1200)
        calls = pg.evaluate("() => window.__ttsCalls || []")
        # 试听钮：固定测试句 + 当前音色（nova），不依赖文本框内容
        pg.click('#yc-tts-audition')
        pg.wait_for_timeout(1000)
        calls = pg.evaluate("() => window.__ttsCalls || []")
        # 切到翻译设置再切回：TTS 块重挂载后选择应保持 nova（cq 持久化）
        pg.click('[data-t="set-menu-translate"]')
        pg.wait_for_timeout(1200)
        pg.click('[data-t="set-menu-apikey"]')
        val2 = None
        deadline = time.time() + 20
        while time.time() < deadline:
            pg.wait_for_timeout(600)
            val2 = pg.evaluate("() => { var s = document.getElementById('yc-tts-voice'); return s ? s.value : null; }")
            if val2:
                break
    else:
        val2 = None
    gen_call = calls[-2] if len(calls) >= 2 else {}
    aud_call = calls[-1] if calls else {}
    cur2 = pg.evaluate("() => (document.getElementById('yc-tts-cur') || {}).textContent || ''") if info else ''
    ok_d2 = saved == 'nova' and gen_call.get('voice') == 'nova' \
        and gen_call.get('model') == 'gpt-4o-mini-tts' and gen_call.get('text') == 'hello voice test' \
        and aud_call.get('voice') == 'nova' and '语音合成测试' in (aud_call.get('text') or '') \
        and val2 == 'nova' and 'nova' in cur2
    report('D2 TTS 音色落盘与透传（生成+试听均带 voice、重进保持、当前行同步）', ok_d2 and not errs,
           f'saved={saved} gen={gen_call} aud={aud_call} reentry={val2} cur={cur2} errs={errs[:2]}')
    # —— D3（3.9.8）：ElevenLabs 条目模式＋自定义音色（克隆声）全链 ——
    # 条目按地址 api.elevenlabs.io 识别为 elevenlabs 模式：下拉变「我的
    # 音色（自定义）＋预置音色（官方 8 个，value 为 voice_id）」；选「自
    # 定义音色…」就地展开编辑行，填 voice_id＋名字保存 → 进 cq 存储、
    # 成为当前选择、生成调用原样透传该 id。
    pg.evaluate("""() => { try {
      var keys = JSON.parse(localStorage.getItem('yichat-api-keys') || '[]');
      keys.push({ id: 'k-el', name: 'ElevenLabs', type: 'OpenAI', key: 'sk-el', baseUrl: 'https://api.elevenlabs.io/v1', model: 'eleven_multilingual_v2', status: 'ok' });
      localStorage.setItem('yichat-api-keys', JSON.stringify(keys));
      var cq = JSON.parse(localStorage.getItem('cq') || '{}'); cq.tts = 'k-el'; delete cq.ttsVoice; localStorage.setItem('cq', JSON.stringify(cq));
    } catch (e) {} }""")
    el_info = None
    deadline = time.time() + 20
    while time.time() < deadline:
        pg.wait_for_timeout(600)
        el_info = pg.evaluate("""() => { var s = document.getElementById('yc-tts-voice'); if (!s) return null;
          return { n: s.options.length, val: s.value,
                   groups: Array.from(s.querySelectorAll('optgroup')).map(g => g.label),
                   vals: Array.from(s.options).map(o => o.value) }; }""")
        if el_info and el_info['groups'] == ['我的音色', '预置音色']:
            break
    ok_el1 = bool(el_info) and el_info['n'] == 9 and el_info['val'] == '21m00Tcm4TlvDq8ikWAM' \
        and '__custom__' in el_info['vals']
    pg.select_option('#yc-tts-voice', '__custom__')
    ed_vis = 'none'
    deadline = time.time() + 6
    while time.time() < deadline:
        ed_vis = pg.evaluate("() => { var e = document.getElementById('yc-tts-custom'); return e ? e.style.display : 'none'; }")
        if ed_vis == 'flex':
            break
        pg.wait_for_timeout(250)
    pg.fill('#yc-tts-cid', 'pIL00uObibdcLQ13P5QM')
    pg.fill('#yc-tts-cname', 'Ivy')
    pg.click('#yc-tts-csave')
    deadline = time.time() + 6
    while time.time() < deadline:
        n_custom = pg.evaluate("() => { try { return (JSON.parse(localStorage.getItem('cq') || '{}').ttsCustomVoices || []).length; } catch (e) { return 0; } }")
        if n_custom:
            break
        pg.wait_for_timeout(250)
    cq3 = pg.evaluate("() => { try { return JSON.parse(localStorage.getItem('cq') || '{}'); } catch (e) { return {}; } }")
    # 下拉重建在宿主心跳拍上（≤1s）：等它把新音色选上再读，别抢拍误判
    sel3 = None
    deadline = time.time() + 6
    while time.time() < deadline:
        sel3 = pg.evaluate("() => { var s = document.getElementById('yc-tts-voice'); return s ? s.value : null; }")
        if sel3 == 'pIL00uObibdcLQ13P5QM':
            break
        pg.wait_for_timeout(250)
    customs3 = cq3.get('ttsCustomVoices') or []
    ok_el2 = ed_vis == 'flex' and len(customs3) == 1 and customs3[0].get('id') == 'pIL00uObibdcLQ13P5QM' \
        and customs3[0].get('name') == 'Ivy' and cq3.get('ttsVoice') == 'pIL00uObibdcLQ13P5QM' \
        and sel3 == 'pIL00uObibdcLQ13P5QM'
    pg.fill('[data-t="tts-text"]', 'hello ivy')
    pg.click('[data-t="tts-generate"]')
    pg.wait_for_timeout(1200)
    calls3 = pg.evaluate("() => window.__ttsCalls || []")
    gen3 = calls3[-1] if calls3 else {}
    # 注：生成调用的条目由应用自己的 Key 下拉决定（夹具里仍指鑫源），这里
    # 只验音色透传；ElevenLabs 方言的请求形状在 llm.js 按条目地址走。
    ok_el3 = gen3.get('voice') == 'pIL00uObibdcLQ13P5QM'
    report('D3 ElevenLabs 模式+自定义音色（模式切换/编辑行保存/落盘/生成透传 voice_id）',
           ok_el1 and ok_el2 and ok_el3 and not errs,
           f'el1={ok_el1} el2={ok_el2} el3={ok_el3} ed={ed_vis} customs={customs3} sel={sel3} gen={gen3} errs={errs[:2]}')
    pg.close()


def suite_panel(b):
    # —— 3.9.8 新增：聊天语音发送面板音色名单随合成条目类型切换 ——
    # 面板名单原写死 MiMo，走 OpenAI 体系条目（鑫源 gpt-4o-mini-tts）时
    # 名字与实际出声音色对不上（3.9.7 只在宿主侧静默换音色）。改：面板
    # 打开时向宿主问名单（yichat:tts-voices-req），宿主按条目类型回下发，
    # overlay 的 applyTtsVoices 重建下拉——本场景以宿主同款入口
    # setTtsVoices 模拟下发（夹具 ipc.on 为空桩，无法走 el.send 通道）。
    base = f'http://127.0.0.1:{PORT_FIX}'
    pg = b.new_page(viewport={'width': 1242, 'height': 864})
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:120]))
    pg.add_init_script(INIT)
    pg.goto(base + '/telegram/')
    # 夹具无输入框：补一个 TG 同款 composer，ensure 才肯建 TTS 面板
    pg.evaluate("""() => { var d = document.createElement('div');
      d.className = 'input-message-input'; d.setAttribute('contenteditable', 'true');
      document.body.appendChild(d); }""")
    sel_info = None
    deadline = time.time() + 25
    while time.time() < deadline:
        pg.wait_for_timeout(700)
        sel_info = pg.evaluate("""() => { var s = document.getElementById('ycTtsVoice');
          return s ? { n: s.options.length, first: s.options[0].value, val: s.value } : null; }""")
        if sel_info:
            break
    ok_def = bool(sel_info) and sel_info['n'] == 8 and sel_info['first'] == '茉莉'
    pg.click('#ycTtsBtn')
    pg.wait_for_timeout(400)
    asked = pg.evaluate("() => (window.__sent || []).some(x => x.ch === 'yichat:tts-voices-req')")
    pg.evaluate("""() => { window.__scrmTransOverlay.setTtsVoices({ kind: 'openai', selected: 'nova',
      voices: [['alloy','中性·平衡'],['ash','男声·温和'],['ballad','男声·抒情'],['coral','女声·亲切'],['echo','男声·清晰'],['fable','男声·故事感'],['nova','女声·活力'],['onyx','男声·低沉'],['sage','女声·沉稳'],['shimmer','女声·明亮'],['verse','男声·朗诵']].map(p => ({ v: p[0], t: p[1] + ' · ' + p[0] })) }); }""")
    pg.wait_for_timeout(300)
    info2 = pg.evaluate("""() => { var s = document.getElementById('ycTtsVoice');
      return s ? { n: s.options.length, val: s.value, label: s.options[6].textContent } : null; }""")
    ok_oa = bool(info2) and info2['n'] == 11 and info2['val'] == 'nova' and 'nova' in (info2['label'] or '')
    pg.fill('#ycTtsText', 'hello panel')
    pg.click('#ycTtsGo')
    pg.wait_for_timeout(600)
    req = pg.evaluate("() => { var r = (window.__sent || []).filter(x => x.ch === 'yichat:tts-req'); return r.length ? r[r.length - 1].payload : null; }")
    ok_req = bool(req) and req.get('voice') == 'nova' and req.get('text') == 'hello panel'
    pg.evaluate("""() => { window.__scrmTransOverlay.setTtsVoices({ kind: 'mimo', selected: '茉莉',
      voices: ['茉莉','冰糖','Mia','Chloe','苏打','白桦','Milo','Dean'].map(v => ({ v: v, t: v })) }); }""")
    pg.wait_for_timeout(300)
    info3 = pg.evaluate("""() => { var s = document.getElementById('ycTtsVoice');
      return s ? { n: s.options.length, val: s.value } : null; }""")
    ok_mimo = bool(info3) and info3['n'] == 8 and info3['val'] == '茉莉'
    # 3.9.8：ElevenLabs 名单（自定义克隆声 id＋预置 id）下发后面板照样适用
    pg.evaluate("""() => { window.__scrmTransOverlay.setTtsVoices({ kind: 'elevenlabs', selected: 'pIL00uObibdcLQ13P5QM',
      voices: [{ v: 'pIL00uObibdcLQ13P5QM', t: 'Ivy' }, { v: '21m00Tcm4TlvDq8ikWAM', t: 'Rachel' }] }); }""")
    pg.wait_for_timeout(300)
    info4 = pg.evaluate("""() => { var s = document.getElementById('ycTtsVoice');
      return s ? { n: s.options.length, val: s.value } : null; }""")
    # 生成钮点过一次后会禁用到宿主回包（夹具无回包）：手动复位模拟回包到达
    pg.evaluate("() => { var b = document.getElementById('ycTtsGo'); if (b) { b.disabled = false; b.style.opacity = ''; } }")
    pg.fill('#ycTtsText', 'hello el')
    pg.click('#ycTtsGo')
    pg.wait_for_timeout(600)
    req2 = pg.evaluate("() => { var r = (window.__sent || []).filter(x => x.ch === 'yichat:tts-req'); return r.length ? r[r.length - 1].payload : null; }")
    ok_el = bool(info4) and info4['n'] == 2 and info4['val'] == 'pIL00uObibdcLQ13P5QM' \
        and bool(req2) and req2.get('voice') == 'pIL00uObibdcLQ13P5QM'
    report('E1 面板音色名单随条目切换（默认MiMo→问宿主→OpenAI 11音色→生成带nova→切回MiMo→ElevenLabs名单带克隆id）',
           ok_def and asked and ok_oa and ok_req and ok_mimo and ok_el and not errs,
           f'def={sel_info} asked={asked} oa={info2} req={req} mimo={info3} el={info4}/{req2} errs={errs[:2]}')
    # —— E3（3.9.9）：面板目标语言手动选 ——
    lang_info = pg.evaluate("""() => { var ls = document.querySelector('#ycTtsLang'); if (!ls) return null;
      return { n: ls.options.length, val: ls.value }; }""")
    pg.evaluate("""() => { var ls = document.querySelector('#ycTtsLang'); ls.value = 'vi'; ls.dispatchEvent(new Event('change')); }""")
    pg.wait_for_timeout(200)
    lang_saved = pg.evaluate("() => { try { return localStorage.getItem('yc-tts-lang') || ''; } catch (e) { return ''; } }")
    pg.evaluate("() => { var b = document.querySelector('#ycTtsGo'); if (b) b.disabled = false; }")
    pg.fill('#ycTtsText', '你好，合作愉快')
    pg.click('#ycTtsGo')
    pg.wait_for_timeout(400)
    req3 = pg.evaluate("() => { var r = (window.__sent || []).filter(x => x.ch === 'yichat:tts-req'); return r.length ? r[r.length - 1].payload : null; }")
    ok_e3 = bool(lang_info) and lang_info['n'] == 12 and lang_info['val'] == 'en' \
        and lang_saved == 'vi' and bool(req3) and req3.get('lang') == 'vi' and req3.get('translate') is True
    report('E3 面板目标语言（下拉12项/默认英文/选越南语持久化/生成带 lang=vi）', ok_e3 and not errs,
           f'lang={lang_info} saved={lang_saved} req={req3} errs={errs[:2]}')
    pg.close()


def suite_toggle(b):
    pg = b.new_page(viewport={'width': 560, 'height': 700})
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:120]))
    pg.goto('file://' + os.path.join(FIX, 'toggle', 'sim-new.html'))
    pg.wait_for_timeout(2500)
    pg.wait_for_selector('.sess-toolbar .yc-dock', timeout=6000)
    ai = pg.evaluate("""() => { const els = Array.from(document.querySelectorAll('.sess-toolbar .yc-dock > *'));
      const t = els.find(el => (el.title||'').includes('AI') || (el.textContent||'').includes('AI')); return els.indexOf(t); }""")
    sel = f'.sess-toolbar .yc-dock > *:nth-child({ai+1})'

    def mask():
        return pg.evaluate("() => !!document.getElementById('yc-ai-mask')")

    def click():
        pg.click(sel, timeout=2500)
        pg.wait_for_timeout(250)
        return mask()

    seq = [('click1_open', click()), ('click2_close', click()), ('click3_open', click())]
    pg.dblclick(sel, timeout=2500)
    pg.wait_for_timeout(250)
    seq.append(('dblclick_from_open', mask()))
    pg.click('.yc-ai-x', timeout=2500)
    pg.wait_for_timeout(250)
    seq.append(('x_close', mask()))
    seq.append(('click4_open', click()))
    pg.mouse.click(60, 300)
    pg.wait_for_timeout(250)
    seq.append(('mask_click_close', mask()))
    expect = [('click1_open', True), ('click2_close', False), ('click3_open', True),
              ('dblclick_from_open', True), ('x_close', False), ('click4_open', True),
              ('mask_click_close', False)]
    report('B AI 帮写标准开关七段序列', seq == expect and not errs, f'seq={seq} errs={errs[:2]}')
    pg.close()


def suite_workbench(b):
    pg = b.new_page(viewport={'width': 1242, 'height': 864})
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:140]))
    pg.goto(f'http://127.0.0.1:{PORT_DIST}/index.html')
    pg.wait_for_timeout(3500)
    r = {}
    r['wb'] = pg.evaluate("() => !!document.getElementById('yc-wb')")
    r['backup_card'] = pg.evaluate("() => !!document.querySelector('.yc3-backup-card')")
    r['sess_text'] = pg.evaluate("() => { var el = document.querySelector('.yc3-gs-sess'); return el ? el.textContent : ''; }")
    r['ver_ok'] = pg.evaluate("() => document.querySelectorAll('.yc3-ver.ok').length")
    r['ver_no'] = pg.evaluate("() => document.querySelectorAll('.yc3-ver.no').length")
    pg.evaluate("""() => {
      localStorage.setItem('yichat-api-keys', JSON.stringify([{name:'k1', key:'SECRET1'}]));
      localStorage.setItem('cq', JSON.stringify({translate:'k1'}));
      localStorage.setItem('yichat_accounts_telegram', JSON.stringify([{id:'a1'}]));
      localStorage.setItem('yichat_trans_config', JSON.stringify({send:{channel:'谷歌'}}));
      localStorage.setItem('other-app-key', 'KEEPME');
    }""")
    bk = pg.evaluate("() => window.__ycBackupTest ? window.__ycBackupTest.collect() : null")
    # 3.9.10（用户最终定版）：备份只含 API 重要信息＝Key 三键
    # （yichat-api-keys / yichat-default-key / cq）；账号记录、翻译通道等
    # 其它设置与外键一律不进备份。
    ok_collect = bool(bk) and bk.get('kind') == 'yichat-config-backup' \
        and 'yichat-api-keys' in bk['data'] and 'cq' in bk['data'] \
        and 'yichat_accounts_telegram' not in bk['data'] \
        and 'yichat_trans_config' not in bk['data'] and 'other-app-key' not in bk['data']
    report('C1 工作台/备份卡/冷启动文案/验证徽标',
           bool(r['wb']) and bool(r['backup_card']) and '连接' in (r['sess_text'] or '') and r['ver_ok'] >= 2 and r['ver_no'] >= 1,
           f"wb={r['wb']} sess='{r['sess_text']}' chips ok={r['ver_ok']} no={r['ver_no']}")
    report('C2 备份收集（3.9.10：只备 Key 三键，账号记录不进备份）', ok_collect,
           f"keys={sorted(bk['data'].keys()) if bk else None}")
    # 恢复语义：范围内键按文件还原、范围内多余键清除；范围外键一律不动
    # （yichat-junk / other-app-key / 本机账号记录），且旧备份文件里混入的
    # 账号记录键必须被忽略（不覆盖本机账号）。
    bk['data']['yichat_accounts_telegram'] = '[{"id":"FROM-BACKUP"}]'
    pg.evaluate("""(bk) => {
      localStorage.setItem('yichat-api-keys', 'CORRUPTED');
      localStorage.setItem('yichat-junk', 'STRAY');
      localStorage.setItem('yichat-default-key', 'OLD-SCOPE-KEY');
      localStorage.setItem('yichat_accounts_telegram', 'LOCAL-ACC');
      window.yichat = { importBackup: () => Promise.resolve({ ok: true, text: JSON.stringify(bk) }) };
    }""", bk)
    pg.click('.yc3-backup-card [data-act="backup-import"]')
    pg.wait_for_timeout(600)
    confirm = pg.evaluate("() => !!document.querySelector('.yc3-backup-status [data-act=\"backup-confirm\"]')")
    pg.click('.yc3-backup-status [data-act="backup-confirm"]')
    pg.wait_for_timeout(2500)
    restored = pg.evaluate("() => localStorage.getItem('yichat-api-keys')")
    stray = pg.evaluate("() => localStorage.getItem('yichat-junk')")
    other = pg.evaluate("() => localStorage.getItem('other-app-key')")
    accounts = pg.evaluate("() => localStorage.getItem('yichat_accounts_telegram')")
    scope_extra = pg.evaluate("() => localStorage.getItem('yichat-default-key')")
    wb2 = pg.evaluate("() => !!document.getElementById('yc-wb')")
    ok_restore = bool(confirm) and bool(restored) and 'SECRET1' in restored and stray == 'STRAY' \
        and other == 'KEEPME' and accounts == 'LOCAL-ACC' and scope_extra is None and bool(wb2)
    report('C3 备份恢复（范围内还原+清多余/范围外与本机账号记录不动）', ok_restore,
           f'restored={str(restored)[:40]} stray_kept={stray} accounts_untouched={accounts == "LOCAL-ACC"} scope_extra_gone={scope_extra is None} other={other}')
    report('C4 全程零页面错误', not errs, f'errs={errs[:3]}')
    pg.close()


def suite_host_voices(b):
    # —— 3.9.9 新增：宿主侧 bindTts 名单分支真实执行 ——
    # 3.9.8 的面板名单下发只在页内被 stub 验证过（E1），宿主分支从未在
    # 测试里真跑：它另用 /tts/ 正则测模型名，与 finish()/设置页的模式
    # 判断口径不一致，真机上鑫源条目被误判 MiMo、面板恒显茉莉。本组在
    # 宿主页放伪 webview、派发 yichat:tts-voices-req、捕获 el.send 应答。
    # 数据按真机形态：小米三条在前（小米合成 model mimo-v2.5-tts）、
    # 鑫源四条在后；H1 默认指定=鑫源语音 → 必须回 OpenAI 名单；
    # H2 清掉默认指定 → 回落 matcher 命中小米合成 → MiMo 名单（旧行为）。
    dist_url = f'http://127.0.0.1:{PORT_DIST}/index.html'
    pg = b.new_page(viewport={'width': 1242, 'height': 864})
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:140]))
    pg.goto(dist_url)
    pg.wait_for_timeout(3500)
    keys = [
        {"id": "k1", "name": "小米语音", "type": "自定义", "key": "sk-x1", "baseUrl": "https://api.xiaomimimo.com/v1", "model": "mimo-v2.5-asr"},
        {"id": "k2", "name": "小米看图", "type": "自定义", "key": "sk-x1", "baseUrl": "https://api.xiaomimimo.com/v1", "model": "mimo-v2.5-vision"},
        {"id": "k3", "name": "小米合成", "type": "自定义", "key": "sk-x1", "baseUrl": "https://api.xiaomimimo.com/v1", "model": "mimo-v2.5-tts"},
        {"id": "k4", "name": "鑫源翻译", "type": "OpenAI", "key": "sk-x2", "baseUrl": "https://yuangeluyou.com/v1", "model": "deepseek-v4.1-flash"},
        {"id": "k5", "name": "鑫源看图", "type": "OpenAI", "key": "sk-x2", "baseUrl": "https://yuangeluyou.com/v1", "model": "gpt-4o-mini"},
        {"id": "k6", "name": "鑫源转写", "type": "OpenAI", "key": "sk-x2", "baseUrl": "https://yuangeluyou.com/v1", "model": "scribe_v3"},
        {"id": "k7", "name": "鑫源语音", "type": "OpenAI", "key": "sk-x2", "baseUrl": "https://yuangeluyou.com/v1", "model": "gpt-4o-mini-tts"},
    ]
    pg.evaluate("""(keys) => { try {
      localStorage.setItem('yichat-api-keys', JSON.stringify(keys));
      localStorage.setItem('yichat-default-key', JSON.stringify({ tts: 'k7' }));
      localStorage.setItem('cq', JSON.stringify({ ttsVoice: 'shimmer' }));
      var el = document.createElement('webview');
      window.__cap = [];
      el.send = function (ch, payload) { window.__cap.push({ ch: ch, payload: payload }); };
      document.body.appendChild(el);
      window.__wv = el;
    } catch (e) {} }""", keys)
    pg.wait_for_timeout(3000)

    def ask():
        return pg.evaluate("""() => {
          window.__cap.length = 0;
          var ev = new Event('ipc-message');
          ev.channel = 'yichat:tts-voices-req';
          ev.args = [{}];
          window.__wv.dispatchEvent(ev);
          return new Promise((res) => setTimeout(() => res(window.__cap.slice()), 700));
        }""")

    cap1 = ask()
    r1 = (cap1[0]['payload'] if cap1 and cap1[0]['ch'] == 'yichat:tts-voices-res' else {}) or {}
    ok_h1 = r1.get('kind') == 'openai' and r1.get('selected') == 'shimmer' and len(r1.get('voices') or []) == 11
    report('H1 宿主名单分支：默认鑫源语音 → 回 OpenAI 11 音色（选中 shimmer）', ok_h1 and not errs,
           f'kind={r1.get("kind")} sel={r1.get("selected")} n={len(r1.get("voices") or [])} errs={errs[:2]}')
    pg.evaluate("() => { try { localStorage.setItem('yichat-default-key', JSON.stringify({})); } catch (e) {} }")
    cap2 = ask()
    r2 = (cap2[0]['payload'] if cap2 and cap2[0]['ch'] == 'yichat:tts-voices-res' else {}) or {}
    ok_h2 = r2.get('kind') == 'mimo' and r2.get('selected') == '茉莉'
    report('H2 宿主名单分支：无默认指定回落小米合成 → MiMo 名单（旧行为保持）', ok_h2,
           f'kind={r2.get("kind")} sel={r2.get("selected")}')
    pg.close()
    # —— H3（3.9.9）：宿主按面板 lang 翻译后再合成 ——
    # scrm 桩捕获 llmChat 提示词与 llmTts 实参：lang=vi 时提示词须含
    # 「越南语」、译文（桩回固定译文）须原样进 llmTts、音色透传 shimmer。
    SCRM3 = """
    window.__chatCalls = []; window.__ttsCalls = [];
    window.scrm = new Proxy({}, { get: function (t, k) {
      if (k === 'llmChat') return function (e, msgs) { window.__chatCalls.push({ prompt: (msgs && msgs[0] && msgs[0].content) || '' }); return Promise.resolve({ ok: true, text: 'Xin chào, rất vui được hợp tác' }); };
      if (k === 'llmTts') return function (e, txt, v) { window.__ttsCalls.push({ text: txt, voice: v }); return Promise.resolve({ ok: true, audioBase64: 'AAAA', mime: 'audio/mpeg' }); };
      if (k === 'llmTestKey') return function () { return Promise.resolve({ ok: true, message: 'ok' }); };
      return function () { return Promise.resolve(null); };
    } });
    """
    pg3 = b.new_page(viewport={'width': 1242, 'height': 864})
    errs3 = []
    pg3.on('pageerror', lambda e: errs3.append(str(e)[:140]))
    pg3.add_init_script(SCRM3)
    pg3.goto(dist_url)
    pg3.wait_for_timeout(3500)
    pg3.evaluate("""(keys) => { try {
      localStorage.setItem('yichat-api-keys', JSON.stringify(keys));
      localStorage.setItem('yichat-default-key', JSON.stringify({ tts: 'k7' }));
      var el = document.createElement('webview');
      window.__cap = [];
      el.send = function (ch, payload) { window.__cap.push({ ch: ch, payload: payload }); };
      document.body.appendChild(el);
      window.__wv = el;
    } catch (e) {} }""", keys)
    pg3.wait_for_timeout(3000)
    pg3.evaluate("""() => {
      var ev = new Event('ipc-message');
      ev.channel = 'yichat:tts-req';
      ev.args = [{ reqId: 'h3', text: '你好，合作愉快', voice: 'shimmer', lang: 'vi', translate: true }];
      window.__wv.dispatchEvent(ev);
    }""")
    pg3.wait_for_timeout(1500)
    h3 = pg3.evaluate("() => ({ chat: window.__chatCalls || [], tts: window.__ttsCalls || [], cap: window.__cap || [] })")
    chat0 = (h3['chat'][0] if h3['chat'] else {}) or {}
    tts0 = (h3['tts'][0] if h3['tts'] else {}) or {}
    res3 = [c for c in h3['cap'] if c['ch'] == 'yichat:tts-res']
    ok_h3 = '越南语' in (chat0.get('prompt') or '') \
        and tts0.get('text') == 'Xin chào, rất vui được hợp tác' and tts0.get('voice') == 'shimmer' \
        and bool(res3) and bool((res3[0]['payload'] or {}).get('ok'))
    report('H3 宿主按面板 lang 翻译（vi→提示词含越南语→译文进合成→音色透传）', ok_h3 and not errs3,
           f'chat={str(chat0)[:90]} tts={tts0} res={bool(res3)} errs={errs3[:2]}')
    pg3.close()


def main():
    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        print('需要 Playwright：pip install playwright && playwright install chromium')
        return 2
    # 夹具用当前源码：overlay / tweak / 编译 CSS 现拷
    shutil.copy(os.path.join(REPO, 'src', 'webview-preload', 'translate-overlay.js'), os.path.join(FIX, 'overlay.js'))
    shutil.copy(os.path.join(REPO, 'src', 'renderer', 'dist', 'assets', 'yichat-ui-tweak.js'), os.path.join(FIX, 'toggle', 'tweak-new.js'))
    shutil.copy(os.path.join(REPO, 'src', 'renderer', 'dist', 'assets', 'index-Dl50fv36.css'), os.path.join(FIX, 'toggle', 'app-new.css'))
    servers = [serve(FIX, PORT_FIX), serve(DIST, PORT_DIST)]
    try:
        if not (wait_port(PORT_FIX) and wait_port(PORT_DIST)):
            print('本地静态服务启动失败')
            return 2
        with sync_playwright() as pw:
            b = pw.chromium.launch()
            suite_overlay(b)
            suite_overlay_new(b)
            suite_toggle(b)
            suite_workbench(b)
            suite_workbench_new(b)
            suite_voice(b)
            suite_panel(b)
            suite_host_voices(b)
            b.close()
    finally:
        for s in servers:
            s.terminate()
    failed = [n for n, ok in RESULTS if not ok]
    print('=' * 50)
    print(f'回归门：{len(RESULTS) - len(failed)}/{len(RESULTS)} 通过' + (f'，失败：{failed}' if failed else ''))
    return 1 if failed else 0


if __name__ == '__main__':
    sys.exit(main())
