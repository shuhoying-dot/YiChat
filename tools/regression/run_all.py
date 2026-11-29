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


def type_seed(t):
    # 3.9.4 类型绑定：夹具页以 localStorage 种子声明账号类型（宿主 tweak 在
    # 真机上按平台入口/迁移指定写入同一键，overlay 每拍读它决定跑哪套流程）
    return "try { localStorage.setItem('yc-acct-type-v1', '%s'); } catch (e) {}" % t


def suite_overlay(b):
    def scenario(url, wait_s, end_check=None, viewport=None, seed=None):
        pg = b.new_page(viewport=viewport or {'width': 1242, 'height': 864})
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:120]))
        pg.add_init_script(INIT)
        for s in (seed or []):
            pg.add_init_script(s)
        pg.goto(url)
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
    sent, _, errs = scenario(base + '/whatsapp/?open=1', 14, seed=[type_seed('personal')])
    report('A3 WA 被动抓取', bool(named(sent)) and not errs, f'sends={len(sent)} errs={errs[:2]}')
    sent, _, errs = scenario(base + '/whatsapp/', 45,
                             "() => document.getElementById('wa-panel').style.display === 'none' && (window.__sent || []).some(x => x.ch === 'scrm:profile' && x.payload && x.payload.name)",
                             seed=[type_seed('personal')])
    report('A4 WA 自动抓取', bool(named(sent)) and not errs, f'sends={len(sent)} errs={errs[:2]}')
    # A8/A9 商家版整页（仿真 whatsapp-20261127-232552 真机布局：列表列 420 常驻、
    # 整页壳 left=420；旧判据在此布局下误杀，2026-11-27 Mac 实测识别一次未触发）
    # 注意：自动场景的 end_check 必须同时验「已抓到带名字资料」，只验「面板已关」
    # 会在开局（面板本来就是关的）被 avatar-only 发送提前触发收工，自动流程
    # （9 秒才第一次尝试）还没跑就判失败——A9 曾因此假失败、A4 曾因此假通过。
    sent, _, errs = scenario(base + '/whatsapp-biz/?open=1', 14, seed=[type_seed('biz')])
    report('A8 WA 商家整页被动抓取', bool(named(sent)) and not errs, f'sends={len(sent)} errs={errs[:2]}')
    sent, _, errs = scenario(base + '/whatsapp-biz/', 45,
                             "() => document.getElementById('wa-biz').style.display === 'none' && (window.__sent || []).some(x => x.ch === 'scrm:profile' && x.payload && x.payload.name)",
                             seed=[type_seed('biz')])
    report('A9 WA 商家整页自动抓取', bool(named(sent)) and not errs, f'sends={len(sent)} errs={errs[:2]}')

    # A10–A12 Windows 宽窗（1529×968）真机布局（快照 whatsapp-20261129-124526 / -2）：
    # 商家整页内容列被拉宽到 1000（旧判据 560–840 摸不到）；个人号打开的是设置主页
    # （页眉只有账号名、无返回钮，照片下方是带图标的菜单行，页内无电话）。
    VP_WIN = {'width': 1529, 'height': 968}
    sent, _, errs = scenario(base + '/whatsapp-win-biz/?open=1', 14, viewport=VP_WIN, seed=[type_seed('biz')])
    ok10 = any(x.get('payload', {}).get('name') == 'AXPM Services' and x.get('payload', {}).get('phone') for x in sent)
    report('A10 WA 商家整页被动抓取（Windows 宽窗）', ok10 and not errs,
           f'sends={len(sent)} names={[x.get("payload", {}).get("name") for x in sent]} errs={errs[:2]}')
    sent, _, errs = scenario(base + '/whatsapp-win-biz/', 45,
                             "() => document.getElementById('wa-biz').style.display === 'none' && (window.__sent || []).some(x => x.ch === 'scrm:profile' && x.payload && x.payload.name)",
                             viewport=VP_WIN, seed=[type_seed('biz')])
    ok11 = any(x.get('payload', {}).get('name') == 'AXPM Services' and x.get('payload', {}).get('phone') for x in sent)
    report('A11 WA 商家整页自动抓取（Windows 宽窗）', ok11 and not errs,
           f'sends={len(sent)} names={[x.get("payload", {}).get("name") for x in sent]} errs={errs[:2]}')
    sent, _, errs = scenario(base + '/whatsapp-win-settings/', 45,
                             "() => document.getElementById('wa-settings').style.display === 'none' && (window.__sent || []).some(x => x.ch === 'scrm:profile' && x.payload && x.payload.name)",
                             viewport=VP_WIN, seed=[type_seed('personal')])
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
                             viewport=VP_WIN, seed=[type_seed('personal')])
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
    pg.add_init_script(type_seed('personal'))
    pg.goto(base + '/whatsapp/')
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
                             viewport=VP_NARROW, seed=[type_seed('personal')])
    ok14 = any(x.get('payload', {}).get('name') == 'Ching' for x in sent)
    report('A14 WA 设置主页自动抓取（窄窗 657·根部门）', ok14 and not errs,
           f'sends={len(sent)} names={[x.get("payload", {}).get("name") for x in sent]} errs={errs[:2]}')

    # A15 伪元素头像（1529）：照片自身 bg=none、无后代，图在 ::before 背景里
    sent, _, errs = scenario(base + '/whatsapp-win-settings-pseudo/', 45,
                             "() => document.getElementById('wa-settings').style.display === 'none' && (window.__sent || []).some(x => x.ch === 'scrm:profile' && x.payload && x.payload.name)",
                             viewport=VP_WIN, seed=[type_seed('personal')])
    ok15 = any(x.get('payload', {}).get('name') == 'Ching' for x in sent)
    report('A15 WA 设置主页自动抓取（伪元素头像·媒体门）', ok15 and not errs,
           f'sends={len(sent)} names={[x.get("payload", {}).get("name") for x in sent]} errs={errs[:2]}')

    # A16 diag 必达：面板永不匹配 + 第 6 次点击后就绪门翻 false（真机冻结签名）
    pg = b.new_page(viewport=VP_WIN)
    errs16 = []
    pg.on('pageerror', lambda e: errs16.append(str(e)[:120]))
    pg.add_init_script(INIT)
    pg.add_init_script(type_seed('personal'))
    pg.goto(base + '/whatsapp-diag-freeze/')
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
    pg.add_init_script(type_seed('biz'))
    pg.goto(base + '/whatsapp-win-biz/')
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
    pg.add_init_script(type_seed('personal'))
    req18 = {'n': 0}

    def hang18(route):
        req18['n'] += 1
        if req18['n'] <= 2:
            pass  # 永不响应：请求挂起
        else:
            route.fulfill(status=200, content_type='image/png', body=png18)

    pg.route('**/hang.png', hang18)
    pg.goto(base + '/whatsapp-hang/', wait_until='domcontentloaded')  # 挂起的 img 会堵 load 事件，只能等 DOM 就绪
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
    # —— 3.9.4 新增六场景：类型绑定（入口即类型）＋手填兜底＋结构记录器 ——
    # 先复现后修复：对 3.9.3 代码，A21/A22 会误抓、A23 改判不生效、A24 无
    # manual-needed/记录器/手填发送，必须全数失败；A19/A20 为步名纯度守卫。
    base = f'http://127.0.0.1:{PORT_FIX}'
    VP_WIN = {'width': 1529, 'height': 968}

    def probe(url, wait_s, seed=None, end_check=None, viewport=None):
        pg = b.new_page(viewport=viewport or {'width': 1242, 'height': 864})
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:120]))
        pg.add_init_script(INIT)
        for s in (seed or []):
            pg.add_init_script(s)
        pg.goto(url)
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
    snap, errs = probe(base + '/whatsapp-win-settings/', 45, seed=[type_seed('personal')],
                       end_check="() => document.getElementById('wa-settings').style.display === 'none' && (window.__sent || []).some(x => x.ch === 'scrm:profile' && x.payload && x.payload.name)",
                       viewport=VP_WIN)
    ok19 = any(x['payload'].get('name') == 'Ching' for x in named_of(snap)) \
        and has_step(snap, 'wa-personal:') and not has_step(snap, 'wa-biz')
    report('A19 类型绑定·个人模板只跑 personal 流程', ok19 and not errs,
           f"steps={snap['steps'][:10]} errs={errs[:2]}")

    # A20 商家模板号：只跑 biz 流程（对方步名零出现）
    snap, errs = probe(base + '/whatsapp-win-biz/', 45, seed=[type_seed('biz')],
                       end_check="() => document.getElementById('wa-biz').style.display === 'none' && (window.__sent || []).some(x => x.ch === 'scrm:profile' && x.payload && x.payload.name)",
                       viewport=VP_WIN)
    ok20 = any(x['payload'].get('name') == 'AXPM Services' for x in named_of(snap)) \
        and has_step(snap, 'wa-biz:') and not has_step(snap, 'wa-personal')
    report('A20 类型绑定·商家模板只跑 biz 流程', ok20 and not errs,
           f"steps={snap['steps'][:10]} errs={errs[:2]}")

    # A21 未指定类型（存量未迁移）：两套流程都不跑、零 named 发送（仅允许 avatar-only）
    snap, errs = probe(base + '/whatsapp-win-biz/?open=1', 16, viewport=VP_WIN)
    ok21 = not named_of(snap) and not has_step(snap, 'wa-biz') and not has_step(snap, 'wa-personal')
    report('A21 未指定类型不跑任何抓取流程', ok21 and not errs,
           f"named={len(named_of(snap))} steps={snap['steps'][:10]} errs={errs[:2]}")

    # A22a 选错类型（商家页×个人模板）：干净失败——不误抓、不跑对方流程
    snap, errs = probe(base + '/whatsapp-win-biz/?open=1', 16, seed=[type_seed('personal')], viewport=VP_WIN)
    ok22a = not named_of(snap) and not has_step(snap, 'wa-biz')
    report('A22a 选错类型干净失败（商家页×个人模板）', ok22a and not errs,
           f"named={[x['payload'].get('name') for x in named_of(snap)]} steps={snap['steps'][:10]} errs={errs[:2]}")

    # A22b 选错类型（个人页×商家模板）：干净失败——不误抓、不跑对方流程
    snap, errs = probe(base + '/whatsapp-win-settings/?open=1', 16, seed=[type_seed('biz')], viewport=VP_WIN)
    ok22b = not named_of(snap) and not has_step(snap, 'wa-personal')
    report('A22b 选错类型干净失败（个人页×商家模板）', ok22b and not errs,
           f"named={[x['payload'].get('name') for x in named_of(snap)]} steps={snap['steps'][:10]} errs={errs[:2]}")

    # A23 类型改判：先以 personal 绑商家页（必须零抓取），改判 biz 后按新类型跑通
    pg = b.new_page(viewport=VP_WIN)
    errs23 = []
    pg.on('pageerror', lambda e: errs23.append(str(e)[:120]))
    pg.add_init_script(INIT)
    pg.add_init_script(type_seed('personal'))
    pg.goto(base + '/whatsapp-win-biz/')
    pg.wait_for_timeout(25000)
    pre23 = pg.evaluate("() => (window.__sent || []).filter(x => x.ch === 'scrm:profile' && x.payload && x.payload.name).length")
    api_ok = pg.evaluate("() => !!(window.__scrmTransOverlay && window.__scrmTransOverlay.setWaType)")
    if api_ok:
        pg.evaluate("() => window.__scrmTransOverlay.setWaType('biz')")
    post23 = False
    deadline = time.time() + 50
    while time.time() < deadline:
        pg.wait_for_timeout(800)
        post23 = pg.evaluate("""() => (window.__sent || []).some(x => x.ch === 'scrm:profile' && x.payload && x.payload.name === 'AXPM Services')
          && document.getElementById('wa-biz').style.display === 'none'""")
        if post23:
            break
    pg.close()
    report('A23 类型改判后按新类型跑', pre23 == 0 and api_ok and post23 and not errs23,
           f'pre_named={pre23} api={api_ok} post={post23} errs={errs23[:2]}')

    # A24 手填兜底链：扫描全空 → manual-needed 信号 + 结构记录（标签原文/值掩码）
    #     → 手填值落页存储后经既有通道发出（名字/电话与手填一致）
    pg = b.new_page(viewport=VP_WIN)
    errs24 = []
    pg.on('pageerror', lambda e: errs24.append(str(e)[:120]))
    pg.add_init_script(INIT)
    pg.add_init_script(type_seed('biz'))
    pg.goto(base + '/whatsapp-win-biz-empty/?open=1')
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


