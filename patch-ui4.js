const fs = require('fs');
const p = 'src/renderer/dist/assets/index-VcmNZFOh.js';
let s = fs.readFileSync(p, 'utf8');
let changed = 0;

function rep(name, oldStr, newStr) {
  if (s.includes(newStr)) { console.log(name + ': ALREADY PATCHED'); return; }
  if (!s.includes(oldStr)) { console.log(name + ': PATTERN MISS'); process.exit(1); }
  s = s.replace(oldStr, newStr);
  changed++;
  console.log(name + ': patched');
}

// 修复（3.9.11）：平台页「页面加载失败」误报。did-fail-load 处理器原来不分
// 主/子框架、也不滤 ERR_ABORTED，页面内任一子框架加载失败或被中断就把整个
// 平台页判为 failed，且 did-stop-loading 不清除 failed，遮罩盖住正常页面
// 不恢复。典型触发：Telegram K 往上翻聊天记录批量加载旧消息/媒体时子框架
// 加载被中断。真机证据（2026-12-17）：失败画面下页面 DOM 完整、overlay
// 正常扫描、翻译成功。改为只认主框架真失败：子框架失败与 ERR_ABORTED(-3)
// 直接忽略，真断网仍照常报。
const oldFail = 'a=e=>{y(`failed`);let t=e&&e.errorDescription?f(`pwv.failDetail`,{desc:e.errorDescription,code:e.errorCode}):f(`pwv.noNetwork`);S(t);let n=D.current.onStateChange;n&&n(`failed`)}';
const newFail = 'a=e=>{if(e&&(e.isMainFrame===false||e.errorCode===-3))return;y(`failed`);let t=e&&e.errorDescription?f(`pwv.failDetail`,{desc:e.errorDescription,code:e.errorCode}):f(`pwv.noNetwork`);S(t);let n=D.current.onStateChange;n&&n(`failed`)}';
rep('did-fail-load main-frame only', oldFail, newFail);

if (changed) fs.writeFileSync(p, s);
console.log('done, changed=' + changed);
