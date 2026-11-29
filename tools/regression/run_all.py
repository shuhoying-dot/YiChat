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


def suite_overlay(b):
    def scenario(url, wait_s, end_check=None, viewport=None):
        pg = b.new_page(viewport=viewport or {'width': 1242, 'height': 864})
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:120]))
        pg.add_init_script(INIT)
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
    sent, _, errs = scenario(base + '/whatsapp/?open=1', 14)
    report('A3 WA 被动抓取', bool(named(sent)) and not errs, f'sends={len(sent)} errs={errs[:2]}')
    sent, _, errs = scenario(base + '/whatsapp/', 45,
                             "() => document.getElementById('wa-panel').style.display === 'none' && (window.__sent || []).some(x => x.ch === 'scrm:profile' && x.payload && x.payload.name)")
    report('A4 WA 自动抓取', bool(named(sent)) and not errs, f'sends={len(sent)} errs={errs[:2]}')
    # A8/A9 商家版整页（仿真 whatsapp-20261127-232552 真机布局：列表列 420 常驻、
    # 整页壳 left=420；旧判据在此布局下误杀，2026-11-27 Mac 实测识别一次未触发）
    # 注意：自动场景的 end_check 必须同时验「已抓到带名字资料」，只验「面板已关」
    # 会在开局（面板本来就是关的）被 avatar-only 发送提前触发收工，自动流程
    # （9 秒才第一次尝试）还没跑就判失败——A9 曾因此假失败、A4 曾因此假通过。
    sent, _, errs = scenario(base + '/whatsapp-biz/?open=1', 14)
    report('A8 WA 商家整页被动抓取', bool(named(sent)) and not errs, f'sends={len(sent)} errs={errs[:2]}')
    sent, _, errs = scenario(base + '/whatsapp-biz/', 45,
                             "() => document.getElementById('wa-biz').style.display === 'none' && (window.__sent || []).some(x => x.ch === 'scrm:profile' && x.payload && x.payload.name)")
    report('A9 WA 商家整页自动抓取', bool(named(sent)) and not errs, f'sends={len(sent)} errs={errs[:2]}')

    # A10–A12 Windows 宽窗（1529×968）真机布局（快照 whatsapp-20261129-124526 / -2）：
    # 商家整页内容列被拉宽到 1000（旧判据 560–840 摸不到）；个人号打开的是设置主页
    # （页眉只有账号名、无返回钮，照片下方是带图标的菜单行，页内无电话）。
    VP_WIN = {'width': 1529, 'height': 968}
    sent, _, errs = scenario(base + '/whatsapp-win-biz/?open=1', 14, viewport=VP_WIN)
    ok10 = any(x.get('payload', {}).get('name') == 'AXPM Services' and x.get('payload', {}).get('phone') for x in sent)
    report('A10 WA 商家整页被动抓取（Windows 宽窗）', ok10 and not errs,
           f'sends={len(sent)} names={[x.get("payload", {}).get("name") for x in sent]} errs={errs[:2]}')
    sent, _, errs = scenario(base + '/whatsapp-win-biz/', 45,
                             "() => document.getElementById('wa-biz').style.display === 'none' && (window.__sent || []).some(x => x.ch === 'scrm:profile' && x.payload && x.payload.name)",
                             viewport=VP_WIN)
    ok11 = any(x.get('payload', {}).get('name') == 'AXPM Services' and x.get('payload', {}).get('phone') for x in sent)
    report('A11 WA 商家整页自动抓取（Windows 宽窗）', ok11 and not errs,
           f'sends={len(sent)} names={[x.get("payload", {}).get("name") for x in sent]} errs={errs[:2]}')
    sent, _, errs = scenario(base + '/whatsapp-win-settings/', 45,
                             "() => document.getElementById('wa-settings').style.display === 'none' && (window.__sent || []).some(x => x.ch === 'scrm:profile' && x.payload && x.payload.name)",
                             viewport=VP_WIN)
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
                             viewport=VP_WIN)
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
                             viewport=VP_NARROW)
    ok14 = any(x.get('payload', {}).get('name') == 'Ching' for x in sent)
    report('A14 WA 设置主页自动抓取（窄窗 657·根部门）', ok14 and not errs,
           f'sends={len(sent)} names={[x.get("payload", {}).get("name") for x in sent]} errs={errs[:2]}')

    # A15 伪元素头像（1529）：照片自身 bg=none、无后代，图在 ::before 背景里
    sent, _, errs = scenario(base + '/whatsapp-win-settings-pseudo/', 45,
                             "() => document.getElementById('wa-settings').style.display === 'none' && (window.__sent || []).some(x => x.ch === 'scrm:profile' && x.payload && x.payload.name)",
                             viewport=VP_WIN)
    ok15 = any(x.get('payload', {}).get('name') == 'Ching' for x in sent)
    report('A15 WA 设置主页自动抓取（伪元素头像·媒体门）', ok15 and not errs,
           f'sends={len(sent)} names={[x.get("payload", {}).get("name") for x in sent]} errs={errs[:2]}')

    # A16 diag 必达：面板永不匹配 + 第 6 次点击后就绪门翻 false（真机冻结签名）
    pg = b.new_page(viewport=VP_WIN)
    errs16 = []
    pg.on('pageerror', lambda e: errs16.append(str(e)[:120]))
    pg.add_init_script(INIT)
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
            suite_toggle(b)
            suite_workbench(b)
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