def suite_workbench_new(b):
    # —— 3.9.4 新增：存量号类型迁移（默认值预填＋可改）与手填资料落盘 ——
    # 对 3.9.3 的 tweak 两者都不存在，必须失败（先复现后修复）。
    dist_url = f'http://127.0.0.1:{PORT_DIST}/index.html'

    # C5 迁移：Ching 预填个人版、AXPM（现名「业务信息」）预填商家版；改 Ching 为
    # 商家版后保存，两号类型都落 yc-wa-types-v1
    pg = b.new_page(viewport={'width': 1242, 'height': 864})
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:140]))
    pg.goto(dist_url)
    pg.wait_for_timeout(3500)
    # 播种须在页面加载后：浏览器演示模式启动时会清账号键（真实 Electron
    # 持久化环境无此动作）；同时移掉迁移快照键，模拟「升级首启时存量号
    # 已在表里」的真实时序——tweak 下一拍会以这批号为存量重新快照
    pg.evaluate("""() => { try {
      localStorage.setItem('yichat_accounts_whatsapp', JSON.stringify([
        { id: 'acc-ching', name: 'Ching' },
        { id: 'acc-axpm', name: '业务信息' }]));
      localStorage.removeItem('yc-wa-type-init-v1');
      localStorage.removeItem('yc-wa-legacy-v1');
    } catch (e) {} }""")
    modal = False
    deadline = time.time() + 25
    while time.time() < deadline:
        pg.wait_for_timeout(800)
        modal = pg.evaluate("() => { var m = document.getElementById('yc-watype-modal'); return !!(m && m.style.display !== 'none'); }")
        if modal:
            break
        need = pg.evaluate("() => { var n = document.querySelector('.yc3-need-wrap [data-act=\"need-wa-type\"]'); return !!n; }")
        if need:
            pg.click('.yc3-need-wrap [data-act="need-wa-type"]')
            pg.wait_for_timeout(800)
            modal = pg.evaluate("() => { var m = document.getElementById('yc-watype-modal'); return !!(m && m.style.display !== 'none'); }")
            if modal:
                break
    prefill = pg.evaluate("""() => {
      var rows = document.querySelectorAll('#yc-watype-modal .ycwat-row');
      var out = [];
      for (var i = 0; i < rows.length; i++) {
        var on = rows[i].querySelector('.ycwat-opt.on');
        out.push({ acct: rows[i].getAttribute('data-acct'), sel: on ? on.getAttribute('data-t') : '' });
      }
      return out;
    }""") if modal else []
    pre_ok = len(prefill) == 2 \
        and any(r['acct'] == 'acc-ching' and r['sel'] == 'personal' for r in prefill) \
        and any(r['acct'] == 'acc-axpm' and r['sel'] == 'biz' for r in prefill)
    saved = None
    if modal and pre_ok:
        pg.click('#yc-watype-modal .ycwat-row[data-acct="acc-ching"] .ycwat-opt[data-t="biz"]')
        pg.click('#yc-watype-save')
        pg.wait_for_timeout(900)
        saved = pg.evaluate("() => { try { return JSON.parse(localStorage.getItem('yc-wa-types-v1') || '{}'); } catch (e) { return {}; } }")
    ok5 = modal and pre_ok and bool(saved) and saved.get('acc-ching') == 'biz' and saved.get('acc-axpm') == 'biz'
    report('C5 存量号类型迁移（默认预填＋可改＋落盘）', bool(ok5) and not errs,
           f'modal={modal} prefill={prefill} saved={saved} errs={errs[:2]}')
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
      localStorage.setItem('yc-wa-type-init-v1', '1');
      localStorage.setItem('yc-wa-legacy-v1', JSON.stringify(['acc-axpm']));
      localStorage.setItem('yichat_accounts_whatsapp', JSON.stringify([{ id: 'acc-axpm', name: '业务信息', phone: '' }]));
      localStorage.setItem('yc-wa-types-v1', JSON.stringify({ 'acc-axpm': 'biz' }));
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
      localStorage.setItem('other-app-key', 'KEEPME');
    }""")
    bk = pg.evaluate("() => window.__ycBackupTest ? window.__ycBackupTest.collect() : null")
    ok_collect = bool(bk) and bk.get('kind') == 'yichat-config-backup' \
        and 'yichat-api-keys' in bk['data'] and 'cq' in bk['data'] and 'other-app-key' not in bk['data']
    report('C1 工作台/备份卡/冷启动文案/验证徽标',
           bool(r['wb']) and bool(r['backup_card']) and '连接' in (r['sess_text'] or '') and r['ver_ok'] >= 2 and r['ver_no'] >= 1,
           f"wb={r['wb']} sess='{r['sess_text']}' chips ok={r['ver_ok']} no={r['ver_no']}")
    report('C2 备份收集（键集正确、不扫外键）', ok_collect,
           f"keys={sorted(bk['data'].keys()) if bk else None}")
    pg.evaluate("""(bk) => {
      localStorage.setItem('yichat-api-keys', 'CORRUPTED');
      localStorage.setItem('yichat-junk', 'STRAY');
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
    wb2 = pg.evaluate("() => !!document.getElementById('yc-wb')")
    ok_restore = bool(confirm) and bool(restored) and 'SECRET1' in restored and stray is None and other == 'KEEPME' and bool(wb2)
    report('C3 备份恢复全链路（还原/清多余键/不动外键/重载正常）', ok_restore,
           f'restored={str(restored)[:40]} stray_gone={stray is None} other={other}')
    report('C4 全程零页面错误', not errs, f'errs={errs[:3]}')
    pg.close()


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
