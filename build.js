'use strict';

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { spawnSync } = require('child_process');

const ROOT = __dirname;
const SRC_JS = path.join(ROOT, 'light-gallery.js');
const SRC_CSS = path.join(ROOT, 'light-gallery.css');
const DIST = path.join(ROOT, 'dist');
const SKIP_ZIP = process.argv.includes('--skip-zip');

function fail(message) {
  console.error('Ошибка: ' + message);
  process.exit(1);
}

function step(number, message) {
  console.log(`[${number}/4] ${message}`);
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buffer) {
  let crc = 0xffffffff;
  for (let i = 0; i < buffer.length; i++) {
    crc = CRC_TABLE[(crc ^ buffer[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function dosDateTime(date) {
  const time = (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2);
  const day = ((date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
  return { time, day };
}

function createZip(zipPath, files) {
  const parts = [];
  const central = [];
  let offset = 0;

  for (const file of files) {
    const name = path.basename(file);
    const data = fs.readFileSync(file);
    const compressed = zlib.deflateRawSync(data, { level: 9 });
    const { time, day } = dosDateTime(fs.statSync(file).mtime);
    const crc = crc32(data);

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0, 6);
    local.writeUInt16LE(8, 8);
    local.writeUInt16LE(time, 10);
    local.writeUInt16LE(day, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(compressed.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(Buffer.byteLength(name, 'utf8'), 26);
    local.writeUInt16LE(0, 28);
    parts.push(local, Buffer.from(name, 'utf8'), compressed);

    const entry = Buffer.alloc(46);
    entry.writeUInt32LE(0x02014b50, 0);
    entry.writeUInt16LE(20, 4);
    entry.writeUInt16LE(20, 6);
    entry.writeUInt16LE(0, 8);
    entry.writeUInt16LE(8, 10);
    entry.writeUInt16LE(time, 12);
    entry.writeUInt16LE(day, 14);
    entry.writeUInt32LE(crc, 16);
    entry.writeUInt32LE(compressed.length, 20);
    entry.writeUInt32LE(data.length, 24);
    entry.writeUInt16LE(Buffer.byteLength(name, 'utf8'), 28);
    entry.writeUInt32LE(offset, 42);
    central.push(Buffer.concat([entry, Buffer.from(name, 'utf8')]));

    offset += 30 + Buffer.byteLength(name, 'utf8') + compressed.length;
  }

  const centralBuf = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(centralBuf.length, 12);
  end.writeUInt32LE(offset, 16);

  fs.writeFileSync(zipPath, Buffer.concat([...parts, centralBuf, end]));
}

step(1, 'Проверка синтаксиса light-gallery.js...');
const check = spawnSync(process.execPath, ['--check', path.relative(ROOT, SRC_JS)], { cwd: ROOT });
if (check.status !== 0) {
  if (check.stdout) process.stdout.write(check.stdout);
  if (check.stderr) process.stderr.write(check.stderr);
  fail('в light-gallery.js есть синтаксические ошибки');
}

let esbuild;
try {
  esbuild = require('esbuild');
} catch (error) {
  fail('не найден пакет esbuild. Выполните "npm install" в папке проекта и повторите сборку');
}

step(2, 'Минификация light-gallery.js...');
const jsResult = esbuild.transformSync(fs.readFileSync(SRC_JS, 'utf8'), { loader: 'js', minify: true, charset: 'utf8' });
if (jsResult.errors && jsResult.errors.length) {
  jsResult.errors.forEach(error => console.error(error.text || error));
  fail('минификация JS не удалась');
}

step(3, 'Минификация light-gallery.css...');
const cssResult = esbuild.transformSync(fs.readFileSync(SRC_CSS, 'utf8'), { loader: 'css', minify: true, charset: 'utf8' });
if (cssResult.errors && cssResult.errors.length) {
  cssResult.errors.forEach(error => console.error(error.text || error));
  fail('минификация CSS не удалась');
}

fs.mkdirSync(DIST, { recursive: true });
const minJs = path.join(DIST, 'light-gallery.min.js');
const minCss = path.join(DIST, 'light-gallery.min.css');
fs.writeFileSync(minJs, jsResult.code);
fs.writeFileSync(minCss, cssResult.code);

if (SKIP_ZIP) {
  step(4, 'Архив пропущен (--skip-zip)');
} else {
  step(4, 'Упаковка dist/light-gallery.zip...');
  createZip(path.join(DIST, 'light-gallery.zip'), [minCss, minJs]);
}

console.log('');
console.log('Сборка успешно завершена. Содержимое dist/:');
for (const file of fs.readdirSync(DIST)) {
  const size = fs.statSync(path.join(DIST, file)).size;
  console.log(`  ${file} (${size} байт)`);
}
