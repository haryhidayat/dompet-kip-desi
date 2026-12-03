/* ============================================================
   DOMPET KIP DESI — Logika aplikasi (SPA)
   ============================================================ */
const PAGES = ['beranda', 'riwayat', 'statistik', 'profil'];
const CACHE_KEY = 'dkd_cache_v2';
const DOMPET = { KIP: { label: 'Dompet KIP', ikon: 'school' }, Umum: { label: 'Dompet Umum', ikon: 'account_balance_wallet' } };
const PAGE_SIZE = 20;
const FALLBACK_COLORS = ['#F06A98', '#A98BE0', '#7CB8F0', '#F2C14E', '#5BD19A', '#F59A73', '#EF8FB6', '#8FD3E8'];
const SEMESTERS = Array.from({ length: 14 }, (_, i) => `Semester ${i + 1}`);

const state = {
  pengaturan: null,
  kategori: [],
  transaksi: [],
  loaded: false,
  hide: localStorage.getItem('dkd_hide') === '1',
  page: 'beranda',
  dompet: localStorage.getItem('dkd_dompet') === 'Umum' ? 'Umum' : 'KIP',
  f: { q: '', bulan: '', semester: '', kategori: '', jenis: '' },
  shown: PAGE_SIZE,
  donutPeriod: 'bulan',
  form: null,
  detailId: null,
  lastFetch: 0
};
let chart = null;

/* ============================================================
   INIT
   ============================================================ */
document.addEventListener('DOMContentLoaded', () => {
  bindEvents();
  renderWallet();
  if (IS_DEMO) $('#demoBanner').hidden = false;
  $('#tipsText').textContent = tipsHariIni();

  // halaman awal dari URL (#/riwayat dst.)
  const start = pageFromHash();
  if (start !== 'beranda') switchPage(start, false);
  else { history.replaceState(null, '', '#/beranda'); markEntering($('#page-beranda')); }
  updateTopbar(true);
  requestAnimationFrame(() => moveNavPill(false));

  // tampilkan cache dulu (instan), lalu ambil data terbaru
  const cached = !IS_DEMO && readCache();
  if (cached) applyData(cached, false);
  else renderSkeleton();
  loadData({ silent: !!cached });
});

window.addEventListener('load', () => renderDonut()); // Chart.js dimuat "defer"
window.addEventListener('resize', debounce(() => moveNavPill(false), 100));
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && Date.now() - state.lastFetch > 60000) loadData({ silent: true });
});

/* ============================================================
   DATA
   ============================================================ */
async function loadData({ silent = false } = {}) {
  try {
    const res = await Api.getInitialData();
    state.lastFetch = Date.now();
    applyData(res, true);
    return true;
  } catch (err) {
    if (!state.loaded) renderLoadError(err.message);
    toast(err.message, 'err');
    return false;
  }
}

function applyData(d, save) {
  state.pengaturan = d.pengaturan;
  state.kategori = d.kategori || [];
  state.transaksi = (d.transaksi || []).map(t => ({ ...t, dompet: t.dompet === 'Umum' ? 'Umum' : 'KIP' }));
  state.kategori = state.kategori.map(k => ({ ...k, dompet: k.dompet === 'KIP' || k.dompet === 'Umum' ? k.dompet : 'Semua' }));
  state.loaded = true;
  if (save && !IS_DEMO) writeCache();
  renderAll();
}

function readCache() { try { return JSON.parse(localStorage.getItem(CACHE_KEY)); } catch { return null; } }
function writeCache() {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ pengaturan: state.pengaturan, kategori: state.kategori, transaksi: state.transaksi }));
  } catch { /* penyimpanan penuh — abaikan */ }
}

function sortTrx() {
  state.transaksi.sort((a, b) => (b.tanggal + b.dibuatPada).localeCompare(a.tanggal + a.dibuatPada));
}

