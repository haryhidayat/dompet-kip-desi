# 🌸 Dompet KIP Desi

Aplikasi pencatatan pemasukan & pengeluaran dana **KIP Kuliah** milik **Desi Ratna Anjani**.

- Frontend: HTML/CSS/JS murni (GitHub Pages), tampilan soft-3D pastel pink, dioptimalkan untuk HP
- Backend: Google Apps Script (REST API JSON) + Google Sheets + Google Drive

## Fitur
- Beranda: saldo, 4 kotak ringkasan, bar progres batas bulanan, transaksi terakhir
- Riwayat: pencarian + filter bulan, semester, kategori, jenis
- Statistik: bar progres, grafik donat pengeluaran per kategori, ringkasan per semester
- Profil: ganti foto, nama panggilan, batas bulanan, semester aktif
- Tambah / edit / hapus transaksi, foto nota opsional (dikompres otomatis)

## Struktur
```
index.html            ← halaman utama
manifest.webmanifest  ← agar bisa dipasang di layar utama HP
css/style.css
js/config.js          ← ISI GAS_URL DI SINI
js/utils.js
js/api.js
js/app.js
img/                  ← ikon aplikasi
```

Panduan lengkap: lihat **PANDUAN-INSTALASI.md**.
