import { VARS, METHODS, CLASSES, parseCSV, impute, evaluate, project, classify } from './analisis.js';

const $ = id => document.getElementById(id);
const f = (v, d = 3) => v.toLocaleString('id-ID', { maximumFractionDigits: d });
const COLORS = ['#c4571c', '#1f6f9f', '#7a3f9d'];
const table = (head, rows) => `<table><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr>${rows.join('')}</table>`;
const avg = a => a.reduce((s, v) => s + v, 0) / a.length;
const sum = a => a.reduce((s, v) => s + v, 0);

const rows = parseCSV(await (await fetch('data/sabangau_sample.csv')).text());
const raw = {}, full = {}, scores = {};
for (const k in VARS) {
  raw[k] = rows.map(r => r[k]);
  scores[k] = evaluate(raw[k], k);
  full[k] = impute(raw[k], METHODS[scores[k][0].method], k);
}

// Grafik garis SVG; null memutus garis.
function chart(from, to, lines, dots = [], limit) {
  const vals = [...lines.flatMap(l => l.v.slice(from, to)), ...dots.map(d => d.y)].filter(v => v !== null).concat(limit ?? []);
  const lo = Math.min(...vals), hi = Math.max(...vals), pad = (hi - lo) * 0.08 || 1;
  const x = i => 70 + (i - from) / Math.max(1, to - from - 1) * 710;
  const y = v => 270 - (v - lo + pad) / (hi - lo + 2 * pad) * 260;
  let s = '<svg viewBox="0 0 800 300" role="img" aria-label="Grafik deret waktu">';
  for (const v of [lo, (lo + hi) / 2, hi]) s += `<line x1="70" x2="780" y1="${y(v)}" y2="${y(v)}" stroke="#ddd"/><text x="0" y="${y(v) + 5}">${f(v, 2)}</text>`;
  if (limit !== undefined) s += `<line x1="70" x2="780" y1="${y(limit)}" y2="${y(limit)}" stroke="#a3202a" stroke-dasharray="6"/>`;
  for (const l of lines) {
    let d = '', pen = 'M';
    for (let i = from; i < to; i++) {
      const v = l.v[i];
      if (v === null || v === undefined) { pen = 'M'; continue; }
      d += `${pen}${x(i)},${y(v)}`; pen = 'L';
    }
    s += `<path d="${d}" fill="none" stroke="${l.c}" stroke-width="2.5"/>`;
  }
  for (const d of dots) s += `<circle cx="${x(d.i)}" cy="${y(d.y)}" r="5" fill="none" stroke="${d.c}" stroke-width="2"/>`;
  return s + `<text x="70" y="298">Hari ${from + 1}</text><text x="780" y="298" text-anchor="end">Hari ${to}</text></svg>`;
}

function drawData() {
  const k = $('var').value, a = raw[k];
  const gaps = a.flatMap((v, i) => v === null ? [i] : []);
  const zoom = $('zoom').checked && gaps.length;
  const from = zoom ? Math.max(0, gaps[0] - 8) : 0, to = zoom ? Math.min(a.length, gaps.at(-1) + 9) : a.length;
  const dots = Object.values(METHODS).flatMap((m, n) => {
    const v = impute(a, m, k);
    return gaps.map(i => ({ i, y: v[i], c: COLORS[n] }));
  });
  $('grafik').innerHTML = chart(from, to, [{ v: a, c: '#221c18' }], dots, k === 'wt' ? -0.4 : undefined)
    + `<p>Hitam: data asli. ${Object.keys(METHODS).map((m, n) => `<span style="color:${COLORS[n]}">○ ${m}</span>`).join(' ')}. Hari hilang: ${gaps.map(i => i + 1).join(', ') || 'tidak ada'}.</p>`;
  $('evaluasi').innerHTML = table(['Metode', 'RMSE', 'MAPE (%)'], scores[k].map((s, n) =>
    `<tr><td>${s.method}${n ? '' : ' (terbaik)'}</td><td>${f(s.rmse, 4)}</td><td>${f(s.mape, 2)}</td></tr>`));
}

