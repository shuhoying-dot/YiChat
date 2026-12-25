const fs = require('fs');
const p = 'src/renderer/dist/assets/index-Dl50fv36.css';
let s = fs.readFileSync(p, 'utf8');

// 修复（3.9.12）：账号多时默认分组列表显示不全、超出部分不可达。
// 真机报告（2026-12-25）：Telegram 加了 8 个账号，竖排只显示 7 个，
// 第 8 个看不到；置顶到最上方能显示，收起窄条能显示头像，展开/最大化
// 都不完整。根因：.sess-side 是 flex column，但分组外层 div 无 flex/
// min-height:0 约束，.sess-acc-list 虽有 overflow-y:auto，高度却被内容
// 撑开、overflow 永不触发，超出面板高度的卡片被裁掉且无滚动（置顶
// 排序在前所以能看见）。fixture 用真实 CSS+真实 DOM 结构复现：760px
// 高时 7 张刚好、8 张时第 8 张 bottom=826 被裁、canScroll=false。
// 修法：分组容器与列表加 flex/min-height:0，列表内部滚动；窄条
// .yc-narrow-cards 同理补 flex:1/min-height:0，账号再多也能滚。
const fix = `
/* —— 3.9.12：账号列表内部滚动（分组容器+列表 flex 约束，防多账号裁切） —— */
.sess-side>div:has(>.sess-acc-list){display:flex;flex-direction:column;flex:0 1 auto;min-height:0}
.sess-side>div:has(>.sess-acc-list)>.sess-group-head{flex:none}
.sess-acc-list{flex:1 1 auto;min-height:0;overflow-y:auto}
#yc-narrow-col .yc-narrow-cards{flex:1 1 auto;min-height:0}
`;
if (s.includes('3.9.12：账号列表内部滚动')) {
  console.log('acc-list scroll fix: ALREADY PATCHED');
} else {
  s += fix;
  fs.writeFileSync(p, s);
  console.log('acc-list scroll fix: patched');
}
console.log('done');
