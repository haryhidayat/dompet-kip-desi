/* ============================================================
   API — komunikasi dengan Google Apps Script (fetch JSON)
   Otomatis MODE DEMO bila GAS_URL belum diisi.
   ============================================================ */
const IS_DEMO = !GAS_URL || GAS_URL.includes('XXXX');

const Api = (() => {
  const TIMEOUT = 30000;

  async function request(url, options = {}) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT);
    try {
      const res = await fetch(url, { ...options, signal: ctrl.signal, redirect: 'follow' });
      if (!res.ok) throw new Error('Server merespons ' + res.status);
      const json = await res.json();
      if (!json.success) throw new Error(json.message || 'Terjadi kesalahan di server.');
      return json;
    } catch (err) {
      if (err.name === 'AbortError') throw new Error('Koneksi lambat, coba lagi.');
      if (err instanceof TypeError) throw new Error('Tidak ada koneksi internet / server tidak bisa dihubungi.');
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }

  function get(action) {
    return request(`${GAS_URL}?action=${encodeURIComponent(action)}&_=${Date.now()}`);
  }

  function post(action, data) {
    return request(GAS_URL, {
      method: 'POST',
      // WAJIB text/plain agar tidak memicu CORS preflight yang ditolak GAS
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action, data })
    });
  }

  const real = {
    getInitialData: () => get('getInitialData'),
    saveTransaction: d => post('saveTransaction', d),
    deleteTransaction: id => post('deleteTransaction', { id }),
    saveTransfer: d => post('saveTransfer', d),
    updateSettings: d => post('updateSettings', d),
    uploadProfilePhoto: base64 => post('uploadProfilePhoto', { base64 })
  };

  return IS_DEMO ? DemoApi() : real;
})();

/* ============================================================
   MODE DEMO — data contoh di memori (tidak tersimpan)
   ============================================================ */