function drawBulletin() {
  const end = +$('minggu').value, start = Math.max(0, end - 7);
  const week = k => full[k].slice(start, end);
  const level = (i, wt = full.wt[i]) => classify(wt, full.sm[i], sum(full.rf.slice(Math.max(0, i - 6), i + 1)));
  const now = level(end - 1), c = CLASSES[now];
  const forecast = project(full.wt.slice(0, end));
  const missing = Object.keys(VARS).reduce((n, k) => n + raw[k].slice(start, end).filter(v => v === null).length, 0);
  const change = full.wt[end - 1] - full.wt[start];
  const below = week('wt').filter(v => v < -0.4).length;
  $('periode').textContent = `Periode hari ke-${start + 1} sampai ke-${end}.`;
  const from = Math.max(0, end - 28);
  const observed = full.wt.slice(0, end);
  const future = [...Array(end - 1).fill(null), full.wt[end - 1], ...forecast];
  $('laporan').innerHTML = `
    <div class="status" style="--c:${c.color}">Status akhir periode<strong>${c.name}</strong>${c.action}</div>
    <p>Muka air tanah ${change < 0 ? 'turun' : 'naik'} ${f(Math.abs(change))} m selama periode ini dan berada di bawah ambang −0,4 m selama ${below} dari ${end - start} hari. ${missing} nilai sensor yang hilang diisi dengan imputasi.</p>
    <h3>Ringkasan minggu ini</h3>
    <div class="scroll">${table(['Variabel', 'Rata-rata', 'Terendah', 'Tertinggi'], Object.entries(VARS).map(([k, n]) =>
      `<tr><td>${n}</td><td>${f(avg(week(k)))}</td><td>${f(Math.min(...week(k)))}</td><td>${f(Math.max(...week(k)))}</td></tr>`))}</div>
    <h3>Muka air tanah dan proyeksi 4 hari</h3>
    ${chart(from, end + 4, [{ v: observed, c: '#3b2a20' }, { v: future, c: '#1f6f9f' }], [], -0.4)}
    <p>Cokelat: pengamatan. Biru: proyeksi. Garis putus merah: ambang −0,4 m.</p>
    <div class="scroll">${table(['Hari', 'Proyeksi (m)', 'Risiko*'], forecast.map((v, h) =>
      `<tr><td>${end + h + 1}</td><td>${f(v)}</td><td>${CLASSES[level(end - 1, v)].name}</td></tr>`))}</div>
    <p class="note">*Kelembapan dan hujan dianggap sama dengan kondisi akhir periode.</p>
    <h3>Aturan kelas dan tindakan</h3>
    <p>Dasar dari muka air (m): Rendah ≥ −0,4; Sedang ≥ −0,7; Tinggi ≥ −0,9; Ekstrem &lt; −0,9. Kelembapan &lt; 40% menaikkan satu tingkat; hujan 7 hari ≥ 0,05 menurunkan satu tingkat (minimal Sedang bila di bawah −0,4).</p>
    <div class="scroll">${table(['Kelas', 'Tindakan'], CLASSES.map(k => `<tr><td style="color:${k.color}"><b>${k.name}</b></td><td>${k.action}</td></tr>`))}</div>`;
}

for (let end = rows.length; end > 0; end -= 7) $('minggu').add(new Option(`Hari ${Math.max(1, end - 6)}–${end}`, end));
for (const k in VARS) $('var').add(new Option(VARS[k], k));
$('var').value = 'wt';
$('tabel').innerHTML = table(['Hari', ...Object.values(VARS)], rows.map((r, i) => `<tr><td>${r.day}</td>${Object.keys(VARS).map(k =>
  `<td${r[k] === null ? ' class="miss"' : ''}>${f(full[k][i], 4)}${r[k] === null ? '*' : ''}</td>`).join('')}</tr>`));
$('minggu').onchange = drawBulletin;
$('var').onchange = $('zoom').onchange = drawData;
$('cetak').onclick = () => window.print();
$('ekspor').onclick = () => {
  const csv = ['hari,' + Object.keys(VARS), ...rows.map((r, i) => [r.day, ...Object.keys(VARS).map(k => full[k][i])])].join('\n');
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([csv], { type: 'text/csv' })), download: 'sabangau_imputasi.csv' });
  a.click();
};
drawBulletin();
drawData();
