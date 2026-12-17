// Perhitungan inti (ditulis sendiri, tanpa pustaka)
const VARS = { wt: ['Muka air tanah', 'm'], sm: ['Kelembapan tanah', '%'], rf: ['Curah hujan', 'satuan CSV'], temp: ['Suhu', '°C'] };
const KELAS = [
  ['Rendah', 'Patroli rutin dan pantau sensor.'],
  ['Sedang', 'Periksa sekat kanal dan tambah frekuensi patroli.'],
  ['Tinggi', 'Lakukan pembasahan, larang pembakaran, siagakan regu pemadam.'],
  ['Ekstrem', 'Patroli harian, siapkan pompa dan sumber air, koordinasi dengan BPBD.']
];

function parseCSV(text) {
  const rows = text.split(/[\r\n]+/).filter(Boolean).map(line => {
    const out = ['']; let q = false;
    for (const c of line) {
      if (c === '"') q = !q; else if (c === ',' && !q) out.push(''); else out[out.length - 1] += c;
    }
    return out;
  });
  const head = rows.shift().map(h => h.trim().toLowerCase());
  const col = n => { const i = head.indexOf(n); if (i < 0) throw new Error('Kolom tidak ada: ' + n); return i; };
  const num = s => { const v = (s || '').trim().replace(',', '.'); return v === '' || isNaN(v) ? null : Number(v); };
  const map = { day: 'day-', temp: 'temperature', wt: 'water table', sm: 'soil moisture', rf: 'rainfall' };
  const d = {};
  for (const k in map) { const i = col(map[k]); d[k] = rows.map(r => num(r[i])); }
  return d;
}

const known = a => a.map((v, i) => [i, v]).filter(p => p[1] !== null);

function linear(a) {
  const k = known(a);
  return a.map((v, i) => {
    if (v !== null) return v;
    const r = k.findIndex(p => p[0] > i);
    if (r === 0) return k[0][1];
    if (r < 0) return k[k.length - 1][1];
    const [x0, y0] = k[r - 1], [x1, y1] = k[r];
    return y0 + (y1 - y0) * (i - x0) / (x1 - x0);
  });
}

// Spline kubik natural (algoritma Thomas untuk turunan kedua)
function spline(a) {
  const k = known(a), n = k.length, x = k.map(p => p[0]), y = k.map(p => p[1]);
  const m = Array(n).fill(0), c = Array(n).fill(0), z = Array(n).fill(0);
  for (let i = 1; i < n - 1; i++) {
    const h0 = x[i] - x[i - 1], h1 = x[i + 1] - x[i];
    const den = 2 * (h0 + h1) - h0 * c[i - 1];
    c[i] = h1 / den;
    z[i] = (6 * ((y[i + 1] - y[i]) / h1 - (y[i] - y[i - 1]) / h0) - h0 * z[i - 1]) / den;
  }
  for (let i = n - 2; i > 0; i--) m[i] = z[i] - c[i] * m[i + 1];
  const edge = linear(a);
  return a.map((v, t) => {
    if (v !== null) return v;
    const r = x.findIndex(p => p > t);
    if (r <= 0) return edge[t];
    const l = r - 1, h = x[r] - x[l], A = (x[r] - t) / h, B = 1 - A;
    return A * y[l] + B * y[r] + ((A ** 3 - A) * m[l] + (B ** 3 - B) * m[r]) * h * h / 6;
  });
}

// Rata-rata nilai diketahui dalam jendela ±3 hari
function movingAvg(a) {
  const fallback = linear(a);
  return a.map((v, i) => {
    if (v !== null) return v;
    const w = a.slice(Math.max(0, i - 3), i + 4).filter(u => u !== null);
    return w.length ? w.reduce((s, u) => s + u, 0) / w.length : fallback[i];
  });
}

const METHODS = { linear: ['Interpolasi linier', linear], spline: ['Spline kubik', spline], ma: ['Rata-rata bergerak', movingAvg] };

// Sembunyikan 10% nilai diketahui, ulangi 30 kali (acak berbenih agar hasil bisa diulang)
function evaluate(a, seed = 42) {
  let s = seed;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const acc = {}; for (const m in METHODS) acc[m] = { se: 0, n: 0, pe: 0, np: 0 };
  for (let t = 0; t < 30; t++) {
    const idx = known(a).map(p => p[0]);
    const hide = [];
    const count = Math.round(idx.length * 0.1);
    while (hide.length < count) hide.push(idx.splice(Math.floor(rnd() * idx.length), 1)[0]);
    const masked = a.slice(); hide.forEach(i => masked[i] = null);
    for (const m in METHODS) {
      const f = METHODS[m][1](masked), e = acc[m];
      hide.forEach(i => {
        e.se += (f[i] - a[i]) ** 2; e.n++;
        if (a[i] !== 0) { e.pe += Math.abs((f[i] - a[i]) / a[i]); e.np++; }
      });
    }
  }
  return Object.entries(acc).map(([m, e]) => ({ m, rmse: Math.sqrt(e.se / e.n), mape: 100 * e.pe / e.np }))
    .sort((p, q) => p.rmse - q.rmse);
}

// Regresi linier pada n titik terakhir
function project(y, n = 14, h = 4) {
  const s = y.slice(-n), N = s.length, mx = (N - 1) / 2, my = s.reduce((p, q) => p + q, 0) / N;
  let num = 0, den = 0;
  s.forEach((v, i) => { num += (i - mx) * (v - my); den += (i - mx) ** 2; });
  const b = den ? num / den : 0;
  return Array.from({ length: h }, (_, j) => my + b * (N + j - mx));
}

function classify(wt, sm, rain7) {
  let k = wt >= -0.4 ? 0 : wt >= -0.7 ? 1 : 2;
  if (k > 0 && sm < 40 && rain7 < 0.05) k++;
  return k;
}

if (typeof module !== 'undefined') module.exports = { parseCSV, evaluate, project, classify, METHODS };
