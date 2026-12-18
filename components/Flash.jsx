import { message } from '@/lib/format';

// Menampilkan hasil aksi dari query string (?m=MSG-xx). Isi hanya teks (di-escape React).
export default function Flash({ sp }) {
  if (!sp?.m) return null;
  const m = message(String(sp.m), {
    no: sp.no, resi: sp.resi, left: sp.left, wait: sp.wait, until: sp.until,
    produk: sp.produk, stok: sp.stok, burned: sp.burned === '1'
  });
  if (!m) return null;
  return (
    <div className={'flash ' + m.type} role="status">
      {m.code && <small>{m.code}</small>}{m.text}
    </div>
  );
}
