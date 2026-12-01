'use strict';
// YiChat 备份包（3.9.9）：把配置 JSON + 各账号 partition 的登录态目录打成
// 一个 ZIP（手写 ZIP 格式：本地头 + 中央目录，deflate/raw 由 zlib 提供），
// 并能解回。只用 Node 内置模块（fs/path/zlib），不依赖 Electron，可独立
// 用 node 做单元测试（tools/regression/test_backup_pack.js）。
//
// 登录态范围（白名单，控制体积与风险）：每个 partition 目录只收
//   Local Storage / IndexedDB / Session Storage / Network（新版 Cookie）
//   Cookies / Cookies-journal / Preferences
// WhatsApp Web 的登录令牌在 IndexedDB、Telegram Web 的在 Local Storage，
// 这两处是免扫码的关键；缓存、Service Worker、媒体文件一律不带。
// 注意：平台是否承认移植过去的登录态由平台决定，本模块只保证文件完整。

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const PARTITION_INCLUDE = ['Local Storage', 'IndexedDB', 'Session Storage', 'Network', 'Cookies', 'Cookies-journal', 'Preferences'];
const SKIP_FILE = /^(SingletonLock|SingletonCookie|SingletonSocket|LOCK)$/;

// ---------- CRC32 ----------
const CRC_TABLE = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    t[n] = c;
  }
  return t;
})();
function crc32(buf) {
  let c = 0xFFFFFFFF;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}

// ---------- 打包 ----------
// entries: [{ name: 'backup.json', data: Buffer } | { name, file: absPath }]
function zipWrite(entries, outPath) {
  const chunks = [];
  const central = [];
  let offset = 0;
  for (const e of entries) {
    const data = e.data || fs.readFileSync(e.file);
    const nameBuf = Buffer.from(e.name, 'utf8');
    const crc = crc32(data);
    let method = 0;
    let stored = data;
    if (data.length > 64) {
      const def = zlib.deflateRawSync(data, { level: 6 });
      if (def.length < data.length) { method = 8; stored = def; }
    }
    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0);
    lh.writeUInt16LE(20, 4);
    lh.writeUInt16LE(0x0800, 6); // UTF-8 文件名
    lh.writeUInt16LE(method, 8);
    lh.writeUInt16LE(0, 10); lh.writeUInt16LE(0x21, 12); // 时间/日期占位
    lh.writeUInt32LE(crc, 14);
    lh.writeUInt32LE(stored.length, 18);
    lh.writeUInt32LE(data.length, 22);
    lh.writeUInt16LE(nameBuf.length, 26);
    lh.writeUInt16LE(0, 28);
    chunks.push(lh, nameBuf, stored);
    const ch = Buffer.alloc(46);
    ch.writeUInt32LE(0x02014b50, 0);
    ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6);
    ch.writeUInt16LE(0x0800, 8);
    ch.writeUInt16LE(method, 10);
    ch.writeUInt16LE(0, 12); ch.writeUInt16LE(0x21, 14);
    ch.writeUInt32LE(crc, 16);
    ch.writeUInt32LE(stored.length, 20);
    ch.writeUInt32LE(data.length, 24);
    ch.writeUInt16LE(nameBuf.length, 28);
    ch.writeUInt32LE(offset, 42);
    central.push(Buffer.concat([ch, nameBuf]));
    offset += lh.length + nameBuf.length + stored.length;
  }
  const cdSize = central.reduce((s, b) => s + b.length, 0);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(cdSize, 12);
  end.writeUInt32LE(offset, 16);
  fs.writeFileSync(outPath, Buffer.concat([...chunks, ...central, end]));
  return { files: entries.length, bytes: fs.statSync(outPath).size };
}

// ---------- 解包 ----------
function zipReadList(buf) {
  // 从尾部找 EOCD
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 22 - 65536); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('不是 ZIP 文件');
  const count = buf.readUInt16LE(eocd + 10);
  let off = buf.readUInt32LE(eocd + 16);
  const out = [];
  for (let n = 0; n < count; n++) {
    if (buf.readUInt32LE(off) !== 0x02014b50) throw new Error('ZIP 中央目录损坏');
    const method = buf.readUInt16LE(off + 10);
    const crc = buf.readUInt32LE(off + 16);
    const csize = buf.readUInt32LE(off + 20);
    const usize = buf.readUInt32LE(off + 24);
    const nlen = buf.readUInt16LE(off + 28);
    const elen = buf.readUInt16LE(off + 30);
    const clen = buf.readUInt16LE(off + 32);
    const lhofs = buf.readUInt32LE(off + 42);
    const name = buf.toString('utf8', off + 46, off + 46 + nlen);
    out.push({ name, method, crc, csize, usize, lhofs });
    off += 46 + nlen + elen + clen;
  }
  return out;
}
function zipExtractEntry(buf, ent) {
  let off = ent.lhofs;
  if (buf.readUInt32LE(off) !== 0x04034b50) throw new Error('ZIP 本地头损坏');
  const nlen = buf.readUInt16LE(off + 26);
  const elen = buf.readUInt16LE(off + 28);
  const start = off + 30 + nlen + elen;
  const raw = buf.subarray(start, start + ent.csize);
  const data = ent.method === 8 ? zlib.inflateRawSync(raw) : Buffer.from(raw);
  if (data.length !== ent.usize) throw new Error('ZIP 条目大小不符：' + ent.name);
  if (crc32(data) !== undefined && ent.crc !== undefined && crc32(data) !== ent.crc) throw new Error('ZIP 条目 CRC 不符：' + ent.name);
  return data;
}

