/* ============================================================
   UTILITAS — format, tanggal, gambar
   ============================================================ */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const BULAN_PENDEK = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

/** Escape teks agar aman dimasukkan ke innerHTML */
function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/** 1250000 → "Rp1.250.000" */
function rupiah(n) {
  const v = Math.round(Number(n) || 0);
  return (v < 0 ? '−' : '') + 'Rp' + Math.abs(v).toLocaleString('id-ID');
}

/** 1250000 → "Rp1,25jt" — untuk ruang sempit */
function rupiahShort(n) {
  const v = Math.abs(Number(n) || 0);
  if (v >= 1e9) return 'Rp' + trim_(v / 1e9) + 'M';
  if (v >= 1e6) return 'Rp' + trim_(v / 1e6) + 'jt';
  if (v >= 1e3) return 'Rp' + trim_(v / 1e3) + 'rb';
  return 'Rp' + v;
}
function trim_(x) { return (Math.round(x * 100) / 100).toLocaleString('id-ID', { maximumFractionDigits: x >= 100 ? 0 : 2 }); }

/** "1.250.000" → 1250000 */
function parseAngka(s) { return Number(String(s || '').replace(/\D/g, '')) || 0; }
/** format input angka saat diketik */
function formatInputAngka(el) {
  const n = parseAngka(el.value);
  el.value = n ? n.toLocaleString('id-ID') : '';
}

/** Tanggal lokal hari ini "yyyy-mm-dd" */
function todayISO(d = new Date()) {
  const p = x => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
function parseISO(s) { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); }
function monthKey(iso) { return String(iso).slice(0, 7); }
function monthLabel(key) { const [y, m] = key.split('-').map(Number); return `${BULAN[m - 1]} ${y}`; }
function fmtTanggal(iso) { const d = parseISO(iso); return `${d.getDate()} ${BULAN_PENDEK[d.getMonth()]} ${d.getFullYear()}`; }
function fmtTanggalPanjang(iso) { const d = parseISO(iso); return `${HARI[d.getDay()]}, ${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}`; }
function labelGrup(iso) {
  const t = todayISO();
  const y = new Date(); y.setDate(y.getDate() - 1);
  if (iso === t) return 'Hari ini';
  if (iso === todayISO(y)) return 'Kemarin';
  return fmtTanggalPanjang(iso);
}

function sapaan(nama) {
  const h = new Date().getHours();
  if (h < 11) return `Selamat pagi, ${nama}! ☀️`;
  if (h < 15) return `Selamat siang, ${nama}! 🌤️`;
  if (h < 18) return `Selamat sore, ${nama}! 🌇`;
  return `Selamat malam, ${nama}! 🌙`;
}

function debounce(fn, ms = 250) {
  let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
}

/** Avatar cadangan (inisial) jika belum ada foto */
function avatarPlaceholder(nama = 'D') {
  const huruf = esc((nama.trim()[0] || 'D').toUpperCase());
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F9B8D0"/><stop offset="1" stop-color="#EC5B8E"/></linearGradient></defs><rect width="120" height="120" fill="url(#g)"/><text x="60" y="78" text-anchor="middle" font-family="Nunito,Arial,sans-serif" font-weight="900" font-size="54" fill="#fff">${huruf}</text></svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

/* ============================================================
   KOMPRES GAMBAR di HP sebelum upload
   ============================================================ */
function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Format foto tidak didukung. Coba foto JPG/PNG.')); };
    img.src = url;
  });
}

/**
 * @param {File} file
 * @param {{max:number, quality:number, targetKB:number, square?:boolean}} opt
 * @returns {Promise<string>} dataURL JPEG
 */
async function compressImage(file, opt) {
  if (!file.type.startsWith('image/')) throw new Error('Berkas harus berupa gambar.');
  if (file.size > 15 * 1024 * 1024) throw new Error('Foto terlalu besar (maks. 15 MB).');
  const img = await loadImage(file);
  let sx = 0, sy = 0, sw = img.naturalWidth, sh = img.naturalHeight;
  if (opt.square) {
    const s = Math.min(sw, sh);
    sx = (sw - s) / 2; sy = (sh - s) / 2; sw = sh = s;
  }
  const scale = Math.min(1, opt.max / Math.max(sw, sh));
  const w = Math.round(sw * scale), h = Math.round(sh * scale);
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);

  let q = opt.quality;
  let data = canvas.toDataURL('image/jpeg', q);
  const limit = opt.targetKB * 1024 * 1.37; // base64 ±37% lebih besar
  while (data.length > limit && q > 0.4) {
    q -= 0.08;
    data = canvas.toDataURL('image/jpeg', q);
  }
  return data;
}

const TIPS = [
  'Masak sendiri bisa hemat sampai 30% dibanding jajan terus.',
  'Bawa botol minum sendiri — hemat & ramah lingkungan.',
  'Catat pengeluaran kecil juga, karena yang kecil cepat menumpuk.',
  'Sisihkan dana darurat begitu KIP cair, jangan di akhir bulan.',
  'Bandingkan harga buku baru dengan buku bekas atau e-book.',
  'Pakai paket kuota bulanan, biasanya lebih murah dari harian.',
  'Tentukan jatah jajan mingguan, bukan harian.',
  'Belanja pakai daftar supaya tidak tergoda barang lain.',
  'Manfaatkan diskon pelajar untuk transportasi & langganan.',
  'Tunggu 24 jam sebelum membeli barang yang tidak terlalu penting.'
];
function tipsHariIni() {
  const d = new Date();
  const idx = (d.getFullYear() * 400 + d.getMonth() * 31 + d.getDate()) % TIPS.length;
  return TIPS[idx];
}
