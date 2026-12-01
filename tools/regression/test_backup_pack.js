// backup-pack 独立单测（node 运行，不经 Playwright）：
//   node tools/regression/test_backup_pack.js
// 造一个假 Partitions 树 → 打包 → 解回 staging → 启动替换 → 逐项比对：
// 白名单外文件（Cache/Service Worker）不得入包、登录态文件字节一致、
// 旧 partition 被整体替换。
const fs = require('fs');
const os = require('os');
const path = require('path');
const bp = require('../../src/backup-pack');

let fails = 0;
function ok(name, cond, detail) {
  console.log((cond ? 'PASS ' : 'FAIL ') + name + (detail ? ' | ' + detail : ''));
  if (!cond) fails++;
}
function wfile(p, data) { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, data); }

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ycbp-'));
const partsDir = path.join(tmp, 'Partitions');
const wa = path.join(partsDir, 'wa-acc1');
const tg = path.join(partsDir, 'tg-acc2');
// WhatsApp 形态：IndexedDB 里放二进制令牌；带 Cache / Service Worker 垃圾
wfile(path.join(wa, 'IndexedDB', 'https_web.whatsapp.com_0.indexeddb.leveldb', '000003.log'), Buffer.from([0, 1, 2, 250, 251, 3, 9]));
wfile(path.join(wa, 'IndexedDB', 'https_web.whatsapp.com_0.indexeddb.leveldb', 'LOCK'), '');
wfile(path.join(wa, 'Local Storage', 'leveldb', '000005.ldb'), 'wa-local');
wfile(path.join(wa, 'Cookies'), 'cookie-bin');
wfile(path.join(wa, 'Cache', 'Cache_Data', 'big'), Buffer.alloc(100000, 7));
wfile(path.join(wa, 'Service Worker', 'CacheStorage', 'x'), 'sw-cache');
// Telegram 形态：Local Storage 令牌；外加一个空 partition（无登录态文件）
wfile(path.join(tg, 'Local Storage', 'leveldb', '000007.ldb'), 'tg-auth-token');
wfile(path.join(tg, 'Session Storage', '000003.log'), 'tg-sess');
fs.mkdirSync(path.join(partsDir, 'empty-acc'), { recursive: true });

const { entries, parts } = bp.collectPartitionEntries(partsDir);
ok('收集：只含两个有登录态的 partition', JSON.stringify(parts) === JSON.stringify(['tg-acc2', 'wa-acc1']), 'parts=' + parts.join(','));
const names = entries.map((e) => e.name);
ok('收集：白名单内文件入包', names.includes('partitions/wa-acc1/IndexedDB/https_web.whatsapp.com_0.indexeddb.leveldb/000003.log') && names.includes('partitions/tg-acc2/Local Storage/leveldb/000007.ldb'), names.length + ' files');
ok('收集：Cache/Service Worker/LOCK 不入包', !names.some((n) => n.includes('Cache') || n.includes('Service Worker') || n.endsWith('/LOCK')), '');

// 3.9.10 容错：单个文件读失败（模拟 EBUSY 被锁）只跳过并记录，其余照常收集
const origRead = fs.readFileSync;
fs.readFileSync = function (p, ...rest) {
  if (String(p).endsWith(path.join('tg-acc2', 'Local Storage', 'leveldb', '000007.ldb'))) { const e = new Error('EBUSY: resource busy or locked'); e.code = 'EBUSY'; throw e; }
  return origRead.call(fs, p, ...rest);
};
let tol = null, tolThrew = false;
try { tol = bp.collectPartitionEntries(partsDir); } catch (e) { tolThrew = true; }
fs.readFileSync = origRead;
ok('容错：单文件被锁不中断收集', !tolThrew && !!tol && tol.skipped.includes('tg-acc2/Local Storage/leveldb/000007.ldb'), tolThrew ? 'threw' : ('skipped=' + (tol ? tol.skipped.join(',') : '')));
ok('容错：其余文件照常收集、partition 仍计数', !!tol && tol.entries.some((e) => e.name.includes('wa-acc1')) && tol.parts.includes('tg-acc2') && tol.entries.every((e) => Buffer.isBuffer(e.data)), '');

const zipPath = path.join(tmp, 'out.zip');
const json = JSON.stringify({ app: 'YiChat', kind: 'yichat-config-backup', data: { 'yichat-api-keys': '[]' } });
const res = bp.zipWrite([{ name: 'backup.json', data: Buffer.from(json, 'utf8') }, ...entries], zipPath);
ok('打包：zip 生成', res.files === entries.length + 1 && res.bytes > 0, res.bytes + 'B');

const buf = fs.readFileSync(zipPath);
const list = bp.zipReadList(buf);
const bj = list.find((e) => e.name === 'backup.json');
ok('解包：backup.json 内容一致', bp.zipExtractEntry(buf, bj).toString('utf8') === json, '');
const staging = path.join(tmp, 'staging');
const gotParts = bp.extractPartitions(buf, list, staging);
ok('解包：staging 落盘名单一致', JSON.stringify(gotParts.sort()) === JSON.stringify(['tg-acc2', 'wa-acc1']), gotParts.join(','));
const token = fs.readFileSync(path.join(staging, 'wa-acc1', 'IndexedDB', 'https_web.whatsapp.com_0.indexeddb.leveldb', '000003.log'));
ok('解包：二进制令牌字节一致', token.equals(Buffer.from([0, 1, 2, 250, 251, 3, 9])), '');

// 模拟目标机已有同名旧 partition（内容不同）→ 启动替换后应为备份内容
wfile(path.join(wa, 'Local Storage', 'leveldb', '000005.ldb'), 'OLD-CONTENT');
bp.applyStagedPartitions(partsDir, staging, gotParts);
const after = fs.readFileSync(path.join(wa, 'Local Storage', 'leveldb', '000005.ldb'), 'utf8');
ok('替换：旧 partition 被备份内容覆盖', after === 'wa-local', after);
ok('替换：staging 已清、无 .pre-restore 残留', !fs.existsSync(staging) && !fs.existsSync(wa + '.pre-restore'), '');

fs.rmSync(tmp, { recursive: true, force: true });
console.log(fails ? `backup-pack 单测：${fails} 项失败` : 'backup-pack 单测：全过');
process.exit(fails ? 1 : 0);
