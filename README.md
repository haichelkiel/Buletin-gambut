# Buletin Gambut Sabangau — Buletin Risiko Mingguan (Konsep Digit 7)

Aplikasi web statis untuk **Sistem Informasi Peringatan Dini Kebakaran Lahan Gambut** dengan konsep **Buletin Risiko Mingguan** (UAS Sistem Informasi Kehutanan, Program Studi Teknologi Rekayasa Perangkat Lunak, Politeknik Pertanian Negeri Samarinda).

- **Nama / NIM:** Haichel Rayfaldo Harianto / H243600327
- **URL aplikasi:** (isi URL Vercel)
- **Repositori:** (isi URL GitHub)
- **Konsep:** Digit 7, laporan otomatis siap cetak/PDF
- **Pengguna sasaran:** Pimpinan dan instansi
- **Dataset:** 192 pengamatan harian lahan gambut Sabangau, Kalimantan Tengah (`data/sabangau_sample.csv`)
- **Arsitektur:** Aplikasi statis (HTML, CSS, JavaScript murni), tanpa backend, basis data, dan login

---

## Ringkasan Satu Halaman

### 1. Metode Imputasi Terbaik

Sekitar 10% nilai yang diketahui disembunyikan secara acak, diimputasi, lalu diulang 30 kali (seed `42`). Metode terbaik ditentukan dari RMSE terkecil.

| Variabel | Metode terbaik | RMSE | MAPE | RMSE metode lain |
| :--- | :--- | :---: | :---: | :--- |
| Muka air tanah | Interpolasi linier | 0,0346 m | 2,10% | Spline 0,0346 · Rata-rata bergerak 0,0445 |
| Kelembapan tanah | Interpolasi linier | 2,0791 | 2,34% | Spline 2,1648 · Rata-rata bergerak 3,1857 |
| Curah hujan | Rata-rata bergerak | 0,0179 | 720,63%* | Linier 0,0195 · Spline 0,0204 |
| Suhu permukaan | Rata-rata bergerak | 1,2754 °C | 2,85% | Linier 1,3282 · Spline 1,3854 |

\*Banyak nilai curah hujan mendekati nol sehingga MAPE membengkak (nilai nol tidak dihitung). Karena itu perbandingan memakai RMSE.

### 2. Aturan Klasifikasi Risiko

| Kelas | Muka air tanah (WT) | Rekomendasi tindakan |
| :--- | :--- | :--- |
| Rendah | WT ≥ −0,4 m | Pemantauan rutin; rawat sekat kanal. |
| Sedang | −0,7 ≤ WT < −0,4 | Periksa sekat kanal dan sumur pantau; sosialisasikan larangan membakar. |
| Tinggi | −0,9 ≤ WT < −0,7 | Tambah patroli, siapkan pompa dan sumber air, mulai pembasahan kembali. |
| Ekstrem | WT < −0,9 | Siagakan regu pemadam, patroli harian, pembasahan intensif, koordinasi dengan BPBD. |

Penyesuaian: kelembapan tanah di bawah 40% menaikkan satu tingkat; total hujan 7 hari minimal 0,05 (satuan data) menurunkan satu tingkat. Selama WT di bawah −0,4 m, kelas paling rendah adalah Sedang.

Distribusi pada data Sabangau: **Rendah 0 hari, Sedang 72 hari, Tinggi 48 hari, Ekstrem 72 hari**. Kelas Rendah tidak muncul karena muka air tanah selalu di bawah −0,4 m.

### 3. Keterbatasan

- Tidak memakai ARIMA, LSTM, GRU, atau PFVI. Proyeksi 4 hari memakai regresi linier 14 hari terakhir.
- Ambang selain −0,4 m adalah asumsi penulis dan belum divalidasi dengan kejadian kebakaran.
- Data historis satu lokasi, tanpa tanggal dan tanpa satuan curah hujan.
- **Aplikasi ini bukan alat peringatan dini resmi** dan tidak menggantikan informasi BMKG atau BPBD.

---

## Fitur Utama

- **Buletin mingguan:** pilih periode, lihat status risiko, ringkasan, dan rekomendasi, lalu cetak atau simpan PDF.
- **W1:** tabel 192 baris dan grafik deret waktu dengan penandaan data hilang.
- **W2:** interpolasi linier, rata-rata bergerak (3 titik tiap sisi), dan spline kubik Catmull-Rom.
- **W3:** tabel RMSE dan MAPE tiap metode.
- **W4:** proyeksi muka air tanah 4 hari ke depan.
- **W5:** empat kelas risiko dengan aturan yang ditampilkan.
- **W6:** halaman metodologi dan keterbatasan.
- **Bonus:** ekspor hasil imputasi ke CSV.

---

## Cara Menjalankan Secara Lokal

Prasyarat: **Node.js**. Di folder proyek:

```bash
npx serve .
```

Buka alamat yang muncul (umumnya `http://localhost:3000`).

## Deploy ke Vercel

1. Unggah folder proyek ke repositori GitHub publik.
2. Di vercel.com pilih **Add New > Project**, lalu impor repositori.
3. Pilih Framework Preset **Other** (tanpa perintah build).
4. Klik **Deploy**.

---

## Tangkapan Layar

![Buletin mingguan](screenshots/Buletin.png)
![Grafik imputasi](screenshots/Data-dan-imputasi.png)
![Pratinjau cetak](screenshots/Metodologi-dan-keterbatasan.png)

---

## Daftar Sumber dan Pustaka

1. Mahdiyasa dkk. (2025). *Ecological Informatics*. DOI: `10.1016/j.ecoinf.2025.103532`.
2. Taufik dkk. (2022). *Agricultural and Forest Meteorology*.
3. Paket R `peatfr`: github.com/mellygsln/peatfr.
4. Dataset `sabangau_sample.csv`, dibagikan dosen.
5. Peraturan Pemerintah No. 57 Tahun 2016 (ambang muka air tanah −0,4 m).
6. Syam'ani (2025). *Pemrosesan Citra Penginderaan Jauh Berbasis Python dan Google Earth Engine, Vol. 1: Fundamentals*. ULM Press (Bab II.E–F, III.D, III.H, III.J).
7. Huruf Source Sans 3 dan Source Serif 4 (Google Fonts). Tanpa pustaka JavaScript pihak ketiga.
8. Kode dibuat dengan bantuan AI (Claude), tanpa menyalin kode `peatfr-web` maupun `pfrsim`.
