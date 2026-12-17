// Semua perhitungan (tanpa DOM) agar mudah diuji dan dijelaskan.
export const VARS = { wt: 'Muka air tanah (m)', sm: 'Kelembapan tanah (%)', rf: 'Curah hujan', temp: 'Suhu permukaan (°C)' };

export function parseCSV(text) {
  const num = s => (s === undefined || s.trim() === '' || s === 'NA') ? null : Number(s.replace(/"/g, '').replace(',', '.'));
  return text.trim().split(/\r*\n+/).slice(1).map(line => {
    // koma desimal berada di dalam tanda kutip
    const c = line.match(/("[^"]*"|[^,]*)(,|$)/g).map(x => x.replace(/,$/, ''));
    return { day: +c[0], temp: num(c[1]), wt: num(c[2]), sm: num(c[3]), rf: num(c[4]) };
  });
}

// Indeks data teramati terdekat di kiri (step -1) atau kanan (step 1).
function near(a, i, step, k = 1) {
  const out = [];
  for (let j = i + step; j >= 0 && j < a.length && out.length < k; j += step) if (a[j] !== null) out.push(j);
  return out;
}

export const METHODS = {
  'Interpolasi linier': (a, i) => {
    const [l] = near(a, i, -1), [r] = near(a, i, 1);
    if (l === undefined) return a[r];
    if (r === undefined) return a[l];
    return a[l] + (a[r] - a[l]) * (i - l) / (r - l);
  },
  'Rata-rata bergerak': (a, i) => {
    const v = [...near(a, i, -1, 3), ...near(a, i, 1, 3)].map(j => a[j]);
    return v.reduce((s, x) => s + x, 0) / v.length;
  },
  // Spline kubik Hermite (Catmull-Rom) untuk jarak titik tidak seragam
  'Spline kubik': (a, i) => {
    const [l, ll] = near(a, i, -1, 2), [r, rr] = near(a, i, 1, 2);
    if (l === undefined || r === undefined) return METHODS['Interpolasi linier'](a, i);
    const slope = (p, q) => (a[q] - a[p]) / (q - p);
    const h = r - l, t = (i - l) / h, m0 = slope(ll ?? l, r), m1 = slope(l, rr ?? r);
    return (2*t**3 - 3*t**2 + 1) * a[l] + (t**3 - 2*t**2 + t) * h * m0 + (-2*t**3 + 3*t**2) * a[r] + (t**3 - t**2) * h * m1;
  }
};

// Curah hujan dan kelembapan tidak boleh negatif.
export const impute = (a, f, key) => a.map((v, i) => {
  if (v !== null) return v;
  const x = f(a, i);
  return key === 'rf' || key === 'sm' ? Math.max(0, x) : x;
});

// Acak berbiji (LCG) supaya hasil evaluasi bisa diulang.
const rng = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// Sembunyikan 10% nilai diketahui, diulang 30 kali. Semua metode memakai titik uji yang sama.
export function evaluate(a, key, runs = 30) {
  const rand = rng(42), err = {};
  for (const m in METHODS) err[m] = { se: 0, n: 0, pe: 0, np: 0 };
  const known = a.flatMap((v, i) => v === null ? [] : [i]);
  for (let k = 0; k < runs; k++) {
    const pool = [...known], hide = [];
    while (hide.length < Math.round(known.length * 0.1)) hide.push(pool.splice(Math.floor(rand() * pool.length), 1)[0]);
    const masked = [...a];
    hide.forEach(i => masked[i] = null);
    for (const m in METHODS) {
      const filled = impute(masked, METHODS[m], key), e = err[m];
      for (const i of hide) {
        e.se += (filled[i] - a[i]) ** 2; e.n++;
        if (a[i] !== 0) { e.pe += Math.abs((filled[i] - a[i]) / a[i]); e.np++; } // MAPE tak terdefinisi di nol
      }
    }
  }
  return Object.entries(err).map(([method, e]) => ({ method, rmse: Math.sqrt(e.se / e.n), mape: 100 * e.pe / e.np }))
    .sort((x, y) => x.rmse - y.rmse);
}

// Regresi linier dari n titik terakhir, diteruskan h langkah.
export function project(a, n = 14, h = 4) {
  const y = a.slice(-n), N = y.length, mx = (N - 1) / 2, my = y.reduce((s, v) => s + v, 0) / N;
  let num = 0, den = 0;
  y.forEach((v, x) => { num += (x - mx) * (v - my); den += (x - mx) ** 2; });
  const b = den ? num / den : 0;
  return Array.from({ length: h }, (_, k) => my + b * (N + k - mx));
}

export const CLASSES = [
  { name: 'Rendah', color: '#2f7d4f', action: 'Pemantauan rutin; rawat sekat kanal.' },
  { name: 'Sedang', color: '#b7860b', action: 'Periksa sekat kanal dan sumur pantau; sosialisasikan larangan membakar.' },
  { name: 'Tinggi', color: '#c4571c', action: 'Tambah patroli, siapkan pompa dan sumber air, mulai pembasahan kembali.' },
  { name: 'Ekstrem', color: '#a3202a', action: 'Siagakan regu pemadam, patroli harian, pembasahan intensif, koordinasi dengan BPBD.' }
];

export function classify(wt, sm, rain7) {
  let level = wt >= -0.4 ? 0 : wt >= -0.7 ? 1 : wt >= -0.9 ? 2 : 3;
  if (sm < 40) level++;
  if (rain7 >= 0.05) level--;
  return Math.max(wt < -0.4 ? 1 : 0, Math.min(3, level));
}