// ---------- partition 收集/还原 ----------
function walkFiles(root, base, acc) {
  let ents;
  try { ents = fs.readdirSync(root, { withFileTypes: true }); } catch (e) { return; }
  for (const de of ents) {
    const full = path.join(root, de.name);
    const rel = base ? base + '/' + de.name : de.name;
    if (de.isDirectory()) walkFiles(full, rel, acc);
    else if (de.isFile() && !SKIP_FILE.test(de.name)) acc.push({ rel, full });
  }
}
// partitionsDir 下每个子目录是一个账号 partition；返回 zip 条目表
// [{ name: 'partitions/<dir>/<rel>', file }] 与 partition 名单。
function collectPartitionEntries(partitionsDir) {
  // 3.9.10：文件在此处就读进内存并逐个容错——单个文件读不到（被占用/
  // 损坏）只记进 skipped 跳过，绝不让整个导出失败。3.9.9 时读取发生在
  // zipWrite 里，运行中进程锁着的 Cookies（EBUSY）一抛就全盘失败；
  // 现在导出改在重启后、会话创建前采集（见 main.js 的待导出标记），
  // 锁已释放，这里是第二道防线。返回的 entries 恒带 data、不带 file。
  const entries = [];
  const parts = [];
  const skipped = [];
  let dirs = [];
  try { dirs = fs.readdirSync(partitionsDir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name); } catch (e) { return { entries, parts, skipped }; }
  for (const dir of dirs.sort()) {
    const acc = [];
    for (const inc of PARTITION_INCLUDE) {
      const p = path.join(partitionsDir, dir, inc);
      let st = null;
      try { st = fs.statSync(p); } catch (e) {}
      if (!st) continue;
      if (st.isDirectory()) walkFiles(p, inc, acc);
      else if (st.isFile() && !SKIP_FILE.test(inc)) acc.push({ rel: inc, full: p });
    }
    let got = 0;
    for (const f of acc) {
      try {
        entries.push({ name: 'partitions/' + dir + '/' + f.rel, data: fs.readFileSync(f.full) });
        got++;
      } catch (e) { skipped.push(dir + '/' + f.rel); }
    }
    if (got) parts.push(dir);
  }
  return { entries, parts, skipped };
}
// 把 zip 中的 partitions/<dir>/... 解到 stagingDir/<dir>/...，返回名单
function extractPartitions(buf, list, stagingDir) {
  const parts = new Set();
  for (const ent of list) {
    if (!ent.name.startsWith('partitions/')) continue;
    const rest = ent.name.slice('partitions/'.length);
    const slash = rest.indexOf('/');
    if (slash <= 0) continue;
    const dir = rest.slice(0, slash);
    const rel = rest.slice(slash + 1);
    if (dir.includes('..') || rel.includes('..')) continue;
    const dest = path.join(stagingDir, dir, ...rel.split('/'));
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, zipExtractEntry(buf, ent));
    parts.add(dir);
  }
  return [...parts];
}
// 启动时调用：把 stagingDir/<dir> 整体替换 partitionsDir/<dir>（旧的先挪走再删）
function applyStagedPartitions(partitionsDir, stagingDir, parts) {
  for (const dir of parts) {
    if (dir.includes('..') || dir.includes('/') || dir.includes('\\')) continue;
    const src = path.join(stagingDir, dir);
    const dst = path.join(partitionsDir, dir);
    if (!fs.existsSync(src)) continue;
    const old = dst + '.pre-restore';
    try { fs.rmSync(old, { recursive: true, force: true }); } catch (e) {}
    try { if (fs.existsSync(dst)) fs.renameSync(dst, old); } catch (e) {}
    fs.mkdirSync(partitionsDir, { recursive: true });
    try { fs.renameSync(src, dst); }
    catch (e) { fs.cpSync(src, dst, { recursive: true }); fs.rmSync(src, { recursive: true, force: true }); }
    try { fs.rmSync(old, { recursive: true, force: true }); } catch (e) {}
  }
  try { fs.rmSync(stagingDir, { recursive: true, force: true }); } catch (e) {}
}

module.exports = { crc32, zipWrite, zipReadList, zipExtractEntry, collectPartitionEntries, extractPartitions, applyStagedPartitions, PARTITION_INCLUDE };