function catMeta(jenis, nama) {
  if (String(nama).startsWith('Pindah ')) return { ikon: 'swap_horiz', warna: '#9B72D9' };
  const k = state.kategori.find(c => c.jenis === jenis && c.nama === nama) || state.kategori.find(c => c.nama === nama);
  if (k) return k;
  let h = 0; for (const ch of String(nama)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return { ikon: jenis === 'Pemasukan' ? 'savings' : 'shopping_bag', warna: FALLBACK_COLORS[h % FALLBACK_COLORS.length] };
}

/** transaksi milik dompet yang sedang dipilih */
function trxD(dompet = state.dompet) { return state.transaksi.filter(t => t.dompet === dompet); }
/** kategori yang berlaku untuk dompet tertentu */
function katD(dompet = state.dompet) { return state.kategori.filter(k => k.dompet === 'Semua' || k.dompet === dompet); }
function batasD(dompet = state.dompet) {
  const p = state.pengaturan || {};
  return Number(dompet === 'Umum' ? p.batasBulananUmum : p.batasBulanan) || 0;
}

function stats(dompet = state.dompet) {
  const bulanIni = monthKey(todayISO());
  let masuk = 0, keluar = 0, keluarBulan = 0, jmlBulan = 0;
  for (const t of trxD(dompet)) {
    if (t.jenis === 'Pemasukan') masuk += t.jumlah; else keluar += t.jumlah;
    if (monthKey(t.tanggal) === bulanIni) {
      jmlBulan++;
      if (t.jenis === 'Pengeluaran') keluarBulan += t.jumlah;
    }
  }
  const batas = batasD(dompet);
  const pct = batas ? (keluarBulan / batas) * 100 : 0;
  return { masuk, keluar, saldo: masuk - keluar, keluarBulan, jmlBulan, batas, pct, bulanIni };
}

/* ============================================================
   RENDER
   ============================================================ */
function renderAll() {
  renderWallet();
  renderProfileBits();
  renderHome();
  renderProgress();
  buildFilterOptions();
  renderHistory();
  renderDonut();
  renderSemester();
  renderSettingsForm();
  updateTopbar();
}

function renderWallet() {
  const sw = $('#walletSwitch');
  sw.classList.toggle('is-umum', state.dompet === 'Umum');
  $$('button', sw).forEach(b => {
    const on = b.dataset.dompet === state.dompet;
    b.classList.toggle('is-on', on);
    b.setAttribute('aria-selected', on);
  });
  if (state.loaded) {
    ['KIP', 'Umum'].forEach(d => {
      const el = $('#ws' + d);
      if (state.hide) el.textContent = 'Rp •••••'; else el.textContent = rupiah(stats(d).saldo);
    });
  }
  $('#hero').classList.toggle('is-umum', state.dompet === 'Umum');
  $('#heroLabel').innerHTML = `<span class="ms">${DOMPET[state.dompet].ikon}</span> Saldo ${DOMPET[state.dompet].label}`;
}

function switchWallet(d, animate = true) {
  if (d === state.dompet || !DOMPET[d]) return;
  state.dompet = d;
  localStorage.setItem('dkd_dompet', d);
  state.f = { q: '', bulan: '', semester: '', kategori: '', jenis: '' };
  state.shown = PAGE_SIZE;
  $('#fSearch').value = '';
  renderWallet();
  if (!state.loaded) return;
  if (!animate || matchMedia('(prefers-reduced-motion: reduce)').matches) { renderAll(); return; }
  const pages = $('#pages');
  pages.classList.add('swapping');
  setTimeout(() => {
    renderAll();
    pages.classList.remove('swapping');
  }, 180);
}

function renderSkeleton() {
  ['#saldo', '#tPemasukan', '#tPengeluaran', '#tBulanIni', '#tJumlah'].forEach(s => $(s).classList.add('skel'));
  const rows = '<div class="skel skel-row"></div>'.repeat(4);
  $('#recentList').innerHTML = rows;
  $('#historyList').innerHTML = rows;
  $$('[data-progress]').forEach(el => el.innerHTML = '<div class="skel" style="height:20px;width:60%"></div><div class="skel" style="height:14px;margin-top:14px"></div>');
  const ph = avatarPlaceholder('Desi');
  $('#topAvatar').src = ph; $('#heroPhoto').src = ph; $('#profilePhoto').src = ph;
}

function renderLoadError(msg) {
  const html = `<div class="empty"><span class="em">😿</span>Gagal memuat data.<br><small>${esc(msg)}</small><br><br>
    <button class="btn btn-soft btn-sm" onclick="retryLoad(this)"><span class="ms">refresh</span> Coba lagi</button></div>`;
  $('#recentList').innerHTML = html;
  $('#historyList').innerHTML = html;
}
async function retryLoad(btn) { setBtnLoading(btn, true); await loadData(); setBtnLoading(btn, false); }

function renderProfileBits() {
  const p = state.pengaturan;
  const foto = p.fotoProfilUrl || avatarPlaceholder(p.namaPanggilan);
  ['#topAvatar', '#heroPhoto', '#profilePhoto'].forEach(s => {
    const img = $(s);
    if (img.getAttribute('src') !== foto) {
      img.onerror = () => { img.onerror = null; img.src = avatarPlaceholder(p.namaPanggilan); };
      img.src = foto;
    }
  });
  $('#profileName').textContent = p.namaPemilik;
  $('#heroGreet').textContent = sapaan(p.namaPanggilan);
}

function renderHome() {
  const s = stats();
  ['#saldo', '#tPemasukan', '#tPengeluaran', '#tBulanIni', '#tJumlah'].forEach(sel => $(sel).classList.remove('skel'));
  setMoney($('#saldo'), s.saldo);
  $('#saldo').classList.toggle('neg', s.saldo < 0);
  setMoney($('#tPemasukan'), s.masuk);
  setMoney($('#tPengeluaran'), s.keluar);
  setMoney($('#tBulanIni'), s.keluarBulan);
  countUp($('#tJumlah'), s.jmlBulan, v => String(Math.round(v)));
  $('#btnEye .ms').textContent = state.hide ? 'visibility_off' : 'visibility';

  const recent = trxD().slice(0, 5);
  $('#recentList').innerHTML = recent.length
    ? recent.map(trxHTML).join('')
    : `<div class="empty"><span class="em">🌸</span>Belum ada transaksi di ${DOMPET[state.dompet].label}.<br>Yuk catat yang pertama!</div>`;

  $('.bell-dot').hidden = !(s.batas && s.pct >= 70);
}

function setMoney(el, value) {
  if (state.hide) { el.dataset.v = value; el.textContent = 'Rp •••••'; return; }
  countUp(el, value, rupiah);
}

function countUp(el, to, fmt) {
  const from = Number(el.dataset.v ?? 0);
  el.dataset.v = to;
  if (from === to || matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = fmt(to); return; }
  const t0 = performance.now(), dur = 650;
  cancelAnimationFrame(el._raf);
  const step = now => {
    const k = Math.min(1, (now - t0) / dur);
    const e = 1 - Math.pow(1 - k, 3);
    el.textContent = fmt(from + (to - from) * e);
    if (k < 1) el._raf = requestAnimationFrame(step);
  };
  el._raf = requestAnimationFrame(step);
}

function renderProgress() {
  const s = stats();
  const html = !s.batas
    ? `<div class="prog-empty"><span class="badge b-butter"><span class="ms">flag</span></span>
         <p>Batas pengeluaran bulanan belum diatur.</p>
         <button class="link-btn" data-go="profil">Atur</button></div>`
    : (() => {
        const cls = s.pct >= 100 ? 'over' : s.pct >= 70 ? 'warn' : 'ok';
        const sisa = s.batas - s.keluarBulan;
        const note = sisa >= 0
          ? (cls === 'warn' ? `Hati-hati, sisa ${rupiah(sisa)} lagi ⚠️` : `Sisa ${rupiah(sisa)} lagi bulan ini 💪`)
          : `Melebihi batas ${rupiah(-sisa)} 😥`;
        return `<div class="prog-head"><h2>Batas ${monthLabel(s.bulanIni)}</h2><span class="prog-pct ${cls}">${Math.round(s.pct)}%</span></div>
          <div class="prog-track"><div class="prog-fill ${cls}" data-w="${Math.min(100, s.pct).toFixed(1)}"></div></div>
          <p class="prog-info">${rupiah(s.keluarBulan)} dari ${rupiah(s.batas)}</p>
          <p class="prog-note prog-pct ${cls}">${note}</p>`;
      })();
  $$('[data-progress]').forEach(el => {
    el.innerHTML = html;
    const fill = $('.prog-fill', el);
    if (fill) requestAnimationFrame(() => requestAnimationFrame(() => fill.style.width = fill.dataset.w + '%'));
  });
}

function trxHTML(t) {
  const m = catMeta(t.jenis, t.kategori);
  const isIn = t.jenis === 'Pemasukan';
  const sub = t.keterangan ? esc(t.keterangan) : esc(fmtTanggal(t.tanggal));
  return `<button class="trx" data-id="${esc(t.id)}">
    <span class="badge trx-ico" style="background:linear-gradient(160deg, ${m.warna}B3, ${m.warna})"><span class="ms">${esc(m.ikon)}</span></span>
    <span class="trx-main">
      <span class="trx-cat">${esc(t.kategori)}</span>
      <span class="trx-sub">${t.buktiUrl ? '<span class="ms">attach_file</span>' : ''}${sub}</span>
    </span>
    <span class="trx-amt ${isIn ? 'in' : 'out'}">${isIn ? '+' : '−'}${rupiah(t.jumlah).replace('−', '')}</span>
  </button>`;
}

/* ---------- RIWAYAT ---------- */
function buildFilterOptions() {
  const months = new Set([monthKey(todayISO())]);
  const sems = new Set([state.pengaturan.semesterAktif]);
  const list = trxD();
  list.forEach(t => { months.add(monthKey(t.tanggal)); sems.add(t.semester); });
  const mList = [...months].sort().reverse();
  const sList = [...sems].filter(Boolean).sort((a, b) => semNum(b) - semNum(a));
  const cList = [...new Set([...katD().map(k => k.nama), ...list.map(t => t.kategori)])];

  fillSelect($('#fBulan'), [['', 'Semua Bulan'], ...mList.map(m => [m, monthLabel(m)])], state.f.bulan);
  fillSelect($('#fSemester'), [['', 'Semua Semester'], ...sList.map(s => [s, s])], state.f.semester);
  fillSelect($('#fKategori'), [['', 'Semua Kategori'], ...cList.map(c => [c, c])], state.f.kategori);
  $('#fJenis').value = state.f.jenis;
}
function semNum(s) { return Number(String(s).replace(/\D/g, '')) || 0; }

function fillSelect(sel, opts, value) {
  sel.innerHTML = opts.map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join('');
  sel.value = opts.some(o => o[0] === value) ? value : '';
}

function filteredTrx() {
  const { q, bulan, semester, kategori, jenis } = state.f;
  const qq = q.trim().toLowerCase();
  return trxD().filter(t =>
    (!bulan || monthKey(t.tanggal) === bulan) &&
    (!semester || t.semester === semester) &&
    (!kategori || t.kategori === kategori) &&
    (!jenis || t.jenis === jenis) &&
    (!qq || (t.keterangan + ' ' + t.kategori).toLowerCase().includes(qq))
  );
}

function renderHistory() {
  if (!state.loaded) return;
  const list = filteredTrx();
  const shown = list.slice(0, state.shown);
  let html = '', lastDate = '';
  for (const t of shown) {
    if (t.tanggal !== lastDate) { html += `<div class="trx-group">${esc(labelGrup(t.tanggal))}</div>`; lastDate = t.tanggal; }
    html += trxHTML(t);
  }
  const anyFilter = Object.values(state.f).some(Boolean);
  $('#historyList').innerHTML = html || `<div class="empty"><span class="em">${anyFilter ? '🔍' : '🌸'}</span>${anyFilter ? 'Tidak ada transaksi yang cocok.' : 'Belum ada transaksi di ' + DOMPET[state.dompet].label + '.'}</div>`;
  $('#btnMore').hidden = list.length <= state.shown;

  const masuk = list.filter(t => t.jenis === 'Pemasukan').reduce((a, t) => a + t.jumlah, 0);
  const keluar = list.filter(t => t.jenis === 'Pengeluaran').reduce((a, t) => a + t.jumlah, 0);
  let sum = `${list.length} transaksi`;
  if (list.length) {
    if (state.f.jenis === 'Pemasukan') sum += ` · +${rupiah(masuk)}`;
    else if (state.f.jenis === 'Pengeluaran') sum += ` · −${rupiah(keluar)}`;
    else sum += ` · +${rupiahShort(masuk)} / −${rupiahShort(keluar)}`;
  }
  $('#fSummary').textContent = sum;
  $('#btnReset').hidden = !anyFilter;
  ['fBulan', 'fSemester', 'fKategori', 'fJenis'].forEach(id => $('#' + id).parentElement.classList.toggle('on', !!$('#' + id).value));
}

function setFilter(patch) {
  Object.assign(state.f, patch);
  state.shown = PAGE_SIZE;
  buildFilterOptions();
  $('#fSearch').value = state.f.q;
  renderHistory();
}

/* ---------- STATISTIK ---------- */
function donutData() {
  const s = stats();
  const per = state.donutPeriod;
  const rows = trxD().filter(t => t.jenis === 'Pengeluaran' &&
    (per === 'semua' || (per === 'bulan' && monthKey(t.tanggal) === s.bulanIni) || (per === 'semester' && t.semester === state.pengaturan.semesterAktif)));
  const map = new Map();
  rows.forEach(t => map.set(t.kategori, (map.get(t.kategori) || 0) + t.jumlah));
  const total = rows.reduce((a, t) => a + t.jumlah, 0);
  const items = [...map.entries()].sort((a, b) => b[1] - a[1])
    .map(([nama, v]) => ({ nama, v, pct: total ? (v / total) * 100 : 0, warna: catMeta('Pengeluaran', nama).warna }));
  return { items, total };
}

function renderDonut() {
  if (!state.loaded) return;
  const { items, total } = donutData();
  $('#donutTotal').textContent = rupiahShort(total);
  $('#donutCaption').textContent = items.length ? 'total keluar' : 'belum ada';
  $('#donutLegend').innerHTML = items.length
    ? items.map(it => `<li><button data-cat="${esc(it.nama)}">
        <span class="dot" style="background:${it.warna}"></span>
        <span class="ln">${esc(it.nama)}</span><span class="lp">${it.pct < 1 && it.pct > 0 ? '<1' : Math.round(it.pct)}%</span>
        <span class="lv">${rupiah(it.v)}</span></button></li>`).join('')
    : `<li class="muted" style="font-size:13px">Belum ada pengeluaran di periode ini.</li>`;

  if (!window.Chart) return;
  const data = items.length ? items.map(i => i.v) : [1];
  const colors = items.length ? items.map(i => i.warna) : ['#F3E3EA'];
  const labels = items.length ? items.map(i => i.nama) : ['Kosong'];
  if (!chart) {
    chart = new Chart($('#donutCanvas'), {
      type: 'doughnut',
      data: { labels, datasets: [{ data, backgroundColor: colors, borderColor: '#FFF9FB', borderWidth: 3, borderRadius: 6, hoverOffset: 6 }] },
      options: {
        cutout: '65%', responsive: true, maintainAspectRatio: true,
        animation: { animateRotate: true, duration: 900, easing: 'easeOutQuart' },
        plugins: {
          legend: { display: false },
          tooltip: {
            filter: () => donutData().items.length > 0,
            callbacks: { label: c => ` ${c.label}: ${rupiah(c.raw)}` },
            backgroundColor: '#3B2443', padding: 10, cornerRadius: 12, titleFont: { family: 'Nunito' }, bodyFont: { family: 'Nunito', weight: '700' }
          }
        },
        onClick: (_, els) => { if (els.length && donutData().items.length) openCategory(chart.data.labels[els[0].index]); }
      }
    });
  } else {
    chart.data.labels = labels;
    chart.data.datasets[0].data = data;
    chart.data.datasets[0].backgroundColor = colors;
    chart.update();
  }
}

function openCategory(nama) {
  const per = state.donutPeriod;
  setFilter({
    q: '', jenis: 'Pengeluaran', kategori: nama,
    bulan: per === 'bulan' ? monthKey(todayISO()) : '',
    semester: per === 'semester' ? state.pengaturan.semesterAktif : ''
  });
  go('riwayat');
}

function renderSemester() {
  const map = new Map();
  trxD().forEach(t => {
    const r = map.get(t.semester) || { masuk: 0, keluar: 0 };
    if (t.jenis === 'Pemasukan') r.masuk += t.jumlah; else r.keluar += t.jumlah;
    map.set(t.semester, r);
  });
  const rows = [...map.entries()].sort((a, b) => semNum(b[0]) - semNum(a[0]));
  $('#semesterSummary').innerHTML = rows.length ? rows.map(([sem, r]) => {
    const saldo = r.masuk - r.keluar;
    return `<div class="sem-row"><span class="badge b-lilac"><span class="ms">school</span></span>
      <div class="sem-main"><b>${esc(sem)}${sem === state.pengaturan.semesterAktif ? ' · aktif' : ''}</b>
      <small>+${rupiah(r.masuk)} · −${rupiah(r.keluar)}</small></div>
      <span class="sem-saldo" style="color:${saldo < 0 ? '#E0435A' : '#2FA36B'}">${rupiahShort(saldo).replace('Rp', saldo < 0 ? '−Rp' : 'Rp')}</span></div>`;
  }).join('') : `<div class="empty" style="padding:10px">Belum ada data.</div>`;
}

/* ---------- PROFIL ---------- */
function renderSettingsForm() {
  const p = state.pengaturan;
  if (document.activeElement?.closest('#formSettings')) return; // jangan timpa saat sedang mengetik
  $('#sNama').value = p.namaPanggilan;
  $('#sBatas').value = p.batasBulanan ? Number(p.batasBulanan).toLocaleString('id-ID') : '';
  $('#sBatasUmum').value = p.batasBulananUmum ? Number(p.batasBulananUmum).toLocaleString('id-ID') : '';
  fillSelect($('#sSemester'), semesterOptions().map(s => [s, s]), p.semesterAktif);
}
function semesterOptions() {
  const set = new Set(SEMESTERS);
  if (state.pengaturan?.semesterAktif) set.add(state.pengaturan.semesterAktif);
  state.transaksi.forEach(t => t.semester && set.add(t.semester));
  return [...set].sort((a, b) => semNum(a) - semNum(b));
}

/* ============================================================
   NAVIGASI HALAMAN (transisi halus)
   ============================================================ */
function pageFromHash() {
  const p = location.hash.replace('#/', '');
  return PAGES.includes(p) ? p : 'beranda';
}

function go(page) {
  if (page === state.page) {
    const el = $('#page-' + page);
    el.scrollTo({ top: 0, behavior: 'smooth' });
    return;
  }
  location.hash = '#/' + page;
}

window.addEventListener('hashchange', () => {
  closeAllOverlays(true);
  switchPage(pageFromHash(), true);
});

function switchPage(next, animate = true) {
  const prev = state.page;
  if (next === prev) return;
  const from = $('#page-' + prev), to = $('#page-' + next);
  const forward = PAGES.indexOf(next) > PAGES.indexOf(prev);

  $$('.page').forEach(p => p.classList.remove('enter-right', 'enter-left', 'leave-left', 'leave-right', 'is-entering'));
  from.classList.remove('is-active');
  to.classList.add('is-active');

  if (animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    from.classList.add(forward ? 'leave-left' : 'leave-right');
    to.classList.add(forward ? 'enter-right' : 'enter-left');
    markEntering(to);
    const clean = () => from.classList.remove('leave-left', 'leave-right');
    from.addEventListener('animationend', clean, { once: true });
    setTimeout(clean, 400);
    to.addEventListener('animationend', () => to.classList.remove('enter-right', 'enter-left'), { once: true });
  }

  state.page = next;
  $$('.nav-item').forEach(b => b.classList.toggle('is-active', b.dataset.go === next));
  moveNavPill(animate);
  updateTopbar();
  if (next === 'statistik' && chart) chart.resize();
}

function markEntering(page) {
  page.classList.add('is-entering');
  clearTimeout(page._et);
  page._et = setTimeout(() => page.classList.remove('is-entering'), 1000);
}

function moveNavPill(animate = true) {
  const pill = $('#navPill');
  const active = $('.nav-item.is-active');
  if (!active) return;
  if (!animate) pill.style.transition = 'none';
  const w = Math.min(active.offsetWidth - 6, 70);
  pill.style.width = w + 'px';
  pill.style.transform = `translateX(${active.offsetLeft + (active.offsetWidth - w) / 2}px)`;
  if (!animate) { pill.offsetWidth; pill.style.transition = ''; }
}

function updateTopbar(instant = false) {
  const p = state.pengaturan;
  const nama = p?.namaPanggilan || 'Desi';
  const s = state.loaded ? stats() : null;
  const map = {
    beranda: [`Hai, ${nama}! 👋`, fmtTanggalPanjang(todayISO())],
    riwayat: ['Riwayat', s ? `${DOMPET[state.dompet].label} · ${trxD().length} transaksi` : 'Memuat...'],
    statistik: ['Statistik', `${DOMPET[state.dompet].label} · ${monthLabel(monthKey(todayISO()))}`],
    profil: ['Profil', 'Atur foto & anggaran']
  };
  const [t, sub] = map[state.page];
  const box = $('.topbar-text');
  if ($('#topTitle').textContent === t && $('#topSub').textContent === sub) return;
  if (instant) { $('#topTitle').textContent = t; $('#topSub').textContent = sub; return; }
  box.classList.add('swap');
  setTimeout(() => {
    $('#topTitle').textContent = t; $('#topSub').textContent = sub;
    box.classList.remove('swap');
  }, 160);
}

/* ============================================================
   OVERLAY (sheet, dialog, viewer) + tombol Back HP
   ============================================================ */
const overlayStack = [];
let ignorePop = 0;

function openOverlay(el, { replaceTop = false } = {}) {
  if (replaceTop && overlayStack.length) {
    const top = overlayStack.pop();
    top.classList.remove('show');
    history.replaceState({ ov: true }, '');
  } else {
    history.pushState({ ov: true }, '');
  }
  overlayStack.push(el);
  el.classList.add('show');
  if (!el.classList.contains('viewer')) $('#scrim').classList.add('show');
}

function hideTop() {
  const el = overlayStack.pop();
  if (!el) return;
  el.classList.remove('show');
  el.style.transform = '';
  if (!overlayStack.some(o => !o.classList.contains('viewer'))) $('#scrim').classList.remove('show');
}

function closeTop() {
  if (!overlayStack.length) return;
  hideTop();
  ignorePop++;
  history.back();
}

function closeAllOverlays(noHistory = false) {
  const n = overlayStack.length;
  if (!n) return;
  while (overlayStack.length) hideTop();
  if (!noHistory) { ignorePop++; history.go(-n); }
}

window.addEventListener('popstate', () => {
  if (ignorePop > 0) { ignorePop--; return; }
  if (overlayStack.length) hideTop();
});

document.addEventListener('keydown', e => { if (e.key === 'Escape') closeTop(); });

/* geser ke bawah untuk menutup sheet */
function enableSheetDrag(sheet) {
  let y0 = null, dy = 0, t0 = 0;
  $$('[data-drag]', sheet).forEach(h => {
    h.addEventListener('pointerdown', e => {
      if (e.target.closest('button')) return;
      y0 = e.clientY; dy = 0; t0 = Date.now();
      sheet.classList.add('dragging');
      h.setPointerCapture(e.pointerId);
    });
    h.addEventListener('pointermove', e => {
      if (y0 === null) return;
      dy = Math.max(0, e.clientY - y0);
      sheet.style.transform = `translate3d(0, ${dy}px, 0)`;
    });
    const end = () => {
      if (y0 === null) return;
      sheet.classList.remove('dragging');
      const fast = dy > 40 && (dy / (Date.now() - t0)) > 0.6;
      if (dy > 110 || fast) closeTop(); else sheet.style.transform = '';
      y0 = null;
    };
    h.addEventListener('pointerup', end);
    h.addEventListener('pointercancel', end);
  });
}

/* ============================================================
   FORM TRANSAKSI
   ============================================================ */
function lawan(d) { return d === 'KIP' ? 'Umum' : 'KIP'; }
function transferPair(transferId) {
  const rows = state.transaksi.filter(t => t.transferId === transferId);
  return { out: rows.find(t => t.jenis === 'Pengeluaran'), in: rows.find(t => t.jenis === 'Pemasukan') };
}

function openForm(trx = null, opts = {}, mode = null) {
  if (!state.loaded) { toast('Data masih dimuat, tunggu sebentar ya', 'err'); return; }
  const p = state.pengaturan;
  const isTf = mode === 'Pindah' || !!trx?.transferId;
  let tf = null;
  if (trx?.transferId) {
    const pair = transferPair(trx.transferId);
    tf = { dari: pair.out?.dompet || trx.dompet, ke: pair.in?.dompet || lawan(trx.dompet), jumlahLama: trx.jumlah };
  }
  state.form = {
    id: trx?.id || null,
    transferId: trx?.transferId || null,
    editKind: trx ? (isTf ? 'tf' : 'trx') : null,
    dari: tf?.dari || state.dompet,
    ke: tf?.ke || lawan(state.dompet),
    jumlahLama: tf?.jumlahLama || 0,
    dompet: trx?.dompet || state.dompet,
    jenis: isTf ? 'Pindah' : (trx?.jenis || 'Pengeluaran'),
    kategori: trx?.kategori || '',
    buktiNew: null,
    buktiOld: trx?.buktiUrl || '',
    hapusBukti: false
  };
  $('#formTitle').textContent = isTf ? (trx ? 'Edit Pindah Saldo' : 'Pindah Saldo') : (trx ? 'Edit Transaksi' : 'Catat Transaksi');
  // saat edit, jenis catatan biasa ↔ pindah saldo tidak bisa ditukar
  $$('#segJenis button').forEach(b => {
    b.disabled = !!trx && ((b.dataset.jenis === 'Pindah') !== isTf);
  });
  $('#inJumlah').value = trx ? Number(trx.jumlah).toLocaleString('id-ID') : '';
  $('#inTanggal').value = trx?.tanggal || todayISO();
  fillSelect($('#inSemester'), semesterOptions().map(s => [s, s]), trx?.semester || p.semesterAktif);
  $('#inKet').value = trx?.keterangan || '';
  $('#ketCount').textContent = $('#inKet').value.length;
  $('#inBukti').value = '';
  $('#errJumlah').textContent = ''; $('#errKategori').textContent = '';
  setFormDompet(state.form.dompet);
  renderBukti();
  setBtnLoading($('#btnSave'), false, trx ? 'Simpan Perubahan' : (isTf ? 'Pindahkan' : 'Simpan'));
  $('.sheet-body', $('#sheetForm')).scrollTop = 0;
  openOverlay($('#sheetForm'), opts);
  if (!trx) setTimeout(() => $('#inJumlah').focus({ preventScroll: true }), 380);
}

function setJenis(jenis) {
  state.form.jenis = jenis;
  $('#segJenis').classList.toggle('is-in', jenis === 'Pemasukan');
  $$('#segJenis button').forEach(b => b.classList.toggle('is-on', b.dataset.jenis === jenis));
  const isTf = jenis === 'Pindah';
  $('#segJenis').classList.toggle('is-tf', isTf);
  $('#transferField').hidden = !isTf;
  $('#kategoriField').hidden = isTf;
  $('#dompetField').hidden = isTf;
  if (isTf) { $('#buktiField').hidden = true; renderTransferBox(); return; }
  const cats = katD(state.form.dompet).filter(k => k.jenis === jenis);
  // pastikan kategori lama (yang mungkin sudah dihapus dari sheet) tetap tampil saat edit
  if (state.form.kategori && !cats.some(c => c.nama === state.form.kategori)) cats.push({ jenis, nama: state.form.kategori, ...catMeta(jenis, state.form.kategori) });
  $('#catGrid').innerHTML = cats.map(c => `
    <button type="button" class="cat ${c.nama === state.form.kategori ? 'is-on' : ''}" data-cat="${esc(c.nama)}">
      <span class="badge" style="background:linear-gradient(160deg, ${c.warna}B3, ${c.warna})"><span class="ms">${esc(c.ikon)}</span></span>
      <span>${esc(c.nama)}</span>
    </button>`).join('');
  $('#buktiField').hidden = jenis !== 'Pengeluaran';
}

function renderTransferBox() {
  const f = state.form;
  const side = d => `<span class="badge ${d === 'Umum' ? 'b-lilac' : 'b-pink'}"><span class="ms">${DOMPET[d].ikon}</span></span>${DOMPET[d].label}`;
  $('#tfDari').className = 'tf-side' + (f.dari === 'Umum' ? ' umum' : '');
  $('#tfKe').className = 'tf-side' + (f.ke === 'Umum' ? ' umum' : '');
  $('#tfDari').innerHTML = `<small>Dari</small>${side(f.dari)}`;
  $('#tfKe').innerHTML = `<small>Ke</small>${side(f.ke)}`;
  $('#tfSaldo').innerHTML = `Saldo ${DOMPET[f.dari].label} tersedia: <b>${rupiah(saldoTersedia())}</b>`;
}
/** saldo dompet asal yang boleh dipindah (saat edit, jumlah lama dikembalikan dulu) */
function saldoTersedia() {
  const f = state.form;
  let s = stats(f.dari).saldo;
  if (f.transferId) {
    const pair = transferPair(f.transferId);
    if (pair.out?.dompet === f.dari) s += pair.out.jumlah;
    if (pair.in?.dompet === f.dari) s -= pair.in.jumlah;
  }
  return s;
}

function setFormDompet(d) {
  state.form.dompet = d;
  $$('#formDompet button').forEach(b => b.classList.toggle('is-on', b.dataset.dompet === d));
  // kategori yang tidak berlaku di dompet ini dikosongkan (kecuali saat edit data lama)
  const valid = katD(d).some(k => k.jenis === state.form.jenis && k.nama === state.form.kategori);
  if (!valid && !(state.form.id && state.transaksi.find(t => t.id === state.form.id)?.kategori === state.form.kategori)) state.form.kategori = '';
  setJenis(state.form.jenis);
}

function renderBukti() {
  const f = state.form;
  const src = f.buktiNew || (!f.hapusBukti && f.buktiOld) || '';
  $('#buktiPreview').hidden = !src;
  $('#uploadBox').hidden = !!src;
  if (src) $('#buktiImg').src = src;
}

async function submitForm(e) {
  e.preventDefault();
  const f = state.form;
  if (f.jenis === 'Pindah') return submitTransfer();
  const jumlah = parseAngka($('#inJumlah').value);
  let ok = true;
  $('#errJumlah').textContent = jumlah > 0 ? '' : 'Masukkan jumlah lebih dari 0';
  $('#errKategori').textContent = f.kategori ? '' : 'Pilih salah satu kategori';
  if (!(jumlah > 0)) ok = false;
  if (!f.kategori) ok = false;
  if (!$('#inTanggal').value) { ok = false; toast('Tanggal wajib diisi', 'err'); }
  if (!ok) { if (navigator.vibrate) navigator.vibrate(30); return; }

  const payload = {
    id: f.id || undefined,
    dompet: f.dompet,
    jenis: f.jenis,
    tanggal: $('#inTanggal').value,
    kategori: f.kategori,
    semester: $('#inSemester').value,
    jumlah,
    keterangan: $('#inKet').value.trim(),
    buktiBase64: f.jenis === 'Pengeluaran' ? (f.buktiNew || undefined) : undefined,
    hapusBukti: f.hapusBukti && !f.buktiNew ? true : undefined
  };

  const btn = $('#btnSave');
  setBtnLoading(btn, true, f.buktiNew ? 'Mengunggah foto...' : 'Menyimpan...');
  try {
    const res = await Api.saveTransaction(payload);
    const t = res.transaksi;
    const i = state.transaksi.findIndex(x => x.id === t.id);
    if (i >= 0) state.transaksi[i] = t; else state.transaksi.push(t);
    t.dompet = t.dompet === 'Umum' ? 'Umum' : 'KIP';
    sortTrx();
    if (!IS_DEMO) writeCache();
    closeTop();
    if (t.dompet !== state.dompet) switchWallet(t.dompet); else renderAll();
    toast(res.message);
    flashItem(t.id);
  } catch (err) {
    toast(err.message, 'err');
    setBtnLoading(btn, false, f.id ? 'Simpan Perubahan' : 'Simpan');
  }
}

async function submitTransfer() {
  const f = state.form;
  const jumlah = parseAngka($('#inJumlah').value);
  const avail = saldoTersedia();
  if (!(jumlah > 0)) { $('#errJumlah').textContent = 'Masukkan jumlah lebih dari 0'; return; }
  if (jumlah > avail) { $('#errJumlah').textContent = `Saldo ${DOMPET[f.dari].label} tidak cukup (tersedia ${rupiah(avail)})`; if (navigator.vibrate) navigator.vibrate(30); return; }
  if (!$('#inTanggal').value) { toast('Tanggal wajib diisi', 'err'); return; }
  const btn = $('#btnSave');
  setBtnLoading(btn, true, 'Memindahkan...');
  try {
    const res = await Api.saveTransfer({
      transferId: f.transferId || undefined,
      dari: f.dari, ke: f.ke,
      tanggal: $('#inTanggal').value,
      semester: $('#inSemester').value,
      jumlah,
      keterangan: $('#inKet').value.trim()
    });
    state.transaksi = state.transaksi.filter(t => !t.transferId || t.transferId !== res.transferId);
    res.transaksi.forEach(t => state.transaksi.push({ ...t, dompet: t.dompet === 'Umum' ? 'Umum' : 'KIP' }));
    sortTrx();
    if (!IS_DEMO) writeCache();
    closeTop();
    renderAll();
    toast(res.message);
    res.transaksi.forEach(t => flashItem(t.id));
  } catch (err) {
    toast(err.message, 'err');
    setBtnLoading(btn, false, f.transferId ? 'Simpan Perubahan' : 'Pindahkan');
  }
}

function flashItem(id) {
  setTimeout(() => $$(`.trx[data-id="${CSS.escape(id)}"]`).forEach(el => el.classList.add('flash')), 350);
}

/* ============================================================
   DETAIL & HAPUS
   ============================================================ */
function openDetail(id) {
  const t = state.transaksi.find(x => x.id === id);
  if (!t) return;
  state.detailId = id;
  const m = catMeta(t.jenis, t.kategori);
  const isIn = t.jenis === 'Pemasukan';
  const pair = t.transferId ? transferPair(t.transferId) : null;
  const tfRow = pair ? `<div><dt>Arah</dt><dd><span class="tf-flow">
      <span class="dompet-tag ${pair.out?.dompet === 'Umum' ? 'umum' : ''}">${esc(DOMPET[pair.out?.dompet || 'KIP'].label)}</span>→
      <span class="dompet-tag ${pair.in?.dompet === 'Umum' ? 'umum' : ''}">${esc(DOMPET[pair.in?.dompet || 'Umum'].label)}</span></span></dd></div>` : '';
  $('#detailBody').innerHTML = `
    <div class="detail-top">
      <span class="badge big" style="background:linear-gradient(160deg, ${m.warna}B3, ${m.warna})"><span class="ms">${esc(m.ikon)}</span></span>
      <p class="detail-cat">${esc(t.kategori)}</p>
      <p class="detail-amt" style="color:${isIn ? 'var(--in)' : 'var(--out)'}">${isIn ? '+' : '−'}${rupiah(t.jumlah)}</p>
    </div>
    <dl class="detail-rows">
      <div><dt>Tanggal</dt><dd>${esc(fmtTanggalPanjang(t.tanggal))}</dd></div>
      <div><dt>Dompet</dt><dd><span class="dompet-tag ${t.dompet === 'Umum' ? 'umum' : ''}">${esc(DOMPET[t.dompet].label)}</span></dd></div>
      <div><dt>Jenis</dt><dd>${pair ? 'Pindah saldo (' + esc(t.jenis.toLowerCase()) + ')' : esc(t.jenis)}</dd></div>
      ${tfRow}
      <div><dt>Semester</dt><dd>${esc(t.semester)}</dd></div>
      <div><dt>Keterangan</dt><dd>${t.keterangan ? esc(t.keterangan) : '<span class="muted">—</span>'}</dd></div>
    </dl>
    ${t.buktiUrl ? `<img class="detail-photo" src="${esc(t.buktiUrl)}" alt="Foto nota" data-view="${esc(t.buktiUrl)}" loading="lazy">` : ''}
    <div class="detail-actions">
      <button class="btn btn-soft" id="btnEdit"><span class="ms">edit</span> Edit</button>
      <button class="btn btn-danger" id="btnDel"><span class="ms">delete</span> Hapus</button>
    </div>`;
  $('.sheet-body', $('#sheetDetail')).scrollTop = 0;
  openOverlay($('#sheetDetail'));
}

async function confirmDelete() {
  const btn = $('#btnConfirmDel');
  setBtnLoading(btn, true, 'Menghapus...');
  try {
    const res = await Api.deleteTransaction(state.detailId);
    const ids = res.ids || [state.detailId];
    state.transaksi = state.transaksi.filter(t => !ids.includes(t.id));
    if (!IS_DEMO) writeCache();
    closeAllOverlays();
    renderAll();
    toast(res.message);
  } catch (err) {
    toast(err.message, 'err');
  } finally {
    setBtnLoading(btn, false, 'Hapus');
  }
}

/* ============================================================
   UI HELPERS
   ============================================================ */
let toastTimer;
function toast(msg, type = 'ok') {
  const el = $('#toast');
  el.className = 'toast ' + type;
  el.innerHTML = `<span class="ms">${type === 'ok' ? 'check_circle' : 'error'}</span>${esc(msg)}`;
  requestAnimationFrame(() => el.classList.add('show'));
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), type === 'ok' ? 2200 : 3800);
}

