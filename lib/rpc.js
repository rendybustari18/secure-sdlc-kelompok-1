import 'server-only';
import { createClient } from '@supabase/supabase-js';
import { redirect } from 'next/navigation';

// Satu-satunya jalur aplikasi ke database: fungsi RPC dt_* di Supabase.
// Tabel ada di schema privat `dealertrack` dan tidak bisa dibaca langsung.
// Setiap RPC memeriksa APP_RPC_SECRET (hanya ada di server) dan token sesi.
let client;

function db() {
  if (!client) {
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_PUBLISHABLE_KEY;
    if (!url || !key || !process.env.APP_RPC_SECRET) {
      throw new Error('Konfigurasi server belum lengkap (lihat .env.example)');
    }
    client = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
    });
  }
  return client;
}

export async function rpc(fn, args = {}) {
  const { data, error } = await db().rpc(fn, { p_secret: process.env.APP_RPC_SECRET, ...args });
  if (error) {
    if (error.code === '28000') redirect('/logout?r=idle');
    // Jangan pernah mencatat argumen: berisi secret dan token sesi.
    console.error('rpc_error', fn, error.code);
    throw new Error('Terjadi kesalahan sistem. Silakan coba lagi.');
  }
  return data;
}
