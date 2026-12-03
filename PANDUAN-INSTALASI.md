# 🌸 Panduan Instalasi — Dompet KIP Desi

Aplikasi ini punya **2 bagian**:

| Bagian | Isi | Tempatnya |
|---|---|---|
| **Backend** | `Kode.gs` | Google Apps Script (menyimpan data ke Google Sheets & Drive) |
| **Frontend** | folder `dompet-kip-desi` (index.html, css, js, img) | GitHub Pages (tampilan yang dibuka di HP) |

Urutannya: **A → B → C**. Jangan dilompati.

---

## A. Pasang Backend (Google Apps Script)

1. Buka **https://script.google.com** → login dengan akun Google Desi → klik **Proyek baru**.
2. Klik judul "Untitled project" di kiri atas → ganti jadi **Dompet KIP Desi**.
3. Hapus semua isi `Code.gs`, lalu **tempel seluruh isi `Kode.gs`** → klik 💾 Simpan.
4. Di dropdown fungsi (sebelah tombol ▶ Run), pilih **`setupAppEnvironment`** → klik **▶ Run**.
   - Muncul "Authorization required" → **Review permissions** → pilih akun.
   - Muncul "Google hasn't verified this app" → klik **Advanced** → **Go to Dompet KIP Desi (unsafe)** → **Allow**.
     *(Aman — ini aplikasi buatan sendiri, bukan dari orang lain.)*
   - Tunggu sampai **Execution log** menampilkan **✅ Setup selesai!**
5. Cek Google Drive: ada folder **🌸 Dompet KIP Desi** berisi spreadsheet database, folder *Foto Profil* dan *Bukti Belanja*.
6. Klik **Deploy** (kanan atas) → **New deployment** → ikon ⚙️ → **Web app**:
   - Description: `v1`
   - Execute as: **Me**
   - Who has access: **Anyone**
   - Klik **Deploy** → **salin Web app URL** (berakhiran `/exec`).

> ⚠️ `setupAppEnvironment` cukup dijalankan **sekali**. Kalau terjalankan lagi tidak apa-apa — tidak akan membuat data dobel.

---

## B. Isi Alamat Backend di Frontend

1. Ekstrak ZIP → muncul folder **`dompet-kip-desi`**.
2. Buka `dompet-kip-desi\js\config.js` dengan Notepad.
3. Ganti baris ini:
   ```js
   const GAS_URL = 'https://script.google.com/macros/s/XXXX/exec';
   ```
   dengan URL `/exec` dari langkah A6 (tetap di dalam tanda kutip). Simpan.

> Selama masih `XXXX`, aplikasi berjalan dalam **mode demo** (data contoh, tidak tersimpan). Pita kuning "Mode demo" akan hilang setelah URL diisi.

---

## C. Upload ke GitHub Pages (lewat terminal)

> 📁 **Folder kerja = `dompet-kip-desi`** (folder hasil ekstrak ZIP, yang langsung berisi `index.html`). Semua perintah git dijalankan **di folder ini**, bukan di folder di atasnya.

### C1. Install Git (sekali saja)
- **Windows:** unduh dari https://git-scm.com/download/win → install dengan pilihan default.
- Buka **PowerShell**, cek: `git --version` → muncul `git version 2.x` = berhasil.

### C2. Buat akun GitHub
Daftar di https://github.com. Username akan jadi bagian alamat situs: `username.github.io`.

### C3. Atur identitas Git (sekali saja)
```bash
git config --global user.name "Desi Ratna Anjani"
git config --global user.email "email-akun-github@gmail.com"
```

### C4. Buat repository di GitHub
github.com → tombol **+** → **New repository** → nama: `dompet-kip-desi` → pilih **Public** → **jangan** centang README → **Create repository**.

### C5. Masuk ke folder & cek isinya
Buka folder `dompet-kip-desi` di File Explorer → klik address bar → ketik `powershell` → Enter. Lalu:
```powershell
dir
```
Harus terlihat: `index.html`, `manifest.webmanifest`, folder `css`, `js`, `img`. Kalau yang terlihat malah folder `dompet-kip-desi` lagi, masuk dulu: `cd dompet-kip-desi`.

### C6. Kirim ke GitHub (satu per satu)
```bash
git init
git add .
git commit -m "Upload pertama"
git branch -M main
git remote add origin https://github.com/haryhidayat/dompet-kip-desi.git
git push -u origin main
```
Saat `git push` minta:
- **Username:** username GitHub
- **Password:** **Personal Access Token** (bukan password akun) — layar memang **tidak menampilkan apa pun** saat ditempel, itu normal.

**Membuat token:** https://github.com/settings/tokens → *Generate new token (classic)* → centang **repo** → *Generate* → salin `ghp_...` (hanya tampil sekali).

### C7. Aktifkan GitHub Pages
Repo → **Settings** → **Pages** → Source: **Deploy from a branch** → Branch: **main** / **(root)** → **Save** → centang **Enforce HTTPS**.
Tunggu 1–2 menit → muncul **"Your site is live at https://USERNAME.github.io/dompet-kip-desi/"** 🎉

### C8. Pasang di layar utama HP
Buka link di **Chrome HP** → menu ⋮ → **Tambahkan ke layar utama** (iPhone: Safari → Bagikan → *Add to Home Screen*). Aplikasi akan terbuka seperti app biasa.

---

## D. Kalau Ada Perubahan

**Frontend** (file di folder `dompet-kip-desi`):
```bash
git add .
git commit -m "Update tampilan"
git push
```
Tunggu 1–2 menit, buka ulang (kalau masih versi lama: Ctrl+Shift+R / mode Incognito).

**Backend** (`Kode.gs`): edit di Apps Script → **Deploy → Manage deployments → ✏️ Edit → Version: New version → Deploy**. URL tetap sama, tidak perlu ubah `config.js`.

---

## E. Masalah Umum

| Gejala | Solusi |
|---|---|
| Pita kuning "Mode demo" masih muncul | `GAS_URL` di `js/config.js` belum diisi → isi, lalu `git add .` → `commit` → `push` |
| "Gagal memuat data" | Cek deploy Apps Script: Execute as **Me**, access **Anyone**. Coba buka `URL/exec?action=ping` di browser → harus muncul `"pong"` |
| "Database belum disiapkan" | `setupAppEnvironment` belum dijalankan (langkah A4) |
| Halaman 404 di GitHub | `index.html` tidak di root repo → lihat lagi langkah C5 |
| Tampilan polos tanpa warna | Folder `css/` & `js/` hilang — jangan upload lewat tombol "Upload files" di web GitHub, pakai terminal |
| `Password authentication is not supported` | Pakai **token** sebagai password (C6) |
| Foto nota tidak muncul | Tunggu beberapa detik (Drive butuh waktu membuat thumbnail), lalu muat ulang |

⚠️ **Jaga kerahasiaan link aplikasi.** Siapa pun yang punya link bisa menambah/mengubah/menghapus data. Cukup bagikan ke Desi dan kakak. Kalau ada data terhapus tidak sengaja, buka spreadsheet → **File → Riwayat versi**.