function DemoApi() {
  const wait = (ms = 450) => new Promise(r => setTimeout(r, ms));
  const kategori = [
    { jenis: 'Pemasukan', nama: 'Pencairan KIP', ikon: 'school', warna: '#2FA36B', dompet: 'KIP' },
    { jenis: 'Pemasukan', nama: 'Kiriman Orang Tua', ikon: 'family_restroom', warna: '#5BD19A', dompet: 'Semua' },
    { jenis: 'Pemasukan', nama: 'Lainnya', ikon: 'savings', warna: '#7CB8F0', dompet: 'Semua' },
    { jenis: 'Pemasukan', nama: 'Uang Saku', ikon: 'account_balance_wallet', warna: '#F2C14E', dompet: 'Umum' },
    { jenis: 'Pemasukan', nama: 'Gaji/Usaha', ikon: 'work', warna: '#A98BE0', dompet: 'Umum' },
    { jenis: 'Pengeluaran', nama: 'Makan', ikon: 'restaurant', warna: '#F06A98', dompet: 'Semua' },
    { jenis: 'Pengeluaran', nama: 'Kos', ikon: 'home', warna: '#A98BE0', dompet: 'Semua' },
    { jenis: 'Pengeluaran', nama: 'Transport', ikon: 'directions_bus', warna: '#7CB8F0', dompet: 'Semua' },
    { jenis: 'Pengeluaran', nama: 'Buku/Kuliah', ikon: 'menu_book', warna: '#F2C14E', dompet: 'Semua' },
    { jenis: 'Pengeluaran', nama: 'Pulsa/Kuota', ikon: 'smartphone', warna: '#5BD19A', dompet: 'Semua' },
    { jenis: 'Pengeluaran', nama: 'Lainnya', ikon: 'shopping_bag', warna: '#F59A73', dompet: 'Semua' },
    { jenis: 'Pengeluaran', nama: 'Jajan', ikon: 'icecream', warna: '#EF8FB6', dompet: 'Umum' },
    { jenis: 'Pengeluaran', nama: 'Belanja', ikon: 'shopping_cart', warna: '#8FD3E8', dompet: 'Umum' },
    { jenis: 'Pengeluaran', nama: 'Hiburan', ikon: 'movie', warna: '#F59A73', dompet: 'Umum' }
  ];
  const pengaturan = {
    namaPemilik: 'Desi Ratna Anjani', namaPanggilan: 'Desi',
    fotoProfilFileId: '', fotoProfilUrl: '',
    batasBulanan: 1000000, batasBulananUmum: 500000, semesterAktif: 'Semester 3'
  };
  const ago = n => { const d = new Date(); d.setDate(d.getDate() - n); return todayISO(d); };
  let seq = 1;
  const mk = (n, jenis, kat, jml, ket, sem = 'Semester 3', dompet = 'KIP') => ({
    id: 'DEMO-' + (seq++), dompet, tanggal: ago(n), jenis, kategori: kat, semester: sem, jumlah: jml,
    keterangan: ket, buktiFileId: '', buktiUrl: '', dibuatPada: ago(n) + 'T08:00:0' + (seq % 10), diubahPada: ''
  });
  let transaksi = [
    mk(0, 'Pengeluaran', 'Makan', 15000, 'Nasi ayam kantin'),
    mk(0, 'Pengeluaran', 'Transport', 10000, 'Ojek ke kampus'),
    mk(1, 'Pengeluaran', 'Pulsa/Kuota', 55000, 'Kuota bulanan'),
    mk(2, 'Pengeluaran', 'Makan', 22000, 'Makan malam'),
    mk(3, 'Pengeluaran', 'Buku/Kuliah', 85000, 'Fotokopi modul & print tugas'),
    mk(5, 'Pengeluaran', 'Kos', 450000, 'Bayar kos bulan ini'),
    mk(6, 'Pemasukan', 'Kiriman Orang Tua', 300000, 'Dari Ibu'),
    mk(8, 'Pengeluaran', 'Lainnya', 35000, 'Sabun & sampo'),
    mk(12, 'Pemasukan', 'Pencairan KIP', 4200000, 'Pencairan semester 3'),
    mk(40, 'Pengeluaran', 'Kos', 450000, 'Kos bulan lalu'),
    mk(42, 'Pengeluaran', 'Makan', 380000, 'Makan sebulan'),
    mk(150, 'Pemasukan', 'Pencairan KIP', 4200000, 'Pencairan semester 2', 'Semester 2'),
    mk(140, 'Pengeluaran', 'Kos', 2250000, 'Kos 5 bulan', 'Semester 2'),
    mk(130, 'Pengeluaran', 'Makan', 1400000, 'Makan', 'Semester 2'),
    mk(1, 'Pemasukan', 'Uang Saku', 600000, 'Uang saku dari Ayah', 'Semester 3', 'Umum'),
    mk(1, 'Pengeluaran', 'Jajan', 25000, 'Boba', 'Semester 3', 'Umum'),
    mk(4, 'Pengeluaran', 'Belanja', 120000, 'Skincare', 'Semester 3', 'Umum'),
    mk(9, 'Pengeluaran', 'Hiburan', 50000, 'Nonton bareng', 'Semester 3', 'Umum')
  ];
  const sortTrx = () => transaksi.sort((a, b) => (b.tanggal + b.dibuatPada).localeCompare(a.tanggal + a.dibuatPada));
  sortTrx();
  const clone = o => JSON.parse(JSON.stringify(o));

  return {
    async getInitialData() {
      await wait(600);
      return { success: true, pengaturan: clone(pengaturan), kategori: clone(kategori), transaksi: clone(transaksi) };
    },
    async saveTransaction(d) {
      await wait();
      if (!(d.jumlah > 0)) throw new Error('Jumlah harus lebih dari 0.');
      const now = new Date().toISOString().slice(0, 19);
      let t = d.id ? transaksi.find(x => x.id === d.id) : null;
      if (!t) { t = { id: 'DEMO-' + (seq++), dibuatPada: now, diubahPada: '', buktiFileId: '', buktiUrl: '' }; transaksi.push(t); }
      else t.diubahPada = now;
      Object.assign(t, { dompet: d.dompet || 'KIP', tanggal: d.tanggal, jenis: d.jenis, kategori: d.kategori, semester: d.semester, jumlah: d.jumlah, keterangan: d.keterangan || '' });
      if (d.jenis !== 'Pengeluaran' || d.hapusBukti) { t.buktiUrl = ''; t.buktiFileId = ''; }
      if (d.jenis === 'Pengeluaran' && d.buktiBase64) { t.buktiUrl = d.buktiBase64; t.buktiFileId = 'demo'; }
      sortTrx();
      return { success: true, message: (d.id ? 'Transaksi diperbarui' : 'Tersimpan') + ' di Dompet ' + t.dompet, transaksi: clone(t) };
    },
    async deleteTransaction(id) {
      await wait();
      const t = transaksi.find(x => x.id === id);
      const ids = t && t.transferId ? transaksi.filter(x => x.transferId === t.transferId).map(x => x.id) : [id];
      transaksi = transaksi.filter(x => !ids.includes(x.id));
      return { success: true, message: t && t.transferId ? 'Pindah saldo dihapus dari kedua dompet' : 'Transaksi dihapus', ids };
    },
    async saveTransfer(d) {
      await wait();
      if (d.dari === d.ke) throw new Error('Dompet asal dan tujuan harus berbeda.');
      const now = new Date().toISOString().slice(0, 19);
      const transferId = d.transferId || 'TRF-DEMO-' + (seq++);
      transaksi = transaksi.filter(x => x.transferId !== transferId);
      const base = { tanggal: d.tanggal, semester: d.semester, jumlah: d.jumlah, keterangan: d.keterangan || '',
                     buktiFileId: '', buktiUrl: '', dibuatPada: now, diubahPada: '', transferId };
      const out = { ...base, id: 'DEMO-' + (seq++), jenis: 'Pengeluaran', kategori: 'Pindah ke Dompet ' + d.ke, dompet: d.dari };
      const inn = { ...base, id: 'DEMO-' + (seq++), jenis: 'Pemasukan', kategori: 'Pindah dari Dompet ' + d.dari, dompet: d.ke };
      transaksi.push(out, inn);
      sortTrx();
      return { success: true, message: 'Rp' + d.jumlah.toLocaleString('id-ID') + ' dipindah ke Dompet ' + d.ke, transferId, transaksi: clone([out, inn]) };
    },
    async updateSettings(d) {
      await wait();
      if (d.batasBulanan !== undefined) pengaturan.batasBulanan = d.batasBulanan;
      if (d.batasBulananUmum !== undefined) pengaturan.batasBulananUmum = d.batasBulananUmum;
      if (d.semesterAktif !== undefined) pengaturan.semesterAktif = d.semesterAktif;
      if (d.namaPanggilan) pengaturan.namaPanggilan = d.namaPanggilan;
      return { success: true, message: 'Pengaturan tersimpan', pengaturan: clone(pengaturan) };
    },
    async uploadProfilePhoto(base64) {
      await wait(700);
      pengaturan.fotoProfilUrl = base64; pengaturan.fotoProfilFileId = 'demo';
      return { success: true, message: 'Foto profil diperbarui', pengaturan: clone(pengaturan) };
    }
  };
}
