#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { randomBytes } = require('node:crypto');

const root = path.resolve(__dirname, '../../../../');
const qrRoot = path.join(root, 'QRs');
const indexPath = path.join(qrRoot, 'codigosQR_existentes.csv');
const baseUrl = 'https://qr-generator-swart-phi.vercel.app';
const usage = 'Uso: node .agents/skills/generar-qrs-dinamicos/scripts/generar.js <cantidad> <tipo> [etiqueta]';

function csvCell(value) {
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function parseCsvLine(line) {
  const fields = [];
  let field = '', quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quoted && c === '"' && line[i + 1] === '"') { field += '"'; i++; }
    else if (c === '"') quoted = !quoted;
    else if (c === ',' && !quoted) { fields.push(field); field = ''; }
    else field += c;
  }
  fields.push(field);
  return fields;
}

function readIndex() {
  if (!fs.existsSync(indexPath)) throw new Error(`No existe el registro obligatorio: ${indexPath}`);
  const text = fs.readFileSync(indexPath, 'utf8').replace(/^\uFEFF/, '').trimEnd();
  const lines = text.split(/\r?\n/);
  if (lines.shift() !== 'numero,codigo,url') throw new Error('El encabezado de codigosQR_existentes.csv debe ser numero,codigo,url. No se generó nada.');
  const rows = lines.filter(Boolean).map(parseCsvLine);
  if (rows.some((row) => row.length !== 3 || !row[1])) throw new Error('El CSV general contiene filas inválidas. No se generó nada.');
  return rows;
}

function slug(value) {
  const result = value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  if (!result) throw new Error('El tipo debe contener letras o números.');
  return result;
}

function makeSvg(qr, value) {
  qr.addData(value);
  qr.make();
  const n = qr.getModuleCount();
  const squares = [];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    if (qr.isDark(y, x)) squares.push(`M${x + 4},${y + 4}h1v1h-1z`);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n + 8} ${n + 8}" width="600" height="600" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path fill="#000" d="${squares.join('')}"/></svg>`;
}