function setBtnLoading(btn, loading, label) {
  if (!btn) return;
  if (loading) {
    btn._label = btn._label || btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = `<span class="spinner"></span>${label ? esc(label) : ''}`;
  } else {
    btn.disabled = false;
    btn.innerHTML = label ? esc(label) : (btn._label || btn.innerHTML);
    btn._label = null;
  }
}

/* ============================================================
   EVENT
   ============================================================ */
function bindEvents() {
  // navigasi & aksi (delegasi)
  document.addEventListener('click', e => {
    const goBtn = e.target.closest('[data-go]');
    if (goBtn) { go(goBtn.dataset.go); return; }
    if (e.target.closest('[data-action="add"]')) { openForm(); return; }
    if (e.target.closest('[data-action="transfer"]')) { openForm(null, {}, 'Pindah'); return; }
    const trx = e.target.closest('.trx');
    if (trx) { openDetail(trx.dataset.id); return; }
    if (e.target.closest('[data-close]')) { closeTop(); return; }
    const view = e.target.closest('[data-view]');
    if (view) { $('#viewerImg').src = view.dataset.view; openOverlay($('#viewer')); return; }
    const leg = e.target.closest('#donutLegend [data-cat]');
    if (leg) { openCategory(leg.dataset.cat); return; }
  });
  $('#scrim').addEventListener('click', closeTop);
  $('#viewer').addEventListener('click', e => { if (e.target.id === 'viewer') closeTop(); });

  $('#btnBell').addEventListener('click', () => go('statistik'));
  $('#btnEye').addEventListener('click', () => {
    state.hide = !state.hide;
    localStorage.setItem('dkd_hide', state.hide ? '1' : '0');
    if (state.loaded) { renderHome(); renderWallet(); }
  });

  // riwayat
  $('#fSearch').addEventListener('input', debounce(e => { state.f.q = e.target.value; state.shown = PAGE_SIZE; renderHistory(); }, 300));
  [['#fBulan', 'bulan'], ['#fSemester', 'semester'], ['#fKategori', 'kategori'], ['#fJenis', 'jenis']].forEach(([sel, key]) =>
    $(sel).addEventListener('change', e => { state.f[key] = e.target.value; state.shown = PAGE_SIZE; renderHistory(); }));
  $('#btnReset').addEventListener('click', () => setFilter({ q: '', bulan: '', semester: '', kategori: '', jenis: '' }));
  $('#btnMore').addEventListener('click', () => { state.shown += PAGE_SIZE; renderHistory(); });

  // statistik
  $('#donutPeriod').addEventListener('change', e => { state.donutPeriod = e.target.value; renderDonut(); });

  // form transaksi
  $('#formTrx').addEventListener('submit', submitForm);
  $('#segJenis').addEventListener('click', e => {
    const b = e.target.closest('[data-jenis]');
    if (!b || b.disabled || b.dataset.jenis === state.form.jenis) return;
    state.form.kategori = '';
    $('#errJumlah').textContent = '';
    $('#formTitle').textContent = b.dataset.jenis === 'Pindah' ? 'Pindah Saldo' : 'Catat Transaksi';
    setBtnLoading($('#btnSave'), false, b.dataset.jenis === 'Pindah' ? 'Pindahkan' : 'Simpan');
    setJenis(b.dataset.jenis);
  });
  $('#btnSwap').addEventListener('click', () => {
    const f = state.form;
    [f.dari, f.ke] = [f.ke, f.dari];
    const box = $('.transfer-box');
    box.classList.add('flip');
    setTimeout(() => { renderTransferBox(); box.classList.remove('flip'); }, 150);
    $('#errJumlah').textContent = '';
  });
  $('#catGrid').addEventListener('click', e => {
    const b = e.target.closest('[data-cat]');
    if (!b) return;
    state.form.kategori = b.dataset.cat;
    $$('#catGrid .cat').forEach(c => c.classList.toggle('is-on', c === b));
    $('#errKategori').textContent = '';
  });
  $('#inJumlah').addEventListener('input', e => { formatInputAngka(e.target); $('#errJumlah').textContent = ''; });
  $('#inKet').addEventListener('input', e => $('#ketCount').textContent = e.target.value.length);
  $('#inBukti').addEventListener('change', async e => {
    const file = e.target.files[0];
    if (!file) return;
    const box = $('#uploadBox span:last-of-type');
    const old = box.textContent; box.textContent = 'Mengompres foto...';
    try {
      state.form.buktiNew = await compressImage(file, { max: 1280, quality: 0.7, targetKB: 300 });
      renderBukti();
    } catch (err) { toast(err.message, 'err'); }
    box.textContent = old;
    e.target.value = '';
  });
  $('#btnHapusBukti').addEventListener('click', () => {
    if (state.form.buktiNew) state.form.buktiNew = null; else state.form.hapusBukti = true;
    renderBukti();
  });

  // detail
  $('#detailBody').addEventListener('click', e => {
    if (e.target.closest('#btnEdit')) {
      const t = state.transaksi.find(x => x.id === state.detailId);
      openForm(t, { replaceTop: true });
    } else if (e.target.closest('#btnDel')) {
      const t = state.transaksi.find(x => x.id === state.detailId);
      $('#delTitle').textContent = t?.transferId ? 'Hapus pindah saldo ini?' : 'Hapus transaksi ini?';
      $('#delText').textContent = t?.transferId
        ? 'Catatan di kedua dompet (keluar & masuk) akan ikut terhapus.'
        : 'Tindakan ini tidak bisa dibatalkan.';
      openOverlay($('#dialogConfirm'));
    }
  });
  $('#btnConfirmDel').addEventListener('click', confirmDelete);

  // profil
  $('#sBatas').addEventListener('input', e => formatInputAngka(e.target));
  $('#sBatasUmum').addEventListener('input', e => formatInputAngka(e.target));

  // pemilih dompet
  $('#walletSwitch').addEventListener('click', e => {
    const b = e.target.closest('[data-dompet]');
    if (b) switchWallet(b.dataset.dompet);
  });
  $('#formDompet').addEventListener('click', e => {
    const b = e.target.closest('[data-dompet]');
    if (b && b.dataset.dompet !== state.form.dompet) setFormDompet(b.dataset.dompet);
  });
  $('#formSettings').addEventListener('submit', async e => {
    e.preventDefault();
    const btn = $('button[type=submit]', e.target);
    setBtnLoading(btn, true, 'Menyimpan...');
    try {
      const res = await Api.updateSettings({
        namaPanggilan: $('#sNama').value.trim(),
        batasBulanan: parseAngka($('#sBatas').value),
        batasBulananUmum: parseAngka($('#sBatasUmum').value),
        semesterAktif: $('#sSemester').value
      });
      document.activeElement?.blur();
      state.pengaturan = res.pengaturan;
      if (!IS_DEMO) writeCache();
      renderAll();
      toast(res.message);
    } catch (err) { toast(err.message, 'err'); }
    setBtnLoading(btn, false, 'Simpan Pengaturan');
  });
  $('#inProfilePhoto').addEventListener('change', async e => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file || !state.loaded) return;
    const box = $('.profile-photo');
    try {
      const data = await compressImage(file, { max: 512, quality: 0.8, targetKB: 150, square: true });
      ['#topAvatar', '#heroPhoto', '#profilePhoto'].forEach(s => $(s).src = data); // tampil langsung
      box.classList.add('loading');
      const res = await Api.uploadProfilePhoto(data);
      state.pengaturan = res.pengaturan;
      if (!IS_DEMO) writeCache();
      // tetap pakai versi lokal sampai thumbnail Drive siap
      const pre = new Image();
      pre.onload = () => renderProfileBits();
      pre.src = res.pengaturan.fotoProfilUrl;
      toast(res.message);
    } catch (err) {
      toast(err.message, 'err');
      renderProfileBits();
    }
    box.classList.remove('loading');
  });
  $('#btnRefresh').addEventListener('click', async e => {
    const b = e.currentTarget;
    if (b.classList.contains('spin')) return;
    b.classList.add('spin');
    const ok = await loadData();
    b.classList.remove('spin');
    if (ok) toast('Data terbaru sudah dimuat');
  });

  enableSheetDrag($('#sheetForm'));
  enableSheetDrag($('#sheetDetail'));
}
