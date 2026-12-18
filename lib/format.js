// Dipakai server & client. Teks pesan mengikuti Dokumen Kebutuhan & Business Flow bagian 13.1.
export const STATUS = {
  SUBMITTED: ['Menunggu konfirmasi', '#ff2e7e'],
  CONFIRMED: ['Dikonfirmasi', '#2f80ed'],
  PACKING: ['Sedang dikemas', '#e8862f'],
  SHIPPED: ['Dikirim', '#8e6bd8'],
  DELIVERED: ['Diterima', '#1f9d68'],
  REJECTED: ['Ditolak', '#d64545'],
  CANCELLED: ['Dibatalkan', '#7a8a91']
};
export const STATUS_ORDER = ['SUBMITTED', 'CONFIRMED', 'PACKING', 'SHIPPED', 'DELIVERED', 'REJECTED', 'CANCELLED'];
export const ROLE = { dealer: 'Dealer', admin: 'Admin Penjualan', gudang: 'Petugas Gudang' };
export const KURIR = ['Kurir Simulasi A', 'Kurir Simulasi B', 'Kurir Simulasi C'];

export const MENU = {
  dealer: [['/dealer', 'Dashboard'], ['/dealer/katalog', 'Katalog Produk'], ['/dealer/pesanan', 'Pesanan Saya']],
  admin: [['/admin', 'Dashboard'], ['/admin/pesanan-masuk', 'Pesanan Masuk'], ['/admin/kelola', 'Kelola Pesanan']],
  gudang: [['/gudang', 'Dashboard'], ['/gudang/antrean', 'Antrean Fulfillment'], ['/gudang/pengiriman', 'Status Pengiriman']]
};

export const rp = (n) => 'Rp' + Math.round(Number(n) || 0).toLocaleString('id-ID');

export function dt(v) {
  if (!v) return '—';
  return new Date(v).toLocaleString('id-ID', {
    timeZone: 'Asia/Jakarta', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
  }) + ' WIB';
}

export function age(v) {
  const m = Math.max(0, Math.round((Date.now() - new Date(v).getTime()) / 60000));
  if (m < 60) return m + ' menit';
  if (m < 48 * 60) return Math.round(m / 60) + ' jam';
  return Math.round(m / 1440) + ' hari';
}

export function waitText(s) {
  s = Math.max(1, Math.ceil(Number(s) || 0));
  return s >= 60 ? `${Math.floor(s / 60)} menit ${s % 60} detik` : `${s} detik`;
}

const T = {
  'MSG-01': ['i', () => 'Jika nomor terdaftar, kode OTP telah dikirim. Cek panel Simulasi OTP.'],
  'MSG-02': ['e', (p) => `Kode OTP salah. Sisa percobaan: ${p.left ?? '-'}.`],
  'MSG-03': ['e', (p) => p.burned ? 'Kode OTP hangus setelah 5 kali salah. Silakan minta OTP baru.' : 'Kode OTP tidak berlaku. Silakan minta OTP baru.'],
  'MSG-04': ['e', (p) => `Terlalu banyak permintaan. Coba lagi dalam ${waitText(p.wait)}.`],
  'MSG-05': ['e', (p) => `Login dikunci sementara. Coba lagi setelah ${p.until ? new Date(p.until).toLocaleTimeString('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit' }) + ' WIB' : '15 menit'}.`],
  'MSG-06': ['i', () => 'Sesi Anda berakhir. Silakan login kembali.'],
  'MSG-07': ['e', () => 'Format nomor HP tidak valid. Contoh: 081100000101.'],
  'MSG-20': ['s', (p) => `Order ${p.no || ''} berhasil dikirim dan menunggu konfirmasi.`],
  'MSG-21': ['e', (p) => `Qty ${p.produk || 'produk'} melebihi stok tersedia (${p.stok ?? '-'}).`],
  'MSG-22': ['e', () => 'Produk tidak tersedia. Hapus dari keranjang.'],
  'MSG-23': ['e', () => 'Order harus berisi 1–20 produk.'],
  'MSG-24': ['e', () => 'Qty harus bilangan bulat 1–1.000.'],
  'MSG-30': ['s', (p) => `Order ${p.no || ''} dibatalkan.`],
  'MSG-31': ['e', () => 'Order sudah diproses admin dan tidak dapat dibatalkan.'],
  'MSG-40': ['s', (p) => `Order ${p.no || ''} dikonfirmasi dan masuk antrean gudang.`],
  'MSG-41': ['e', (p) => `Stok ${p.produk || 'produk'} tidak cukup. Order tidak dapat dikonfirmasi.`],
  'MSG-42': ['w', () => 'Status order sudah berubah atau aksi tidak sah. Halaman dimuat ulang.'],
  'MSG-43': ['e', () => 'Alasan penolakan wajib diisi (5–255 karakter).'],
  'MSG-44': ['s', (p) => `Order ${p.no || ''} ditolak.`],
  'MSG-50': ['s', (p) => `Order ${p.no || ''} sedang dikemas.`],
  'MSG-51': ['s', (p) => `Order ${p.no || ''} dikirim dengan resi ${p.resi || ''}.`],
  'MSG-52': ['e', () => 'Nomor resi sudah digunakan order lain.'],
  'MSG-53': ['e', () => 'Nomor resi harus 8–20 huruf kapital atau angka dan kurir wajib dipilih.'],
  'MSG-60': ['s', (p) => `Order ${p.no || ''} selesai (diterima).`],
  'MSG-61': ['e', () => 'Tanggal terima harus setelah tanggal kirim dan tidak di masa depan.'],
  'MSG-90': ['e', () => 'Anda tidak memiliki akses ke halaman ini.'],
  'MSG-91': ['e', () => 'Order tidak ditemukan.'],
  'MSG-99': ['e', () => 'Terjadi kesalahan. Silakan coba lagi atau hubungi admin.'],
  ADDR: ['e', () => 'Alamat kirim wajib 10–255 karakter.'],
  NOTE: ['e', () => 'Catatan / alasan maksimal 255 karakter.'],
  FORMAT: ['e', () => 'Kode OTP harus 6 digit angka.'],
  DATE_SHIP: ['e', () => 'Tanggal kirim wajib diisi dan tidak boleh di masa depan.'],
  RECV: ['e', () => 'Nama penerima maksimal 100 karakter.']
};

export function message(code, params = {}) {
  const t = T[code];
  if (!t) return null;
  // Kode MSG-xx ditampilkan agar penguji bisa mencocokkan dengan dokumen; kode internal tidak.
  return { type: t[0], code: code.startsWith('MSG-') ? code : '', text: t[1](params) };
}