function main() {
  const [amountRaw, typeRaw, ...labelParts] = process.argv.slice(2);
  const amount = Number(amountRaw);
  if (!Number.isSafeInteger(amount) || amount < 1 || amount > 500 || !typeRaw) {
    console.error(`${usage}\nLa cantidad debe estar entre 1 y 500.`);
    process.exitCode = 2;
    return;
  }
  const type = slug(typeRaw);
  const label = labelParts.join(' ').trim();
  fs.mkdirSync(qrRoot, { recursive: true });
  const lockPath = `${indexPath}.lock`;
  let lock;
  try { lock = fs.openSync(lockPath, 'wx'); }
  catch { throw new Error('No se pudo reservar el registro; otra generación podría estar en curso. Reintenta más tarde.'); }

  let staging;
  try {
    const rows = readIndex();
    const codes = new Set(rows.map((row) => row[1]));
    // The global CSV is authoritative; also guard against earlier folders whose rows were not indexed.
    for (const dirent of fs.readdirSync(qrRoot, { withFileTypes: true })) {
      if (!dirent.isDirectory()) continue;
      const lotDir = path.join(qrRoot, dirent.name);
      for (const file of fs.readdirSync(lotDir)) {
        const match = file.match(/^QR-\d+-([A-Za-z0-9_-]{8})\.svg$/);
        if (match) codes.add(match[1]);
      }
    }
    const entries = [];
    while (entries.length < amount) {
      const code = randomBytes(6).toString('base64url');
      if (codes.has(code)) continue;
      codes.add(code);
      entries.push({ numero: entries.length + 1, codigo: code, url: `${baseUrl}/r/${code}` });
    }

    // Load the QR encoder already vendored by this project; no package install/network is needed.
    vm.runInThisContext(fs.readFileSync(path.join(root, 'vendor', 'qrcode.js'), 'utf8'), { filename: 'vendor/qrcode.js' });
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/T/, '_').slice(0, 15);
    const timeSafeStamp = `${stamp.slice(0, 8)}_${stamp.slice(9, 11)}-${stamp.slice(11, 13)}-${stamp.slice(13, 15)}`;
    const folderName = `QR${timeSafeStamp}_${type}`;
    const finalDir = path.join(qrRoot, folderName);
    if (fs.existsSync(finalDir)) throw new Error(`La carpeta ya existe y no se sobrescribirá: ${finalDir}`);
    staging = path.join(qrRoot, `.generando-${randomBytes(6).toString('hex')}`);
    fs.mkdirSync(staging);

    const cards = [];
    for (const entry of entries) {
      const file = `QR-${String(entry.numero).padStart(2, '0')}-${entry.codigo}.svg`;
      const qr = qrcode(0, 'M');
      const svg = makeSvg(qr, entry.url);
      fs.writeFileSync(path.join(staging, file), svg, 'utf8');
      cards.push(`<article class="card"><img src="${file}" alt="QR ${entry.numero}"><strong>QR ${entry.numero}</strong><code>${entry.codigo}</code></article>`);
    }
    const csv = ['numero,codigo,url', ...entries.map((e) => [e.numero, e.codigo, e.url].map(csvCell).join(','))].join('\n') + '\n';
    fs.writeFileSync(path.join(staging, 'codigos.csv'), csv, 'utf8');
    fs.writeFileSync(path.join(staging, `Imprimir-${amount}-QR.html`), `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Lote de ${amount} códigos QR</title><style>@page{size:A4 portrait;margin:9mm}*{box-sizing:border-box}body{margin:0;font:10pt Arial,sans-serif;color:#111}.sheet{display:grid;grid-template-columns:repeat(4,1fr);grid-template-rows:repeat(5,1fr);height:279mm;gap:2mm;page-break-after:always}.sheet:last-child{page-break-after:auto}.card{border:.25mm solid #bbb;border-radius:2mm;display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:0;page-break-inside:avoid}.card img{width:34mm;height:34mm}.card strong{margin-top:1mm;font-size:9pt}.card code{margin-top:.5mm;font:7pt monospace}@media screen{body{background:#ddd;padding:16px}.sheet{max-width:192mm;margin:0 auto 16px;background:#fff;box-shadow:0 1px 5px #888}}@media print{.sheet{margin:0}}</style></head><body>${Array.from({ length: Math.ceil(amount / 20) }, (_, i) => `<main class="sheet">${cards.slice(i * 20, (i + 1) * 20).join('')}</main>`).join('')}</body></html>`, 'utf8');
    fs.writeFileSync(path.join(staging, 'LEEME.txt'), `Lote de ${amount} QR dinámicos de tipo ${typeRaw}${label ? ` (${label})` : ''}.\n\nLos QR apuntan a ${baseUrl}/r/<codigo> y están pendientes de activación.\nImpresión: abre Imprimir-${amount}-QR.html e imprime en A4 a escala 100 %.\nActivación: en la aplicación, introduce la URL destino, el código impreso y guarda con la clave de administración.\nEl CSV relaciona cada código con su URL permanente. Conserva este listado para activar los QR.\n`, 'utf8');

    // Publish the folder, then atomically replace the global registry while holding the lock.
    fs.renameSync(staging, finalDir);
    staging = null;
    const firstGlobalNumber = rows.reduce((max, row) => Math.max(max, Number(row[0]) || 0), 0) + 1;
    const updated = [...rows, ...entries.map((e, i) => [firstGlobalNumber + i, e.codigo, e.url])];
    const tmpIndex = `${indexPath}.${process.pid}.tmp`;
    fs.writeFileSync(tmpIndex, ['numero,codigo,url', ...updated.map((row) => row.map(csvCell).join(','))].join('\n') + '\n', 'utf8');
    fs.renameSync(tmpIndex, indexPath);
    console.log(`Lote creado: ${finalDir}\nCódigos: ${amount}\nTipo: ${typeRaw}\nEstado: pendientes de activación.`);
  } finally {
    if (staging && fs.existsSync(staging)) fs.rmSync(staging, { recursive: true, force: true });
    if (lock !== undefined) fs.closeSync(lock);
    try { fs.unlinkSync(lockPath); } catch {}
  }
}

try { main(); }
catch (error) { console.error(`Error: ${error.message}`); process.exitCode = 1; }
